import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { AuthAccountsModule } from '../auth/accounts/auth-accounts.module';
import { WorkoutLogsModule } from '../workout-logs/workout-logs.module';
import { DailyCleanup } from './daily-cleanup.service';

// Scheduled upkeep, run by src/tools/cleanup.ts; no routes.
@Module({
  imports: [InfraModule, AuthAccountsModule, WorkoutLogsModule],
  providers: [DailyCleanup],
})
export class MaintenanceModule {}
