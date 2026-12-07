import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { CoachingModule } from '../coaching/coaching.module';
import { ConsentModule } from '../consent/consent.module';
import { SessionModule } from '../auth/session/session.module';
import { AuthAccountsModule } from '../auth/accounts/auth-accounts.module';
import { PlansModule } from '../plans/plans.module';
import { FoodsModule } from '../foods/foods.module';
import { NutritionModule } from '../nutrition/nutrition.module';
import { SurveyModule } from '../survey/survey.module';
import { ProgressModule } from '../progress/progress.module';
import { WorkoutLogsModule } from '../workout-logs/workout-logs.module';
import { IdentityController } from './identity.controller';
import { IdentityRepository } from './identity.repository';
import { IdentityService } from './identity.service';

// Identity depends on coaching, plans, workout-logs, nutrition, progress and foods (account deletion and export via their public services) and on consent. None depends back.
@Module({
  imports: [InfraModule, SessionModule, AuthAccountsModule, CoachingModule, ConsentModule, PlansModule, WorkoutLogsModule, NutritionModule, ProgressModule, FoodsModule, SurveyModule],
  controllers: [IdentityController],
  providers: [IdentityService, IdentityRepository],
  exports: [IdentityService],
})
export class IdentityModule {}
