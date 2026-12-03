import {
  type CalendarEntry,
  type DayStatus,
  type WorkoutLogRef,
  type Plan,
  type PlanContent,
  type PlanVersionSummary,
  type Workout,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
export { toDbDate } from '../../common/prisma/db-date';
import type { CalendarEntry as CalendarEntryRow, PlanVersion as PlanVersionRow } from '../../generated/prisma/client';

export const EMPTY_PLAN_CONTENT: PlanContent = { blocks: [] };

// A workout as a calendar entry shows it: the plan's current one, or a log's snapshot once the plan no longer has it.
export type EntryWorkout = { workout: Workout; blockTitle: string | null };

// Who owns a link as seen by the calendar: coach may be gone (null), client is always present on an entry.
// paused feeds the day status: a finished day without a fact on a paused link is not a miss.
export type LinkParty = { coachId: string | null; clientId: string; paused: boolean };

// Version 0 is the empty plan and has no row.
export const contentOf = (row: Pick<PlanVersionRow, 'content'> | null): PlanContent =>
  row === null ? EMPTY_PLAN_CONTENT : (row.content as PlanContent);

// Stored content was validated by the contract on write; the JSON column is read back, not re-validated.
// linkId null: the client's own plan (ADR 0014).
export const toPlan = (
  linkId: string | null,
  clientId: string,
  row: Pick<PlanVersionRow, 'version' | 'content' | 'createdAt'> | null,
): Plan => ({
  linkId,
  clientId,
  version: row?.version ?? 0,
  content: contentOf(row),
  updatedAt: row?.createdAt.toISOString() ?? null,
});

export const toPlanVersionSummary = (row: Pick<PlanVersionRow, 'version' | 'createdAt'>): PlanVersionSummary => ({
  version: row.version,
  createdAt: row.createdAt.toISOString(),
});

export const toCalendarEntry = (
  row: CalendarEntryRow,
  party: LinkParty,
  location: EntryWorkout | null,
  dayStatus: DayStatus,
  log: WorkoutLogRef | null,
): CalendarEntry => ({
  id: row.id,
  linkId: row.linkId,
  clientId: party.clientId,
  coachId: party.coachId,
  date: utcMsToLocalDate(row.date.getTime()),
  workoutKey: row.workoutKey,
  blockTitle: location?.blockTitle ?? null,
  workout: location?.workout ?? null,
  dayStatus,
  log,
});
