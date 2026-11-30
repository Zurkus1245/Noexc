# 0011 Food database: self-hosted open data plus user foods

Status: accepted (founder approval, 2026-11-30: «делай то что предложил»). Changes the MVP scope set earlier on 2026-11-30
(food database was out of MVP). Adds no runtime dependency; adds an offline import tool in `apps/api`.

## Context
The client should be able to find a food and log grams eaten instead of typing day totals only, and to create their own
food with values per 100 g. Research on 2026-11-30 (five independent reviews) found:
- No Russian composition database with an open licence. The Skurikhin/Tutelyan tables have no official machine-readable
  form; single values are facts (ГК РФ ст. 1259 п. 5), but the compilation is protected as a database (ст. 1334), so it
  cannot be imported. data.gov.ru has no such set; the FIC of Nutrition national database is in development. GS1 Rus /
  Chestny Znak expose no nutrition facts. Calorie websites forbid copying.
- Commercial APIs (FatSecret, Edamam, Nutritionix, Spoonacular) forbid storing nutrients (24 h or 1 h cache limits),
  sit under US sanctions rules for SaaS, and a call from the phone is a cross-border transfer of health data (152-FZ
  ст. 10, 12). Not usable.
- Open Food Facts (ODbL database, DbCL contents, CC BY-SA images): about 37.7k products tagged Russia; completeness of
  kcal/macros not measured; user-contributed errors (kJ/kcal, per-serving, duplicates). Daily dumps (CSV ~0.9 GB gz).
- USDA FoodData Central Foundation + SR Legacy: CC0, a few thousand generic foods, English names, US products.
  ANSES CIQUAL: Licence Ouverte 2.0 (attribution), better dairy coverage. Russian foods (кефир, ряженка, творог by fat
  level) need curation either way.

## Decision
- **Our own food tables in Postgres in Russia; no runtime call to any outside food service** (nothing leaves the country).
- **Three sources, three tables, never merged:**
  1. `GenericFood` — a curated list of ~300 basic foods with Russian names, values per 100 g, source id and version
     (USDA FDC, CIQUAL for dairy). Curated by a person, reviewed, shipped as a versioned seed file.
  2. `OffProduct` — Open Food Facts products sold in Russia, imported by an offline script from the dump into our DB,
     kept as a separate ODbL table: only rows with kcal and all three macros per 100 g that pass quality checks.
  3. `UserFood` — foods a client creates (name + kcal/P/F/C per 100 g); private to that client, health-adjacent data.
- **ODbL boundary:** user rows and OFF rows are never stored in one table or exported together; the app shows
  "Данные Open Food Facts, ODbL" with a link wherever an OFF product appears; we publish no dump of our copy; images
  are not used. Any improvement we make to OFF rows themselves is shared back under ODbL if we ever distribute it.
- **Quality gate at import:** kcal from `energy-kcal_100g` (else kJ ÷ 4.184); values per 100 g only (per 100 ml flagged);
  missing macro = not imported, never 0; reject sum of macros > 100 g or kcal > 900/100 g; flag (not reject) a
  4P + 4C + 9F mismatch over the domain tolerance; dedupe by normalized barcode.
- **Logging keeps a snapshot:** a food entry stores the name, source and per-100 g values at the moment of logging plus
  grams; editing or deleting a source food never changes history (CLAUDE.md §5). User foods are archived, not deleted,
  while history references them; account deletion removes them.
- **Search:** Postgres `russian` full-text config plus `pg_trgm` for typos, ё→е normalization; barcode lookup in OFF.
- **Day totals:** the day's kcal/macros become the sum of food entries; the manual day total from stage 3b remains for
  clients who prefer it (one mode per day).

## Alternatives
- Commercial API: rejected (storage limits, sanctions, cross-border health data).
- Russian tables (Skurikhin): rejected without a licence from the rights holder; revisit if FIC of Nutrition publishes
  an open national database.
- OFF only: rejected as the sole source — generic foods there are sparse and user-entered.

## Consequences
- New work: curation of ~300 generic foods (a person, not code), an import script and its schedule, three tables,
  search indexes, new endpoints and screens. Est. a stage of its own (3c).
- Legal check of the ODbL setup before production. Disclaimer: values are reference data, not medical advice.
- OFF dump freshness must be checked before each import (the CSV export stalled in 2026).
