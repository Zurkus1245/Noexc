import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { idleLimitMs } from './session-idle';

export type Db = Prisma.TransactionClient;

export type NewSession = { id: string; subject: string; currentHash: string; lastUsedAt: Date; secondFactor: boolean };

// Owns EmailIdentity, SignInCode and AuthSession. No other module reads them.
@Injectable()
export class AuthAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // A new code replaces the pending one; codes that expired meanwhile, of anyone, are cleared on the way.
  async saveCode(code: { addressKey: string; codeHash: string; expiresAt: Date }, now: Date): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.signInCode.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.signInCode.upsert({
        where: { addressKey: code.addressKey },
        create: code,
        update: { codeHash: code.codeHash, expiresAt: code.expiresAt, attempts: 0 },
      }),
    ]);
  }

  // Counts the attempt before the code is compared, in one statement, so parallel guesses cannot exceed the limit.
  async takeAttempt(addressKey: string, maxAttempts: number, now: Date): Promise<string | null> {
    const [row] = await this.prisma.$queryRaw<{ codeHash: string }[]>`
      UPDATE "SignInCode" SET "attempts" = "attempts" + 1
      WHERE "addressKey" = ${addressKey} AND "attempts" < ${maxAttempts} AND "expiresAt" > ${now}
      RETURNING "codeHash"`;
    return row?.codeHash ?? null;
  }

  // Only one of two parallel requests with the right code deletes the row, so a code opens one session.
  async consumeCode(addressKey: string, codeHash: string): Promise<boolean> {
    const { count } = await this.prisma.signInCode.deleteMany({ where: { addressKey, codeHash } });
    return count === 1;
  }

  // The first sign-in of an address creates its subject; a parallel first sign-in finds the same row.
  async subjectOf(email: string, newSubject: string): Promise<string> {
    const row = await this.prisma.emailIdentity.upsert({ where: { email }, create: { email, subject: newSubject }, update: {} });
    return row.subject;
  }

  async createSession(session: NewSession): Promise<void> {
    await this.prisma.authSession.create({ data: session });
  }

  findSession(id: string) {
    return this.prisma.authSession.findUnique({ where: { id } });
  }

  // Replaces the hashes only if no other refresh changed them since they were read.
  async rotateSession(
    id: string,
    seen: { currentHash: string; previousHash: string | null },
    next: { currentHash: string; previousHash: string; lastUsedAt: Date },
  ): Promise<boolean> {
    const { count } = await this.prisma.authSession.updateMany({ where: { id, ...seen }, data: next });
    return count === 1;
  }

  async purgeExpiredCodes(now: Date): Promise<number> {
    return (await this.prisma.signInCode.deleteMany({ where: { expiresAt: { lt: now } } })).count;
  }

  // Sessions a refresh would refuse anyway.
  async purgeIdleSessions(now: Date): Promise<number> {
    const idle = [true, false].map((secondFactor) => ({
      secondFactor,
      lastUsedAt: { lt: new Date(now.getTime() - idleLimitMs(secondFactor)) },
    }));
    return (await this.prisma.authSession.deleteMany({ where: { OR: idle } })).count;
  }

  async deleteSession(id: string): Promise<void> {
    await this.prisma.authSession.deleteMany({ where: { id } });
  }

  async deleteSessionByHash(id: string, hash: string): Promise<void> {
    await this.prisma.authSession.deleteMany({ where: { id, OR: [{ currentHash: hash }, { previousHash: hash }] } });
  }

  async deleteSessionsOf(tx: Db, subject: string): Promise<void> {
    await tx.authSession.deleteMany({ where: { subject } });
  }

  // Part of account deletion: the address and every session of the subject go in the caller's transaction.
  async eraseSubject(tx: Db, subject: string): Promise<void> {
    await tx.authSession.deleteMany({ where: { subject } });
    await tx.emailIdentity.deleteMany({ where: { subject } });
  }
}
