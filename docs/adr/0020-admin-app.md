# 0020 Admin app: a separate web page for operators, email code plus a TOTP code

Status: accepted (founder approval, 2026-12-14: "да делай" to the plan below). Adds no runtime dependency to the API;
`apps/admin` uses React, Vite and TanStack Query from the workspace catalog. Builds on ADR 0017 (sign-in) and replaces the
`pnpm coaches` command of ADR 0019 once the admin page is deployed.

## Context
- Coach applications are decided with a terminal command on the server (ADR 0019); the founder also wants to see
  metrics and users without a database client.
- The admin surface must be invisible to app users: nothing in the store build, nothing that says it exists.
- CLAUDE.md §9: least privilege, admin access to health data audited and need-to-know only.
- A login and password per admin was asked about; ADR 0017 already gives a passwordless email code. A stolen mailbox is
  the known weakness of it, so admins need a second factor (FR-AUTH-006 asks the same of coaches later).

## Decision
- **Separate app** `apps/admin`: a static web page (Vite + React), served from its own host, `noindex`. The mobile app has
  no admin code or link.
- **Operators are not app users.** Table `Operator` keyed by the sign-in subject of an email address. An address becomes
  an operator only through a server command: `pnpm admins add <email>` prints the TOTP secret once (to enter in an
  authenticator app); `remove <email>`, `list`. Nobody becomes an operator through the API.
- **Sign-in:** the admin page asks the email code (existing `POST /v1/auth/email/code`), then sends address, code and the
  6-digit TOTP code to `POST /v1/admin/session`. Unknown operator, wrong TOTP and wrong email code answer the same
  `SIGN_IN_CODE_INVALID`. TOTP is RFC 6238 (SHA-1, 30 s, 6 digits, ±1 step), written with `node:crypto` (about 40 lines, no
  package); a used step is stored and refused again. The secret is kept AES-256-GCM encrypted under `ADMIN_TOTP_KEY`.
- **Admin session:** an `AuthSession` with `secondFactor = true`. Its access tokens carry the claim `mfa: true`; it ends after
  12 hours without use instead of 90 days. Refresh and sign-out are the ADR 0017 endpoints.
- **Hidden on the server:** every `/v1/admin/*` route except sign-in answers `404 NOT_FOUND` unless the token has `mfa` and the
  subject is a current operator. Removing an operator closes access at the next request.
- **Development** (`AUTH_MODE=local`, development and test only): `POST /v1/admin/session/local` takes address and TOTP code,
  no email; access token only (1 hour, no refresh).
- **CORS:** `ADMIN_WEB_ORIGIN` (https; loopback allowed in development) is the only origin besides the development preview.
- **First version:** coach applications (list, approve, reject), users (search by name or address; role, created, coach
  status, consent flags — no health data), metrics (users by role, sign-ups in 7 and 30 days, product events of 30 days).
- **Audit:** `AdminAuditEntry` records sign-in, coach decisions and user searches with operator subject, action, target and
  time. Kept with the account data rules: the target id is a user id, never a name or address.
- **Module boundary:** `modules/admin` reads `User`, `EmailIdentity`, `Consent` and `ProductEvent` for reporting, read-only — an
  explicit exception to "modules never read another module's tables", limited to this back-office module. Writes go through
  the owning module (the coach decision through `IdentityService`).

## Left out
- Blocking a user (needs a check on every route: own task), viewing health data, editing data, deletion requests (account
  deletion is self-service in the app), roles inside the admin (every operator sees the same).
- IP allow-list or VPN: a deployment setting, decided with hosting (D4).

## Consequences
- An operator needs their mailbox and their phone; losing the phone means `admins remove` + `admins add`.
- `ADMIN_TOTP_KEY` is a new secret per environment; losing it means re-adding operators.
- `pnpm coaches` stays until the admin page runs in production, then is removed.
