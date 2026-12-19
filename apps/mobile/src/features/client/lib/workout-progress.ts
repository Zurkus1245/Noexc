import type { SetLog, WorkoutLog } from '@noexcuse/contracts';

export const setsOf = (log: WorkoutLog, exerciseKey: string): SetLog[] =>
  log.sets.filter((set) => set.exerciseKey === exerciseKey).sort((a, b) => a.setIndex - b.setIndex);

// An exercise is recorded whole, so one with any set is done.
export const doneExercises = (log: WorkoutLog): number =>
  log.workout.exercises.filter((exercise) => log.sets.some((set) => set.exerciseKey === exercise.key)).length;
