# 0016 Offline read cache (T1) and workout outbox (T2)

Status: accepted (founder approval, 2026-12-04), including `expo-sqlite` and D1 = 72 h. D2 (lawyer) is open and blocks release.
Built: T1 (2026-12-07); T2 on mobile 2026-12-15 (`shared/offline/outbox-store.ts`, `features/client/outbox`, sign-out warning). Not built yet: clock correction by the `Date` header, re-reading consents after a 404; neither T1 nor T2 has run on a device (O8).
Implemented: T1 (sections 1, 2 and the cache column of 6) and the server side of sections 4 and 5. Not yet: the outbox (3) and
what the phone does with the answers.
Offline recording itself was approved in ADR 0015 (CLAUDE.md §6); this ADR says how.
It replaces the storage and rules proposed in `docs/requirements/32-q2-offline-local-db.md` where they differ.

## Context
- Data lives in TanStack Query memory. A cold start without network shows an error: the account gate needs the profile, the
  consents and the survey before any screen.
- The server takes a start, a set and a completion only on the client's current day, stamps its own time, and snapshots the
  *current* plan version. A workout sent the next day is refused; one sent after a plan edit gets the wrong snapshot.
- Workout facts, body data and the survey are health data (152-FZ art. 10).

## Decision

### 1. Storage: one encrypted SQLite database
- **`expo-sqlite`** (Expo SDK 58) with SQLCipher, for both the cache and the outbox. MMKV for T1 plus SQLite for T2 was
  rejected: two stores, two keys and two purge paths. Realm, WatermelonDB and sync engines were rejected in ADR 0015.
- The key is 256 random bits (`expo-crypto`) in SecureStore, readable only on this device. Deleting the key makes the file
  unreadable, also in a cloud backup. A file that the key does not open is deleted and created anew.
- SQLCipher can be missing without an error (Expo Go, a build without the plugin option). The app checks
  `PRAGMA cipher_version` first; without it nothing is stored and the app behaves as T0. Never an unencrypted file.
- One connection, one writer queue. `withExclusiveTransactionAsync` is not used: it opens a new connection, on which the key
  pragma was not run.
- Browser preview: no storage, T0 (as with the token, ADR 0012).
- Outbox rows carry the user id; the cache needs none, it is erased at every end of a session and before a new one. Schema version in `PRAGMA user_version`, forward migrations only.

### 2. T1: what opens without network
| Cached | Not cached |
|---|---|
| Profile, consents, links, training days from the survey | The other survey answers, nutrition, body entries, coach's nutrition target |
| Plans, the calendar weeks opened in the last 7 days and always the next week | History, records, strength, streak |
| The workout log in progress | Everything a coach sees about clients |

- Coaches get no cache: it would put many people's health data on one phone.
- Queries that use `offlineRead` are the allow-list. They are written after each successful read and take their first data from
  the store at start, validated with the contract schemas. A 403 or 404 deletes the stored copy. A row that does not parse is dropped. No persistence plugin: the library's per-query persister is still
  marked experimental, and a few allow-listed queries do not need it.
- Rows older than 7 days are deleted and not shown. `StaleDataBanner` adds the time of the data.
- Reads always go to the network first when there is one; the cache never decides access.

### 3. T2: the outbox
- Four operations of the client: **start, set, delete a set** (amendment below), **complete** (with the report). Nothing else is ever queued.
- The operation is committed to the database before the screen shows the set as "Not sent". "Saved" appears only after a 2xx.
- The workout on screen is the server's log (or a local one made from the cached plan) with the outbox laid over it. Totals are
  computed with `packages/domain`; records and the streak appear after the server answers.
- Sending: one request at a time, in the order recorded. It starts when the app opens or returns to the foreground, after each new
  operation, and every 15 s while something is unsent. Backoff on no answer and 5xx, `Retry-After` on 429.
- No background sending in the first version: **the coach sees the workout after the client opens the app with network.**
- At most 300 operations; a full outbox refuses new ones with a message. Nothing is dropped silently.

| Answer | Outbox |
|---|---|
| 2xx | Remove the operation, show "Saved" |
| No answer, 5xx, 429 | Keep, try again |
| 401 | Keep, refresh the session (O2); if refused, ask to sign in. The same account continues sending |
| 403 `PROFILE_REQUIRED` (account deleted) | Erase everything |
| 404 | Re-read consents: without `health_data` erase, otherwise "Not saved" |
| Other 4xx | "Not saved: reason", with Copy and Delete; the operations that depend on it stop too |

#### Amendment 2026-12-19: changing an exercise already recorded
The client records a whole exercise at once and can correct it: 5 seconds of "Undo", or the exercise opened again. Both work
without network, so the rule "deleting a sent set needs network" is replaced.
- A fourth operation, **delete a set**. It carries the time of the deletion; the server judges that time like any late fact
  (section 4: `DELETE …/sets/{setId}?deletedAt=`, optional, additive in `/v1`).
- Saving an exercise records only what differs from the screen: a changed set keeps its id, so the server replaces it; a new one
  gets a new id; a set that is gone is deleted. Waiting writes of the same sets are taken out, in one database transaction.
- A deletion is always queued, also for a set that looks unsent: an answer can be lost after the server stored the set.
- 404 to a deletion means the set is not there: it counts as sent. If the link ended meanwhile, the log is read again and the
  screen shows what the server has.
- Another refusal of a set or a deletion stops only itself and is shown as "Not saved" with Delete, as before. The exercise
  opens again after that. Undo is the same correction back to the earlier values, not a delayed sending.

### 4. Server: late facts (additive in `/v1`)
Requests without the new fields behave as today.
- **Time.** Start, set and completion take an optional time of the event. It is accepted when it is not in the future
  (5 minutes of clock error count as now), not older than `LATE_FACT_MAX_HOURS` (D1, else `FACT_TOO_LATE`), and on the log's date in the client's time zone. It replaces the "current day" check;
  the app applies the same rule while recording, so a refusal comes at once, not a day later. The app corrects its clock by the
  `Date` header of the last answer.
- **Plan.** A late start carries one object, `recorded`: the time, the plan's owner, its version and the workout key. The
  snapshot is taken from that stored version, also when the entry is gone; the client never sends a workout's content.
- **Repeats** are recognised by ids in the tables, not by the 24 h idempotency record: start and set already are; a repeated
  completion with the same report answers with the stored log instead of `INVALID_TRANSITION`, and a repeated identical set
  with the stored set even after completion.

### 5. What happened while the phone was offline
Principle: a workout that took place is not lost, the coach's edits are not undone, and nobody gains access they do not have.

| Meanwhile | Result |
|---|---|
| Coach changed the plan | The log keeps the version trained on; the client is told the plan changed |
| Coach moved or deleted the entry | The log is saved on the day it happened, without a calendar entry; the coach's calendar stays as edited |
| The same entry was started on another device | Sets go into that log. A free set number is filled; a taken one keeps the server's value and the local one is shown as "Not saved" |
| That log is already completed | "Not saved", Copy and Delete |
| The link was paused | Saved as usual: a pause does not stop the client's own writes today either |
| The link ended, the workout not yet on the server | Saved as the client's own workout, which no coach sees |
| The link ended, the log already on the server | Sets and completion made before that moment are accepted; later ones are refused |
| `health_data` consent withdrawn on another device | Refused; cache and outbox erased |
| The time limit passed | "Not saved: too late", Copy and Delete |

- The entry is attached only if it is still on the day of the start; otherwise the log has none. Two logs of one entry are possible
  only this way, on two different days.
- A workout that arrives after the link ended is the client's own from then on, so its later sets are accepted too. A log that was on
  the server before the end stays with the link; what was made after the end is refused, as it is online.
- The coach's calendar lists logs without an entry on their day (`unscheduled`), once they have a set. They do not count in
  adherence, which compares with the calendar.

### 6. Erasing
| Event | Cache | Outbox |
|---|---|---|
| Sign-out by the user | Erased with the key | The app offers to send first; then warns and erases |
| Session ended by the server (401) | Erased: signing in needs network anyway | Kept for the same account |
| Another account signs in | Erased | Warning that names the number of unsent sets, then erased |
| Link ended | Plans and calendar, then loaded again | Kept, see section 5 |
| `health_data` withdrawn, account deleted | Erased with the key | Erased |

Until the phone contacts the server, an ended link's plan can stay readable on it for up to 7 days. This is the client's own phone
and plan; the risk is a stolen unlocked phone. Accepting it is part of D2.

## Decisions needed
1. `expo-sqlite` as a dependency. The app then needs its own development build to test offline; Expo Go stays usable as T0.
2. **D1: 72 h** instead of the 24 h proposed in ADR 0015. Without background sending the client must open the app in time, and a
   day is easily missed. The 24 h was tied to idempotency records, which section 4 no longer relies on.
3. **D2:** a lawyer confirms storing plans and workout facts encrypted on the phone (152-FZ, consent text, DPIA). Blocks release,
   not development.

## Order of work
O2 session refresh → O4 cache → O5 late facts on the server (done) → O6 conflict rules (done) → O7 outbox → O8 real devices.
The API is deployed before the app version that uses the new fields. O2 depends on the provider (D3, A1) and gets its own ADR.

## Verification
- API: e2e for each row of section 5, repeats after 24 h, time limits at both edges, `idor` rows for the new fields.
- Mobile: the repositories on a real SQLite in Jest (`node:sqlite`); outbox state machine; "Saved" never without a 2xx; purge table.
- Devices: airplane mode, kill while sending, file unreadable without the key. SQLCipher cannot be proven in Jest.

## Consequences
- BR-SYNC-004 and NFR-REL-007 change with the release of T2: an unsent set is kept on the device and labelled "Not sent".
- The iOS export-compliance answer must cover SQLCipher; check before the first store build.
- Coaches stay online-only.
