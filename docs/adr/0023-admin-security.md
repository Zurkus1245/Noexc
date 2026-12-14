# 0023 Admin stage 3: backup codes, sessions, reset by another operator, security alerts

Status: accepted (founder approval, 2026-12-14: "Да, этап 3" of ADR 0021). Adds no dependency.

## Decision
- **Backup codes.** Ten one-time codes per operator (`xxxx-xxxx`, 40 random bits each), stored as HMAC under
  `DATA_HASH_SECRET`, shown once. Made by `pnpm admins add` and again from the admin page (replaces the old set). At sign-in a
  backup code may stand in for the authenticator code; a used code never works again.
- **Sessions.** An operator sees their own admin sessions (opened, last used) and ends any of them. Development sign-in
  (`AUTH_MODE=local`) has no sessions to list.
- **Reset by another operator.** Nobody resets their own authenticator without a second factor. An operator who lost the phone
  signs in with a backup code, or asks another operator: `POST /v1/admin/operators/:id/reset` (never for oneself) makes a new
  secret and new backup codes, shows them once to the resetting operator to pass on in person, and ends the other's sessions.
  The operator list shows addresses and when each was added.
- **Security alerts** by mail to every operator: an admin sign-in (and whether a backup code was used), backup codes
  regenerated, an operator reset. The mail holds the action, the operator's address and the time — no user data. Without a mail
  server (development) the alert goes to the log. Alerts about business events (new coach application, overdue case) need a
  scheduler (`apps/worker`, not built) and wait for it; until then the metrics page shows both.
- Audit actions: `backup_codes_regenerated`, `session_ended`, `operator_reset`.
- The admin module lists and ends admin sessions (`AuthSession` with `secondFactor`) of operators only, as `pnpm admins remove`
  already does; app sessions stay the auth module's.
