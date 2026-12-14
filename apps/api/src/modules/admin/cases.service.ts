import { Inject, Injectable } from '@nestjs/common';
import type { AdminCase, AdminCasesQuery, CreateCaseRequest, UpdateCaseRequest } from '@noexcuse/contracts';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { ApiError } from '../../common/errors/api-error';
import type { Prisma } from '../../generated/prisma/client';
import { AdminRepository } from './admin.repository';
import { caseDeadlines } from './case-deadlines';
import { type CaseRow, CasesRepository } from './cases.repository';

const NOT_FOUND_STATUS = 404;
const UNPROCESSABLE_STATUS = 422;

const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

// The register of ADR 0022. Every create and change is audited.
@Injectable()
export class CasesService {
  constructor(
    private readonly repo: CasesRepository,
    private readonly admin: AdminRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(query: AdminCasesQuery): Promise<AdminCase[]> {
    return this.present(await this.repo.list(query));
  }

  async create(operatorSubject: string, request: CreateCaseRequest): Promise<AdminCase> {
    if (request.userId !== null && !(await this.repo.userExists(request.userId))) {
      throw new ApiError(UNPROCESSABLE_STATUS, 'VALIDATION_FAILED', 'No such user', [{ path: 'userId', message: 'not found' }]);
    }
    const row = await this.repo.create(operatorSubject, request);
    await this.admin.audit(operatorSubject, 'case_created', row.user?.id ?? null);
    return toCase(row, await this.admin.emails([row.createdBy]));
  }

  async update(operatorSubject: string, id: string, change: UpdateCaseRequest): Promise<AdminCase> {
    const current = await this.repo.find(id);
    if (current === null) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No such case');
    const marksNotice = change.firstNoticeSent === true || change.finalNoticeSent === true;
    if (marksNotice && current.kind !== 'incident') {
      throw new ApiError(UNPROCESSABLE_STATUS, 'VALIDATION_FAILED', 'Notices belong to incidents', [
        { path: 'firstNoticeSent', message: 'incident only' },
      ]);
    }
    const now = this.clock.now();
    const data: Prisma.AdminCaseUpdateInput = {
      ...(change.note === undefined ? {} : { note: change.note }),
      ...(change.status === undefined ? {} : { status: change.status, closedAt: change.status === 'closed' ? now : null }),
      ...(change.firstNoticeSent ? { firstNoticeAt: now } : {}),
      ...(change.finalNoticeSent ? { finalNoticeAt: now } : {}),
    };
    const row = await this.repo.update(id, data);
    await this.admin.audit(operatorSubject, 'case_updated', row.user?.id ?? null);
    return toCase(row, await this.admin.emails([row.createdBy]));
  }

  private async present(rows: CaseRow[]): Promise<AdminCase[]> {
    const emails = await this.admin.emails([...new Set(rows.map((row) => row.createdBy))]);
    return rows.map((row) => toCase(row, emails));
  }
}

function toCase(row: CaseRow, emails: ReadonlyMap<string, string>): AdminCase {
  const { dueAt, finalDueAt } = caseDeadlines(row.kind, row.openedAt);
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    title: row.title,
    note: row.note,
    user: row.user,
    requestType: row.requestType,
    openedAt: row.openedAt.toISOString(),
    dueAt: iso(dueAt),
    finalDueAt: iso(finalDueAt),
    firstNoticeAt: iso(row.firstNoticeAt),
    finalNoticeAt: iso(row.finalNoticeAt),
    createdByEmail: emails.get(row.createdBy) ?? null,
    closedAt: iso(row.closedAt),
  };
}
