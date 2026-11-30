import type { DayLogState } from '@noexcuse/domain';
import type { Db } from './plans.repository';

// Port: plans reads the workout log state of calendar entries without importing the workout-logs module,
// which itself depends on plans for the snapshot source.
export const ENTRY_LOG_READER = Symbol('ENTRY_LOG_READER');

export type EntryLogState = DayLogState & { id: string };

export interface EntryLogReader {
  // Keyed by calendar entry id; entries without a log are absent. One query for the whole list.
  findByEntries(entryIds: readonly string[], db?: Db): Promise<Map<string, EntryLogState>>;
}
