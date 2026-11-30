import { z } from 'zod';
import { NUTRITION_LIMITS, NutritionDayValuesSchema, NutritionTargetContentSchema, type NutritionDayValues } from '@noexcuse/contracts';
import { t } from '../i18n';
import { numberText, parseDecimal } from './number-input';

// One form shape for the client's day and the coach's target; the contract schema passed in decides the limits.
export type MacroFormValues = { kcal: string; proteinG: string; fatG: string; carbsG: string };
export type MacroLimits = 'day' | 'target';

const MACRO_MAX: Record<MacroLimits, number> = {
  day: NUTRITION_LIMITS.dayMacroMaxG,
  target: NUTRITION_LIMITS.targetMacroMaxG,
};

const shapeOf = (limits: MacroLimits) => (limits === 'day' ? NutritionDayValuesSchema.shape : NutritionTargetContentSchema.shape);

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
