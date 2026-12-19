import { Inject, Injectable } from '@nestjs/common';
import type { Consent, GrantConsentRequest } from '@noexcuse/contracts';
import { CONSENT_WITHDRAWAL_HOOK, type ConsentWithdrawalHook } from './consent-withdrawal';
import { toConsent } from './consent.mapper';
import { ConsentRepository } from './consent.repository';

// A user's own decision on a consent, with what a withdrawal entails. Apart from ConsentService, which coaching
// depends on: coaching is also the one that reacts here.
@Injectable()
export class ConsentDecisions {
  constructor(
    private readonly repo: ConsentRepository,
    @Inject(CONSENT_WITHDRAWAL_HOOK) private readonly withdrawal: ConsentWithdrawalHook,
  ) {}

  decide(userId: string, decision: GrantConsentRequest): Promise<Consent> {
    return this.repo.transaction(async (tx) => {
      const recorded = await this.repo.append(tx, userId, decision);
      if (!decision.granted) await this.withdrawal.onConsentWithdrawn(tx, userId, decision.type);
      return toConsent(recorded);
    });
  }
}
