# Stage 3b spec — Nutrition, body progress, coach overview (binding for all agents once approved)

Status: approved by the founder on 2026-11-30. All open questions closed with the defaults (see the end).

Exit criterion: the coach sets a daily calorie/macro target by hand; the client sees it and records what they ate, their weight and measurements; the coach sees nutrition and the body trend of the client, every client's status, and a "Today — who needs a reaction" queue built on the stage 3a day statuses. End to end on two devices with no manual DB edits.
`CLAUDE.md`, `docs/stage1-spec.md`, `docs/stage2-spec.md`, `docs/stage3-spec.md` still apply (problem+json, 404 for foreign resources, Idempotency-Key, client-generated UUIDs, `todayInTimeZone`, health data = special category).
Requirements covered: client FR-NUT-101/102/104/105, FR-PROG-101…105; coach FR-NUT-001/003/005, FR-PROG-001…003, FR-CLIENTS-001 (statuses), FR-CLIENTS-003 (queue, reduced scope).
Not in this stage: automatic calorie calculation (Mifflin–St Jeor; founder decision: removed from MVP), food database, barcodes, food diary (FR-NUT-106/004), photos, charts (FR-PROG-103 "Later"), personal records, chat, payments, pause/reschedule requests, push, client "Today" screen (see open question 6).

## Decisions
- **Nutrition target is the coach's, by hand.** One target per CoachClient link: kcal, protein, fat, carbs, free text. Immutable versions with `baseVersion` and whole-document replace, exactly like plan versions (stage 2): 409 `VERSION_CONFLICT` on a stale base. No per-day periods in MVP: one target applies to every day until replaced (open question 1).
- **Low-calorie warning is off until a specialist approves the threshold** (BR-NUT-001, BR-SAFETY-003). The threshold is an optional env setting `NUTRITION_MIN_KCAL`; absent → no warning anywhere. Present → the API returns it as `minKcalWarning` with the target and the client's nutrition day, and both coach and client screens ask for explicit confirmation below it (BR-NUT-002). The server never blocks a save over it. No value in code.
- **Macro consistency is a hint, not a calculation of the target.** The coach screen shows `4·P + 4·C + 9·F` next to the entered kcal and a neutral hint when they differ by more than `MACRO_TOLERANCE_PCT` (10 %) (FR-NUT-003). Pure domain function, no server rule (open question 2).
- **Client-owned records, not link-owned.** Nutrition days and body entries belong to the client (`clientId`), so the client can keep them with or without a coach (FR-NUT-105, FR-PROG-101) and keeps them after a link ends (BR-LINK-010).
- **One record per client per date**, upserted by date: `NutritionDay` (kcal, protein, fat, carbs) and `BodyEntry` (weight and the four MVP measurements, each optional, at least one present). PUT by date is naturally idempotent; DELETE removes the record (FR-NUT-104, FR-PROG-105: no edit history, no trash). Dates are the client's local dates; a future date → 400 `VALIDATION_FAILED`; past dates are allowed (back-filling a forgotten day). Replacing an existing record is confirmed on the client (FR-PROG-101); the server simply replaces.
- **Coach access** goes through `AccessPolicy.assertClientAccess(actor, clientId, 'health')` (open link, `coach_access` + `health_data`; otherwise 404, same rule as stage 3a closed question 3). Minimization (152-FZ): the coach sees only records dated on or after the start of the current link (link `createdAt` as a date in the client's TZ). History from before the link or from a previous coach is never shown (open question 3). The coach can never write client records: coach routes are read-only, and there are no coach write routes to call (FR-PROG-003).
- **Client status** (coach list and queue) is computed on the server by a pure domain function, in priority order:
  1. `paused` — link paused.
  2. `missed` — the most recent finished day that had an assigned workout has day status `missed` (stage 3a). It clears as soon as a later assigned day is `done`/`partial`, so an old miss does not stick forever.
  3. `waiting_plan` — no calendar entry today or later.
  4. `active` — otherwise.
  The FR's separate "inactive N days" status is folded out (open question 4).
- **"Today — who needs a reaction"** is the list of the coach's visible clients with status `missed` or `waiting_plan`, missed first, then by client name; each row carries the reason. Empty list = "Всё под контролем". It is computed live on every request; nothing is stored, so no stale counter (FR-CLIENTS-003 negative case). Completed-workout reports are not a queue reason in this stage (open question 5).
- **Statuses are neutral** (BR-NUT-003, BR-SAFETY-002): no streaks, counters of misses, colours that shame, or comparisons between clients.
- **Data protection.** Nutrition and body data are health data: never in logs, events, error messages. Client account deletion deletes nutrition days, body entries and nutrition target versions in the same transaction; export includes them (BR-DATA-007). Coach deletion leaves the client's records untouched.

## Contracts (`packages/contracts/src/nutrition.ts`, `progress.ts`, additions to `coaching.ts`; export from index)
```
NUTRITION_LIMITS { kcalMin 0, kcalMax 10000, targetMacroMaxG 500, dayMacroMaxG 1000, macroStepG 0.1, textMax 2000,
                   macroTolerancePct 10 }
NutritionTargetContentSchema { kcal: int 0..10000, proteinG, fatG, carbsG: number 0..500 multipleOf 0.1, text: str trimmed ..2000 | null }
NutritionTargetSchema { linkId, clientId, version: int >= 0, content: NutritionTargetContent | null,  // version 0 = none set
                        updatedAt: iso | null, minKcalWarning: int | null }
PutNutritionTargetRequestSchema { baseVersion: int >= 0, content: NutritionTargetContent }
NutritionDayValuesSchema { kcal: int 0..10000, proteinG, fatG, carbsG: number 0..1000 multipleOf 0.1 }
NutritionDaySchema { date: LocalDate, ...NutritionDayValues, updatedAt: iso }
NutritionDaysQuerySchema = CalendarRangeQuerySchema (from/to, ≤ 62 days)
ClientNutritionResponseSchema { targets: NutritionTarget[] (own open links), days: NutritionDay[], minKcalWarning: int | null }
CoachNutritionResponseSchema { target: NutritionTarget, days: NutritionDay[] }   // days filtered to the link window

BODY_LIMITS { weightKgMin 20, weightKgMax 400, weightStep 0.1, cmMin 10, cmMax 250, cmStep 0.1 }
BodyEntryValuesSchema { weightKg, waistCm, chestCm, hipsCm, bicepsCm: number | null (ranges above) }  // refine: at least one non-null
BodyEntrySchema { date: LocalDate, ...BodyEntryValues, updatedAt: iso }
BodyEntriesPageSchema = cursorPage(BodyEntrySchema)   // date desc, default 20, max 100
ClientProgressResponseSchema { coachSeesHealthData: boolean }   // FR-PROG-104, from server state, not guessed

CLIENT_STATUSES ['active', 'missed', 'waiting_plan', 'paused']; ClientStatusSchema = tolerantEnum
CoachClientSummarySchema += { clientStatus: ClientStatus | null }   // additive (§6); `status` already is the link status;
                                                                     // null while the client withholds health_data
TodayQueueItemSchema { clientId, displayName, clientStatus, since: LocalDate | null }  // since = missed date
TodayQueueResponseSchema { items: TodayQueueItem[] }
```
- `AccountExportSchema` += `nutritionTargets: NutritionTarget[]`, `nutritionDays: NutritionDay[]`, `bodyEntries: BodyEntry[]` (additive).
- No new error codes: `VALIDATION_FAILED`, `VERSION_CONFLICT`, `NOT_FOUND` cover everything.

## Domain (`packages/domain/src/nutrition.ts`, `progress.ts`, `client-status.ts`; pure, no IO)
- `macroKcal({ proteinG, fatG, carbsG })`, `macroMismatchPct(kcal, macros)`, `isBelowMinKcal(kcal, threshold | null)` (null → false).
- `bodyDeltas(entries desc)`: change of each field to the previous entry that has that field.
- `clientStatus({ linkStatus, today, lastFinishedAssigned: DayStatus | null, hasEntryFromToday: boolean }): ClientStatus`.
- `linkWindowStart(linkCreatedAt, tz): LocalDate`.
- Tests: every status branch and priority, a miss cleared by a later done day, macro rounding, threshold null, deltas skipping missing fields, link start across a TZ day boundary.

## API
New modules `nutrition` and `progress` (`controller, service, repository, mapper, module` each). Coach list status and the queue live in `coaching` and read activity through a new port `CLIENT_ACTIVITY_READER` implemented by `plans` (bound globally like `LINK_LIFECYCLE_HOOK`): for a batch of links it returns `{ hasEntryFromToday, lastFinishedAssigned }` in two grouped queries (entries + `ENTRY_LOG_READER`), no N+1.

Prisma (migrations 9 and 10; 10 adds `NutritionTargetVersion.clientId` so client deletion cascades without a hook):
```
model NutritionTargetVersion { id uuid, linkId uuid FK CoachClient onDelete Cascade, clientId uuid FK User onDelete Cascade,
                               version Int, content Json,
                               createdById uuid? FK User SetNull, createdAt; @@unique([linkId, version]) }
model NutritionDay { clientId uuid FK User onDelete Cascade, date @db.Date, kcal Int, proteinG Decimal(5,1),
                     fatG Decimal(5,1), carbsG Decimal(5,1), updatedAt; @@id([clientId, date]) }
model BodyEntry    { clientId uuid FK User onDelete Cascade, date @db.Date, weightKg Decimal(4,1)?, waistCm Decimal(4,1)?,
                     chestCm Decimal(4,1)?, hipsCm Decimal(4,1)?, bicepsCm Decimal(4,1)?, updatedAt;
                     @@id([clientId, date]); CHECK at least one measurement not null, ranges as in contracts }
```

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/v1/coach/clients/:clientId/nutrition?from&to` | coach | target + client days in range ∩ link window |
| PUT | `/v1/coach/clients/:clientId/nutrition/target` | coach | Idempotency-Key; PutNutritionTargetRequest → NutritionTarget; 409 VERSION_CONFLICT |
| GET | `/v1/coach/clients/:clientId/body?limit&cursor` | coach | BodyEntriesPage within link window |
| GET | `/v1/coach/clients` | coach | unchanged route; items gain `clientStatus` (null without health consent) |
| GET | `/v1/coach/today` | coach | TodayQueueResponse over all visible open links |
| GET | `/v1/client/nutrition?from&to` | client | ClientNutritionResponse |
| PUT | `/v1/client/nutrition/days/:date` | client | NutritionDayValues → 200 NutritionDay; future date → 400 |
| DELETE | `/v1/client/nutrition/days/:date` | client | 204; none → 404 |
| GET | `/v1/client/body?limit&cursor` | client | BodyEntriesPage, all own entries |
| PUT | `/v1/client/body/:date` | client | BodyEntryValues → 200 BodyEntry; future date → 400 |
| DELETE | `/v1/client/body/:date` | client | 204; none → 404 |
| GET | `/v1/client/progress` | client | ClientProgressResponse |

- Client writes need no link (FR-NUT-105, FR-PROG-101) but do need the client's own valid `health_data` consent (granted on redeem or via `POST /v1/me/consents`; missing or withdrawn → 404, same as stage 3a writes). Pause does not block (FR-LINK-117). A client without a coach therefore grants `health_data` before the first record; the mobile consent flow for that case is a follow-up.
- Queue size: computed over all open links of the coach in one pass (two batched queries per 100 links). MVP assumption ≤ a few hundred clients per coach; paginate when metrics say so.

## api-client
Typed methods for every route above, parsed with the contract schemas; unknown enums → `unknown`.

## Mobile
Screens follow `docs/design/gymbro-prototypes/` (c-food, c-progress, t-today, t-client); strings in `en.ts`/`ru.ts`; tokens from `@noexcuse/ui`; RHF + contract schemas; «Сохранено» only after the server answer; offline → explicit error.
- Client tab «Питание»: today's target with version (or «План питания не назначен» / «Тренера нет, данные видны только вам»), day form (kcal, P, F, C) with the low-kcal confirmation when `minKcalWarning` is set, edit and delete, last 7 days list.
- Client tab «Прогресс»: «Тренер видит вес и замеры» / «Тренер не видит ваши данные о здоровье» from `/client/progress`; add entry for a date (default today), replace confirmation, history with infinite scroll, edit/delete with confirmation.
- Coach client detail: blocks «Питание» (target editor with disclaimer FR-NUT-005, macro hint, low-kcal confirmation; last 14 days intake vs target) and «Замеры» (last entries with change to the previous).
- Coach clients list: neutral status label per client.
- Coach tab «Сегодня»: the queue with reason and a button to open the client; pull to refresh, refetch on focus; empty state «Всё под контролем»; tab badge = item count of the last successful load (never shown while the load failed).

## Tests
- Domain and contract unit tests; service unit tests with an injected clock.
- E2E (real Postgres): extend `idor.e2e-spec.ts` with every new route × callers × link states × consent revoked; link window (records before link start invisible to the coach; a second coach sees nothing of the first link's period); client writes without a link; future date refused; replace-by-date and delete; target VERSION_CONFLICT under concurrent PUTs; account deletion removes all three tables; export contains them; `minKcalWarning` null without config and set with it; status and queue: paused, missed cleared by a later done day, waiting_plan, active, a client who withdrew `coach_access` absent from the queue.
- Mobile RNTL: day form validation and low-kcal confirmation; body entry replace confirmation and delete; coach queue empty/with items and failed-load badge.

## Closed questions (founder accepted the defaults, 2026-11-30)
1. Nutrition target periods: one target for every day until replaced (default), or date ranges per FR-NUT-001 "период действия"?
2. Macro hint (`4P + 4C + 9F` vs entered kcal, 10 % tolerance): keep it as a neutral hint on the coach screen (default), or drop it as "auto-calculation"?
3. Coach window: the coach sees client records only from the start of the current link (default, data minimization), or the client's whole history?
4. "Inactive N days" (no fact for 7 days, FR §0.3): leave out of MVP statuses (default, founder listed four statuses), or add as a fifth status?
5. Should a completed workout report with wellbeing «Плохо» put the client into the queue (prototype "flag")? Default: no in 3b — the coach sees the report in the fact screen.
6. Client «Сегодня» screen (workout of the day + target, FR-CAL-101): not in 3b (default; calendar and «Питание» cover it), or add it now?
7. `NUTRITION_MIN_KCAL`: stays unset (warning off) until a specialist approves a value (default, BR-NUT-001). Is there already an approved value to record?
