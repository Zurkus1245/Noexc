import type { ConsentType } from '@noexcuse/contracts';
import type { MessageKey } from '../../../shared/i18n';

export const CONSENT_LABEL_KEY = {
  adult: 'survey.consentAdult',
  tos: 'entry.consentTos',
  health_data: 'entry.consentHealth',
  coach_access: 'client.consent.coach_access',
  marketing: 'entry.consentMarketing',
} as const satisfies Record<ConsentType, MessageKey>;

// Sub-text under a consent row; only the types the entry form shows have one.
export const CONSENT_HINT_KEY: Partial<Record<ConsentType, MessageKey>> = {
  tos: 'entry.consentTosHint',
  health_data: 'entry.consentHealthHint',
  marketing: 'entry.consentMarketingHint',
};
