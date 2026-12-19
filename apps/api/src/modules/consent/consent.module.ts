import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { ConsentDecisions } from './consent-decisions.service';
import { ConsentController } from './consent.controller';
import { ConsentRepository } from './consent.repository';
import { ConsentService } from './consent.service';

// Owns the append-only Consent table. Depends on nothing but auth/session, so coaching and identity can both use it;
// coaching reacts to a withdrawal through the CONSENT_WITHDRAWAL_HOOK port, bound in coaching.
@Module({
  imports: [InfraModule, SessionModule],
  controllers: [ConsentController],
  providers: [ConsentService, ConsentDecisions, ConsentRepository],
  exports: [ConsentService],
})
export class ConsentModule {}
