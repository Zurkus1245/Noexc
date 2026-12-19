import { CONSENT_VERSIONS, type ConsentType, type GrantConsentRequest, type Role } from '@noexcuse/contracts';
import { Button, Card, Checkbox, Screen, ScreenHeader, Text, borders, colors, spacing } from '@noexcuse/ui';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useGrantConsents } from '../hooks/useConsentActions';
import { CONSENT_HINT_KEY, CONSENT_LABEL_KEY } from '../lib/consent-labels';
import { requiredConsentTypes } from '../lib/required-consents';

const OPTIONAL_CONSENT: ConsentType = 'marketing';

const toGrant = (type: ConsentType): GrantConsentRequest => ({
  type,
  version: CONSENT_VERSIONS[type],
  granted: true,
});

interface ConsentFormProps {
  readonly role: Role;
  // What stays reachable without the consents, under the form.
  readonly children?: ReactNode;
}

// Nothing is pre-checked: each consent is an explicit decision. Next stays blocked until the mandatory ones
// are checked; only checked consents are sent, each at the current version.
export function ConsentForm({ role, children }: ConsentFormProps) {
  const required = requiredConsentTypes(role);
  const [checked, setChecked] = useState<Partial<Record<ConsentType, boolean>>>({});
  const grant = useGrantConsents();
  const canContinue = required.every((type) => checked[type] === true);

  const submit = () => {
    const granted = [...required, ...(checked[OPTIONAL_CONSENT] === true ? [OPTIONAL_CONSENT] : [])];
    grant.mutate(granted.map(toGrant));
  };

  return (
    <Screen scroll>
      <ScreenHeader title={t('entry.consentTitle')} />
      <Card>
        {[...required, OPTIONAL_CONSENT].map((type, index) => {
          const hintKey = CONSENT_HINT_KEY[type];
          return (
            <View key={type} style={[styles.consent, index > 0 && styles.divided]}>
              <Checkbox
                label={t(CONSENT_LABEL_KEY[type])}
                checked={checked[type] === true}
                onChange={(value) => setChecked((previous) => ({ ...previous, [type]: value }))}
              />
              {hintKey === undefined ? null : (
                <Text variant="caption" tone="muted">
                  {t(hintKey)}
                </Text>
              )}
            </View>
          );
        })}
      </Card>
      {canContinue ? null : <Text tone="muted">{t('consent.requiredHint')}</Text>}
      {grant.isError ? <ApiErrorBanner error={grant.error} onRetry={submit} /> : null}
      <Button label={t('entry.next')} disabled={!canContinue} loading={grant.isPending} onPress={submit} />
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  consent: { gap: spacing.xs, paddingVertical: spacing.xs },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider },
});
