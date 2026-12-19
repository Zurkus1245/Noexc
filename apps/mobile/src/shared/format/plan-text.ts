import type { Exercise } from '@noexcuse/contracts';
import { isTimedExercise } from '@noexcuse/domain';
import { EXERCISE_STEPS } from '../forms/exercise-steps';
import { t } from '../i18n';
import { formatNumber } from './number';

export const weightNumber = (kg: number): string => formatNumber(kg, EXERCISE_STEPS.weightKg.fractionDigits);

export const weightText = (kg: number | null): string =>
  kg === null ? t('workout.bodyweight') : t('workout.kg', { value: weightNumber(kg) });

// The first row of the weight wheel, zero, is the client's own body.
export const weightRowText = (kg: number): string => (kg === 0 ? t('workout.bodyweight') : weightNumber(kg));

export const repsText = ({ name }: Pick<Exercise, 'name'>, reps: string): string =>
  isTimedExercise(name) ? t('workout.seconds', { value: reps }) : reps;

// The plan may name no weight (templates); then the text has none either.
export function planText(exercise: Pick<Exercise, 'name' | 'sets' | 'repsMin' | 'repsMax' | 'weightKg'>): string {
  const reps = exercise.repsMin === exercise.repsMax ? String(exercise.repsMax) : `${exercise.repsMin}–${exercise.repsMax}`;
  const weight = exercise.weightKg === null ? '' : ` · ${weightText(exercise.weightKg)}`;
  return `${exercise.sets} × ${repsText(exercise, reps)}${weight}`;
}
