import { PROGRAM_TEMPLATES, isoWeekday, selfScheduleWindow, type ProgramTemplate } from '@noexcuse/domain';
import type { CalendarEntry, LocalDate, ScheduleWorkoutsRequest } from '@noexcuse/contracts';
import { formatShortDate } from '../../../shared/format/calendar-format';
import { t, type MessageKey } from '../../../shared/i18n';
import { capitalize } from './week-strip';

// Helpers of the client's own week (ADR 0014): which days are the client's, what they may do with them.

export const isOwnEntry = (entry: CalendarEntry): boolean => entry.linkId === null;

export const isTrainingDay = (date: LocalDate, trainingDays: readonly number[]): boolean =>
  trainingDays.includes(isoWeekday(date));

// The day the pick sheet works on: the selected day, or today when the selected one is already past.
export const pickDate = (selected: LocalDate, today: LocalDate): LocalDate => (selected < today ? today : selected);

// The day a new own workout is built for: the first day of the shown week the server lets the client fill.
// Null when there is none: a past or far week, or every remaining day already has a recorded workout.
export function buildableDay(days: readonly LocalDate[], today: LocalDate, logged: ReadonlySet<LocalDate>): LocalDate | null {
  const window = selfScheduleWindow(today);
  return days.find((date) => date >= window.from && date <= window.to && !logged.has(date)) ?? null;
}

export function nextTrainingDay(
  after: LocalDate,
  days: readonly LocalDate[],
  trainingDays: readonly number[],
): LocalDate | null {
  return days.find((date) => date > after && isTrainingDay(date, trainingDays)) ?? null;
}

// Only own entries without a recorded log are changed; a log is the fact and stays.
export const loggedDates = (entries: readonly CalendarEntry[]): Set<LocalDate> =>
  new Set(entries.filter((entry) => isOwnEntry(entry) && entry.log !== null).map((entry) => entry.date));

export const ownUnloggedDates = (entries: readonly CalendarEntry[]): Set<LocalDate> =>
  new Set(entries.filter((entry) => isOwnEntry(entry) && entry.log === null).map((entry) => entry.date));

export const canOpenMenu = (entry: CalendarEntry, today: LocalDate): boolean =>
  isOwnEntry(entry) && entry.log === null && entry.date >= today;

// A missed own entry of the current week moves to today, unless today already has an own workout.
export const canMoveToToday = (
  entry: CalendarEntry,
  today: LocalDate,
  currentWeekStart: LocalDate,
  hasOwnToday: boolean,
): boolean =>
  isOwnEntry(entry) &&
  entry.log === null &&
  entry.dayStatus === 'missed' &&
  entry.date >= currentWeekStart &&
  entry.date < today &&
  !hasOwnToday;

// A missed coach workout of the current week may move to today; the coach sees the move (a coach may plan several a day).
export const canMoveCoachEntryToToday = (entry: CalendarEntry, today: LocalDate, currentWeekStart: LocalDate): boolean =>
  !isOwnEntry(entry) && entry.log === null && entry.dayStatus === 'missed' && entry.date >= currentWeekStart && entry.date < today;

// A future own workout may be started now: it moves to today first, so today must be free.
export const canStartEarly = (entry: CalendarEntry, today: LocalDate, hasOwnToday: boolean): boolean =>
  isOwnEntry(entry) && entry.log === null && entry.date > today && !hasOwnToday;

// The days of the client's own week: the ones they chose for training and any other that has a workout.
export const ownWeekDates = (
  days: readonly LocalDate[],
  trainingDays: readonly number[],
  entries: readonly CalendarEntry[],
): LocalDate[] => days.filter((date) => isTrainingDay(date, trainingDays) || entries.some((entry) => entry.date === date));

export interface DayAssignment {
  readonly date: LocalDate;
  readonly workoutKey: string;
}

// The request that fills days with the template's workouts; only the workouts the days use are sent.
export function scheduleRequest(
  template: ProgramTemplate,
  days: readonly DayAssignment[],
  entryIdFor: (date: LocalDate, workoutKey: string) => string,
): ScheduleWorkoutsRequest {
  const usedKeys = new Set(days.map((day) => day.workoutKey));
  return {
    blockTitle: template.name,
    workouts: template.workouts.filter((workout) => usedKeys.has(workout.key)),
    days: days.map((day) => ({ entryId: entryIdFor(day.date, day.workoutKey), date: day.date, workoutKey: day.workoutKey })),
  };
}

// Entry ids are generated once per (date, workout): a retry of the same content sends the same ids.
export function createEntryIds(generate: () => string): (date: LocalDate, workoutKey: string) => string {
  const ids = new Map<string, string>();
  return (date, workoutKey) => {
    const slot = `${date}|${workoutKey}`;
    const existing = ids.get(slot);
    if (existing !== undefined) return existing;
    const id = generate();
    ids.set(slot, id);
    return id;
  };
}

export const templateById = (id: string): ProgramTemplate | undefined =>
  PROGRAM_TEMPLATES.find((template) => template.id === id);

export const builderPath = (date: LocalDate): string => `/workout-builder?date=${date}`;

// "Понедельник, 23 ноября" as in the prototype day headers.
export const dayTitle = (date: LocalDate): string =>
  capitalize(formatShortDate(date, { weekday: 'long', day: 'numeric', month: 'long' }));

export const weekdayName = (date: LocalDate): string => formatShortDate(date, { weekday: 'long' });

// The day in the accusative for "что качаем в понедельник": a fixed per-weekday text, not derived.
export const dayAccusative = (date: LocalDate): string => t(`ownWeek.dayAcc.${isoWeekday(date)}` as MessageKey);

export const LEVEL_LABEL = {
  new: 'ownWeek.level.new',
  mid: 'ownWeek.level.mid',
  pro: 'ownWeek.level.pro',
} as const satisfies Record<ProgramTemplate['level'], MessageKey>;

export const KIND_LABEL = {
  full: 'ownWeek.kind.full',
  split: 'ownWeek.kind.split',
  home: 'ownWeek.kind.home',
} as const satisfies Record<ProgramTemplate['kind'], MessageKey>;
