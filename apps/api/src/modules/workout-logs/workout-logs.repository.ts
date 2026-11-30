import { Injectable } from '@nestjs/common';
import type { CompleteWorkoutLogRequest, PutSetLogRequest, Workout } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';

export type Db = Prisma.TransactionClient;

const WITH_SETS = { sets: { orderBy: [{ loggedAt: 'asc' }, { id: 'asc' }] } } as const satisfies Prisma.WorkoutLogInclude;

export type WorkoutLogRow = Prisma.WorkoutLogGetPayload<{ include: typeof WITH_SETS }>;

export type NewWorkoutLog = {
  id: string;
  linkId: string;
  clientId: string;
  calendarEntryId: string;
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

  // The day-status read for a calendar page: only what the status needs, one query for every entry.
  findByEntries(entryIds: readonly string[], db: Db = this.prisma) {
    return db.workoutLog.findMany({
      where: { calendarEntryId: { in: [...entryIds] } },
      select: {
        id: true,
        calendarEntryId: true,
        status: true,
        workout: true,
        sets: { select: { exerciseKey: true, setIndex: true } },
      },
    });
  }

  listLogsOfClient(clientId: string, db: Db = this.prisma) {
    return db.workoutLog.findMany({ where: { clientId }, include: WITH_SETS, orderBy: [{ date: 'asc' }, { startedAt: 'asc' }] });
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

  // Guarded by status: a log completed concurrently is not completed twice.
  async complete(tx: Db, logId: string, report: CompleteWorkoutLogRequest, completedAt: Date): Promise<number> {
    const { count } = await tx.workoutLog.updateMany({
      where: { id: logId, status: 'in_progress' },
      data: { status: 'completed', completedAt, rpe: report.rpe, wellbeing: report.wellbeing, comment: report.comment },
    });
    return count;
  }
}
