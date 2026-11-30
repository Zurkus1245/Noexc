// Offline import of reference foods (ADR 0011). Built with `pnpm foods:build`, run with `pnpm foods:import`:
//   usda <foundation-csv-dir> <names.ru.json>   upserts GenericFood from USDA FoodData Central Foundation Foods
//   off <products.csv.gz>                      replaces OffProduct with Open Food Facts products tagged Russia
// Prints counts only; never prints food rows (no personal data is involved, but logs stay small).
import { createReadStream, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadConfig } from '../config/config';
import { PrismaClient } from '../generated/prisma/client';
import { searchPath } from '../common/prisma/prisma.service';
import { type ImportedFood, type SkipReason, offColumns, parseOffLine, parseQuotedCsvLine, parseUsdaFood } from '../modules/foods/import/parsers';

const BATCH_SIZE = 1000;
const USDA_FILES = { foods: 'food.csv', foundation: 'foundation_food.csv', nutrients: 'food_nutrient.csv' } as const;
const USDA_COLUMNS = { foodId: 0, description: 2, nutrientFoodId: 1, nutrientId: 2, amount: 3 } as const;

type Counts = { read: number; imported: number; skipped: Partial<Record<SkipReason, number>> };

const newCounts = (): Counts => ({ read: 0, imported: 0, skipped: {} });
const skip = (counts: Counts, reason: SkipReason) => {
  counts.skipped[reason] = (counts.skipped[reason] ?? 0) + 1;
};

function createPrisma(): PrismaClient {
  const config = loadConfig(process.env);
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl, options: `-c search_path=${searchPath(config.databaseSchema)}` }, { schema: config.databaseSchema }),
  });
}

function csvRows(path: string): string[][] {
  return readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1).map(parseQuotedCsvLine);
}

async function importUsda(prisma: PrismaClient, dir: string, namesPath: string): Promise<Counts> {
  const counts = newCounts();
  const names = JSON.parse(readFileSync(namesPath, 'utf8')) as Record<string, string>;
  const version = dir.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? 'unknown';
  const foundation = new Set(csvRows(join(dir, USDA_FILES.foundation)).map((row) => row[USDA_COLUMNS.foodId] ?? ''));
  const nutrients = new Map<string, Map<string, number>>();
  for (const row of csvRows(join(dir, USDA_FILES.nutrients))) {
    const foodId = row[USDA_COLUMNS.nutrientFoodId] ?? '';
    if (!foundation.has(foodId)) continue;
    const amount = Number(row[USDA_COLUMNS.amount]);
    if (!Number.isFinite(amount)) continue;
    const map = nutrients.get(foodId) ?? new Map<string, number>();
    map.set(row[USDA_COLUMNS.nutrientId] ?? '', amount);
    nutrients.set(foodId, map);
  }
  const foods: { food: ImportedFood; nameEn: string }[] = [];
  for (const row of csvRows(join(dir, USDA_FILES.foods))) {
    const fdcId = row[USDA_COLUMNS.foodId] ?? '';
    if (!foundation.has(fdcId)) continue;
    counts.read += 1;
    const parsed = parseUsdaFood(fdcId, nutrients.get(fdcId) ?? new Map(), names[fdcId]);
    if (!parsed.ok) skip(counts, parsed.reason);
    else foods.push({ food: parsed.food, nameEn: row[USDA_COLUMNS.description] ?? '' });
  }
  await prisma.$transaction(
    foods.map(({ food, nameEn }) =>
      prisma.genericFood.upsert({
        where: { sourceRef: food.ref },
        create: { sourceRef: food.ref, sourceVersion: version, nameRu: food.name, nameEn, searchName: food.searchName, ...food.values, kcalMismatch: food.kcalMismatch },
        // A re-import refreshes values and the English name; a reviewed Russian name is kept as reviewed.
        update: { sourceVersion: version, nameEn, ...food.values, kcalMismatch: food.kcalMismatch },
      }),
    ),
  );
  counts.imported = foods.length;
  return counts;
}

async function importOff(prisma: PrismaClient, path: string): Promise<Counts> {
  const counts = newCounts();
  const lines = createInterface({ input: createReadStream(path).pipe(createGunzip()), crlfDelay: Infinity });
  const byBarcode = new Map<string, ImportedFood>();
  let columns: ReturnType<typeof offColumns> | null = null;
  for await (const line of lines) {
    if (columns === null) {
      columns = offColumns(line);
      continue;
    }
    counts.read += 1;
    const parsed = parseOffLine(line, columns);
    if (!parsed.ok) {
      if (parsed.reason !== 'not_russia') skip(counts, parsed.reason);
      continue;
    }
    // The export can carry one barcode twice; the later row is the newer one.
    byBarcode.set(parsed.food.ref, parsed.food);
  }
  const importedAt = new Date();
  const rows = [...byBarcode.values()].map((food) => ({
    barcode: food.ref,
    name: food.name,
    brand: food.brand,
    searchName: food.searchName,
    ...food.values,
    kcalMismatch: food.kcalMismatch,
    importedAt,
  }));
  // Replaced in one transaction: readers see the old set or the new one, never a half-import.
  await prisma.$transaction(async (tx) => {
    await tx.offProduct.deleteMany();
    for (let start = 0; start < rows.length; start += BATCH_SIZE) {
      await tx.offProduct.createMany({ data: rows.slice(start, start + BATCH_SIZE) });
    }
  }, { timeout: 600_000 });
  counts.imported = rows.length;
  return counts;
}

async function main(): Promise<void> {
  const [command, first, second] = process.argv.slice(2);
  const prisma = createPrisma();
  try {
    let counts: Counts;
    if (command === 'usda' && first !== undefined && second !== undefined) counts = await importUsda(prisma, first, second);
    else if (command === 'off' && first !== undefined) counts = await importOff(prisma, first);
    else throw new Error('Usage: import-foods usda <dir> <names.ru.json> | off <products.csv.gz>');
    process.stdout.write(`${JSON.stringify({ command, ...counts })}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
