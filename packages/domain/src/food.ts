import { FOOD_LIMITS, type FoodTotals } from '@noexcuse/contracts';
import { hasMacroMismatch } from './nutrition';

const KJ_PER_KCAL = 4.184;
const GRAMS_BASE = 100;
const TENTH = 10;

export type RawFoodValues = {
  kcal: number | null;
  kj: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
};

export type FoodAssessment =
  | { ok: true; values: FoodTotals; kcalMismatch: boolean }
  | { ok: false; reason: 'missing_value' | 'negative' | 'macros_over_100g' | 'kcal_over_max' };

const roundTenth = (value: number): number => Math.round(value * TENTH) / TENTH;
const present = (value: number | null): value is number => value !== null && Number.isFinite(value);

// Import gate for reference foods (ADR 0011): a missing value is never read as 0, impossible values are refused,
// and kcal that disagree with the macros are kept but flagged. kcal falls back to kJ only when kcal is absent.
export function assessFoodValues(raw: RawFoodValues): FoodAssessment {
  const kcal = present(raw.kcal) ? raw.kcal : present(raw.kj) ? raw.kj / KJ_PER_KCAL : null;
  const { proteinG, fatG, carbsG } = raw;
  if (kcal === null || !present(proteinG) || !present(fatG) || !present(carbsG)) return { ok: false, reason: 'missing_value' };
  if ([kcal, proteinG, fatG, carbsG].some((value) => value < 0)) return { ok: false, reason: 'negative' };
  if (proteinG + fatG + carbsG > FOOD_LIMITS.macroMaxG) return { ok: false, reason: 'macros_over_100g' };
  if (kcal > FOOD_LIMITS.kcalMax) return { ok: false, reason: 'kcal_over_max' };
  const values = { kcal: roundTenth(kcal), proteinG: roundTenth(proteinG), fatG: roundTenth(fatG), carbsG: roundTenth(carbsG) };
  return { ok: true, values, kcalMismatch: hasMacroMismatch(values.kcal, values) };
}

// What a logged portion carries: per-100 g values scaled by grams; kcal to whole numbers, macros to 0.1 g.
export function entryTotals(per100: FoodTotals, grams: number): FoodTotals {
  const factor = grams / GRAMS_BASE;
  return {
    kcal: Math.round(per100.kcal * factor),
    proteinG: roundTenth(per100.proteinG * factor),
    fatG: roundTenth(per100.fatG * factor),
    carbsG: roundTenth(per100.carbsG * factor),
  };
}

export function sumTotals(items: readonly FoodTotals[]): FoodTotals {
  const sum = items.reduce(
    (acc, item) => ({
      kcal: acc.kcal + item.kcal,
      proteinG: acc.proteinG + item.proteinG,
      fatG: acc.fatG + item.fatG,
      carbsG: acc.carbsG + item.carbsG,
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );
  return { kcal: Math.round(sum.kcal), proteinG: roundTenth(sum.proteinG), fatG: roundTenth(sum.fatG), carbsG: roundTenth(sum.carbsG) };
}

// Search key for names (foods, clients): case and ё/е differences must not split results ("Творог" = "творог").
export const normalizeSearchName = (name: string): string => name.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();

// What the client ate on a day: the food log when it has entries, otherwise the manual day total (stage 3b), else 0.
export function dayIntakeKcal(entries: readonly { totals: FoodTotals }[], manualKcal: number | null): number {
  if (entries.length > 0) return sumTotals(entries.map((entry) => entry.totals)).kcal;
  return manualKcal ?? 0;
}
