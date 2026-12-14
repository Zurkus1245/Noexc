import { Injectable } from '@nestjs/common';
import type { AdminCasesQuery, CreateCaseRequest } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { overdueSince } from './case-deadlines';

const CASE_SELECT = {
  id: true,
  kind: true,
  status: true,
  title: true,
  note: true,
  requestType: true,
  openedAt: true,
  firstNoticeAt: true,
  finalNoticeAt: true,
  createdBy: true,
  closedAt: true,
  user: { select: { id: true, displayName: true } },
} as const;

export type CaseRow = Prisma.AdminCaseGetPayload<{ select: typeof CASE_SELECT }>;

// ADR 0022. Owned by the admin module.
@Injectable()
export class CasesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(query: AdminCasesQuery): Promise<CaseRow[]> {
    const status = query.status === undefined ? { not: 'closed' as const } : query.status;
    return this.prisma.adminCase.findMany({
      where: { kind: query.kind, status },
      orderBy: { openedAt: 'asc' },
      select: CASE_SELECT,
    });
  }

  create(createdBy: string, request: CreateCaseRequest): Promise<CaseRow> {
    const { openedAt, ...fields } = request;
    return this.prisma.adminCase.create({
      data: { ...fields, openedAt: new Date(openedAt), createdBy },
      select: CASE_SELECT,
    });
  }

  find(id: string) {
    return this.prisma.adminCase.findUnique({
      where: { id },
      select: { kind: true, status: true },
    });
  }

  update(id: string, data: Prisma.AdminCaseUpdateInput): Promise<CaseRow> {
    return this.prisma.adminCase.update({ where: { id }, data, select: CASE_SELECT });
  }

  async userExists(id: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { id } })) === 1;
  }

  openByKind() {
    return this.prisma.adminCase.groupBy({
      by: ['kind'],
      where: { status: { not: 'closed' } },
      _count: { _all: true },
    });
  }

  overdueCount(now: Date): Promise<number> {
    const since = overdueSince(now);
    return this.prisma.adminCase.count({
      where: {
        status: { not: 'closed' },
        OR: [
          { kind: 'subject_request', openedAt: { lt: since.request } },
          { kind: 'incident', firstNoticeAt: null, openedAt: { lt: since.firstNotice } },
          { kind: 'incident', finalNoticeAt: null, openedAt: { lt: since.finalNotice } },
        ],
      },
    });
  }
}
