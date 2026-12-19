import { PLAN_LIMITS } from '@noexcuse/contracts';
import { formatNumber } from '../format/number';

export interface StepRule {
  readonly step: number;
  readonly min: number;
  readonly max: number;
  readonly fractionDigits: number;
}

// Weight moves by 2.5 kg: a multiple of the contract's 0.25 kg grid, so stepped values always validate.
export const WEIGHT_STEP_KG = 2.5;
export const REST_STEP_SEC = 15;
// Timed exercises move reps by 5 seconds.
export const TIMED_REPS_STEP = 5;

export const EXERCISE_STEPS = {
  sets: { step: 1, min: PLAN_LIMITS.setsMin, max: PLAN_LIMITS.setsMax, fractionDigits: 0 },
  repsMin: { step: 1, min: PLAN_LIMITS.repsMin, max: PLAN_LIMITS.repsMax, fractionDigits: 0 },
  repsMax: { step: 1, min: PLAN_LIMITS.repsMin, max: PLAN_LIMITS.repsMax, fractionDigits: 0 },
  weightKg: { step: WEIGHT_STEP_KG, min: PLAN_LIMITS.weightKgMin, max: PLAN_LIMITS.weightKgMax, fractionDigits: 2 },
  restSec: { step: REST_STEP_SEC, min: PLAN_LIMITS.restSecMin, max: PLAN_LIMITS.restSecMax, fractionDigits: 0 },
} satisfies Record<string, StepRule>;

const clamp = (value: number, rule: StepRule): number => Math.min(rule.max, Math.max(rule.min, value));

// An empty optional field (null) starts from one step when raised and stays empty when lowered.
export function stepValue(current: number | null, direction: 1 | -1, rule: StepRule): number | null {
  if (current === null) return direction === 1 ? clamp(rule.step, rule) : null;
  return clamp(current + direction * rule.step, rule);
}

export const EMPTY_STEP_VALUE = '—';

// An empty optional value reads as a dash; numbers as the locale writes them.
export const formatStepValue = (value: number | null, rule: StepRule): string =>
  value === null ? EMPTY_STEP_VALUE : formatNumber(value, rule.fractionDigits);
