import { LOG_LIMITS, PutSetLogRequestSchema, type Exercise, type PutSetLogRequest, type SetLog } from '@noexcuse/contracts';

// Prototype mini-stepper: weight moves by 2.5 kg. 2.5 is a multiple of the contract step (0.25), so every value stays valid.
export const WEIGHT_STEP_KG = 2.5;
export const REPS_STEP = 1;

export interface SetValues {
  readonly reps: number;
  // null = no weight (bodyweight), as in the plan.
  readonly weightKg: number | null;
}

// The weight a new set starts from: the plan's, or, when the plan names none (templates), the one lifted in the latest
// earlier set of this exercise, so the client sets it once.
export const suggestedWeight = (exercise: Exercise, setIndex: number, sets: readonly SetLog[]): number | null => {
  if (exercise.weightKg !== null) return exercise.weightKg;
  const earlier = sets.filter((set) => set.exerciseKey === exercise.key && set.setIndex < setIndex);
  return earlier.sort((a, b) => b.setIndex - a.setIndex)[0]?.weightKg ?? null;
};

// Prefill: the logged values when the set exists, otherwise the plan's upper rep target and the suggested weight.
export const initialSetValues = (exercise: Exercise, logged: SetLog | undefined, weightKg: number | null): SetValues => ({
  reps: logged?.reps ?? Math.min(exercise.repsMax, LOG_LIMITS.repsMax),
  weightKg: logged === undefined ? weightKg : logged.weightKg,
});

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

// Zero kilograms is no weight, the same as the plan's no-weight value.
export const stepWeight = (weightKg: number | null, delta: number): number | null => {
  const next = clamp((weightKg ?? 0) + delta, LOG_LIMITS.weightKgMin, LOG_LIMITS.weightKgMax);
  return next === LOG_LIMITS.weightKgMin ? null : next;
};

export const stepReps = (reps: number, delta: number): number => clamp(reps + delta, LOG_LIMITS.repsMin, LOG_LIMITS.repsMax);

// The contract schema decides validity, so the client and the API share one rule. Steppers keep values inside it.
export const toSetBody = (exercise: Exercise, setIndex: number, values: SetValues): PutSetLogRequest =>
  PutSetLogRequestSchema.parse({ exerciseKey: exercise.key, setIndex, reps: values.reps, weightKg: values.weightKg });
