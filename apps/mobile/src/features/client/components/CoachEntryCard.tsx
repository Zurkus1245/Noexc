import { StyleSheet, View } from 'react-native';
import { Button, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { startOfWeek } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useMoveMyEntry } from '../hooks/useOwnSchedule';
import { canMoveCoachEntryToToday } from '../lib/own-week';
import { weekdayLabel } from '../lib/week-strip';
import { DayWorkoutCard } from './DayWorkoutCard';

// A coach's workout; a missed one of this week can be moved to today, and the coach sees the new day.
export function CoachEntryCard({ entry, today, isToday }: { readonly entry: CalendarEntry; readonly today: LocalDate; readonly isToday: boolean }) {
  const move = useMoveMyEntry();
  const footer = canMoveCoachEntryToToday(entry, today, startOfWeek(today)) ? (
    <View style={styles.footer}>
      <Text tone="muted">{t('clientToday.coachMissedMove', { day: weekdayLabel(entry.date) })}</Text>
      {move.isError ? <ApiErrorBanner error={move.error} /> : null}
      <Button
        variant="secondary"
        label={t('ownWeek.moveToToday')}
        loading={move.isPending}
        onPress={() => move.mutate({ entryId: entry.id, date: today })}
      />
    </View>
  ) : null;
  return <DayWorkoutCard entry={entry} isToday={isToday} footer={footer} />;
}

const styles = StyleSheet.create({
  footer: { gap: spacing.sm },
});
