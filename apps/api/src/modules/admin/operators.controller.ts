import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import {
  type AdminOperatorsResponse,
  type AdminSessionsResponse,
  type BackupCodesResponse,
  type OperatorResetResponse,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { Public } from '../auth/public.decorator';
import { CurrentSubject } from '../auth/session/current-user.decorator';
import { AdminGuard } from './admin.guard';
import { OperatorSecurity } from './operator-security';

// ADR 0023, behind the admin 404 guard (ADR 0020).
@Public()
@UseGuards(AdminGuard)
@Controller('admin')
export class OperatorsController {
  constructor(private readonly security: OperatorSecurity) {}

  @Post('me/backup-codes')
  @HttpCode(HttpStatus.OK)
  async backupCodes(@CurrentSubject() subject: string): Promise<BackupCodesResponse> {
    return { backupCodes: await this.security.regenerateBackupCodes(subject) };
  }

  @Get('me/sessions')
  sessions(@CurrentSubject() subject: string): Promise<AdminSessionsResponse> {
    return this.security.sessions(subject);
  }

  @Delete('me/sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  endSession(@CurrentSubject() subject: string, @Param('sessionId', new ZodValidationPipe(UuidSchema)) sessionId: string): Promise<void> {
    return this.security.endSession(subject, sessionId);
  }

  @Get('operators')
  list(@CurrentSubject() subject: string): Promise<AdminOperatorsResponse> {
    return this.security.list(subject);
  }

  @Post('operators/:operatorId/reset')
  @HttpCode(HttpStatus.OK)
  reset(
    @CurrentSubject() subject: string,
    @Param('operatorId', new ZodValidationPipe(UuidSchema)) operatorId: string,
  ): Promise<OperatorResetResponse> {
    return this.security.reset(subject, operatorId);
  }
}
