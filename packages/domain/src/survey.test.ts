import { describe, expect, it } from 'vitest';
import { macroKcal } from './nutrition';
import { ageOn, kcalNorm, type KcalNormInput } from './survey';

describe('ageOn', () => {
  const today = '2026-12-01';

  it('counts the birthday on its own day', () => {
    expect(ageOn('2000-12-01', today)).toBe(26);
  });

  it('is one year less the day before the birthday', () => {
    expect(ageOn('2000-12-02', today)).toBe(25);
  });

  it('is full years after the birthday in the year', () => {
    expect(ageOn('2000-11-30', today)).toBe(26);
  });
});

describe('kcalNorm', () => {
  const man: KcalNormInput = { sex: 'male', ageYears: 30, heightCm: 180, weightKg: 80, goal: 'keep', trainingDaysPerWeek: 3, minKcal: null };

  it('keeps weight with the Mifflin–St Jeor norm and 3 training days', () => {
    // BMR 1780 × 1.375 = 2447.5, rounded to 2450; protein 1.8 g/kg, fat 0.9 g/kg, carbs round up the rest: 4·144 + 4·307 + 9·72 = 2452.
    expect(kcalNorm(man)).toEqual({ kcal: 2452, proteinG: 144, fatG: 72, carbsG: 307 });
  });

  it('cuts 18% below maintenance and raises protein to 2.0 g/kg', () => {
    expect(kcalNorm({ ...man, goal: 'cut' })).toEqual({ kcal: 2012, proteinG: 160, fatG: 72, carbsG: 181 });
  });

  it('adds 10% for a bulk', () => {
    expect(kcalNorm({ ...man, goal: 'bulk' })).toEqual({ kcal: 2692, proteinG: 144, fatG: 72, carbsG: 367 });
  });

  it('adds 5% for strength', () => {
    expect(kcalNorm({ ...man, goal: 'strength' })).toEqual({ kcal: 2572, proteinG: 144, fatG: 72, carbsG: 337 });
  });

  it('uses the female offset (−161 instead of +5 in BMR)', () => {
    expect(kcalNorm({ ...man, sex: 'female' }).kcal).toBe(2220);
  });

  it('uses the lowest activity factor for 0 and 1 training days', () => {
    expect(kcalNorm({ ...man, trainingDaysPerWeek: 0 }).kcal).toBe(2140);
    expect(kcalNorm({ ...man, trainingDaysPerWeek: 1 }).kcal).toBe(2140);
  });

  it('uses the highest activity factor for 7 training days', () => {
    expect(kcalNorm({ ...man, trainingDaysPerWeek: 7 }).kcal).toBe(3380);
  });

  it('never goes below the approved minimum, and puts the difference into carbs', () => {
    const small: KcalNormInput = { ...man, sex: 'female', ageYears: 70, heightCm: 150, weightKg: 45, goal: 'cut', trainingDaysPerWeek: 2 };
    const free = kcalNorm(small);
    expect(free.kcal).toBeLessThan(1200);
    const floored = kcalNorm({ ...small, minKcal: 1200 });
    expect(floored.kcal).toBeGreaterThanOrEqual(1200);
    expect(floored.carbsG).toBeGreaterThan(free.carbsG);
  });

  it('gives kcal of exactly its macros and never negative carbs', () => {
    const lowCalorie = kcalNorm({ sex: 'female', ageYears: 80, heightCm: 100, weightKg: 150, goal: 'cut', trainingDaysPerWeek: 0, minKcal: null });
    expect(lowCalorie.carbsG).toBe(0);
    expect(lowCalorie.kcal).toBe(macroKcal(lowCalorie));
  });
});
