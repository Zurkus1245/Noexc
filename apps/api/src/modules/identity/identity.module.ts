import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { CoachingModule } from '../coaching/coaching.module';
import { ConsentModule } from '../consent/consent.module';
import { SessionModule } from '../auth/session/session.module';
import { PlansModule } from '../plans/plans.module';
import { WorkoutLogsModule } from '../workout-logs/workout-logs.module';
import { IdentityController } from './identity.controller';
import { IdentityRepository } from './identity.repository';
import { IdentityService } from './identity.service';

// Identity depends on coaching, plans and workout-logs (account deletion and export via their public services) and on consent. None depends back.
@Module({
  imports: [InfraModule, SessionModule, CoachingModule, ConsentModule, PlansModule, WorkoutLogsModule],
  controllers: [IdentityController],
  providers: [IdentityService, IdentityRepository],
  exports: [IdentityService],
})
export class IdentityModule {}
