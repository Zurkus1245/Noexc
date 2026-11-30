import { Inject, Injectable } from '@nestjs/common';
import type {
  AccountExport,
  CompleteWorkoutLogRequest,
  PutSetLogRequest,
  SetLog,
  StartWorkoutLogRequest,
  User,
  WorkoutLog,
} from '@noexcuse/contracts';
import { utcMsToLocalDate } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { assertRole } from '../../common/request/assert-role';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import { ProductEvents } from '../../infra/product-events/product-events.service';
import { AccessPolicy } from '../coaching';
import { PlansService } from '../plans/plans.service';
import { snapshotOf, toSetLog, toWorkoutLog } from './workout-logs.mapper';
import { type Db, type WorkoutLogRow, WorkoutLogsRepository } from './workout-logs.repository';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const UNPROCESSABLE_STATUS = 422;

// Facts of the client's workouts. The client writes on their own open link; the coach reads through AccessPolicy.
// The workout of a log is a snapshot taken at start, so plan edits never reach it (CLAUDE.md §5).
@Injectable()
export class WorkoutLogsService {
  constructor(
    private readonly repo: WorkoutLogsRepository,
    private readonly plans: PlansService,
    private readonly access: AccessPolicy,
    private readonly events: ProductEvents,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // Start is allowed only for an entry on the client's local today; a second start of one entry is a conflict that
  // names the existing log, so another device can open it.
  async start(client: User, body: StartWorkoutLogRequest): Promise<WorkoutLog> {
    assertRole(client, 'client');
    try {
      return await this.repo.transaction(async (tx) => {
        const source = await this.plans.findLogSource(tx, body.calendarEntryId);
        if (source === null || source.entry.clientId !== client.id) throw notFound();
        await this.access.assertOwnLinkWritableLocked(tx, client.id, source.entry.linkId);

        const replay = await this.repo.findLog(body.id, tx);
        if (replay !== null) return this.replayStart(replay, client, body, source.planVersion);
        const existing = await this.repo.findIdByEntry(body.calendarEntryId, tx);
        if (existing !== null) throw alreadyLogged(existing.id);

        const date = utcMsToLocalDate(source.entry.date.getTime());
        if (date !== todayInTimeZone(client.timezone, this.clock.now())) throw entryNotToday();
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
          startedAt: this.clock.now(),
        });
        return toWorkoutLog(row, source.planVersion);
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
      return await this.writeOpenLog(client, logId, async (tx, log) => {
        if (!snapshotOf(log).exercises.some((exercise) => exercise.key === body.exerciseKey)) throw exerciseNotInLog();
        const owner = await this.repo.findSet(setId, tx);
        if (owner !== null && owner.logId !== log.id) throw notFound();
        const row = await this.repo.upsertSet(tx, log.id, setId, body, this.clock.now());
        await this.events.record(tx, { type: 'first_set_logged', userId: client.id, linkId: log.linkId });
        return toSetLog(row);
      });
    } catch (error) {
      // The exercise's set number is already taken by another set id.
      if (isUniqueViolation(error)) throw setSlotTaken();
      throw error;
    }
  }

  async deleteSet(client: User, logId: string, setId: string): Promise<void> {
    await this.writeOpenLog(client, logId, async (tx, log) => {
      if ((await this.repo.deleteSet(tx, log.id, setId)) === 0) throw notFound();
    });
  }

  async complete(client: User, logId: string, report: CompleteWorkoutLogRequest): Promise<WorkoutLog> {
    return this.writeOpenLog(client, logId, async (tx, log) => {
      if (log.sets.length === 0) throw logEmpty();
      if ((await this.repo.complete(tx, log.id, report, this.clock.now())) === 0) throw invalidTransition();
      await this.events.record(tx, { type: 'first_workout_completed', userId: client.id, linkId: log.linkId });
      const row = await this.repo.findLog(log.id, tx);
      if (row === null) throw notFound();
      return this.withPlanState(row);
    });
  }

  // Own logs stay readable after the link ends: they are the client's history.
  async getOwn(client: User, logId: string): Promise<WorkoutLog> {
    assertRole(client, 'client');
    const row = await this.repo.findLogOfClient(logId, client.id);
    if (row === null) throw notFound();
    return this.withPlanState(row);
  }

  // Only logs of the coach's current open link: a previous link with the same client grants nothing.
  async getForCoach(coach: User, clientId: string, logId: string): Promise<WorkoutLog> {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
    const row = await this.repo.findLogOfLink(logId, link.id);
    if (row === null) throw notFound();
    return this.withPlanState(row);
  }

  async exportClientData(clientId: string): Promise<Pick<AccountExport, 'workoutLogs'>> {
    const rows = await this.repo.listLogsOfClient(clientId);
    const versions = await this.plans.currentVersionNumbers([...new Set(rows.map((row) => row.linkId))]);
    return { workoutLogs: rows.map((row) => toWorkoutLog(row, versions.get(row.linkId) ?? row.planVersion)) };
  }

  // Every client write: own log, open link with health consent (under the link lock), log not yet completed and dated
  // on the client's local today: a past day is history (FR-CAL-108), so an unfinished log stays as it was left.
  private async writeOpenLog<T>(client: User, logId: string, work: (tx: Db, log: WorkoutLogRow) => Promise<T>): Promise<T> {
    assertRole(client, 'client');
    return this.repo.transaction(async (tx) => {
      const found = await this.repo.findLogOfClient(logId, client.id, tx);
      if (found === null) throw notFound();
      await this.access.assertOwnLinkWritableLocked(tx, client.id, found.linkId);
      // Re-read under the lock: a completion that committed meanwhile is seen here.
      const log = await this.repo.findLogOfClient(logId, client.id, tx);
      if (log === null) throw notFound();
      if (log.status !== 'in_progress') throw invalidTransition();
      if (utcMsToLocalDate(log.date.getTime()) !== todayInTimeZone(client.timezone, this.clock.now())) throw dayClosed();
      return work(tx, log);
    });
  }

  // A repeated start with the same log id answers with that log, if it is the caller's log of the same entry.
  private replayStart(row: WorkoutLogRow, client: User, body: StartWorkoutLogRequest, planVersion: number): WorkoutLog {
    if (row.clientId !== client.id) throw logIdConflict();
    if (row.calendarEntryId !== body.calendarEntryId) throw alreadyLogged(row.id);
    return toWorkoutLog(row, planVersion);
  }

  private async withPlanState(row: WorkoutLogRow): Promise<WorkoutLog> {
    const versions = await this.plans.currentVersionNumbers([row.linkId]);
    return toWorkoutLog(row, versions.get(row.linkId) ?? row.planVersion);
  }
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
