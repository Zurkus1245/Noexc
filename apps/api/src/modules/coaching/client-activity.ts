import type { DayStatus, LocalDate } from '@noexcuse/contracts';

// Port: coaching reads training activity of its links without importing plans (bound in plans, like
// LINK_LIFECYCLE_HOOK).
export const CLIENT_ACTIVITY_READER = Symbol('CLIENT_ACTIVITY_READER');

export type ActivityRequest = { linkId: string; clientTimezone: string; paused: boolean };

export type LinkActivity = {
  hasEntryFromToday: boolean;
  // The latest assigned day that has ended in the client's zone, with its day status; null when there is none.
  lastFinished: { entryId: string; date: LocalDate; status: DayStatus } | null;
};

export interface ClientActivityReader {
  // Keyed by link id; a few grouped queries for the whole batch, never one per link.
  findActivity(links: readonly ActivityRequest[]): Promise<Map<string, LinkActivity>>;
}
