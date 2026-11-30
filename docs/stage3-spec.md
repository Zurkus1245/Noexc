# Stage 3 spec — Workout log (binding for all agents once approved)

Status: approved by the founder on 2026-11-30. All open questions closed with the defaults (see the end).

Exit criterion: the client starts today's workout, marks sets (reps, weight), finishes with a report (RPE, wellbeing, comment to the coach); the coach sees plan vs fact for that day; a later plan edit does not change what either of them sees for that day.
Stage 1–2 rules, `CLAUDE.md`, `docs/stage1-spec.md`, `docs/stage2-spec.md` still apply (problem+json, 404 for foreign resources, Idempotency-Key, client-generated UUIDs, `todayInTimeZone`).
Requirements covered: client FR-WORK-101…106, 110, FR-CAL-106, FR-CAL-108; coach FR-WORK-001…004, 006; BR-DATA-001/002/004, BR-SYNC-002…004, BR-LINK-010.
Not in this stage: rest timer persistence (FR-WORK-103 is local only), exercise video, coach comment on a workout (FR-WORK-005, EPIC-6), personal records, offline outbox (ADR 0006 T2), push.

## Decisions
- **Snapshot, not reference.** Starting a workout creates a `WorkoutLog` that copies the resolved `Workout` (and `blockTitle`) from the link's **current** plan version, plus that version number. Every later read of the log uses only the snapshot. Plan edits never touch a log (CLAUDE.md §5, BR-DATA-001/002). Logging against an older version is not a conflict (coach FR-WORK-002).
- **One log per calendar entry.** A log is created only for an entry dated on the client's local today (FR-WORK-101; FR-CAL-108: past days are read-only). Second start for the same entry → 409 `WORKOUT_ALREADY_LOGGED` carrying the existing `logId` in `errors[]` (never in `detail`) so the second device can open it.
- **The log owns its date.** The log stores `date` and `workoutKey` itself; `calendarEntryId` is a nullable reference (`SET NULL`). Moving or deleting an entry never changes or deletes a log (BR-DATA-004). An entry that has a log can no longer be moved or deleted: 409 `ENTRY_LOGGED`.
- **Link end keeps today's history.** `PlansService.onLinksClosed` skips entries that have a log (today's entry, already started). Logs are never deleted by link end; the client keeps them, the coach loses access (BR-LINK-010).
- **Set-by-set writes, server is truth.** Each set is written on "Подход выполнен" (FR-WORK-102). A set is upserted by its client-generated id (`PUT`, naturally idempotent). Nothing is stored locally as saved (BR-SYNC-002/004).
- **Lifecycle:** `in_progress` → `completed`. Completion carries the post-workout report and is irreversible. Any set write or second report after completion → 409 `INVALID_TRANSITION`. A completion with zero sets → 422 `LOG_EMPTY`. Writes are accepted only on the log's own date in the client's TZ; afterwards → 409 `INVALID_TRANSITION` (a past day is read-only, FR-CAL-108). An unfinished log stays `in_progress` and shows as partial; there is no auto-completion in this stage (closed question 4).
- **Report = the channel to the coach** (there is no chat): `rpe` int 1..10, `wellbeing` enum, `comment` ≤ 500 chars, all optional, sent once with completion.
- **Day status is computed on the server** by a domain function from (entry, log, link pause state, client today): `done` (completed, every planned set logged), `partial` (any set logged but not `done`, including an in-progress log after the day ended), `missed` (day ended in client TZ, no log, not paused), `paused`, `not_marked` (day not over, no log). Moved entries simply sit on their new date (stage 2 has no "moved" history; FR-WORK-003 "перенесено" is deferred).
- **Weekly adherence** (coach FR-WORK-004) is a pure domain function over day statuses: `done` days ÷ past assigned days (excluding `paused`, `not_marked`), rounded; no past days → `null` ("нет данных"), never 0 % or 100 %. Mobile calls it on the server-computed statuses; no new endpoint.
- **Access.** Client routes: own logs only; a log of another user → 404. Writes need the link to be open (active or paused, same as stage 2) and the client's `health_data` consent valid; an ended link or a missing consent → 404 (FR-WORK-110). Coach routes: `AccessPolicy.assertClientAccess(actor, clientId, 'health')`, and the log's `linkId` must be that open link — logs of a previous link with the same client are not visible. Writers lock via `assertClientAccessLocked`.
- **Data protection.** Logs are health data (152-FZ art. 10): never in logs, events, error messages or push text. Client account deletion deletes the client's logs in the same transaction; export includes them (BR-DATA-007). Coach deletion leaves logs with the client.

## Contracts (`packages/contracts/src/workout-log.ts`; export from index)
```
WellbeingSchema       tolerantEnum ['great', 'good', 'ok', 'tired', 'unwell']   // unknown → 'unknown' on the client
WorkoutLogStatusSchema tolerantEnum ['in_progress', 'completed']
DayStatusSchema       tolerantEnum ['done', 'partial', 'missed', 'paused', 'not_marked']
SetLogSchema          { id: uuid, exerciseKey: uuid, setIndex: int 1..20, reps: int 0..999,
                        weightKg: number 0..LOG_MAX_WEIGHT_KG multipleOf LOG_WEIGHT_STEP_KG | null, loggedAt: iso }
PutSetLogRequestSchema { exerciseKey, setIndex, reps, weightKg }             // id comes from the path
WorkoutReportSchema   { rpe: int 1..10 | null, wellbeing: Wellbeing | null, comment: str trimmed ..500 | null }  // response: tolerant wellbeing
StartWorkoutLogRequestSchema { id: uuid (client-generated), calendarEntryId: uuid }
CompleteWorkoutLogRequestSchema = same fields, wellbeing is a strict enum on input
WorkoutLogSummarySchema { totalSets: int, plannedSets: int, volumeKg: number }  // server-computed
WorkoutLogSchema      { id, linkId, clientId, calendarEntryId: uuid | null, date: LocalDate, workoutKey: uuid,
                        planVersion: int >= 1, blockTitle: str | null, workout: Workout (snapshot),
                        status, sets: SetLog[], report: WorkoutReport | null,
                        summary: WorkoutLogSummary, startedAt: iso, completedAt: iso | null,
                        planChangedSince: boolean }   // true when the link's current version > planVersion (coach FR-WORK-002 label)
WorkoutLogRefSchema   { id: uuid, status }
CalendarEntrySchema   += { dayStatus: DayStatus, log: WorkoutLogRef | null }   // additive (§6)
```
- `SetLog.exerciseKey` must exist in the snapshot (refine at service level → 422 `VALIDATION_FAILED` with the field path). `(exerciseKey, setIndex)` is unique per log; reusing a pair under a different set id → 409 `VERSION_CONFLICT`.
- New error codes: `WORKOUT_ALREADY_LOGGED`, `ENTRY_LOGGED`, `LOG_EMPTY`, `ENTRY_NOT_TODAY`. Reuse `INVALID_TRANSITION`, `NOT_FOUND`, `VALIDATION_FAILED`.
- Constants (`LOG_LIMITS`): set index 1..20, reps 0..999, weight = the plan rule (0..500 kg, step 0.25; closed question 1), RPE 1..10, comment ≤ 500.
- `AccountExportSchema` += `workoutLogs: WorkoutLog[]` (additive).

## Domain (`packages/domain/src/workout-log.ts`; pure, no IO)
- `plannedSetCount(workout)`, `summarizeLog(workout, sets): WorkoutLogSummary` (volume = Σ reps × weightKg, null weight = 0).
- `isLogDone(workout, sets)`: every `(exercise.key, 1..exercise.sets)` present.
- `dayStatus({ date, today, paused, log }): DayStatus` — `paused` uses the link pause state at read time (stage 2 stores no pause history; see open question 5).
- `weeklyAdherence(statuses[]): number | null`.
- Tests: every status branch, day boundary in Europe/Moscow and UTC+14, extra sets beyond plan, null weights, empty week → null.

## API module `apps/api/src/modules/workout-logs/{client-logs.controller,coach-logs.controller,workout-logs.service,workout-logs.repository,workout-logs.mapper,workout-logs.module}.ts`
Prisma (migration 8):
```
enum WorkoutLogStatus { in_progress completed }
model WorkoutLog { id uuid (client-supplied), linkId uuid FK CoachClient onDelete Cascade,
                   clientId uuid FK User onDelete Cascade, calendarEntryId uuid? @unique FK CalendarEntry onDelete SetNull,
                   date @db.Date, workoutKey uuid, planVersion Int, blockTitle varchar(80)?, workout Json,
                   status WorkoutLogStatus, rpe SmallInt?, wellbeing varchar(16)?, comment varchar(500)?,
                   startedAt, completedAt?, updatedAt;
                   @@index([clientId, date]) @@index([linkId, date]) }
model SetLog { id uuid (client-supplied), logId uuid FK WorkoutLog onDelete Cascade, exerciseKey uuid, setIndex SmallInt,
               reps SmallInt, weightKg Decimal(6,2)?, loggedAt; @@unique([logId, exerciseKey, setIndex]) }
model ProductEvent — see ADR 0010
```
- `WorkoutLog.clientId` is NOT NULL: client deletion cascades (health data). The link FK cascades only on hard link deletion, which never happens in normal flow.
- Module boundaries: `workout-logs` reads the snapshot source through `PlansService.findLogSource(tx, entryId)` (entry + current version + resolved workout) and access through `AccessPolicy` (`assertOwnLinkWritableLocked` for client writes, domain rule `decideClientOwnWrite`). `plans` reads log state through the `ENTRY_LOG_READER` port (implemented by `EntryLogs` in workout-logs, bound globally like `LINK_LIFECYCLE_HOOK`) to skip logged entries on link end, refuse move/delete, and attach `dayStatus`/`log` to calendar reads in one batched query (no N+1). No cross-module table access.
- Start runs in one transaction: lock the link, re-check consent, check entry date == client today (`ENTRY_NOT_TODAY` 422), insert log; the unique on `calendarEntryId` maps to 409 `WORKOUT_ALREADY_LOGGED`.
- Completion: `UPDATE … WHERE status = 'in_progress'`; 0 rows → re-read → 409 `INVALID_TRANSITION` (unless the idempotency record replays the original 200).
- Idempotency records of client log routes carry the client as data subject, so account deletion removes them.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/v1/client/workout-logs` | client | Idempotency-Key; StartWorkoutLogRequest → 201 WorkoutLog; 404 / 409 WORKOUT_ALREADY_LOGGED / 422 ENTRY_NOT_TODAY |
| GET | `/v1/client/workout-logs/:logId` | client | → WorkoutLog (own only, also of ended links) |
| PUT | `/v1/client/workout-logs/:logId/sets/:setId` | client | PutSetLogRequest → 200 SetLog (create or replace); 409 INVALID_TRANSITION after completion |
| DELETE | `/v1/client/workout-logs/:logId/sets/:setId` | client | 204; only while in_progress |
| POST | `/v1/client/workout-logs/:logId/complete` | client | Idempotency-Key; CompleteWorkoutLogRequest → 200 WorkoutLog; 422 LOG_EMPTY; 409 INVALID_TRANSITION |
| GET | `/v1/client/calendar?from&to` | client | unchanged route; entries gain `dayStatus`, `log` |
| GET | `/v1/coach/clients/:clientId/workout-logs/:logId` | coach | `'health'` scope; log of the current open link only; else 404 |
| GET | `/v1/coach/clients/:clientId/calendar?from&to` | coach | unchanged route; entries gain `dayStatus`, `log` |

Rate limit: none in this stage. Stage 1–2 limit only invite creation, redemption and local token issue; set writes are authenticated, bounded per log (≤ 20 sets × 30 exercises), and idempotent by id. Add one if metrics show abuse.

## Activation events (ADR 0010)
Server-side, append-only `ProductEvent` rows written **in the same transaction** as the business fact, by the owning module through an injected `ProductEvents` port (`apps/api/src/infra/product-events`). Funnel:
`invite_created` (coach) → `invite_redeemed` (client; redemption already requires all mandatory consents, BR-CONSENT-005, so this is also "consent granted") → `first_set_logged` → `first_workout_completed`.
`first_*` are unique per link (DB unique on `(linkId, type)`, insert `ON CONFLICT DO NOTHING`). Rows hold only ids, type and time — no workout data. Read via a documented SQL query in `docs/metrics.md`; no endpoint, no third-party analytics SDK.

## api-client
Typed methods for the five client routes and the coach log route, parsed with the contract schemas. Unknown enum → `unknown`.

## Mobile
Screens follow prototypes `docs/design/gymbro-prototypes/` (c-workout, c-summary, t-client); strings in `en.ts`/`ru.ts`; tokens from `@noexcuse/ui`.
- Client «Сегодня»: today's entry with `dayStatus`; «Начать» → start (or open the existing log on `WORKOUT_ALREADY_LOGGED`).
- Client «Выполнение тренировки» (`features/client/workout`): exercises in plan order from the **snapshot**; per set RHF + `PutSetLogRequestSchema`, prefilled from the plan; states «Сохраняется» / «Сохранено» / «Не отправлено» + «Повторить» (same set id); local rest timer (`restSec`, default 90 s, survives backgrounding via timestamps); «Завершить» → report step.
- Client «Итог / отчёт тренеру»: RPE chips, wellbeing chips, comment; send → «Тренировка сохранена» only after 200; summary from the server.
- Client past day (FR-CAL-108): read-only log view with «версия N».
- Link closed mid-workout (404): «Связь с тренером недоступна», nothing shown as saved (FR-WORK-110).
- Coach calendar (client's week): `dayStatus` per entry and «N % за неделю» / «нет данных» for the shown week; a logged entry offers «Открыть факт» instead of move/remove → «Факт тренировки»: plan vs fact per set with deltas, RPE, wellbeing, comment, label «план изменён после выполнения» when `planChangedSince`.
- Offline: explicit «Нет соединения», no cached fact shown as current (stage 1 offline rules, ADR 0006 T1).

## Tests
- Domain and contract unit tests; service unit tests with injected clock.
- E2E (real Postgres): extend `idor.e2e-spec.ts` with every new route × (owner, other client, coach of link, other coach, coach of ended link) × link states × consent revoked. Snapshot: log at v3, coach saves v4 → log unchanged, `planChangedSince = true`. Idempotency: replayed start/complete → identical body, one row. Concurrency: two starts for one entry → one 201, one 409; complete vs set write race. Link end with a logged today entry → entry and log kept. Account deletion removes logs, sets, idempotency records; export contains logs. Events: one `first_set_logged` per link under concurrent set writes.
- Mobile RNTL: set save / «Не отправлено» / retry with same id; completion only after 200; coach plan-vs-fact rendering.

## Closed questions (founder accepted the defaults, 2026-11-30)
1. Weight limits: plan allows 0–500 kg step 0.25 (stage 2); client FR-WORK-102 says 0–1000 kg step 0.5. Default proposal: one rule for both — 0–500 kg, step 0.25.
2. RPE scale: prototype shows 6–10, spec proposes 1–10 (standard Borg CR-10). Wellbeing: 5 options above — confirm wording.
3. Consent-revoked response for the coach: FR-WORK-006 says 403 `CONSENT_REQUIRED`; stage 2 `AccessPolicy` answers 404 for any `'health'` deny. Default: keep 404 (one rule, no leak) and show the neutral text.
4. Unfinished workout: a log left `in_progress` stays `partial` forever, or auto-completes at the end of the client's day? Auto-completion needs `apps/worker` (not built). Default: no auto-completion in stage 3.
5. Pause history: `paused` day status uses the current link state, so a past day during a finished pause shows `missed`. Correct history needs a pause-period table — defer or include?
6. Paused link: allow logging (default, consistent with stage 2) or block as FR-WORK-101 "связь active" suggests?
7. Events on account deletion: delete the user's `ProductEvent` rows (default, simplest under 152-FZ) or keep them with `userId = NULL` for funnel totals?
