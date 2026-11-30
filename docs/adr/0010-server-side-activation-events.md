# 0010 Activation events: server-side table, no analytics SDK

Status: accepted (founder approval, 2026-11-30, stage 3). Adds one table and one infra port; adds no dependency.

## Context
The founder wants an activation funnel: invite accepted → consent → first workout logged. Nothing measures it today.
CLAUDE.md §9 and ADR 0008 forbid health data in analytics, and every vendor touching personal data must host it in
Russia. A third-party mobile analytics SDK would need a Russian-hosted vendor, a data-processing instruction, a consent
decision and a new dependency — too much for four counters at MVP scale.

## Decision
- Table `ProductEvent { id uuid, type varchar(48), userId uuid FK User onDelete Cascade, linkId uuid?, occurredAt timestamptz }`,
  `@@unique([linkId, type])` for `first_*` types (partial unique index in migration SQL), `@@index([type, occurredAt])`.
- Types (closed list in `apps/api`, not in contracts — clients never see them): `invite_created`, `invite_redeemed`,
  `first_set_logged`, `first_workout_completed`. Redemption already requires all mandatory consents (BR-CONSENT-005),
  so `invite_redeemed` also marks consent; there is no separate consent step to count.
- Written by the owning module through an injected `ProductEvents` port, inside the same transaction as the fact
  (outbox-style atomicity, no lost or phantom events). `first_*` use `INSERT … ON CONFLICT DO NOTHING`.
- Rows carry ids, type and time only: no workout content, no names, no free text.
- Read by a documented SQL query (`docs/metrics.md`) against a read-only DB role. No endpoint until `apps/admin` exists.
- Account deletion deletes the user's events in the same transaction (cascade).

## Alternatives
- Mobile analytics SDK: rejected for now (152-FZ vendor, consent, dependency, health-data leak risk).
- Derive the funnel from business tables (`Invite.usedAt`, min `SetLog.loggedAt`): works today, but breaks when history is
  deleted with an account or a link, and couples metrics queries to module tables. Kept as the fallback if this ADR is rejected.

## Consequences
- One migration, one small infra module, tests that each event is written exactly once and rolled back with its fact.
- When a real analytics vendor is chosen, a worker can forward these rows; the write path does not change.
