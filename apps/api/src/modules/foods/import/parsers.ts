import { type FoodAssessment, assessFoodValues, normalizeSearchName } from '@noexcuse/domain';

// USDA nutrient ids (FoodData Central): energy by Atwater general factors, energy, protein, total lipid, carbohydrate.
const USDA = { kcalAtwater: '2047', kcal: '1008', protein: '1003', fat: '1004', carbs: '1005' } as const;
// USDA reports carbohydrate "by difference" (100 g minus the other components), so lean meat and fish come out a
// few tenths below zero. Within this margin it is measurement error and reads as 0; anything lower stays refused.
const USDA_BY_DIFFERENCE_MARGIN_G = 1;
const OFF_RUSSIA_TAG = 'en:russia';
const BRAND_SEPARATOR = ',';
const OFF_NAME_MAX = 200;
const OFF_BRAND_MAX = 160;

export type SkipReason = Exclude<FoodAssessment, { ok: true }>['reason'] | 'no_name' | 'not_russia' | 'no_russian_name';

export type ImportedFood = {
  ref: string;
  name: string;
  brand: string | null;
  searchName: string;
  values: { kcal: number; proteinG: number; fatG: number; carbsG: number };
  kcalMismatch: boolean;
};

export type ParseResult = { ok: true; food: ImportedFood } | { ok: false; reason: SkipReason };

// USDA CSVs quote every field; a doubled quote inside a field is a literal quote.
export function parseQuotedCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted && char === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields;
}

const numberOrNull = (value: string | undefined): number | null => {
  if (value === undefined || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const byDifference = (carbs: number | null): number | null =>
  carbs !== null && carbs < 0 && carbs >= -USDA_BY_DIFFERENCE_MARGIN_G ? 0 : carbs;

// One USDA food: its nutrient amounts (per 100 g by FDC convention) and the reviewed or draft Russian name.
export function parseUsdaFood(fdcId: string, nutrients: ReadonlyMap<string, number>, nameRu: string | undefined): ParseResult {
  if (nameRu === undefined || nameRu.trim() === '') return { ok: false, reason: 'no_russian_name' };
  const assessed = assessFoodValues({
    kcal: nutrients.get(USDA.kcalAtwater) ?? nutrients.get(USDA.kcal) ?? null,
    kj: null,
    proteinG: nutrients.get(USDA.protein) ?? null,
    fatG: nutrients.get(USDA.fat) ?? null,
    carbsG: byDifference(nutrients.get(USDA.carbs) ?? null),
  });
  if (!assessed.ok) return assessed;
  const name = nameRu.trim();
  return {
    ok: true,
    food: { ref: fdcId, name, brand: null, searchName: normalizeSearchName(name), values: assessed.values, kcalMismatch: assessed.kcalMismatch },
  };
}

export type OffColumns = {
  code: number;
  name: number;
  brands: number;
  countries: number;
  kcal: number;
  kj: number;
  protein: number;
  fat: number;
  carbs: number;
};

// Column positions from the OFF TSV header; a missing column is a format change and stops the import.
export function offColumns(header: string): OffColumns {
  const names = header.split('\t');
  const at = (name: string): number => {
    const index = names.indexOf(name);
    if (index < 0) throw new Error(`Open Food Facts export has no column ${name}`);
    return index;
  };
  return {
    code: at('code'),
    name: at('product_name'),
    brands: at('brands'),
    countries: at('countries_tags'),
    kcal: at('energy-kcal_100g'),
    kj: at('energy_100g'),
    protein: at('proteins_100g'),
    fat: at('fat_100g'),
    carbs: at('carbohydrates_100g'),
  };
}

// One OFF row: only products tagged Russia with a name and values that pass the gate.
export function parseOffLine(line: string, columns: OffColumns): ParseResult {
  const fields = line.split('\t');
  const countries = (fields[columns.countries] ?? '').split(',');
  if (!countries.includes(OFF_RUSSIA_TAG)) return { ok: false, reason: 'not_russia' };
  const code = (fields[columns.code] ?? '').trim();
  const name = (fields[columns.name] ?? '').trim().slice(0, OFF_NAME_MAX);
  if (name === '' || !/^\d{4,32}$/.test(code)) return { ok: false, reason: 'no_name' };
  const assessed = assessFoodValues({
    kcal: numberOrNull(fields[columns.kcal]),
    kj: numberOrNull(fields[columns.kj]),
    proteinG: numberOrNull(fields[columns.protein]),
    fatG: numberOrNull(fields[columns.fat]),
    carbsG: numberOrNull(fields[columns.carbs]),
  });
  if (!assessed.ok) return assessed;
  const brand = (fields[columns.brands] ?? '').split(BRAND_SEPARATOR)[0]?.trim().slice(0, OFF_BRAND_MAX) || null;
  return {
    ok: true,
    food: { ref: code, name, brand, searchName: normalizeSearchName(name), values: assessed.values, kcalMismatch: assessed.kcalMismatch },
  };
}
