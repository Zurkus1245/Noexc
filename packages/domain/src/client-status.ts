import type { ClientStatus, DayStatus, LinkStatus, LocalDate } from '@noexcuse/contracts';
import { todayInTimeZone } from './calendar';

export type ClientStatusInput = {
  linkStatus: LinkStatus;
  // Day status of the latest assigned day that has ended in the client's zone, or null when there is none.
  lastFinishedAssigned: DayStatus | null;
  // Any calendar entry dated on or after the client's local today.
  hasEntryFromToday: boolean;
};

// Priority order (stage 3b): paused, missed, waiting for a plan, active. A miss clears once a later assigned day
// is done or partly done, so an old miss never sticks.
export function clientStatus({ linkStatus, lastFinishedAssigned, hasEntryFromToday }: ClientStatusInput): ClientStatus {
  if (linkStatus === 'paused') return 'paused';
  if (lastFinishedAssigned === 'missed') return 'missed';
  if (!hasEntryFromToday) return 'waiting_plan';
  return 'active';
}

// The first local date of a link in the client's zone: the coach sees client records from this date on.
export function linkWindowStart(linkCreatedAt: Date, timeZone: string): LocalDate {
  return todayInTimeZone(timeZone, linkCreatedAt);
}
