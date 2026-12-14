import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';
import type { RequestWithContext } from '../../common/request/request-context';
import { bearerToken } from '../auth/auth.guard';
import { AUTH_PROVIDER, type AuthProvider, type VerifiedToken } from '../auth/auth.provider';
import { Operators } from './operators';

const NOT_FOUND_STATUS = 404;

// Admin routes are @Public() for the global guard and checked here instead, so that a missing or wrong token, a token
// without the second code and a non-operator all get the answer of a route that does not exist (ADR 0020).
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    @Inject(AUTH_PROVIDER) private readonly auth: AuthProvider,
    private readonly operators: Operators,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const verified = await this.verify(request.headers.authorization);
    if (verified === null || !verified.secondFactor || !(await this.operators.isOperator(verified.subject))) throw notFound();
    request.auth = verified;
    return true;
  }

  // Only a credential problem becomes 404; an infrastructure fault (JWKS unreachable) stays a 500.
  private async verify(header: string | undefined): Promise<VerifiedToken | null> {
    try {
      return await this.auth.verifyAccessToken(bearerToken(header));
    } catch (error) {
      if (error instanceof ApiError) return null;
      throw error;
    }
  }
}

const notFound = (): ApiError => new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
