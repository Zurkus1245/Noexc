import { StyleSheet, View } from 'react-native';
import { Stepper, Text, spacing } from '@noexcuse/ui';

export interface ValueStepperProps {
  // Already formatted for display (see formatStepValue).
  readonly value: string;
  // Visible caption under the stepper.
  readonly caption: string;
  readonly decrementLabel: string;
  readonly incrementLabel: string;
  readonly onDecrement: () => void;
  readonly onIncrement: () => void;
  // Given: the value can also be typed (see Stepper).
  readonly onChangeText?: (text: string) => void;
  readonly inputLabel?: string;
  readonly onBlur?: () => void;
}

// Dense − value + cell with a caption under it; the caller owns the value, its step and its limits.
export function ValueStepper({
  value,
  caption,
  decrementLabel,
  incrementLabel,
  onDecrement,
  onIncrement,
  onChangeText,
  inputLabel,
  onBlur,
}: ValueStepperProps) {
  return (
    <View style={styles.cell}>
      <Stepper
        size="compact"
        value={value}
        decrementLabel={decrementLabel}
        incrementLabel={incrementLabel}
        onDecrement={onDecrement}
        onIncrement={onIncrement}
        onChangeText={onChangeText}
        inputLabel={inputLabel}
        onBlur={onBlur}
      />
      <Text variant="micro" tone="muted">
        {caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', gap: spacing.xxs },
});
