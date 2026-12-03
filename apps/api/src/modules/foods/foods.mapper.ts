import { type FoodEntry, type FoodItem, type FoodSource, type FoodTotals, utcMsToLocalDate } from '@noexcuse/contracts';
import { entryTotals } from '@noexcuse/domain';
import type { FoodEntry as FoodEntryRow, Prisma } from '../../generated/prisma/client';
import type { FoodRow } from './foods.repository';

type DecimalValues = { kcal: Prisma.Decimal; proteinG: Prisma.Decimal; fatG: Prisma.Decimal; carbsG: Prisma.Decimal };

export const valuesOf = (row: DecimalValues): FoodTotals => ({
  kcal: Number(row.kcal),
  proteinG: Number(row.proteinG),
  fatG: Number(row.fatG),
  carbsG: Number(row.carbsG),
});

export const toFoodItem = (source: FoodSource, row: FoodRow): FoodItem => ({
  source,
  id: row.id,
  name: row.name,
  brand: row.brand,
  values: valuesOf(row),
  kcalMismatch: row.kcalMismatch,
});

export const toFoodEntry = (row: FoodEntryRow): FoodEntry => {
  const per100 = valuesOf(row);
  const grams = Number(row.grams);
  return {
    id: row.id,
    date: utcMsToLocalDate(row.date.getTime()),
    source: row.source,
    foodId: row.foodId,
    name: row.name,
    brand: row.brand,
    per100,
    grams,
    totals: entryTotals(per100, grams),
    meal: row.meal,
    createdAt: row.createdAt.toISOString(),
  };
};
