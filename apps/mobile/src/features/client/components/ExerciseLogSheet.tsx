import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Segmented, Sheet, Text, spacing } from '@noexcuse/ui';
import type { Exercise } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { RuleWheel } from '../../../shared/components/RuleWheel';
import { EXERCISE_STEPS } from '../../../shared/forms/exercise-steps';
import { planText, weightRowText } from '../../../shared/format/plan-text';
import { t } from '../../../shared/i18n';
import { areSameSets, repsRule, resizeSets, type SetValues } from '../lib/set-form';
import { setText, setsText } from '../lib/set-text';

type Mode = 'same' | 'perSet';

interface ExerciseLogSheetProps {
  readonly exercise: Exercise;
  // Read once, when the sheet opens.
  readonly initial: readonly SetValues[];
  readonly saving: boolean;
  readonly error: unknown;
  readonly onSave: (values: readonly SetValues[]) => void;
  readonly onClose: () => void;
}

// The whole exercise on wheels: sets, reps and weight at once, or every set on its own when they differed.
export function ExerciseLogSheet({ exercise, initial, saving, error, onSave, onClose }: ExerciseLogSheetProps) {
  const [sets, setSets] = useState(initial);
  const [mode, setMode] = useState<Mode>(() => (areSameSets(initial) ? 'same' : 'perSet'));
  const [current, setCurrent] = useState(0);

  const shown = sets[mode === 'same' ? 0 : current];
  if (shown === undefined) return null;

  const change = (patch: Partial<SetValues>) =>
    setSets(sets.map((set, index) => (mode === 'same' || index === current ? { ...set, ...patch } : set)));
  const resize = (count: number) => {
    setSets(resizeSets(sets, count));
    setCurrent(Math.min(current, count - 1));
  };
  const choose = (next: Mode) => {
    if (next === 'same') setSets(sets.map(() => shown));
    setMode(next);
    setCurrent(0);
  };

  return (
    <Sheet visible title={exercise.name} onClose={onClose} dismissOnBackdrop={false}>
      <Text variant="caption" tone="muted">
        {t('workout.plan', { plan: planText(exercise) })}
      </Text>
      <Segmented
        value={mode}
        onChange={choose}
        options={[
          { value: 'same', label: t('workout.modeSame') },
          { value: 'perSet', label: t('workout.modePerSet') },
        ]}
      />
      {mode === 'perSet' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="−" accessibilityLabel={t('workout.removeSet')} onPress={() => resize(Math.max(EXERCISE_STEPS.sets.min, sets.length - 1))} />
          {sets.map((set, index) => (
            <Chip
              key={index}
              label={`${index + 1} · ${setText(set)}`}
              accessibilityLabel={t('workout.setNumber', { number: String(index + 1), set: setText(set) })}
              selected={index === current}
              onPress={() => setCurrent(index)}
            />
          ))}
          <Chip label="+" accessibilityLabel={t('workout.addSet')} onPress={() => resize(Math.min(EXERCISE_STEPS.sets.max, sets.length + 1))} />
        </ScrollView>
      ) : null}
      <View style={styles.wheels}>
        {mode === 'same' ? <RuleWheel caption={t('workout.wheelSets')} rule={EXERCISE_STEPS.sets} value={sets.length} onChange={resize} /> : null}
        {/* The key mounts the wheels anew at the values of the chosen set. */}
        <RuleWheel
          key={`reps-${mode}-${current}`}
          caption={t(isTimedExercise(exercise.name) ? 'workout.wheelSeconds' : 'workout.wheelReps')}
          rule={repsRule(exercise)}
          value={shown.reps}
          onChange={(reps) => change({ reps })}
        />
        <RuleWheel
          key={`weight-${mode}-${current}`}
          caption={t('workout.wheelWeight')}
          rule={EXERCISE_STEPS.weightKg}
          value={shown.weightKg ?? 0}
          format={weightRowText}
          onChange={(kg) => change({ weightKg: kg === 0 ? null : kg })}
        />
      </View>
      <Text variant="heading" style={styles.centered}>
        {setsText(exercise, sets)}
      </Text>
      {error === null ? null : <ApiErrorBanner error={error} />}
      <Button label={t('workout.saveExercise')} loading={saving} onPress={() => onSave(sets)} />
      <Button label={t('common.cancel')} variant="ghost" disabled={saving} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.xs },
  wheels: { flexDirection: 'row', gap: spacing.sm },
  centered: { textAlign: 'center' },
});
