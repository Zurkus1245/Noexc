import { useState } from 'react';
import { Stepper, Text, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t } from '../../../shared/i18n';
import { hoursOf, minutesOf, shiftHour, shiftMinutes, withTypedPart } from '../lib/training-time';

interface TrainingTimeSteppersProps {
  readonly value: string;
  readonly onChange: (time: string) => void;
}

type Part = 'hours' | 'minutes';

// Hours and minutes (steppers on a 5-minute grid, or typed), read aloud as one value. While a part is typed its text
// is shown as is; a valid number goes out at once, and leaving the field shows the saved time again.
export function TrainingTimeSteppers({ value, onChange }: TrainingTimeSteppersProps) {
  const [draft, setDraft] = useState<{ readonly part: Part; readonly text: string } | null>(null);
  const type = (part: Part) => (text: string) => {
    setDraft({ part, text });
    const next = withTypedPart(value, part, text);
    if (next !== null) onChange(next);
  };
  const shown = (part: Part, saved: string) => (draft?.part === part ? draft.text : saved);
  return (
    <View style={styles.row} accessibilityLabel={t('survey.timeSpoken', { hours: hoursOf(value), minutes: minutesOf(value) })}>
      <Stepper
        value={shown('hours', hoursOf(value))}
        onChangeText={type('hours')}
        onBlur={() => setDraft(null)}
        inputLabel={t('survey.hoursInput')}
        onDecrement={() => onChange(shiftHour(value, -1))}
        onIncrement={() => onChange(shiftHour(value, 1))}
        decrementLabel={t('survey.hoursLess')}
        incrementLabel={t('survey.hoursMore')}
      />
      <Text variant="heading">:</Text>
      <Stepper
        value={shown('minutes', minutesOf(value))}
        onChangeText={type('minutes')}
        onBlur={() => setDraft(null)}
        inputLabel={t('survey.minutesInput')}
        onDecrement={() => onChange(shiftMinutes(value, -1))}
        onIncrement={() => onChange(shiftMinutes(value, 1))}
        decrementLabel={t('survey.minutesLess')}
        incrementLabel={t('survey.minutesMore')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
