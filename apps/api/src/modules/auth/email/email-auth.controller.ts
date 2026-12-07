import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  EmailCodeRequestSchema,
  EmailSessionRequestSchema,
  SessionTokenRequestSchema,
  type SessionTokens,
} from '@noexcuse/contracts';
import type { RequestWithContext } from '../../../common/request/request-context';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe';
import { Public } from '../public.decorator';
import { EmailAuthService } from './email-auth.service';

const UNKNOWN_ADDRESS = 'unknown';
const ipOf = (request: RequestWithContext): string => request.ip ?? UNKNOWN_ADDRESS;

// Anonymous by nature, so no Idempotency-Key: a repeated refresh is covered by the previous token (ADR 0017), and a
// repeated sign-in after a lost answer asks for a new code.
@Controller('auth')
export class EmailAuthController {
  constructor(private readonly auth: EmailAuthService) {}

  @Public()
  @Post('email/code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async sendCode(
    @Req() request: RequestWithContext,
    @Body(new ZodValidationPipe(EmailCodeRequestSchema)) body: { email: string },
  ): Promise<void> {
    await this.auth.sendCode(body.email, ipOf(request));
  }

  @Public()
  @Post('email/session')
  @HttpCode(HttpStatus.OK)
  openSession(
    @Req() request: RequestWithContext,
    @Body(new ZodValidationPipe(EmailSessionRequestSchema)) body: { email: string; code: string },
  ): Promise<SessionTokens> {
    return this.auth.openSession(body.email, body.code, ipOf(request));
  }

  @Public()
  @Post('session/refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Req() request: RequestWithContext,
    @Body(new ZodValidationPipe(SessionTokenRequestSchema)) body: { refreshToken: string },
  ): Promise<SessionTokens> {
    return this.auth.refresh(body.refreshToken, ipOf(request));
  }

  @Public()
  @Post('session/sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(@Body(new ZodValidationPipe(SessionTokenRequestSchema)) body: { refreshToken: string }): Promise<void> {
    await this.auth.signOut(body.refreshToken);
  }
}
