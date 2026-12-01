import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Segmented, Text, spacing } from '@noexcuse/ui';
import type { CoachClientSummary } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { ClientRow } from '../components/ClientRow';
import { QueueCard } from '../components/QueueCard';
import { useCoachClients, useTodayQueue } from '../hooks/useCoachActions';

// Fraction of a screen left below the last row when the next page is requested.
const END_REACHED_THRESHOLD = 0.5;

type Filter = 'all' | 'reaction';

// Prototype t-clients: one list, the difference is only the filter. "Reaction" is the server's Today queue, which is
// always complete; filtering the paginated list on the phone would show a partial list as if it were all of it.
export function ClientsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const header = (
    <View style={styles.header}>
      <ScreenHeader
        title={t('coach.clientsTitle')}
        trailing={<Button label={t('coach.addClient')} variant="secondary" onPress={() => router.navigate('/invite')} />}
      />
      <Segmented
        options={[
          { value: 'all', label: t('coachClients.all') },
          { value: 'reaction', label: t('coachClients.reaction') },
        ]}
        value={filter}
        onChange={setFilter}
      />
    </View>
  );
  return <Screen>{filter === 'all' ? <AllClients header={header} /> : <ReactionClients header={header} />}</Screen>;
}

function AllClients({ header }: { readonly header: ReactElement }) {
  const router = useRouter();
  const clients = useCoachClients();
  const items = clients.data?.pages.flatMap((page) => page.items) ?? [];

  const openClient = useCallback(
    (client: CoachClientSummary) => router.push({ pathname: '/clients/[clientId]', params: { clientId: client.clientId } }),
    [router],
  );

  const loadMore = () => {
    if (clients.hasNextPage && !clients.isFetchingNextPage) void clients.fetchNextPage();
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(client) => client.id}
      renderItem={({ item }) => <ClientRow client={item} onPress={openClient} />}
      contentContainerStyle={styles.list}
      onEndReached={loadMore}
      onEndReachedThreshold={END_REACHED_THRESHOLD}
      refreshControl={
        <RefreshControl refreshing={clients.isRefetching && !clients.isFetchingNextPage} onRefresh={() => void clients.refetch()} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          {clients.isError ? <ApiErrorBanner error={clients.error} onRetry={() => void clients.refetch()} /> : null}
        </View>
      }
      ListEmptyComponent={
        clients.isSuccess ? (
          <Card variant="outline">
            <Text tone="muted">{t('coach.clientsEmpty')}</Text>
          </Card>
        ) : undefined
      }
      ListFooterComponent={
        clients.hasNextPage ? (
          <Button label={t('coach.loadMore')} variant="secondary" loading={clients.isFetchingNextPage} onPress={loadMore} />
        ) : undefined
      }
    />
  );
}

function ReactionClients({ header }: { readonly header: ReactElement }) {
  const queue = useTodayQueue();
  return (
    <FlatList
      data={queue.data?.items ?? []}
      keyExtractor={(item) => item.clientId}
      renderItem={({ item }) => <QueueCard item={item} />}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={queue.isRefetching} onRefresh={() => void queue.refetch()} />}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          {queue.isError ? <ApiErrorBanner error={queue.error} onRetry={() => void queue.refetch()} /> : null}
        </View>
      }
      ListEmptyComponent={
        queue.isSuccess ? (
          <Card variant="outline">
            <Text tone="muted">{t('today.empty')}</Text>
          </Card>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, paddingBottom: spacing.xl },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
});
