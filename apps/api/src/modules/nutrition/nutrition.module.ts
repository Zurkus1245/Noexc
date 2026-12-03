import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { FoodsModule } from '../foods/foods.module';
import { ProgressModule } from '../progress/progress.module';
import { SurveyModule } from '../survey/survey.module';
import { ClientNutritionController, CoachNutritionController } from './nutrition.controller';
import { NutritionRepository } from './nutrition.repository';
import { NutritionService } from './nutrition.service';

// Depends on coaching (AccessPolicy, the client's links), foods (the food log), progress (latest weight) and the
// survey (automatic norm); identity uses it for export.
@Module({
  imports: [InfraModule, SessionModule, CoachingModule, FoodsModule, ProgressModule, SurveyModule],
  controllers: [CoachNutritionController, ClientNutritionController],
  providers: [NutritionService, NutritionRepository],
  exports: [NutritionService],
})
export class NutritionModule {}
