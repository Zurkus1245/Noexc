import { INCIDENT_FINAL_NOTICE_HOURS, INCIDENT_FIRST_NOTICE_HOURS, SUBJECT_REQUEST_DEADLINE_DAYS, type CaseKind } from '@noexcuse/contracts';

const MS_PER_HOUR = 60 * 60 * 1000;
const HOURS_PER_DAY = 24;

// ADR 0022: a subject request is due 30 days after it arrived; an incident has a first (24 h) and a final (72 h) notice.
export function caseDeadlines(kind: CaseKind, openedAt: Date): { dueAt: Date | null; finalDueAt: Date | null } {
  const after = (hours: number) => new Date(openedAt.getTime() + hours * MS_PER_HOUR);
  if (kind === 'subject_request') return { dueAt: after(SUBJECT_REQUEST_DEADLINE_DAYS * HOURS_PER_DAY), finalDueAt: null };
  if (kind === 'incident')
    return {
      dueAt: after(INCIDENT_FIRST_NOTICE_HOURS),
      finalDueAt: after(INCIDENT_FINAL_NOTICE_HOURS),
    };
  return { dueAt: null, finalDueAt: null };
}

// The openedAt before which a still-open obligation is late, for each deadline.
export function overdueSince(now: Date): { request: Date; firstNotice: Date; finalNotice: Date } {
  const before = (hours: number) => new Date(now.getTime() - hours * MS_PER_HOUR);
  return {
    request: before(SUBJECT_REQUEST_DEADLINE_DAYS * HOURS_PER_DAY),
    firstNotice: before(INCIDENT_FIRST_NOTICE_HOURS),
    finalNotice: before(INCIDENT_FINAL_NOTICE_HOURS),
  };
}
