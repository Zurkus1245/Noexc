import type { Exercise, LocalDate, PreviousExercise, Workout } from '@noexcuse/contracts';
import { normalizeExerciseName, type LiftSet } from './strength';

// The smallest step of a barbell gym (two 1.25 kg plates). A hint only: the plan never changes by itself.
export const PROGRESSION_STEP_KG = 2.5;

export type PastSession = { date: LocalDate; workout: Workout; sets: readonly (LiftSet & { setIndex: number })[] };

// For every exercise of the workout, the sets of its newest earlier session with an exercise of the same name.
export function previousSetsOf(workout: Workout, newestFirst: readonly PastSession[]): PreviousExercise[] {
  return workout.exercises.flatMap((exercise) => {
    const name = normalizeExerciseName(exercise.name);
    for (const session of newestFirst) {
      const keys = new Set(session.workout.exercises.filter((past) => normalizeExerciseName(past.name) === name).map((past) => past.key));
      const sets = session.sets.filter((set) => keys.has(set.exerciseKey)).sort((a, b) => a.setIndex - b.setIndex);
      if (sets.length > 0) {
        return [{ exerciseKey: exercise.key, date: session.date, sets: sets.map(({ reps, weightKg }) => ({ reps, weightKg })) }];
      }
    }
    return [];
  });
}

// Double progression: when last time every planned set at the working (heaviest) weight reached the top of the rep range,
// the next weight is one step up. Null when there is nothing to suggest (no weight, too few sets, reps short of the top).
export function nextWeightKg(exercise: Pick<Exercise, 'sets' | 'repsMax'>, previous: PreviousExercise['sets']): number | null {
  const weights = previous.flatMap((set) => (set.weightKg === null || set.weightKg <= 0 ? [] : [set.weightKg]));
  if (weights.length === 0) return null;
  const working = Math.max(...weights);
  const workSets = previous.filter((set) => set.weightKg === working);
  const allAtTop = workSets.length >= exercise.sets && workSets.every((set) => set.reps >= exercise.repsMax);
  return allAtTop ? working + PROGRESSION_STEP_KG : null;
}
