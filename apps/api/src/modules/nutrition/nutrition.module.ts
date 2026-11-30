import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { FoodsModule } from '../foods/foods.module';
import { ClientNutritionController, CoachNutritionController } from './nutrition.controller';
import { NutritionRepository } from './nutrition.repository';
import { NutritionService } from './nutrition.service';

// Depends on coaching (AccessPolicy, the client's links) and foods (the food log); identity uses it for export.
@Module({
  imports: [InfraModule, SessionModule, CoachingModule, FoodsModule],
  controllers: [CoachNutritionController, ClientNutritionController],
  providers: [NutritionService, NutritionRepository],
  exports: [NutritionService],
})
export class NutritionModule {}
