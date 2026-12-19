import { Inject, Injectable } from '@nestjs/common';
import {
  type AccountExport,
  type ClientLinksPage,
  type CoachClient,
  type CoachClientDetail,
  type ClientFlagResponse,
  type ClientStatus,
  type ConsentType,
  type CoachClientPage,
  type CoachClientsQuery,
  type CreateInviteResponse,
  type LocalDate,
  type PageQuery,
  RATE_LIMITS,
  RedeemInviteBodySchema,
  type TodayQueueItem,
  type TodayQueueResponse,
  type User,
} from '@noexcuse/contracts';
import {
  type LinkAction,
  type LinkActor,
  clientStatus,
  inviteExpiresAt,
  inviteState,
  missingRequiredForRedeem,
  normalizeSearchName,
  startOfWeek,
  todayInTimeZone,
  transitionLink as decideLinkTransition,
} from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { assertRole } from '../../common/request/assert-role';
import { isForeignKeyViolation, isUniqueViolation } from '../../common/prisma/prisma-errors';
import { parseOrThrow } from '../../common/validation/zod-validation.pipe';
import { RateLimiter } from '../../infra/rate-limit/rate-limiter.service';
import type { ConsentWithdrawalHook } from '../consent/consent-withdrawal';
import { ConsentService } from '../consent/consent.service';
import { profileRequired, SessionService } from '../auth/session/session.service';
import type { ClientListFilter, Db } from './coaching.repository';
import { CoachingRepository } from './coaching.repository';
import { AccessPolicy } from './access-policy.service';
import { ProductEvents } from '../../infra/product-events/product-events.service';
import { LINK_LIFECYCLE_HOOK, type LinkLifecycleHook } from './link-lifecycle';
import { CLIENT_ACTIVITY_READER, type ClientActivityReader } from './client-activity';
import { CLIENT_TRAINING_TIME_READER, type ClientTrainingTimeReader } from './client-training-time';
import { toClientLinkSummary, toClientSummary, toCoachClient, toExportedLink, toOwnInvite } from './coaching.mapper';
import { type LinkCursor, decodeCursor, encodeCursor } from './pagination';
import { KeyedHasher } from '../../common/hashing/keyed-hasher';
import { type InviteCodeGenerator, INVITE_CODE_GENERATOR } from './invite-code';

const BAD_REQUEST_STATUS = 400;
const FORBIDDEN_STATUS = 403;
const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
// Upper bound on batches one list request reads while skipping clients who withdrew coach_access.
export const MAX_LINK_SCAN_BATCHES = 5;

// Reasons that put a client into the Today queue, in display order (misses first). A flagged client with any other
// status sits after them.
const QUEUE_ORDER: readonly ClientStatus[] = ['missed', 'waiting_plan'];
const QUEUE_STATUSES: ReadonlySet<ClientStatus> = new Set(QUEUE_ORDER);
const queueRank = (status: ClientStatus): number => {
  const index = QUEUE_ORDER.indexOf(status);
  return index === -1 ? QUEUE_ORDER.length : index;
};
const byQueueOrder = (a: TodayQueueItem, b: TodayQueueItem): number =>
  queueRank(a.clientStatus) - queueRank(b.clientStatus) || a.displayName.localeCompare(b.displayName);

type OpenLinkRow = Awaited<ReturnType<CoachingRepository['listOpenLinksOfCoach']>>[number];

@Injectable()
export class CoachingService implements ConsentWithdrawalHook {
  constructor(
    private readonly repo: CoachingRepository,
    private readonly access: AccessPolicy,
    private readonly consents: ConsentService,
    private readonly session: SessionService,
    private readonly rateLimiter: RateLimiter,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(INVITE_CODE_GENERATOR) private readonly codes: InviteCodeGenerator,
    private readonly hasher: KeyedHasher,
    @Inject(LINK_LIFECYCLE_HOOK) private readonly lifecycle: LinkLifecycleHook,
    private readonly events: ProductEvents,
    @Inject(CLIENT_ACTIVITY_READER) private readonly activity: ClientActivityReader,
    @Inject(CLIENT_TRAINING_TIME_READER) private readonly trainingTimes: ClientTrainingTimeReader,
  ) {}

  async createInvite(coach: User): Promise<CreateInviteResponse> {
    assertRole(coach, 'coach');
    // ADR 0019: every coach access to client data starts from an invite, so this one gate covers all of it.
    if (coach.coachApproval !== 'approved') throw coachNotApproved();
    await this.rateLimiter.consume(`invite:create:${coach.id}`, RATE_LIMITS.createInvite);

    const code = this.codes.generate();
    const createdAt = this.clock.now();
    try {
      const invite = await this.repo.transaction(async (tx) => {
        const created = await this.repo.createInvite(tx, {
          coachId: coach.id,
          // Only the keyed hash is stored: a leaked database must not yield usable invite codes.
          codeHash: this.hasher.hash('invite-code', code),
          createdAt,
          expiresAt: inviteExpiresAt(createdAt),
        });
        await this.events.record(tx, { type: 'invite_created', userId: coach.id, linkId: null });
        return created;
      });
      return { id: invite.id, code, expiresAt: invite.expiresAt.toISOString() };
    } catch (error) {
      // The coach deleted their account after authenticating: the invite's foreign key refuses the insert.
      if (isForeignKeyViolation(error)) throw profileRequired();
      throw error;
    }
  }

  async revokeInvite(coach: User, inviteId: string): Promise<void> {
    assertRole(coach, 'coach');
    const invite = await this.repo.findOwnInvite(inviteId, coach.id);
    if (invite === null) throw notFound();
    if (invite.revokedAt === null) await this.repo.revokeInvite(inviteId, this.clock.now());
  }

  // The attempt is counted before the body is validated, so malformed guesses also spend the budget.
  async redeemInvite(client: User, body: unknown): Promise<CoachClient> {
    assertRole(client, 'client');
    await this.rateLimiter.consume(`invite:redeem:${client.id}`, RATE_LIMITS.redeemAttempt);
    const { code, consents } = parseOrThrow(RedeemInviteBodySchema, body);
    // Checked before the invite lookup: the answer must not depend on whether the code exists.
    if (missingRequiredForRedeem(consents).length > 0) throw consentRequired();
    const now = this.clock.now();

    try {
      return await this.repo.transaction(async (tx) => {
        const invite = await this.repo.lockInviteByCodeHash(tx, this.hasher.hash('invite-code', code));
        if (invite === null || inviteState(invite, now) !== 'valid') throw inviteInvalid();
        if ((await this.repo.findOpenLink(invite.coachId, client.id, tx)) !== null) throw linkExists();

        await this.repo.markInviteUsed(tx, invite.id, now);
        await this.consents.appendInTransaction(tx, client.id, consents, now);
        const link = await this.repo.createActiveLink(tx, invite.coachId, client.id);
        await this.events.record(tx, { type: 'invite_redeemed', userId: client.id, linkId: link.id });
        return toCoachClient(link);
      });
    } catch (error) {
      // The partial unique index catches two different invites from one coach redeemed concurrently.
      if (isUniqueViolation(error)) throw linkExists();
      // A party was deleted after it authenticated (account deletion raced this redeem): the foreign key refuses the write.
      if (isForeignKeyViolation(error)) throw profileRequired();
      throw error;
    }
  }

  async listClients(coach: User, query: CoachClientsQuery): Promise<CoachClientPage> {
    assertRole(coach, 'coach');
    const after = query.cursor === undefined ? null : decodeCursor(query.cursor);
    const filter = { status: query.status, nameKey: query.q === undefined ? undefined : normalizeSearchName(query.q) };
    const page = await this.visibleLinkPage(coach.id, after, query.limit, filter);
    const clients = await this.session.findPublicProfiles(presentIds(page.items.map((row) => row.clientId)));
    const statuses = await this.statusesOf(page.items, clients);
    return {
      items: page.items.flatMap((row) => {
        // The client deleted their account after the link was read; that deletion has already ended the link.
        const client = row.clientId === null ? undefined : clients.get(row.clientId);
        return client === undefined ? [] : [toClientSummary(row, client, statuses.get(row.id)?.clientStatus ?? null)];
      }),
      nextCursor: page.next === null ? null : encodeCursor(page.next),
    };
  }

  // "Today — who needs a reaction": every visible client with a miss, without a plan ahead, or with a flag; misses first.
  // Computed live on each request, so the answer is never a stale stored counter. A client whose training status the
  // coach may not see (health_data withdrawn) has no status to show, so the queue omits them even when flagged.
  async todayQueue(coach: User): Promise<TodayQueueResponse> {
    assertRole(coach, 'coach');
    const links = await this.access.filterVisibleLinks(coach.id, await this.repo.listAllOpenLinksOfCoach(coach.id));
    const clients = await this.session.findPublicProfiles(presentIds(links.map((row) => row.clientId)));
    const statuses = await this.statusesOf(links, clients);
    const items = links.flatMap((row) => {
      const client = row.clientId === null ? undefined : clients.get(row.clientId);
      const status = statuses.get(row.id);
      if (client === undefined || status === undefined) return [];
      if (!QUEUE_STATUSES.has(status.clientStatus) && row.flag === null) return [];
      return [
        {
          clientId: client.id,
          displayName: client.displayName,
          clientStatus: status.clientStatus,
          since: status.since,
          flag: row.flag,
          missedEntryId: status.missedEntryId,
          timezone: client.timezone,
        },
      ];
    });
    return { items: items.sort(byQueueOrder) };
  }

  // Coach-only note on a client's link. It names injuries, so it is health data: written and read only while the client's
  // health consent is valid, erased when the link ends (repository), and part of the client's export.
  async setClientFlag(coach: User, clientId: string, text: string | null): Promise<ClientFlagResponse> {
    assertRole(coach, 'coach');
    return this.repo.transaction(async (tx) => {
      const link = await this.access.assertClientAccessLocked(tx, { id: coach.id, role: 'coach' }, clientId, 'health');
      await this.repo.updateLink(tx, link.id, { flag: text });
      return { flag: text };
    });
  }

  // Client status per link, only for clients whose health data the coach may see (training status is health data).
  private async statusesOf(
    rows: readonly OpenLinkRow[],
    clients: ReadonlyMap<string, { id: string; timezone: string }>,
  ): Promise<Map<string, { clientStatus: ClientStatus; since: LocalDate | null; missedEntryId: string | null }>> {
    const healthVisible = await this.access.healthVisibleClients(presentIds(rows.map((row) => row.clientId)));
    const requests = rows.flatMap((row) => {
      const client = row.clientId === null ? undefined : clients.get(row.clientId);
      if (client === undefined || !healthVisible.has(client.id)) return [];
      return [{ linkId: row.id, clientTimezone: client.timezone, paused: row.status === 'paused', linkStatus: row.status }];
    });
    const activity = await this.activity.findActivity(requests);
    return new Map(
      requests.map((request) => {
        const found = activity.get(request.linkId);
        const status = clientStatus({
          linkStatus: request.linkStatus,
          lastFinishedAssigned: found?.lastFinished?.status ?? null,
          hasEntryFromToday: found?.hasEntryFromToday ?? false,
        });
        const missed = status === 'missed' ? (found?.lastFinished ?? null) : null;
        // Only a missed day of the client's current week may still be moved (PlansService.assertMissedMove).
        const weekStart = startOfWeek(todayInTimeZone(request.clientTimezone, this.clock.now()));
        const missedEntryId = missed !== null && missed.date >= weekStart ? missed.entryId : null;
        return [request.linkId, { clientStatus: status, since: missed?.date ?? null, missedEntryId }];
      }),
    );
  }

  // Keyset scan that skips links whose client no longer grants coach_access, so a page holds only visible clients.
  // The scan is bounded: past MAX_LINK_SCAN_BATCHES the page returns short (possibly empty) with a cursor at the last
  // scanned row, so many hidden clients cost a few more page requests instead of one unbounded read.
  private async visibleLinkPage(
    coachId: string,
    after: LinkCursor | null,
    limit: number,
    filter: ClientListFilter,
  ): Promise<{ items: OpenLinkRow[]; next: LinkCursor | null }> {
    const items: OpenLinkRow[] = [];
    let cursor = after;
    for (let batch = 1; ; batch += 1) {
      const rows = await this.repo.listOpenLinksOfCoach(coachId, cursor, limit, filter);
      const visible = new Set((await this.access.filterVisibleLinks(coachId, rows)).map((row) => row.id));
      for (const row of rows) {
        cursor = cursorOf(row);
        if (!visible.has(row.id)) continue;
        const last = items.at(-1);
        if (items.length === limit && last !== undefined) return { items, next: cursorOf(last) };
        items.push(row);
      }
      if (rows.length < limit) return { items, next: null };
      if (batch >= MAX_LINK_SCAN_BATCHES) return { items, next: cursor };
    }
  }

  async getClientDetail(coach: User, clientId: string): Promise<CoachClientDetail> {
    assertRole(coach, 'coach');
    const link = await this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'profile');
    const healthVisible = (await this.access.healthVisibleClients([clientId])).has(clientId);
    const trainingTime = healthVisible ? await this.trainingTimes.trainingTimeOf(clientId) : null;
    return {
      link: toCoachClient(link),
      client: {
        id: link.client.id,
        displayName: link.client.displayName,
        timezone: link.client.timezone,
        ...(trainingTime === null ? {} : { trainingTime }),
      },
      flag: healthVisible ? link.flag : null,
    };
  }

  async listOwnLinks(client: User, query: PageQuery): Promise<ClientLinksPage> {
    assertRole(client, 'client');
    const after = query.cursor === undefined ? null : decodeCursor(query.cursor);
    // One row past the limit answers "is there a next page" without a count query.
    const rows = await this.repo.listLinksOfClient(client.id, after, query.limit + 1);
    const items = rows.slice(0, query.limit);
    const coaches = await this.session.findPublicProfiles(presentIds(items.map((row) => row.coachId)));
    const last = items.at(-1);
    return {
      items: items.map((row) => toClientLinkSummary(row, row.coachId === null ? undefined : coaches.get(row.coachId))),
      nextCursor: rows.length > query.limit && last !== undefined ? encodeCursor(cursorOf(last)) : null,
    };
  }

  // Only the two participants of a link may act on it; anyone else learns nothing (404).
  async transitionLink(user: User, linkId: string, action: LinkAction): Promise<CoachClient> {
    const link = await this.repo.findLinkById(linkId);
    if (link === null || (link.coachId !== user.id && link.clientId !== user.id)) throw notFound();
    const actor: Exclude<LinkActor, 'admin'> = link.coachId === user.id ? 'coach' : 'client';

    // The status is decided on under the link lock: a concurrent writer or transition is serialized behind it.
    return this.repo.transaction(async (tx) => {
      await this.repo.lockLinks(tx, [linkId]);
      const current = await this.repo.findLinkById(linkId, tx);
      if (current === null) throw notFound();
      const transition = decideLinkTransition(current.status, action, actor);
      if (!transition.ok) throw invalidTransition();

      const endedFields = transition.status === 'ended' ? { endedAt: this.clock.now(), endedBy: actor, flag: null } : {};
      const updated = await this.repo.updateLink(tx, linkId, { status: transition.status, ...endedFields });
      // Ending the link and dropping its future calendar entries commit together, or neither does.
      if (transition.status === 'ended') {
        await this.lifecycle.onLinksClosed(tx, [{ linkId, clientTimezone: await this.timezoneOf(current.clientId) }]);
      }
      return toCoachClient(updated);
    });
  }

  // The client's own links, ended ones included. Plan and calendar reads take their links from here.
  findClientLinks(clientId: string) {
    return this.repo.listAllLinksOfClient(clientId);
  }

  // Called by identity inside the account-deletion transaction; the caller owns the transaction.
  // Open links end and lose their future calendar entries; a deleted client's health data goes entirely.
  async closeAllForUser(userId: string, tx: Db): Promise<void> {
    const open = (await this.repo.listLinksOf(userId, tx)).filter((link) => link.status !== 'ended');
    await this.endLinks(tx, open, () => this.repo.closeLinksOf(userId, this.clock.now(), tx));
    await this.lifecycle.onClientDeleted(tx, userId);
  }

  // Without coach_access the coach has nothing to work with, so withdrawing it ends the client's links
  // (BR-CONSENT-006); a new link needs a new invite. Any other withdrawal leaves the link open.
  async onConsentWithdrawn(tx: Db, userId: string, type: ConsentType): Promise<void> {
    if (type !== 'coach_access') return;
    const open = (await this.repo.listLinksOf(userId, tx)).filter((link) => link.clientId === userId && link.status !== 'ended');
    await this.endLinks(tx, open, () => this.repo.endLinksOfClient(userId, this.clock.now(), tx));
  }

  async exportAccountData(userId: string): Promise<Pick<AccountExport, 'links' | 'invites'>> {
    const [links, invites] = await Promise.all([this.repo.listLinksOf(userId), this.repo.listInvitesOf(userId)]);
    return { links: links.map((row) => toExportedLink(row, userId)), invites: invites.map(toOwnInvite) };
  }

  // Under the locks of the links, the rows end and their future calendar entries go in one transaction.
  private async endLinks(tx: Db, open: readonly { id: string; clientId: string | null }[], end: () => Promise<void>): Promise<void> {
    await this.repo.lockLinks(tx, open.map((link) => link.id));
    const profiles = await this.session.findPublicProfiles(presentIds(open.map((link) => link.clientId)));
    await end();
    await this.lifecycle.onLinksClosed(
      tx,
      open.map((link) => ({ linkId: link.id, clientTimezone: timezoneOfClient(link.clientId, profiles) })),
    );
  }

  private async timezoneOf(clientId: string | null): Promise<string> {
    if (clientId === null) throw notFound();
    const profile = (await this.session.findPublicProfiles([clientId])).get(clientId);
    if (profile === undefined) throw notFound();
    return profile.timezone;
  }
}

function cursorOf(row: { createdAt: Date; id: string }): LinkCursor {
  return { createdAt: row.createdAt, id: row.id };
}

function presentIds(values: readonly (string | null)[]): string[] {
  return values.filter((value): value is string => value !== null);
}

// An open link always has its client (DB check constraint), and that client is still present while the link is open.
function timezoneOfClient(clientId: string | null, profiles: ReadonlyMap<string, { timezone: string }>): string {
  const timezone = clientId === null ? undefined : profiles.get(clientId)?.timezone;
  if (timezone === undefined) throw new Error(`open link of client ${clientId ?? 'none'} has no client profile`);
  return timezone;
}

// Same answer for every failure reason (unknown, expired, used, revoked): the code is an oracle otherwise.
function coachNotApproved(): ApiError {
  return new ApiError(FORBIDDEN_STATUS, 'COACH_NOT_APPROVED', 'The coach application is not approved yet');
}

function inviteInvalid(): ApiError {
  return new ApiError(BAD_REQUEST_STATUS, 'INVITE_INVALID', 'Invite code is not valid');
}

function consentRequired(): ApiError {
  return new ApiError(BAD_REQUEST_STATUS, 'CONSENT_REQUIRED', 'Required consents must be granted');
}

function linkExists(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'LINK_EXISTS', 'You are already linked to this coach');
}

function invalidTransition(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'INVALID_TRANSITION', 'This action is not allowed for the link status');
}

function notFound(): ApiError {
  return new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
}
