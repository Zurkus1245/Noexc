import { Inject, Injectable } from '@nestjs/common';
import type { JWK } from 'jose';
import { type AppConfig, CONFIG } from '../../../config/config';
import { loadSigningKey, signAccessToken, type SigningKey } from '../signing-key';

const LOCAL_TOKEN_TTL = '1h';

// Local-only issuer (AUTH_MODE=local). Tokens verify through the same JWKS path as every other mode.
@Injectable()
export class LocalTokenIssuer {
  private readonly key: Promise<SigningKey>;

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {
    if (config.localAuthPrivateKeyPem === undefined) {
      throw new Error('LOCAL_AUTH_PRIVATE_KEY_PEM is required when AUTH_MODE=local');
    }
    this.key = loadSigningKey(config.localAuthPrivateKeyPem);
  }

  // secondFactor only for the development admin sign-in (ADR 0020), after its authenticator code was checked.
  async issue(subject: string, secondFactor = false): Promise<string> {
    const { issuer, audience } = this.config.auth;
    return signAccessToken(await this.key, { issuer, audience, subject, expiresIn: LOCAL_TOKEN_TTL, secondFactor });
  }

  async jwks(): Promise<{ keys: JWK[] }> {
    return { keys: [(await this.key).publicJwk] };
  }
}
