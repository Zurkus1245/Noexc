import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../tokens';
import { Text } from './Text';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly eyebrow?: string;
  readonly trailing?: ReactNode;
}

// Large screen title with an optional small line above it (date, role) and a trailing slot (avatar, action).
export function ScreenHeader({ title, eyebrow, trailing }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        {eyebrow === undefined ? null : (
          <Text variant="caption" tone="muted">
            {eyebrow}
          </Text>
        )}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, paddingBottom: spacing.xs },
  text: { flex: 1, gap: spacing.xs },
});
