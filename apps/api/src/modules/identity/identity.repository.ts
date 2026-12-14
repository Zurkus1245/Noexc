import { Injectable } from '@nestjs/common';
import type {
  CoachDecision,
  CoachProfile,
  CreateProfileRequest,
  UpdatePreferencesRequest,
  UpdateProfileRequest,
} from '@noexcuse/contracts';
import { normalizeSearchName } from '@noexcuse/domain';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Prisma } from '../../generated/prisma/client';

@Injectable()
export class IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  createUser(authSubject: string, profile: CreateProfileRequest) {
    return this.prisma.user.create({
      data: {
        authSubject,
        ...profile,
        searchName: normalizeSearchName(profile.displayName),
        // ADR 0019: a coach starts as an application.
        coachApproval: profile.role === 'coach' ? 'pending' : null,
      },
    });
  }

  updateUser(userId: string, patch: UpdateProfileRequest) {
    const searchName = patch.displayName === undefined ? {} : { searchName: normalizeSearchName(patch.displayName) };
    return this.prisma.user.update({ where: { id: userId }, data: { ...patch, ...searchName } });
  }

  updatePreferences(userId: string, preferences: UpdatePreferencesRequest) {
    return this.prisma.user.update({ where: { id: userId }, data: preferences });
  }

  // ADR 0019: only a pending application changes; false when there is none for this id.
  async decideCoachApplication(userId: string, decision: CoachDecision): Promise<boolean> {
    const { count } = await this.prisma.user.updateMany({ where: { id: userId, coachApproval: 'pending' }, data: { coachApproval: decision } });
    return count === 1;
  }

  // ADR 0021: the block and the end of the person's sessions in one transaction; null when there is no such user.
  async setBlock(userId: string, block: { reason: string; at: Date } | null, endSessions: (tx: Prisma.TransactionClient, subject: string) => Promise<void>): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId },
        data: block === null ? { blockedAt: null, blockReason: null } : { blockedAt: block.at, blockReason: block.reason },
      });
      if (count === 0) return false;
      if (block !== null) {
        const { authSubject } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { authSubject: true } });
        await endSessions(tx, authSubject);
      }
      return true;
    });
  }

  updateCoachProfile(userId: string, profile: CoachProfile) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { specializations: profile.specializations, experienceYears: profile.experienceYears },
    });
  }

  // One transaction: the foreign module closes its own rows first, then the user row goes.
  // Consents are removed by ON DELETE CASCADE on the user foreign key. Stored responses go both when the user sent
  // them and when they carry the user's data on someone else's request (a coach writing the client's plan).
  deleteAccount(
    userId: string,
    authSubject: string,
    closeForeignRows: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await closeForeignRows(tx);
      await tx.idempotencyRecord.deleteMany({ where: { OR: [{ subject: authSubject }, { dataSubjectId: userId }] } });
      await tx.user.delete({ where: { id: userId } });
    });
  }
}
