import type { ConsentType } from '@noexcuse/contracts';
import type { ConsentDb } from './consent.repository';

// Port: coaching ends the client's links when coach_access is withdrawn, without consent importing coaching.
export const CONSENT_WITHDRAWAL_HOOK = Symbol('CONSENT_WITHDRAWAL_HOOK');

export interface ConsentWithdrawalHook {
  // Runs in the transaction that records the withdrawal: both commit together, or neither does.
  onConsentWithdrawn(tx: ConsentDb, userId: string, type: ConsentType): Promise<void>;
}
