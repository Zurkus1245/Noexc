import type { Exercise } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { EXERCISE_STEPS } from '../../../shared/forms/exercise-steps';
import { formatNumber } from '../../../shared/format/number';
import { t } from '../../../shared/i18n';
import { areSameSets, type SetValues } from './set-form';

const weightNumber = (kg: number): string => formatNumber(kg, EXERCISE_STEPS.weightKg.fractionDigits);

const weightText = (kg: number | null): string => (kg === null ? t('workout.bodyweight') : t('workout.kg', { value: weightNumber(kg) }));

// The first row of the weight wheel, zero, is the client's own body.
export const weightRowText = (kg: number): string => (kg === 0 ? t('workout.bodyweight') : weightNumber(kg));

// "80×8", or "8" without a weight.
export const setText = ({ reps, weightKg }: SetValues): string =>
  weightKg === null ? String(reps) : t('workout.previousSet', { kg: weightNumber(weightKg), reps: String(reps) });

const repsText = (exercise: Exercise, reps: string): string =>
  isTimedExercise(exercise.name) ? t('workout.seconds', { value: reps }) : reps;

// "4 × 8 · 80 kg", "8, 8, 7 · 80 kg", or "80×8 · 75×7" when the weight changed.
export function setsText(exercise: Exercise, sets: readonly SetValues[]): string {
  const [first] = sets;
  if (first === undefined) return '';
  if (areSameSets(sets)) return `${sets.length} × ${repsText(exercise, String(first.reps))} · ${weightText(first.weightKg)}`;
  if (sets.every((set) => set.weightKg === first.weightKg)) {
    return `${repsText(exercise, sets.map((set) => set.reps).join(', '))} · ${weightText(first.weightKg)}`;
  }
  return sets.map(setText).join(' · ');
}

// The plan may name no weight (templates); then the text has none either.
export function planText(exercise: Exercise): string {
  const reps = exercise.repsMin === exercise.repsMax ? String(exercise.repsMax) : `${exercise.repsMin}–${exercise.repsMax}`;
  const weight = exercise.weightKg === null ? '' : ` · ${weightText(exercise.weightKg)}`;
  return `${exercise.sets} × ${repsText(exercise, reps)}${weight}`;
}
