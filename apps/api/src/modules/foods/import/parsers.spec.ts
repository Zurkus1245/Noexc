import { describe, expect, it } from 'vitest';
import { offColumns, parseOffLine, parseQuotedCsvLine, parseUsdaFood } from './parsers';

const HEADER = ['code', 'product_name', 'brands', 'countries_tags', 'energy-kcal_100g', 'energy_100g', 'proteins_100g', 'fat_100g', 'carbohydrates_100g'].join('\t');
const columns = offColumns(HEADER);
const row = (patch: Partial<Record<string, string>> = {}) => {
  const base: Record<string, string> = {
    code: '4600000000017',
    product_name: 'Творог 5%',
    brands: 'Простоквашино, Danone',
    countries_tags: 'en:russia,en:belarus',
    'energy-kcal_100g': '121',
    energy_100g: '',
    proteins_100g: '17',
    fat_100g: '5',
    carbohydrates_100g: '1.8',
  };
  return HEADER.split('\t').map((name) => patch[name] ?? base[name] ?? '').join('\t');
};

describe('parseOffLine', () => {
  it('keeps a Russian product with complete values, first brand and a normalized search name', () => {
    expect(parseOffLine(row({ product_name: 'Творог Ёлочка 5%' }), columns)).toEqual({
      ok: true,
      food: {
        ref: '4600000000017',
        name: 'Творог Ёлочка 5%',
        brand: 'Простоквашино',
        searchName: 'творог елочка 5%',
        values: { kcal: 121, proteinG: 17, fatG: 5, carbsG: 1.8 },
        kcalMismatch: false,
      },
    });
  });

  it.each([
    ['another country', { countries_tags: 'en:france' }, 'not_russia'],
    ['no name', { product_name: ' ' }, 'no_name'],
    ['a malformed barcode', { code: 'abc' }, 'no_name'],
    ['a missing macro', { fat_100g: '' }, 'missing_value'],
    ['macros over 100 g', { proteins_100g: '80', carbohydrates_100g: '30' }, 'macros_over_100g'],
  ])('skips %s', (_label, patch, reason) => {
    expect(parseOffLine(row(patch), columns)).toEqual({ ok: false, reason });
  });

  it('uses kJ only when kcal is missing', () => {
    expect(parseOffLine(row({ 'energy-kcal_100g': '', energy_100g: '506' }), columns)).toMatchObject({ ok: true, food: { values: { kcal: 120.9 } } });
  });

  it('refuses an export whose header lost a column', () => {
    expect(() => offColumns('code\tproduct_name')).toThrow(/brands/);
  });
});

describe('USDA', () => {
  it('splits quoted CSV with commas and doubled quotes inside fields', () => {
    expect(parseQuotedCsvLine('"1","Beef, trimmed to 0"" fat","2"')).toEqual(['1', 'Beef, trimmed to 0" fat', '2']);
  });

  it('prefers Atwater energy and needs a Russian name', () => {
    const nutrients = new Map([['2047', 120], ['1008', 999], ['1003', 22.5], ['1004', 2.6], ['1005', 0]]);
    expect(parseUsdaFood('2646170', nutrients, 'Куриная грудка')).toMatchObject({
      ok: true,
      food: { ref: '2646170', name: 'Куриная грудка', values: { kcal: 120, proteinG: 22.5 } },
    });
    expect(parseUsdaFood('2646170', nutrients, undefined)).toEqual({ ok: false, reason: 'no_russian_name' });
    expect(parseUsdaFood('1', new Map([['2047', 100]]), 'X')).toEqual({ ok: false, reason: 'missing_value' });
  });

  it('reads carbs by difference slightly below zero as 0 and refuses lower values', () => {
    const meat = (carbs: number) => new Map([['2047', 127], ['1003', 21.4], ['1004', 4.8], ['1005', carbs]]);
    expect(parseUsdaFood('2727569', meat(-0.43), 'Куриная грудка с кожей')).toMatchObject({ ok: true, food: { values: { carbsG: 0 } } });
    expect(parseUsdaFood('2727569', meat(-1.5), 'Куриная грудка с кожей')).toEqual({ ok: false, reason: 'negative' });
  });
});
