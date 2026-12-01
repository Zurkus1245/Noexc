import type { WeekDay, WeekDayMark } from '@noexcuse/ui';
import { localDateToUtcMs, type CalendarEntry, type LocalDate } from '@noexcuse/contracts';
import { currentLocale, t } from '../../../shared/i18n';

// A day reads as done once any of its workouts is done; otherwise any scheduled workout marks it as planned.
export function dayMark(entries: readonly CalendarEntry[]): WeekDayMark {
  if (entries.some((entry) => entry.dayStatus === 'done')) return 'done';
  return entries.length > 0 ? 'planned' : 'none';
}

// Dates are zone-free, so they are formatted in UTC to keep the printed day equal to the stored date.
const format = (date: LocalDate, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(currentLocale(), { ...options, timeZone: 'UTC' }).format(localDateToUtcMs(date));

const MARK_LABEL = {
  done: 'clientToday.markDone',
  planned: 'clientToday.markPlanned',
  none: 'clientToday.markNone',
} as const satisfies Record<WeekDayMark, string>;

export function toWeekDays(days: readonly LocalDate[], entriesByDate: ReadonlyMap<LocalDate, readonly CalendarEntry[]>, today: LocalDate): WeekDay[] {
  return days.map((date) => {
    const mark = dayMark(entriesByDate.get(date) ?? []);
    return {
      key: date,
      weekday: capitalize(format(date, { weekday: 'short' })),
      day: format(date, { day: 'numeric' }),
      mark,
      isToday: date === today,
      accessibilityLabel: `${format(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${t(MARK_LABEL[mark])}`,
    };
  });
}

// "x из y на этой неделе": workouts done against workouts scheduled in the week.
export function weekProgress(entries: readonly CalendarEntry[]): { done: number; total: number } {
  return { done: entries.filter((entry) => entry.dayStatus === 'done').length, total: entries.length };
}

export function groupByDate(entries: readonly CalendarEntry[]): Map<LocalDate, CalendarEntry[]> {
  const grouped = new Map<LocalDate, CalendarEntry[]>();
  for (const entry of entries) grouped.set(entry.date, [...(grouped.get(entry.date) ?? []), entry]);
  return grouped;
}

// Intl gives "пн" in Russian; the strip shows "Пн" like the prototype.
const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase(currentLocale()) + text.slice(1);
