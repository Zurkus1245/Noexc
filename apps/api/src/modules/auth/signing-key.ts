import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';
import { calculateJwkThumbprint, exportJWK, SignJWT, type JWK } from 'jose';
import { MFA_CLAIM } from './auth.provider';
import { JWT_ALGORITHM } from './jwks-auth.provider';

const JWK_USE_SIGNATURE = 'sig';

export type SigningKey = { privateKey: KeyObject; publicJwk: JWK };

// The kid is the RFC 7638 thumbprint, so a published key and the key that signed a token always match.
export async function loadSigningKey(pem: string): Promise<SigningKey> {
  const privateKey = createPrivateKey(pem);
  const jwk = await exportJWK(createPublicKey(privateKey));
  const kid = await calculateJwkThumbprint(jwk);
  return { privateKey, publicJwk: { ...jwk, kid, alg: JWT_ALGORITHM, use: JWK_USE_SIGNATURE } };
}

// secondFactor: the session was opened with an authenticator code too (ADR 0020); the token says so in the mfa claim.
export type AccessTokenClaims = { issuer: string; audience: string; subject: string; expiresIn: string; secondFactor?: boolean };

export function signAccessToken({ privateKey, publicJwk }: SigningKey, claims: AccessTokenClaims): Promise<string> {
  return new SignJWT(claims.secondFactor === true ? { [MFA_CLAIM]: true } : {})
    .setProtectedHeader({ alg: JWT_ALGORITHM, kid: publicJwk.kid })
    .setIssuer(claims.issuer)
    .setAudience(claims.audience)
    .setSubject(claims.subject)
    .setIssuedAt()
    .setExpirationTime(claims.expiresIn)
    .sign(privateKey);
}
