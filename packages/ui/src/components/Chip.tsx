import { Pressable, StyleSheet } from 'react-native';
import { borders, colors, glass, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface ChipProps {
  readonly label: string;
  readonly selected?: boolean;
  readonly onPress: () => void;
}

// A small pill choice (prototype "chip"): RPE values, filters, lift picker, rest adjustments.
export function Chip({ label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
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
