import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Patch, Post, Put, UseInterceptors } from '@nestjs/common';
import {
  type AccountExport,
  CoachProfileSchema,
  type CoachProfile,
  CreateProfileRequestSchema,
  type CreateProfileRequest,
  UpdateProfileRequestSchema,
  type UpdateProfileRequest,
  type UpdatePreferencesRequest,
  UpdatePreferencesRequestSchema,
  type User,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { IdempotencyInterceptor } from '../../infra/idempotency/idempotency.interceptor';
import { CurrentSubject, CurrentUser, CurrentUserEvenBlocked } from '../auth/session/current-user.decorator';
import { IdentityService } from './identity.service';

@Controller('me')
export class IdentityController {
  constructor(private readonly identity: IdentityService) {}

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  createProfile(
    @CurrentSubject() subject: string,
    @Body(new ZodValidationPipe(CreateProfileRequestSchema)) body: CreateProfileRequest,
  ): Promise<User> {
    return this.identity.createProfile(subject, body);
  }

  @Get()
  getProfile(@CurrentUser() user: User): User {
    return user;
  }

  @Patch()
  updateProfile(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(UpdateProfileRequestSchema)) body: UpdateProfileRequest,
  ): Promise<User> {
    return this.identity.updateProfile(user.id, body);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(UpdatePreferencesRequestSchema)) body: UpdatePreferencesRequest,
  ): Promise<User> {
    return this.identity.updatePreferences(user, body);
  }

  @Put('coach-profile')
  updateCoachProfile(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(CoachProfileSchema)) body: CoachProfile,
  ): Promise<CoachProfile> {
    return this.identity.updateCoachProfile(user, body);
  }

  @Get('export')
  exportAccount(@CurrentUserEvenBlocked() user: User): Promise<AccountExport> {
    return this.identity.exportAccount(user);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(@CurrentUserEvenBlocked() user: User, @CurrentSubject() subject: string): Promise<void> {
    await this.identity.deleteAccount(user.id, subject);
  }
}
