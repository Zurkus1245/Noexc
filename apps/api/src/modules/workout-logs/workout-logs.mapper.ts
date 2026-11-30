import {
  type SetLog,
  type Workout,
  type WorkoutLog,
  WellbeingSchema,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
import { summarizeLog } from '@noexcuse/domain';
import type { SetLog as SetLogRow } from '../../generated/prisma/client';
import type { WorkoutLogRow } from './workout-logs.repository';

export const toSetLog = (row: SetLogRow): SetLog => ({
  id: row.id,
  exerciseKey: row.exerciseKey,
  setIndex: row.setIndex,
  reps: row.reps,
  weightKg: row.weightKg === null ? null : row.weightKg.toNumber(),
  loggedAt: row.loggedAt.toISOString(),
});

// The snapshot was validated by the contract when the plan version was written; it is read back as stored.
export const snapshotOf = (row: Pick<WorkoutLogRow, 'workout'>): Workout => row.workout as Workout;

// currentPlanVersion is the link's version now; a later one means the coach edited the plan after this log began.
export const toWorkoutLog = (row: WorkoutLogRow, currentPlanVersion: number): WorkoutLog => {
  const workout = snapshotOf(row);
  const sets = row.sets.map(toSetLog);
  return {
    id: row.id,
    linkId: row.linkId,
    clientId: row.clientId,
    calendarEntryId: row.calendarEntryId,
    date: utcMsToLocalDate(row.date.getTime()),
    workoutKey: row.workoutKey,
    planVersion: row.planVersion,
    blockTitle: row.blockTitle,
    workout,
    status: row.status,
    sets,
    report:
      row.status === 'completed'
        ? { rpe: row.rpe, wellbeing: row.wellbeing === null ? null : WellbeingSchema.parse(row.wellbeing), comment: row.comment }
        : null,
    summary: summarizeLog(workout, sets),
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    planChangedSince: currentPlanVersion > row.planVersion,
  };
};
