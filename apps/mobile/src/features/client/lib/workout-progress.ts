import type { Exercise, WorkoutLog } from '@noexcuse/contracts';

const plannedIndices = (exercise: Exercise): number[] => Array.from({ length: exercise.sets }, (_, index) => index + 1);

const loggedIndices = (log: WorkoutLog, exercise: Exercise): ReadonlySet<number> =>
  new Set(log.sets.filter((set) => set.exerciseKey === exercise.key).map((set) => set.setIndex));

// Done and planned sets count only the plan's rows, so a set logged from an older plan does not inflate the total.
export const workoutProgress = (log: WorkoutLog): { readonly done: number; readonly planned: number } =>
  log.workout.exercises.reduce(
    (total, exercise) => {
      const logged = loggedIndices(log, exercise);
      const done = plannedIndices(exercise).filter((index) => logged.has(index)).length;
      return { done: total.done + done, planned: total.planned + exercise.sets };
    },
    { done: 0, planned: 0 },
  );

// True when the exercise still has a planned set unsaved, counting the set just saved as saved.
export const hasUnsavedSets = (log: WorkoutLog, exercise: Exercise, justSaved: number): boolean => {
  const logged = loggedIndices(log, exercise);
  return plannedIndices(exercise).some((index) => index !== justSaved && !logged.has(index));
};
