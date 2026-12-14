import { Injectable } from '@nestjs/common';
import { ADMIN_METRIC_MIN_GROUP, type AdminAuditAction, type AdminUsersQuery, type CoachApproval } from '@noexcuse/contracts';
import { normalizeSearchName } from '@noexcuse/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { ConsentType, Prisma } from '../../generated/prisma/client';
import type { LinkCursor } from '../coaching/pagination';

const USER_FIELDS = {
  id: true,
  authSubject: true,
  role: true,
  displayName: true,
  coachApproval: true,
  specializations: true,
  experienceYears: true,
  createdAt: true,
  blockedAt: true,
  blockReason: true,
} as const;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ACTIVE_COACH_WINDOW_DAYS = 14;
const MONTH_DAYS = 30;

// null below the minimum group size (ADR 0021).
const enough = <T>(group: number, value: T): T | null => (group >= ADMIN_METRIC_MIN_GROUP ? value : null);

// Read-only reporting over the tables of identity, auth, consent and activation events: the one back-office exception
// to module-owned tables (ADR 0020). Writes go through the owning module; this file writes only the audit trail.
@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  audit(operatorSubject: string, action: AdminAuditAction, targetId: string | null = null): Promise<unknown> {
    return this.prisma.adminAuditEntry.create({ data: { operatorSubject, action, targetId } });
  }

  coaches(approval: Exclude<CoachApproval, 'unknown'>) {
    return this.prisma.user.findMany({
      where: { coachApproval: approval },
      orderBy: { createdAt: 'asc' },
      select: USER_FIELDS,
    });
  }

  // createdAt desc, id desc; a query matches the name (trigram index) or the start of the sign-in address.
  async users(query: AdminUsersQuery, after: LinkCursor | null) {
    const filters: Prisma.UserWhereInput[] = [];
    if (query.role !== undefined) filters.push({ role: query.role });
    if (query.query !== undefined) filters.push({ OR: await this.matching(query.query) });
    if (after !== null) {
      filters.push({
        OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }],
      });
    }
    return this.prisma.user.findMany({
      where: { AND: filters },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      select: USER_FIELDS,
    });
  }

  private async matching(text: string): Promise<Prisma.UserWhereInput[]> {
    const identities = await this.prisma.emailIdentity.findMany({
      where: { email: { startsWith: text.toLowerCase() } },
      select: { subject: true },
    });
    return [{ searchName: { contains: normalizeSearchName(text) } }, { authSubject: { in: identities.map((row) => row.subject) } }];
  }

  async emails(subjects: readonly string[]): Promise<Map<string, string>> {
    const rows = await this.prisma.emailIdentity.findMany({
      where: { subject: { in: [...subjects] } },
    });
    return new Map(rows.map((row) => [row.subject, row.email]));
  }

  // The latest answer per user and type decides; only granted ones are returned.
  async grantedConsents(userIds: readonly string[]): Promise<Map<string, ConsentType[]>> {
    const rows = await this.prisma.consent.findMany({
      where: { userId: { in: [...userIds] } },
      orderBy: { createdAt: 'desc' },
      distinct: ['userId', 'type'],
      select: { userId: true, type: true, granted: true },
    });
    const granted = new Map<string, ConsentType[]>();
    for (const row of rows) {
      if (row.granted) granted.set(row.userId, [...(granted.get(row.userId) ?? []), row.type]);
    }
    return granted;
  }

  // One record per operator and person per window: a card refreshing after an action is not a new look at it.
  async auditViewOnce(operatorSubject: string, targetId: string, since: Date): Promise<void> {
    const seen = await this.prisma.adminAuditEntry.count({
      where: { operatorSubject, targetId, action: 'user_viewed', at: { gte: since } },
    });
    if (seen === 0) await this.audit(operatorSubject, 'user_viewed', targetId);
  }

  user(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: USER_FIELDS });
  }

  // Counts only: the card never carries what was trained or eaten.
  async activity(userId: string, now: Date): Promise<{ activeLinks: number; completedWorkouts30Days: number }> {
    const [activeLinks, completedWorkouts30Days] = await Promise.all([
      this.prisma.coachClient.count({
        where: { status: 'active', OR: [{ coachId: userId }, { clientId: userId }] },
      }),
      this.prisma.workoutLog.count({
        where: {
          clientId: userId,
          status: 'completed',
          completedAt: { gte: new Date(now.getTime() - MONTH_DAYS * MS_PER_DAY) },
        },
      }),
    ]);
    return { activeLinks, completedWorkouts30Days };
  }

  actionsOn(targetId: string) {
    return this.prisma.adminAuditEntry.findMany({
      where: { targetId },
      orderBy: { at: 'desc' },
      take: 50,
    });
  }

  // ADR 0021 beta metrics, in SQL: each is one aggregate over the whole service.
  async betaMetrics(now: Date) {
    const day = (days: number) => new Date(now.getTime() - days * MS_PER_DAY);
    const [[wac], [ttf], [w1], [coaches]] = await Promise.all([
      this.prisma.$queryRaw<{ n: bigint }[]>`
        SELECT count(DISTINCT "clientId") AS n FROM "WorkoutLog" WHERE status = 'completed' AND "completedAt" >= ${day(7)}`,
      this.prisma.$queryRaw<{ n: bigint; median: number | null }[]>`
        SELECT count(*) AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM fw.first_at - u."createdAt") / 3600) AS median
        FROM (SELECT "userId", min("occurredAt") AS first_at FROM "ProductEvent" WHERE type = 'first_workout_completed' GROUP BY "userId") fw
        JOIN "User" u ON u.id = fw."userId" WHERE fw.first_at >= ${day(MONTH_DAYS)}`,
      this.prisma.$queryRaw<{ n: bigint; kept: bigint }[]>`
        SELECT count(*) AS n, count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM "WorkoutLog" w WHERE w."clientId" = u.id AND w.status = 'completed'
            AND w."completedAt" >= u."createdAt" + interval '7 days' AND w."completedAt" < u."createdAt" + interval '14 days')) AS kept
        FROM "User" u WHERE u.role = 'client' AND u."createdAt" >= ${day(14)} AND u."createdAt" < ${day(7)}`,
      this.prisma.$queryRaw<{ approved: bigint; active: bigint; median: number | null }[]>`
        WITH per_coach AS (
          SELECT c.id, count(DISTINCT l."clientId") FILTER (WHERE EXISTS (
            SELECT 1 FROM "WorkoutLog" w WHERE w."linkId" = l.id AND w.status = 'completed' AND w."completedAt" >= ${day(ACTIVE_COACH_WINDOW_DAYS)})) AS clients
          FROM "User" c LEFT JOIN "CoachClient" l ON l."coachId" = c.id AND l.status = 'active'
          WHERE c."coachApproval" = 'approved' GROUP BY c.id)
        SELECT count(*) AS approved, count(*) FILTER (WHERE clients > 0) AS active,
               percentile_cont(0.5) WITHIN GROUP (ORDER BY clients) FILTER (WHERE clients > 0) AS median
        FROM per_coach`,
    ]);
    const n = (value: bigint | undefined) => Number(value ?? 0);
    return {
      weeklyActiveClients: n(wac?.n),
      medianHoursToFirstWorkout: enough(n(ttf?.n), ttf?.median === null || ttf === undefined ? null : Math.round(ttf.median)),
      week1Retention: enough(n(w1?.n), n(w1?.kept) / Math.max(n(w1?.n), 1)),
      activeCoachShare: enough(n(coaches?.approved), n(coaches?.active) / Math.max(n(coaches?.approved), 1)),
      medianActiveClientsPerCoach: enough(n(coaches?.active), coaches?.median ?? null),
    };
  }

  usersByRole() {
    return this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } });
  }

  pendingCoachCount() {
    return this.prisma.user.count({ where: { coachApproval: 'pending' } });
  }

  signUpsSince(since: Date) {
    return this.prisma.user.count({ where: { createdAt: { gte: since } } });
  }

  eventsSince(since: Date) {
    return this.prisma.productEvent.groupBy({
      by: ['type'],
      where: { occurredAt: { gte: since } },
      _count: { _all: true },
    });
  }
}
