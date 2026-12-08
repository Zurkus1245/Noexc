import { Pressable, StyleSheet, View } from 'react-native';
import { borders, colors, radii, spacing } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

// What a day carries, as the circle and the dot under it show: done, partly done, missed, planned, or nothing.
export type WeekDayMark = 'done' | 'partial' | 'missed' | 'planned' | 'none';

export interface WeekDay {
  readonly key: string;
  readonly weekday: string;
  readonly day: string;
  readonly mark: WeekDayMark;
  readonly isToday: boolean;
  // Full spoken description, e.g. "Среда 25, запланирована тренировка".
  readonly accessibilityLabel: string;
}

export interface WeekStripProps {
  readonly days: readonly WeekDay[];
  readonly selectedKey: string;
  readonly onSelect: (key: string) => void;
}

const CIRCLE = 34;
const DOT = 5;
const CHECK_SIZE = 16;

// Seven days in a row (prototype c-today): today is ringed, the selected day is filled, a done day shows a check,
// and a dot under each day marks its state.
export function WeekStrip({ days, selectedKey, onSelect }: WeekStripProps) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {days.map((day) => {
        const selected = day.key === selectedKey;
        const done = day.mark === 'done';
        return (
          <Pressable
            key={day.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={day.accessibilityLabel}
            onPress={() => onSelect(day.key)}
            style={styles.day}
          >
            <Text variant="micro" tone="muted">
              {day.weekday}
            </Text>
            <View style={[styles.circle, done && styles.done, day.isToday && styles.today, selected && styles.selected]}>
              {done ? (
                <Icon name="check" size={CHECK_SIZE} color={selected ? colors.primaryText : colors.accent} />
              ) : (
                <Text variant="label" style={{ color: selected ? colors.primaryText : colors.text }}>
                  {day.day}
                </Text>
              )}
            </View>
            <View style={[styles.dot, DOT_STYLE[day.mark]]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: borders.control,
    borderColor: 'transparent',
  },
  done: { backgroundColor: colors.surface },
  today: { borderColor: colors.text },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dot: { width: DOT, height: DOT, borderRadius: radii.full },
});

const DOT_STYLE = StyleSheet.create({
  done: { backgroundColor: colors.primary },
  partial: { backgroundColor: colors.accent },
  missed: { backgroundColor: colors.danger },
  planned: { backgroundColor: colors.textMuted },
  none: { backgroundColor: 'transparent' },
});
