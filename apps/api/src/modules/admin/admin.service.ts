import { Inject, Injectable } from '@nestjs/common';
import type {
  AdminCoach,
  AdminCoachesQuery,
  AdminMe,
  AdminMetrics,
  AdminUser,
  AdminUserDetail,
  AdminUsersPage,
  AdminUsersQuery,
  CoachDecision,
} from '@noexcuse/contracts';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { ApiError } from '../../common/errors/api-error';
import { decodeCursor, encodeCursor } from '../coaching/pagination';
import { IdentityService } from '../identity/identity.service';
import { AdminRepository } from './admin.repository';
import { CasesRepository } from './cases.repository';
import { Operators } from './operators';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;
const MONTH_DAYS = 30;

type UserRow = Awaited<ReturnType<AdminRepository['coaches']>>[number];
const NOT_FOUND_STATUS = 404;
const VIEW_AUDIT_WINDOW_MS = 10 * 60 * 1000;

const coachProfile = (row: UserRow) =>
  row.experienceYears === null ? null : { specializations: row.specializations, experienceYears: row.experienceYears };

// What the admin app shows (ADR 0020). Never health data: no survey, workouts, food or body entries.
@Injectable()
export class AdminService {
  constructor(
    private readonly repo: AdminRepository,
    private readonly operators: Operators,
    private readonly identity: IdentityService,
    private readonly cases: CasesRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async me(subject: string): Promise<AdminMe> {
    return { email: (await this.operators.emailOf(subject)) ?? '' };
  }

  async coaches(query: AdminCoachesQuery): Promise<AdminCoach[]> {
    const rows = await this.repo.coaches(query.approval);
    const emails = await this.repo.emails(rows.map((row) => row.authSubject));
    return rows.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      email: emails.get(row.authSubject) ?? null,
      approval: row.coachApproval ?? 'pending',
      profile: coachProfile(row),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async decide(operatorSubject: string, userId: string, decision: CoachDecision): Promise<void> {
    await this.identity.decideCoachApplication(userId, decision);
    await this.repo.audit(operatorSubject, decision === 'approved' ? 'coach_approved' : 'coach_rejected', userId);
  }

  async users(operatorSubject: string, query: AdminUsersQuery): Promise<AdminUsersPage> {
    const rows = await this.repo.users(query, query.cursor === undefined ? null : decodeCursor(query.cursor));
    const page = rows.slice(0, query.limit);
    const [emails, consents] = await Promise.all([
      this.repo.emails(page.map((row) => row.authSubject)),
      this.repo.grantedConsents(page.map((row) => row.id)),
    ]);
    if (query.query !== undefined) await this.repo.audit(operatorSubject, 'users_searched');
    const last = page.at(-1);
    return {
      items: page.map((row): AdminUser => ({
        id: row.id,
        role: row.role,
        displayName: row.displayName,
        email: emails.get(row.authSubject) ?? null,
        coachApproval: row.coachApproval,
        consents: consents.get(row.id) ?? [],
        createdAt: row.createdAt.toISOString(),
        blockedAt: row.blockedAt?.toISOString() ?? null,
      })),
      nextCursor: rows.length > query.limit && last !== undefined ? encodeCursor(last) : null,
    };
  }

  // The support card (ADR 0021); opening it is recorded.
  async user(operatorSubject: string, userId: string): Promise<AdminUserDetail> {
    const row = await this.repo.user(userId);
    if (row === null) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No such user');
    await this.repo.auditViewOnce(operatorSubject, userId, new Date(this.clock.now().getTime() - VIEW_AUDIT_WINDOW_MS));
    const [emails, consents, activity, actions] = await Promise.all([
      this.repo.emails([row.authSubject]),
      this.repo.grantedConsents([row.id]),
      this.repo.activity(row.id, this.clock.now()),
      this.repo.actionsOn(row.id),
    ]);
    const operatorEmails = await this.repo.emails([...new Set(actions.map((entry) => entry.operatorSubject))]);
    return {
      id: row.id,
      role: row.role,
      displayName: row.displayName,
      email: emails.get(row.authSubject) ?? null,
      coachApproval: row.coachApproval,
      consents: consents.get(row.id) ?? [],
      createdAt: row.createdAt.toISOString(),
      blockedAt: row.blockedAt?.toISOString() ?? null,
      blockReason: row.blockReason,
      coachProfile: coachProfile(row),
      ...activity,
      adminActions: actions.map((entry) => ({
        action: entry.action as AdminUserDetail['adminActions'][number]['action'],
        operatorEmail: operatorEmails.get(entry.operatorSubject) ?? null,
        at: entry.at.toISOString(),
      })),
    };
  }

  async setBlock(operatorSubject: string, userId: string, reason: string | null): Promise<void> {
    await this.identity.setBlock(userId, reason);
    await this.repo.audit(operatorSubject, reason === null ? 'user_unblocked' : 'user_blocked', userId);
  }

  async metrics(): Promise<AdminMetrics> {
    const now = this.clock.now().getTime();
    const daysAgo = (days: number) => new Date(now - days * MS_PER_DAY);
    const [byRole, pendingCoaches, last7Days, last30Days, events, beta, openCases, overdue] = await Promise.all([
      this.repo.usersByRole(),
      this.repo.pendingCoachCount(),
      this.repo.signUpsSince(daysAgo(WEEK_DAYS)),
      this.repo.signUpsSince(daysAgo(MONTH_DAYS)),
      this.repo.eventsSince(daysAgo(MONTH_DAYS)),
      this.repo.betaMetrics(this.clock.now()),
      this.cases.openByKind(),
      this.cases.overdueCount(this.clock.now()),
    ]);
    const countOf = (role: string) => byRole.find((row) => row.role === role)?._count._all ?? 0;
    return {
      users: { coaches: countOf('coach'), clients: countOf('client'), pendingCoaches },
      cases: {
        open: Object.fromEntries(openCases.map((row) => [row.kind, row._count._all])),
        overdue,
      },
      signUps: { last7Days, last30Days },
      beta,
      events30Days: Object.fromEntries(events.map((row) => [row.type, row._count._all])),
    };
  }
}
