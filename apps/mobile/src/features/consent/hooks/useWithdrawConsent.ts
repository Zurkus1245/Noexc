import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CONSENT_VERSIONS, type ConsentType } from '@noexcuse/contracts';
import { useApi } from '../../../shared/api/api-context';
import { useIdempotencyKey } from '../../../shared/api/idempotency';
import { eraseOfflineData } from '../../../shared/offline/connection';
import { cancelReminders } from '../../../shared/reminders/notifier';
import { consentsQueryKey } from '../api/consent-api';

// A withdrawal changes far more than the consent list: the server ends the coach link with coach_access and refuses
// health records without health_data, so every loaded screen is read again.
export const useWithdrawConsent = () => {
  const api = useApi();
  const queryClient = useQueryClient();
  const key = useIdempotencyKey();
  return useMutation({
    mutationFn: (type: ConsentType) => {
      const decision = { type, version: CONSENT_VERSIONS[type], granted: false };
      return api.consents.grant(decision, { idempotencyKey: key.keyFor(decision) });
    },
    onSuccess: async (_consent, type) => {
      const isHealth = type === 'health_data';
      try {
        // The copy on this phone is health data too (ADR 0016 §6).
        if (isHealth) await eraseOfflineData();
      } finally {
        // First the consents: the account gate leaves the screens that would schedule the reminders again.
        await queryClient.invalidateQueries({ queryKey: consentsQueryKey });
        if (isHealth) await cancelReminders();
        await queryClient.invalidateQueries();
      }
    },
    onSettled: (_data, error) => key.settle(error),
  });
};
