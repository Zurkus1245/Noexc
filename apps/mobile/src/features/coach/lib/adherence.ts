import type { CalendarEntry } from '@noexcuse/contracts';

// Days that were due: a workout the client did, did partly, or missed. Paused and not-yet-marked days are not counted.
const DUE_STATUSES: readonly CalendarEntry['dayStatus'][] = ['done', 'partial', 'missed'];

// Share of due workouts completed in full, rounded to a whole percent; null when nothing was due.
export function adherencePercent(entries: readonly Pick<CalendarEntry, 'dayStatus'>[]): number | null {
  const due = entries.filter((entry) => DUE_STATUSES.includes(entry.dayStatus));
  if (due.length === 0) return null;
  const done = due.filter((entry) => entry.dayStatus === 'done').length;
  return Math.round((done / due.length) * 100);
}
