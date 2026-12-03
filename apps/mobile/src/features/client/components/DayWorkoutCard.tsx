import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Text, colors, spacing } from '@noexcuse/ui';
import type { CalendarEntry } from '@noexcuse/contracts';
import { workoutMinutes } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useWorkoutStart } from '../hooks/useWorkoutStart';
import { isOwnEntry } from '../lib/own-week';

// The Today preview of a workout: its title, size and first exercises. The full list is in the workout screen.
const PREVIEW_EXERCISES = 3;
const MENU_ICON_SIZE = 22;

interface DayWorkoutCardProps {
  readonly entry: CalendarEntry;
  readonly isToday: boolean;
  // Own workouts only: opens the day's actions (the «…» button).
  readonly onMenu?: () => void;
  // Extra actions under the start button (move to today, start early).
  readonly footer?: ReactNode;
}

export function DayWorkoutCard({ entry, isToday, onMenu, footer }: DayWorkoutCardProps) {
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
      <View style={styles.header}>
        <View style={styles.summary}>
          <Text variant="heading">{workout.title}</Text>
          <Text variant="caption" tone="muted">
            {isOwnEntry(entry)
              ? `${entry.blockTitle === null ? '' : `${entry.blockTitle} · `}${t('ownWeek.workoutMeta', { count: String(workout.exercises.length), minutes: String(workoutMinutes(workout)) })}`
              : t('clientToday.exerciseCount', { count: String(workout.exercises.length) })}
          </Text>
        </View>
        {onMenu === undefined ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={t('ownWeek.menu')} onPress={onMenu} hitSlop={spacing.sm}>
            <Icon name="more" size={MENU_ICON_SIZE} color={colors.textMuted} />
          </Pressable>
        )}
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
      {footer}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  summary: { flex: 1, gap: spacing.xs },
  preview: { gap: spacing.xs },
});
