import { StyleSheet, View } from 'react-native';
import { Text, colors, radii, spacing, typography } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { formatDayHeading } from '../../../shared/format/calendar-format';
import { CalendarEntryCard } from './CalendarEntryCard';

interface CalendarDayProps {
  readonly date: LocalDate;
  readonly entries: readonly CalendarEntry[];
  readonly isToday: boolean;
}

export function CalendarDay({ date, entries, isToday }: CalendarDayProps) {
  return (
    <View style={styles.day}>
      <View style={styles.heading}>
        <Text variant={isToday ? 'heading' : 'label'} tone={isToday || entries.length > 0 ? 'default' : 'muted'}>
          {formatDayHeading(date)}
        </Text>
        {isToday ? (
          <View style={styles.todayChip}>
            <Text variant="caption" style={styles.todayText}>
              {t('clientCalendar.today')}
            </Text>
          </View>
        ) : null}
      </View>
      {entries.map((entry) => (
        <CalendarEntryCard key={entry.id} entry={entry} isToday={isToday} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { gap: spacing.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  todayChip: {
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.accent,
  },
  todayText: { color: colors.accentContrast, fontFamily: typography.heading.fontFamily },
});
