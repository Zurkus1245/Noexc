import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ApiError } from '@noexcuse/api-client';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { DayStatusText } from '../../../shared/components/DayStatusText';
import { t } from '../../../shared/i18n';
import { useStartWorkout } from '../hooks/useWorkoutLog';
import { ExerciseDetail } from './ExerciseDetail';

interface CalendarEntryCardProps {
  readonly entry: CalendarEntry;
  readonly isToday: boolean;
}

// The workout as stored in the plan, its day status, and the way into the log: start today's workout, continue it,
// or view a recorded one (a past day is read-only).
export function CalendarEntryCard({ entry, isToday }: CalendarEntryCardProps) {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const start = useStartWorkout();
  // One log id per card: a retry after a lost answer repeats the same start instead of racing a second one.
  const logId = useRef(randomUUID()).current;
  const openLog = (logId: string) => router.push(`/workout/${logId}`);
  const action = logAction(entry, isToday);
  // Started on another device: the conflict names that log, so it opens instead of showing an error.
  const openStartedElsewhere = (error: unknown) => {
    const existing = error instanceof ApiError && error.code === 'WORKOUT_ALREADY_LOGGED' ? error.errors[0]?.message : undefined;
    if (existing !== undefined) openLog(existing);
  };
  const { workout } = entry;
  const coachLabel = entry.coachId === null ? t('clientCalendar.coachUnavailable') : t('clientCalendar.fromCoach');

  const summary = (
    <View style={styles.summary}>
      <Text variant="heading">{workout?.title ?? t('clientCalendar.workoutUnavailable')}</Text>
      {entry.blockTitle === null ? null : (
        <Text variant="caption" tone="muted">
          {entry.blockTitle}
        </Text>
      )}
      <Text variant="caption" tone="muted">
        {coachLabel}
      </Text>
      <DayStatusText status={entry.dayStatus} />
    </View>
  );

  if (workout === null) return <Card>{summary}</Card>;

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
      >
        {summary}
        <Text variant="label" tone="muted">
          {expanded ? t('clientCalendar.hideExercises') : t('clientCalendar.showExercises')}
        </Text>
      </Pressable>
      {expanded ? (
        <View style={styles.exercises}>
          {workout.exercises.map((exercise) => (
            <ExerciseDetail key={exercise.key} exercise={exercise} />
          ))}
        </View>
      ) : null}
      {start.isError ? <ApiErrorBanner error={start.error} /> : null}
      {action === null ? null : (
        <Button
          label={t(action)}
          variant={action === 'workout.view' ? 'secondary' : 'primary'}
          loading={start.isPending}
          onPress={() =>
            entry.log === null
              ? start.mutate({ id: logId, calendarEntryId: entry.id }, { onSuccess: (log) => openLog(log.id), onError: openStartedElsewhere })
              : openLog(entry.log.id)
          }
        />
      )}
    </Card>
  );
}

function logAction(entry: CalendarEntry, isToday: boolean): 'workout.start' | 'workout.continue' | 'workout.view' | null {
  if (entry.log === null) return isToday ? 'workout.start' : null;
  return isToday && entry.log.status === 'in_progress' ? 'workout.continue' : 'workout.view';
}

const styles = StyleSheet.create({
  summary: { gap: spacing.xs },
  exercises: { gap: spacing.md, paddingTop: spacing.sm },
});
