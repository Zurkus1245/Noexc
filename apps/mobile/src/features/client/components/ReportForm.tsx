import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, TextField, spacing } from '@noexcuse/ui';
import {
  CompleteWorkoutLogRequestSchema,
  LOG_LIMITS,
  WELLBEING_VALUES,
  type CompleteWorkoutLogRequest,
} from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';

const RPE_VALUES = Array.from({ length: LOG_LIMITS.rpeMax - LOG_LIMITS.rpeMin + 1 }, (_, index) => LOG_LIMITS.rpeMin + index);

interface ReportFormProps {
  readonly submitting: boolean;
  readonly onSubmit: (report: CompleteWorkoutLogRequest) => void;
}

// The post-workout report is the client's channel to the coach (no chat in MVP). Every field is optional.
export function ReportForm({ submitting, onSubmit }: ReportFormProps) {
  const form = useForm<CompleteWorkoutLogRequest>({
    resolver: zodResolver(CompleteWorkoutLogRequestSchema),
    defaultValues: { rpe: null, wellbeing: null, comment: null },
  });

  return (
    <Card>
      <Text variant="heading">{t('workout.reportTitle')}</Text>
      <Text variant="label">{t('workout.rpe')}</Text>
      <Controller
        control={form.control}
        name="rpe"
        render={({ field }) => (
          <View style={styles.chips}>
            {RPE_VALUES.map((value) => (
              <Button
                key={value}
                label={String(value)}
                variant={field.value === value ? 'primary' : 'secondary'}
                accessibilityState={{ selected: field.value === value }}
                onPress={() => field.onChange(field.value === value ? null : value)}
                style={styles.chip}
              />
            ))}
          </View>
        )}
      />
      <Text variant="label">{t('workout.wellbeing')}</Text>
      <Controller
        control={form.control}
        name="wellbeing"
        render={({ field }) => (
          <View style={styles.chips}>
            {WELLBEING_VALUES.map((value) => (
              <Button
                key={value}
                label={t(`wellbeing.${value}`)}
                variant={field.value === value ? 'primary' : 'secondary'}
                accessibilityState={{ selected: field.value === value }}
                onPress={() => field.onChange(field.value === value ? null : value)}
              />
            ))}
          </View>
        )}
      />
      <Controller
        control={form.control}
        name="comment"
        render={({ field, fieldState }) => (
          <TextField
            label={t('workout.comment')}
            value={field.value ?? ''}
            onChangeText={(text) => field.onChange(text === '' ? null : text)}
            maxLength={LOG_LIMITS.commentMax}
            multiline
            error={fieldState.error === undefined ? undefined : t('form.invalid')}
          />
        )}
      />
      <Button label={t('workout.send')} loading={submitting} onPress={() => void form.handleSubmit(onSubmit)()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { paddingHorizontal: spacing.md },
});
