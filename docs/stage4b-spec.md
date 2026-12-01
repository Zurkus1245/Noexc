# Stage 4b spec — backend for the mockups (binding for all agents)

Approved 2026-12-01 with ADR 0014. Read `CLAUDE.md`, `docs/stage4-spec.md`, ADR 0014 first. Every slice is one change:
contracts (`packages/contracts`, additive `/v1`) → domain (pure, unit-tested) → Prisma migration → API module
(controller → service → repository, `AccessPolicy` for any client data) → api-client → mobile UI to the mockup → tests
(domain unit, API e2e on real Postgres incl. IDOR rows in `test/idor.e2e-spec.ts`, RNTL). Strings only under the
slice's `// stage4:*` section in `en.ts` / `ru.ts` (add one if missing, at the end, separated by blank lines).

## Wave 1 (parallel)
### S1 Survey, adult consent, automatic norm, onboarding
- Contracts: `SEX` female|male, `GOAL` cut|bulk|strength|keep, `LEVEL` new|mid|pro (tolerant enums for responses).
  `ClientSurveySchema { birthDate: LocalDate, sex, heightCm: 100–250 int, goal, level, trainingDays: int 1–7 unique,
  2–7 items, trainingTime: "HH:MM" }`. `PUT /v1/me/survey` (client, `health_data` consent) → 200 survey;
  `GET /v1/me/survey` → survey | 404. Age 18–95 against the user's timezone today, else 422 `AGE_OUT_OF_RANGE`.
  `ConsentType` += `adult`; required for both roles; `CONSENT_VERSIONS.adult`. `ClientNutritionResponse += autoTarget:
  NutritionTargetContent | null` (null when survey or weight missing). Export += survey.
- Domain: `ageOn(birthDate, today)`, `kcalNorm({ sex, ageYears, heightCm, weightKg, goal, trainingDaysPerWeek })` →
  `{ kcal, proteinG, fatG, carbsG }`: BMR = 10w + 6.25h − 5a + (male 5 | female −161); activity by days/week
  [1.2,1.2,1.375,1.375,1.55,1.725,1.725,1.9]; goal factor cut .82, bulk 1.10, strength 1.05, keep 1.00; kcal rounded
  to 10; protein 2.0 g/kg (cut) or 1.8; fat 0.9 g/kg; carbs = max(0, (kcal − 4P − 9F) / 4), macros to 1 g.
- Prisma: User columns per ADR; enums Sex, Goal, Level; ConsentType += adult.
- Mobile: client onboarding after name, one question per screen with `ProgBar`: c-about (DOB as ДД ММ ГГГГ + sex,
  «Тебе N» / «GymBro только для 18+. Данные не сохраняем.»), c-body (height + weight; weight saved as today's body
  entry), c-goal, c-level, c-schedule (day circles, ≥2, time segmented 07:00/12:00/18:00/20:00), c-build («Мы создадим
  твой персональный план», «Создать план» → Today). Consent screen gets «Мне есть 18 лет» (adult). Coach onboarding:
  no survey. Food screen uses `autoTarget` when no coach target, with «Норма рассчитана автоматически, не медицинская
  рекомендация» note. Profile card line «{age} · {h} см · {w} кг · {goal}».
### S3 Meals on food entries
- Contracts: `MEAL` breakfast|lunch|snack|dinner. `CreateFoodEntryRequest += meal?` (optional for old clients),
  `FoodEntry += meal: Meal | null`. Prisma: `FoodEntry.meal` nullable enum. Mobile: food screen as four meal cards
  («Завтрак», «Обед», «Перекус», «Ужин») with sum kcal and «Добавить» that opens add-food for that meal (route param);
  entries without meal in a «Без приёма» card shown only when non-empty; add-food header shows the meal name; grams
  sheet button «Добавить в «{meal}»». Coach intake list unchanged except it groups by meal too.
### S4 Workout history, personal records, strength series
- Domain: `epley1rm(weightKg, reps)` (reps 1–10 and weight > 0, else null), `normalizeExerciseName` (case, ё→е, trim,
  spaces), `bestPerDate`, `recordsOf` (strictly greater than all earlier).
- Contracts + API (client, own logs only):
  `GET /v1/client/workout-logs?from&to` (≤ 366 days) → `{ items: { id, date, title, sets, volumeKg, rpe, completedAt }[] }`
  completed logs newest first; `GET /v1/client/progress/strength?from&to` → `{ exercises: { name, points: { date,
  oneRepMaxKg, weightKg, reps }[], best: { date, oneRepMaxKg, weightKg, reps } }[] }` grouped by normalized name;
  `WorkoutLog += records: { exerciseKey, oneRepMaxKg }[]` (sets of this completed log that beat every earlier
  completed log of the same exercise name; empty while in progress). Exercise identity = normalized name.
- Mobile: Progress gets a strength panel above weight (chips = up to 4 exercises with most sessions; `LineChart`
  «{NAME} · РАСЧЁТНЫЙ 1ПМ, КГ»; header «+{delta} кг» or «Стабильно»; «Нужно минимум 2 тренировки с этим упражнением»),
  card «Рекорды» (name, «{date} · {kg} × {reps}», best kg) and card «История» (title, «{date} · {sets} подх.» + RPE,
  volume). Workout screen shows «рекорд {kg} кг» next to an exercise name; summary shows card «Новый рекорд» from
  `records`.
### S6 Coach profile, injury flag, client search and filters
- Contracts: `COACH_SPECIALIZATIONS` (six values from the trainer mockup `SPECS`), `CoachProfileSchema
  { specializations: 1–3 unique, experienceYears: 0–40 }`; `PUT /v1/me/coach-profile` (coach) ; `User` response +=
  optional `coachProfile`; `ClientLinkSummary += coachSpecializations: string[]` (additive).
  Flag: `CoachClient.flag` VarChar(80) nullable, coach-only `PUT /v1/coach/clients/:clientId/flag { text | null }`;
  `CoachClientSummary += flag`, `TodayQueueItem += flag`; a flagged client always appears in Today with reason
  «flag». Clients list query `?status=active|paused&q=` (q: 1–80 chars, case-insensitive substring of displayName),
  keyset pagination kept; foreign → 404 as today.
- Mobile: coach onboarding screen t-spec after name (chips up to 3, experience stepper 0–40), editable in coach
  profile; client card flag banner with «Снять» and a way to set it from the manage sheet; Clients search field and
  chips «Все / Ждут реакции / Активные / Пауза» (server filters; «Ждут реакции» stays the Today queue).

## Wave 2 (after wave 1 is merged)
### S2 Solo plans, templates, client calendar
Per ADR 0014: nullable `linkId`, self-owned plan versions / calendar entries / logs; client endpoints to put a self plan,
create / move / delete own calendar entries, start workouts on own entries; templates catalogue (from the client
mockup `TEMPLATES`, levels and days) with apply-to-week and apply-to-day; Today hint «Неделя пустая. Заполним?»,
pick sheet, template sheet, builder screen (c-builder).
### S5 Streak
Domain `streakOf` (consecutive completed workouts, broken by a missed planned day); `User.showStreak` (default true),
`PATCH /v1/me/preferences`; `ClientProgress += { streak, showStreak }`; Today line «{N} подряд» with flame; profile toggle
«Показывать серию дней».
