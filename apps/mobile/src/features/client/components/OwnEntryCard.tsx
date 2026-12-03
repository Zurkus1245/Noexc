import { StyleSheet, View } from 'react-native';
import { Button, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useMoveOwnEntry, useStartOwnEntryEarly } from '../hooks/useOwnSchedule';
import { canMoveToToday, canOpenMenu, canStartEarly } from '../lib/own-week';
import { weekdayLabel } from '../lib/week-strip';
import { DayWorkoutCard } from './DayWorkoutCard';

interface OwnEntryCardProps {
  readonly entry: CalendarEntry;
  readonly today: LocalDate;
  readonly currentWeekStart: LocalDate;
  readonly hasOwnToday: boolean;
  readonly onMenu: () => void;
}

// An own workout with the actions its day allows: move a missed one to today, or start a future one early.
export function OwnEntryCard({ entry, today, currentWeekStart, hasOwnToday, onMenu }: OwnEntryCardProps) {
  const move = useMoveOwnEntry();
  const early = useStartOwnEntryEarly(entry.id);
  const movable = canMoveToToday(entry, today, currentWeekStart, hasOwnToday);
  const earlyStart = canStartEarly(entry, today, hasOwnToday);

  const footer = movable ? (
    <View style={styles.footer}>
      <Text tone="muted">{t('ownWeek.missedMove', { day: weekdayLabel(entry.date) })}</Text>
      {move.isError ? <ApiErrorBanner error={move.error} /> : null}
      <Button
        variant="secondary"
        label={t('ownWeek.moveToToday')}
        loading={move.isPending}
        onPress={() => move.mutate({ entryId: entry.id, date: today })}
      />
    </View>
  ) : earlyStart ? (
    <View style={styles.footer}>
      {early.isError ? <ApiErrorBanner error={early.error} /> : null}
      <Button label={t('ownWeek.startEarly')} loading={early.isPending} onPress={() => early.mutate(today)} />
    </View>
  ) : null;

  return (
    <DayWorkoutCard
      entry={entry}
      isToday={entry.date === today}
      onMenu={canOpenMenu(entry, today) ? onMenu : undefined}
      footer={footer}
    />
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.sm },
});
