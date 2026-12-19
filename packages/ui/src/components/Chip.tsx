import { Pressable, StyleSheet } from 'react-native';
import { borders, colors, glass, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface ChipProps {
  readonly label: string;
  // For a label that is only a sign or an abbreviation.
  readonly accessibilityLabel?: string;
  readonly selected?: boolean;
  readonly onPress: () => void;
}

// A small pill choice (prototype "chip"): RPE values, filters, lift picker, rest adjustments.
export function Chip({ label, accessibilityLabel = label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.base, selected ? styles.selected : styles.idle, pressed && styles.pressed]}
    >
      <Text variant="micro" style={{ color: colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

const CHIP_HEIGHT = 36;

const styles = StyleSheet.create({
  base: {
    minHeight: CHIP_HEIGHT,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idle: { borderWidth: borders.hairline, borderColor: colors.divider },
  selected: glass.selected,
  pressed: { opacity: 0.85 },
});
