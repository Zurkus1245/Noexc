import { describe, expect, it } from 'vitest';
import { ClientStatusSchema } from './coaching';
import { NUTRITION_LIMITS, NutritionDayValuesSchema, NutritionTargetContentSchema } from './nutrition';
import { BODY_LIMITS, BodyEntryValuesSchema } from './progress';

const day = { kcal: 1800, proteinG: 120.5, fatG: 60, carbsG: 200 };
const target = { ...day, text: 'Овощи к каждому приёму пищи' };
const body = { weightKg: 78.4, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null };

describe('nutrition', () => {
  it('accepts a day and a target on the 0.1 g step', () => {
    expect(NutritionDayValuesSchema.safeParse(day).success).toBe(true);
    expect(NutritionTargetContentSchema.safeParse(target).success).toBe(true);
  });

  it.each([
    ['kcal above max', { kcal: NUTRITION_LIMITS.kcalMax + 1 }],
    ['fractional kcal', { kcal: 1800.5 }],
    ['negative macro', { proteinG: -1 }],
    ['macro off step', { fatG: 60.05 }],
    ['macro above day max', { carbsG: NUTRITION_LIMITS.dayMacroMaxG + 1 }],
  ])('rejects a day with %s', (_label, patch) => {
    expect(NutritionDayValuesSchema.safeParse({ ...day, ...patch }).success).toBe(false);
  });

  it('caps target macros lower than intake macros', () => {
    const big = { carbsG: NUTRITION_LIMITS.targetMacroMaxG + 1 };
    expect(NutritionDayValuesSchema.safeParse({ ...day, ...big }).success).toBe(true);
    expect(NutritionTargetContentSchema.safeParse({ ...target, ...big }).success).toBe(false);
  });
});

describe('body entries', () => {
  it('accepts a single measurement', () => {
    expect(BodyEntryValuesSchema.safeParse(body).success).toBe(true);
    expect(BodyEntryValuesSchema.safeParse({ ...body, weightKg: null, waistCm: 82.5 }).success).toBe(true);
  });

  it.each([
    ['no measurement', { weightKg: null }],
    ['weight below min', { weightKg: BODY_LIMITS.weightKgMin - 1 }],
    ['girth below min', { waistCm: 9 }],
    ['weight off step', { weightKg: 78.45 }],
  ])('rejects %s', (_label, patch) => {
    expect(BodyEntryValuesSchema.safeParse({ ...body, ...patch }).success).toBe(false);
  });
});

describe('client status', () => {
  it('maps an unknown status to unknown', () => {
    expect(ClientStatusSchema.parse('inactive')).toBe('unknown');
  });
});
