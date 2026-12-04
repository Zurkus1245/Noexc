import type { Workout } from '@noexcuse/contracts';
import type { DayLogState } from '@noexcuse/domain';
import type { DateRange, Db } from './plans.repository';

// Port: plans reads the workout log state of calendar entries without importing the workout-logs module,
// which itself depends on plans for the snapshot source.
export const ENTRY_LOG_READER = Symbol('ENTRY_LOG_READER');

// The workout is the log's snapshot: it still shows a past entry whose workout has left the plan.
export type EntryLogState = DayLogState & { id: string; workout: Workout; blockTitle: string | null };

export interface EntryLogReader {
  // Keyed by calendar entry id; entries without a log are absent. One query for the whole list.
  findByEntries(entryIds: readonly string[], db?: Db): Promise<Map<string, EntryLogState>>;
  // Logs of a link within the range that have sets and no calendar entry, oldest first.
  findUnscheduled(linkId: string, range: DateRange): Promise<(EntryLogState & { date: Date })[]>;
}
