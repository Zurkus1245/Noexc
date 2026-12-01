import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, spacing } from '@noexcuse/ui';
import type { CalendarEntry } from '@noexcuse/contracts';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useWorkoutStart } from '../hooks/useWorkoutStart';

// The Today preview of a plan workout: its title, size and first exercises. The full list is in the workout screen.
const PREVIEW_EXERCISES = 3;

interface DayWorkoutCardProps {
  readonly entry: CalendarEntry;
  readonly isToday: boolean;
}

export function DayWorkoutCard({ entry, isToday }: DayWorkoutCardProps) {
  const flow = useWorkoutStart(entry, isToday);
  const { workout } = entry;

  if (workout === null) {
    return (
      <Card>
        <Text variant="heading">{t('clientCalendar.workoutUnavailable')}</Text>
      </Card>
    );
  }

  const preview = workout.exercises.slice(0, PREVIEW_EXERCISES);
  const hiddenCount = workout.exercises.length - preview.length;
  return (
    <Card>
      <View style={styles.summary}>
        <Text variant="heading">{workout.title}</Text>
        <Text variant="caption" tone="muted">
          {t('clientToday.exerciseCount', { count: String(workout.exercises.length) })}
        </Text>
      </View>
      <View style={styles.preview}>
        {preview.map((exercise) => (
          <Text key={exercise.key} variant="body">
            {t('clientToday.exerciseLine', {
              name: exercise.name,
              sets: String(exercise.sets),
              reps: exercise.repsMin === exercise.repsMax ? String(exercise.repsMin) : `${exercise.repsMin}–${exercise.repsMax}`,
            })}
          </Text>
        ))}
        {hiddenCount > 0 ? (
          <Text variant="caption" tone="muted">
            {t('clientToday.moreExercises', { count: String(hiddenCount) })}
          </Text>
        ) : null}
      </View>
      {flow.isError ? <ApiErrorBanner error={flow.error} /> : null}
      {flow.action === null ? null : (
        <Button
          label={t(flow.action)}
          variant={flow.action === 'workout.view' ? 'secondary' : 'primary'}
          loading={flow.isPending}
          onPress={flow.run}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.xs },
  preview: { gap: spacing.xs },
});
