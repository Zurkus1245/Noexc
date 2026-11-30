import { zodResolver } from '@hookform/resolvers/zod';
import { randomUUID } from 'expo-crypto';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Text, TextField, spacing } from '@noexcuse/ui';
import type { Exercise, SetLog } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { usePutSet } from '../hooks/useWorkoutLog';
import { SetFormSchema, initialSetValues, toSetBody, type SetFormValues } from '../lib/set-form';

interface SetRowProps {
  readonly logId: string;
  readonly exercise: Exercise;
  readonly setIndex: number;
  readonly logged: SetLog | undefined;
  readonly editable: boolean;
  readonly onSaved: (exercise: Exercise) => void;
  readonly onLinkLost: (error: unknown) => void;
}

// One planned set. The set id is fixed for the row, so «Повторить» resends the same id and the server replaces,
// never duplicates. «Сохранено» appears only after the server answered.
export function SetRow({ logId, exercise, setIndex, logged, editable, onSaved, onLinkLost }: SetRowProps) {
  const setId = useRef(logged?.id ?? randomUUID()).current;
  const save = usePutSet(logId);
  const form = useForm<SetFormValues>({
    resolver: zodResolver(SetFormSchema),
    defaultValues: initialSetValues(exercise, logged),
  });

  const submit = form.handleSubmit((values) =>
    save.mutate(
      { setId, body: toSetBody(exercise, setIndex, values) },
      { onSuccess: () => onSaved(exercise), onError: onLinkLost },
    ),
  );

  const status = save.isPending ? 'workout.saving' : save.isError ? 'workout.notSent' : logged !== undefined || save.isSuccess ? 'workout.saved' : null;
  const planned = t('workout.plannedSet', {
    reps: String(exercise.repsMax),
    weight: exercise.weightKg === null ? t('workout.bodyweight') : t('workout.kg', { value: String(exercise.weightKg) }),
  });

  return (
    <View style={styles.row}>
      <View style={styles.heading}>
        <Text variant="label">{t('workout.setLabel', { index: String(setIndex) })}</Text>
        {status === null ? null : (
          <Text variant="caption" tone={save.isError ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
            {t(status)}
          </Text>
        )}
      </View>
      <Text variant="caption" tone="muted">
        {planned}
      </Text>
      <View style={styles.fields}>
        <Controller
          control={form.control}
          name="reps"
          render={({ field, fieldState }) => (
            <TextField
              label={t('workout.reps')}
              value={field.value}
              onChangeText={field.onChange}
              keyboardType="number-pad"
              editable={editable}
              error={fieldState.error === undefined ? undefined : t('workout.invalidReps')}
              style={styles.field}
            />
          )}
        />
        <Controller
          control={form.control}
          name="weight"
          render={({ field, fieldState }) => (
            <TextField
              label={t('workout.weight')}
              value={field.value}
              onChangeText={field.onChange}
              keyboardType="decimal-pad"
              editable={editable}
              error={fieldState.error === undefined ? undefined : t('workout.invalidWeight')}
              style={styles.field}
            />
          )}
        />
      </View>
      {editable ? (
        <Button
          label={save.isError ? t('common.retry') : t('workout.setDone')}
          variant={save.isError ? 'danger' : 'secondary'}
          loading={save.isPending}
          onPress={() => void submit()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fields: { flexDirection: 'row', gap: spacing.sm },
  field: { minWidth: 0 },
});
