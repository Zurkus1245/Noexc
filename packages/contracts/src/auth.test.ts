import { describe, expect, it } from 'vitest';
import { EMAIL_MAX_LENGTH, EmailCodeRequestSchema, EmailSessionRequestSchema, SessionTokenRequestSchema } from './auth';

describe('EmailCodeRequestSchema', () => {
  it('trims and lower-cases the address: one address is one account', () => {
    expect(EmailCodeRequestSchema.parse({ email: '  Anna@Example.RU ' })).toEqual({ email: 'anna@example.ru' });
  });

  it.each(['', 'anna', 'anna@', `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.ru`])('refuses %j', (email) => {
    expect(EmailCodeRequestSchema.safeParse({ email }).success).toBe(false);
  });
});

describe('EmailSessionRequestSchema', () => {
  it('takes a six-digit code', () => {
    expect(EmailSessionRequestSchema.safeParse({ email: 'anna@example.ru', code: '012345' }).success).toBe(true);
  });

  it.each(['12345', '1234567', '12345a', ' 12345'])('refuses the code %j', (code) => {
    expect(EmailSessionRequestSchema.safeParse({ email: 'anna@example.ru', code }).success).toBe(false);
  });
});

describe('SessionTokenRequestSchema', () => {
  it('refuses an empty or oversized token', () => {
    expect(SessionTokenRequestSchema.safeParse({ refreshToken: '' }).success).toBe(false);
    expect(SessionTokenRequestSchema.safeParse({ refreshToken: 'x'.repeat(101) }).success).toBe(false);
  });
});
