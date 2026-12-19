# 0015 Offline behaviour (T0) and edit conflicts

Status: T0 part implemented, 2026-12-04: no offline writes, nothing new stored on the device, no new dependency.
Offline recording of client workouts (T2) approved by the founder on 2026-12-04, not started; see the end.

## Context
A lost connection closed the screen: every screen showed a full-screen error when a background refetch failed, although
its data was still loaded, so unsent sets and unsaved plan edits were lost. A version conflict offered the coach only
"reload", which erased the draft. A set already logged on another device offered a retry that could never succeed.

## Decision
1. **Loaded data stays.** `blockingError` (`shared/api/api-error.ts`) replaces a screen only when nothing is loaded or the
   server refused (404 after an unlink, 403). No answer (`NETWORK_ERROR`, `INTERNAL`, `INVALID_RESPONSE`) keeps the screen.
2. **Staleness is said once.** `StaleDataBanner` above all screens shows while a query on screen could not be refreshed. It
   follows real requests, not a device network flag: a server that is down or a Wi-Fi login page counts too. It rechecks
   reads every 15 s; this answers the detector question of ADR 0006 without NetInfo.
3. **Writes are never queued or resent automatically.** An unsent set stays in screen memory as "Not sent" with a retry under
   the same id. Finishing a workout with unsent sets names them. `networkMode: 'always'` keeps the browser from pausing
   writes, which would look like saving.
4. **No automatic merge.** When the plan or the nutrition target has a newer version, the draft stays, `EditConflict` lists
   what changed and the coach picks: take the newer version, or save the draft over it (a new version; old ones stay in the
   database).
5. **A refused set** (`VERSION_CONFLICT`, `INVALID_TRANSITION`) shows the server's state and no retry.

## Who wins when two people act at once
| Situation | Outcome |
|---|---|
| Coach saves the plan while the client trains | Both. The workout keeps the snapshot it started on; the client is told the plan changed |
| Coach moves or deletes a workout while the client starts it | First one wins: `ENTRY_LOGGED` for the coach or `ENTRY_NOT_TODAY` / `NOT_FOUND` for the client |
| Coach removes a scheduled workout from the plan | Refused, `WORKOUT_SCHEDULED` |
| Two devices of a coach save one plan or target | First one wins; the other chooses (decision 4) |
| Two devices of a client log one set | First one wins; the other sees it (decision 5) |
| One device completes the workout, another logs a set | The set is in before completion, or refused |
| Coach link ends during a workout | Sets sent before stay; later writes answer 404 |

With a coach linked the client does not edit the plan: own plans and the coach's plan are separate (ADR 0014).

## Known limits
- Killing the app loses unsent sets. A cold start without network shows an error.
- A 401 (token lives 1 h, no refresh) ends the session and drops unsent input.
- A workout unfinished when the link ends or the day is over stays `in_progress` (closed later by the daily cleanup, ADR 0024).
- Deleting an account during another write can answer 500 instead of 404; no data is damaged.

## Options for real offline (T2 approved, not started)
| Option | The client gets | Cost (estimate) |
|---|---|---|
| T1 read cache | Opens today's workout, the plan and the calendar without network; no writes | 2–3 weeks |
| **T2 own outbox (recommended, after T1)** | A whole workout without network: start, sets, finish; sent later | 4–6 weeks more |
| Sync engine / CRDT | Everything offline | 2–3 months; bypasses the API and `AccessPolicy`, hosting in Russia unverified. Rejected |

T2 needs server changes first, because today the server refuses late facts: accept a bounded device time for start, set and
completion (now only the client's current day), take the plan version the client trained on, answer a repeated completion
with the stored log after 24 h, and refresh tokens. Plans, consents, links and invites stay online-only.

Decided 2026-12-04: client workout facts (start, sets, completion) may be recorded offline; CLAUDE.md §6 changed.
Still open: how late a workout may arrive (24 h proposed here, 72 h in `docs/requirements/32-q2-offline-local-db.md`);
whether health data may be stored encrypted on the device (152-FZ, needs a lawyer; blocks the release of T1 and T2).
The T2 ADR must also update BR-SYNC-004 and NFR-REL-007.
