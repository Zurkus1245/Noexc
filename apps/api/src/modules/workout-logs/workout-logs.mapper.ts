import {
  type SetLog,
  type Workout,
  type WorkoutHistoryItem,
  type WorkoutLog,
  type PreviousExercise,
  type WorkoutRecord,
  WellbeingSchema,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
import { type LiftSet, type RecordSession, summarizeLog } from '@noexcuse/domain';
import type { SetLog as SetLogRow } from '../../generated/prisma/client';
import type { HistoryRow, WorkoutLogRow } from './workout-logs.repository';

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

// The fields a history or strength read needs from a set, with the weight as a number.
export const toLoggedSet = (set: HistoryRow['sets'][number]): LiftSet & Pick<SetLog, 'setIndex'> => ({
  exerciseKey: set.exerciseKey,
  setIndex: set.setIndex,
  reps: set.reps,
  weightKg: set.weightKg === null ? null : set.weightKg.toNumber(),
});

export const toHistorySession = (row: HistoryRow): RecordSession => ({
  id: row.id,
  workout: snapshotOf(row),
  sets: row.sets.map(toLoggedSet),
});

export const toHistoryItem = (row: HistoryRow): WorkoutHistoryItem => {
  const workout = snapshotOf(row);
  const summary = summarizeLog(workout, row.sets.map(toLoggedSet));
  return {
    id: row.id,
    date: utcMsToLocalDate(row.date.getTime()),
    title: workout.title,
    sets: summary.totalSets,
    volumeKg: summary.volumeKg,
    rpe: row.rpe,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
};

// currentPlanVersion is the link's version now; a later one means the coach edited the plan after this log began.
export const toWorkoutLog = (
  row: WorkoutLogRow,
  currentPlanVersion: number,
  records: readonly WorkoutRecord[],
  previous: readonly PreviousExercise[] = [],
): WorkoutLog => {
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
    records: row.status === 'completed' ? [...records] : [],
    previous: [...previous],
  };
};
