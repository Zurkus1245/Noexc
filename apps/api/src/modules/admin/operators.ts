import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { PrismaService } from '../../common/prisma/prisma.service';
import { type AppConfig, CONFIG } from '../../config/config';
import { open } from './secret-box';
import { matchStep } from './totp';

// Who may use the admin app (ADR 0020). Rows are written only by the `admins` server command.
@Injectable()
export class Operators {
  private readonly key: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) config: AppConfig,
  ) {
    if (config.admin === null) throw new Error('ADMIN_TOTP_KEY is required for the admin app');
    this.key = config.admin.totpKey;
  }

  async isOperator(subject: string): Promise<boolean> {
    return (await this.prisma.operator.count({ where: { subject } })) === 1;
  }

  // Accepts a code once: the step is stored only if no parallel request stored it or a later one first.
  async verifyCode(subject: string, code: string): Promise<boolean> {
    const operator = await this.prisma.operator.findUnique({ where: { subject } });
    if (operator === null) return false;
    const lastStep = operator.totpLastStep === null ? null : Number(operator.totpLastStep);
    const step = matchStep(open(this.key, operator.totpSecret), code, this.clock.now(), lastStep);
    if (step === null) return false;
    const { count } = await this.prisma.operator.updateMany({
      where: { subject, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    });
    return count === 1;
  }

  async emailOf(subject: string): Promise<string | null> {
    return (await this.prisma.emailIdentity.findUnique({ where: { subject } }))?.email ?? null;
  }

  async subjectOfEmail(email: string): Promise<string | null> {
    return (await this.prisma.emailIdentity.findUnique({ where: { email } }))?.subject ?? null;
  }
}
