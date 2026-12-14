# 0019 Coach approval: an application, approved by hand

Status: accepted (founder approval, 2026-12-09). Adds no dependency. Closes the P0 gap of `docs/audit-2026-12-09.md`
("anyone can become a coach"). Stays valid when `apps/admin` comes: the admin screen replaces the command, not the model.

## Context
`POST /v1/me` takes `role: coach` from anyone. A coach reaches a client's health data through an invite the client
redeems, and the client trusts the word "coach". The specification (ТЗ 5.5.1) wants coaches checked by the operator.
There is no admin app yet, and the beta has a handful of coaches the founder knows.

## Decision
- `User.coachApproval`: `pending | approved | rejected`; set for coaches only (a CHECK keeps it null for clients and
  non-null for coaches). A new coach profile starts `pending`.
- The API exposes it on `GET /v1/me` as `coachApproval` (coaches only; tolerant enum).
- Creating an invite needs `approved`; otherwise `403 COACH_NOT_APPROVED`. Every coach access to client data goes through
  a link, and every link starts from an invite, so this one gate covers all of it. A pending coach may fill the profile
  and specializations, and sees an "application under review" state instead of the invite button.
- The operator decides with a command (`pnpm coaches:build`, then `pnpm coaches pending | approve <userId> | reject
  <userId>`), run on the server with its environment. `pending` prints id, name, sign-in email, specializations and
  experience: what the operator needs to check the person, and only on the operator's terminal.
- Only a `pending` application changes. Taking an approval back from a coach who already has clients needs a decision
  on their links and is left to the admin app.
- Coaches that exist before the migration become `approved` (development data only; no production yet).

## Consequences
- A coach waits for the founder before inviting; the app says so. No notification on approval yet (no push, no mail
  beyond the sign-in code); the coach sees it on the next app open.
- The command has no audit log. Acceptable for a founder-run beta; the admin app (CLAUDE.md §9, audited access) must add it.
