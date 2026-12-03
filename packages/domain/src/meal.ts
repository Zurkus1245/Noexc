import { MEALS, type Meal } from '@noexcuse/contracts';

// 'none' holds entries logged before meals existed and entries whose meal this build does not know.
export type MealKey = (typeof MEALS)[number] | 'none';

export const MEAL_KEYS: readonly MealKey[] = [...MEALS, 'none'];

const isKnownMeal = (meal: Meal | null): meal is (typeof MEALS)[number] => meal !== null && (MEALS as readonly string[]).includes(meal);

export function groupByMeal<T extends { readonly meal: Meal | null }>(entries: readonly T[]): Record<MealKey, T[]> {
  const groups: Record<MealKey, T[]> = { breakfast: [], lunch: [], snack: [], dinner: [], none: [] };
  for (const entry of entries) {
    groups[isKnownMeal(entry.meal) ? entry.meal : 'none'].push(entry);
  }
  return groups;
}
