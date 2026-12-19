import { type DynamicModule, Module } from '@nestjs/common';
import { ClockModule } from './common/clock/clock';
import { CommonModule } from './common/common.module';
import { type AppConfig } from './config/config';
import { ConfigModule } from './config/config.module';
import { InfraModule } from './infra/infra.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { CoachingModule } from './modules/coaching/coaching.module';
import { LocalAuthModule } from './modules/auth/local/local-auth.module';
import { EmailAuthModule } from './modules/auth/email/email-auth.module';
import { IdentityModule } from './modules/identity/identity.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { PlansModule } from './modules/plans/plans.module';
import { FoodsModule } from './modules/foods/foods.module';
import { NutritionModule } from './modules/nutrition/nutrition.module';
import { ProgressModule } from './modules/progress/progress.module';
import { WorkoutLogsModule } from './modules/workout-logs/workout-logs.module';

@Module({
  imports: [ClockModule, CommonModule, InfraModule, AuthModule, IdentityModule, CoachingModule, PlansModule, WorkoutLogsModule, NutritionModule, ProgressModule, FoodsModule, MaintenanceModule],
})
export class AppModule {
  // The config is passed in, not read here: the environment is validated once, before any module is wired.
  static register(config: AppConfig): DynamicModule {
    const signIn = { local: [LocalAuthModule], email: [EmailAuthModule], oidc: [] }[config.auth.mode];
    return {
      module: AppModule,
      imports: [ConfigModule.forRoot(config), ...signIn, ...AdminModule.register(config)],
    };
  }
}
