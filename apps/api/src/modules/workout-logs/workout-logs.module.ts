import { Global, Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { CoachingModule } from '../coaching';
import { SessionModule } from '../auth/session/session.module';
import { ENTRY_LOG_READER } from '../plans/entry-log-reader';
import { EntryLogs } from './entry-logs';
import {
  ClientTrainingProgressController,
  ClientWorkoutLogsController,
  CoachTrainingProgressController,
  CoachWorkoutLogsController,
} from './workout-logs.controller';
import { WorkoutLogsRepository } from './workout-logs.repository';
import { WorkoutLogsService } from './workout-logs.service';

// Global only to bind the plans port: plans injects ENTRY_LOG_READER and never imports this module.
// PlansService comes from the global PlansModule.
@Global()
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [ClientWorkoutLogsController, ClientTrainingProgressController, CoachWorkoutLogsController, CoachTrainingProgressController],
  providers: [WorkoutLogsService, WorkoutLogsRepository, EntryLogs, { provide: ENTRY_LOG_READER, useExisting: EntryLogs }],
  exports: [WorkoutLogsService, ENTRY_LOG_READER],
})
export class WorkoutLogsModule {}
