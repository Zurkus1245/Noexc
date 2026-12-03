import { Button, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t } from '../../../shared/i18n';
import { EXERCISE_STEPS } from '../../../shared/forms/exercise-steps';
import type { ExercisePath, PlanControl } from '../lib/plan-form';
import { ExerciseStepper } from './ExerciseStepper';
import { ValueField } from './ValueField';

interface ExerciseEditorProps {
  readonly control: PlanControl;
  readonly path: ExercisePath;
  readonly onRemove: () => void;
}

// Prototype t-editor: one exercise as steppers (sets × reps × weight × rest); the name and note stay text.
export function ExerciseEditor({ control, path, onRemove }: ExerciseEditorProps) {
  return (
    <View style={styles.card}>
      <ValueField control={control} name={`${path}.name`} label={t('plan.exerciseName')} />
      <View style={styles.row}>
        <ExerciseStepper
          control={control}
          name={`${path}.sets`}
          label={t('plan.sets')}
          caption={t('coach.stepSets')}
          rule={EXERCISE_STEPS.sets}
        />
        <ExerciseStepper
          control={control}
          name={`${path}.repsMin`}
          label={t('plan.repsMin')}
          caption={t('coach.stepRepsMin')}
          rule={EXERCISE_STEPS.repsMin}
        />
        <ExerciseStepper
          control={control}
          name={`${path}.repsMax`}
          label={t('plan.repsMax')}
          caption={t('coach.stepRepsMax')}
          rule={EXERCISE_STEPS.repsMax}
        />
      </View>
      <View style={styles.row}>
        <ExerciseStepper
          control={control}
          name={`${path}.weightKg`}
          label={t('plan.weightKg')}
          caption={t('coach.stepWeight')}
          rule={EXERCISE_STEPS.weightKg}
        />
        <ExerciseStepper
          control={control}
          name={`${path}.restSec`}
          label={t('plan.restSec')}
          caption={t('coach.stepRest')}
          rule={EXERCISE_STEPS.restSec}
          unit={t('coach.stepRestUnit')}
        />
      </View>
      <ValueField control={control} name={`${path}.note`} label={t('plan.note')} />
      <Button label={t('plan.remove')} variant="danger" onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
});
