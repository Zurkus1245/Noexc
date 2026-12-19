import { Alert } from 'react-native';
import { CONSENT_VERSIONS, type ConsentType, type Role } from '@noexcuse/contracts';
import { type ConsentRecord, currentConsents, hasValidConsent } from '@noexcuse/domain';
import { Checkbox, Text } from '@noexcuse/ui';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { type MessageKey, t } from '../../../shared/i18n';
import { useConsents, useGrantConsents } from '../hooks/useConsentActions';
import { useWithdrawConsent } from '../hooks/useWithdrawConsent';
import { CONSENT_LABEL_KEY } from '../lib/consent-labels';

// Coach access is given with an invite code and its withdrawal ends the link, so it is shown only while it is granted
// (an outdated version included: that one can be confirmed again here). Coaches hold neither it nor health data.
const reviewableConsents = (role: Role, records: readonly ConsentRecord[]): readonly ConsentType[] => {
  if (role !== 'client') return ['marketing'];
  const coachAccess = currentConsents(records).get('coach_access')?.granted === true;
  return ['health_data', ...(coachAccess ? (['coach_access'] as const) : []), 'marketing'];
};

// Withdrawals with consequences are explained and confirmed first.
const WITHDRAWAL_WARNING: Partial<Record<ConsentType, { readonly title: MessageKey; readonly body: MessageKey }>> = {
  health_data: { title: 'settings.withdrawHealthTitle', body: 'settings.withdrawHealthBody' },
  coach_access: { title: 'settings.withdrawCoachTitle', body: 'settings.withdrawCoachBody' },
};

interface ConsentSettingsProps {
  readonly role: Role;
}

export function ConsentSettings({ role }: ConsentSettingsProps) {
  const consents = useConsents(true);
  const grant = useGrantConsents();
  const withdraw = useWithdrawConsent();

  const change = (type: ConsentType, granted: boolean) => {
    if (granted) {
      grant.mutate([{ type, version: CONSENT_VERSIONS[type], granted }]);
      return;
    }
    const warning = WITHDRAWAL_WARNING[type];
    if (warning === undefined) {
      withdraw.mutate(type);
      return;
    }
    Alert.alert(t(warning.title), t(warning.body), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.withdraw'), style: 'destructive', onPress: () => withdraw.mutate(type) },
    ]);
  };

  if (blockingError(consents) !== null) return <ApiErrorBanner error={consents.error} onRetry={() => void consents.refetch()} />;
  const records = consents.data;
  if (records === undefined) return <Text tone="muted">{t('common.loading')}</Text>;

  return (
    <>
      <Text variant="label">{t('client.consentLegend')}</Text>
      {reviewableConsents(role, records).map((type) => (
        <Checkbox
          key={type}
          label={t(CONSENT_LABEL_KEY[type])}
          checked={hasValidConsent(records, type)}
          disabled={grant.isPending || withdraw.isPending}
          onChange={(granted) => change(type, granted)}
        />
      ))}
      {grant.isError ? <ApiErrorBanner error={grant.error} /> : null}
      {withdraw.isError ? <ApiErrorBanner error={withdraw.error} /> : null}
    </>
  );
}
