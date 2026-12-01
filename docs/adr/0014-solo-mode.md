# 0014 Solo mode: client-owned plans, survey, automatic norm, adult confirmation

Status: accepted (founder decisions of 2026-12-01, `docs/stage4-spec.md`). Reverses "automatic kcal calculation
removed from MVP" (CLAUDE.md §15).

## Context
The mockups start every client without a coach: a survey, program templates, workouts by day and an automatic kcal
norm; a coach is optional (code in the profile). Today plans, calendar entries and workout logs belong to a
coach–client link (`linkId` NOT NULL), so a client without a coach cannot own any of them, and the user has no
survey fields.

## Decision
- **Plan owner is a link or the client.** `PlanVersion`, `CalendarEntry` and `WorkoutLog` get a nullable `linkId` and
  an owner rule: exactly one of `linkId` (coach plan) or self-ownership by `clientId` (solo plan). A DB check enforces
  it. `PlanVersion` gains `clientId` (self plans only) with a unique `(clientId, version)` where `linkId IS NULL`.
  A client may have a self plan at any time; it is the client's private health data. A coach never sees self-owned
  plans, entries or logs: `AccessPolicy` keeps granting coach reads only for rows of their link inside the link window.
  Client writes to self-owned rows need the client's own valid `health_data` consent (as food and body entries).
- **Survey on the user.** Nullable columns `birthDate`, `sex` (female | male), `heightCm`, `goal` (cut | bulk |
  strength | keep), `level` (new | mid | pro), `trainingDays` (ISO weekdays 1–7, 2–7 of them), `trainingTime` (HH:MM).
  They are health data: written only with `health_data` consent, included in export, removed with the account.
- **Adults only.** New consent type `adult` («Мне есть 18 лет»), required for every role. The server also refuses a
  `birthDate` that makes the user younger than 18 or older than 95 (`AGE_OUT_OF_RANGE`). The «Условия и политика
  конфиденциальности» item stays the `tos` consent.
- **Automatic norm.** A pure domain function computes kcal and macros (Mifflin–St Jeor × activity by training days ×
  goal factor, macros from weight) from the survey and the latest body weight. The server returns it as `autoTarget`
  in the client nutrition response. While a coach target exists it wins; the app labels the automatic norm as
  reference, not medical advice. Values are rounded and never below the configured low-kcal threshold rule.
- **Templates are versioned reference data in the repo** (a catalogue in `packages/domain`), not user data. Applying
  one writes a self plan version and calendar entries for the chosen weekdays.

## Consequences
- Every query that joins through `link` must handle self-owned rows; coach endpoints keep filtering by link.
- Existing users are asked for the `adult` consent once (versioned consent flow already does this).
- IDOR tests cover self-owned rows: no other client and no coach can read or write them.
