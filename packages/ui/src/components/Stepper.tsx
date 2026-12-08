import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, glass, radii, spacing, typography, TOUCH_TARGET_MIN_HEIGHT } from '../tokens';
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
  // Shown after the value in muted text ("кг", "г").
  readonly unit?: string;
  // compact: small glass buttons for dense rows (workout sets, prototype "mini-stp"); regular: 48 pt (prototype "stp").
  readonly size?: 'regular' | 'compact';
  // Given: the value is also a field for the number pad; the caller checks what was typed. Its spoken name is inputLabel.
  readonly onChangeText?: (text: string) => void;
  readonly inputLabel?: string;
  readonly onBlur?: () => void;
}

const COMPACT_BUTTON = 32;
const COMPACT_ICON = 16;
const REGULAR_ICON = 22;

// − value + (weight, reps, grams), optionally typed too. The caller owns the value, its step and its limits.
export function Stepper({
  value,
  onDecrement,
  onIncrement,
  decrementLabel,
  incrementLabel,
  disabled = false,
  unit,
  size = 'regular',
  onChangeText,
  inputLabel,
  onBlur,
}: StepperProps) {
  const compact = size === 'compact';
  const button = { width: compact ? COMPACT_BUTTON : TOUCH_TARGET_MIN_HEIGHT, height: compact ? COMPACT_BUTTON : TOUCH_TARGET_MIN_HEIGHT };
  const iconSize = compact ? COMPACT_ICON : REGULAR_ICON;
  return (
    <View style={styles.row}>
      <StepButton icon="minus" label={decrementLabel} onPress={onDecrement} disabled={disabled} style={button} iconSize={iconSize} />
      <View style={[styles.valueBox, compact ? styles.compactValue : styles.regularValue]}>
        {onChangeText === undefined ? (
          <Text variant={compact ? 'label' : 'heading'} style={styles.number}>
            {value}
          </Text>
        ) : (
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onBlur={onBlur}
            editable={!disabled}
            accessibilityLabel={inputLabel}
            keyboardType="decimal-pad"
            selectTextOnFocus
            style={[typography[compact ? 'label' : 'heading'], styles.number, styles.input]}
          />
        )}
        {unit === undefined ? null : (
          <Text variant="micro" tone="muted">
            {unit}
          </Text>
        )}
      </View>
      <StepButton icon="plus" label={incrementLabel} onPress={onIncrement} disabled={disabled} style={button} iconSize={iconSize} />
    </View>
  );
}

interface StepButtonProps {
  readonly icon: 'minus' | 'plus';
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled: boolean;
  readonly style: { width: number; height: number };
  readonly iconSize: number;
}

function StepButton({ icon, label, onPress, disabled, style, iconSize }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={(TOUCH_TARGET_MIN_HEIGHT - style.height) / 2}
      style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
    >
      <Icon name={icon} size={iconSize} color={disabled ? colors.disabledText : colors.text} />
    </Pressable>
  );
}

const MIN_VALUE_COMPACT = 34;
const MIN_VALUE_REGULAR = 64;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  valueBox: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.xxs },
  compactValue: { minWidth: MIN_VALUE_COMPACT },
  regularValue: { minWidth: MIN_VALUE_REGULAR },
  number: { fontVariant: ['tabular-nums'] },
  input: { color: colors.text, textAlign: 'center', minWidth: MIN_VALUE_COMPACT, padding: 0, borderBottomWidth: 1, borderBottomColor: colors.border },
  button: { borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', ...glass.surface },
  pressed: { opacity: 0.85 },
});
