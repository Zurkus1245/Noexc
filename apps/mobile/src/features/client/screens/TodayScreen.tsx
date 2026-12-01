import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { dayIntakeKcal } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { LoadingView } from '../../../shared/components/LoadingView';
import { t } from '../../../shared/i18n';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { CalendarEntryCard } from '../components/CalendarEntryCard';
import { formatDayHeading } from '../lib/calendar-format';
import { useMyCalendar } from '../hooks/useClientActions';
import { useBodyEntries, useMyNutrition } from '../hooks/useHealthRecords';

// The client's home: today's workouts, food eaten against the target, last weight. Every block reads existing data.
export function TodayScreen() {
  return <MyTodayGate>{(today) => <Today today={today} />}</MyTodayGate>;
}

function Today({ today }: { readonly today: LocalDate }) {
  return (
    <Screen scroll>
      <ScreenHeader title={t('tabs.today')} eyebrow={formatDayHeading(today)} />
      <WorkoutBlock today={today} />
      <FoodBlock today={today} />
      <WeightBlock />
    </Screen>
  );
}

function WorkoutBlock({ today }: { readonly today: LocalDate }) {
  const calendar = useMyCalendar({ from: today, to: today });
  // The coach may schedule or move a workout while the app is elsewhere: each focus refetches.
  useFocusEffect(
    useCallback(() => {
      void calendar.refetch();
    }, [calendar.refetch]),
  );

  if (calendar.isError) return <ApiErrorBanner error={calendar.error} onRetry={() => void calendar.refetch()} />;
  if (calendar.data === undefined) return <LoadingView />;
  const entries = calendar.data.items;
  if (entries.length === 0) {
    return (
      <Card variant="outline">
        <Text tone="muted">{t('clientToday.noWorkout')}</Text>
      </Card>
    );
  }
  return (
    <View style={styles.block}>
      <Text variant="label">{t('clientToday.workout')}</Text>
      {entries.map((entry) => (
        <CalendarEntryCard key={entry.id} entry={entry} isToday />
      ))}
    </View>
  );
}

function FoodBlock({ today }: { readonly today: LocalDate }) {
  const router = useRouter();
  const nutrition = useMyNutrition({ from: today, to: today });

  if (nutrition.isError) return <ApiErrorBanner error={nutrition.error} onRetry={() => void nutrition.refetch()} />;
  if (nutrition.data === undefined) return <LoadingView />;
  const { entries, days, targets } = nutrition.data;
  const eaten = String(dayIntakeKcal(entries, days.find((day) => day.date === today)?.kcal ?? null));
  const target = targets[0]?.content?.kcal;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/nutrition')}>
      <Card>
        <View style={styles.row}>
          <Text variant="label">{t('clientToday.food')}</Text>
          <Text tone="muted">
            {target === undefined ? t('clientToday.eatenNoTarget', { eaten }) : t('clientToday.eaten', { eaten, target: String(target) })}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

function WeightBlock() {
  const router = useRouter();
  const body = useBodyEntries();

  if (body.isError) return <ApiErrorBanner error={body.error} onRetry={() => void body.refetch()} />;
  if (body.data === undefined) return <LoadingView />;
  // Entries come newest first; the latest one with a weight is the current weight.
  const weightKg = body.data.pages.flatMap((page) => page.items).find((entry) => entry.weightKg !== null)?.weightKg ?? null;
  return (
    <Card>
      <View style={styles.row}>
        <View>
          <Text variant="label">{t('clientToday.weight')}</Text>
          <Text tone="muted">{weightKg === null ? t('clientToday.noWeight') : t('clientToday.weightValue', { kg: String(weightKg) })}</Text>
        </View>
        <Button label={t('clientToday.addWeight')} variant="secondary" onPress={() => router.navigate('/progress')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
});
