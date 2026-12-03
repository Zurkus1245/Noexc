import { Injectable } from '@nestjs/common';
import type { BodyEntryValues } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';

// Owns BodyEntry. One row per client and local date.
@Injectable()
export class ProgressRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Keyset on date desc (unique per client). notBefore bounds the coach's view to the link window.
  listEntries(clientId: string, opts: { before: Date | null; notBefore: Date | null; take: number }) {
    const date = {
      ...(opts.before === null ? {} : { lt: opts.before }),
      ...(opts.notBefore === null ? {} : { gte: opts.notBefore }),
    };
    return this.prisma.bodyEntry.findMany({
      where: { clientId, ...(Object.keys(date).length === 0 ? {} : { date }) },
      orderBy: { date: 'desc' },
      take: opts.take,
    });
  }

  latestWeight(clientId: string) {
    return this.prisma.bodyEntry.findFirst({
      where: { clientId, weightKg: { not: null } },
      orderBy: { date: 'desc' },
      select: { weightKg: true },
    });
  }

  listAll(clientId: string) {
    return this.prisma.bodyEntry.findMany({ where: { clientId }, orderBy: { date: 'desc' } });
  }

  // The date is the record's identity: saving the same date again replaces every field.
  upsertEntry(clientId: string, date: Date, values: BodyEntryValues) {
    return this.prisma.bodyEntry.upsert({
      where: { clientId_date: { clientId, date } },
      create: { clientId, date, ...values },
      update: values,
    });
  }

  async deleteEntry(clientId: string, date: Date): Promise<number> {
    const { count } = await this.prisma.bodyEntry.deleteMany({ where: { clientId, date } });
    return count;
  }
}
