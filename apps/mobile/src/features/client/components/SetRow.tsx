import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, CheckButton, Stepper, Text, spacing } from '@noexcuse/ui';
import type { Exercise, SetLog } from '@noexcuse/contracts';
import { EXERCISE_STEPS, formatStepValue } from '../../../shared/forms/exercise-steps';
import { t } from '../../../shared/i18n';
import { presentError, presentFailure } from '../../../shared/api/api-error';
import { useDiscardUnsent, usePutSet } from '../hooks/useWorkoutLog';
import type { SetStatus } from '../outbox/workout-view';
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
  // undefined: not recorded; otherwise saved by the server or waiting in the outbox (ADR 0016).
  readonly status: SetStatus | undefined;
  // Where the weight starts until the client changes it (suggestedWeight): it follows the sets logged above.
  readonly startWeightKg: number | null;
  readonly editable: boolean;
  readonly onSaved: (exercise: Exercise, setIndex: number) => void;
}

// One planned set. The set id is fixed for the row, so a resend carries the same id and the server replaces, never
// duplicates. The check is one-way: a recorded set (sent or waiting in the outbox) stays checked; a refused one is deleted
// by the client, which frees the row again.
export function SetRow({ logId, exercise, setIndex, logged, status, startWeightKg, editable, onSaved }: SetRowProps) {
  const setId = useRef(logged?.id ?? randomUUID()).current;
  const save = usePutSet(logId);
  const discard = useDiscardUnsent();
  const [changed, setChanged] = useState<SetValues | null>(null);
  // Once the server holds the set (this one, or one from another device), its values are the truth, not what was typed.
  const values = (status?.state === 'saved' ? null : changed) ?? initialSetValues(exercise, logged, startWeightKg);
  const checked = status !== undefined;
  const locked = !editable || checked || save.isPending;
  const failure = status?.state === 'unsent' ? status.failure : null;

  const submit = () => {
    setChanged(values);
    save.mutate({ setId, body: toSetBody(exercise, setIndex, values) }, { onSuccess: () => onSaved(exercise, setIndex) });
  };

  const statusText = save.isError ? t(presentError(save.error).messageKey) : statusLabel(status);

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
      {statusText === null ? null : (
        <Text variant="caption" tone={save.isError || failure !== null ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
          {statusText}
        </Text>
      )}
      {failure !== null && status?.state === 'unsent' ? (
        <Button label={t('workout.discard')} variant="danger" loading={discard.isPending} onPress={() => discard.mutate([status.seq])} />
      ) : null}
    </View>
  );
}

// "Saved" needs no label (the check says it); an outbox set is "Not sent" until the server answers (ADR 0016 §3).
const statusLabel = (status: SetStatus | undefined): string | null => {
  if (status === undefined || status.state === 'saved') return null;
  if (status.failure === null) return t('workout.notSent');
  return status.failure === 'VERSION_CONFLICT' ? t('workout.loggedElsewhere') : `${t('workout.notSaved')}: ${t(presentFailure(status.failure))}`;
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
