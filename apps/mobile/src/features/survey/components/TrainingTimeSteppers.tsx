import { Stepper, Text, spacing } from '@noexcuse/ui';
import { StyleSheet, View } from 'react-native';
import { t } from '../../../shared/i18n';
import { hoursOf, minutesOf, shiftHour, shiftMinutes } from '../lib/training-time';

interface TrainingTimeSteppersProps {
  readonly value: string;
  readonly onChange: (time: string) => void;
}

// Hours and minutes (5-minute grid) without the keyboard, read aloud as one value.
export function TrainingTimeSteppers({ value, onChange }: TrainingTimeSteppersProps) {
  return (
    <View style={styles.row} accessibilityLabel={t('survey.timeSpoken', { hours: hoursOf(value), minutes: minutesOf(value) })}>
      <Stepper
        value={hoursOf(value)}
        onDecrement={() => onChange(shiftHour(value, -1))}
        onIncrement={() => onChange(shiftHour(value, 1))}
        decrementLabel={t('survey.hoursLess')}
        incrementLabel={t('survey.hoursMore')}
      />
      <Text variant="heading">:</Text>
      <Stepper
        value={minutesOf(value)}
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
