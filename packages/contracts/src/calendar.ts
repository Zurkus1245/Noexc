import { z } from 'zod';
import { LocalDateSchema, UuidSchema, dateRangeQuery } from './common';
import { PLAN_LIMITS, PlanTitleSchema, WorkoutSchema } from './plan';
import { DayStatusSchema, WorkoutLogRefSchema } from './workout-log';

export const CALENDAR_MAX_RANGE_DAYS = 62;
// Entries may be scheduled up to this many days before or after the client's local today.
export const CALENDAR_DATE_WINDOW_DAYS = 366;

export const CalendarRangeQuerySchema = dateRangeQuery(CALENDAR_MAX_RANGE_DAYS);
export type CalendarRangeQuery = z.infer<typeof CalendarRangeQuerySchema>;

// Workout is null only when the referenced key cannot be resolved; the API never produces that state.
export const CalendarEntrySchema = z.object({
  id: UuidSchema,
  // null: the client scheduled it themself (ADR 0014); coachId is then null too.
  linkId: UuidSchema.nullable(),
  clientId: UuidSchema,
  coachId: UuidSchema.nullable(),
  date: LocalDateSchema,
  workoutKey: UuidSchema,
  blockTitle: z.string().nullable(),
  workout: WorkoutSchema.nullable(),
  // Computed by the server in the client's time zone; log is the fact recorded for this entry, if any.
  dayStatus: DayStatusSchema,
  log: WorkoutLogRefSchema.nullable(),
});
export type CalendarEntry = z.infer<typeof CalendarEntrySchema>;

export const CalendarEntriesResponseSchema = z.object({
  items: z.array(CalendarEntrySchema),
});
export type CalendarEntriesResponse = z.infer<typeof CalendarEntriesResponseSchema>;

// A workout done on a day that has no entry for it: recorded without network while the coach moved or deleted the entry
// (ADR 0016).
export const UnscheduledWorkoutSchema = z.object({
  date: LocalDateSchema,
  blockTitle: z.string().nullable(),
  title: z.string(),
  dayStatus: DayStatusSchema,
  log: WorkoutLogRefSchema,
});
export type UnscheduledWorkout = z.infer<typeof UnscheduledWorkoutSchema>;

export const CoachCalendarResponseSchema = CalendarEntriesResponseSchema.extend({
  unscheduled: z.array(UnscheduledWorkoutSchema),
});
export type CoachCalendarResponse = z.infer<typeof CoachCalendarResponseSchema>;

export const CreateCalendarEntryRequestSchema = z.object({
  id: UuidSchema,
  date: LocalDateSchema,
  workoutKey: UuidSchema,
});
export type CreateCalendarEntryRequest = z.infer<typeof CreateCalendarEntryRequestSchema>;

export const MoveCalendarEntryRequestSchema = z.object({
  date: LocalDateSchema,
});
export type MoveCalendarEntryRequest = z.infer<typeof MoveCalendarEntryRequestSchema>;

// The client fills their own days (ADR 0014): at most one self workout a day, at most one week per request.
export const SCHEDULE_DAYS_MAX = 7;

export const ScheduleDaySchema = z.object({
  entryId: UuidSchema,
  date: LocalDateSchema,
  workoutKey: UuidSchema,
});
export type ScheduleDay = z.infer<typeof ScheduleDaySchema>;

const allUnique = (values: readonly string[]): boolean => new Set(values).size === values.length;

// The workouts join the client's own plan under blockTitle and replace what the client had on those days.
// Workouts keep their keys, so repeating a template does not multiply them.
export const ScheduleWorkoutsRequestSchema = z
  .object({
    blockTitle: PlanTitleSchema,
    workouts: z.array(WorkoutSchema).min(1).max(PLAN_LIMITS.workoutsPerBlockMax),
    days: z.array(ScheduleDaySchema).min(1).max(SCHEDULE_DAYS_MAX),
  })
  .refine(({ workouts }) => allUnique(workouts.flatMap(({ key, exercises }) => [key, ...exercises.map((exercise) => exercise.key)])), {
    path: ['workouts'],
    error: 'Keys must be unique',
  })
  .refine(({ days }) => allUnique(days.map((day) => day.date)) && allUnique(days.map((day) => day.entryId)), {
    path: ['days'],
    error: 'Dates and entry ids must be unique',
  })
  .refine(({ workouts, days }) => days.every((day) => workouts.some((workout) => workout.key === day.workoutKey)), {
    path: ['days'],
    error: 'Every day must use one of the workouts',
  });
export type ScheduleWorkoutsRequest = z.infer<typeof ScheduleWorkoutsRequestSchema>;
