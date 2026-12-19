import { z } from 'zod';
import { IsoDateTimeSchema, LocalDateSchema, UuidSchema, dateRangeQuery, tolerantEnum } from './common';
import { PLAN_LIMITS, WorkoutSchema } from './plan';

export const HISTORY_MAX_RANGE_DAYS = 366;

// Logged weight follows the plan's weight rule so plan and fact compare on one scale.
export const LOG_LIMITS = {
  setIndexMin: 1,
  setIndexMax: PLAN_LIMITS.setsMax,
  repsMin: 0,
  repsMax: 999,
  weightKgMin: PLAN_LIMITS.weightKgMin,
  weightKgMax: PLAN_LIMITS.weightKgMax,
  weightKgStep: PLAN_LIMITS.weightKgStep,
  rpeMin: 1,
  rpeMax: 10,
  commentMax: 500,
} as const;

export const WELLBEING_VALUES = ['great', 'good', 'ok', 'tired', 'unwell'] as const;
export const WellbeingSchema = tolerantEnum(WELLBEING_VALUES);
export type Wellbeing = z.infer<typeof WellbeingSchema>;
const WellbeingInputSchema = z.enum(WELLBEING_VALUES);

export const WORKOUT_LOG_STATUSES = ['in_progress', 'completed'] as const;
export const WorkoutLogStatusSchema = tolerantEnum(WORKOUT_LOG_STATUSES);
export type WorkoutLogStatus = z.infer<typeof WorkoutLogStatusSchema>;

export const DAY_STATUSES = ['done', 'partial', 'missed', 'paused', 'not_marked'] as const;
export const DayStatusSchema = tolerantEnum(DAY_STATUSES);
export type DayStatus = z.infer<typeof DayStatusSchema>;

// When a fact happened, for one sent later than it was made (recorded without network, ADR 0016). Without it the fact
// is happening now.
const factTime = IsoDateTimeSchema.optional();

const setFields = {
  exerciseKey: UuidSchema,
  setIndex: z.number().int().min(LOG_LIMITS.setIndexMin).max(LOG_LIMITS.setIndexMax),
  reps: z.number().int().min(LOG_LIMITS.repsMin).max(LOG_LIMITS.repsMax),
  weightKg: z
    .number()
    .min(LOG_LIMITS.weightKgMin)
    .max(LOG_LIMITS.weightKgMax)
    .multipleOf(LOG_LIMITS.weightKgStep)
    .nullable(),
};

export const PutSetLogRequestSchema = z.object({ ...setFields, loggedAt: factTime });
export type PutSetLogRequest = z.infer<typeof PutSetLogRequestSchema>;

// A deletion made without network carries its time, like the other late facts (ADR 0016, amendment 2026-12-19).
export const DeleteSetLogQuerySchema = z.object({ deletedAt: factTime });
export type DeleteSetLogQuery = z.infer<typeof DeleteSetLogQuerySchema>;

export const SetLogSchema = z.object({ ...setFields, id: UuidSchema, loggedAt: IsoDateTimeSchema });
export type SetLog = z.infer<typeof SetLogSchema>;

const reportFields = {
  rpe: z.number().int().min(LOG_LIMITS.rpeMin).max(LOG_LIMITS.rpeMax).nullable(),
  comment: z.string().trim().max(LOG_LIMITS.commentMax).nullable(),
};

export const CompleteWorkoutLogRequestSchema = z.object({
  ...reportFields,
  wellbeing: WellbeingInputSchema.nullable(),
  completedAt: factTime,
});
export type CompleteWorkoutLogRequest = z.infer<typeof CompleteWorkoutLogRequestSchema>;

export const WorkoutReportSchema = z.object({ ...reportFields, wellbeing: WellbeingSchema.nullable() });
export type WorkoutReport = z.infer<typeof WorkoutReportSchema>;

// What the phone knew when a workout began without network. The calendar may have changed since, so this names the plan
// the workout comes from even when the entry is gone.
export const RecordedStartSchema = z.object({
  startedAt: IsoDateTimeSchema,
  // The owner of the plan; null: the client's own plan.
  linkId: UuidSchema.nullable(),
  planVersion: z.number().int().min(1),
  workoutKey: UuidSchema,
});
export type RecordedStart = z.infer<typeof RecordedStartSchema>;

export const StartWorkoutLogRequestSchema = z.object({
  id: UuidSchema,
  calendarEntryId: UuidSchema,
  // Absent: the workout starts now, on the current plan.
  recorded: RecordedStartSchema.optional(),
});
export type StartWorkoutLogRequest = z.infer<typeof StartWorkoutLogRequestSchema>;

export const WorkoutLogSummarySchema = z.object({
  totalSets: z.number().int().min(0),
  plannedSets: z.number().int().min(0),
  volumeKg: z.number().min(0),
});
export type WorkoutLogSummary = z.infer<typeof WorkoutLogSummarySchema>;

// A personal record: the completed log's best Epley 1RM for an exercise beat every earlier completed log of it.
export const WorkoutRecordSchema = z.object({
  exerciseKey: UuidSchema,
  oneRepMaxKg: z.number().min(0),
});
export type WorkoutRecord = z.infer<typeof WorkoutRecordSchema>;

// What the client did last time for one exercise of this workout: the sets of the newest earlier completed log with an exercise of
// the same name, in set order. A coach sees only logs of the current link.
export const PreviousExerciseSchema = z.object({
  exerciseKey: UuidSchema,
  date: LocalDateSchema,
  sets: z.array(z.object({ reps: z.number().int().min(0), weightKg: z.number().min(0).nullable() })),
});
export type PreviousExercise = z.infer<typeof PreviousExerciseSchema>;

// The workout is a snapshot taken at start: later plan versions never change it.
export const WorkoutLogSchema = z.object({
  id: UuidSchema,
  // null: a workout of the client's own plan.
  linkId: UuidSchema.nullable(),
  clientId: UuidSchema,
  calendarEntryId: UuidSchema.nullable(),
  date: LocalDateSchema,
  workoutKey: UuidSchema,
  planVersion: z.number().int().min(1),
  blockTitle: z.string().nullable(),
  workout: WorkoutSchema,
  status: WorkoutLogStatusSchema,
  sets: z.array(SetLogSchema),
  report: WorkoutReportSchema.nullable(),
  summary: WorkoutLogSummarySchema,
  startedAt: IsoDateTimeSchema,
  completedAt: IsoDateTimeSchema.nullable(),
  planChangedSince: z.boolean(),
  // Empty while in progress; a completed log lists the exercises that set a record.
  records: z.array(WorkoutRecordSchema),
  // Additive (/v1): an older server sends none, which reads as no earlier sessions.
  previous: z.array(PreviousExerciseSchema).default([]),
});
export type WorkoutLog = z.infer<typeof WorkoutLogSchema>;

export const WorkoutLogRefSchema = z.object({
  id: UuidSchema,
  status: WorkoutLogStatusSchema,
});
export type WorkoutLogRef = z.infer<typeof WorkoutLogRefSchema>;

export const WorkoutHistoryRangeQuerySchema = dateRangeQuery(HISTORY_MAX_RANGE_DAYS);
export type WorkoutHistoryRangeQuery = z.infer<typeof WorkoutHistoryRangeQuerySchema>;

// Completed workouts only, newest first.
export const WorkoutHistoryItemSchema = z.object({
  id: UuidSchema,
  date: LocalDateSchema,
  title: z.string(),
  sets: z.number().int().min(0),
  volumeKg: z.number().min(0),
  rpe: z.number().int().min(LOG_LIMITS.rpeMin).max(LOG_LIMITS.rpeMax).nullable(),
  completedAt: IsoDateTimeSchema.nullable(),
});
export type WorkoutHistoryItem = z.infer<typeof WorkoutHistoryItemSchema>;

export const WorkoutHistoryResponseSchema = z.object({
  items: z.array(WorkoutHistoryItemSchema),
});
export type WorkoutHistoryResponse = z.infer<typeof WorkoutHistoryResponseSchema>;
