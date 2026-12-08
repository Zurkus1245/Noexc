import { z } from 'zod';
import { LocalDateSchema, tolerantEnum } from './common';

export const SEXES = ['female', 'male'] as const;
export const GOALS = ['cut', 'bulk', 'strength', 'keep'] as const;
export const LEVELS = ['new', 'mid', 'pro'] as const;
export type Sex = (typeof SEXES)[number];
export type Goal = (typeof GOALS)[number];
export type Level = (typeof LEVELS)[number];

// Adults only: the server refuses a birth date outside this range (AGE_OUT_OF_RANGE).
export const SURVEY_AGE_RANGE = { min: 18, max: 95 } as const;
export const SURVEY_HEIGHT_CM_RANGE = { min: 100, max: 250 } as const;
export const SURVEY_TRAINING_DAYS_RANGE = { min: 2, max: 7 } as const;
const WEEKDAY_RANGE = { min: 1, max: 7 } as const;
const TRAINING_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// Client-local wall-clock time of day, HH:MM, read in the client's own time zone.
export const TrainingTimeSchema = z.string().regex(TRAINING_TIME_PATTERN, { error: 'Must be HH:MM' });

const surveyFields = {
  birthDate: LocalDateSchema,
  sex: z.enum(SEXES),
  heightCm: z.number().int().min(SURVEY_HEIGHT_CM_RANGE.min).max(SURVEY_HEIGHT_CM_RANGE.max),
  goal: z.enum(GOALS),
  level: z.enum(LEVELS),
  // ISO weekdays, 1 = Monday.
  trainingDays: z
    .array(z.number().int().min(WEEKDAY_RANGE.min).max(WEEKDAY_RANGE.max))
    .min(SURVEY_TRAINING_DAYS_RANGE.min)
    .max(SURVEY_TRAINING_DAYS_RANGE.max)
    .refine((days) => new Set(days).size === days.length, { error: 'Training days must be unique' }),
  trainingTime: TrainingTimeSchema,
};

export const PutSurveyRequestSchema = z.object(surveyFields);
export type PutSurveyRequest = z.infer<typeof PutSurveyRequestSchema>;

// Responses are tolerant: an enum value this client does not know reads as 'unknown'.
export const ClientSurveySchema = z.object({
  ...surveyFields,
  sex: tolerantEnum(SEXES),
  goal: tolerantEnum(GOALS),
  level: tolerantEnum(LEVELS),
});
export type ClientSurvey = z.infer<typeof ClientSurveySchema>;
