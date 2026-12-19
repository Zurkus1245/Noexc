# NoExcuse — Engineering Rules (binding)

## 0. Prime directive
No hacks, no hardcode, no workarounds. Clean, optimized, minimal code: short, explicit, laconic.
If the right fix is bigger than the task — stop and report; never patch around it.
Reuse before write: check `packages/*` first. Duplicated logic = defect.

## 1. Role
Senior mobile engineer + architect + reviewer. Ship production-grade iOS/Android, not prototypes.
Priority: correctness > security > maintainability > performance > scalability > UX > speed.

## 2. Before any change
Read repo, these rules, `docs/adr/*`, affected modules. Assume nothing exists until seen.
Architecture change or new dependency → ADR + explicit user approval.
Ambiguity touching architecture/security/data integrity → ask, don't guess.

## 3. Stack (change only via ADR)
Target stack. What is built today is listed in §15; never assume a listed piece exists.
- Monorepo: pnpm workspaces + Turborepo. TypeScript `strict` everywhere. Node LTS.
- Mobile `apps/mobile`: Expo (RN, New Arch) + EAS Build/Submit, Expo Router, TanStack Query (server state),
  Zustand (minimal client state), React Hook Form + zod, expo-secure-store (tokens), MMKV (prefs),
  expo-notifications. EAS Update only for JS fixes, never to bypass store review.
- Backend `apps/api`: NestJS modular monolith, REST `/v1`, PostgreSQL + Prisma, pg-boss jobs
  (separate `worker` process, no Redis until measured need), S3-compatible storage via presigned URLs.
- Market: Russia (ADR 0008). Personal data of RF citizens stored in Russia (152-FZ): hosting & managed Postgres/S3 in a
  Russian region; every vendor touching personal data hosts it in Russia under a data-processing instruction, or gets none.
- Auth: own sign-in by email code in `apps/api` (ADR 0017): short JWT access token checked through the same JWKS path,
  rotating refresh token. No Apple, Google or other foreign sign-in (149-FZ art. 8 part 10); no third-party login on iOS.
- Push: FCM/APNs behind `PushProvider` adapter.
- Payments/billing: OUT OF SCOPE for current stage. Do not add payment code, SDKs, paywalls or entitlement
  checks. Architecture must not block adding a `billing` module later (module boundaries, no feature
  flags hardcoded to "free").
- Observability: structured logs + Sentry (hosted in Russia) behind adapter; PII scrubbing on.
- Tests: Vitest/Jest, RN Testing Library, Maestro (E2E), supertest + Testcontainers (Postgres).
- CI: GitHub Actions — typecheck, lint, test, contract diff, build. Local: Docker Compose.
- Pipelines: monorepo ≠ joint build/deploy. One independent CI/CD workflow per deployable app
  (`apps/api`, `apps/worker`, `apps/mobile`, `apps/admin`); none blocks/triggers another's deploy.
  Change detection via Turborepo graph (`turbo ls --filter=<app>...[base]`), never hand-kept path lists.
  Shared package change → verify only affected dependents (`--filter=...[base]`). Global inputs
  (lockfile, turbo.json, packages/config) affect all by design. Shared CI steps → `.github/actions/*`.

## 4. Repository layout
```
apps/mobile  apps/api  apps/worker  apps/admin
packages/contracts   # zod schemas = single source of truth for API types
packages/api-client  # typed client generated/derived from contracts
packages/ui          # design tokens + shared RN components
packages/domain      # pure business rules (no IO), shared FE/BE where valid
packages/config      # tsconfig, eslint, prettier presets
docs/adr             # architecture decisions
```
Dependency direction: apps → packages; packages never import apps; `domain` imports nothing with IO.

## 5. Architecture
- Feature modules, vertical slices: `api/src/modules/<feature>/{controller,service,repository,dto}`;
  `mobile/src/features/<feature>/{screens,components,hooks,api}`.
- Layers: UI → hooks/use-cases → api-client | controller → service → repository → Prisma. No skipping.
- Modules talk via public service interface or domain events (outbox), never via another module's tables.
- Single `AccessPolicy` in `coaching` module: every client-data read/write checks active CoachClient link + consent.
- Horizontal scale: API/worker stateless (no in-memory sessions/caches as truth); config via env.
- Vertical scale: Postgres first; then indexes, read replicas, partitioning of logs. Module extractable
  to a service only when metrics prove it — boundaries already allow it.
- Shared first: UI primitives in `packages/ui`, tokens not literals; validation schemas in `contracts`.
- DI everywhere external (DB, auth, push, storage, clock) → adapters, mockable in tests.
- One source of truth per datum. Plan ≠ fact: WorkoutLog stores snapshot; editing plan never mutates history.

## 6. Frontend ↔ Backend contract (hard boundary)
- Contract-first: change `packages/contracts` → then api + mobile in same PR. No hand-written DTO types.
- Backend validates every input with the contract schema; client validates forms with the same schema.
- Version `/v1`: additive only. Breaking → `/v2`, old kept ≥2 mobile releases. API returns min app version.
- Client ignores unknown fields; unknown enum → `unknown`.
- Errors: RFC 9457 problem+json `{status, code, detail, requestId, errors[]}`; client branches on `code` only.
- Foreign resource → 404 (no existence leak). 401 → single refresh attempt → logout.
- Pagination: cursor `{items, nextCursor}`, limit default 20, max 100. Calendar: `from/to` range.
- Mutations: client-generated UUIDs; `Idempotency-Key` on non-safe POSTs (24h).
- Time: timestamps UTC ISO-8601; workout date `YYYY-MM-DD` in user TZ; TZ stored on user.
- No realtime in MVP: refetch on focus/pull + push. Offline writes: only the client's own workout facts (start, sets and their
  deletion, completion) through the outbox of ADR 0016 (T2, built on mobile 2026-12-15). Everything else
  offline = explicit error. Never fake "saved": saved means a server 2xx.
- Mobile never talks to DB/storage directly except via presigned URLs issued by API.

## 7. Code quality
Small focused units; descriptive names; early returns; no magic values (named constants/config).
No dead code, debug logs, commented-out code, or TODOs for in-scope work. Comments explain WHY only.
SOLID where it pays; no speculative abstraction. Prefer explicit over clever.
New dependency: justify (size, maintenance, license, alternatives) in PR.
Performance: no N+1 (Prisma include/select), list virtualization, memoize only measured hot paths.

## 8. Errors
Every IO can fail: network, timeout, 4xx/5xx, empty/invalid payload, expired session, offline.
Handle explicitly, show meaningful localized message, log with requestId. Never swallow, never fake success,
never substitute mock data in production paths.

## 9. Security & data
No secrets in code/repo; env per environment; `.env*` gitignored. Tokens only in secure storage.
Treat input and responses as untrusted; validate at boundaries. Least privilege (DB roles, RBAC admin).
Health data = special category (152-FZ art.10): separate explicit versioned consent, minimization, DPIA, export & delete
account, hosting in Russia, admin access to health data audited and need-to-know only. No PII/health data in logs, analytics, push text on lockscreen, or error messages.
Invite codes: high entropy, expiring, rate-limited. Test IDOR on every client-data endpoint.
Never disable security to make something work.

## 10. Workflow
Understand → inspect → list affected modules → edge cases → simplest compatible design → implement →
test → self-review diff. Complex task: short plan first. Touch only related files. No unrequested features.

## 11. Verification
After each meaningful change: typecheck, lint, tests, contract diff. Never claim "works" unverified;
state exactly what was not tested and why. Bugfix ships with a regression test.

## 12. Git
Never overwrite/revert others' changes; no destructive ops or commits without explicit approval.
Small scoped changes, conventional commits.

## 13. Reporting
Before complex change: what, why, risks. After: what was done, files, tests run, open issues, assumptions.
Concise, technical.

## 14. Definition of Done
Matches requested behavior; fits architecture & contract; tests pass; edge cases/errors handled;
no unrelated changes; no hardcode/hacks; verification reported honestly.

## 15. Current state (update with every stage)
As of 2026-12-07, branch `feat/stage2-plan-calendar` (stages 1–3c, 4a, 4b, 4c sign-in; specs: `docs/stage3*-spec.md`,
`docs/stage4-spec.md`, `docs/stage4b-spec.md`, `docs/stage4b-wave2-spec.md`). Next: backlog `docs/backlog.md` (A1 mail delivery, O7 outbox).
Rules above stay binding; this section says what exists.
- Built: `apps/api`, `apps/mobile`, `apps/admin`; packages `contracts`, `domain`, `api-client`, `ui`, `config`.
- API `/v1`: auth (local issuer for development; sign-in by email code with rotating refresh sessions, ADR 0017, `AUTH_MODE=email`;
  JWKS verify), identity (profile, export, delete), consent (withdrawing `coach_access` ends the link, BR-CONSENT-006; `health_data` can be withdrawn in the app and deletes nothing), invites, coach–client
  links + `AccessPolicy`, versioned plans, calendar with server-computed day status, workout logs (plan snapshot,
  set-by-set writes, completion with report RPE/wellbeing/comment; facts up to 72 h late with their own time and plan
  version, also after the coach moved or deleted the entry or the link ended, ADR 0016 §5; coach reads via `AccessPolicy`), activation events
  (`ProductEvent`, ADR 0010, `docs/metrics.md`), coach nutrition target (grams typed, kcal = 4P + 4C + 9F checked by the server, versioned), client nutrition days and
  body entries (client-owned; coach reads from link start), client status + coach "Today" queue;
  food database (ADR 0011: USDA generic foods, Open Food Facts RU products, client-owned foods; trigram search; food log
  entries as snapshots; import tool `apps/api/src/tools/import-foods.ts`); client survey (health data, 18+ gate; any training time HH:MM in the client's zone, shown on the coach client detail only with health access), `adult` consent, automatic kcal norm (ADR 0014; a coach target wins), own macros of a client instead of it (kcal derived, 4P + 4C + 9F);
  meals on food entries; workout history, strength series (Epley 1RM) and personal records, also for the coach (current link only); last time per exercise on a workout; coach profile
  (specializations, experience), coach flag on a client (health data: consent-gated, erased when the link ends),
  client search and status filters; a missed day of the current week moves forward only, by the coach or by the client (also a coach's entry; the coach sees it); client-owned plans, calendar and workouts without a coach (ADR 0014: `linkId` null,
  never visible to a coach; `PlanOwner` in the plans module), workout streak and its preference, reminder preference (ADR 0018); idempotency, rate limit,
  problem+json, security headers; coach approval (ADR 0019: a new coach is `pending`, invites need `approved`, operator
  command `pnpm coaches`); admin API `/v1/admin` (ADR 0020: operators added by `pnpm admins`, sign-in by email code + TOTP,
  sessions with `mfa`, 404 to everyone else; coach decisions, users without health data, metrics, audit log; on only with `ADMIN_TOTP_KEY`); account blocking and the support card, beta metrics (ADR 0021 stage 1: a blocked account gets `ACCOUNT_BLOCKED` everywhere but export and deletion); register of complaints, 152-FZ requests and incidents with deadlines (ADR 0022, entered by operators); admin backup codes, own admin sessions, reset by another operator, security alerts by mail (ADR 0023); `/v1/health` + `/v1/ready`; `TRUST_PROXY_HOPS` for client IPs behind proxies;
  daily `pnpm cleanup` (ADR 0024: expired service rows, unfinished workouts completed at their last set; needs a scheduler on the host);
  `DATA_HASH_SECRET` keys the stored hash of invite codes and idempotency request bodies. Low-kcal warning off until `NUTRITION_MIN_KCAL` is approved and set.
  Prisma + Postgres 17, 23 migrations. Tests: Vitest unit + supertest e2e on real Postgres (Docker Compose / CI service).
- Mobile: Expo Router feature screens on TanStack Query; client workout screen (a whole exercise recorded on scroll wheels, all sets alike or set by set, 5 s undo and later corrections, no rest timer; report, last time and a +2.5 kg double-progression hint),
  coach plan-vs-fact screen, weekly adherence and client progress (strength, records, history); client Nutrition (meals; own macros without a coach) and Progress (weight, strength, records, history) tabs;
  local workout reminders one hour before (ADR 0018: `expo-notifications`, local only, no push token; not yet run on a device);
  client survey onboarding (any training time, 5-minute steps or typed; changed in the profile; coach sees it, on their own clock too); own week without a coach (program templates from `packages/domain`, workout builder with typed numbers and typed or library exercises, move and
  clear days, early start; hidden while a coach is linked); workout streak; coach Today tab (a flagged client: open plan, clear flag; a missed day of this week moves to the client's tomorrow), plan editor with sets, reps from–to and weight on scroll wheels (no rest field; a rest saved earlier is kept), client status,
  nutrition target and measurements on client detail; food log + separate "Add food" screen (search, typed or stepped grams, own food);
  GymBro tab structure (client: Today, Program, Nutrition, Progress, Profile; coach: Today, Clients, Profile) and client
  Today screen; design system from the prototypes (ADR 0013: SVG icons, Golos Text / Oswald, Meter, Pill, Stepper,
  WeekStrip, Sheet, LineChart; liquid glass); sign-in by email code with one refresh per 401 (`EXPO_PUBLIC_AUTH_MODE=email`); developer sign-in behind a link in development builds only; browser preview for development (ADR 0012); tokens in SecureStore (memory on web); dark theme only (ADR 0007);
  loaded screens and drafts survive a lost connection, stale-data banner, explicit choice on edit conflicts (ADR 0015);
  a client opens Today, the program and the calendar without network from an encrypted SQLite cache (ADR 0016 T1:
  `shared/offline`, `offlineRead`; not yet run on a device, release waits for the lawyer, D2 in `docs/backlog.md`);
  a client records a whole workout without network: start, sets, corrections (a set can be deleted, amendment 2026-12-19) and completion are kept on the phone and sent in order (ADR 0016 T2: outbox in
  `shared/offline`, sender `OutboxSender`; "Not sent" / "Not saved" with Delete; warning on sign-out; not yet run on a device).
- Admin page `apps/admin` (ADR 0020): Vite + React static page, `noindex`; metrics (beta metrics of ADR 0021), coach applications, users with the support card and blocking. No CI workflow or hosting yet. Cases register (ADR 0022), security tab (ADR 0023). Business alerts (new applications, overdue cases) wait for `apps/worker`.
- CI: api, mobile (Android export only), contracts, security (`pnpm audit`); Dependabot.
- Not built yet (target, do not reference as existing): `apps/worker` + pg-boss, admin CI and hosting, S3 presigned URLs,
  server push (FCM/APNs), Sentry, MMKV, Maestro E2E, Testcontainers, iOS CI build,
  SMTP provider for sign-in mail (Russia, not chosen), coach second factor,
  pause history for day status, coach comment on a
  workout (FR-WORK-005), outbox clock correction by the `Date` header,
  barcode scanning (API exists, no camera dependency),
  light theme, rename of app id/strings from NoExcuse, web app for coaches as a product (decided 2026-12-01; needs a
  web-auth and hosting ADR first), remaining screens redrawn to the prototypes (docs/design/prototype-gap.md).
- Product decisions: MVP is free (no payments, see §3); market Russia (ADR 0008). Subscription economics not worked out.
