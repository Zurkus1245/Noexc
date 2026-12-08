import { describe, expect, it } from 'vitest';
import type { Workout } from '@noexcuse/contracts';
import { nextWeightKg, previousSetsOf } from './progression';

const exercise = (key: string, name: string) => ({ key, name, sets: 3, repsMin: 8, repsMax: 12, weightKg: 60, restSec: null, note: null });
const workout = (exercises: Workout['exercises']): Workout => ({ key: 'w', title: 'Push', exercises }) as Workout;

describe('nextWeightKg (double progression)', () => {
  const plan = { sets: 3, repsMax: 12 };

  it('adds one step when every planned set reached the top of the range at the working weight', () => {
    expect(nextWeightKg(plan, [{ reps: 12, weightKg: 60 }, { reps: 12, weightKg: 60 }, { reps: 12, weightKg: 60 }])).toBe(62.5);
  });

  it('suggests nothing while a set is short of the top, or too few sets were done', () => {
    expect(nextWeightKg(plan, [{ reps: 12, weightKg: 60 }, { reps: 11, weightKg: 60 }, { reps: 12, weightKg: 60 }])).toBeNull();
    expect(nextWeightKg(plan, [{ reps: 12, weightKg: 60 }, { reps: 12, weightKg: 60 }])).toBeNull();
  });

  it('judges the heaviest weight only, so warm-up sets do not block the step', () => {
    expect(nextWeightKg(plan, [{ reps: 5, weightKg: 40 }, { reps: 12, weightKg: 60 }, { reps: 12, weightKg: 60 }, { reps: 13, weightKg: 60 }])).toBe(62.5);
  });

  it('suggests nothing for a bodyweight exercise', () => {
    expect(nextWeightKg(plan, [{ reps: 20, weightKg: null }, { reps: 20, weightKg: null }, { reps: 20, weightKg: null }])).toBeNull();
  });
});

describe('previousSetsOf', () => {
  it('takes the newest earlier session with the same exercise name, in set order, under the current key', () => {
    const current = workout([exercise('now-squat', 'Присед'), exercise('now-row', 'Тяга')]);
    const sessions = [
      { date: '2026-12-05', workout: workout([exercise('a', 'Жим')]), sets: [{ exerciseKey: 'a', setIndex: 1, reps: 5, weightKg: 50 }] },
      {
        date: '2026-12-03',
        workout: workout([exercise('b', '  присед ')]),
        sets: [
          { exerciseKey: 'b', setIndex: 2, reps: 8, weightKg: 100 },
          { exerciseKey: 'b', setIndex: 1, reps: 10, weightKg: 100 },
        ],
      },
      { date: '2026-12-01', workout: workout([exercise('c', 'Присед')]), sets: [{ exerciseKey: 'c', setIndex: 1, reps: 3, weightKg: 90 }] },
    ];
    expect(previousSetsOf(current, sessions)).toEqual([
      { exerciseKey: 'now-squat', date: '2026-12-03', sets: [{ reps: 10, weightKg: 100 }, { reps: 8, weightKg: 100 }] },
    ]);
  });
});
