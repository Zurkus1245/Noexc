import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type AccountExport,
  type CalendarEntriesResponse,
  type CoachCalendarResponse,
  type CalendarEntry,
  type CalendarRangeQuery,
  CALENDAR_DATE_WINDOW_DAYS,
  type ClientPlansResponse,
  type CreateCalendarEntryRequest,
  type LocalDate,
  type MoveCalendarEntryRequest,
  type PageQuery,
  type Plan,
  type PlanContent,
  PlanContentSchema,
  type PlanVersionsPage,
  type PutPlanRequest,
  type ScheduleDay,
  type ScheduleWorkoutsRequest,
  type User,
  utcMsToLocalDate,
} from '@noexcuse/contracts';
import {
  type WorkoutLocation,
  dayStatus,
  findWorkout,
  isWithinWindow,
  mergeSelfPlan,
  missingScheduledKeys,
  selfScheduleWindow,
  startOfWeek,
  todayInTimeZone,
  workoutKeys,
} from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { assertRole } from '../../common/request/assert-role';
import { isUniqueViolation } from '../../common/prisma/prisma-errors';
import {
  AccessPolicy,
  type ActivityRequest,
  type ClientActivityReader,
  type EndedLink,
  type LinkActivity,
  type LinkLifecycleHook,
} from '../coaching';
import { type PlanOwner, ownerKey, ownerOf } from './plan-owner';
import { type DateRange, type Db, PlansRepository, type PlanVersionHead } from './plans.repository';
import { type EntryWorkout, type LinkParty, contentOf, toCalendarEntry, toDbDate, toPlan, toPlanVersionSummary } from './plans.mapper';
import { decodeVersionCursor, encodeVersionCursor } from './version-cursor';
import { ENTRY_LOG_READER, type EntryLogReader, type EntryLogState } from './entry-log-reader';

const BAD_REQUEST_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const UNPROCESSABLE_STATUS = 422;
const EMPTY_PLAN_VERSION = 0;
const PAUSED_STATUS = 'paused';

// The coach side of a link as AccessPolicy returns it (health scope): the client profile is always present.
export type CoachLink = { id: string; coachId: string | null; status: string; client: { id: string; timezone: string } };

// A link as the client sees it. The client id is the caller, so only the coach and the status matter here.
export type OwnLink = { id: string; coachId: string | null; clientId: string | null; status: string };

type CalendarEntryRowLike = Parameters<typeof toCalendarEntry>[0];

// What the workout-logs module needs to start a log: the entry and the plan version to take the workout from.
export type LogSource = {
  entry: CalendarEntryRowLike;
  planVersion: number;
  location: WorkoutLocation | null;
};

// The party of one plan owner as the calendar shows it, keyed by ownerKey in the maps below.
type OwnerParty = { owner: PlanOwner; party: LinkParty };

// Plans and calendar. Coach routes reach a link through AccessPolicy; client routes take the caller's own links and
// the client's own plan (ADR 0014): a row with linkId null belongs to the client, never to a coach.
// Implements the coaching port: link end and account deletion clean up through it.
@Injectable()
export class PlansService implements LinkLifecycleHook, ClientActivityReader {
  constructor(
    private readonly repo: PlansRepository,
    private readonly access: AccessPolicy,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENTRY_LOG_READER) private readonly logs: EntryLogReader,
  ) {}

  async getPlan(coach: User, clientId: string): Promise<Plan> {
    const link = await this.coachLink(coach, clientId);
    return toPlan(link.id, link.client.id, await this.repo.currentVersion({ linkId: link.id }));
  }

  // The link lock (taken by the access check) serializes writers: the base version and the scheduled keys are read
  // under it. The unique (linkId, version) index stays as the last guard.
  async putPlan(coach: User, clientId: string, body: PutPlanRequest): Promise<Plan> {
    try {
      return await this.repo.transaction(async (tx) => {
        const link = await this.lockedCoachLink(tx, coach, clientId);
        const owner = { linkId: link.id };
        const current = await this.repo.currentVersion(owner, tx);
        const currentVersion = current?.version ?? EMPTY_PLAN_VERSION;
        if (body.baseVersion !== currentVersion) throw versionConflict();

        const scheduled = await this.repo.workoutKeysFrom(owner, this.todayDb(link.client.timezone), tx);
        const missing = missingScheduledKeys(body.content, scheduled);
        if (missing.length > 0) throw workoutScheduled(missing);

        const row = await this.repo.insertVersion(tx, {
          owner,
          version: currentVersion + 1,
          content: body.content,
          createdById: coach.id,
        });
        return toPlan(link.id, link.client.id, row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw versionConflict();
      throw error;
    }
  }

  async listVersions(coach: User, clientId: string, query: PageQuery): Promise<PlanVersionsPage> {
    const link = await this.coachLink(coach, clientId);
    const before = query.cursor === undefined ? null : decodeVersionCursor(query.cursor);
    // One row past the limit answers "is there a next page" without a count query.
    const rows = await this.repo.listVersions({ linkId: link.id }, before, query.limit + 1);
    const items = rows.slice(0, query.limit);
    const last = items.at(-1);
    return {
      items: items.map(toPlanVersionSummary),
      nextCursor: rows.length > query.limit && last !== undefined ? encodeVersionCursor(last.version) : null,
    };
  }

  async getVersion(coach: User, clientId: string, version: number): Promise<Plan> {
    const link = await this.coachLink(coach, clientId);
    const row = await this.repo.findVersion({ linkId: link.id }, version);
    if (row === null) throw notFound();
    return toPlan(link.id, link.client.id, row);
  }

  async listEntries(coach: User, clientId: string, range: CalendarRangeQuery): Promise<CoachCalendarResponse> {
    const link = await this.coachLink(coach, clientId);
    const [rows, logs] = await Promise.all([
      this.repo.listEntriesOfOwner({ linkId: link.id }, toRange(range)),
      this.logs.findUnscheduled(link.id, toRange(range)),
    ]);
    const party = linkPartyOf(link, link.client.id);
    const today = this.todayOf(link.client.timezone);
    return {
      items: await this.toEntries(rows, partyMap([{ owner: { linkId: link.id }, party }]), link.client.timezone),
      unscheduled: logs.map((log) => ({
        date: utcMsToLocalDate(log.date.getTime()),
        dayStatus: finishedDay(log, today, party.paused, log).status,
        blockTitle: log.blockTitle,
        title: log.workout.title,
        log: { id: log.id, status: log.status },
      })),
    };
  }

  // A repeated id with the same link, date and workout is the same entry: the create is idempotent.
  async createEntry(coach: User, clientId: string, body: CreateCalendarEntryRequest): Promise<CalendarEntry> {
    try {
      return await this.repo.transaction(async (tx) => {
        const link = await this.lockedCoachLink(tx, coach, clientId);
        this.assertDateInWindow(body.date, link.client.timezone);
        const content = contentOf(await this.repo.currentVersion({ linkId: link.id }, tx));

        const existing = await this.repo.findEntry(body.id, tx);
        if (existing !== null) return this.replayEntry(existing, link, body, content);

        if (!workoutKeys(content).has(body.workoutKey)) throw workoutNotInPlan();
        const row = await this.repo.createEntry(tx, {
          id: body.id,
          linkId: link.id,
          clientId: link.client.id,
          date: toDbDate(body.date),
          workoutKey: body.workoutKey,
        });
        return this.toEntry(row, linkPartyOf(link, link.client.id), findWorkout(content, body.workoutKey), link.client.timezone, null);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw entryIdConflict();
      throw error;
    }
  }

  async moveEntry(coach: User, clientId: string, entryId: string, body: MoveCalendarEntryRequest): Promise<CalendarEntry> {
    return this.repo.transaction(async (tx) => {
      const link = await this.lockedCoachLink(tx, coach, clientId);
      this.assertDateInWindow(body.date, link.client.timezone);
      const owner = { linkId: link.id };
      const entry = await this.repo.findEntryOfOwner(entryId, owner, tx);
      if (entry === null) throw notFound();
      this.assertMissedMove(entry.date, body.date, this.todayOf(link.client.timezone));
      await this.assertNotLogged(tx, entryId);

      const content = contentOf(await this.repo.currentVersion(owner, tx));
      if (!workoutKeys(content).has(entry.workoutKey)) throw workoutNotInPlan();

      const date = toDbDate(body.date);
      if ((await this.repo.moveEntry(tx, entryId, owner, date)) === 0) throw notFound();
      return this.toEntry({ ...entry, date }, linkPartyOf(link, link.client.id), findWorkout(content, entry.workoutKey), link.client.timezone, null);
    });
  }

  async deleteEntry(coach: User, clientId: string, entryId: string): Promise<void> {
    await this.repo.transaction(async (tx) => {
      const link = await this.lockedCoachLink(tx, coach, clientId);
      const owner = { linkId: link.id };
      const entry = await this.repo.findEntryOfOwner(entryId, owner, tx);
      if (entry === null) throw notFound();
      this.assertNotBefore(entry.date, this.todayDb(link.client.timezone));
      await this.assertNotLogged(tx, entryId);
      if ((await this.repo.deleteEntry(entryId, owner, tx)) === 0) throw notFound();
    });
  }

  // The client's own week planner (ADR 0014). Under the client's lock, a repeat of the same entries answers them as they
  // are, with no new plan version; otherwise the unlogged own entries of the days are replaced and the plan is versioned.
  async scheduleOwnWorkouts(client: User, body: ScheduleWorkoutsRequest): Promise<CalendarEntriesResponse> {
    assertRole(client, 'client');
    try {
      return { items: await this.repo.transaction((tx) => this.scheduleLocked(tx, client, body)) };
    } catch (error) {
      if (isUniqueViolation(error)) throw entryIdConflict();
      throw error;
    }
  }

  // The client moves an own entry or one of a coach whose link still lets the client write (the coach sees the new day).
  // links are the client's links, read by the controller from coaching.
  async moveClientEntry(client: User, entryId: string, body: MoveCalendarEntryRequest, links: readonly OwnLink[]): Promise<CalendarEntry> {
    assertRole(client, 'client');
    try {
      return await this.repo.transaction(async (tx) => {
        const stored = await this.repo.findEntry(entryId, tx);
        const link = stored?.linkId == null ? null : (links.find((own) => own.id === stored.linkId) ?? null);
        if (stored === null || (stored.linkId === null ? stored.clientId !== client.id : link === null)) throw notFound();
        await this.access.assertOwnWritableLocked(tx, client.id, stored.linkId);
        const owner: PlanOwner = link === null ? { clientId: client.id } : { linkId: link.id };
        const entry = await this.repo.findEntryOfOwner(entryId, owner, tx);
        if (entry === null) throw notFound();
        await this.assertNotLogged(tx, entryId);

        const today = this.todayOf(client.timezone);
        this.assertMissedMove(entry.date, body.date, today);
        if (!isInWindow(body.date, selfScheduleWindow(today))) throw outsideWindow('date');

        const content = contentOf(await this.repo.currentVersion(owner, tx));
        if (!workoutKeys(content).has(entry.workoutKey)) throw workoutNotInPlan();

        const date = toDbDate(body.date);
        if (date.getTime() !== entry.date.getTime()) {
          // One own workout a day (ADR 0014); a coach may plan several, so the coach's days are not checked.
          if (link === null && (await this.repo.findOwnEntryOnDate(client.id, date, tx)) !== null) throw dayOccupied();
          if ((await this.repo.moveEntry(tx, entryId, owner, date)) === 0) throw notFound();
        }
        const party = link === null ? ownParty(client.id) : linkPartyOf(link, client.id);
        return this.toEntry({ ...entry, date }, party, findWorkout(content, entry.workoutKey), client.timezone, null);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw dayOccupied();
      throw error;
    }
  }

  async deleteOwnEntry(client: User, entryId: string): Promise<void> {
    assertRole(client, 'client');
    await this.repo.transaction(async (tx) => {
      await this.access.assertOwnWritableLocked(tx, client.id, null);
      const owner = { clientId: client.id };
      const entry = await this.repo.findEntryOfOwner(entryId, owner, tx);
      if (entry === null) throw notFound();
      this.assertNotBefore(entry.date, this.todayDb(client.timezone));
      await this.assertNotLogged(tx, entryId);
      if ((await this.repo.deleteEntry(entryId, owner, tx)) === 0) throw notFound();
    });
  }

  async listClientCalendar(client: User, range: CalendarRangeQuery, links: readonly OwnLink[]): Promise<CalendarEntriesResponse> {
    assertRole(client, 'client');
    const rows = await this.repo.listEntriesOfClient(client.id, toRange(range));
    return { items: await this.toEntries(rows, clientParties(links, client.id), client.timezone) };
  }

  // Own plan (when it has a version) and the open links' plans; an ended link's plan is no longer part of training.
  async listClientPlans(client: User, links: readonly OwnLink[]): Promise<ClientPlansResponse> {
    assertRole(client, 'client');
    const open = links.filter((link) => link.status !== 'ended');
    const latest = await this.latestVersions([{ clientId: client.id }, ...open.map((link) => ({ linkId: link.id }))]);
    const own = latest.get(ownerKey({ clientId: client.id }));
    const ownPlans = own === undefined ? [] : [toPlan(null, client.id, own)];
    return {
      items: [...ownPlans, ...open.map((link) => toPlan(link.id, client.id, latest.get(ownerKey({ linkId: link.id })) ?? null))],
    };
  }

  // The client's own health data across all their links: every current plan that exists, and every entry.
  async exportClientData(
    clientId: string,
    timezone: string,
    links: readonly OwnLink[],
  ): Promise<Pick<AccountExport, 'plans' | 'calendarEntries'>> {
    const own = links.filter((link) => link.clientId === clientId);
    const parties = clientParties(own, clientId);
    const latest = await this.latestVersions([...parties.values()].map(({ owner }) => owner));
    const plans = [...parties.values()].flatMap(({ owner }) => {
      const row = latest.get(ownerKey(owner));
      if (row === undefined) return [];
      return [toPlan('linkId' in owner ? owner.linkId : null, clientId, row)];
    });
    const rows = await this.repo.listEntriesOfClient(clientId, null);
    return { plans, calendarEntries: await this.entriesOn(rows, parties, latest, timezone) };
  }

  // LinkLifecycleHook: link end (coach, client, or account deletion), inside the caller's transaction with the link
  // locks held. Each link keeps its entries dated before the client's local today and every entry that already has a
  // workout log (today's started workout is history too); the rest are removed. Own rows have no link: never touched.
  async onLinksClosed(tx: Db, links: readonly EndedLink[]): Promise<void> {
    const now = this.clock.now();
    const cutoffs = links.map(({ linkId, clientTimezone }) => ({ linkId, from: toDbDate(todayInTimeZone(clientTimezone, now)) }));
    const future = await this.repo.listFutureEntryIds(tx, cutoffs);
    const logged = await this.logs.findByEntries(future, tx);
    await this.repo.deleteEntries(tx, future.filter((id) => !logged.has(id)));
  }

  // ClientActivityReader for coaching: whether each link has a plan ahead and how its last finished day went.
  async findActivity(links: readonly ActivityRequest[]): Promise<Map<string, LinkActivity>> {
    const now = this.clock.now();
    const dated = links.map((link) => ({ link, today: todayInTimeZone(link.clientTimezone, now) }));
    const cutoffs = dated.map(({ link, today }) => ({ linkId: link.linkId, from: toDbDate(today) }));
    const [ahead, latest] = await Promise.all([this.repo.linksWithEntryFrom(cutoffs), this.repo.latestEntriesBefore(cutoffs)]);
    const logs = await this.logs.findByEntries(latest.map((entry) => entry.id));
    const latestByLink = new Map(latest.map((entry) => [entry.linkId, entry]));
    return new Map(
      dated.map(({ link, today }) => {
        const entry = latestByLink.get(link.linkId);
        const lastFinished =
          entry === undefined ? null : { entryId: entry.id, ...finishedDay(entry, today, link.paused, logs.get(entry.id) ?? null) };
        return [link.linkId, { hasEntryFromToday: ahead.has(link.linkId), lastFinished }];
      }),
    );
  }

  // For workout-logs: the owner of an entry, read in the caller's transaction before the owner's lock is taken.
  async findEntryOwner(tx: Db, entryId: string): Promise<{ linkId: string | null; clientId: string | null } | null> {
    const entry = await this.repo.findEntry(entryId, tx);
    return entry === null ? null : { linkId: entry.linkId, clientId: entry.clientId };
  }

  // For workout-logs: the entry with the current plan version, read in the caller's transaction.
  async findLogSource(tx: Db, entryId: string): Promise<LogSource | null> {
    const entry = await this.repo.findEntry(entryId, tx);
    if (entry === null) return null;
    const plan = await this.repo.currentVersion(ownerOf(entry), tx);
    if (plan === null) return { entry, planVersion: EMPTY_PLAN_VERSION, location: null };
    return { entry, planVersion: plan.version, location: findWorkout(contentOf(plan), entry.workoutKey) };
  }

  // For workout-logs: what a workout recorded without network refers to, as it is now: the entry, if it still exists,
  // and the workout in the plan version the client trained on.
  async findRecordedSource(tx: Db, entryId: string, owner: PlanOwner, version: number, workoutKey: string) {
    const [entry, plan] = await Promise.all([this.repo.findEntry(entryId, tx), this.repo.findVersion(owner, version, tx)]);
    return { entry, location: plan === null ? null : findWorkout(contentOf(plan), workoutKey) };
  }

  // For workout-logs: current plan version per owner key (ownerKey), to tell whether the plan changed after a log began.
  async currentVersionNumbers(owners: readonly PlanOwner[]): Promise<Map<string, number>> {
    const latest = await this.latestVersions(owners);
    return new Map([...latest].map(([key, row]) => [key, row.version]));
  }

  // For workout-logs' streak: the days of the client's own and linked entries in [from, to] that were missed.
  async missedDates(client: User, links: readonly OwnLink[], from: LocalDate, to: LocalDate): Promise<LocalDate[]> {
    const rows = await this.repo.listEntriesOfClient(client.id, { from: toDbDate(from), to: toDbDate(to) });
    const parties = clientParties(links, client.id);
    const logs = await this.logs.findByEntries(rows.map((row) => row.id));
    const today = this.todayOf(client.timezone);
    return rows.flatMap((row) => {
      const date = utcMsToLocalDate(row.date.getTime());
      const status = dayStatus({ date, today, paused: partyOfRow(parties, row).paused, log: logs.get(row.id) ?? null });
      return status === 'missed' ? [date] : [];
    });
  }

  // LinkLifecycleHook: account deletion of a client, in the caller's transaction.
  async onClientDeleted(tx: Db, clientId: string): Promise<void> {
    await this.repo.deleteClientData(tx, clientId);
  }

  // Coach access to a client's health data, decided under the link lock: writers see the link as it is now.
  private lockedCoachLink(tx: Db, coach: User, clientId: string): Promise<CoachLink> {
    assertRole(coach, 'coach');
    return this.access.assertClientAccessLocked(tx, { id: coach.id, role: 'coach' }, clientId, 'health');
  }

  private async coachLink(coach: User, clientId: string): Promise<CoachLink> {
    assertRole(coach, 'coach');
    return this.access.assertClientAccess({ id: coach.id, role: 'coach' }, clientId, 'health');
  }

  // The schedule under the client's lock: the window, logs and id slots are checked before anything is written.
  private async scheduleLocked(tx: Db, client: User, body: ScheduleWorkoutsRequest): Promise<CalendarEntry[]> {
    await this.access.assertOwnWritableLocked(tx, client.id, null);
    const today = this.todayOf(client.timezone);
    const window = selfScheduleWindow(today);
    if (!body.days.every((day) => isInWindow(day.date, window))) throw outsideWindow('days');

    const owner = { clientId: client.id };
    const dates = body.days.map((day) => toDbDate(day.date));
    const onDays = await this.repo.listOwnEntriesOnDates(client.id, dates, tx);
    if ((await this.logs.findByEntries(onDays.map((row) => row.id), tx)).size > 0) throw entryLogged();

    const requested = new Map(body.days.map((day) => [day.entryId, day]));
    const existing = await this.repo.findEntriesByIds([...requested.keys()], tx);
    if (existing.some((row) => !isSameOwnEntry(row, requested.get(row.id), client.id))) throw entryIdConflict();

    const party = ownParty(client.id);
    if (existing.length === body.days.length) {
      const content = contentOf(await this.repo.currentVersion(owner, tx));
      return existing
        .map((row) => this.toEntry(row, party, findWorkout(content, row.workoutKey), client.timezone, null))
        .sort((a, b) => a.date.localeCompare(b.date));
    }

    await this.repo.deleteOwnEntriesOnDates(client.id, dates, tx);
    const current = await this.repo.currentVersion(owner, tx);
    // Workouts the client's entries from this week on still use stay in the plan (the rest of the old plan goes).
    const keptKeys = new Set(await this.repo.workoutKeysFrom(owner, toDbDate(startOfWeek(today)), tx));
    const content = mergeSelfPlan(contentOf(current), {
      blockTitle: body.blockTitle,
      workouts: body.workouts,
      newBlockKey: randomUUID(),
      keptKeys,
    });
    if (!PlanContentSchema.safeParse(content).success) throw invalidPlan();
    await this.repo.insertVersion(tx, {
      owner,
      version: (current?.version ?? EMPTY_PLAN_VERSION) + 1,
      content,
      createdById: client.id,
    });

    const rows = await Promise.all(
      body.days.map((day) =>
        this.repo.createEntry(tx, {
          id: day.entryId,
          linkId: null,
          clientId: client.id,
          date: toDbDate(day.date),
          workoutKey: day.workoutKey,
        }),
      ),
    );
    return rows
      .map((row) => this.toEntry(row, party, findWorkout(content, row.workoutKey), client.timezone, null))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private todayOf(timezone: string): LocalDate {
    return todayInTimeZone(timezone, this.clock.now());
  }

  // The client's local today as a stored calendar date: entries before it are history.
  private todayDb(timezone: string): Date {
    return toDbDate(this.todayOf(timezone));
  }

  // A logged entry is history: its date and workout belong to the fact, so it is neither moved nor removed.
  private async assertNotLogged(tx: Db, entryId: string): Promise<void> {
    if ((await this.logs.findByEntries([entryId], tx)).size > 0) throw entryLogged();
  }

  // History is fixed: an entry dated before `from` is neither moved nor removed, so the record of what was planned stays true.
  // A move starts no earlier than this week's Monday (a missed day of this week may still be moved; earlier is history)
  // and a missed day can only move forward to today or later.
  private assertMissedMove(entryDate: Date, target: LocalDate, today: LocalDate): void {
    this.assertNotBefore(entryDate, toDbDate(startOfWeek(today)));
    if (entryDate.getTime() < toDbDate(today).getTime() && target < today) throw outsideWindow('date');
  }

  private assertNotBefore(entryDate: Date, from: Date): void {
    if (entryDate.getTime() < from.getTime()) throw entryInPast();
  }

  private assertDateInWindow(date: LocalDate, timezone: string): void {
    if (isWithinWindow(date, this.todayOf(timezone), CALENDAR_DATE_WINDOW_DAYS)) return;
    throw new ApiError(BAD_REQUEST_STATUS, 'VALIDATION_FAILED', 'Request validation failed', [
      { path: 'date', message: `must be within ${CALENDAR_DATE_WINDOW_DAYS} days of today` },
    ]);
  }

  // A stored entry answers a repeated create only for the same slot; the id is then a retry, not a clash.
  private async replayEntry(
    existing: CalendarEntryRowLike,
    link: CoachLink,
    body: CreateCalendarEntryRequest,
    content: PlanContent,
  ): Promise<CalendarEntry> {
    if (existing.linkId !== link.id) throw notFound();
    const sameSlot = existing.date.getTime() === toDbDate(body.date).getTime() && existing.workoutKey === body.workoutKey;
    if (!sameSlot) throw entryIdConflict();
    const log = (await this.logs.findByEntries([existing.id])).get(existing.id) ?? null;
    return this.toEntry(existing, linkPartyOf(link, link.client.id), locationOf(content, existing.workoutKey, log), link.client.timezone, log);
  }

  // Latest version per owner in at most two statements; owners without a plan are absent from the map.
  private async latestVersions(owners: readonly PlanOwner[]): Promise<Map<string, PlanVersionHead>> {
    const rows = await this.repo.currentVersions(owners);
    return new Map(rows.map((row) => [ownerKey(ownerOf(row)), row]));
  }

  // Entries of the parties' owners: the latest versions and the logs are read once for the whole list.
  private async toEntries(
    rows: readonly CalendarEntryRowLike[],
    parties: ReadonlyMap<string, OwnerParty>,
    timezone: string,
  ): Promise<CalendarEntry[]> {
    const latest = await this.latestVersions([...parties.values()].map(({ owner }) => owner));
    return this.entriesOn(rows, parties, latest, timezone);
  }

  // Entries resolve in memory against the given versions; every entry of one response belongs to one client, whose zone
  // decides the day status.
  private async entriesOn(
    rows: readonly CalendarEntryRowLike[],
    parties: ReadonlyMap<string, OwnerParty>,
    latest: ReadonlyMap<string, PlanVersionHead>,
    timezone: string,
  ): Promise<CalendarEntry[]> {
    const logs = await this.logs.findByEntries(rows.map((row) => row.id));
    return rows.map((row) => {
      const log = logs.get(row.id) ?? null;
      const content = contentOf(latest.get(ownerKey(ownerOf(row))) ?? null);
      return this.toEntry(row, partyOfRow(parties, row), locationOf(content, row.workoutKey, log), timezone, log);
    });
  }

  private toEntry(
    row: CalendarEntryRowLike,
    party: LinkParty,
    location: EntryWorkout | null,
    timezone: string,
    log: EntryLogState | null,
  ): CalendarEntry {
    const date = utcMsToLocalDate(row.date.getTime());
    const today = this.todayOf(timezone);
    const status = dayStatus({ date, today, paused: party.paused, log });
    return toCalendarEntry(row, party, location, status, log === null ? null : { id: log.id, status: log.status });
  }
}

function finishedDay(entry: { date: Date }, today: LocalDate, paused: boolean, log: EntryLogState | null) {
  const date = utcMsToLocalDate(entry.date.getTime());
  return { date, status: dayStatus({ date, today, paused, log }) };
}

function linkPartyOf(link: { coachId: string | null; status: string }, clientId: string): LinkParty {
  return { coachId: link.coachId, clientId, paused: link.status === PAUSED_STATUS };
}

// The client's own plan and calendar: no coach, never paused.
function ownParty(clientId: string): LinkParty {
  return { coachId: null, clientId, paused: false };
}

// Every party a client sees: the client's own plan and each of their links.
function clientParties(links: readonly OwnLink[], clientId: string): Map<string, OwnerParty> {
  const linked = links.map((link) => ({ owner: { linkId: link.id }, party: linkPartyOf(link, clientId) }));
  return partyMap([{ owner: { clientId }, party: ownParty(clientId) }, ...linked]);
}

function partyMap(parties: readonly OwnerParty[]): Map<string, OwnerParty> {
  return new Map(parties.map((entry) => [ownerKey(entry.owner), entry]));
}

function partyOfRow(parties: ReadonlyMap<string, OwnerParty>, row: CalendarEntryRowLike): LinkParty {
  const found = parties.get(ownerKey(ownerOf(row)));
  if (found === undefined) throw new Error(`calendar entry ${row.id} belongs to an owner outside the response`);
  return found.party;
}

// A past entry whose workout left the plan still shows the workout its log took: the log is the fact.
function locationOf(content: PlanContent, workoutKey: string, log: EntryLogState | null): EntryWorkout | null {
  return findWorkout(content, workoutKey) ?? (log === null ? null : { workout: log.workout, blockTitle: log.blockTitle });
}

// A stored own entry that already holds this id on this date and workout: the same entry, a repeated request.
function isSameOwnEntry(row: CalendarEntryRowLike, day: ScheduleDay | undefined, clientId: string): boolean {
  return (
    day !== undefined &&
    row.linkId === null &&
    row.clientId === clientId &&
    row.date.getTime() === toDbDate(day.date).getTime() &&
    row.workoutKey === day.workoutKey
  );
}

// Calendar dates are LocalDate strings, so their order is their string order.
function isInWindow(date: LocalDate, window: { from: LocalDate; to: LocalDate }): boolean {
  return date >= window.from && date <= window.to;
}

function toRange(range: CalendarRangeQuery): DateRange {
  return { from: toDbDate(range.from), to: toDbDate(range.to) };
}

function versionConflict(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'VERSION_CONFLICT', 'The plan changed since it was loaded; reload and retry');
}

function workoutScheduled(keys: readonly string[]): ApiError {
  return new ApiError(
    CONFLICT_STATUS,
    'WORKOUT_SCHEDULED',
    'Scheduled workouts cannot be removed from the plan',
    keys.map((key) => ({ path: 'content', message: key })),
  );
}

function workoutNotInPlan(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'WORKOUT_NOT_IN_PLAN', 'Workout is not in the current plan');
}

// The client-generated entry id is the entry's identity: reused for another slot it is a conflict.
function entryIdConflict(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'ENTRY_ID_CONFLICT', 'Calendar entry id is already used for another entry');
}

function entryInPast(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'ENTRY_IN_PAST', 'Past calendar entries cannot be moved or removed');
}

function entryLogged(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'ENTRY_LOGGED', 'A calendar entry with a workout log cannot be moved or removed');
}

function dayOccupied(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'DAY_OCCUPIED', 'This day already has a workout');
}

function outsideWindow(path: string): ApiError {
  return new ApiError(BAD_REQUEST_STATUS, 'VALIDATION_FAILED', 'Request validation failed', [
    { path, message: 'must be within the next two weeks' },
  ]);
}

function invalidPlan(): ApiError {
  return new ApiError(UNPROCESSABLE_STATUS, 'VALIDATION_FAILED', 'The plan would be invalid', [
    { path: 'workouts', message: 'the plan would be invalid' },
  ]);
}

function notFound(): ApiError {
  return new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
}
