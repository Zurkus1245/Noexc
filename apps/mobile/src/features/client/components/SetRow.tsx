import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, CheckButton, Stepper, Text, spacing } from '@noexcuse/ui';
import type { Exercise, SetLog } from '@noexcuse/contracts';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { usePutSet } from '../hooks/useWorkoutLog';
import { REPS_STEP, WEIGHT_STEP_KG, initialSetValues, stepReps, stepWeight, toSetBody, type SetValues } from '../lib/set-form';

const WEIGHT_DECIMALS = 2;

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
  readonly editable: boolean;
  readonly onSaved: (exercise: Exercise, setIndex: number) => void;
  readonly onLinkLost: (error: unknown) => void;
}

// One planned set. The set id is fixed for the row, so a retry resends the same id and the server replaces, never
// duplicates. The check is one-way: once the server has the set it stays checked and ignores presses.
export function SetRow({ logId, exercise, setIndex, logged, editable, onSaved, onLinkLost }: SetRowProps) {
  const setId = useRef(logged?.id ?? randomUUID()).current;
  const save = usePutSet(logId);
  const [values, setValues] = useState<SetValues>(() => initialSetValues(exercise, logged));
  const checked = logged !== undefined || save.isSuccess;
  const locked = !editable || checked || save.isPending;

  const submit = () =>
    save.mutate(
      { setId, body: toSetBody(exercise, setIndex, values) },
      { onSuccess: () => onSaved(exercise, setIndex), onError: onLinkLost },
    );

  const status = save.isPending ? t('workout.saving') : save.isError ? t('workout.notSent') : null;
  const weightText = values.weightKg === null ? t('workout.bodyweight') : formatNumber(values.weightKg, WEIGHT_DECIMALS);

  return (
    <View style={styles.wrap}>
      <View style={[styles.grid, checked && styles.done]}>
        <Text variant="label" style={styles.index}>
          {String(setIndex)}
        </Text>
        <View style={styles.column}>
          <Stepper
            size="compact"
            value={weightText}
            decrementLabel={t('workout.weightDown')}
            incrementLabel={t('workout.weightUp')}
            disabled={locked}
            onDecrement={() => setValues((current) => ({ ...current, weightKg: stepWeight(current.weightKg, -WEIGHT_STEP_KG) }))}
            onIncrement={() => setValues((current) => ({ ...current, weightKg: stepWeight(current.weightKg, WEIGHT_STEP_KG) }))}
          />
        </View>
        <View style={styles.column}>
          <Stepper
            size="compact"
            value={String(values.reps)}
            decrementLabel={t('workout.repsDown')}
            incrementLabel={t('workout.repsUp')}
            disabled={locked}
            onDecrement={() => setValues((current) => ({ ...current, reps: stepReps(current.reps, -REPS_STEP) }))}
            onIncrement={() => setValues((current) => ({ ...current, reps: stepReps(current.reps, REPS_STEP) }))}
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
      {save.isError && editable ? <Button label={t('common.retry')} variant="danger" onPress={submit} /> : null}
    </View>
  );
}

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
