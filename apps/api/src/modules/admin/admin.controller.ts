import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  type AdminCoachesQuery,
  AdminCoachesQuerySchema,
  type AdminCoachesResponse,
  type AdminMe,
  type AdminMetrics,
  type AdminUserDetail,
  type AdminUsersPage,
  type AdminUsersQuery,
  AdminUsersQuerySchema,
  type BlockUserRequest,
  BlockUserRequestSchema,
  type CoachDecisionRequest,
  CoachDecisionRequestSchema,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CurrentSubject } from '../auth/session/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

// @Public() hands the token check to AdminGuard, which answers 404 to anyone but an operator (ADR 0020).
@Public()
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('me')
  me(@CurrentSubject() subject: string): Promise<AdminMe> {
    return this.admin.me(subject);
  }

  @Get('coaches')
  async coaches(@Query(new ZodValidationPipe(AdminCoachesQuerySchema)) query: AdminCoachesQuery): Promise<AdminCoachesResponse> {
    return { items: await this.admin.coaches(query) };
  }

  @Post('coaches/:userId/decision')
  @HttpCode(HttpStatus.NO_CONTENT)
  decide(
    @CurrentSubject() subject: string,
    @Param('userId', new ZodValidationPipe(UuidSchema)) userId: string,
    @Body(new ZodValidationPipe(CoachDecisionRequestSchema)) body: CoachDecisionRequest,
  ): Promise<void> {
    return this.admin.decide(subject, userId, body.decision);
  }

  @Get('users')
  users(@CurrentSubject() subject: string, @Query(new ZodValidationPipe(AdminUsersQuerySchema)) query: AdminUsersQuery): Promise<AdminUsersPage> {
    return this.admin.users(subject, query);
  }

  @Get('users/:userId')
  user(@CurrentSubject() subject: string, @Param('userId', new ZodValidationPipe(UuidSchema)) userId: string): Promise<AdminUserDetail> {
    return this.admin.user(subject, userId);
  }

  @Post('users/:userId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  block(
    @CurrentSubject() subject: string,
    @Param('userId', new ZodValidationPipe(UuidSchema)) userId: string,
    @Body(new ZodValidationPipe(BlockUserRequestSchema)) body: BlockUserRequest,
  ): Promise<void> {
    return this.admin.setBlock(subject, userId, body.reason);
  }

  @Post('users/:userId/unblock')
  @HttpCode(HttpStatus.NO_CONTENT)
  unblock(@CurrentSubject() subject: string, @Param('userId', new ZodValidationPipe(UuidSchema)) userId: string): Promise<void> {
    return this.admin.setBlock(subject, userId, null);
  }

  @Get('metrics')
  metrics(): Promise<AdminMetrics> {
    return this.admin.metrics();
  }
}
