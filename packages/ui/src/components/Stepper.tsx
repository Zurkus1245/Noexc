import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, spacing, TOUCH_TARGET_MIN_HEIGHT } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export interface StepperProps {
  readonly value: string;
  readonly onDecrement: () => void;
  readonly onIncrement: () => void;
  // Spoken names of the buttons, e.g. "Вес меньше" / "Вес больше".
  readonly decrementLabel: string;
  readonly incrementLabel: string;
  readonly disabled?: boolean;
}

// − value + without the keyboard (weight, reps, grams). The caller owns the value, its step and its limits.
export function Stepper({ value, onDecrement, onIncrement, decrementLabel, incrementLabel, disabled = false }: StepperProps) {
  return (
    <View style={styles.row}>
      <StepButton icon="minus" label={decrementLabel} onPress={onDecrement} disabled={disabled} />
      <Text variant="label" style={styles.value}>
        {value}
      </Text>
      <StepButton icon="plus" label={incrementLabel} onPress={onIncrement} disabled={disabled} />
    </View>
  );
}

interface StepButtonProps {
  readonly icon: 'minus' | 'plus';
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled: boolean;
}

function StepButton({ icon, label, onPress, disabled }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} color={disabled ? colors.disabledText : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  value: { minWidth: TOUCH_TARGET_MIN_HEIGHT, textAlign: 'center' },
  button: {
    width: TOUCH_TARGET_MIN_HEIGHT,
    height: TOUCH_TARGET_MIN_HEIGHT,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
