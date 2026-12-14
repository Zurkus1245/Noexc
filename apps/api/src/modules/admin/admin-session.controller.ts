import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  type AdminLocalSessionResponse,
  AdminLocalSessionRequestSchema,
  AdminSessionRequestSchema,
  RATE_LIMITS,
  type SessionTokens,
} from '@noexcuse/contracts';
import { ApiError } from '../../common/errors/api-error';
import type { RequestWithContext } from '../../common/request/request-context';
import { parseOrThrow } from '../../common/validation/zod-validation.pipe';
import { RateLimiter } from '../../infra/rate-limit/rate-limiter.service';
import { EmailAuthService } from '../auth/email/email-auth.service';
import { LocalTokenIssuer } from '../auth/local/local-token-issuer';
import { Public } from '../auth/public.decorator';
import { OperatorSecurity } from './operator-security';
import { Operators } from './operators';

const UNKNOWN_ADDRESS = 'unknown';
const UNPROCESSABLE_STATUS = 422;

// The same answer as a wrong email code: the request never tells which part was wrong, or whether the address is an operator.
const signInRefused = (): ApiError => new ApiError(UNPROCESSABLE_STATUS, 'SIGN_IN_CODE_INVALID', 'The code is wrong or no longer valid');

// Counted before validation, so malformed requests spend the budget too.
async function limited(rateLimiter: RateLimiter, request: RequestWithContext): Promise<void> {
  await rateLimiter.consume(`admin:sign-in:ip:${request.ip ?? UNKNOWN_ADDRESS}`, RATE_LIMITS.adminSignInPerIp);
}

// Production sign-in (AUTH_MODE=email): email code plus authenticator code opens an admin session (ADR 0020).
@Controller('admin/session')
export class AdminSessionController {
  constructor(
    private readonly emailAuth: EmailAuthService,
    private readonly operators: Operators,
    private readonly security: OperatorSecurity,
    private readonly rateLimiter: RateLimiter,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async open(@Req() request: RequestWithContext, @Body() body: unknown): Promise<SessionTokens> {
    await limited(this.rateLimiter, request);
    const { email, code, ...factor } = parseOrThrow(AdminSessionRequestSchema, body);
    let operator = '';
    let used: 'totp' | 'backup_code' | null = null;
    const tokens = await this.emailAuth.openSession(email, code, request.ip ?? UNKNOWN_ADDRESS, async (subject) => {
      operator = subject;
      used = await this.security.verify(subject, factor);
      return used !== null;
    });
    await this.security.signedIn(operator, used ?? 'totp');
    return tokens;
  }
}

// Development sign-in (AUTH_MODE=local, refused outside development and test by the config): no mail, the
// authenticator code alone; an access token without refresh.
@Controller('admin/session/local')
export class AdminLocalSessionController {
  constructor(
    private readonly issuer: LocalTokenIssuer,
    private readonly operators: Operators,
    private readonly security: OperatorSecurity,
    private readonly rateLimiter: RateLimiter,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async open(@Req() request: RequestWithContext, @Body() body: unknown): Promise<AdminLocalSessionResponse> {
    await limited(this.rateLimiter, request);
    const { email, ...factor } = parseOrThrow(AdminLocalSessionRequestSchema, body);
    const subject = await this.operators.subjectOfEmail(email);
    const used = subject === null ? null : await this.security.verify(subject, factor);
    if (subject === null || used === null) throw signInRefused();
    await this.security.signedIn(subject, used);
    return { accessToken: await this.issuer.issue(subject, true) };
  }
}
