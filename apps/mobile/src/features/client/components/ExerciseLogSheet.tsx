import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Segmented, Sheet, Text, Wheel, spacing, type WheelProps } from '@noexcuse/ui';
import type { Exercise } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { EXERCISE_STEPS } from '../../../shared/forms/exercise-steps';
import { t } from '../../../shared/i18n';
import { areSameSets, repsRule, resizeSets, wheelValues, type SetValues } from '../lib/set-form';
import { planText, setText, setsText, weightRowText } from '../lib/set-text';

type Mode = 'same' | 'perSet';

const SET_COUNTS = wheelValues(EXERCISE_STEPS.sets, []);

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
  const [repsRows] = useState(() => wheelValues(repsRule(exercise), initial.map((set) => set.reps)));
  const [weightRows] = useState(() => wheelValues(EXERCISE_STEPS.weightKg, initial.map((set) => set.weightKg ?? 0)));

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
        {mode === 'same' ? <LabelledWheel label={t('workout.wheelSets')} values={SET_COUNTS} value={sets.length} onChange={resize} /> : null}
        {/* The key mounts the wheels anew at the values of the chosen set. */}
        <LabelledWheel
          key={`reps-${mode}-${current}`}
          label={t(isTimedExercise(exercise.name) ? 'workout.wheelSeconds' : 'workout.wheelReps')}
          values={repsRows}
          value={shown.reps}
          onChange={(reps) => change({ reps })}
        />
        <LabelledWheel
          key={`weight-${mode}-${current}`}
          label={t('workout.wheelWeight')}
          values={weightRows}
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

function LabelledWheel(props: WheelProps) {
  return (
    <View style={styles.wheel}>
      <Text variant="caption" tone="muted" style={styles.centered}>
        {props.label}
      </Text>
      <Wheel {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.xs },
  wheels: { flexDirection: 'row', gap: spacing.sm },
  wheel: { flex: 1, gap: spacing.xs },
  centered: { textAlign: 'center' },
});
