import { Body, Controller, Get, Put } from '@nestjs/common';
import { type PutSurveyRequest, PutSurveyRequestSchema, type User } from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { SurveyService } from './survey.service';

@Controller('me/survey')
export class SurveyController {
  constructor(private readonly survey: SurveyService) {}

  @Get()
  get(@CurrentUser() user: User): Promise<PutSurveyRequest> {
    return this.survey.get(user);
  }

  @Put()
  put(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(PutSurveyRequestSchema)) body: PutSurveyRequest,
  ): Promise<PutSurveyRequest> {
    return this.survey.put(user, body);
  }
}
