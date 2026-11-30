import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, borders, colors, spacing, TOUCH_TARGET_MIN_HEIGHT } from '@noexcuse/ui';
import type { Workout } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { ExerciseDetail } from './ExerciseDetail';

const POSITION_WIDTH = 24;

interface WorkoutCollapsibleProps {
  readonly workout: Workout;
  // 1-based position in its block, shown as the row number.
  readonly position: number;
}

// Collapsed by default so a long plan stays scannable; exercises appear on tap.
export function WorkoutCollapsible({ workout, position }: WorkoutCollapsibleProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.workout}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.row}
      >
        <Text variant="label" tone="muted" style={styles.position}>
          {String(position)}
        </Text>
        <View style={styles.text}>
          <Text variant="label">{workout.title}</Text>
          <Text variant="caption" tone="muted">
            {t('clientPlan.exerciseCount', { count: String(workout.exercises.length) })}
          </Text>
        </View>
        <Text variant="caption" tone="muted">
          {expanded ? t('clientPlan.hideExercises') : t('clientPlan.showExercises')}
        </Text>
      </Pressable>
      {expanded ? (
        <View style={styles.exercises}>
          {workout.exercises.map((exercise) => (
            <ExerciseDetail key={exercise.key} exercise={exercise} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  workout: { borderTopWidth: borders.hairline, borderTopColor: colors.divider },
  row: {
    minHeight: TOUCH_TARGET_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  position: { width: POSITION_WIDTH },
  text: { flex: 1, gap: spacing.xs },
  exercises: {
    gap: spacing.md,
    paddingBottom: spacing.md,
    paddingLeft: POSITION_WIDTH + spacing.md,
  },
});
