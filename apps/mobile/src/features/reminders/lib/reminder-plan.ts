import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { addDays, zonedInstant } from '@noexcuse/domain';

export const REMINDER_LEAD_MINUTES = 60;
// iOS keeps at most 64 pending local notifications; two weeks of one a day stays well under it (ADR 0018).
export const REMINDER_WINDOW_DAYS = 14;
const MS_PER_MINUTE = 60_000;

export const reminderRange = (today: LocalDate) => ({ from: today, to: addDays(today, REMINDER_WINDOW_DAYS - 1) });

// One reminder per planned date, an hour before the training time in the client's zone. A date whose workout has
// started or ended (it has a log), a paused or missed date, and a reminder already in the past get none.
export function reminderInstants(entries: readonly CalendarEntry[], trainingTime: string, timeZone: string, now: Date): Date[] {
  const dates = new Set(entries.filter((entry) => entry.log === null && entry.dayStatus === 'not_marked').map((entry) => entry.date));
  return [...dates]
    .sort()
    .map((date) => new Date(zonedInstant(date, trainingTime, timeZone).getTime() - REMINDER_LEAD_MINUTES * MS_PER_MINUTE))
    .filter((instant) => instant.getTime() > now.getTime());
}
