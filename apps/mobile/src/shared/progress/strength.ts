import type { LocalDate, StrengthExercise, StrengthPoint } from '@noexcuse/contracts';
import { addDays, normalizeExerciseName } from '@noexcuse/domain';
import type { WorkoutHistoryRangeQuery } from '@noexcuse/contracts';

// Records and history cover the last year: the API serves at most 366 inclusive days.
export const RECORDS_WINDOW_DAYS = 365;
export const STRENGTH_CHIP_LIMIT = 4;
export const MIN_STRENGTH_SESSIONS = 2;
const STABLE_DELTA_KG = 1;

export const recordsRange = (today: LocalDate): WorkoutHistoryRangeQuery => ({ from: addDays(today, -RECORDS_WINDOW_DAYS), to: today });

// Exercises with the most sessions first; the sort is stable, so ties keep the API's name order.
export const strengthChips = (exercises: readonly StrengthExercise[]): StrengthExercise[] =>
  [...exercises].sort((a, b) => b.points.length - a.points.length).slice(0, STRENGTH_CHIP_LIMIT);

export const pointsFrom = (points: readonly StrengthPoint[], from: LocalDate | null): StrengthPoint[] =>
  from === null ? [...points] : points.filter((point) => point.date >= from);

// Change of the estimated 1RM from the first to the last point of the period, kg.
export const strengthDelta = (points: readonly StrengthPoint[]): number => {
  const first = points[0];
  const last = points.at(-1);
  return first === undefined || last === undefined ? 0 : last.oneRepMaxKg - first.oneRepMaxKg;
};

// A change under one kilo is a plateau («Стабильно»); anything larger is shown with its sign.
export const isStable = (delta: number): boolean => Math.abs(delta) < STABLE_DELTA_KG;

// The range's best of the exercise, matched by the normalized name the API groups by.
export const recordOf = (exercises: readonly StrengthExercise[], exerciseName: string): StrengthExercise['best'] | undefined => {
  const key = normalizeExerciseName(exerciseName);
  return exercises.find((exercise) => normalizeExerciseName(exercise.name) === key)?.best;
};
