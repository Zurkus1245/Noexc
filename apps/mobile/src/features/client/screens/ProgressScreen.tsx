import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Segmented, Text } from '@noexcuse/ui';
import { BODY_MEASUREMENTS, localDateToUtcMs, type BodyEntry, type LocalDate } from '@noexcuse/contracts';
import { addDays, bodyDeltas } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { BodyEntryRow } from '../../../shared/components/BodyEntryRow';
import { LoadingView } from '../../../shared/components/LoadingView';
import { confirm } from '../../../shared/components/confirm';
import { WeightChart } from '../../../shared/components/WeightChart';
import { t } from '../../../shared/i18n';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { WeightSheet } from '../components/WeightSheet';
import { useBodyEntries, useDeleteBodyEntry, useProgressState } from '../hooks/useHealthRecords';

const PERIOD_DAYS = { '4w': 28, '3m': 91, all: null } as const;
type Period = keyof typeof PERIOD_DAYS;

export function ProgressScreen() {
  return <MyTodayGate>{(today) => <Progress today={today} />}</MyTodayGate>;
}

function Progress({ today }: { readonly today: LocalDate }) {
  const state = useProgressState();
  const entries = useBodyEntries();
  const remove = useDeleteBodyEntry();
  const [period, setPeriod] = useState<Period>('all');
  const [sheetOpen, setSheetOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void state.refetch();
    }, [state.refetch]),
  );

  // Newest first, as the API returns them.
  const loaded = entries.data?.pages.flatMap((page) => page.items) ?? [];
  const deltas = bodyDeltas(loaded);
  const current = loaded.find((entry) => entry.date === today) ?? null;
  const latestWeightKg = loaded.find((entry) => entry.weightKg !== null)?.weightKg ?? null;

  const deleteEntry = async (entry: BodyEntry) => {
    if (await confirm({ title: 'progress.deleteTitle', body: t('progress.deleteBody', { date: entry.date }), confirm: 'common.delete', destructive: true })) {
      remove.mutate(entry.date);
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader title={t('progress.title')} />
      {state.data === undefined ? null : (
        <Text tone="muted">{t(state.data.coachSeesHealthData ? 'progress.coachSees' : 'progress.coachHidden')}</Text>
      )}
      {state.isError ? <ApiErrorBanner error={state.error} onRetry={() => void state.refetch()} /> : null}
      <WeightCard entries={loaded} today={today} period={period} onPeriod={setPeriod} onRecord={() => setSheetOpen(true)} />
      <WeightSheet
        visible={sheetOpen}
        today={today}
        current={current}
        latestWeightKg={latestWeightKg}
        onClose={() => setSheetOpen(false)}
      />
      <Card variant="outline">
        {entries.isError ? <ApiErrorBanner error={entries.error} onRetry={() => void entries.refetch()} /> : null}
        {entries.isPending ? <LoadingView /> : null}
        {entries.isSuccess && loaded.length === 0 ? <Text tone="muted">{t('progress.empty')}</Text> : null}
        {remove.isError ? <ApiErrorBanner error={remove.error} /> : null}
        {loaded.map((entry, index) => (
          <View key={entry.date}>
            <BodyEntryRow entry={entry} deltas={deltas[index] ?? emptyDeltas} />
            <Button label={t('common.delete')} variant="secondary" disabled={remove.isPending} onPress={() => void deleteEntry(entry)} />
          </View>
        ))}
        {entries.hasNextPage ? (
          <Button label={t('coach.loadMore')} variant="secondary" loading={entries.isFetchingNextPage} onPress={() => void entries.fetchNextPage()} />
        ) : null}
      </Card>
    </Screen>
  );
}

const emptyDeltas = Object.fromEntries(BODY_MEASUREMENTS.map((key) => [key, null])) as ReturnType<typeof bodyDeltas>[number];

interface WeightCardProps {
  readonly entries: readonly BodyEntry[];
  readonly today: LocalDate;
  readonly period: Period;
  readonly onPeriod: (period: Period) => void;
  readonly onRecord: () => void;
}

// Weight chart with its period control and the way to log a weight.
function WeightCard({ entries, today, period, onPeriod, onRecord }: WeightCardProps) {
  const days = PERIOD_DAYS[period];
  const fromMs = days === null ? undefined : localDateToUtcMs(addDays(today, -days));
  const hasWeights = entries.some((entry) => entry.weightKg !== null);

  return (
    <Card>
      {hasWeights ? <WeightChart entries={entries} fromMs={fromMs} /> : <Text tone="muted">{t('progress.chartEmpty')}</Text>}
      <Segmented<Period>
        options={[
          { value: '4w', label: t('progress.periodFourWeeks') },
          { value: '3m', label: t('progress.periodThreeMonths') },
          { value: 'all', label: t('progress.periodAll') },
        ]}
        value={period}
        onChange={onPeriod}
      />
      <Button label={t('progress.recordWeight')} variant="secondary" onPress={onRecord} />
    </Card>
  );
}
