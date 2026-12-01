import { StyleSheet, View } from 'react-native';
import { borders, colors, radii, spacing } from '../tokens';
import { Text } from './Text';

export interface PillProps {
  readonly label: string;
  readonly tone?: 'default' | 'accent';
}

// A short status or source tag ("От тренера", "Сегодня"): outlined, never a button.
export function Pill({ label, tone = 'default' }: PillProps) {
  const color = tone === 'accent' ? colors.accent : colors.textMuted;
  return (
    <View style={[styles.base, { borderColor: color }]}>
      <Text variant="micro" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    borderWidth: borders.hairline,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
});
