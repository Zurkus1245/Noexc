import { Inject, Injectable } from '@nestjs/common';
import type {
  AccountExport,
  CreateFoodEntryRequest,
  CreateUserFoodRequest,
  FoodEntry,
  FoodItem,
  FoodSearchQuery,
  FoodSearchResponse,
  LocalDate,
  User,
  UserFoodsResponse,
} from '@noexcuse/contracts';
import { normalizeSearchName } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { toDbDate } from '../../common/prisma/db-date';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import { assertRole } from '../../common/request/assert-role';
import { assertNotFuture } from '../../common/request/record-date';
import { AccessPolicy } from '../coaching';
import { toFoodEntry, toFoodItem, valuesOf } from './foods.mapper';
import { FoodsRepository } from './foods.repository';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

// The food database (ADR 0011): search across base foods, Russian products and the client's own foods, and the food
// log, whose entries are snapshots. Reference tables are not personal data; user foods and entries are health data.
@Injectable()
export class FoodsService {
  constructor(
    private readonly repo: FoodsRepository,
    private readonly access: AccessPolicy,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  // Own foods first, then base foods, then products; each source is ranked by the database, then cut to the limit.
  async search(client: User, query: FoodSearchQuery): Promise<FoodSearchResponse> {
    assertRole(client, 'client');
    const term = normalizeSearchName(query.q);
    const [own, generic, off] = await Promise.all([
      this.repo.searchUserFoods(client.id, term, query.limit),
      this.repo.searchGeneric(term, query.limit),
      this.repo.searchOff(term, query.limit),
    ]);
    const items = [
      ...own.map((row) => toFoodItem('user', row)),
      ...generic.map((row) => toFoodItem('generic', row)),
      ...off.map((row) => toFoodItem('off', row)),
    ];
    return { items: items.slice(0, query.limit) };
  }

  async byBarcode(client: User, barcode: string): Promise<FoodItem> {
    assertRole(client, 'client');
    const row = await this.repo.findOff(barcode);
    if (row === null) throw notFound();
    return toFoodItem('off', { ...row, id: row.barcode });
  }

  async listOwnFoods(client: User): Promise<UserFoodsResponse> {
    assertRole(client, 'client');
    const rows = await this.repo.listUserFoods(client.id, false);
    return { items: rows.map((row) => toFoodItem('user', { ...row, brand: null, kcalMismatch: false })) };
  }

  // The client-generated id is the food's identity: a retry of the same food answers with it; another owner's id is 404.
  async createOwnFood(client: User, body: CreateUserFoodRequest): Promise<FoodItem> {
    await this.assertWritable(client);
    const existing = await this.repo.findUserFoodById(body.id);
    if (existing !== null && existing.clientId !== client.id) throw idConflict();
    try {
      const row =
        existing === null
          ? await this.repo.createUserFood({ id: body.id, clientId: client.id, name: body.name, searchName: normalizeSearchName(body.name), values: body.values })
          : await this.repo.findUserFood(body.id, client.id);
      if (row === null) throw notFound();
      return toFoodItem('user', { ...row, brand: null, kcalMismatch: false });
    } catch (error) {
      if (isUniqueViolation(error)) throw idConflict();
      throw error;
    }
  }

  async archiveOwnFood(client: User, id: string): Promise<void> {
    await this.assertWritable(client);
    if ((await this.repo.archiveUserFood(id, client.id, this.clock.now())) === 0) throw notFound();
  }

  async createEntry(client: User, body: CreateFoodEntryRequest): Promise<FoodEntry> {
    await this.assertWritable(client);
    assertNotFuture(body.date, client.timezone, this.clock.now());
    const existing = await this.repo.findEntry(body.id);
    if (existing !== null) {
      if (existing.clientId !== client.id) throw idConflict();
      return toFoodEntry(existing);
    }
    const food = await this.resolveFood(client, body.source, body.foodId);
    try {
      const row = await this.repo.createEntry({
        id: body.id,
        clientId: client.id,
        date: toDbDate(body.date),
        source: body.source,
        foodId: body.foodId,
        name: food.name,
        brand: food.brand,
        per100: food.values,
        grams: body.grams,
        meal: body.meal ?? null,
      });
      return toFoodEntry(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw idConflict();
      throw error;
    }
  }

  async deleteEntry(client: User, id: string): Promise<void> {
    await this.assertWritable(client);
    if ((await this.repo.deleteEntry(id, client.id)) === 0) throw notFound();
  }

  // For nutrition: the client's entries in a date range (the caller applies the coach's link window).
  async entriesInRange(clientId: string, from: LocalDate, to: LocalDate): Promise<FoodEntry[]> {
    const rows = await this.repo.listEntries(clientId, { from: toDbDate(from), to: toDbDate(to) });
    return rows.map(toFoodEntry);
  }

  async exportClientData(clientId: string): Promise<Pick<AccountExport, 'userFoods' | 'foodEntries'>> {
    const [foods, entries] = await Promise.all([this.repo.listUserFoods(clientId, true), this.repo.listEntries(clientId, null)]);
    return {
      userFoods: foods.map((row) => toFoodItem('user', { ...row, brand: null, kcalMismatch: false })),
      foodEntries: entries.map(toFoodEntry),
    };
  }

  // Archived own foods can still be logged by id (an open search screen may hold one); foreign ones cannot.
  private async resolveFood(client: User, source: CreateFoodEntryRequest['source'], foodId: string) {
    if (source === 'user') {
      const row = await this.repo.findUserFood(foodId, client.id);
      if (row === null) throw notFound();
      return { name: row.name, brand: null, values: valuesOf(row) };
    }
    if (source === 'generic') {
      const row = await this.repo.findGeneric(foodId);
      if (row === null) throw notFound();
      return { name: row.nameRu, brand: null, values: valuesOf(row) };
    }
    const row = await this.repo.findOff(foodId);
    if (row === null) throw notFound();
    return { name: row.name, brand: row.brand, values: valuesOf(row) };
  }

  private async assertWritable(client: User): Promise<void> {
    assertRole(client, 'client');
    await this.access.assertOwnHealthConsent(client.id);
  }
}

function notFound(): ApiError {
  return new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
}

function idConflict(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'IDEMPOTENCY_CONFLICT', 'This id is already used');
}
