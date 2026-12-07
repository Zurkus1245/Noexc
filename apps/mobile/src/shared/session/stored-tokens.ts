// The refresh token is null for issuers without one (local development issuer): its session ends on the first 401.
export interface StoredTokens {
  readonly accessToken: string;
  readonly refreshToken: string | null;
}
