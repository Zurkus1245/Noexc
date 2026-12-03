import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { borders, colors, spacing, TOUCH_TARGET_MIN_HEIGHT } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export interface ListRowProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  // Rows after the first in a card draw a divider above themselves.
  readonly divided?: boolean;
  readonly onPress?: () => void;
  // A tappable row points further with a chevron; a row that acts in place (adds, toggles) turns it off.
  readonly chevron?: boolean;
}

const CHEVRON_SIZE = 16;

// A row inside a card: leading mark (number, avatar), title and subtitle, trailing value; a chevron when tappable.
export function ListRow({ title, subtitle, leading, trailing, divided = false, onPress, chevron = onPress !== undefined }: ListRowProps) {
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Text variant="label">{title}</Text>
        {subtitle === undefined ? null : (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        )}
      </View>
      {trailing}
      {chevron ? <Icon name="chev" size={CHEVRON_SIZE} color={colors.textMuted} /> : null}
    </>
  );
  const rowStyle = [styles.row, divided && styles.divided];
  if (onPress === undefined) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle === undefined ? title : `${title}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  divided: { borderTopWidth: borders.hairline, borderTopColor: colors.divider },
  text: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.7 },
});
