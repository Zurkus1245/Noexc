import { describe, expect, it } from 'vitest';
import type { Workout } from '@noexcuse/contracts';
import { bestLiftsOf, bestPerDate, epley1rm, normalizeExerciseName, recordsBySession, recordsOf, strengthSeries } from './strength';

const uuid = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`;
const exercise = (key: string, name: string) => ({ key, name, sets: 3, repsMin: 5, repsMax: 5, weightKg: null, restSec: null, note: null });
const squat = uuid(2);
const bench = uuid(3);
const workout = (...exercises: Workout['exercises']): Workout => ({ key: uuid(1), title: 'Day', exercises });
const set = (exerciseKey: string, reps: number, weightKg: number | null) => ({ exerciseKey, reps, weightKg });

describe('epley1rm', () => {
  it('estimates one rep max for 1 to 10 reps with a positive weight', () => {
    expect(epley1rm(100, 5)).toBe(116.7);
    expect(epley1rm(100, 10)).toBe(133.3);
    expect(epley1rm(60, 1)).toBe(62);
  });

  it.each([
    ['no weight', null, 5],
    ['zero weight', 0, 5],
    ['zero reps', 100, 0],
    ['reps above ten', 100, 11],
  ])('returns null for %s', (_label, weight, reps) => {
    expect(epley1rm(weight, reps)).toBeNull();
  });
});

describe('normalizeExerciseName', () => {
  it('ignores case, the ё letter, edge and repeated spaces', () => {
    expect(normalizeExerciseName('  Жим  ЛЁЖА ')).toBe('жим лежа');
    expect(normalizeExerciseName('Жим лежа')).toBe(normalizeExerciseName('жим  лёжа'));
  });

  it('keeps different names different', () => {
    expect(normalizeExerciseName('Присед')).not.toBe(normalizeExerciseName('Жим'));
  });
});

describe('bestLiftsOf', () => {
  it('keeps the best comparable set per normalized name and skips sets that cannot be compared', () => {
    const lifts = bestLiftsOf(workout(exercise(squat, 'Присед'), exercise(bench, 'присед ')), [
      set(squat, 5, 100),
      set(squat, 3, 100),
      set(bench, 12, 200),
      set(bench, 5, null),
    ]);
    expect(lifts).toEqual([{ exerciseKey: squat, key: 'присед', name: 'Присед', oneRepMaxKg: 116.7, weightKg: 100, reps: 5 }]);
  });
});

describe('bestPerDate', () => {
  it('keeps the best point of each date in chronological order', () => {
    const points = [
      { date: '2026-03-02', oneRepMaxKg: 100 },
      { date: '2026-03-01', oneRepMaxKg: 90 },
      { date: '2026-03-02', oneRepMaxKg: 105 },
    ];
    expect(bestPerDate(points)).toEqual([
      { date: '2026-03-01', oneRepMaxKg: 90 },
      { date: '2026-03-02', oneRepMaxKg: 105 },
    ]);
  });

  it('returns nothing for no points', () => {
    expect(bestPerDate([])).toEqual([]);
  });
});

describe('recordsOf', () => {
  it('marks an item that strictly beats every earlier one; equal values are not records', () => {
    expect(recordsOf([100, 100, 105, 104, 110], (value) => value)).toEqual([100, 105, 110]);
  });

  it('marks the first item as a record and nothing for an empty list', () => {
    expect(recordsOf([70], (value) => value)).toEqual([70]);
    expect(recordsOf([], (value: number) => value)).toEqual([]);
  });
});

describe('recordsBySession', () => {
  it('finds the records of each completed session against the earlier ones of the same exercise name', () => {
    const first = workout(exercise(squat, 'Присед'));
    const second = workout(exercise(squat, 'присед'), exercise(bench, 'Жим'));
    const records = recordsBySession([
      { id: 'a', workout: first, sets: [set(squat, 5, 100)] },
      { id: 'b', workout: second, sets: [set(squat, 3, 100), set(bench, 5, 60)] },
      { id: 'c', workout: second, sets: [set(squat, 5, 105)] },
    ]);
    expect(records.get('a')).toEqual([{ exerciseKey: squat, oneRepMaxKg: 116.7 }]);
    expect(records.get('b')).toEqual([{ exerciseKey: bench, oneRepMaxKg: 70 }]);
    expect(records.get('c')).toEqual([{ exerciseKey: squat, oneRepMaxKg: 122.5 }]);
  });

  it('returns no entry for a session without a record', () => {
    const only = workout(exercise(squat, 'Присед'));
    const records = recordsBySession([
      { id: 'a', workout: only, sets: [set(squat, 5, 100)] },
      { id: 'b', workout: only, sets: [set(squat, 5, 90)] },
    ]);
    expect(records.has('b')).toBe(false);
  });
});

describe('strengthSeries', () => {
  it('groups by normalized name, keeps one point per date and the best of the range', () => {
    const series = strengthSeries([
      { date: '2026-03-01', workout: workout(exercise(squat, 'Присед')), sets: [set(squat, 5, 100), set(squat, 8, 90)] },
      { date: '2026-03-03', workout: workout(exercise(squat, 'присед')), sets: [set(squat, 5, 105)] },
      { date: '2026-03-03', workout: workout(exercise(squat, 'присед')), sets: [set(squat, 1, 90)] },
      { date: '2026-03-05', workout: workout(exercise(bench, 'Жим')), sets: [set(bench, 5, 60)] },
    ]);
    expect(series.map((exercise) => exercise.name)).toEqual(['Жим', 'присед']);
    const squats = series[1];
    expect(squats?.points).toEqual([
      { date: '2026-03-01', oneRepMaxKg: 116.7, weightKg: 100, reps: 5 },
      { date: '2026-03-03', oneRepMaxKg: 122.5, weightKg: 105, reps: 5 },
    ]);
    expect(squats?.best).toEqual({ date: '2026-03-03', oneRepMaxKg: 122.5, weightKg: 105, reps: 5 });
  });

  it('returns no exercises for no sessions', () => {
    expect(strengthSeries([])).toEqual([]);
  });
});
