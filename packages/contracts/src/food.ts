import { z } from 'zod';
import { IsoDateTimeSchema, LocalDateSchema, UuidSchema, tolerantEnum } from './common';

// Reference foods are per 100 g: no more than 100 g of macros and 900 kcal (pure fat) in 100 g.
export const FOOD_LIMITS = {
  nameMin: 1,
  nameMax: 80,
  queryMin: 2,
  queryMax: 80,
  searchDefault: 20,
  searchMax: 50,
  kcalMax: 900,
  macroMaxG: 100,
  gramsMin: 0.1,
  gramsMax: 5000,
  step: 0.1,
  barcodeMax: 32,
} as const;

export const FOOD_SOURCES = ['generic', 'off', 'user'] as const;
export const FoodSourceSchema = tolerantEnum(FOOD_SOURCES);
export type FoodSource = z.infer<typeof FoodSourceSchema>;
const FoodSourceInputSchema = z.enum(FOOD_SOURCES);

// Meal of the day an entry belongs to. Responses are tolerant (an unknown meal reads as 'unknown'); requests are strict.
export const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export const MealSchema = tolerantEnum(MEALS);
export type Meal = z.infer<typeof MealSchema>;
export const MealInputSchema = z.enum(MEALS);
export type MealInput = z.infer<typeof MealInputSchema>;

const macro = z.number().min(0).max(FOOD_LIMITS.macroMaxG).multipleOf(FOOD_LIMITS.step);

export const FoodValuesSchema = z
  .object({
    kcal: z.number().min(0).max(FOOD_LIMITS.kcalMax).multipleOf(FOOD_LIMITS.step),
    proteinG: macro,
    fatG: macro,
    carbsG: macro,
  })
  .refine((values) => values.proteinG + values.fatG + values.carbsG <= FOOD_LIMITS.macroMaxG, {
    error: 'Protein, fat and carbs cannot exceed 100 g per 100 g',
  });
export type FoodValues = z.infer<typeof FoodValuesSchema>;

// Totals of an entry are not bounded by 100 g: 300 g of a food carries three times its per-100 g values.
export const FoodTotalsSchema = z.object({
  kcal: z.number().min(0),
  proteinG: z.number().min(0),
  fatG: z.number().min(0),
  carbsG: z.number().min(0),
});
export type FoodTotals = z.infer<typeof FoodTotalsSchema>;

const FoodNameSchema = z.string().trim().min(FOOD_LIMITS.nameMin).max(FOOD_LIMITS.nameMax);

// id is a uuid for generic and user foods and the barcode for Open Food Facts products.
export const FoodItemSchema = z.object({
  source: FoodSourceSchema,
  id: z.string().min(1).max(FOOD_LIMITS.barcodeMax + 4),
  name: z.string(),
  brand: z.string().nullable(),
  values: FoodTotalsSchema,
  kcalMismatch: z.boolean(),
});
export type FoodItem = z.infer<typeof FoodItemSchema>;

export const FoodSearchQuerySchema = z.object({
  q: z.string().trim().min(FOOD_LIMITS.queryMin).max(FOOD_LIMITS.queryMax),
  limit: z.coerce.number().int().min(1).max(FOOD_LIMITS.searchMax).default(FOOD_LIMITS.searchDefault),
});
export type FoodSearchQuery = z.infer<typeof FoodSearchQuerySchema>;

export const FoodSearchResponseSchema = z.object({ items: z.array(FoodItemSchema) });
export type FoodSearchResponse = z.infer<typeof FoodSearchResponseSchema>;

export const BarcodeSchema = z.string().regex(/^\d{4,32}$/);

export const CreateUserFoodRequestSchema = z.object({
  id: UuidSchema,
  name: FoodNameSchema,
  values: FoodValuesSchema,
});
export type CreateUserFoodRequest = z.infer<typeof CreateUserFoodRequestSchema>;

export const CreateFoodEntryRequestSchema = z.object({
  id: UuidSchema,
  date: LocalDateSchema,
  source: FoodSourceInputSchema,
  foodId: z.string().min(1).max(FOOD_LIMITS.barcodeMax + 4),
  grams: z.number().min(FOOD_LIMITS.gramsMin).max(FOOD_LIMITS.gramsMax).multipleOf(FOOD_LIMITS.step),
  meal: MealInputSchema.optional(),
});
export type CreateFoodEntryRequest = z.infer<typeof CreateFoodEntryRequestSchema>;

// A snapshot of the food at logging time plus grams: later changes to the source never reach it.
export const FoodEntrySchema = z.object({
  id: UuidSchema,
  date: LocalDateSchema,
  source: FoodSourceSchema,
  foodId: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  per100: FoodTotalsSchema,
  grams: z.number().positive(),
  totals: FoodTotalsSchema,
  meal: MealSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});
export type FoodEntry = z.infer<typeof FoodEntrySchema>;

export const UserFoodsResponseSchema = z.object({ items: z.array(FoodItemSchema) });
export type UserFoodsResponse = z.infer<typeof UserFoodsResponseSchema>;
