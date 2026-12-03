import { Injectable } from '@nestjs/common';
import type { FoodTotals } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import { type FoodSource, type Meal, Prisma } from '../../generated/prisma/client';

export type DateRange = { from: Date; to: Date };

// The same row shape for all three sources, so search can rank them together.
export type FoodRow = {
  id: string;
  name: string;
  brand: string | null;
  kcal: Prisma.Decimal;
  proteinG: Prisma.Decimal;
  fatG: Prisma.Decimal;
  carbsG: Prisma.Decimal;
  kcalMismatch: boolean;
};

export type SnapshotData = {
  id: string;
  clientId: string;
  date: Date;
  source: FoodSource;
  foodId: string;
  name: string;
  brand: string | null;
  per100: FoodTotals;
  grams: number;
  meal: Meal | null;
};

// Typo tolerance compares the query with the best-matching part of a name (word similarity), so a typo in one word of
// a long name still matches; plain similarity over the whole name misses it.
const WORD_SIMILARITY_THRESHOLD = 0.4;

// Owns GenericFood, OffProduct, UserFood and FoodEntry. Search is substring plus trigram word similarity over the
// normalized name; each source is ranked on its own and merged in the service.
@Injectable()
export class FoodsRepository {
  constructor(private readonly prisma: PrismaService) {}

  searchUserFoods(clientId: string, term: string, take: number) {
    return this.rankedSearch(
      Prisma.sql`SELECT "id", "name", NULL AS "brand", "kcal", "proteinG", "fatG", "carbsG", false AS "kcalMismatch", "searchName"
        FROM "UserFood" WHERE "clientId" = ${clientId}::uuid AND "archivedAt" IS NULL`,
      term,
      take,
    );
  }

  searchGeneric(term: string, take: number) {
    return this.rankedSearch(
      Prisma.sql`SELECT "id"::text, "nameRu" AS "name", NULL AS "brand", "kcal", "proteinG", "fatG", "carbsG", "kcalMismatch", "searchName"
        FROM "GenericFood"`,
      term,
      take,
    );
  }

  searchOff(term: string, take: number) {
    return this.rankedSearch(
      Prisma.sql`SELECT "barcode" AS "id", "name", "brand", "kcal", "proteinG", "fatG", "carbsG", "kcalMismatch", "searchName"
        FROM "OffProduct"`,
      term,
      take,
    );
  }

  // The threshold is set for this transaction only (set_config local), so `<%` keeps using the trigram index.
  private async rankedSearch(source: Prisma.Sql, term: string, take: number): Promise<FoodRow[]> {
    const [, rows] = await this.prisma.$transaction([
      this.prisma.$queryRaw`SELECT set_config('pg_trgm.word_similarity_threshold', ${String(WORD_SIMILARITY_THRESHOLD)}, true)`,
      this.prisma.$queryRaw<FoodRow[]>`
        SELECT "id", "name", "brand", "kcal", "proteinG", "fatG", "carbsG", "kcalMismatch"
        FROM (${source}) AS food
        WHERE "searchName" LIKE ${contains(term)} OR ${term} <% "searchName"
        ORDER BY ("searchName" LIKE ${startsWith(term)}) DESC, word_similarity(${term}, "searchName") DESC, "name"
        LIMIT ${take}`,
    ]);
    return rows;
  }

  findOff(barcode: string) {
    return this.prisma.offProduct.findUnique({ where: { barcode } });
  }

  findGeneric(id: string) {
    return this.prisma.genericFood.findUnique({ where: { id } });
  }

  findUserFood(id: string, clientId: string) {
    return this.prisma.userFood.findFirst({ where: { id, clientId } });
  }

  findUserFoodById(id: string) {
    return this.prisma.userFood.findUnique({ where: { id }, select: { clientId: true } });
  }

  listUserFoods(clientId: string, includeArchived: boolean) {
    return this.prisma.userFood.findMany({
      where: { clientId, ...(includeArchived ? {} : { archivedAt: null }) },
      orderBy: { createdAt: 'desc' },
    });
  }

  createUserFood(data: { id: string; clientId: string; name: string; searchName: string; values: FoodTotals }) {
    const { values, ...rest } = data;
    return this.prisma.userFood.create({ data: { ...rest, ...values } });
  }

  async archiveUserFood(id: string, clientId: string, at: Date): Promise<number> {
    const { count } = await this.prisma.userFood.updateMany({ where: { id, clientId, archivedAt: null }, data: { archivedAt: at } });
    return count;
  }

  findEntry(id: string) {
    return this.prisma.foodEntry.findUnique({ where: { id } });
  }

  createEntry(data: SnapshotData) {
    const { per100, ...rest } = data;
    return this.prisma.foodEntry.create({ data: { ...rest, ...per100 } });
  }

  async deleteEntry(id: string, clientId: string): Promise<number> {
    const { count } = await this.prisma.foodEntry.deleteMany({ where: { id, clientId } });
    return count;
  }

  listEntries(clientId: string, range: DateRange | null) {
    return this.prisma.foodEntry.findMany({
      where: { clientId, ...(range === null ? {} : { date: { gte: range.from, lte: range.to } }) },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
  }
}

// LIKE treats % and _ as wildcards: a query "%" must match a literal percent sign, not every row.
const escapeLike = (term: string): string => term.replace(/[\\%_]/g, '\\$&');
const contains = (term: string): string => `%${escapeLike(term)}%`;
const startsWith = (term: string): string => `${escapeLike(term)}%`;
