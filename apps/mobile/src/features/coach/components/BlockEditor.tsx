import { Button, Text, colors, radii, spacing } from '@noexcuse/ui';
import { PLAN_LIMITS } from '@noexcuse/contracts';
import { useFieldArray, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { t } from '../../../shared/i18n';
import { newWorkout, type BlockPath, type PlanControl, type WorkoutPath } from '../lib/plan-form';
import { ValueField } from './ValueField';
import { useUndoRemove } from '../lib/undo-remove';
import { UndoRow } from './UndoRow';
import { WorkoutEditor } from './WorkoutEditor';

interface BlockEditorProps {
  readonly control: PlanControl;
  readonly path: BlockPath;
  readonly onRemove: () => void;
}

export function BlockEditor({ control, path, onRemove }: BlockEditorProps) {
  const workouts = useFieldArray({ control, name: `${path}.workouts` });
  const undo = useUndoRemove(useWatch({ control, name: `${path}.workouts` }), workouts.remove, workouts.insert);
  const workoutLimitReached = workouts.fields.length >= PLAN_LIMITS.workoutsPerBlockMax;

  return (
    <View style={styles.card}>
      <Text variant="heading">{t('plan.blockHeading')}</Text>
      <ValueField control={control} name={`${path}.title`} label={t('plan.blockTitle')} />
      {workouts.fields.map((workout, index) => (
        <View key={workout.id} style={styles.item}>
          {undo.removedAt === index ? <UndoRow message={t('plan.workoutRemoved')} onUndo={undo.undo} /> : null}
          <WorkoutEditor control={control} path={`${path}.workouts.${index}` as WorkoutPath} onRemove={() => undo.remove(index)} />
        </View>
      ))}
      {undo.removedAt === workouts.fields.length ? <UndoRow message={t('plan.workoutRemoved')} onUndo={undo.undo} /> : null}
      <Button
        label={t('plan.addWorkout')}
        variant="secondary"
        disabled={workoutLimitReached}
        onPress={() => workouts.append(newWorkout())}
      />
      <Button label={t('plan.remove')} variant="danger" onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: spacing.sm },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border },
});
