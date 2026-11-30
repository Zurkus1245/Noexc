import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { Avatar, Card, ListRow, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { TodayQueueItem } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { clientStatusKey } from '../../../shared/i18n/link-status';
import { useTodayQueue } from '../hooks/useCoachActions';

// "Today — who needs a reaction": computed by the server on every load; an empty list means all is under control.
export function TodayScreen() {
  const router = useRouter();
  const queue = useTodayQueue();

  useFocusEffect(
    useCallback(() => {
      void queue.refetch();
    }, [queue.refetch]),
  );

  if (queue.isPending) return <LoadingView />;

  return (
    <Screen>
      <ScreenHeader title={t('today.title')} />
      {queue.isError ? <ApiErrorBanner error={queue.error} onRetry={() => void queue.refetch()} /> : null}
      <FlatList
        data={queue.isError ? [] : (queue.data?.items ?? [])}
        keyExtractor={(item) => item.clientId}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Card>
            <ListRow
              title={item.displayName}
              subtitle={reasonOf(item)}
              leading={<Avatar name={item.displayName} />}
              onPress={() => router.push({ pathname: '/clients/[clientId]', params: { clientId: item.clientId } })}
            />
          </Card>
        )}
        refreshControl={<RefreshControl refreshing={queue.isRefetching} onRefresh={() => void queue.refetch()} />}
        ListEmptyComponent={
          queue.isSuccess ? (
            <Card variant="outline">
              <Text tone="muted">{t('today.empty')}</Text>
            </Card>
          ) : undefined
        }
      />
    </Screen>
  );
}

const reasonOf = (item: TodayQueueItem): string =>
  item.clientStatus === 'missed' && item.since !== null ? t('today.missedSince', { date: item.since }) : t(clientStatusKey(item.clientStatus));

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingBottom: spacing.xl },
});
