import type { Exercise, SetLog } from '@noexcuse/contracts';
import { areSameSets, matchesPlan, repsRule, resizeSets, startValues, wheelValues } from './set-form';

const KEY = '55555555-5555-4555-8555-555555555555';
const exercise: Exercise = { key: KEY, name: 'Back squat', sets: 3, repsMin: 5, repsMax: 8, weightKg: 62.25, restSec: 90, note: null };
const logged = (setIndex: number, reps: number, weightKg: number | null): SetLog => ({
  id: KEY,
  exerciseKey: KEY,
  setIndex,
  reps,
  weightKg,
  loggedAt: '2026-11-18T11:05:00.000Z',
});

describe('set values', () => {
  it('starts from the plan, and from the log once the exercise is recorded', () => {
    expect(startValues(exercise, [], undefined)).toEqual(Array(3).fill({ reps: 8, weightKg: 62.25 }));
    expect(startValues(exercise, [logged(1, 8, 60), logged(2, 6, null)], undefined)).toEqual([
      { reps: 8, weightKg: 60 },
      { reps: 6, weightKg: null },
    ]);
  });

  it('takes the weight of the last time only when the plan names none', () => {
    const previous = { exerciseKey: KEY, date: '2026-11-15' as never, sets: [{ reps: 8, weightKg: 40 }, { reps: 8, weightKg: 45 }] };
    expect(startValues(exercise, [], previous)[0]?.weightKg).toBe(62.25);
    expect(startValues({ ...exercise, weightKg: null }, [], previous)[0]?.weightKg).toBe(45);
    expect(startValues({ ...exercise, weightKg: null }, [], undefined)[0]?.weightKg).toBeNull();
  });

  it('gives a value between the wheel steps a row of its own', () => {
    const rows = wheelValues({ step: 2.5, min: 0, max: 10 }, [6.25, 5]);
    expect(rows).toEqual([0, 2.5, 5, 6.25, 7.5, 10]);
  });

  it('turns a timed exercise by five seconds', () => {
    expect(repsRule({ ...exercise, name: 'Планка, сек' })).toMatchObject({ step: 5 });
    expect(repsRule(exercise)).toMatchObject({ step: 1 });
  });

  it('repeats the last set when one is added and drops the last when one is removed', () => {
    const sets = [{ reps: 8, weightKg: 60 }, { reps: 6, weightKg: 55 }];
    expect(resizeSets(sets, 3)).toEqual([...sets, { reps: 6, weightKg: 55 }]);
    expect(resizeSets(sets, 1)).toEqual([{ reps: 8, weightKg: 60 }]);
    expect(areSameSets(sets)).toBe(false);
  });

  it('compares the sets with the plan: count, rep range and weight', () => {
    const set = { reps: 6, weightKg: 62.25 };
    expect(matchesPlan(exercise, [set, set, set])).toBe(true);
    expect(matchesPlan(exercise, [set, set])).toBe(false);
    expect(matchesPlan(exercise, [set, set, { ...set, reps: 4 }])).toBe(false);
    expect(matchesPlan(exercise, [set, set, { ...set, weightKg: 60 }])).toBe(false);
  });
});
