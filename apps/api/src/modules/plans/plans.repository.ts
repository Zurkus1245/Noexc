import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma, type PlanVersion } from '../../generated/prisma/client';
import type { PlanContent } from '@noexcuse/contracts';
import { type PlanOwner, ownerWhere } from './plan-owner';

export type Db = Prisma.TransactionClient;

export type DateRange = { from: Date; to: Date };

// The latest version of one owner, the columns every plan read needs.
export type PlanVersionHead = Pick<PlanVersion, 'linkId' | 'clientId' | 'version' | 'content' | 'createdAt'>;

// Owns PlanVersion and CalendarEntry. Link rows belong to coaching and are never read or written here.
// Link locks are taken by coaching's AccessPolicy: every writer runs under them.
@Injectable()
export class PlansRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work);
  }

  currentVersion(owner: PlanOwner, db: Db = this.prisma) {
    return db.planVersion.findFirst({ where: ownerWhere(owner), orderBy: { version: 'desc' } });
  }

  // One statement per owner kind: the highest version of each link, and of each client's own plan.
  async currentVersions(owners: readonly PlanOwner[], db: Db = this.prisma): Promise<PlanVersionHead[]> {
    const linkIds = owners.flatMap((owner) => ('linkId' in owner ? [owner.linkId] : []));
    const clientIds = owners.flatMap((owner) => ('clientId' in owner ? [owner.clientId] : []));
    const [linked, own] = await Promise.all([this.latestLinkVersions(linkIds, db), this.latestOwnVersions(clientIds, db)]);
    return [...linked, ...own];
  }

  findVersion(owner: PlanOwner, version: number, db: Db = this.prisma) {
    return db.planVersion.findFirst({ where: { ...ownerWhere(owner), version } });
  }

  // Keyset on version: versions are unique per owner and dense, so "below the last seen version" is a total order.
  listVersions(owner: PlanOwner, before: number | null, take: number, db: Db = this.prisma) {
    return db.planVersion.findMany({
      where: { ...ownerWhere(owner), ...(before === null ? {} : { version: { lt: before } }) },
      orderBy: { version: 'desc' },
      select: { version: true, createdAt: true },
      take,
    });
  }

  // Unique (owner, version) is the race guard: a concurrent writer with the same base version fails here.
  insertVersion(tx: Db, data: { owner: PlanOwner; version: number; content: PlanContent; createdById: string }) {
    const { owner, ...fields } = data;
    return tx.planVersion.create({
      data: { ...ownerWhere(owner), ...fields, content: fields.content as Prisma.InputJsonValue },
    });
  }

  // Distinct keys referenced by the owner's entries from the cutoff on: the plan may not drop them.
  // Past entries do not pin the plan for a coach link; the client's own week keeps its workouts from Monday on.
  async workoutKeysFrom(owner: PlanOwner, from: Date, tx: Db): Promise<string[]> {
    const rows = await tx.calendarEntry.findMany({
      where: { ...ownerWhere(owner), date: { gte: from } },
      distinct: ['workoutKey'],
      select: { workoutKey: true },
    });
    return rows.map((row) => row.workoutKey);
  }

  findEntry(entryId: string, db: Db = this.prisma) {
    return db.calendarEntry.findUnique({ where: { id: entryId } });
  }

  findEntriesByIds(entryIds: readonly string[], db: Db = this.prisma) {
    return db.calendarEntry.findMany({ where: { id: { in: [...entryIds] } } });
  }

  findEntryOfOwner(entryId: string, owner: PlanOwner, db: Db = this.prisma) {
    return db.calendarEntry.findFirst({ where: { id: entryId, ...ownerWhere(owner) } });
  }

  findOwnEntryOnDate(clientId: string, date: Date, db: Db = this.prisma) {
    return db.calendarEntry.findFirst({ where: { ...ownerWhere({ clientId }), date } });
  }

  listEntriesOfOwner(owner: PlanOwner, range: DateRange, db: Db = this.prisma) {
    return db.calendarEntry.findMany({
      where: { ...ownerWhere(owner), date: { gte: range.from, lte: range.to } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
  }

  // Own rows of a client's own entries on the given dates; the client's coach entries are not in the result.
  listOwnEntriesOnDates(clientId: string, dates: readonly Date[], db: Db = this.prisma) {
    return db.calendarEntry.findMany({ where: { ...ownerWhere({ clientId }), date: { in: [...dates] } } });
  }

  // range is omitted for the account export, which takes every entry of the client.
  listEntriesOfClient(clientId: string, range: DateRange | null, db: Db = this.prisma) {
    return db.calendarEntry.findMany({
      where: { clientId, ...(range === null ? {} : { date: { gte: range.from, lte: range.to } }) },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
  }

  createEntry(tx: Db, data: { id: string; linkId: string | null; clientId: string; date: Date; workoutKey: string }) {
    return tx.calendarEntry.create({ data });
  }

  // Count-based: an entry deleted concurrently is reported as not found, not as a server error.
  async moveEntry(tx: Db, entryId: string, owner: PlanOwner, date: Date): Promise<number> {
    const { count } = await tx.calendarEntry.updateMany({ where: { id: entryId, ...ownerWhere(owner) }, data: { date } });
    return count;
  }

  // Count-based: a concurrent delete of the same entry is reported as not found, not as success.
  async deleteEntry(entryId: string, owner: PlanOwner, db: Db = this.prisma): Promise<number> {
    const { count } = await db.calendarEntry.deleteMany({ where: { id: entryId, ...ownerWhere(owner) } });
    return count;
  }

  // Unlogged own entries of the dates: a logged entry is history and is never removed (its log would lose the link).
  async deleteOwnEntriesOnDates(clientId: string, dates: readonly Date[], tx: Db): Promise<void> {
    await tx.calendarEntry.deleteMany({
      where: { ...ownerWhere({ clientId }), date: { in: [...dates] }, workoutLog: { is: null } },
    });
  }

  // Entries dated on or after each link's cutoff date; one statement for all links of an account.
  async listFutureEntryIds(tx: Db, cutoffs: readonly { linkId: string; from: Date }[]): Promise<string[]> {
    if (cutoffs.length === 0) return [];
    const rows = await tx.calendarEntry.findMany({
      where: { OR: cutoffs.map((cutoff) => ({ linkId: cutoff.linkId, date: { gte: cutoff.from } })) },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async deleteEntries(tx: Db, entryIds: readonly string[]): Promise<void> {
    if (entryIds.length === 0) return;
    await tx.calendarEntry.deleteMany({ where: { id: { in: [...entryIds] } } });
  }

  // Health data of a deleted client: the plan versions of the client's own plan and of every link they were party to,
  // and every calendar entry of the client.
  async deleteClientData(tx: Db, clientId: string): Promise<void> {
    await tx.planVersion.deleteMany({ where: { OR: [{ clientId }, { link: { is: { clientId } } }] } });
    await tx.calendarEntry.deleteMany({ where: { clientId } });
  }

  // Links (of the given cutoffs) that have an entry dated on or after their cutoff: one statement.
  async linksWithEntryFrom(cutoffs: readonly { linkId: string; from: Date }[]): Promise<Set<string>> {
    if (cutoffs.length === 0) return new Set();
    const rows = await this.prisma.$queryRaw<{ linkId: string }[]>`
      SELECT DISTINCT e."linkId"
      FROM "CalendarEntry" e
      JOIN (VALUES ${cutoffValues(cutoffs)}) AS c("linkId", "from")
        ON e."linkId" = c."linkId" AND e."date" >= c."from"`;
    return new Set(rows.map((row) => row.linkId));
  }

  // The latest entry dated before each link's cutoff (the last finished assigned day): one statement.
  latestEntriesBefore(cutoffs: readonly { linkId: string; from: Date }[]) {
    if (cutoffs.length === 0) return Promise.resolve([]);
    return this.prisma.$queryRaw<{ id: string; linkId: string; date: Date }[]>`
      SELECT DISTINCT ON (e."linkId") e."id", e."linkId", e."date"
      FROM "CalendarEntry" e
      JOIN (VALUES ${cutoffValues(cutoffs)}) AS c("linkId", "from")
        ON e."linkId" = c."linkId" AND e."date" < c."from"
      ORDER BY e."linkId", e."date" DESC, e."createdAt" DESC`;
  }

  private async latestLinkVersions(linkIds: readonly string[], db: Db): Promise<PlanVersionHead[]> {
    if (linkIds.length === 0) return [];
    return db.$queryRaw<PlanVersionHead[]>`
      SELECT DISTINCT ON ("linkId") "linkId", "clientId", "version", "content", "createdAt"
      FROM "PlanVersion"
      WHERE "linkId" IN (${Prisma.join(linkIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "linkId", "version" DESC`;
  }

  private async latestOwnVersions(clientIds: readonly string[], db: Db): Promise<PlanVersionHead[]> {
    if (clientIds.length === 0) return [];
    return db.$queryRaw<PlanVersionHead[]>`
      SELECT DISTINCT ON ("clientId") "linkId", "clientId", "version", "content", "createdAt"
      FROM "PlanVersion"
      WHERE "linkId" IS NULL AND "clientId" IN (${Prisma.join(clientIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "clientId", "version" DESC`;
  }
}

// Per-link cutoff dates as a VALUES list, bound as parameters.
function cutoffValues(cutoffs: readonly { linkId: string; from: Date }[]) {
  return Prisma.join(cutoffs.map((cutoff) => Prisma.sql`(${cutoff.linkId}::uuid, ${cutoff.from}::date)`));
}
