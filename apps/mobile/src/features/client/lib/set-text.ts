import type { Exercise } from '@noexcuse/contracts';
import { repsText, weightNumber, weightText } from '../../../shared/format/plan-text';
import { t } from '../../../shared/i18n';
import { areSameSets, type SetValues } from './set-form';

// "80×8", or "8" without a weight.
export const setText = ({ reps, weightKg }: SetValues): string =>
  weightKg === null ? String(reps) : t('workout.previousSet', { kg: weightNumber(weightKg), reps: String(reps) });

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
