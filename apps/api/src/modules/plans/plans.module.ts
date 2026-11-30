import { Global, Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { CLIENT_ACTIVITY_READER, CoachingModule, LINK_LIFECYCLE_HOOK } from '../coaching';
import { SessionModule } from '../auth/session/session.module';
import { CalendarController, ClientCalendarController } from './calendar.controller';
import { PlansRepository } from './plans.repository';
import { PlansService } from './plans.service';
import { ClientPlansController, PlansController } from './plans.controller';

// Global only to bind the coaching ports: coaching injects LINK_LIFECYCLE_HOOK and CLIENT_ACTIVITY_READER and never
// imports plans.
@Global()
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [PlansController, ClientPlansController, CalendarController, ClientCalendarController],
  providers: [
    PlansService,
    PlansRepository,
    { provide: LINK_LIFECYCLE_HOOK, useExisting: PlansService },
    { provide: CLIENT_ACTIVITY_READER, useExisting: PlansService },
  ],
  exports: [PlansService, LINK_LIFECYCLE_HOOK, CLIENT_ACTIVITY_READER],
})
export class PlansModule {}
