import { LOG_LIMITS, PutSetLogRequestSchema, type Exercise } from '@noexcuse/contracts';
import { REPS_STEP, WEIGHT_STEP_KG, initialSetValues, stepReps, stepWeight, suggestedWeight, toSetBody } from './set-form';

const KEY = '55555555-5555-4555-8555-555555555555';
const exercise: Exercise = { key: KEY, name: 'Back squat', sets: 3, repsMin: 5, repsMax: 8, weightKg: 62.25, restSec: 90, note: null };

describe('set values', () => {
  it('prefills from the plan, and from the log once the set exists', () => {
    expect(initialSetValues(exercise, undefined, 62.25)).toEqual({ reps: 8, weightKg: 62.25 });
    expect(initialSetValues(exercise, { id: KEY, exerciseKey: KEY, setIndex: 1, reps: 6, weightKg: null, loggedAt: '2026-11-18T11:05:00.000Z' }, 62.25)).toEqual({
      reps: 6,
      weightKg: null,
    });
  });

  it('suggests the plan weight, else the weight of the latest earlier set of the exercise', () => {
    const set = (setIndex: number, weightKg: number | null, exerciseKey = KEY) => ({
      id: KEY, exerciseKey, setIndex, reps: 5, weightKg, loggedAt: '2026-11-18T11:05:00.000Z',
    });
    const unweighted = { ...exercise, weightKg: null };
    expect(suggestedWeight(exercise, 2, [set(1, 40)])).toBe(62.25);
    expect(suggestedWeight(unweighted, 1, [])).toBeNull();
    expect(suggestedWeight(unweighted, 3, [set(1, 40), set(2, 45), set(4, 90)])).toBe(45);
    expect(suggestedWeight(unweighted, 2, [set(1, 40, '66666666-6666-4666-8666-666666666666')])).toBeNull();
  });

  it('steps weight by the display step and keeps it on the contract step', () => {
    const stepped = stepWeight(62.25, WEIGHT_STEP_KG);
    expect(stepped).toBe(64.75);
    expect(PutSetLogRequestSchema.shape.weightKg.safeParse(stepped).success).toBe(true);
  });

  it('never goes below zero weight and shows zero as no weight', () => {
    expect(stepWeight(2.5, -WEIGHT_STEP_KG)).toBeNull();
    expect(stepWeight(null, -WEIGHT_STEP_KG)).toBeNull();
    expect(stepWeight(null, WEIGHT_STEP_KG)).toBe(WEIGHT_STEP_KG);
  });

  it('never exceeds the weight limit', () => {
    expect(stepWeight(LOG_LIMITS.weightKgMax, WEIGHT_STEP_KG)).toBe(LOG_LIMITS.weightKgMax);
  });

  it('steps reps by one and clamps to the contract range', () => {
    expect(stepReps(8, REPS_STEP)).toBe(9);
    expect(stepReps(0, -REPS_STEP)).toBe(LOG_LIMITS.repsMin);
    expect(stepReps(LOG_LIMITS.repsMax, REPS_STEP)).toBe(LOG_LIMITS.repsMax);
  });

  it('builds the PUT body with the set index and the contract schema', () => {
    expect(toSetBody(exercise, 2, { reps: 5, weightKg: 62.5 })).toEqual({ exerciseKey: KEY, setIndex: 2, reps: 5, weightKg: 62.5 });
  });
});
