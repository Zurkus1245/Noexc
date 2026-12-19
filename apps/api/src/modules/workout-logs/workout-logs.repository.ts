import { Injectable } from '@nestjs/common';
import type { CompleteWorkoutLogRequest, LocalDate, PutSetLogRequest, Workout } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';

export type Db = Prisma.TransactionClient;

const WITH_SETS = { sets: { orderBy: [{ loggedAt: 'asc' }, { id: 'asc' }] } } as const satisfies Prisma.WorkoutLogInclude;

export type WorkoutLogRow = Prisma.WorkoutLogGetPayload<{ include: typeof WITH_SETS }>;

// Completed logs for lists and strength; the set fields are what the domain lifts and summaries read.
const COMPLETED_SELECT = {
  id: true,
  linkId: true,
  date: true,
  completedAt: true,
  rpe: true,
  workout: true,
  sets: { select: { exerciseKey: true, setIndex: true, reps: true, weightKg: true } },
} as const satisfies Prisma.WorkoutLogSelect;

export type HistoryRow = Prisma.WorkoutLogGetPayload<{ select: typeof COMPLETED_SELECT }>;

// What a day status needs from a log.
const STATE_SELECT = {
  id: true,
  calendarEntryId: true,
  date: true,
  status: true,
  workout: true,
  blockTitle: true,
  sets: { select: { exerciseKey: true, setIndex: true } },
} as const satisfies Prisma.WorkoutLogSelect;

export type LogStateRow = Prisma.WorkoutLogGetPayload<{ select: typeof STATE_SELECT }>;

export type NewWorkoutLog = {
  id: string;
  linkId: string | null;
  clientId: string;
  // null: the entry was moved or deleted before the workout arrived.
  calendarEntryId: string | null;
  date: Date;
  workoutKey: string;
  planVersion: number;
  blockTitle: string;
  workout: Workout;
  startedAt: Date;
};

// Owns WorkoutLog and SetLog. Calendar entries and links belong to plans and coaching and are never touched here.
@Injectable()
export class WorkoutLogsRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }

  findLog(logId: string, db: Db = this.prisma) {
    return db.workoutLog.findUnique({ where: { id: logId }, include: WITH_SETS });
  }

  findLogOfClient(logId: string, clientId: string, db: Db = this.prisma) {
    return db.workoutLog.findFirst({ where: { id: logId, clientId }, include: WITH_SETS });
  }

  findLogOfLink(logId: string, linkId: string, db: Db = this.prisma) {
    return db.workoutLog.findFirst({ where: { id: logId, linkId }, include: WITH_SETS });
  }

  findIdByEntry(calendarEntryId: string, db: Db = this.prisma) {
    return db.workoutLog.findUnique({ where: { calendarEntryId }, select: { id: true } });
  }

  // The day-status read for a calendar page: one query for every entry.
  findByEntries(entryIds: readonly string[], db: Db = this.prisma) {
    return db.workoutLog.findMany({
      where: { calendarEntryId: { in: [...entryIds] } },
      select: STATE_SELECT,
    });
  }

  // Started logs that no calendar entry shows: their entry was moved or deleted before they arrived (ADR 0016 §5).
  listUnscheduled(linkId: string, range: { from: Date; to: Date }, db: Db = this.prisma): Promise<LogStateRow[]> {
    return db.workoutLog.findMany({
      where: { linkId, calendarEntryId: null, date: { gte: range.from, lte: range.to }, sets: { some: {} } },
      select: STATE_SELECT,
      orderBy: [{ date: 'asc' }, { startedAt: 'asc' }],
    });
  }

  // Distinct dates of the client's completed logs in [from, to]: the streak counts days, not logs.
  async completedDates(clientId: string, from: Date, to: Date, db: Db = this.prisma): Promise<Date[]> {
    const rows = await db.workoutLog.findMany({
      where: { clientId, status: 'completed', date: { gte: from, lte: to } },
      select: { date: true },
      distinct: ['date'],
    });
    return rows.map((row) => row.date);
  }

  listLogsOfClient(clientId: string, db: Db = this.prisma) {
    return db.workoutLog.findMany({ where: { clientId }, include: WITH_SETS, orderBy: [{ date: 'asc' }, { startedAt: 'asc' }] });
  }

  // Every completed log of the client in record order (date, then completion), optionally of one link only.
  listCompletedHistory(clientId: string, linkId: string | null, db: Db = this.prisma): Promise<HistoryRow[]> {
    return db.workoutLog.findMany({
      where: { clientId, status: 'completed', ...(linkId === null ? {} : { linkId }) },
      select: COMPLETED_SELECT,
      orderBy: [{ date: 'asc' }, { completedAt: 'asc' }, { id: 'asc' }],
    });
  }

  // The newest completed logs before this one (earlier date, or the same date and completed before it started); optionally of one link.
  listCompletedBefore(log: Pick<WorkoutLogRow, 'id' | 'clientId' | 'date' | 'startedAt'>, linkId: string | null, take: number, db: Db = this.prisma): Promise<HistoryRow[]> {
    return db.workoutLog.findMany({
      where: {
        clientId: log.clientId,
        status: 'completed',
        id: { not: log.id },
        ...(linkId === null ? {} : { linkId }),
        OR: [{ date: { lt: log.date } }, { date: log.date, completedAt: { lt: log.startedAt } }],
      },
      select: COMPLETED_SELECT,
      orderBy: [{ date: 'desc' }, { completedAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  // Completed logs of the client dated within [from, to], oldest first; optionally of one link only (what its coach may see).
  listCompletedInRange(clientId: string, from: Date, to: Date, linkId: string | null = null, db: Db = this.prisma): Promise<HistoryRow[]> {
    return db.workoutLog.findMany({
      where: { clientId, status: 'completed', date: { gte: from, lte: to }, ...(linkId === null ? {} : { linkId }) },
      select: COMPLETED_SELECT,
      orderBy: [{ date: 'asc' }, { completedAt: 'asc' }, { id: 'asc' }],
    });
  }

  createLog(tx: Db, data: NewWorkoutLog) {
    return tx.workoutLog.create({
      data: { ...data, workout: data.workout as Prisma.InputJsonValue, status: 'in_progress' },
      include: WITH_SETS,
    });
  }

  findSet(setId: string, db: Db = this.prisma) {
    return db.setLog.findUnique({ where: { id: setId }, select: { logId: true } });
  }

  // The set id is the identity: a repeated write with the same id replaces the values, never adds a row.
  upsertSet(tx: Db, logId: string, setId: string, set: PutSetLogRequest, loggedAt: Date) {
    const values = { exerciseKey: set.exerciseKey, setIndex: set.setIndex, reps: set.reps, weightKg: set.weightKg, loggedAt };
    return tx.setLog.upsert({ where: { id: setId }, create: { id: setId, logId, ...values }, update: values });
  }

  async deleteSet(tx: Db, logId: string, setId: string): Promise<number> {
    const { count } = await tx.setLog.deleteMany({ where: { id: setId, logId } });
    return count;
  }

  // Completes logs of days up to lastDate at the time of their last set, with an empty report. Logs without sets stay.
  completeUnfinished(lastDate: LocalDate, now: Date): Promise<number> {
    return this.prisma.$executeRaw`
      UPDATE "WorkoutLog" AS log
      SET "status" = 'completed', "completedAt" = last_set."at", "updatedAt" = ${now}
      FROM (
        SELECT "SetLog"."logId", GREATEST(MAX("SetLog"."loggedAt"), MIN(open."startedAt")) AS "at"
        FROM "SetLog" JOIN "WorkoutLog" AS open ON open."id" = "SetLog"."logId"
        WHERE open."status" = 'in_progress' AND open."date" <= ${lastDate}::date
        GROUP BY "SetLog"."logId"
      ) AS last_set
      WHERE log."id" = last_set."logId" AND log."status" = 'in_progress'`;
  }

  // Guarded by status: a log completed concurrently is not completed twice.
  async complete(tx: Db, logId: string, report: CompleteWorkoutLogRequest, completedAt: Date): Promise<number> {
    const { count } = await tx.workoutLog.updateMany({
      where: { id: logId, status: 'in_progress' },
      data: { status: 'completed', completedAt, rpe: report.rpe, wellbeing: report.wellbeing, comment: report.comment },
    });
    return count;
  }
}
