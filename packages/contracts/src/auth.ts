import { z } from 'zod';

export const AUTH_SUBJECT_MAX_LENGTH = 255;

// Local mode only (AUTH_MODE=local): the subject becomes the user's authSubject.
export const LocalTokenRequestSchema = z.object({
  subject: z.string().trim().min(1).max(AUTH_SUBJECT_MAX_LENGTH),
});
export type LocalTokenRequest = z.infer<typeof LocalTokenRequestSchema>;

export const LocalTokenResponseSchema = z.object({
  accessToken: z.string().min(1),
});
export type LocalTokenResponse = z.infer<typeof LocalTokenResponseSchema>;

// Sign-in by email code (ADR 0017).
export const EMAIL_MAX_LENGTH = 254;
export const SIGN_IN_CODE_LENGTH = 6;
export const SIGN_IN_CODE_TTL_MINUTES = 10;
// A refresh token is "<session uuid>.<43 base64url characters>"; anything longer is not one.
const REFRESH_TOKEN_MAX_LENGTH = 100;

// One address is one account, whatever case it is typed in.
export const EmailAddressSchema = z.string().trim().toLowerCase().max(EMAIL_MAX_LENGTH).pipe(z.email());

export const EmailCodeRequestSchema = z.object({ email: EmailAddressSchema });
export type EmailCodeRequest = z.infer<typeof EmailCodeRequestSchema>;

export const EmailSessionRequestSchema = z.object({
  email: EmailAddressSchema,
  code: z.string().length(SIGN_IN_CODE_LENGTH).regex(/^\d+$/),
});
export type EmailSessionRequest = z.infer<typeof EmailSessionRequestSchema>;

// The access token lives minutes; the refresh token replaces both and is itself replaced on every use.
export const SessionTokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1).max(REFRESH_TOKEN_MAX_LENGTH),
});
export type SessionTokens = z.infer<typeof SessionTokensSchema>;

export const SessionTokenRequestSchema = z.object({ refreshToken: z.string().min(1).max(REFRESH_TOKEN_MAX_LENGTH) });
export type SessionTokenRequest = z.infer<typeof SessionTokenRequestSchema>;
