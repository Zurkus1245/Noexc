# 0021 Admin app before the beta (variant A): stages, account blocking, beta metrics

Status: accepted (founder approval, 2026-12-14: "Вариант А" of the analysts' council). Extends ADR 0020. Adds no dependency.

## Scope of variant A, in this order
1. **Stage 1 (this ADR, built):** user card for support, blocking an account, beta metrics.
2. Stage 2: complaints queue; register of data-subject requests (152-FZ art. 14, 20) with a 30-day deadline; personal-data
   incident log with 24 h / 72 h timers (art. 21 part 3.1). Deadlines to be confirmed by the lawyer (D2).
3. Stage 3: admin security — backup codes, the operator's active sessions with revoke, TOTP reset confirmed by a second
   operator, sign-in alerts; alerts to the founders (channel to choose: mail or a messenger; ids only, never personal data).
Each later stage gets its own short decision before it is built.

## Stage 1 decisions
- **Blocking** belongs to identity: `User.blockedAt`, `User.blockReason` (operator's text, up to 200 characters, never shown to
  the person). Block and unblock go through `IdentityService`; blocking also ends every session of the account.
- **Effect:** every route that resolves the caller's profile answers `403 ACCOUNT_BLOCKED`, except export and deletion of the
  account: a blocked person keeps their 152-FZ rights. A coach's clients keep their own data; the coach's links stay as they
  are (ending them is a separate decision of the operator, not made here).
- **User card** (`GET /v1/admin/users/:id`): what the list shows, plus block state, coach profile, number of active links,
  number of completed workouts in 30 days (a count, never content), and the admin actions on this person. Opening it is audited.
- **Beta metrics** (aggregates only; a value over fewer than 5 people is shown as "not enough data"):
  weekly active clients (≥1 completed workout in 7 days) — the north star; median hours from sign-up to the first completed
  workout (30 days); week-1 retention of the clients who signed up 8–14 days ago; share of approved coaches with a client
  active in 14 days; median active clients per coach.
- Health data stays out of the admin app: no survey, food, body entries, workout content or comments.

Stage 2 built as ADR 0022, stage 3 as ADR 0023 (2026-12-14).
