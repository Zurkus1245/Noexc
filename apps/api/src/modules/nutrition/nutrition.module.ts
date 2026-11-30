import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { ClientNutritionController, CoachNutritionController } from './nutrition.controller';
import { NutritionRepository } from './nutrition.repository';
import { NutritionService } from './nutrition.service';

// Depends on coaching (AccessPolicy, the client's links) only; nothing depends on it except identity (export).
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [CoachNutritionController, ClientNutritionController],
  providers: [NutritionService, NutritionRepository],
  exports: [NutritionService],
})
export class NutritionModule {}
