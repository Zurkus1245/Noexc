import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { SurveyController } from './survey.controller';
import { SurveyRepository } from './survey.repository';
import { SurveyService } from './survey.service';

// Depends on coaching (AccessPolicy for the health consent). Nutrition and identity read it through SurveyService.
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [SurveyController],
  providers: [SurveyService, SurveyRepository],
  exports: [SurveyService],
})
export class SurveyModule {}
