import { LOG_LIMITS, type Exercise, type PreviousExercise, type SetLog } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { EXERCISE_STEPS, TIMED_REPS_STEP } from '../../../shared/forms/exercise-steps';
import type { WheelRule } from '../../../shared/forms/wheel-values';

export interface SetValues {
  readonly reps: number;
  // null = no weight (bodyweight), as in the plan.
  readonly weightKg: number | null;
}

const TIMED_RULE: WheelRule = { step: TIMED_REPS_STEP, min: TIMED_REPS_STEP, max: 300 };

export const repsRule = (exercise: Exercise): WheelRule => (isTimedExercise(exercise.name) ? TIMED_RULE : EXERCISE_STEPS.repsMax);

// Where the wheels start: what is logged; else the plan, its upper rep target, and, when the plan names no weight
// (templates), the weight of the last time.
export function startValues(exercise: Exercise, logged: readonly SetLog[], previous: PreviousExercise | undefined): SetValues[] {
  if (logged.length > 0) return logged.map(({ reps, weightKg }) => ({ reps, weightKg }));
  const weightKg = exercise.weightKg ?? previous?.sets.at(-1)?.weightKg ?? null;
  return Array.from({ length: exercise.sets }, () => ({ reps: Math.min(exercise.repsMax, LOG_LIMITS.repsMax), weightKg }));
}

export const areSameSets = (sets: readonly SetValues[]): boolean =>
  sets.every((set) => set.reps === sets[0]?.reps && set.weightKg === sets[0]?.weightKg);

// A set added to the list repeats the last one.
export const resizeSets = (sets: readonly SetValues[], count: number): SetValues[] =>
  Array.from({ length: count }, (_, index) => sets[index] ?? sets.at(-1)).filter((set): set is SetValues => set !== undefined);

export const matchesPlan = (exercise: Exercise, sets: readonly SetValues[]): boolean =>
  sets.length === exercise.sets &&
  sets.every(
    (set) =>
      set.reps >= exercise.repsMin && set.reps <= exercise.repsMax && (exercise.weightKg === null || set.weightKg === exercise.weightKg),
  );
