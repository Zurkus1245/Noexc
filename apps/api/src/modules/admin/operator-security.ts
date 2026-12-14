import { Inject, Injectable } from '@nestjs/common';
import type { AdminOperatorsResponse, AdminSessionsResponse, OperatorResetResponse } from '@noexcuse/contracts';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { ApiError } from '../../common/errors/api-error';
import { KeyedHasher } from '../../common/hashing/keyed-hasher';
import { PrismaService } from '../../common/prisma/prisma.service';
import { type AppConfig, CONFIG } from '../../config/config';
import { AdminRepository } from './admin.repository';
import { hashBackupCode, newBackupCodes } from './backup-codes';
import { OperatorAlerts } from './operator-alerts';
import { Operators } from './operators';
import { seal } from './secret-box';
import { newTotpSecret, otpauthUri, toBase32 } from './totp';

const NOT_FOUND_STATUS = 404;
const ISSUER = 'GymBro Admin';

export type SecondFactor = { totp?: string; backupCode?: string };

// ADR 0023: backup codes, an operator's own admin sessions, and a reset of another operator.
@Injectable()
export class OperatorSecurity {
  private readonly key: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: KeyedHasher,
    private readonly operators: Operators,
    private readonly audit: AdminRepository,
    private readonly alerts: OperatorAlerts,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CONFIG) config: AppConfig,
  ) {
    if (config.admin === null) throw new Error('ADMIN_TOTP_KEY is required for the admin app');
    this.key = config.admin.totpKey;
  }

  // The authenticator code, or one unused backup code, spent atomically. Returns which one matched.
  async verify(subject: string, factor: SecondFactor): Promise<'totp' | 'backup_code' | null> {
    if (factor.totp !== undefined) return (await this.operators.verifyCode(subject, factor.totp)) ? 'totp' : null;
    if (factor.backupCode === undefined || !(await this.operators.isOperator(subject))) return null;
    const { count } = await this.prisma.operatorBackupCode.updateMany({
      where: {
        operatorSubject: subject,
        codeHash: hashBackupCode(this.hasher, factor.backupCode),
        usedAt: null,
      },
      data: { usedAt: this.clock.now() },
    });
    return count === 1 ? 'backup_code' : null;
  }

  async signedIn(subject: string, factor: 'totp' | 'backup_code'): Promise<void> {
    await this.audit.audit(subject, 'sign_in');
    await this.alerts.security(factor === 'totp' ? 'sign_in' : 'sign_in_backup_code', await this.operators.emailOf(subject));
  }

  async regenerateBackupCodes(subject: string): Promise<string[]> {
    const shown = await this.replaceBackupCodes(subject);
    await this.audit.audit(subject, 'backup_codes_regenerated');
    await this.alerts.security('backup_codes_regenerated', await this.operators.emailOf(subject));
    return shown;
  }

  async sessions(subject: string): Promise<AdminSessionsResponse> {
    const rows = await this.prisma.authSession.findMany({
      where: { subject, secondFactor: true },
      orderBy: { lastUsedAt: 'desc' },
      select: { id: true, createdAt: true, lastUsedAt: true },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        lastUsedAt: row.lastUsedAt.toISOString(),
      })),
    };
  }

  async endSession(subject: string, sessionId: string): Promise<void> {
    const { count } = await this.prisma.authSession.deleteMany({
      where: { id: sessionId, subject, secondFactor: true },
    });
    if (count === 0) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No such session');
    await this.audit.audit(subject, 'session_ended');
  }

  async list(subject: string): Promise<AdminOperatorsResponse> {
    const rows = await this.prisma.operator.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, subject: true, createdAt: true },
    });
    const emails = await this.audit.emails(rows.map((row) => row.subject));
    const left = await this.prisma.operatorBackupCode.groupBy({
      by: ['operatorSubject'],
      where: { usedAt: null },
      _count: { _all: true },
    });
    const leftOf = new Map(left.map((row) => [row.operatorSubject, row._count._all]));
    return {
      items: rows.map((row) => ({
        id: row.id,
        email: emails.get(row.subject) ?? null,
        createdAt: row.createdAt.toISOString(),
        isMe: row.subject === subject,
        backupCodesLeft: leftOf.get(row.subject) ?? 0,
      })),
    };
  }

  // Never for oneself: a lost phone is reset by a colleague who has their own second factor.
  async reset(actor: string, operatorId: string): Promise<OperatorResetResponse> {
    const target = await this.prisma.operator.findUnique({
      where: { id: operatorId },
      select: { subject: true },
    });
    if (target === null || target.subject === actor) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No such operator');
    const secret = newTotpSecret();
    await this.prisma.$transaction([
      this.prisma.operator.update({
        where: { id: operatorId },
        data: { totpSecret: seal(this.key, secret), totpLastStep: null },
      }),
      this.prisma.authSession.deleteMany({
        where: { subject: target.subject, secondFactor: true },
      }),
    ]);
    const backupCodes = await this.replaceBackupCodes(target.subject);
    const email = (await this.operators.emailOf(target.subject)) ?? '';
    await this.audit.audit(actor, 'operator_reset');
    await this.alerts.security('operator_reset', await this.operators.emailOf(actor));
    return { secret: toBase32(secret), otpauth: otpauthUri(secret, ISSUER, email), backupCodes };
  }

  private async replaceBackupCodes(subject: string): Promise<string[]> {
    const { shown, hashes } = newBackupCodes(this.hasher);
    await this.prisma.$transaction([
      this.prisma.operatorBackupCode.deleteMany({ where: { operatorSubject: subject } }),
      this.prisma.operatorBackupCode.createMany({
        data: hashes.map((codeHash) => ({ operatorSubject: subject, codeHash })),
      }),
    ]);
    return shown;
  }
}
