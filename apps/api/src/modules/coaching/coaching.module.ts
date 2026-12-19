import { Global, Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { CONSENT_WITHDRAWAL_HOOK } from '../consent/consent-withdrawal';
import { ConsentModule } from '../consent/consent.module';
import { SessionModule } from '../auth/session/session.module';
import { AccessPolicy } from './access-policy.service';
import { CoachClientsController, CoachTodayController } from './coach.controller';
import { CoachingRepository } from './coaching.repository';
import { CoachingService } from './coaching.service';
import { INVITE_CODE_GENERATOR, RandomInviteCodeGenerator } from './invite-code';
import { InvitesController } from './invites.controller';
import { ClientLinksController, LinkActionsController } from './links.controller';

// Depends on consent and session only. Plans reacts to link end through the LINK_LIFECYCLE_HOOK port, bound in plans.
// Global only to bind the consent port: consent injects CONSENT_WITHDRAWAL_HOOK and never imports coaching.
@Global()
@Module({
  imports: [InfraModule, SessionModule, ConsentModule],
  controllers: [InvitesController, CoachClientsController, CoachTodayController, ClientLinksController, LinkActionsController],
  providers: [
    CoachingService,
    CoachingRepository,
    AccessPolicy,
    { provide: INVITE_CODE_GENERATOR, useClass: RandomInviteCodeGenerator },
    { provide: CONSENT_WITHDRAWAL_HOOK, useExisting: CoachingService },
  ],
  exports: [CoachingService, AccessPolicy, CONSENT_WITHDRAWAL_HOOK],
})
export class CoachingModule {}
