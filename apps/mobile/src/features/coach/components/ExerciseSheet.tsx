import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Sheet, Text, TextField, spacing } from '@noexcuse/ui';
import { PLAN_LIMITS } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { RuleWheel } from '../../../shared/components/RuleWheel';
import { EXERCISE_STEPS, TIMED_REPS_STEP } from '../../../shared/forms/exercise-steps';
import type { WheelRule } from '../../../shared/forms/wheel-values';
import { planText, weightRowText } from '../../../shared/format/plan-text';
import { t } from '../../../shared/i18n';
import type { ExerciseFormValues } from '../lib/plan-form';

const TIMED_RULE: WheelRule = { step: TIMED_REPS_STEP, min: TIMED_REPS_STEP, max: PLAN_LIMITS.repsMax };
// The zero row of the upper wheel: one rep target instead of a range.
const NO_UPPER = 0;
const upperRepsText = (reps: number): string => (reps === NO_UPPER ? '—' : String(reps));

interface ExerciseSheetProps {
  // Read once, when the sheet opens.
  readonly initial: ExerciseFormValues;
  // A new exercise is named here; an existing one keeps its name field on the card.
  readonly isNew: boolean;
  readonly onSubmit: (exercise: ExerciseFormValues) => void;
  readonly onClose: () => void;
}

// Prototype t-editor "exW" / "addEx": sets, reps from–to and weight of one planned exercise on wheels.
export function ExerciseSheet({ initial, isNew, onSubmit, onClose }: ExerciseSheetProps) {
  const [draft, setDraft] = useState(initial);
  const [upperReps, setUpperReps] = useState(initial.repsMax > initial.repsMin ? initial.repsMax : NO_UPPER);
  const timed = isTimedExercise(draft.name);
  const repsRule = timed ? TIMED_RULE : EXERCISE_STEPS.repsMin;
  // An upper target below the lower one means no range.
  const exercise = { ...draft, repsMax: Math.max(draft.repsMin, upperReps) };
  const change = (patch: Partial<ExerciseFormValues>) => setDraft((current) => ({ ...current, ...patch }));

  return (
    <Sheet visible title={isNew ? t('plan.newExercise') : draft.name} onClose={onClose} dismissOnBackdrop={false}>
      {isNew ? (
        <TextField
          label={t('plan.exerciseName')}
          value={draft.name}
          onChangeText={(name) => change({ name })}
          maxLength={PLAN_LIMITS.titleMax}
        />
      ) : null}
      <View style={styles.wheels}>
        <RuleWheel caption={t('workout.wheelSets')} rule={EXERCISE_STEPS.sets} value={draft.sets} onChange={(sets) => change({ sets })} />
        {/* The key mounts the wheels anew when the typed name turns reps into seconds. */}
        <RuleWheel
          key={`from-${timed}`}
          caption={t(timed ? 'workout.wheelSeconds' : 'workout.wheelReps')}
          rule={repsRule}
          value={draft.repsMin}
          onChange={(repsMin) => change({ repsMin })}
        />
        <RuleWheel
          key={`to-${timed}`}
          caption={t('plan.wheelUpTo')}
          label={t('plan.repsMax')}
          rule={{ ...repsRule, min: NO_UPPER }}
          value={upperReps}
          format={upperRepsText}
          onChange={setUpperReps}
        />
        <RuleWheel
          caption={t('workout.wheelWeight')}
          rule={EXERCISE_STEPS.weightKg}
          value={draft.weightKg ?? 0}
          format={weightRowText}
          onChange={(kg) => change({ weightKg: kg === 0 ? null : kg })}
        />
      </View>
      <Text variant="heading" style={styles.summary}>
        {planText(exercise)}
      </Text>
      <Button label={t(isNew ? 'plan.addExercise' : 'plan.applyExercise')} disabled={draft.name.trim() === ''} onPress={() => onSubmit(exercise)} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', gap: spacing.xs },
  summary: { textAlign: 'center' },
});
