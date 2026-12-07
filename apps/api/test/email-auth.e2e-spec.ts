import type { INestApplication } from '@nestjs/common';
import { SessionTokensSchema, type SessionTokens } from '@noexcuse/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MailMessage, MailProvider } from '../src/modules/auth/email/mail-provider';
import { createTestApp, resetDatabase } from './support';

const EMAIL = 'anna@example.ru';
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

describe('sign-in by email code (ADR 0017)', () => {
  let app: INestApplication;
  let clockOffsetMs = 0;
  let mailFails = false;
  const sent: MailMessage[] = [];
  const mail: MailProvider = {
    send: async (message) => {
      if (mailFails) throw new Error('smtp down');
      sent.push(message);
    },
  };

  beforeAll(async () => {
    app = await createTestApp({
      env: {
        AUTH_MODE: 'email',
        AUTH_SIGNING_KEY_PEM: process.env.LOCAL_AUTH_PRIVATE_KEY_PEM,
        AUTH_CODE_SECRET: 'test-code-secret-of-at-least-32-characters',
        SMTP_URL: 'smtp://localhost:2525',
        MAIL_FROM: 'no-reply@example.ru',
      },
      mail,
      clock: { now: () => new Date(Date.now() + clockOffsetMs) },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    clockOffsetMs = 0;
    mailFails = false;
    sent.length = 0;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const sendCode = (email = EMAIL) => api().post('/v1/auth/email/code').send({ email });
  const lastCode = (): string => /(\d{6})/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';
  const openSession = (code: string, email = EMAIL) => api().post('/v1/auth/email/session').send({ email, code });
  const refresh = (refreshToken: string) => api().post('/v1/auth/session/refresh').send({ refreshToken });
  const me = (tokens: SessionTokens) => api().get('/v1/me').set('Authorization', `Bearer ${tokens.accessToken}`);

  async function signIn(email = EMAIL): Promise<SessionTokens> {
    await sendCode(email).expect(204);
    return SessionTokensSchema.parse((await openSession(lastCode(), email).expect(200)).body);
  }

  it('sends a code that opens a session, and the access token works', async () => {
    await sendCode('  Anna@Example.RU ').expect(204);
    expect(sent).toEqual([{ to: EMAIL, subject: expect.any(String), text: expect.stringMatching(/\d{6}/) }]);

    const tokens = SessionTokensSchema.parse((await openSession(lastCode()).expect(200)).body);
    await me(tokens).expect(403).expect((res) => expect(res.body.code).toBe('PROFILE_REQUIRED'));
  });

  it('gives an address one account whatever case it is typed in', async () => {
    const first = await signIn();
    await api().post('/v1/me').set('Authorization', `Bearer ${first.accessToken}`).send({ role: 'coach', displayName: 'Anna', timezone: 'Europe/Moscow' }).expect(201);

    const second = await signIn('ANNA@example.ru');
    await me(second).expect(200);
  });

  it('refuses a wrong, a used, a replaced and an expired code alike', async () => {
    await sendCode().expect(204);
    const replaced = lastCode();
    await sendCode().expect(204);
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (const attempt of [wrong, ...(replaced === code ? [] : [replaced])]) {
      await openSession(attempt).expect(422).expect((res) => expect(res.body.code).toBe('SIGN_IN_CODE_INVALID'));
    }
    await openSession(code).expect(200);
    await openSession(code).expect(422);

    await sendCode().expect(204);
    clockOffsetMs = 11 * MINUTE_MS;
    await openSession(lastCode()).expect(422);
  });

  it('allows five attempts per code: the right one fails after them', async () => {
    await sendCode().expect(204);
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let attempt = 0; attempt < 5; attempt++) await openSession(wrong).expect(422);
    await openSession(code).expect(422);
  });

  it('opens one session from one code, also when two requests race', async () => {
    await sendCode().expect(204);
    const code = lastCode();
    const statuses = (await Promise.all([openSession(code), openSession(code)])).map((res) => res.status).sort();
    expect(statuses).toEqual([200, 422]);
  });

  it('replaces the refresh token on every use and ends the session when an old one comes back', async () => {
    const first = await signIn();
    const second = SessionTokensSchema.parse((await refresh(first.refreshToken).expect(200)).body);
    await me(second).expect(403);
    const third = SessionTokensSchema.parse((await refresh(second.refreshToken).expect(200)).body);

    await refresh(first.refreshToken).expect(401);
    await refresh(third.refreshToken).expect(401);
  });

  it('accepts the previous token again while its successor was never used: an answer lost on the network', async () => {
    const first = await signIn();
    await refresh(first.refreshToken).expect(200);
    const retried = SessionTokensSchema.parse((await refresh(first.refreshToken).expect(200)).body);
    await refresh(retried.refreshToken).expect(200);
  });

  it('ends a session unused for 90 days', async () => {
    const tokens = await signIn();
    clockOffsetMs = 91 * DAY_MS;
    await refresh(tokens.refreshToken).expect(401);
  });

  it('signs out: the refresh token stops working, and signing out again is not an error', async () => {
    const tokens = await signIn();
    await api().post('/v1/auth/session/sign-out').send({ refreshToken: tokens.refreshToken }).expect(204);
    await api().post('/v1/auth/session/sign-out').send({ refreshToken: tokens.refreshToken }).expect(204);
    await refresh(tokens.refreshToken).expect(401);
  });

  it('refuses tokens that are not refresh tokens', async () => {
    for (const refreshToken of ['nonsense', `${crypto.randomUUID()}.secret`, `not-a-uuid.secret`]) await refresh(refreshToken).expect(401);
  });

  it('forgets the address and every session when the account is deleted', async () => {
    const tokens = await signIn();
    const auth = `Bearer ${tokens.accessToken}`;
    await api().post('/v1/me').set('Authorization', auth).send({ role: 'client', displayName: 'Anna', timezone: 'Europe/Moscow' }).expect(201);
    await api().delete('/v1/me').set('Authorization', auth).expect(204);

    await refresh(tokens.refreshToken).expect(401);
    await me(await signIn()).expect(403).expect((res) => expect(res.body.code).toBe('PROFILE_REQUIRED'));
  });

  it('says so when the mail cannot be sent', async () => {
    mailFails = true;
    await sendCode().expect(503).expect((res) => expect(res.body.code).toBe('EMAIL_NOT_SENT'));
  });

  it('limits codes per address', async () => {
    for (let attempt = 0; attempt < 5; attempt++) await sendCode().expect(204);
    await sendCode().expect(429).expect((res) => expect(res.body.code).toBe('RATE_LIMITED'));
    await sendCode('other@example.ru').expect(204);
  });

  it('validates the address and the code shape', async () => {
    await sendCode('not an address').expect(400);
    await openSession('12345').expect(400);
  });
});
