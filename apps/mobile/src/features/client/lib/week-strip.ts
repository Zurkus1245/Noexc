import type { WeekDay, WeekDayMark } from '@noexcuse/ui';
import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { formatShortDate } from '../../../shared/format/calendar-format';
import { currentLocale, t } from '../../../shared/i18n';

// Done wins over partial, partial over missed: a day reads as its best workout. Partial (some sets logged, not all) is
// not done, as in adherence, but must not look untouched. Otherwise any scheduled workout marks the day as planned.
export function dayMark(entries: readonly CalendarEntry[]): WeekDayMark {
  if (entries.some((entry) => entry.dayStatus === 'done')) return 'done';
  if (entries.some((entry) => entry.dayStatus === 'partial')) return 'partial';
  if (entries.some((entry) => entry.dayStatus === 'missed')) return 'missed';
  return entries.length > 0 ? 'planned' : 'none';
}

const MARK_LABEL = {
  done: 'clientToday.markDone',
  partial: 'clientToday.markPartial',
  missed: 'clientToday.markMissed',
  planned: 'clientToday.markPlanned',
  none: 'clientToday.markNone',
} as const satisfies Record<WeekDayMark, string>;

export function toWeekDays(days: readonly LocalDate[], entriesByDate: ReadonlyMap<LocalDate, readonly CalendarEntry[]>, today: LocalDate): WeekDay[] {
  return days.map((date) => {
    const mark = dayMark(entriesByDate.get(date) ?? []);
    return {
      key: date,
      weekday: weekdayLabel(date),
      day: formatShortDate(date, { day: 'numeric' }),
      mark,
      isToday: date === today,
      accessibilityLabel: `${formatShortDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${t(MARK_LABEL[mark])}`,
    };
  });
}

// Intl gives "пн" in Russian; the strip and the Program list show "Пн" like the prototype.
export const weekdayLabel = (date: LocalDate): string => capitalize(formatShortDate(date, { weekday: 'short' }));

// "x из y на этой неделе": workouts done against workouts scheduled in the week.
export function weekProgress(entries: readonly CalendarEntry[]): { done: number; total: number } {
  return { done: entries.filter((entry) => entry.dayStatus === 'done').length, total: entries.length };
}

export function groupByDate(entries: readonly CalendarEntry[]): Map<LocalDate, CalendarEntry[]> {
  const grouped = new Map<LocalDate, CalendarEntry[]>();
  for (const entry of entries) grouped.set(entry.date, [...(grouped.get(entry.date) ?? []), entry]);
  return grouped;
}

export const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase(currentLocale()) + text.slice(1);
