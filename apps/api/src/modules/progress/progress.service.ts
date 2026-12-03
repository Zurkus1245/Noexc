import { Inject, Injectable } from '@nestjs/common';
import {
  type AccountExport,
  type BodyEntriesPage,
  type BodyEntry,
  type BodyEntryValues,
  type ClientProgressResponse,
  type LocalDate,
  LocalDateSchema,
  type PageQuery,
  type User,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
import { linkWindowStart } from '@noexcuse/domain';
import { z } from 'zod';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { toDbDate } from '../../common/prisma/db-date';
import { assertRole } from '../../common/request/assert-role';
import { assertNotFuture } from '../../common/request/record-date';
import { AccessPolicy } from '../coaching';
import type { BodyEntry as BodyEntryRow } from '../../generated/prisma/client';
import { ProgressRepository } from './progress.repository';

const BAD_REQUEST_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const CursorSchema = z.object({ date: LocalDateSchema });

// Weight and measurements: written by the client only, read by the coach through AccessPolicy from the start of the
// current link. There is no coach write path at all (FR-PROG-003).
@Injectable()
export class ProgressService {
  constructor(
    private readonly repo: ProgressRepository,
    private readonly access: AccessPolicy,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async listOwn(client: User, query: PageQuery): Promise<BodyEntriesPage> {
    assertRole(client, 'client');
    return this.page(client.id, query, null);
  }

  async listForCoach(coach: User, clientId: string, query: PageQuery): Promise<BodyEntriesPage> {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
    return this.page(clientId, query, linkWindowStart(link.createdAt, link.client.timezone));
  }

  async putEntry(client: User, date: LocalDate, values: BodyEntryValues): Promise<BodyEntry> {
    await this.assertWritable(client, date);
    return toBodyEntry(await this.repo.upsertEntry(client.id, toDbDate(date), values));
  }

  async deleteEntry(client: User, date: LocalDate): Promise<void> {
    await this.assertWritable(client, date);
    if ((await this.repo.deleteEntry(client.id, toDbDate(date))) === 0) {
      throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    }
  }

  // FR-PROG-104: decided by the same rule the coach routes use, never guessed on the device.
  async getProgressState(client: User): Promise<ClientProgressResponse> {
    assertRole(client, 'client');
    return { coachSeesHealthData: await this.access.isHealthVisibleToAnyCoach(client.id) };
  }

  // The most recent weight of the client, whatever its date: the input of the automatic norm (ADR 0014).
  async latestWeightKg(clientId: string): Promise<number | null> {
    const row = await this.repo.latestWeight(clientId);
    return row?.weightKg?.toNumber() ?? null;
  }

  async exportClientData(clientId: string): Promise<Pick<AccountExport, 'bodyEntries'>> {
    return { bodyEntries: (await this.repo.listAll(clientId)).map(toBodyEntry) };
  }

  private async page(clientId: string, query: PageQuery, notBefore: LocalDate | null): Promise<BodyEntriesPage> {
    const before = query.cursor === undefined ? null : toDbDate(decodeCursor(query.cursor));
    // One row past the limit answers "is there a next page" without a count query.
    const rows = await this.repo.listEntries(clientId, {
      before,
      notBefore: notBefore === null ? null : toDbDate(notBefore),
      take: query.limit + 1,
    });
    const items = rows.slice(0, query.limit).map(toBodyEntry);
    const last = items.at(-1);
    return { items, nextCursor: rows.length > query.limit && last !== undefined ? encodeCursor(last.date) : null };
  }

  private async assertWritable(client: User, date: LocalDate): Promise<void> {
    assertRole(client, 'client');
    assertNotFuture(date, client.timezone, this.clock.now());
    await this.access.assertOwnHealthConsent(client.id);
  }
}

const toNumber = (value: { toNumber(): number } | null): number | null => (value === null ? null : value.toNumber());

function toBodyEntry(row: BodyEntryRow): BodyEntry {
  return {
    date: utcMsToLocalDate(row.date.getTime()),
    weightKg: toNumber(row.weightKg),
    waistCm: toNumber(row.waistCm),
    chestCm: toNumber(row.chestCm),
    hipsCm: toNumber(row.hipsCm),
    bicepsCm: toNumber(row.bicepsCm),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Opaque to clients: the date of the last returned entry.
const encodeCursor = (date: LocalDate): string => Buffer.from(JSON.stringify({ date })).toString('base64url');

function decodeCursor(raw: string): LocalDate {
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    payload = undefined;
  }
  const parsed = CursorSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(BAD_REQUEST_STATUS, 'VALIDATION_FAILED', 'Invalid cursor', [{ path: 'cursor', message: 'invalid' }]);
  }
  return parsed.data.date;
}
