# Stage 4 spec — the app to the GymBro mockups (binding for all agents)

Status: approved by the founder on 2026-12-01. Source of truth for every screen: `prototype/gymbro-client.html` and
`prototype/gymbro-trainer.html` (outside the repo; the copies in `docs/design/gymbro-prototypes/` are identical). The
built HTML wins over `prototype/src/*`; later definitions in the built file win over earlier ones. Mockup demo-only
content (demo buttons, fixed "today" 2026-11-24, demo codes, seed data, toasts that fake success) is never ported.
`CLAUDE.md` rules still apply: contract-first, no fake data, no dead buttons, shared components in `packages/ui`.

## Decisions (2026-12-01)
- **Client solo mode** as in the mockup: onboarding survey, templates, client-owned workouts by day, automatic kcal
  norm (Mifflin–St Jeor × activity × goal; shown with a not-medical-advice note). A coach link stays optional: code in
  the client profile; a coach's target overrides the automatic norm while linked.
- **Plan data model unchanged** (block → workout → exercise + calendar). UI follows the mockup: a workout reads as a
  day, exercises edited with steppers, copy day. Templates are a separate slice.
- **In scope:** meals on food entries; personal records + workout history (Epley 1RM for 1–10 reps, strength chart);
  workout streak with an off switch; coach profile (specialisation ≤3, experience 0–40), injury flag, client search and
  status filters on the server.
- **Login:** Apple + Google + email, as in the mockup. Google keeps personal data outside Russia: a 152-FZ risk the
  founder accepted; the auth ADR records it. Until providers are wired, the sign-in screen follows the mockup and only
  the dev login works, in development builds only.
- **Product rules kept from the app** where the mockup is a demo: 8-character invite codes (ADR 0009), consents at
  code redemption, real dates, server-side sign-out and account deletion.

## Open product decisions (ask before building the slice)
- Wellbeing vocabulary: mockup «Отлично / Нормально / Тяжело / Что-то болит» vs API great/good/ok/tired/unwell.
- Workout report order: mockup asks RPE/feel after finishing; the API takes the report only at completion.
- "Eaten" source: food entries vs manual day totals (stage 3b day form).

## Slices
### 4a — UI parity on existing data (no contract change)
Shared `packages/ui` first: `Sheet` (bottom sheet), `Toggle`, `CheckButton` (44 px round, one-way), `Chip`, `ProgBar`
(onboarding steps), `LineChart` (two panels, shared date axis, scrub), mascot illustration, `Stepper` with unit.
Then screens:
- Client Today: week strip states (done / planned / missed), workout card with first three exercises and «+ ещё N»,
  weight sheet (stepper ±0.1 kg), comma decimals via one shared formatter.
- Workout: «N из M подходов» + meter, rest block on top (−15 / +15 / Пропустить, m:ss, starts only when the exercise
  has sets left, uses the exercise rest), set rows with mini steppers (weight ±2.5 shown, contract step 0.25 validated,
  reps ±1) and a one-way round check, finish «Завершить тренировку · N/M», summary screen with KPIs (sets, volume,
  minutes from startedAt → completedAt).
- Program tab: «Моя неделя» list.
- Food: remaining / over target and protein meter against the coach target, cross-icon delete; add food with a grams
  sheet (stepper, live macros).
- Progress: body-weight panel with 7-day trend, period control, scrub.
- Profile (client and coach): profile card with name edit sheet (PATCH /me), coach link row with unlink sheet, delete
  sheet; coach code card with share.
- Coach: client card header with latest weight, nutrition meters, weight chart, pause / resume / end from a manage
  sheet, exercise steppers in the plan editor.
- Sign-in, consent, name screens laid out as in the mockup (dev login hidden behind development builds).
### 4b — backend slices (contract → API → mobile in one change each)
1. Profile fields + onboarding survey (DOB with 18+ gate, sex, height, goal, level, training days and time), 18+ and
   privacy consent types; domain kcal norm.
2. Client-owned calendar and workouts (solo), templates catalogue and apply (±5% weights), Today hint «Неделя пустая».
3. Meals on food entries (breakfast / lunch / snack / dinner).
4. Workout history list, personal records, strength series, milestones.
5. Streak + preference (show / hide).
6. Coach profile (specialisation, experience), injury flag, client search and status filters.
### 4c — auth providers (ADR first)
Apple, Google, email code behind `AuthProvider`; account linking; Sign in with Apple mandatory on iOS.

## Out of scope
Push notifications and reminders (no push infra), photo upload (no S3), payments.
