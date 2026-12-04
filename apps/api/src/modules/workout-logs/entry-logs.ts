import { Injectable } from '@nestjs/common';
import { isLogDone } from '@noexcuse/domain';
import type { EntryLogReader, EntryLogState } from '../plans/entry-log-reader';
import type { DateRange } from '../plans/plans.repository';
import { snapshotOf } from './workout-logs.mapper';
import { type Db, type LogStateRow, WorkoutLogsRepository } from './workout-logs.repository';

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
        return row.calendarEntryId === null ? [] : [[row.calendarEntryId, toState(row)] as const];
      }),
    );
  }

  async findUnscheduled(linkId: string, range: DateRange): Promise<(EntryLogState & { date: Date })[]> {
    const rows = await this.repo.listUnscheduled(linkId, range);
    return rows.map((row) => ({ ...toState(row), date: row.date }));
  }
}

function toState(row: LogStateRow): EntryLogState {
  const workout = snapshotOf(row);
  return {
    id: row.id,
    status: row.status,
    done: isLogDone(workout, row.sets),
    setCount: row.sets.length,
    workout,
    blockTitle: row.blockTitle,
  };
}
