import { Global, Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CLIENT_TRAINING_TIME_READER, CoachingModule } from '../coaching';
import { SurveyController } from './survey.controller';
import { SurveyRepository } from './survey.repository';
import { SurveyService } from './survey.service';

// Depends on coaching (AccessPolicy for the health consent). Nutrition and identity read it through SurveyService.
// Global only to bind CLIENT_TRAINING_TIME_READER: coaching injects it and never imports survey.
@Global()
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [SurveyController],
  providers: [SurveyService, SurveyRepository, { provide: CLIENT_TRAINING_TIME_READER, useExisting: SurveyService }],
  exports: [SurveyService, CLIENT_TRAINING_TIME_READER],
})
export class SurveyModule {}
