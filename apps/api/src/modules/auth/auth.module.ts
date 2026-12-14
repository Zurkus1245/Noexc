import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth.guard';
import { AUTH_PROVIDER } from './auth.provider';
import { JWKS_KEY_SET, JwksAuthProvider } from './jwks-auth.provider';
import { createJwksKeySet } from './jwks-key-set';
import { CONFIG } from '../../config/config';

@Module({
  providers: [
    { provide: JWKS_KEY_SET, useFactory: createJwksKeySet, inject: [CONFIG] },
    { provide: AUTH_PROVIDER, useClass: JwksAuthProvider },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  // The admin guard verifies tokens itself to answer 404 instead of 401 (ADR 0020).
  exports: [AUTH_PROVIDER],
})
export class AuthModule {}
