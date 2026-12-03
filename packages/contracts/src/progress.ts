import { z } from 'zod';
import { IsoDateTimeSchema, LocalDateSchema, cursorPage } from './common';

// MVP measurement set (FR-PROG-101/102).
export const BODY_LIMITS = {
  weightKgMin: 20,
  weightKgMax: 400,
  cmMin: 10,
  cmMax: 250,
  step: 0.1,
} as const;

export const BODY_MEASUREMENTS = ['weightKg', 'waistCm', 'chestCm', 'hipsCm', 'bicepsCm'] as const;
export type BodyMeasurement = (typeof BODY_MEASUREMENTS)[number];

const weight = z.number().min(BODY_LIMITS.weightKgMin).max(BODY_LIMITS.weightKgMax).multipleOf(BODY_LIMITS.step).nullable();
const girth = z.number().min(BODY_LIMITS.cmMin).max(BODY_LIMITS.cmMax).multipleOf(BODY_LIMITS.step).nullable();

const BodyEntryValuesShape = z.object({
  weightKg: weight,
  waistCm: girth,
  chestCm: girth,
  hipsCm: girth,
  bicepsCm: girth,
});

export const BodyEntryValuesSchema = BodyEntryValuesShape.refine(
  (values) => BODY_MEASUREMENTS.some((key) => values[key] !== null),
  { error: 'At least one measurement is required' },
);
export type BodyEntryValues = z.infer<typeof BodyEntryValuesSchema>;

export const BodyEntrySchema = BodyEntryValuesShape.extend({
  date: LocalDateSchema,
  updatedAt: IsoDateTimeSchema,
});
export type BodyEntry = z.infer<typeof BodyEntrySchema>;

// Newest first.
export const BodyEntriesPageSchema = cursorPage(BodyEntrySchema);
export type BodyEntriesPage = z.infer<typeof BodyEntriesPageSchema>;

// Strength series of one exercise (grouped by normalized name): one point per date, the date's best Epley set.
export const StrengthPointSchema = z.object({
  date: LocalDateSchema,
  oneRepMaxKg: z.number().min(0),
  weightKg: z.number().min(0),
  reps: z.number().int().min(1).max(10),
});
export type StrengthPoint = z.infer<typeof StrengthPointSchema>;

export const StrengthExerciseSchema = z.object({
  name: z.string(),
  points: z.array(StrengthPointSchema),
  best: StrengthPointSchema,
});
export type StrengthExercise = z.infer<typeof StrengthExerciseSchema>;

export const StrengthSeriesResponseSchema = z.object({
  exercises: z.array(StrengthExerciseSchema),
});
export type StrengthSeriesResponse = z.infer<typeof StrengthSeriesResponseSchema>;

// Training days in a row since the last missed planned day.
export const WorkoutStreakResponseSchema = z.object({
  streak: z.number().int().min(0),
});
export type WorkoutStreakResponse = z.infer<typeof WorkoutStreakResponseSchema>;

// Whether a coach currently sees the client's health data, decided by the server (FR-PROG-104).
export const ClientProgressResponseSchema = z.object({
  coachSeesHealthData: z.boolean(),
});
export type ClientProgressResponse = z.infer<typeof ClientProgressResponseSchema>;
