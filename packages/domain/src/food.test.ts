import { describe, expect, it } from 'vitest';
import { assessFoodValues, dayIntakeKcal, entryTotals, normalizeSearchName, sumTotals } from './food';

const raw = { kcal: 165, kj: null, proteinG: 31, fatG: 3.6, carbsG: 0 };

describe('assessFoodValues', () => {
  it('accepts consistent values and rounds to 0.1', () => {
    expect(assessFoodValues({ ...raw, fatG: 3.57 })).toEqual({
      ok: true,
      values: { kcal: 165, proteinG: 31, fatG: 3.6, carbsG: 0 },
      kcalMismatch: false,
    });
  });

  it('falls back to kJ only when kcal is missing', () => {
    const result = assessFoodValues({ ...raw, kcal: null, kj: 690.4 });
    expect(result).toMatchObject({ ok: true, values: { kcal: 165 } });
  });

  it.each([
    ['a missing macro is never zero', { carbsG: null }, 'missing_value'],
    ['no energy at all', { kcal: null, kj: null }, 'missing_value'],
    ['NaN', { fatG: Number.NaN }, 'missing_value'],
    ['negative', { proteinG: -1 }, 'negative'],
    ['macros over 100 g', { proteinG: 60, fatG: 30, carbsG: 20 }, 'macros_over_100g'],
    ['kcal over 900', { kcal: 950, proteinG: 0, fatG: 99, carbsG: 0 }, 'kcal_over_max'],
  ] as const)('refuses %s', (_label, patch, reason) => {
    expect(assessFoodValues({ ...raw, ...patch })).toEqual({ ok: false, reason });
  });

  it('keeps but flags kcal that disagree with the macros', () => {
    expect(assessFoodValues({ ...raw, kcal: 400 })).toMatchObject({ ok: true, kcalMismatch: true });
  });
});

describe('entry math', () => {
  it('scales per-100 g values by grams with kcal whole and macros to 0.1', () => {
    expect(entryTotals({ kcal: 165, proteinG: 31, fatG: 3.6, carbsG: 0 }, 150)).toEqual({ kcal: 248, proteinG: 46.5, fatG: 5.4, carbsG: 0 });
    expect(entryTotals({ kcal: 343, proteinG: 13.3, fatG: 3.4, carbsG: 71.5 }, 0.1)).toEqual({ kcal: 0, proteinG: 0, fatG: 0, carbsG: 0.1 });
  });

  it('sums entries without float noise', () => {
    expect(sumTotals([{ kcal: 0.1, proteinG: 0.1, fatG: 0.2, carbsG: 0 }, { kcal: 0.2, proteinG: 0.2, fatG: 0.1, carbsG: 0 }])).toEqual({
      kcal: 0,
      proteinG: 0.3,
      fatG: 0.3,
      carbsG: 0,
    });
    expect(sumTotals([])).toEqual({ kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 });
  });
});

describe('normalizeSearchName', () => {
  it('folds case and ё', () => {
    expect(normalizeSearchName('  Творог Ёжик ')).toBe('творог ежик');
  });
});

describe('dayIntakeKcal', () => {
  const entry = (kcal: number) => ({ totals: { kcal, proteinG: 0, fatG: 0, carbsG: 0 } });

  it('prefers the food log over the manual day total', () => {
    expect(dayIntakeKcal([entry(300), entry(250)], 2000)).toBe(550);
  });

  it('falls back to the manual total, then to zero', () => {
    expect(dayIntakeKcal([], 1800)).toBe(1800);
    expect(dayIntakeKcal([], null)).toBe(0);
  });
});
