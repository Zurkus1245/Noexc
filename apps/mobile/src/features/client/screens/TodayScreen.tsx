import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Meter, Screen, ScreenHeader, Text, WeekStrip, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { dayIntakeKcal } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { useWeekNavigation } from '../../../shared/hooks/useWeekNavigation';
import { t } from '../../../shared/i18n';
import { weekEnd } from '../../../shared/week';
import { useMe } from '../../account/hooks/useMe';
import { DayWorkoutCard } from '../components/DayWorkoutCard';
import { WeightSheet } from '../components/WeightSheet';
import { formatDayHeading } from '../../../shared/format/calendar-format';
import { formatNumber } from '../../../shared/format/number';
import { dayTargetOf } from '../lib/day-target';
import { groupByDate, toWeekDays, weekProgress } from '../lib/week-strip';
import { useMyCalendar } from '../hooks/useClientActions';
import { useBodyEntries, useMyNutrition } from '../hooks/useHealthRecords';

// The client's home (prototype c-today): the week at a glance, the chosen day's workout, food eaten against the
// target, the latest weight. Every block reads existing data and fails on its own.
export function TodayScreen() {
  const me = useMe(true);
  if (me.isError) {
    return (
      <Screen>
        <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (me.data === undefined) return <LoadingView />;
  return <Today timeZone={me.data.timezone} name={me.data.displayName} />;
}

function Today({ timeZone, name }: { readonly timeZone: string; readonly name: string }) {
  const { weekStart, days, today } = useWeekNavigation(timeZone);
  const [selected, setSelected] = useState<LocalDate>(today);
  const calendar = useMyCalendar({ from: weekStart, to: weekEnd(weekStart) });
  // The coach may schedule or move a workout while the app is elsewhere: each focus refetches.
  useFocusEffect(
    useCallback(() => {
      void calendar.refetch();
    }, [calendar.refetch]),
  );

  const entries = calendar.data?.items ?? [];
  const entriesByDate = groupByDate(entries);
  const progress = weekProgress(entries);
  return (
    <Screen scroll>
      <ScreenHeader
        title={t('clientToday.greeting', { name })}
        eyebrow={formatDayHeading(today)}
        trailing={<Avatar name={name} />}
      />
      {calendar.isSuccess ? (
        <Text variant="caption" tone="muted">
          {t('clientToday.weekProgress', { done: String(progress.done), total: String(progress.total) })}
        </Text>
      ) : null}
      <WeekStrip days={toWeekDays(days, entriesByDate, today)} selectedKey={selected} onSelect={setSelected} />
      {calendar.isError ? <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} /> : null}
      {calendar.isPending ? <LoadingView /> : null}
      {calendar.isSuccess ? <DayWorkouts date={selected} today={today} entries={entriesByDate.get(selected) ?? []} /> : null}
      <FoodCard today={today} />
      <WeightCard today={today} />
    </Screen>
  );
}

interface DayWorkoutsProps {
  readonly date: LocalDate;
  readonly today: LocalDate;
  readonly entries: readonly CalendarEntry[];
}

function DayWorkouts({ date, today, entries }: DayWorkoutsProps) {
  if (entries.length === 0) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('clientToday.noWorkout')}</Text>
      </Card>
    );
  }
  return (
    <View style={styles.block}>
      {entries.map((entry) => (
        <DayWorkoutCard key={entry.id} entry={entry} isToday={date === today} />
      ))}
    </View>
  );
}

function FoodCard({ today }: { readonly today: LocalDate }) {
  const router = useRouter();
  const nutrition = useMyNutrition({ from: today, to: today });

  if (nutrition.isError) return <ApiErrorBanner error={nutrition.error} onRetry={() => void nutrition.refetch()} />;
  if (nutrition.data === undefined) return null;
  const { entries, days } = nutrition.data;
  const eaten = dayIntakeKcal(entries, days.find((day) => day.date === today)?.kcal ?? null);
  const target = dayTargetOf(nutrition.data).content?.kcal;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/nutrition')}>
      <Card>
        <View style={styles.row}>
          <Text variant="label">{t('clientToday.food')}</Text>
          <Text variant="caption" tone="muted">
            {target === undefined
              ? t('clientToday.eatenNoTarget', { eaten: String(eaten) })
              : t('clientToday.eaten', { eaten: String(eaten), target: String(target) })}
          </Text>
        </View>
        {target === undefined ? null : <Meter value={eaten / target} accessibilityLabel={t('clientToday.foodMeter')} />}
      </Card>
    </Pressable>
  );
}

function WeightCard({ today }: { readonly today: LocalDate }) {
  const body = useBodyEntries();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (body.isError) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (body.data === undefined) return null;
  // Entries come newest first; the latest one with a weight is the current weight.
  const entries = body.data.pages.flatMap((page) => page.items);
  const weightKg = entries.find((entry) => entry.weightKg !== null)?.weightKg ?? null;
  return (
    <Card>
      <View style={styles.row}>
        <View>
          <Text variant="label">{t('clientToday.weight')}</Text>
          <Text variant="caption" tone="muted">
            {weightKg === null ? t('clientToday.noWeight') : t('clientToday.weightValue', { kg: formatNumber(weightKg) })}
          </Text>
        </View>
        <Button label={t('clientToday.addWeight')} variant="secondary" onPress={() => setSheetOpen(true)} />
      </View>
      <WeightSheet
        visible={sheetOpen}
        today={today}
        current={entries.find((entry) => entry.date === today) ?? null}
        latestWeightKg={weightKg}
        onClose={() => setSheetOpen(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
});
