import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, ListRow, Screen, Text, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { isNotFoundError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { statusLabelKey } from '../../../shared/i18n/link-status';
import { useCoachClient } from '../hooks/useCoachActions';

export function ClientDetailScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const router = useRouter();
  const detail = useCoachClient(clientId);
  const goBack = () => router.back();

  if (detail.isPending) return <LoadingView />;
  if (detail.isError) {
    if (isNotFoundError(detail.error)) {
      return (
        <Screen>
          <Text tone="muted">{t('coach.detailGone')}</Text>
          <Button label={t('common.back')} variant="secondary" onPress={goBack} />
        </Screen>
      );
    }
    return (
      <Screen>
        <ApiErrorBanner error={detail.error} onRetry={() => void detail.refetch()} />
        <Button label={t('common.back')} variant="secondary" onPress={goBack} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.profile}>
        <Avatar name={detail.data.client.displayName} size="lg" />
        <Text variant="title" accessibilityRole="header">
          {detail.data.client.displayName}
        </Text>
        <Text tone="muted">{t(statusLabelKey(detail.data.link.status))}</Text>
      </View>
      <Card>
        <ListRow
          title={t('plan.open')}
          onPress={() => router.push({ pathname: '/clients/[clientId]/plan', params: { clientId } })}
        />
        <ListRow
          title={t('coachCalendar.open')}
          divided
          onPress={() => router.push({ pathname: '/clients/[clientId]/calendar', params: { clientId } })}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
});
