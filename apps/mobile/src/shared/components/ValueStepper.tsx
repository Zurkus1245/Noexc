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
  readonly unit?: string;
  // Given: the value can also be typed (see Stepper).
  readonly onChangeText?: (text: string) => void;
  readonly inputLabel?: string;
  readonly onBlur?: () => void;
  // Shown under the caption when the typed value is not valid.
  readonly error?: string;
}

// Dense − value + cell with a caption under it; the caller owns the value, its step and its limits.
export function ValueStepper({
  value,
  caption,
  decrementLabel,
  incrementLabel,
  onDecrement,
  onIncrement,
  unit,
  onChangeText,
  inputLabel,
  onBlur,
  error,
}: ValueStepperProps) {
  return (
    <View style={styles.cell}>
      <Stepper
        size="compact"
        value={value}
        unit={unit}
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
      {error === undefined ? null : (
        <Text variant="micro" tone="danger">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', gap: spacing.xxs },
});
