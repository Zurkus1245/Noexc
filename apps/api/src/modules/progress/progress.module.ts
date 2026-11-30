import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { ClientProgressController, CoachProgressController } from './progress.controller';
import { ProgressRepository } from './progress.repository';
import { ProgressService } from './progress.service';

// Depends on coaching (AccessPolicy) only; identity uses it for export.
@Module({
  imports: [SessionModule, CoachingModule],
  controllers: [CoachProgressController, ClientProgressController],
  providers: [ProgressService, ProgressRepository],
  exports: [ProgressService],
})
export class ProgressModule {}
