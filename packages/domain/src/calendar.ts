import { MS_PER_DAY, localDateToUtcMs, utcMsToLocalDate, type LocalDate } from '@noexcuse/contracts';

export const WEEK_LENGTH_DAYS = 7;

const DAY_PARTS = ['year', 'month', 'day'] as const;

// Wall-clock date of an instant in a named zone. This file is the only place a zone enters date and time logic.
export function todayInTimeZone(timeZone: string, now: Date): LocalDate {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(now);
  const [year, month, day] = DAY_PARTS.map((type) => parts.find((part) => part.type === type)?.value ?? '');
  return `${year}-${month}-${day}`;
}

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const TIME_PARTS = ['year', 'month', 'day', 'hour', 'minute'] as const;

// Wall-clock fields of an instant in a zone, read back as if they were UTC: the difference to the instant is the
// zone's offset at that moment.
function wallClockAsUtcMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const [year, month, day, hour, minute] = TIME_PARTS.map((type) => Number(parts.find((part) => part.type === type)?.value));
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
}

// The instant of a wall-clock time (HH:MM) on a date in a zone. The offset is taken twice, the second time at the
// first estimate, so days that change the offset resolve too; a time that does not exist on that day (a clock moved
// forward) lands as many minutes after the change as it named past it.
export function zonedInstant(date: LocalDate, time: string, timeZone: string): Date {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const wallMs = localDateToUtcMs(date) + (hours * MINUTES_PER_HOUR + minutes) * MS_PER_MINUTE;
  const firstOffset = wallClockAsUtcMs(new Date(wallMs), timeZone) - wallMs;
  const estimate = new Date(wallMs - firstOffset);
  return new Date(wallMs - (wallClockAsUtcMs(estimate, timeZone) - estimate.getTime()));
}

// Wall-clock HH:MM of an instant in a zone.
export function timeOfDayInTimeZone(instant: Date, timeZone: string): string {
  return new Date(wallClockAsUtcMs(instant, timeZone)).toISOString().slice(11, 16);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return utcMsToLocalDate(localDateToUtcMs(date) + days * MS_PER_DAY);
}

// Signed count of days from `from` to `to`: positive when `to` is later.
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((localDateToUtcMs(to) - localDateToUtcMs(from)) / MS_PER_DAY);
}

// Inclusive on both edges: a date exactly `days` away from `today` is inside the window.
export function isWithinWindow(date: LocalDate, today: LocalDate, days: number): boolean {
  return Math.abs(daysBetween(today, date)) <= days;
}

// Monday of the week containing `date`; weeks start on Monday.
export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, 1 - isoWeekday(date));
}

// ISO weekday: 1 is Monday, 7 is Sunday.
export function isoWeekday(date: LocalDate): number {
  return new Date(localDateToUtcMs(date)).getUTCDay() || WEEK_LENGTH_DAYS;
}

// The days a client may fill themself: from today to the end of next week.
export function selfScheduleWindow(today: LocalDate): { from: LocalDate; to: LocalDate } {
  return { from: today, to: addDays(startOfWeek(today), 2 * WEEK_LENGTH_DAYS - 1) };
}
