import { Inject, Injectable } from '@nestjs/common';
import {
  HISTORY_MAX_RANGE_DAYS,
  type AccountExport,
  type CompleteWorkoutLogRequest,
  type PutSetLogRequest,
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
import { addDays, judgeFactTime, recordsBySession, strengthSeries, streakOf, todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { toDbDate } from '../../common/prisma/db-date';
import { assertRole } from '../../common/request/assert-role';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import { type ProductEventType, ProductEvents } from '../../infra/product-events/product-events.service';
import { AccessPolicy } from '../coaching';
import { ownerKey, ownerOf } from '../plans/plan-owner';
import { type OwnLink, PlansService } from '../plans/plans.service';
import { toHistoryItem, toHistorySession, toWorkoutLog, snapshotOf, toSetLog } from './workout-logs.mapper';
import { type Db, type WorkoutLogRow, WorkoutLogsRepository } from './workout-logs.repository';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const UNPROCESSABLE_STATUS = 422;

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

  // Start is allowed only on the entry's own day in the client's zone; a second start of one entry is a conflict that
  // names the existing log, so another device can open it.
  async start(client: User, body: StartWorkoutLogRequest): Promise<WorkoutLog> {
    assertRole(client, 'client');
    try {
      return await this.repo.transaction(async (tx) => {
        // The entry's owner picks the lock; the entry itself is read again under it.
        const owner = await this.plans.findEntryOwner(tx, body.calendarEntryId);
        if (owner === null || owner.clientId !== client.id) throw notFound();
        await this.access.assertOwnWritableLocked(tx, client.id, owner.linkId);

        const source = await this.plans.findLogSource(tx, body.calendarEntryId, body.planVersion);
        if (source === null || source.entry.clientId !== client.id) throw notFound();

        const replay = await this.repo.findLog(body.id, tx);
        if (replay !== null) return this.replayStart(replay, client, body, tx);
        const existing = await this.repo.findIdByEntry(body.calendarEntryId, tx);
        if (existing !== null) throw alreadyLogged(existing.id);

        const startedAt = this.factTime(client, source.entry.date, body.startedAt, entryNotToday);
        // A named version may lack the workout, and so may the current one once the day is past: past entries pin nothing.
        if (source.location === null && (body.planVersion ?? body.startedAt) !== undefined) throw workoutNotInVersion();
        // Today's entries pin their workout in the plan (stage 2), so an unresolved workout means a broken invariant.
        if (source.location === null) throw new Error(`calendar entry ${source.entry.id} has no workout in its plan`);

        const row = await this.repo.createLog(tx, {
          id: body.id,
          linkId: source.entry.linkId,
          clientId: client.id,
          calendarEntryId: source.entry.id,
          date: source.entry.date,
          workoutKey: source.entry.workoutKey,
          planVersion: source.planVersion,
          blockTitle: source.location.blockTitle,
          workout: source.location.workout,
          startedAt,
        });
        return this.withState(row, null, tx);
      });
    } catch (error) {
      // Two starts of one entry raced: the unique entry reference decides, the loser learns the winner's log.
      if (isUniqueViolation(error)) {
        const winner = await this.repo.findIdByEntry(body.calendarEntryId);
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

  async deleteSet(client: User, logId: string, setId: string): Promise<void> {
    await this.writeOpenLog(client, logId, {}, async (tx, log) => {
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
    const rows = await this.repo.listCompletedInRange(client.id, toDbDate(range.from), toDbDate(range.to));
    return { items: rows.map(toHistoryItem).reverse() };
  }

  async getStrength(client: User, range: WorkoutHistoryRangeQuery): Promise<StrengthSeriesResponse> {
    assertRole(client, 'client');
    const rows = await this.repo.listCompletedInRange(client.id, toDbDate(range.from), toDbDate(range.to));
    const sessions = rows.map((row) => ({ ...toHistorySession(row), date: utcMsToLocalDate(row.date.getTime()) }));
    return { exercises: strengthSeries(sessions) };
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
      await this.access.assertOwnWritableLocked(tx, client.id, found.linkId);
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

  // A repeated start with the same log id answers with that log, if it is the caller's log of the same entry.
  private async replayStart(row: WorkoutLogRow, client: User, body: StartWorkoutLogRequest, db: Db): Promise<WorkoutLog> {
    if (row.clientId !== client.id) throw logIdConflict();
    if (row.calendarEntryId !== body.calendarEntryId) throw alreadyLogged(row.id);
    return this.withState(row, null, db);
  }

  // Plan state from the owner's current version; records only for a completed log, judged on the history of the scope:
  // every own log for the client (scope null), or one link's logs for the coach.
  private async withState(row: WorkoutLogRow, linkScope: string | null, db?: Db): Promise<WorkoutLog> {
    const versions = await this.plans.currentVersionNumbers([ownerOf(row)]);
    const records = row.status === 'completed' ? await this.recordsOf(row, linkScope, db) : [];
    return toWorkoutLog(row, currentVersionOf(versions, row), records);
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
