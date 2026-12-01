import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Avatar, Button, Card, ListRow, Screen, Segmented, Text, spacing } from '@noexcuse/ui';
import { todayInTimeZone } from '@noexcuse/domain';
import { StyleSheet, View } from 'react-native';
import { isNotFoundError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { statusLabelKey } from '../../../shared/i18n/link-status';
import { BodyEntriesCard } from '../components/BodyEntriesCard';
import { NutritionTargetCard } from '../components/NutritionTargetCard';
import { useCoachClient } from '../hooks/useCoachActions';

type Section = 'plan' | 'food' | 'progress';

// Prototype t-client: who the client is, then one section at a time — plan, nutrition, progress.
export function ClientDetailScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const router = useRouter();
  const detail = useCoachClient(clientId);
  const [section, setSection] = useState<Section>('plan');
  const goBack = () => router.back();

  if (detail.isPending) return <LoadingView />;
  if (detail.isError) {
    return (
      <Screen>
        {isNotFoundError(detail.error) ? (
          <Text tone="muted">{t('coach.detailGone')}</Text>
        ) : (
          <ApiErrorBanner error={detail.error} onRetry={() => void detail.refetch()} />
        )}
        <Button label={t('common.back')} variant="secondary" onPress={goBack} />
      </Screen>
    );
  }

  const { client, link } = detail.data;
  return (
    <Screen scroll>
      <View style={styles.profile}>
        <Avatar name={client.displayName} size="lg" />
        <View style={styles.text}>
          <Text variant="title" accessibilityRole="header">
            {client.displayName}
          </Text>
          <Text variant="caption" tone="muted">
            {t(statusLabelKey(link.status))}
          </Text>
        </View>
      </View>
      <Segmented
        options={[
          { value: 'plan', label: t('coachClient.plan') },
          { value: 'food', label: t('coachClient.food') },
          { value: 'progress', label: t('coachClient.progress') },
        ]}
        value={section}
        onChange={setSection}
      />
      {section === 'plan' ? <PlanSection clientId={clientId} /> : null}
      {section === 'food' ? <NutritionTargetCard clientId={clientId} today={todayInTimeZone(client.timezone, new Date())} /> : null}
      {section === 'progress' ? <BodyEntriesCard clientId={clientId} /> : null}
    </Screen>
  );
}

function PlanSection({ clientId }: { readonly clientId: string }) {
  const router = useRouter();
  const params = { clientId };
  return (
    <Card>
      <Button label={t('coachClient.editPlan')} onPress={() => router.push({ pathname: '/clients/[clientId]/plan', params })} />
      <ListRow
        title={t('coachCalendar.open')}
        divided
        onPress={() => router.push({ pathname: '/clients/[clientId]/calendar', params })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
});
