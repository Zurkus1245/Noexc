import { Injectable } from '@nestjs/common';
import type {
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
      data: { authSubject, ...profile, searchName: normalizeSearchName(profile.displayName) },
    });
  }

  updateUser(userId: string, patch: UpdateProfileRequest) {
    const searchName = patch.displayName === undefined ? {} : { searchName: normalizeSearchName(patch.displayName) };
    return this.prisma.user.update({ where: { id: userId }, data: { ...patch, ...searchName } });
  }

  updatePreferences(userId: string, preferences: UpdatePreferencesRequest) {
    return this.prisma.user.update({ where: { id: userId }, data: preferences });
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
