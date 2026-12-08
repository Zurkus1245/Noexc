import type { Goal, LocalDate, Sex } from '@noexcuse/contracts';
import { KCAL_PER_G, macroKcal } from './nutrition';

// Full years between birth and today, both local dates (YYYY-MM-DD): the birthday counts on its own day.
export function ageOn(birthDate: LocalDate, today: LocalDate): number {
  const birthdayPassed = today.slice(5) >= birthDate.slice(5);
  return Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (birthdayPassed ? 0 : 1);
}

// Index is the number of training days per week (0–7); the table is the activity factor of the Mifflin–St Jeor norm.
const SEDENTARY_ACTIVITY = 1.2;
const ACTIVITY_BY_TRAINING_DAYS = [SEDENTARY_ACTIVITY, SEDENTARY_ACTIVITY, 1.375, 1.375, 1.55, 1.725, 1.725, 1.9] as const;
const MAX_TRAINING_DAYS = ACTIVITY_BY_TRAINING_DAYS.length - 1;
const clampDays = (days: number): number => Math.min(Math.max(Math.trunc(days), 0), MAX_TRAINING_DAYS);

const GOAL_KCAL_FACTOR: Record<Goal, number> = { cut: 0.82, bulk: 1.1, strength: 1.05, keep: 1 };
const PROTEIN_G_PER_KG: Record<Goal, number> = { cut: 2, bulk: 1.8, strength: 1.8, keep: 1.8 };
const FAT_G_PER_KG = 0.9;

const KCAL_STEP = 10;
// Mifflin–St Jeor: 10·kg + 6.25·cm − 5·years, plus a sex offset.
const BMR_PER_KG = 10;
const BMR_PER_CM = 6.25;
const BMR_PER_YEAR = 5;
const BMR_MALE_OFFSET = 5;
const BMR_FEMALE_OFFSET = -161;

export type KcalNormInput = {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  trainingDaysPerWeek: number;
  // The specialist-approved minimum (BR-NUT-001); null while it is not configured.
  minKcal: number | null;
};

export type KcalNorm = { kcal: number; proteinG: number; fatG: number; carbsG: number };

// Mifflin–St Jeor basal metabolism, scaled by training days and goal; macros from body weight, carbs take the rest.
export function kcalNorm(input: KcalNormInput): KcalNorm {
  const bmr =
    BMR_PER_KG * input.weightKg +
    BMR_PER_CM * input.heightCm -
    BMR_PER_YEAR * input.ageYears +
    (input.sex === 'male' ? BMR_MALE_OFFSET : BMR_FEMALE_OFFSET);
  const activity = ACTIVITY_BY_TRAINING_DAYS[clampDays(input.trainingDaysPerWeek)] ?? SEDENTARY_ACTIVITY;
  const norm = Math.round((bmr * activity * GOAL_KCAL_FACTOR[input.goal]) / KCAL_STEP) * KCAL_STEP;
  // The app must not suggest by itself less than it warns about when a person enters it (ADR 0014).
  const kcal = Math.max(norm, input.minKcal ?? norm);
  const proteinG = Math.round(PROTEIN_G_PER_KG[input.goal] * input.weightKg);
  const fatG = Math.round(FAT_G_PER_KG * input.weightKg);
  // Carbs round up, so the macros never give less than the norm; the norm's kcal is the macros' kcal (4P + 4C + 9F).
  const carbsG = Math.max(0, Math.ceil((kcal - proteinG * KCAL_PER_G.protein - fatG * KCAL_PER_G.fat) / KCAL_PER_G.carbs));
  return { kcal: macroKcal({ proteinG, fatG, carbsG }), proteinG, fatG, carbsG };
}
