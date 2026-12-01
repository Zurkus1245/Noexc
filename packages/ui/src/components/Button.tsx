import { ActivityIndicator, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors, glass, radii, spacing } from '../tokens';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  readonly style?: StyleProp<ViewStyle>;
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly loading?: boolean;
}

// Prototype button height; above the 48 pt touch minimum.
const BUTTON_HEIGHT = 52;

// Surfaces from the prototype: a white glass pill for the main action, clear glass for the secondary one.
const VARIANT_STYLE = {
  primary: { surface: { backgroundColor: colors.primary, ...glass.primary }, text: colors.primaryText },
  secondary: { surface: glass.surface, text: colors.secondaryText },
  danger: { surface: { backgroundColor: colors.danger }, text: colors.dangerContrast },
  // A quiet text action under a primary one (prototype "btn t").
  ghost: { surface: { backgroundColor: 'transparent' }, text: colors.textMuted },
} as const satisfies Record<ButtonVariant, { surface: ViewStyle; text: string }>;

export function Button({ label, variant = 'primary', loading = false, disabled, style, ...rest }: ButtonProps) {
  const inactive = disabled === true || loading;
  const palette = VARIANT_STYLE[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        inactive && variant !== 'ghost' ? styles.disabled : palette.surface,
        pressed && styles.pressed,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <Text variant="label" style={{ color: inactive ? colors.disabledText : palette.text }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: BUTTON_HEIGHT,
    borderRadius: radii.full,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  disabled: { backgroundColor: colors.disabled },
});

