import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text, colors, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { weekdayLabel } from '../lib/week-strip';

const WEEKDAY_WIDTH = 36;
const ROW_ICON_SIZE = 20;

interface WeekDayRowProps {
  readonly date: LocalDate;
  readonly children: ReactNode;
  readonly done?: boolean;
  readonly onPress?: () => void;
}

// One day of a week list: weekday, what is on it, a check when done. Without onPress the row is plain text.
export function WeekDayRow({ date, children, done = false, onPress }: WeekDayRowProps) {
  const content = (
    <View style={styles.row}>
      <Text variant="label" tone="muted" style={styles.weekday}>
        {weekdayLabel(date)}
      </Text>
      <View style={styles.title}>{children}</View>
      {onPress === undefined && !done ? null : (
        <Icon name={done ? 'check' : 'chev'} size={ROW_ICON_SIZE} color={done ? colors.accent : colors.textMuted} />
      )}
    </View>
  );
  if (onPress === undefined) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  weekday: { width: WEEKDAY_WIDTH },
  title: { flex: 1 },
});
