# Stage 4b, wave 2: own plans, templates, builder, streak

Binding with ADR 0014 and `CLAUDE.md`. Mockup: `../prototype/gymbro-client.html` lines 1547–1672 (texts and layout).
Contracts, domain rules, Prisma schema, migration, api-client and mobile data hooks for this wave already exist.

## Rules
- Owner of a plan, entry, log: a link, or the client (`linkId` null). Coach routes never return or accept own rows.
- Own writes: role client, valid `health_data` consent (else 404, like other client-owned health data), serialized by
  an advisory lock on the client id.
- `POST /v1/client/calendar/schedule` (`ScheduleWorkoutsRequest` → `CalendarEntriesResponse` with the new entries, 201):
  - every date inside `selfScheduleWindow(today)` of the client's zone, else 400 `VALIDATION_FAILED` (path `days`);
  - a target date that already has an own entry with a workout log → 409 `ENTRY_LOGGED`, nothing is changed;
  - own entries without a log on the target dates are replaced; coach entries on those dates are untouched;
  - the plan gets version + 1 built by `mergeSelfPlan`; `keptKeys` = workout keys of the client's own entries dated from
    the Monday of the current week (after the replacement). The result must satisfy `PlanContentSchema`, else 422
    `VALIDATION_FAILED`;
  - all in one transaction. A repeated request whose entries all exist already in the same slots returns them
    (no new version); an entry id used by any other row → 409 `ENTRY_ID_CONFLICT`.
- `PATCH /v1/client/calendar/:entryId` `{date}`: own entry of the caller (else 404), not logged (409 `ENTRY_LOGGED`), not
  dated before the Monday of the current week (409 `ENTRY_IN_PAST`); the new date is inside the window (400); a day that
  has another own entry → 409 `DAY_OCCUPIED`. A missed day of this week may be moved to today.
- `DELETE /v1/client/calendar/:entryId` → 204: own, not logged (409), dated today or later (409 `ENTRY_IN_PAST`:
  a missed day stays missed).
- `GET /v1/client/plans` also returns the own plan (`linkId` null) when it has a version; export too. `GET
  /v1/client/calendar` returns own entries with `coachId` null; day status of own entries: never paused.
- A past entry whose workout left the plan shows the workout of its log snapshot when there is a log.
- Workout logs start, sets, completion, reading, history, strength, records work for own entries exactly as for link
  entries. Activation events (ADR 0010) describe the coach funnel: own workouts record none.
- `GET /v1/client/progress/streak` → `{streak}`: `streakOf` over the last `HISTORY_MAX_RANGE_DAYS` days: completed logs
  and entries with day status `missed` (own and link entries).
- `PATCH /v1/me/preferences` `{showStreak}` → `User`; clients only (403 `FORBIDDEN_ROLE` for a coach). `User.showStreak`
  is present for clients, absent for coaches.

## Domain catalogue (`packages/domain/src/programs.ts`, `exercise-library.ts`)
```ts
export type ProgramKind = 'full' | 'split' | 'home';
export type ProgramTemplate = {
  id: string; name: string; kind: ProgramKind; level: Level /* contracts survey */; daysPerWeek: number;
  source: string; summary: string; workouts: readonly Workout[];
};
export const PROGRAM_TEMPLATES: readonly ProgramTemplate[];
export function suggestTemplate(trainingDayCount: number): ProgramTemplate; // ≥6 ppl, ≥4 ul4, else sl5
export function isTimedExercise(name: string): boolean;                     // reps are seconds («…, сек»)
export function workoutMinutes(workout: Pick<Workout, 'exercises'>): number; // mockup `mins`
export function templateMinutes(template: ProgramTemplate): number;          // mockup `tplMins`
// The week to fill: the current one while it still has a training day from today on, otherwise the next one.
export function fillableWeekStart(trainingDays: readonly number[], today: LocalDate): LocalDate;
// Training day i of the week gets workout i % n (past days keep their turn); past and locked dates are left out.
export function layOutTemplate(input: { template: ProgramTemplate; trainingDays: readonly number[]; weekStart: LocalDate;
  today: LocalDate; lockedDates: ReadonlySet<LocalDate> }): { date: LocalDate; workoutKey: string }[];
export const EXERCISE_GROUPS: readonly string[]; export const EXERCISE_LIBRARY: readonly { name: string; group: string }[];
```
Workout and exercise keys are fixed UUIDs in the source: applying a template again reuses them. Starting weights are
null (the app does not invent loads); `repsMin = repsMax = reps`; `note` null.

## Mobile
- With an open coach link the coach leads the plan: no templates, no builder, no own-day actions (mockup `isCoach()`).
- Data hooks: `features/client/hooks/useOwnSchedule.ts`. Builder route: `/workout-builder?date=YYYY-MM-DD`.
- Own workout titles and template texts come from data; every other text through i18n (`en.ts` first, then `ru.ts`).
