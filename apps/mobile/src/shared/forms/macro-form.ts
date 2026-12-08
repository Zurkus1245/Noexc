import { z } from 'zod';
import {
  FOOD_LIMITS,
  FoodValuesSchema,
  NUTRITION_LIMITS,
  NutritionDayValuesSchema,
  NutritionTargetContentSchema,
  type NutritionDayValues,
} from '@noexcuse/contracts';
import type { Macros } from '@noexcuse/domain';
import { t } from '../i18n';
import { numberText, parseDecimal } from './number-input';

// One form shape for the client's day and the coach's target; the contract schema passed in decides the limits.
export type MacroFormValues = { kcal: string; proteinG: string; fatG: string; carbsG: string };
// day: the client's day total; target: the coach's target; food: a food per 100 g.
export type MacroLimits = 'day' | 'target' | 'food';

const MACRO_MAX: Record<MacroLimits, number> = {
  day: NUTRITION_LIMITS.dayMacroMaxG,
  target: NUTRITION_LIMITS.targetMacroMaxG,
  food: FOOD_LIMITS.macroMaxG,
};

const SHAPES = {
  day: NutritionDayValuesSchema.shape,
  target: NutritionTargetContentSchema.shape,
  food: FoodValuesSchema.shape,
} as const;

const shapeOf = (limits: MacroLimits) => SHAPES[limits];

export const macroMaxOf = (limits: MacroLimits): number => MACRO_MAX[limits];

export const macroFormSchema = (limits: MacroLimits) => {
  const shape = shapeOf(limits);
  const valid = (schema: z.ZodType) => (value: string) => schema.safeParse(parseDecimal(value)).success;
  return z.object({
    kcal: z.string().refine(valid(shape.kcal)),
    proteinG: z.string().refine(valid(shape.proteinG)),
    fatG: z.string().refine(valid(shape.fatG)),
    carbsG: z.string().refine(valid(shape.carbsG)),
  });
};

export const toMacroValues = (values: MacroFormValues): NutritionDayValues => ({
  kcal: parseDecimal(values.kcal),
  proteinG: parseDecimal(values.proteinG),
  fatG: parseDecimal(values.fatG),
  carbsG: parseDecimal(values.carbsG),
});

export const macroFormValues = (values: NutritionDayValues | null): MacroFormValues => ({
  kcal: numberText(values?.kcal),
  proteinG: numberText(values?.proteinG),
  fatG: numberText(values?.fatG),
  carbsG: numberText(values?.carbsG),
});

export const macroLine = (values: NutritionDayValues): string =>
  t('nutrition.macros', {
    kcal: String(values.kcal),
    protein: String(values.proteinG),
    fat: String(values.fatG),
    carbs: String(values.carbsG),
  });

// A target typed in grams: kcal is derived as 4P + 4C + 9F on save (the server checks it), so its field is not validated.
export const gramsTargetFormSchema = macroFormSchema('target').extend({ kcal: z.string() });

export const macrosOf = (values: Pick<MacroFormValues, 'proteinG' | 'fatG' | 'carbsG'>): Macros => ({
  proteinG: parseDecimal(values.proteinG),
  fatG: parseDecimal(values.fatG),
  carbsG: parseDecimal(values.carbsG),
});
