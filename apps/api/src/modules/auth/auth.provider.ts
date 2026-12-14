// Access-token claim of a session opened with an authenticator code as well (ADR 0020).
export const MFA_CLAIM = 'mfa';

export type VerifiedToken = { subject: string; secondFactor: boolean };

// The single seam for identity verification: local issuer and managed OIDC both satisfy it via JWKS.
export interface AuthProvider {
  verifyAccessToken(token: string): Promise<VerifiedToken>;
}

export const AUTH_PROVIDER = Symbol('AUTH_PROVIDER');
