import { Button, Card, Text, borders, colors, spacing } from '@noexcuse/ui';
import type { CalendarEntry, DayStatus, LocalDate, UnscheduledWorkout } from '@noexcuse/contracts';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { DayStatusText } from '../../../shared/components/DayStatusText';
import { t } from '../../../shared/i18n';
import { dayLabel } from '../lib/calendar-labels';
import { WorkoutPicker } from './WorkoutPicker';

interface CalendarDayProps {
  readonly clientId: string;
  readonly date: LocalDate;
  readonly entries: readonly CalendarEntry[];
  readonly unscheduled: readonly UnscheduledWorkout[];
  readonly busy: boolean;
  readonly assigning: boolean;
  readonly onAssign: (date: LocalDate) => void;
  readonly onCloseAssign: () => void;
  readonly onMove: (entry: CalendarEntry, days: number) => void;
  readonly onRemove: (entry: CalendarEntry) => void;
}

const MOVE_EARLIER_DAYS = -1;
const MOVE_LATER_DAYS = 1;

export function CalendarDay({
  clientId,
  date,
  entries,
  unscheduled,
  busy,
  assigning,
  onAssign,
  onCloseAssign,
  onMove,
  onRemove,
}: CalendarDayProps) {
  return (
    <Card>
      <Text variant="heading">{dayLabel(date)}</Text>
      {entries.length + unscheduled.length === 0 ? <Text tone="muted">{t('coachCalendar.empty')}</Text> : null}
      {entries.map((entry) => (
        <View key={entry.id} style={[styles.entry, styles.divided]}>
          <WorkoutHeading
            blockTitle={entry.blockTitle}
            title={entry.workout?.title ?? t('coachCalendar.unknownWorkout')}
            status={entry.dayStatus}
          />
          {entry.log === null ? (
            <View style={styles.actions}>
              <Button
                label={t('coachCalendar.moveEarlier')}
                variant="secondary"
                disabled={busy}
                onPress={() => onMove(entry, MOVE_EARLIER_DAYS)}
              />
              <Button
                label={t('coachCalendar.moveLater')}
                variant="secondary"
                disabled={busy}
                onPress={() => onMove(entry, MOVE_LATER_DAYS)}
              />
              <Button
                label={t('coachCalendar.remove')}
                variant="danger"
                disabled={busy}
                onPress={() => onRemove(entry)}
              />
            </View>
          ) : (
            // A logged entry is history: it opens the fact instead of offering move or remove.
            <FactButton clientId={clientId} logId={entry.log.id} />
          )}
        </View>
      ))}
      {unscheduled.map((workout) => (
        <View key={workout.log.id} style={[styles.entry, styles.divided]}>
          <WorkoutHeading blockTitle={workout.blockTitle} title={workout.title} status={workout.dayStatus} />
          <Text variant="caption" tone="muted">
            {t('coachCalendar.unscheduled')}
          </Text>
          <FactButton clientId={clientId} logId={workout.log.id} />
        </View>
      ))}
      {assigning ? (
        <WorkoutPicker clientId={clientId} date={date} onDone={onCloseAssign} />
      ) : (
        <Button
          label={t('coachCalendar.assign')}
          variant="secondary"
          disabled={busy}
          onPress={() => onAssign(date)}
        />
      )}
    </Card>
  );
}

interface WorkoutHeadingProps {
  readonly blockTitle: string | null;
  readonly title: string;
  readonly status: DayStatus;
}

function WorkoutHeading({ blockTitle, title, status }: WorkoutHeadingProps) {
  return (
    <>
      {blockTitle === null ? null : (
        <Text variant="caption" tone="muted">
          {blockTitle}
        </Text>
      )}
      <Text variant="label">{title}</Text>
      <DayStatusText status={status} />
    </>
  );
}

function FactButton({ clientId, logId }: { readonly clientId: string; readonly logId: string }) {
  const router = useRouter();
  return (
    <Button label={t('coachFact.open')} variant="secondary" onPress={() => router.push(`/clients/${clientId}/log/${logId}`)} />
  );
}

const styles = StyleSheet.create({
  entry: { gap: spacing.xs, paddingTop: spacing.sm },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider },
  actions: { gap: spacing.sm },
});
