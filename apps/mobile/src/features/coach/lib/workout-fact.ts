import type { Exercise, SetLog } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';

export type SetFact = {
  readonly setIndex: number;
  readonly planned: boolean;
  readonly logged: SetLog | undefined;
  // Fact minus plan weight; null for an extra set, a set not logged, or when either side has no weight.
  readonly deltaKg: number | null;
};

// Planned sets in order (logged or not), then any extra sets the client logged beyond the plan.
export function setFacts(exercise: Exercise, sets: readonly SetLog[]): SetFact[] {
  const own = sets.filter((set) => set.exerciseKey === exercise.key);
  const plannedIndexes = Array.from({ length: exercise.sets }, (_, index) => index + 1);
  const extraIndexes = own.map((set) => set.setIndex).filter((index) => index > exercise.sets).sort((a, b) => a - b);
  return [...plannedIndexes, ...extraIndexes].map((setIndex) => {
    const logged = own.find((set) => set.setIndex === setIndex);
    const planned = setIndex <= exercise.sets;
    const comparable = planned && logged?.weightKg != null && exercise.weightKg !== null;
    return {
      setIndex,
      planned,
      logged,
      deltaKg: comparable ? (logged.weightKg ?? 0) - (exercise.weightKg ?? 0) : null,
    };
  });
}

export const formatSet = (reps: number, weightKg: number | null): string =>
  weightKg === null ? String(reps) : `${reps} × ${t('workout.kg', { value: String(weightKg) })}`;
