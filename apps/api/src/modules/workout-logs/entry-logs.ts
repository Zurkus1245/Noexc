import { Injectable } from '@nestjs/common';
import { isLogDone } from '@noexcuse/domain';
import type { EntryLogReader, EntryLogState } from '../plans/entry-log-reader';
import { snapshotOf } from './workout-logs.mapper';
import { type Db, WorkoutLogsRepository } from './workout-logs.repository';

// Plans' ENTRY_LOG_READER port. Kept apart from WorkoutLogsService, which depends on plans: the port depends only on
// this module's repository, so the two modules do not form a construction cycle.
@Injectable()
export class EntryLogs implements EntryLogReader {
  constructor(private readonly repo: WorkoutLogsRepository) {}

  async findByEntries(entryIds: readonly string[], db?: Db): Promise<Map<string, EntryLogState>> {
    if (entryIds.length === 0) return new Map();
    const rows = await this.repo.findByEntries(entryIds, db);
    return new Map(
      rows.flatMap((row) => {
        if (row.calendarEntryId === null) return [];
        const workout = snapshotOf(row);
        const state = {
          id: row.id,
          status: row.status,
          done: isLogDone(workout, row.sets),
          setCount: row.sets.length,
          workout,
          blockTitle: row.blockTitle,
        };
        return [[row.calendarEntryId, state] as const];
      }),
    );
  }
}
