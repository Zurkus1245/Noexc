# 0022 Admin stage 2: complaints, data-subject requests and incidents as one register of cases

Status: accepted (founder approval, 2026-12-14: "Да, этап 2" of ADR 0021). Adds no dependency.

## Context
Variant A stage 2 asks for three registers with deadlines. Before the beta, all three arrive outside the app: by email to
support, from a coach on the phone, from a hosting provider. An in-app "report" button needs mobile screens, prototype work and
abuse handling; it is left for later.

## Decision
- One table `AdminCase` with a `kind`: `complaint`, `subject_request`, `incident`. Operators enter cases by hand.
- Common fields: title (≤120), note (≤2000), optional user the case is about (`SetNull` when the account is deleted), status
  `open → in_progress → closed`, `openedAt` (when it was received or detected; may be in the past), who created it, `closedAt`.
- **Subject requests** (152-FZ art. 14, 20, 21): `requestType` `access | rectify | withdraw_consent | delete | other`; deadline
  `openedAt + 30 days`, shown as days left. Executing the request uses existing tools (the person's export and deletion in
  the app, blocking) — the register only tracks it.
- **Incidents** (art. 21 part 3.1): two deadlines from detection, 24 h for the first notice to Roskomnadzor and 72 h for the
  results of the investigation; the operator marks each as sent (`firstNoticeAt`, `finalNoticeAt`).
- **Complaints**: no deadline; open ones count in the metrics header.
- The 30 days and 24/72 h are our reading of the law, to be confirmed by the lawyer (D2); they are constants in contracts.
- Notes are operator's records: never paste health data into them. Every create and change is in the audit log.
- Closing needs no reason field; a closed case can be reopened (status back to `in_progress`), so mistakes are fixable.
