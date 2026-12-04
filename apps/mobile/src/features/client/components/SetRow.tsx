import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, CheckButton, Stepper, Text, spacing } from '@noexcuse/ui';
import type { Exercise, SetLog } from '@noexcuse/contracts';
import { EXERCISE_STEPS, formatStepValue } from '../../../shared/forms/exercise-steps';
import { t } from '../../../shared/i18n';
import { isVersionConflictError, presentError } from '../../../shared/api/api-error';
import { isSetRefused } from '../lib/set-errors';
import { usePutSet } from '../hooks/useWorkoutLog';
import { REPS_STEP, WEIGHT_STEP_KG, initialSetValues, stepReps, stepWeight, toSetBody, type SetValues } from '../lib/set-form';

// Column header of the set grid: index | weight | reps | check. Same widths as SetRow.
export function SetRowHeader() {
  return (
    <View style={styles.grid}>
      <Text variant="caption" tone="muted" style={styles.index}>
        {t('workout.colIndex')}
      </Text>
      <Text variant="caption" tone="muted" style={styles.column}>
        {t('workout.colWeight')}
      </Text>
      <Text variant="caption" tone="muted" style={styles.column}>
        {t('workout.colReps')}
      </Text>
      <View style={styles.check} />
    </View>
  );
}

interface SetRowProps {
  readonly logId: string;
  readonly exercise: Exercise;
  readonly setIndex: number;
  readonly logged: SetLog | undefined;
  // Where the weight starts until the client changes it (suggestedWeight): it follows the sets logged above.
  readonly startWeightKg: number | null;
  readonly editable: boolean;
  readonly onSaved: (exercise: Exercise, setIndex: number) => void;
  readonly onLinkLost: (error: unknown) => void;
}

// One planned set. The set id is fixed for the row, so a retry resends the same id and the server replaces, never
// duplicates. The check is one-way: once the server has the set it stays checked and ignores presses.
export function SetRow({ logId, exercise, setIndex, logged, startWeightKg, editable, onSaved, onLinkLost }: SetRowProps) {
  const setId = useRef(logged?.id ?? randomUUID()).current;
  const save = usePutSet(logId);
  const [changed, setChanged] = useState<SetValues | null>(null);
  const refused = save.isError && isSetRefused(save.error);
  // After a refusal the server's set is the truth, not what was typed here.
  const values = (refused && logged !== undefined ? null : changed) ?? initialSetValues(exercise, logged, startWeightKg);
  const checked = logged !== undefined || save.isSuccess;
  const locked = !editable || checked || save.isPending;

  const submit = () => {
    // Keep what was sent on screen: the suggestion may move on while the request runs.
    setChanged(values);
    save.mutate(
      { setId, body: toSetBody(exercise, setIndex, values) },
      { onSuccess: () => onSaved(exercise, setIndex), onError: onLinkLost },
    );
  };

  const status = save.isPending ? t('workout.saving') : save.isError ? errorText(save.error) : null;

  return (
    <View style={styles.wrap}>
      <View style={[styles.grid, checked && styles.done]}>
        <Text variant="label" style={styles.index}>
          {String(setIndex)}
        </Text>
        <View style={styles.column}>
          <Stepper
            size="compact"
            value={formatStepValue(values.weightKg, EXERCISE_STEPS.weightKg)}
            decrementLabel={t('workout.weightDown')}
            incrementLabel={t('workout.weightUp')}
            disabled={locked}
            onDecrement={() => setChanged({ ...values, weightKg: stepWeight(values.weightKg, -WEIGHT_STEP_KG) })}
            onIncrement={() => setChanged({ ...values, weightKg: stepWeight(values.weightKg, WEIGHT_STEP_KG) })}
          />
        </View>
        <View style={styles.column}>
          <Stepper
            size="compact"
            value={String(values.reps)}
            decrementLabel={t('workout.repsDown')}
            incrementLabel={t('workout.repsUp')}
            disabled={locked}
            onDecrement={() => setChanged({ ...values, reps: stepReps(values.reps, -REPS_STEP) })}
            onIncrement={() => setChanged({ ...values, reps: stepReps(values.reps, REPS_STEP) })}
          />
        </View>
        <View style={styles.check} pointerEvents={editable ? 'auto' : 'none'}>
          <CheckButton checked={checked} busy={save.isPending} label={t('workout.setDone')} onPress={submit} />
        </View>
      </View>
      {status === null ? null : (
        <Text variant="caption" tone={save.isError ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
          {status}
        </Text>
      )}
      {save.isError && !refused && editable ? <Button label={t('common.retry')} variant="danger" onPress={submit} /> : null}
    </View>
  );
}

const errorText = (error: unknown): string => {
  if (isVersionConflictError(error)) return t('workout.loggedElsewhere');
  return t(isSetRefused(error) ? presentError(error).messageKey : 'workout.notSent');
};

const INDEX_WIDTH = 28;
const CHECK_WIDTH = 48;

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  grid: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  done: { opacity: 0.5 },
  index: { width: INDEX_WIDTH, textAlign: 'center' },
  column: { flex: 1, alignItems: 'center', minWidth: 0 },
  check: { width: CHECK_WIDTH, alignItems: 'center' },
});
