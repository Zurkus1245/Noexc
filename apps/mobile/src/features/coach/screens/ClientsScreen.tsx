import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Screen, ScreenHeader, Text, TextField, spacing } from '@noexcuse/ui';
import type { CoachClientSummary } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { type MessageKey, t } from '../../../shared/i18n';
import type { ClientListFilter } from '../api/coach-api';
import { ClientRow } from '../components/ClientRow';
import { QueueCard } from '../components/QueueCard';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { useCoachClients, useTodayQueue } from '../hooks/useCoachActions';

// Fraction of a screen left below the last row when the next page is requested.
const END_REACHED_THRESHOLD = 0.5;
const SEARCH_DEBOUNCE_MS = 300;

// "Reaction" is the server's Today queue, which is always complete; filtering the paginated list on the phone would
// show a partial list as if it were all of it. The other chips are server filters of the list.
type Filter = 'all' | 'reaction' | 'active' | 'paused';

const FILTERS: readonly { readonly value: Filter; readonly labelKey: MessageKey }[] = [
  { value: 'all', labelKey: 'coachClients.all' },
  { value: 'reaction', labelKey: 'coachClients.reaction' },
  { value: 'active', labelKey: 'coachClients.active' },
  { value: 'paused', labelKey: 'coachClients.paused' },
];

const LIST_FILTER: Record<Exclude<Filter, 'reaction'>, Pick<ClientListFilter, 'status'>> = {
  all: {},
  active: { status: 'active' },
  paused: { status: 'paused' },
};

// Prototype t-clients: one list, the difference is only the filter. The search and the status filter run on the server.
export function ClientsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const name = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const header = (
    <View style={styles.header}>
      <ScreenHeader
        title={t('coach.clientsTitle')}
        trailing={<Button label={t('coach.addClient')} variant="secondary" onPress={() => router.navigate('/invite')} />}
      />
      {filter === 'reaction' ? null : <TextField label={t('coachClients.search')} value={search} onChangeText={setSearch} />}
      <View style={styles.chips}>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={t(option.labelKey)}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </View>
    </View>
  );
  const listFilter = { ...(filter === 'reaction' ? {} : LIST_FILTER[filter]), q: name === '' ? undefined : name };
  return (
    <Screen>{filter === 'reaction' ? <ReactionClients header={header} /> : <AllClients header={header} filter={listFilter} />}</Screen>
  );
}

function AllClients({ header, filter }: { readonly header: ReactElement; readonly filter: ClientListFilter }) {
  const router = useRouter();
  const clients = useCoachClients(filter);
  const items = clients.data?.pages.flatMap((page) => page.items) ?? [];
  const filtered = filter.status !== undefined || filter.q !== undefined;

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
            <Text tone="muted">{t(filtered ? 'coachClients.noMatches' : 'coach.clientsEmpty')}</Text>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
