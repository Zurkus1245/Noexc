import { Inject, Injectable } from '@nestjs/common';
import {
  HISTORY_MAX_RANGE_DAYS,
  type AccountExport,
  type CompleteWorkoutLogRequest,
  type DeleteSetLogQuery,
  type PutSetLogRequest,
  type RecordedStart,
  type SetLog,
  type StartWorkoutLogRequest,
  type StrengthSeriesResponse,
  type User,
  type WorkoutHistoryRangeQuery,
  type WorkoutHistoryResponse,
  type WorkoutLog,
  type WorkoutStreakResponse,
} from '@noexcuse/contracts';
import { utcMsToLocalDate } from '@noexcuse/contracts';
import { addDays, judgeFactTime, lastClosedDate, previousSetsOf, recordsBySession, strengthSeries, streakOf, todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { toDbDate } from '../../common/prisma/db-date';
import { assertRole } from '../../common/request/assert-role';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import { type ProductEventType, ProductEvents } from '../../infra/product-events/product-events.service';
import { AccessPolicy } from '../coaching';
import { ownerKey, ownerOf } from '../plans/plan-owner';
import { type OwnLink, PlansService } from '../plans/plans.service';
import { toHistoryItem, toHistorySession, toLoggedSet, toWorkoutLog, snapshotOf, toSetLog } from './workout-logs.mapper';
import { type Db, type HistoryRow, type NewWorkoutLog, type WorkoutLogRow, WorkoutLogsRepository } from './workout-logs.repository';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const UNPROCESSABLE_STATUS = 422;
// How many recent completed logs are searched for an exercise's last time: a few weeks of training at most.
const PREVIOUS_LOOKBACK_LOGS = 30;

// Facts of the client's workouts, on a coach link or on the client's own plan (ADR 0014). The coach reads through
// AccessPolicy. The workout of a log is a snapshot taken at start, so plan edits never reach it (CLAUDE.md §5).
@Injectable()
export class WorkoutLogsService {
  constructor(
    private readonly repo: WorkoutLogsRepository,
    private readonly plans: PlansService,
    private readonly access: AccessPolicy,
    private readonly events: ProductEvents,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // A second start of one entry is a conflict that names the existing log, so another device can open it.
  async start(client: User, { id, calendarEntryId, recorded }: StartWorkoutLogRequest): Promise<WorkoutLog> {
    assertRole(client, 'client');
    try {
      return await this.repo.transaction((tx) =>
        recorded === undefined
          ? this.startNow(tx, client, id, calendarEntryId)
          : this.startRecorded(tx, client, id, calendarEntryId, recorded),
      );
    } catch (error) {
      // Two starts of one entry raced: the unique entry reference decides, the loser learns the winner's log.
      if (isUniqueViolation(error)) {
        const winner = await this.repo.findIdByEntry(calendarEntryId);
        throw winner === null ? logIdConflict() : alreadyLogged(winner.id);
      }
      throw error;
    }
  }

  async putSet(client: User, logId: string, setId: string, body: PutSetLogRequest): Promise<SetLog> {
    try {
      const fact = { reportedAt: body.loggedAt, replay: (log: WorkoutLogRow) => storedSet(log, setId, body) };
      return await this.writeOpenLog(client, logId, fact, async (tx, log, at) => {
        if (!snapshotOf(log).exercises.some((exercise) => exercise.key === body.exerciseKey)) throw exerciseNotInLog();
        const owner = await this.repo.findSet(setId, tx);
        if (owner !== null && owner.logId !== log.id) throw notFound();
        const row = await this.repo.upsertSet(tx, log.id, setId, body, at);
        await this.recordActivation(tx, client.id, log.linkId, 'first_set_logged');
        return toSetLog(row);
      });
    } catch (error) {
      // The exercise's set number is already taken by another set id.
      if (isUniqueViolation(error)) throw setSlotTaken();
      throw error;
    }
  }

  async deleteSet(client: User, logId: string, setId: string, { deletedAt }: DeleteSetLogQuery): Promise<void> {
    await this.writeOpenLog(client, logId, { reportedAt: deletedAt }, async (tx, log) => {
      if ((await this.repo.deleteSet(tx, log.id, setId)) === 0) throw notFound();
    });
  }

  async complete(client: User, logId: string, report: CompleteWorkoutLogRequest): Promise<WorkoutLog> {
    // A lost answer is repeated with the same report, possibly after the 24 h idempotency record is gone.
    const replay = (log: WorkoutLogRow, tx: Db) => (isSameReport(log, report) ? this.withState(log, null, tx) : null);
    return this.writeOpenLog(client, logId, { reportedAt: report.completedAt, replay }, async (tx, log, at) => {
      if (log.sets.length === 0) throw logEmpty();
      // Start and completion may be stamped by different clocks; a workout never ends before it began.
      const completedAt = at < log.startedAt ? log.startedAt : at;
      if ((await this.repo.complete(tx, log.id, report, completedAt)) === 0) throw invalidTransition();
      await this.recordActivation(tx, client.id, log.linkId, 'first_workout_completed');
      const row = await this.repo.findLog(log.id, tx);
      if (row === null) throw notFound();
      return this.withState(row, null, tx);
    });
  }

  // Workouts their clients never finished (ADR 0024). No activation event: the funnel counts what people did.
  closeUnfinished(now: Date): Promise<number> {
    return this.repo.completeUnfinished(lastClosedDate(now), now);
  }

  // Own logs stay readable after the link ends: they are the client's history.
  async getOwn(client: User, logId: string): Promise<WorkoutLog> {
    assertRole(client, 'client');
    const row = await this.repo.findLogOfClient(logId, client.id);
    if (row === null) throw notFound();
    return this.withState(row, null);
  }

  // Only logs of the coach's current open link: a previous link with the same client grants nothing.
  // Records are judged on that link's logs alone, the only history the coach may see.
  async getForCoach(coach: User, clientId: string, logId: string): Promise<WorkoutLog> {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
    const row = await this.repo.findLogOfLink(logId, link.id);
    if (row === null) throw notFound();
    return this.withState(row, link.id);
  }

  // Completed workouts of the client, newest first; the range is bounded by the contract.
  async listOwnHistory(client: User, range: WorkoutHistoryRangeQuery): Promise<WorkoutHistoryResponse> {
    assertRole(client, 'client');
    return historyOf(await this.repo.listCompletedInRange(client.id, toDbDate(range.from), toDbDate(range.to)));
  }

  async getStrength(client: User, range: WorkoutHistoryRangeQuery): Promise<StrengthSeriesResponse> {
    assertRole(client, 'client');
    return strengthOf(await this.repo.listCompletedInRange(client.id, toDbDate(range.from), toDbDate(range.to)));
  }

  // The coach sees the history and strength of the current open link only, like a single log (getForCoach).
  async listHistoryForCoach(coach: User, clientId: string, range: WorkoutHistoryRangeQuery): Promise<WorkoutHistoryResponse> {
    return historyOf(await this.linkLogsInRange(coach, clientId, range));
  }

  async getStrengthForCoach(coach: User, clientId: string, range: WorkoutHistoryRangeQuery): Promise<StrengthSeriesResponse> {
    return strengthOf(await this.linkLogsInRange(coach, clientId, range));
  }

  // Training days in a row since the last missed planned day (own and linked days alike), over the history range.
  async getStreak(client: User, links: readonly OwnLink[]): Promise<WorkoutStreakResponse> {
    assertRole(client, 'client');
    const today = todayInTimeZone(client.timezone, this.clock.now());
    const from = addDays(today, -(HISTORY_MAX_RANGE_DAYS - 1));
    const [completed, missed] = await Promise.all([
      this.repo.completedDates(client.id, toDbDate(from), toDbDate(today)),
      this.plans.missedDates(client, links, from, today),
    ]);
    return { streak: streakOf(completed.map((date) => utcMsToLocalDate(date.getTime())), missed) };
  }

  async exportClientData(clientId: string): Promise<Pick<AccountExport, 'workoutLogs'>> {
    const rows = await this.repo.listLogsOfClient(clientId);
    const versions = await this.plans.currentVersionNumbers(rows.map((row) => ownerOf(row)));
    const records = recordsBySession((await this.repo.listCompletedHistory(clientId, null)).map(toHistorySession));
    return {
      workoutLogs: rows.map((row) => toWorkoutLog(row, currentVersionOf(versions, row), records.get(row.id) ?? [])),
    };
  }

  // A start that happens now is allowed only on the entry's own day in the client's zone.
  private async startNow(tx: Db, client: User, id: string, entryId: string): Promise<WorkoutLog> {
    // The entry's owner picks the lock; the entry itself is read again under it.
    const owner = await this.plans.findEntryOwner(tx, entryId);
    if (owner === null || owner.clientId !== client.id) throw notFound();
    await this.access.assertOwnWritableLocked(tx, client.id, owner.linkId);

    const source = await this.plans.findLogSource(tx, entryId);
    if (source === null || source.entry.clientId !== client.id) throw notFound();
    const { entry, planVersion, location } = source;

    const replay = await this.repo.findLog(id, tx);
    if (replay !== null) return this.replayStart(replay, client, replay.calendarEntryId === entryId, tx);
    await this.assertNotLogged(tx, entryId);

    const startedAt = this.factTime(client, entry.date, undefined, entryNotToday);
    // Today's entries pin their workout in the plan (stage 2), so an unresolved workout means a broken invariant.
    if (location === null) throw new Error(`calendar entry ${entry.id} has no workout in its plan`);
    return this.createLog(tx, {
      id,
      linkId: entry.linkId,
      clientId: client.id,
      calendarEntryId: entry.id,
      date: entry.date,
      workoutKey: entry.workoutKey,
      planVersion,
      ...location,
      startedAt,
    });
  }

  // A workout that began without network (ADR 0016 §5) belongs to the day it happened on. It takes its calendar entry only
  // if the entry is still on that day; a moved or deleted entry stays as the coach left it.
  private async startRecorded(tx: Db, client: User, id: string, entryId: string, recorded: RecordedStart): Promise<WorkoutLog> {
    const { workoutKey, planVersion } = recorded;
    const linkId = await this.access.ownerOfRecordedLocked(tx, client.id, recorded.linkId);

    const replay = await this.repo.findLog(id, tx);
    if (replay !== null) return this.replayStart(replay, client, replay.workoutKey === workoutKey, tx);

    const planOwner = recorded.linkId === null ? { clientId: client.id } : { linkId: recorded.linkId };
    const { entry, location } = await this.plans.findRecordedSource(tx, entryId, planOwner, planVersion, workoutKey);
    const sameEntry = entry?.clientId === client.id && entry.linkId === recorded.linkId && entry.workoutKey === workoutKey;
    if (entry !== null && !sameEntry) throw notFound();

    const date = toDbDate(todayInTimeZone(client.timezone, new Date(recorded.startedAt)));
    const startedAt = this.factTime(client, date, recorded.startedAt, entryNotToday);
    const calendarEntryId = entry?.date.getTime() === date.getTime() ? entryId : null;
    if (calendarEntryId !== null) await this.assertNotLogged(tx, calendarEntryId);
    if (location === null) throw workoutNotInVersion();
    return this.createLog(tx, {
      id,
      linkId,
      clientId: client.id,
      calendarEntryId,
      date,
      workoutKey,
      planVersion,
      ...location,
      startedAt,
    });
  }

  private async assertNotLogged(tx: Db, entryId: string): Promise<void> {
    const existing = await this.repo.findIdByEntry(entryId, tx);
    if (existing !== null) throw alreadyLogged(existing.id);
  }

  private async createLog(tx: Db, data: NewWorkoutLog): Promise<WorkoutLog> {
    return this.withState(await this.repo.createLog(tx, data), null, tx);
  }

  // Every client write: own log, writable owner (under the owner's lock), log not yet completed, and a fact made on the
  // log's day: a past day is history (FR-CAL-108), so an unfinished log stays as it was left. A repeat of a write that is
  // already stored answers with it, whatever has happened since.
  private async writeOpenLog<T>(
    client: User,
    logId: string,
    fact: LogFact<T>,
    work: (tx: Db, log: WorkoutLogRow, at: Date) => Promise<T>,
  ): Promise<T> {
    assertRole(client, 'client');
    return this.repo.transaction(async (tx) => {
      const found = await this.repo.findLogOfClient(logId, client.id, tx);
      if (found === null) throw notFound();
      const reportedAt = fact.reportedAt === undefined ? null : new Date(fact.reportedAt);
      await this.access.assertOwnWritableLocked(tx, client.id, found.linkId, reportedAt);
      // Re-read under the lock: a completion that committed meanwhile is seen here.
      const log = await this.repo.findLogOfClient(logId, client.id, tx);
      if (log === null) throw notFound();
      const stored = (await fact.replay?.(log, tx)) ?? null;
      if (stored !== null) return stored;
      if (log.status !== 'in_progress') throw invalidTransition();
      return work(tx, log, this.factTime(client, log.date, fact.reportedAt, dayClosed));
    });
  }

  // When a fact happened, or why it is refused (ADR 0016 §4).
  private factTime(client: User, date: Date, reportedAt: string | undefined, otherDay: () => ApiError): Date {
    const time = judgeFactTime({
      reportedAt: reportedAt === undefined ? null : new Date(reportedAt),
      now: this.clock.now(),
      date: utcMsToLocalDate(date.getTime()),
      timeZone: client.timezone,
    });
    switch (time.status) {
      case 'accepted':
        return time.at;
      case 'other_day':
        throw otherDay();
      case 'too_late':
        throw factTooLate();
      case 'in_future':
        throw factInFuture();
    }
  }

  // The activation funnel describes the coach relationship (ADR 0010): an own workout records no event.
  private recordActivation(tx: Db, userId: string, linkId: string | null, type: ProductEventType): Promise<void> {
    if (linkId === null) return Promise.resolve();
    return this.events.record(tx, { type, userId, linkId });
  }

  // A repeated start with the same log id answers with that log, if it is the caller's log of the same workout.
  private async replayStart(row: WorkoutLogRow, client: User, sameWorkout: boolean, db: Db): Promise<WorkoutLog> {
    if (row.clientId !== client.id) throw logIdConflict();
    if (!sameWorkout) throw alreadyLogged(row.id);
    return this.withState(row, null, db);
  }

  // Plan state from the owner's current version; records only for a completed log, judged on the history of the scope:
  // every own log for the client (scope null), or one link's logs for the coach.
  private async linkLogsInRange(coach: User, clientId: string, range: WorkoutHistoryRangeQuery) {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
    return this.repo.listCompletedInRange(clientId, toDbDate(range.from), toDbDate(range.to), link.id);
  }

  private async withState(row: WorkoutLogRow, linkScope: string | null, db?: Db): Promise<WorkoutLog> {
    const [versions, records, earlier] = await Promise.all([
      this.plans.currentVersionNumbers([ownerOf(row)]),
      row.status === 'completed' ? this.recordsOf(row, linkScope, db) : Promise.resolve([]),
      this.repo.listCompletedBefore(row, linkScope, PREVIOUS_LOOKBACK_LOGS, db),
    ]);
    const previous = previousSetsOf(
      snapshotOf(row),
      earlier.map((past) => ({ date: utcMsToLocalDate(past.date.getTime()), workout: snapshotOf(past), sets: past.sets.map(toLoggedSet) })),
    );
    return toWorkoutLog(row, currentVersionOf(versions, row), records, previous);
  }

  private async recordsOf(row: WorkoutLogRow, linkScope: string | null, db?: Db) {
    const history = await this.repo.listCompletedHistory(row.clientId, linkScope, db);
    return recordsBySession(history.map(toHistorySession)).get(row.id) ?? [];
  }
}

type LogFact<T> = {
  reportedAt?: string;
  replay?: (log: WorkoutLogRow, tx: Db) => T | null | Promise<T | null>;
};

function storedSet(log: WorkoutLogRow, setId: string, body: PutSetLogRequest): SetLog | null {
  const row = log.sets.find((set) => set.id === setId);
  if (row === undefined) return null;
  const set = toSetLog(row);
  const same = (['exerciseKey', 'setIndex', 'reps', 'weightKg'] as const).every((field) => set[field] === body[field]);
  return same ? set : null;
}

function isSameReport(log: WorkoutLogRow, report: CompleteWorkoutLogRequest): boolean {
  return (
    log.status === 'completed' && log.rpe === report.rpe && log.wellbeing === report.wellbeing && log.comment === report.comment
  );
}

// The owner's current plan version; the log's own version when the owner has no plan row (never in practice).
function currentVersionOf(versions: ReadonlyMap<string, number>, row: WorkoutLogRow): number {
  return versions.get(ownerKey(ownerOf(row))) ?? row.planVersion;
}

function alreadyLogged(logId: string): ApiError {
  return new ApiError(CONFLICT_STATUS, 'WORKOUT_ALREADY_LOGGED', 'This workout already has a log', [
    { path: 'logId', message: logId },
  ]);
}

// A client-generated id already used by another log: the id is the log's identity.
function logIdConflict(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'IDEMPOTENCY_CONFLICT', 'Workout log id is already used');
}

function entryNotToday(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'ENTRY_NOT_TODAY', 'Only today\'s workout can be started');
}

function workoutNotInVersion(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'WORKOUT_NOT_IN_PLAN', 'This plan version does not have the workout');
}

function factTooLate(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'FACT_TOO_LATE', 'This was recorded too long ago to be accepted');
}

function factInFuture(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'VALIDATION_FAILED', 'The time of the fact is in the future');
}

function exerciseNotInLog(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'VALIDATION_FAILED', 'Request validation failed', [
    { path: 'exerciseKey', message: 'is not an exercise of this workout' },
  ]);
}

function setSlotTaken(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'VERSION_CONFLICT', 'This set is already logged; reload and retry');
}

function logEmpty(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'LOG_EMPTY', 'A workout needs at least one logged set to be completed');
}

function invalidTransition(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'INVALID_TRANSITION', 'The workout is already completed');
}

function dayClosed(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'INVALID_TRANSITION', 'A workout of a past day can no longer be changed');
}

function notFound(): ApiError {
  return new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
}

// Completed logs, newest first, as the history list shows them.
function historyOf(rows: readonly HistoryRow[]): WorkoutHistoryResponse {
  return { items: rows.map(toHistoryItem).reverse() };
}

function strengthOf(rows: readonly HistoryRow[]): StrengthSeriesResponse {
  return { exercises: strengthSeries(rows.map((row) => ({ ...toHistorySession(row), date: utcMsToLocalDate(row.date.getTime()) }))) };
}
