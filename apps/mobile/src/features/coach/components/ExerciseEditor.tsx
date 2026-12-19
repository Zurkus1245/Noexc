import { useState } from 'react';
import { Button, spacing } from '@noexcuse/ui';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { planText } from '../../../shared/format/plan-text';
import { t } from '../../../shared/i18n';
import type { ExerciseFormValues, ExercisePath, PlanControl } from '../lib/plan-form';
import { ExerciseSheet } from './ExerciseSheet';
import { ValueField } from './ValueField';

interface ExerciseEditorProps {
  readonly control: PlanControl;
  readonly path: ExercisePath;
  readonly onChange: (exercise: ExerciseFormValues) => void;
  readonly onRemove: () => void;
}

// Prototype t-editor: one exercise; its sets, reps and weight read as one line that opens the wheels.
export function ExerciseEditor({ control, path, onChange, onRemove }: ExerciseEditorProps) {
  const exercise = useWatch({ control, name: path });
  const [editing, setEditing] = useState(false);
  const summary = planText(exercise);
  return (
    <View style={styles.card}>
      <ValueField control={control} name={`${path}.name`} label={t('plan.exerciseName')} />
      <Button
        label={summary}
        accessibilityLabel={t('plan.changeExercise', { name: exercise.name, plan: summary })}
        variant="secondary"
        onPress={() => setEditing(true)}
      />
      <ValueField control={control} name={`${path}.note`} label={t('plan.note')} />
      <Button label={t('plan.remove')} variant="danger" onPress={onRemove} />
      {editing ? (
        <ExerciseSheet
          initial={exercise}
          isNew={false}
          onSubmit={(next) => {
            setEditing(false);
            onChange(next);
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
