import { z } from 'zod';
import { LOG_LIMITS, PutSetLogRequestSchema, type Exercise, type PutSetLogRequest, type SetLog } from '@noexcuse/contracts';
import { parseDecimal as toNumber } from '../../../shared/forms/number-input';

// The contract schema decides validity after conversion, so form and API share one rule.
export const SetFormSchema = z.object({
  reps: z.string().refine((value) => PutSetLogRequestSchema.shape.reps.safeParse(toNumber(value)).success),
  weight: z
    .string()
    .refine((value) => value.trim() === '' || PutSetLogRequestSchema.shape.weightKg.safeParse(toNumber(value)).success),
});
export type SetFormValues = z.infer<typeof SetFormSchema>;

export const toSetBody = (exercise: Exercise, setIndex: number, values: SetFormValues): PutSetLogRequest =>
  PutSetLogRequestSchema.parse({
    exerciseKey: exercise.key,
    setIndex,
    reps: toNumber(values.reps),
    weightKg: values.weight.trim() === '' ? null : toNumber(values.weight),
  });

// Prefill: the logged values when the set exists, otherwise the plan (upper rep target, planned weight).
export const initialSetValues = (exercise: Exercise, logged: SetLog | undefined): SetFormValues => ({
  reps: String(logged?.reps ?? Math.min(exercise.repsMax, LOG_LIMITS.repsMax)),
  weight: String(logged?.weightKg ?? exercise.weightKg ?? ''),
});
