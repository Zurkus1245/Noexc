import { createLocalJWKSet, createRemoteJWKSet, type JWTVerifyGetKey } from 'jose';
import type { AppConfig } from '../../config/config';
import { loadSigningKey } from './signing-key';

// Email mode signs its own tokens, so it verifies with its own public key instead of fetching it over HTTP.
export async function createJwksKeySet(config: AppConfig): Promise<JWTVerifyGetKey> {
  if (config.emailAuth !== null) {
    return createLocalJWKSet({ keys: [(await loadSigningKey(config.emailAuth.signingKeyPem)).publicJwk] });
  }
  if (config.auth.jwksUrl === null) throw new Error('AUTH_JWKS_URL is required outside email mode');
  return createRemoteJWKSet(new URL(config.auth.jwksUrl));
}
