import { type DayStatus, type LocalDate, type SetLog, type Workout, type WorkoutLogStatus, type WorkoutLogSummary, utcMsToLocalDate } from '@noexcuse/contracts';
import { daysBetween, todayInTimeZone } from './calendar';

type LoggedSet = Pick<SetLog, 'exerciseKey' | 'setIndex' | 'reps' | 'weightKg'>;

const PERCENT = 100;

// How long after it happened a workout fact recorded without network is still accepted (ADR 0016, D1).
export const LATE_FACT_MAX_HOURS = 72;
const MS_PER_HOUR = 60 * 60 * 1000;
// A device clock corrected by the server's is still a little off; within this, "from the future" means now.
const CLOCK_TOLERANCE_MS = 5 * 60 * 1000;

export type FactTimeInput = {
  // null: the fact is happening now.
  reportedAt: Date | null;
  now: Date;
  // The day the workout belongs to, in the client's zone.
  date: LocalDate;
  timeZone: string;
};

export type FactTime = { status: 'accepted'; at: Date } | { status: 'in_future' | 'too_late' | 'other_day' };

// Workout facts belong to the workout's own day: a past day is history (FR-CAL-108), except for facts made on that day
// and sent later.
export function judgeFactTime({ reportedAt, now, date, timeZone }: FactTimeInput): FactTime {
  const age = reportedAt === null ? 0 : now.getTime() - reportedAt.getTime();
  if (age < -CLOCK_TOLERANCE_MS) return { status: 'in_future' };
  if (age > LATE_FACT_MAX_HOURS * MS_PER_HOUR) return { status: 'too_late' };
  const at = reportedAt === null || age < 0 ? now : reportedAt;
  return todayInTimeZone(timeZone, at) === date ? { status: 'accepted', at } : { status: 'other_day' };
}

// The day of the westernmost zone (UTC-12) ends 36 hours after midnight UTC of its date.
const LAST_ZONE_DAY_END_HOURS = 36;

// The latest date whose facts judgeFactTime refuses in every time zone: nothing can be added to its logs any more.
export function lastClosedDate(now: Date): LocalDate {
  return utcMsToLocalDate(now.getTime() - (LAST_ZONE_DAY_END_HOURS + LATE_FACT_MAX_HOURS) * MS_PER_HOUR);
}

export function plannedSetCount(workout: Workout): number {
  return workout.exercises.reduce((total, exercise) => total + exercise.sets, 0);
}

// Volume counts a set without weight as zero load: bodyweight work has no comparable kilogram figure.
export function summarizeLog(workout: Workout, sets: readonly LoggedSet[]): WorkoutLogSummary {
  return {
    totalSets: sets.length,
    plannedSets: plannedSetCount(workout),
    volumeKg: sets.reduce((total, set) => total + set.reps * (set.weightKg ?? 0), 0),
  };
}

// Done means every planned set of every exercise is logged; extra sets beyond the plan do not count against it.
export function isLogDone(workout: Workout, sets: readonly Pick<LoggedSet, 'exerciseKey' | 'setIndex'>[]): boolean {
  const logged = new Set(sets.map((set) => `${set.exerciseKey}:${set.setIndex}`));
  return workout.exercises.every((exercise) =>
    Array.from({ length: exercise.sets }, (_, index) => `${exercise.key}:${index + 1}`).every((key) => logged.has(key)),
  );
}

export type DayLogState = { status: WorkoutLogStatus; done: boolean; setCount: number };

export type DayStatusInput = {
  date: LocalDate;
  today: LocalDate;
  paused: boolean;
  log: DayLogState | null;
};

// Any logged set makes a day partial until it is completed in full; a day without sets is judged only after it
// ends in the client's zone (BR-DATE-002).
export function dayStatus({ date, today, paused, log }: DayStatusInput): DayStatus {
  if (log !== null && log.status === 'completed' && log.done) return 'done';
  if (log !== null && log.setCount > 0) return 'partial';
  if (daysBetween(date, today) <= 0) return 'not_marked';
  return paused ? 'paused' : 'missed';
}

// Training days in a row: a missed planned day breaks the streak, rest days and paused days do not.
export function streakOf(completedDates: readonly LocalDate[], missedDates: readonly LocalDate[]): number {
  const lastMissed = missedDates.reduce((latest, date) => (date > latest ? date : latest), '');
  return completedDates.filter((date) => date > lastMissed).length;
}

// Share of finished past days that were done; paused and still-open days are left out. No such day → null, not 0.
export function weeklyAdherence(statuses: readonly DayStatus[]): number | null {
  const counted = statuses.filter((status) => status === 'done' || status === 'partial' || status === 'missed');
  if (counted.length === 0) return null;
  return Math.round((counted.filter((status) => status === 'done').length / counted.length) * PERCENT);
}
