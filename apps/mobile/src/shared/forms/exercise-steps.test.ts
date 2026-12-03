import { PLAN_LIMITS } from '@noexcuse/contracts';
import { EXERCISE_STEPS, REST_STEP_SEC, WEIGHT_STEP_KG, stepValue } from './exercise-steps';

describe('EXERCISE_STEPS', () => {
  it('keeps the weight step on the contract grid so stepped values validate', () => {
    expect(WEIGHT_STEP_KG % PLAN_LIMITS.weightKgStep).toBe(0);
    expect(REST_STEP_SEC).toBe(15);
  });
});

describe('stepValue', () => {
  it('moves by the step in both directions', () => {
    expect(stepValue(3, 1, EXERCISE_STEPS.sets)).toBe(4);
    expect(stepValue(100, -1, EXERCISE_STEPS.weightKg)).toBe(97.5);
  });

  it('clamps to the contract limits', () => {
    expect(stepValue(PLAN_LIMITS.setsMin, -1, EXERCISE_STEPS.sets)).toBe(PLAN_LIMITS.setsMin);
    expect(stepValue(PLAN_LIMITS.setsMax, 1, EXERCISE_STEPS.sets)).toBe(PLAN_LIMITS.setsMax);
  });

  it('raises an empty field to one step and keeps it empty when lowered', () => {
    expect(stepValue(null, 1, EXERCISE_STEPS.weightKg)).toBe(WEIGHT_STEP_KG);
    expect(stepValue(null, -1, EXERCISE_STEPS.restSec)).toBeNull();
  });
});
