import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { RATE_LIMITS, SIGN_IN_CODE_LENGTH, SIGN_IN_CODE_TTL_MINUTES, type SessionTokens } from '@noexcuse/contracts';
import { CLOCK, type Clock } from '../../../common/clock/clock';
import { ApiError } from '../../../common/errors/api-error';
import { AppLogger } from '../../../common/logging/app-logger';
import { type AppConfig, CONFIG } from '../../../config/config';
import { RateLimiter } from '../../../infra/rate-limit/rate-limiter.service';
import { AuthAccountsRepository } from '../accounts/auth-accounts.repository';
import { loadSigningKey, signAccessToken, type SigningKey } from '../signing-key';
import { MAIL_PROVIDER, type MailProvider } from './mail-provider';
import { formatRefreshToken, hashSecret, newSecret, parseRefreshToken } from './session-token';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const CODE_ATTEMPTS_MAX = 5;
const ACCESS_TOKEN_TTL = '15m';
const SESSION_IDLE_DAYS = 90;
// An admin session (ADR 0020) ends after a working day without use.
const ADMIN_SESSION_IDLE_HOURS = 12;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
// One lost race between two refreshes of the same session is retried once with what the winner left.
const REFRESH_ATTEMPTS = 2;
const CODE_UPPER_BOUND = 10 ** SIGN_IN_CODE_LENGTH;

const UNAUTHORIZED_STATUS = 401;
const UNPROCESSABLE_STATUS = 422;
const SERVICE_UNAVAILABLE_STATUS = 503;

// The email holds the code and nothing else about the person (ADR 0017).
const MAIL_SUBJECT = 'Код для входа в NoExcuse';
const mailText = (code: string): string =>
  `Ваш код для входа: ${code}\n\nОн действует ${SIGN_IN_CODE_TTL_MINUTES} минут. Если вы не запрашивали код, просто удалите это письмо.`;

// Checks the second code of an admin sign-in for the subject behind the address (ADR 0020); false refuses the session.
export type SecondFactorCheck = (subject: string) => Promise<boolean>;

// Sign-in by a code sent to the address, and the sessions it opens (ADR 0017). Every address gets a code, known or not,
// so the answer never tells whether an account exists.
@Injectable()
export class EmailAuthService {
  private readonly key: Promise<SigningKey>;
  private readonly codeSecret: string;

  constructor(
    private readonly repo: AuthAccountsRepository,
    private readonly rateLimiter: RateLimiter,
    @Inject(MAIL_PROVIDER) private readonly mail: MailProvider,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly logger: AppLogger,
  ) {
    if (config.emailAuth === null) throw new Error('Email sign-in settings are required when AUTH_MODE=email');
    this.key = loadSigningKey(config.emailAuth.signingKeyPem);
    this.codeSecret = config.emailAuth.codeSecret;
  }

  async sendCode(email: string, ip: string): Promise<void> {
    const addressKey = this.hmac(email);
    await this.rateLimiter.consume(`auth:email-code:ip:${ip}`, RATE_LIMITS.emailCodePerIp);
    await this.rateLimiter.consume(`auth:email-code:address:${addressKey}`, RATE_LIMITS.emailCodePerAddress);

    const code = randomInt(CODE_UPPER_BOUND).toString().padStart(SIGN_IN_CODE_LENGTH, '0');
    const now = this.clock.now();
    const expiresAt = new Date(now.getTime() + SIGN_IN_CODE_TTL_MINUTES * MS_PER_MINUTE);
    await this.repo.saveCode({ addressKey, codeHash: this.codeHash(addressKey, code), expiresAt }, now);
    try {
      await this.mail.send({ to: email, subject: MAIL_SUBJECT, text: mailText(code) });
    } catch (error) {
      // Only the error name: the message of a mail failure can carry the address.
      this.logger.error('sign_in_mail_failed', { errorName: error instanceof Error ? error.name : typeof error });
      throw new ApiError(SERVICE_UNAVAILABLE_STATUS, 'EMAIL_NOT_SENT', 'The sign-in code could not be sent');
    }
  }

  // A wrong, expired, used or exhausted code all answer the same; so does a refused second factor.
  async openSession(email: string, code: string, ip: string, secondFactor?: SecondFactorCheck): Promise<SessionTokens> {
    await this.rateLimiter.consume(`auth:sign-in:ip:${ip}`, RATE_LIMITS.signInAttemptPerIp);
    const addressKey = this.hmac(email);
    const stored = await this.repo.takeAttempt(addressKey, CODE_ATTEMPTS_MAX, this.clock.now());
    if (stored === null || !sameHash(stored, this.codeHash(addressKey, code))) throw codeInvalid();
    if (!(await this.repo.consumeCode(addressKey, stored))) throw codeInvalid();

    const subject = await this.repo.subjectOf(email, randomUUID());
    if (secondFactor !== undefined && !(await secondFactor(subject))) throw codeInvalid();
    const id = randomUUID();
    const secret = newSecret();
    const isAdmin = secondFactor !== undefined;
    await this.repo.createSession({ id, subject, currentHash: hashSecret(secret), lastUsedAt: this.clock.now(), secondFactor: isAdmin });
    return this.tokens(subject, id, secret, isAdmin);
  }

  // Rotation with replay detection (RFC 9700 §4.14): a token that is neither the current nor the previous one is a copy
  // used after the owner moved on, and ends the session. The previous one is still accepted while the current one has
  // never been used, which is the case of an answer lost on the way to the phone.
  async refresh(token: string, ip: string): Promise<SessionTokens> {
    await this.rateLimiter.consume(`auth:refresh:ip:${ip}`, RATE_LIMITS.sessionRefresh);
    const parsed = parseRefreshToken(token);
    if (parsed === null) throw sessionInvalid();
    const hash = hashSecret(parsed.secret);

    for (let attempt = 0; attempt < REFRESH_ATTEMPTS; attempt++) {
      const session = await this.repo.findSession(parsed.sessionId);
      if (session === null) throw sessionInvalid();
      const now = this.clock.now();
      if (hash !== session.currentHash && hash !== session.previousHash) {
        await this.repo.deleteSession(session.id);
        throw sessionInvalid();
      }
      if (now.getTime() - session.lastUsedAt.getTime() > idleLimitMs(session.secondFactor)) {
        await this.repo.deleteSession(session.id);
        throw sessionInvalid();
      }
      const secret = newSecret();
      const seen = { currentHash: session.currentHash, previousHash: session.previousHash };
      if (await this.repo.rotateSession(session.id, seen, { currentHash: hashSecret(secret), previousHash: hash, lastUsedAt: now })) {
        return this.tokens(session.subject, session.id, secret, session.secondFactor);
      }
    }
    throw sessionInvalid();
  }

  // Answers the same whether or not the session existed: signing out twice is not an error.
  async signOut(token: string): Promise<void> {
    const parsed = parseRefreshToken(token);
    if (parsed !== null) await this.repo.deleteSessionByHash(parsed.sessionId, hashSecret(parsed.secret));
  }

  private async tokens(subject: string, sessionId: string, secret: string, secondFactor: boolean): Promise<SessionTokens> {
    const { issuer, audience } = this.config.auth;
    const accessToken = await signAccessToken(await this.key, { issuer, audience, subject, expiresIn: ACCESS_TOKEN_TTL, secondFactor });
    return { accessToken, refreshToken: formatRefreshToken(sessionId, secret) };
  }

  private codeHash(addressKey: string, code: string): string {
    return this.hmac(`${addressKey}:${code}`);
  }

  private hmac(value: string): string {
    return createHmac('sha256', this.codeSecret).update(value).digest('hex');
  }
}

const idleLimitMs = (secondFactor: boolean): number =>
  secondFactor ? ADMIN_SESSION_IDLE_HOURS * MS_PER_HOUR : SESSION_IDLE_DAYS * MS_PER_DAY;

function sameHash(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function codeInvalid(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'SIGN_IN_CODE_INVALID', 'The code is wrong or no longer valid');
}

function sessionInvalid(): ApiError {
  return new ApiError(UNAUTHORIZED_STATUS, 'UNAUTHENTICATED', 'The session is no longer valid');
}
