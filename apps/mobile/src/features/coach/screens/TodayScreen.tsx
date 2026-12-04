import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Avatar, Card, Kpi, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import { todayInTimeZone } from '@noexcuse/domain';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { formatDayHeading } from '../../../shared/format/calendar-format';
import { QueueCard } from '../components/QueueCard';
import { useCoachClients, useTodayQueue } from '../hooks/useCoachActions';

// "Today — who needs a reaction" (prototype t-today): computed by the server on every load; an empty list means all is
// under control, not "no data".
export function TodayScreen() {
  const queue = useTodayQueue();
  const me = useMe(true).data;

  useFocusEffect(
    useCallback(() => {
      void queue.refetch();
    }, [queue.refetch]),
  );

  if (queue.isPending) return <LoadingView />;
  const failed = blockingError(queue) !== null;
  const items = failed ? [] : (queue.data?.items ?? []);

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.clientId}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader
              title={t('tabs.today')}
              eyebrow={me === undefined ? undefined : formatDayHeading(todayInTimeZone(me.timezone, new Date()))}
              trailing={me === undefined ? undefined : <Avatar name={me.displayName} />}
            />
            <View style={styles.kpis}>
              <ClientsKpi />
              <Kpi label={t('coachToday.waiting')} value={failed ? '—' : String(items.length)} />
            </View>
            {failed ? <ApiErrorBanner error={queue.error} onRetry={() => void queue.refetch()} /> : null}
          </View>
        }
        renderItem={({ item }) => <QueueCard item={item} />}
        refreshControl={<RefreshControl refreshing={queue.isRefetching} onRefresh={() => void queue.refetch()} />}
        ListEmptyComponent={
          !failed ? (
            <Card variant="outline">
              <Text tone="muted">{t('today.empty')}</Text>
            </Card>
          ) : undefined
        }
      />
    </Screen>
  );
}

// The list is paginated, so a count with more pages left is shown as "20+", never as a false total.
function ClientsKpi() {
  const clients = useCoachClients();
  const loaded = clients.data?.pages.reduce((sum, page) => sum + page.items.length, 0);
  const value = loaded === undefined ? '—' : clients.hasNextPage ? t('coachToday.moreClients', { count: String(loaded) }) : String(loaded);
  return <Kpi label={t('coachToday.clients')} value={value} />;
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, paddingBottom: spacing.xl },
  header: { gap: spacing.md },
  kpis: { flexDirection: 'row', gap: spacing.sm },
});
