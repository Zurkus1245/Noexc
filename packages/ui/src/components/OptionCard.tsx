import { Pressable, StyleSheet, View } from 'react-native';
import { borders, colors, radii, spacing, TOUCH_TARGET_MIN_HEIGHT } from '../tokens';
import { Text } from './Text';

const DOT_SIZE = 22;
const DOT_INNER = 10;

export interface OptionCardProps {
  readonly label: string;
  readonly description?: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}

// One choice of a single-select group: selection shows as border, fill and a radio dot, not by colour alone.
export function OptionCard({ label, description, selected, onPress }: OptionCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={[styles.dot, selected && styles.dotSelected]}>
        {selected ? <View style={styles.dotInner} /> : null}
      </View>
      <View style={styles.text}>
        <Text variant="label">{label}</Text>
        {description === undefined ? null : (
          <Text variant="caption" tone="muted">
            {description}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: TOUCH_TARGET_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: borders.control,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentSurface },
  pressed: { opacity: 0.85 },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radii.full,
    borderWidth: borders.control,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotSelected: { borderColor: colors.accent },
  dotInner: {
    width: DOT_INNER,
    height: DOT_INNER,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
  },
  text: { flex: 1, gap: spacing.xs },
});
