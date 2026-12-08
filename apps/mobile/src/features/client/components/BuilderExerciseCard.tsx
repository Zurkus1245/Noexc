import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, Text, TOUCH_TARGET_MIN_HEIGHT, colors, spacing, type IconName } from '@noexcuse/ui';
import { isTimedExercise } from '@noexcuse/domain';
import { ValueStepper } from '../../../shared/components/ValueStepper';
import { formatStepValue } from '../../../shared/forms/exercise-steps';
import { t, type MessageKey } from '../../../shared/i18n';
import { exerciseStepRule, type BuilderExercise, type ExerciseField } from '../lib/builder-form';

interface BuilderExerciseCardProps {
  readonly exercise: BuilderExercise;
  readonly index: number;
  readonly count: number;
  readonly onMove: (direction: 1 | -1) => void;
  readonly onRemove: () => void;
  readonly onStep: (field: ExerciseField, direction: 1 | -1) => void;
  readonly onType: (field: ExerciseField, text: string) => void;
}

const FIELD_LABEL: Record<ExerciseField, MessageKey> = {
  sets: 'builder.fieldSets',
  reps: 'builder.fieldReps',
  weightKg: 'builder.fieldWeight',
  restSec: 'builder.fieldRest',
};

// Prototype builder row: name, move and delete, then sets × reps × weight × rest as steppers that also take typing.
export function BuilderExerciseCard({ exercise, index, count, onMove, onRemove, onStep, onType }: BuilderExerciseCardProps) {
  // The text being typed into one field; on leaving it the stored value shows again (a rejected entry falls back).
  const [draft, setDraft] = useState<{ field: ExerciseField; text: string } | null>(null);
  const fields: readonly ExerciseField[] = ['sets', 'reps', 'weightKg', 'restSec'];
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="label" style={styles.name}>
          {exercise.name}
        </Text>
        <IconAction icon="up" label={t('builder.moveUp')} disabled={index === 0} onPress={() => onMove(-1)} />
        <IconAction icon="down" label={t('builder.moveDown')} disabled={index === count - 1} onPress={() => onMove(1)} />
        <IconAction icon="close" label={t('builder.removeExercise')} onPress={onRemove} />
      </View>
      <View style={styles.grid}>
        {fields.map((field) => {
          const rule = exerciseStepRule(exercise, field);
          const label = field === 'reps' && isTimedExercise(exercise.name) ? 'builder.fieldSeconds' : FIELD_LABEL[field];
          const value = field === 'sets' ? exercise.sets : field === 'reps' ? exercise.reps : exercise[field];
          return (
            <View key={field} style={styles.cell}>
              <ValueStepper
                value={draft?.field === field ? draft.text : formatStepValue(value, rule)}
                caption={t(label)}
                decrementLabel={t('builder.decrease', { label: t(label) })}
                incrementLabel={t('builder.increase', { label: t(label) })}
                onDecrement={() => onStep(field, -1)}
                onIncrement={() => onStep(field, 1)}
                inputLabel={t(label)}
                onChangeText={(text) => {
                  setDraft({ field, text });
                  onType(field, text);
                }}
                onBlur={() => setDraft(null)}
              />
            </View>
          );
        })}
      </View>
    </Card>
  );
}

interface IconActionProps {
  readonly icon: IconName;
  readonly label: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}

function IconAction({ icon, label, disabled = false, onPress }: IconActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.action}
    >
      <Icon name={icon} color={disabled ? colors.disabledText : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flex: 1 },
  action: { width: TOUCH_TARGET_MIN_HEIGHT, height: TOUCH_TARGET_MIN_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm },
  cell: { width: '50%', alignItems: 'center' },
});
