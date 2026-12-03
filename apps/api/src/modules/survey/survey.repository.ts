import { Injectable } from '@nestjs/common';
import type { PutSurveyRequest } from '@noexcuse/contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import { toDbDate } from '../../common/prisma/db-date';
import type { User } from '../../generated/prisma/client';

export type SurveyRow = Pick<User, 'birthDate' | 'sex' | 'heightCm' | 'goal' | 'level' | 'trainingDays' | 'trainingTime'>;

// Owns the survey columns of User (health data, ADR 0014). Deleting the user row removes them with the account.
const SURVEY_SELECT = {
  birthDate: true,
  sex: true,
  heightCm: true,
  goal: true,
  level: true,
  trainingDays: true,
  trainingTime: true,
} as const;

@Injectable()
export class SurveyRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(userId: string): Promise<SurveyRow | null> {
    return this.prisma.user.findUnique({ where: { id: userId }, select: SURVEY_SELECT });
  }

  // The whole survey is written at once, so the columns are either all set or all null.
  save(userId: string, survey: PutSurveyRequest) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        birthDate: toDbDate(survey.birthDate),
        sex: survey.sex,
        heightCm: survey.heightCm,
        goal: survey.goal,
        level: survey.level,
        trainingDays: survey.trainingDays,
        trainingTime: survey.trainingTime,
      },
      select: SURVEY_SELECT,
    });
  }
}
