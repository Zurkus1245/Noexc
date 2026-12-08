import { NUTRITION_LIMITS } from '@noexcuse/contracts';

export type Macros = { proteinG: number; fatG: number; carbsG: number };

// Atwater factors: kcal per gram of protein, carbohydrate and fat.
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;
const PERCENT = 100;

export function macroKcal({ proteinG, fatG, carbsG }: Macros): number {
  return Math.round(proteinG * KCAL_PER_G.protein + carbsG * KCAL_PER_G.carbs + fatG * KCAL_PER_G.fat);
}

// A consistency hint for the coach, not a calculated target: entered kcal against the macros' kcal, in percent.
// Both zero → 0; macros zero with kcal set → 100.
export function macroMismatchPct(kcal: number, macros: Macros): number {
  const fromMacros = macroKcal(macros);
  const base = Math.max(kcal, fromMacros);
  return base === 0 ? 0 : Math.round((Math.abs(kcal - fromMacros) / base) * PERCENT);
}

export function hasMacroMismatch(kcal: number, macros: Macros): boolean {
  return macroMismatchPct(kcal, macros) > NUTRITION_LIMITS.macroTolerancePct;
}

// The warning exists only while a specialist-approved threshold is configured (BR-NUT-001); otherwise it never fires.
export function isBelowMinKcal(kcal: number, threshold: number | null): boolean {
  return threshold !== null && kcal < threshold;
}
