import { Pressable, StyleSheet } from 'react-native';
import { borders, colors, radii, TOUCH_TARGET_MIN_HEIGHT } from '../tokens';
import { Icon } from './Icon';

export interface CheckButtonProps {
  readonly checked: boolean;
  readonly onPress: () => void;
  readonly label: string;
  readonly busy?: boolean;
}

// One-way "done" mark (prototype "ck"): once checked it stays checked and ignores presses, so a double tap never undoes.
export function CheckButton({ checked, onPress, label, busy = false }: CheckButtonProps) {
  const inactive = checked || busy;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.base, checked && styles.checked, pressed && styles.pressed]}
    >
      <Icon name="check" color={checked ? colors.accentContrast : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: TOUCH_TARGET_MIN_HEIGHT,
    height: TOUCH_TARGET_MIN_HEIGHT,
    borderRadius: radii.full,
    borderWidth: borders.control,
    borderColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { opacity: 0.85 },
});
