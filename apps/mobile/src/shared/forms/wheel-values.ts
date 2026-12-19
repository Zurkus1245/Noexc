import type { StepRule } from './exercise-steps';

export type WheelRule = Pick<StepRule, 'step' | 'min' | 'max'>;

// The rows of a wheel. A value between the steps (61.25 kg from the plan) gets a row of its own, so it is never rounded.
export function wheelValues({ step, min, max }: WheelRule, present: number): number[] {
  const steps = Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, index) => min + index * step);
  return [...new Set([...steps, present])].sort((a, b) => a - b);
}
