import { Inject, Injectable } from '@nestjs/common';
import type {
  AccountExport,
  CalendarRangeQuery,
  ClientNutritionResponse,
  CoachNutritionResponse,
  LocalDate,
  NutritionDay,
  NutritionDayValues,
  NutritionTarget,
  NutritionTargetContent,
  PutNutritionTargetRequest,
  PutOwnNutritionTargetRequest,
  User,
} from '@noexcuse/contracts';
import { linkWindowStart, macroKcal, todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { assertRole } from '../../common/request/assert-role';
import { assertNotFuture, laterDate } from '../../common/request/record-date';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import { type AppConfig, CONFIG } from '../../config/config';
import { AccessPolicy } from '../coaching';
import { FoodsService } from '../foods/foods.service';
import { ProgressService } from '../progress/progress.service';
import { SurveyService } from '../survey/survey.service';
import { toDbDate } from '../../common/prisma/db-date';
import { toAutoTarget, toNutritionDay, toOwnTarget, toTarget } from './nutrition.mapper';
import { NutritionRepository } from './nutrition.repository';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const BAD_REQUEST_STATUS = 400;
const EMPTY_VERSION = 0;

// A link as the client sees it (from coaching): only open links carry a current target.
export type OwnLink = { id: string; clientId: string | null; status: string };

// Coach target per link (versioned, like plans) and the client's own daily intake. The coach reads intake only
// through AccessPolicy and only from the start of the current link (data minimization, 152-FZ).
@Injectable()
export class NutritionService {
  private readonly minKcalWarning: number | null;

  constructor(
    private readonly repo: NutritionRepository,
    private readonly access: AccessPolicy,
    private readonly foods: FoodsService,
    private readonly survey: SurveyService,
    private readonly progress: ProgressService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) config: AppConfig,
  ) {
    this.minKcalWarning = config.nutritionMinKcal;
  }

  async getForCoach(coach: User, clientId: string, range: CalendarRangeQuery): Promise<CoachNutritionResponse> {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
    const from = laterDate(range.from, linkWindowStart(link.createdAt, link.client.timezone));
    // A window that starts after the range ends leaves nothing to read (ISO dates compare as strings).
    const empty = from > range.to;
    const [target, days, entries] = await Promise.all([
      this.repo.currentTarget(link.id),
      empty ? Promise.resolve([]) : this.repo.listDays(clientId, { from: toDbDate(from), to: toDbDate(range.to) }),
      empty ? Promise.resolve([]) : this.foods.entriesInRange(clientId, from, range.to),
    ]);
    return { target: toTarget(link.id, clientId, target, this.minKcalWarning), days: days.map(toNutritionDay), entries };
  }

  async putTarget(coach: User, clientId: string, body: PutNutritionTargetRequest): Promise<NutritionTarget> {
    assertRole(coach, 'coach');
    assertKcalFromMacros(body.content);
    try {
      return await this.repo.transaction(async (tx) => {
        const link = await this.access.assertClientAccessLocked(tx, { id: coach.id, role: 'coach' }, clientId, 'health');
        const current = (await this.repo.currentTarget(link.id, tx))?.version ?? EMPTY_VERSION;
        if (body.baseVersion !== current) throw versionConflict();
        const row = await this.repo.insertTarget(tx, {
          linkId: link.id,
          clientId,
          version: current + 1,
          content: body.content,
          createdById: coach.id,
        });
        return toTarget(link.id, clientId, row, this.minKcalWarning);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw versionConflict();
      throw error;
    }
  }

  async getForClient(client: User, range: CalendarRangeQuery, links: readonly OwnLink[]): Promise<ClientNutritionResponse> {
    assertRole(client, 'client');
    const open = links.filter((link) => link.status !== 'ended');
    const [targets, own, days, entries, survey, weightKg] = await Promise.all([
      this.repo.currentTargets(open.map((link) => link.id)),
      this.repo.ownTarget(client.id),
      this.repo.listDays(client.id, { from: toDbDate(range.from), to: toDbDate(range.to) }),
      this.foods.entriesInRange(client.id, range.from, range.to),
      this.survey.ownSurvey(client.id),
      this.progress.latestWeightKg(client.id),
    ]);
    const byLink = new Map(targets.map((row) => [row.linkId, row]));
    return {
      targets: open.map((link) => toTarget(link.id, client.id, byLink.get(link.id) ?? null, this.minKcalWarning)),
      autoTarget: toAutoTarget(survey, weightKg, todayInTimeZone(client.timezone, this.clock.now()), this.minKcalWarning),
      ownTarget: toOwnTarget(own),
      days: days.map(toNutritionDay),
      entries,
      minKcalWarning: this.minKcalWarning,
    };
  }

  // The client's own macros instead of the automatic norm; health data, so the health consent is required (152-FZ art. 10).
  async putOwnTarget(client: User, body: PutOwnNutritionTargetRequest): Promise<PutOwnNutritionTargetRequest> {
    assertRole(client, 'client');
    if (body.content !== null) assertKcalFromMacros(body.content);
    await this.access.assertOwnHealthConsent(client.id);
    if (body.content === null) {
      await this.repo.deleteOwnTarget(client.id);
      return { content: null };
    }
    return { content: toOwnTarget(await this.repo.upsertOwnTarget(client.id, body.content)) };
  }

  async putDay(client: User, date: LocalDate, values: NutritionDayValues): Promise<NutritionDay> {
    await this.assertClientWritable(client, date);
    return toNutritionDay(await this.repo.upsertDay(client.id, toDbDate(date), values));
  }

  async deleteDay(client: User, date: LocalDate): Promise<void> {
    await this.assertClientWritable(client, date);
    if ((await this.repo.deleteDay(client.id, toDbDate(date))) === 0) throw notFound();
  }

  async exportClientData(
    clientId: string,
    links: readonly OwnLink[],
  ): Promise<Pick<AccountExport, 'nutritionTargets' | 'ownNutritionTarget' | 'nutritionDays'>> {
    const own = new Set(links.filter((link) => link.clientId === clientId).map((link) => link.id));
    const [targets, ownTarget, days] = await Promise.all([
      this.repo.listTargetsOfClient(clientId),
      this.repo.ownTarget(clientId),
      this.repo.listDays(clientId, null),
    ]);
    return {
      ownNutritionTarget: toOwnTarget(ownTarget),
      nutritionTargets: targets.filter((row) => own.has(row.linkId)).map((row) => toTarget(row.linkId, clientId, row, this.minKcalWarning)),
      nutritionDays: days.map(toNutritionDay),
    };
  }

  private async assertClientWritable(client: User, date: LocalDate): Promise<void> {
    assertRole(client, 'client');
    assertNotFuture(date, client.timezone, this.clock.now());
    await this.access.assertOwnHealthConsent(client.id);
  }
}

function versionConflict(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'VERSION_CONFLICT', 'The nutrition target changed since it was loaded; reload and retry');
}

function notFound(): ApiError {
  return new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
}

// A target's kcal is derived from its macros (4P + 4C + 9F); a request with other kcal is rejected.
function assertKcalFromMacros(content: NutritionTargetContent): void {
  if (content.kcal === macroKcal(content)) return;
  throw new ApiError(BAD_REQUEST_STATUS, 'VALIDATION_FAILED', 'Request validation failed', [
    { path: 'content.kcal', message: 'must equal 4 × protein + 4 × carbs + 9 × fat' },
  ]);
}
