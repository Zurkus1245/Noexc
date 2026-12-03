import { describe, expect, it } from 'vitest';
import {
  CompleteWorkoutLogRequestSchema,
  DayStatusSchema,
  LOG_LIMITS,
  PutSetLogRequestSchema,
  WorkoutLogSchema,
  WorkoutReportSchema,
} from './workout-log';

const uuid = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`;
const set = { exerciseKey: uuid(1), setIndex: 1, reps: 8, weightKg: 62.5 };

describe('PutSetLogRequestSchema', () => {
  it('accepts a set with weight on the plan step', () => {
    expect(PutSetLogRequestSchema.safeParse(set).success).toBe(true);
  });

  it('accepts zero reps and no weight', () => {
    expect(PutSetLogRequestSchema.safeParse({ ...set, reps: 0, weightKg: null }).success).toBe(true);
  });

  it.each([
    ['reps above max', { reps: LOG_LIMITS.repsMax + 1 }],
    ['negative reps', { reps: -1 }],
    ['fractional reps', { reps: 1.5 }],
    ['weight off step', { weightKg: 60.1 }],
    ['weight above max', { weightKg: LOG_LIMITS.weightKgMax + LOG_LIMITS.weightKgStep }],
    ['set index zero', { setIndex: 0 }],
    ['set index above max', { setIndex: LOG_LIMITS.setIndexMax + 1 }],
  ])('rejects %s', (_label, patch) => {
    expect(PutSetLogRequestSchema.safeParse({ ...set, ...patch }).success).toBe(false);
  });
});

describe('CompleteWorkoutLogRequestSchema', () => {
  const report = { rpe: 8, wellbeing: 'good', comment: 'Колено в норме' };

  it('accepts a full report and an empty one', () => {
    expect(CompleteWorkoutLogRequestSchema.safeParse(report).success).toBe(true);
    expect(CompleteWorkoutLogRequestSchema.safeParse({ rpe: null, wellbeing: null, comment: null }).success).toBe(true);
  });

  it.each([
    ['rpe below min', { rpe: LOG_LIMITS.rpeMin - 1 }],
    ['rpe above max', { rpe: LOG_LIMITS.rpeMax + 1 }],
    ['unknown wellbeing', { wellbeing: 'unknown' }],
    ['long comment', { comment: 'x'.repeat(LOG_LIMITS.commentMax + 1) }],
  ])('rejects %s', (_label, patch) => {
    expect(CompleteWorkoutLogRequestSchema.safeParse({ ...report, ...patch }).success).toBe(false);
  });
});

describe('response enums', () => {
  it('map unknown values to unknown', () => {
    expect(DayStatusSchema.parse('moved')).toBe('unknown');
    expect(WorkoutReportSchema.parse({ rpe: null, wellbeing: 'sleepy', comment: null }).wellbeing).toBe('unknown');
  });
});

describe('WorkoutLogSchema', () => {
  const log = {
    id: uuid(1),
    linkId: null,
    clientId: uuid(2),
    calendarEntryId: uuid(3),
    date: '2026-11-21',
    workoutKey: uuid(4),
    planVersion: 1,
    blockTitle: 'Base',
    workout: {
      key: uuid(4),
      title: 'Day A',
      exercises: [{ key: uuid(5), name: 'Squat', sets: 3, repsMin: 5, repsMax: 5, weightKg: null, restSec: null, note: null }],
    },
    status: 'in_progress',
    sets: [],
    report: null,
    summary: { totalSets: 0, plannedSets: 3, volumeKg: 0 },
    startedAt: '2026-11-21T10:00:00.000Z',
    completedAt: null,
    planChangedSince: false,
    records: [],
  };

  it('accepts a log of a self-scheduled workout with no link', () => {
    expect(WorkoutLogSchema.parse(log).linkId).toBeNull();
  });

  it('refuses a link id that is not a UUID', () => {
    expect(WorkoutLogSchema.safeParse({ ...log, linkId: 'not-a-uuid' }).success).toBe(false);
  });
});
