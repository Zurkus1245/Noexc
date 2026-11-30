# Stage 3c spec — Food database and food log (binding for all agents)

Status: approved by the founder on 2026-11-30 together with ADR 0011.
Exit criterion: the client finds a food (base food, Russian product, or their own), enters grams, and sees kcal/macros
of the entry and the day; the coach sees the client's food log in the link window. All food data lives in our Postgres.
`CLAUDE.md`, ADR 0011 and `docs/stage3b-spec.md` still apply.

## Decisions
- **Sources, one table each, never merged** (ADR 0011): `GenericFood` (USDA FoodData Central Foundation Foods, CC0,
  values as published, Russian names drafted from the English names and flagged `nameReviewed = false` until a person
  checks them), `OffProduct` (Open Food Facts products tagged Russia, ODbL), `UserFood` (client-owned).
- **Values are per 100 g.** OFF has no reliable per-100 ml field; liquids are imported as per 100 g as OFF publishes
  them. kcal: OFF `energy-kcal_100g`, else `energy_100g` (kJ) ÷ 4.184; USDA nutrient 2047 (Atwater general), else 1008.
- **Import quality gate** (`assessFoodValues` in domain): all four values present and finite (a missing value is never
  0); none negative; protein + fat + carbs ≤ 100 g; kcal ≤ 900. Rows failing it are skipped and counted. A 4P + 4C + 9F
  mismatch above the domain tolerance is kept but flagged `kcalMismatch = true`; the app shows a neutral note.
- **Food entry = snapshot.** An entry stores source, source id, name, brand and the per-100 g values at logging time,
  plus grams (0.1 g step, 0.1–5000 g). Re-importing a source or editing/archiving a user food never changes an entry.
  Entry macros = value × grams / 100, rounded to 0.1 (kcal to 1) by a domain function.
- **User foods** are archived (hidden from search), not deleted, so history stays explained; account deletion removes
  them and all entries (FK cascade).
- **Search** (client only): `q` 2–80 chars, ё→е and case normalized; `pg_trgm` similarity over a normalized name column
  plus substring match, own foods first, then base foods, then OFF; limit default 20, max 50. Barcode lookup in OFF.
- **Day totals** in the app = sum of the day's entries; the manual day total from 3b stays available.
- **Access:** writes need the client's own valid `health_data` consent (as 3b); coach reads entries only through
  `AccessPolicy` (`health`) and only from the link window start. Food tables themselves are reference data.
- **Attribution:** every OFF item carries `source = 'off'` and the app shows «Данные Open Food Facts (ODbL)».

## Contracts (`packages/contracts/src/food.ts`)
```
FOOD_LIMITS { nameMax 80, queryMin 2, queryMax 80, searchDefault 20, searchMax 50, kcalMax 900, macroMaxG 100,
              gramsMin 0.1, gramsMax 5000, step 0.1 }
FoodSource tolerantEnum ['generic', 'off', 'user']
FoodValuesSchema { kcal: 0..900, proteinG, fatG, carbsG: 0..100 step 0.1 }   // refine: P + F + C ≤ 100
FoodItemSchema { source, id: string (uuid | barcode), name, brand: str | null, values: FoodValues, kcalMismatch: bool }
FoodSearchQuerySchema { q, limit }; FoodSearchResponseSchema { items: FoodItem[] }
CreateUserFoodRequestSchema { id: uuid, name, values: FoodValues }
CreateFoodEntryRequestSchema { id: uuid, date: LocalDate, source: 'generic'|'off'|'user', foodId: string, grams }
FoodEntrySchema { id, date, source, foodId, name, brand, per100: FoodValues, grams, totals: FoodValues, createdAt }
ClientNutritionResponse += { entries: FoodEntry[] }; CoachNutritionResponse += { entries: FoodEntry[] }   // additive
AccountExport += { userFoods: FoodItem[], foodEntries: FoodEntry[] }
```

## API (module `foods`)
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/v1/foods/search?q&limit` | client | three sources, own foods first |
| GET | `/v1/foods/barcode/:code` | client | OFF product or 404 |
| GET | `/v1/client/foods` | client | own non-archived foods |
| POST | `/v1/client/foods` | client | Idempotency-Key; CreateUserFoodRequest → 201 FoodItem |
| DELETE | `/v1/client/foods/:id` | client | archive; 204 |
| POST | `/v1/client/food-entries` | client | Idempotency-Key; → 201 FoodEntry; future date 400; unknown food 404 |
| DELETE | `/v1/client/food-entries/:id` | client | 204; foreign → 404 |
Nutrition GET routes (3b) return `entries` for the same range (coach: link window).

Import tool `apps/api/src/tools/import-foods.ts` (built with `pnpm foods:build`, run with `pnpm foods:import`):
`usda <dir> <names.ru.json>` upserts generic foods; `off <products.csv.gz>` streams the OFF TSV, keeps `en:russia`,
applies the gate, and replaces `OffProduct` in one transaction. Both print counts (read, imported, skipped by reason).

## Mobile
«Питание»: search field with results (source label, OFF attribution, mismatch note), grams input → «Добавить»; «Свой
продукт» form (name + kcal/P/F/C per 100 g); today's entries with delete and the day sum. Coach intake block shows the
entries per day. Strings in en/ru; tokens from `@noexcuse/ui`.

## Tests
Domain (gate, entry math), import parsers on fixture rows, e2e (search across sources incl. typo and ё, snapshot
after source change, archive, consent, coach window, export/deletion), IDOR rows for every new route, RNTL for
search → grams → add.
