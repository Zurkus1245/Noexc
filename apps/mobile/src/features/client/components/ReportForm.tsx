import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text, TextField, spacing } from '@noexcuse/ui';
import {
  CompleteWorkoutLogRequestSchema,
  LOG_LIMITS,
  WELLBEING_VALUES,
  type CompleteWorkoutLogRequest,
} from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';

const RPE_VALUES = Array.from({ length: LOG_LIMITS.rpeMax - LOG_LIMITS.rpeMin + 1 }, (_, index) => LOG_LIMITS.rpeMin + index);

interface ReportFormProps {
  // A coach reads the report; without one it is the client's own note, so it has no message to a coach.
  readonly forCoach: boolean;
  readonly submitting: boolean;
  readonly onSubmit: (report: CompleteWorkoutLogRequest) => void;
}

// The post-workout report: with a coach it is the client's channel to them (no chat in MVP). Every field is optional.
export function ReportForm({ forCoach, submitting, onSubmit }: ReportFormProps) {
  const form = useForm<CompleteWorkoutLogRequest>({
    resolver: zodResolver(CompleteWorkoutLogRequestSchema),
    defaultValues: { rpe: null, wellbeing: null, comment: null },
  });

  return (
    <Card>
      <Text variant="heading">{t(forCoach ? 'workout.reportTitle' : 'workout.ownReportTitle')}</Text>
      <Text variant="label">{t('workout.rpe')}</Text>
      <Controller
        control={form.control}
        name="rpe"
        render={({ field }) => (
          <View style={styles.chips}>
            {RPE_VALUES.map((value) => (
              <Chip
                key={value}
                label={String(value)}
                selected={field.value === value}
                onPress={() => field.onChange(field.value === value ? null : value)}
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
              <Chip
                key={value}
                label={t(`wellbeing.${value}`)}
                selected={field.value === value}
                onPress={() => field.onChange(field.value === value ? null : value)}
              />
            ))}
          </View>
        )}
      />
      {forCoach ? (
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
      ) : null}
      <Button label={t(forCoach ? 'workout.send' : 'workout.ownReportSave')} loading={submitting} onPress={() => void form.handleSubmit(onSubmit)()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
