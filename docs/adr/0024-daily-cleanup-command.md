# ADR 0024: Daily cleanup command

Status: accepted (founder approval, 2026-12-19).

## Context
Nothing removes expired service rows: rate-limit counters (keys carry IP addresses), stored idempotent responses (may carry
health data), sign-in codes and idle sessions. A workout the client never finished stays `in_progress` for ever, so its sets
are missing from history, records and the streak. The target for background jobs is `apps/worker` with pg-boss (CLAUDE.md §3):
a new dependency and a second process to host, which the beta needs for nothing else yet.

## Decision
A command of `apps/api`, `pnpm cleanup`, run once a day by the scheduler of the host with the environment of the API. No new
dependency. The work is an ordinary service (`DailyCleanup`), so the worker can call the same code once it exists.

| What | Removed or changed when |
|---|---|
| `RateLimitHit` | The window began more than 24 h ago (the longest window is 1 h) |
| `IdempotencyRecord` | Expired (24 h) |
| `SignInCode` | Expired (10 min) |
| `AuthSession` | Idle past the limit the refresh already enforces: 90 days, an admin session 12 h |
| `WorkoutLog` in progress with at least one set | Completed once no late fact can arrive |

- **When an unfinished workout closes:** a fact is accepted up to 72 h after it happened and only for the log's own day
  (ADR 0016). The day of the westernmost zone ends 36 h after midnight UTC, so a log closes 108 h after midnight UTC of its
  date, whatever the client's zone. Earlier would refuse sets still waiting on a phone without network.
- **How it closes:** `completedAt` is the time of the last set; RPE, wellbeing and comment stay empty, as in a report the
  client left blank. No activation event is recorded: the funnel counts what people did (ADR 0010). The day status does not change,
  it already depends on the logged sets.
- **A workout without sets stays as it is:** there is no fact to complete, and the day already counts as missed.
- Every module clears its own tables. A failed step does not stop the others; the command then exits with code 1.
- Safe to run twice or at the same time: every step is one conditional statement.
- The output holds counts only, no ids or personal data.

## Consequences
- The host must run the command daily and alert on a non-zero exit code (R1 in `docs/backlog.md`). Until then nothing is cleaned.
- A workout appears in the history about four days late if the client forgot to finish it.
- Not covered: email addresses that signed in but never made a profile, retention of the admin audit log, deletion of health
  data after a withdrawn consent (question D2 for the lawyer).
- Server push still needs the worker.

## Alternatives
- `apps/worker` with pg-boss now: needed for push later, too much for five statements a day.
- A timer inside the API: runs once per instance and breaks the stateless rule (CLAUDE.md §5).
- `pg_cron`: depends on the managed Postgres and hides the rules from the code.
