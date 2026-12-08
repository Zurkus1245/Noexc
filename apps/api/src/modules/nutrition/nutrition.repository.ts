import { Injectable } from '@nestjs/common';
import type { NutritionDayValues, NutritionTargetContent } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma, type NutritionTargetVersion } from '../../generated/prisma/client';

export type Db = Prisma.TransactionClient;
export type DateRange = { from: Date; to: Date };
export type TargetHead = Pick<NutritionTargetVersion, 'linkId' | 'version' | 'content' | 'createdAt'>;

// Owns NutritionTargetVersion, OwnNutritionTarget and NutritionDay. Links belong to coaching; locks are taken by AccessPolicy.
@Injectable()
export class NutritionRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }

  currentTarget(linkId: string, db: Db = this.prisma) {
    return db.nutritionTargetVersion.findFirst({ where: { linkId }, orderBy: { version: 'desc' } });
  }

  // The highest version of each link in one statement.
  async currentTargets(linkIds: readonly string[]): Promise<TargetHead[]> {
    if (linkIds.length === 0) return [];
    return this.prisma.$queryRaw<TargetHead[]>`
      SELECT DISTINCT ON ("linkId") "linkId", "version", "content", "createdAt"
      FROM "NutritionTargetVersion"
      WHERE "linkId" IN (${Prisma.join(linkIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "linkId", "version" DESC`;
  }

  // Unique (linkId, version) is the race guard behind the link lock.
  insertTarget(tx: Db, data: { linkId: string; clientId: string; version: number; content: NutritionTargetContent; createdById: string }) {
    return tx.nutritionTargetVersion.create({ data: { ...data, content: data.content as Prisma.InputJsonValue } });
  }

  listDays(clientId: string, range: DateRange | null) {
    return this.prisma.nutritionDay.findMany({
      where: { clientId, ...(range === null ? {} : { date: { gte: range.from, lte: range.to } }) },
      orderBy: { date: 'asc' },
    });
  }

  // The date is the record's identity: a repeated save of a day replaces it.
  upsertDay(clientId: string, date: Date, values: NutritionDayValues) {
    return this.prisma.nutritionDay.upsert({
      where: { clientId_date: { clientId, date } },
      create: { clientId, date, ...values },
      update: values,
    });
  }

  async deleteDay(clientId: string, date: Date): Promise<number> {
    const { count } = await this.prisma.nutritionDay.deleteMany({ where: { clientId, date } });
    return count;
  }

  ownTarget(clientId: string) {
    return this.prisma.ownNutritionTarget.findUnique({ where: { clientId } });
  }

  // One row per client: a repeated save replaces it.
  upsertOwnTarget(clientId: string, content: NutritionTargetContent) {
    const json = content as Prisma.InputJsonValue;
    return this.prisma.ownNutritionTarget.upsert({ where: { clientId }, create: { clientId, content: json }, update: { content: json } });
  }

  async deleteOwnTarget(clientId: string): Promise<void> {
    await this.prisma.ownNutritionTarget.deleteMany({ where: { clientId } });
  }

  listTargetsOfClient(clientId: string) {
    return this.prisma.nutritionTargetVersion.findMany({ where: { clientId }, orderBy: [{ linkId: 'asc' }, { version: 'desc' }] });
  }
}
