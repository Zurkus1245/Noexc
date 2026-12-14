import { Inject, Injectable } from '@nestjs/common';
import type {
  AccountExport,
  CoachDecision,
  CoachProfile,
  CreateProfileRequest,
  UpdatePreferencesRequest,
  UpdateProfileRequest,
  User,
} from '@noexcuse/contracts';
import { ApiError } from '../../common/errors/api-error';
import { assertRole } from '../../common/request/assert-role';
import { isRecordNotFound, isUniqueViolation } from '../../common/prisma/prisma-errors';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { ConsentService } from '../consent/consent.service';
import { CoachingService } from '../coaching/coaching.service';
import { profileRequired, SessionService } from '../auth/session/session.service';
import { toUser } from '../auth/session/user.mapper';
import { PlansService } from '../plans/plans.service';
import { FoodsService } from '../foods/foods.service';
import { NutritionService } from '../nutrition/nutrition.service';
import { ProgressService } from '../progress/progress.service';
import { WorkoutLogsService } from '../workout-logs/workout-logs.service';
import { SurveyService } from '../survey/survey.service';
import { AuthAccounts } from '../auth/accounts/auth-accounts.service';
import { IdentityRepository } from './identity.repository';

const CONFLICT_STATUS = 409;
const NOT_FOUND_STATUS = 404;

@Injectable()
export class IdentityService {
  constructor(
    private readonly users: IdentityRepository,
    private readonly coaching: CoachingService,
    private readonly consents: ConsentService,
    private readonly session: SessionService,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly plans: PlansService,
    private readonly workoutLogs: WorkoutLogsService,
    private readonly nutrition: NutritionService,
    private readonly progress: ProgressService,
    private readonly foods: FoodsService,
    private readonly survey: SurveyService,
    private readonly authAccounts: AuthAccounts,
  ) {}

  async createProfile(authSubject: string, profile: CreateProfileRequest): Promise<User> {
    if ((await this.session.findProfileBySubject(authSubject)) !== null) throw profileExists();
    try {
      return toUser(await this.users.createUser(authSubject, profile));
    } catch (error) {
      // Two concurrent creates for one subject: the unique index decides, the loser gets the same answer.
      if (isUniqueViolation(error)) throw profileExists();
      throw error;
    }
  }

  async updateProfile(userId: string, patch: UpdateProfileRequest): Promise<User> {
    try {
      return toUser(await this.users.updateUser(userId, patch));
    } catch (error) {
      // The account was deleted after the caller authenticated: the row to update is gone.
      if (isRecordNotFound(error)) throw profileRequired();
      throw error;
    }
  }

  async updatePreferences(client: User, preferences: UpdatePreferencesRequest): Promise<User> {
    assertRole(client, 'client');
    try {
      return toUser(await this.users.updatePreferences(client.id, preferences));
    } catch (error) {
      // The account was deleted after the caller authenticated: the row to update is gone.
      if (isRecordNotFound(error)) throw profileRequired();
      throw error;
    }
  }

  async updateCoachProfile(coach: User, profile: CoachProfile): Promise<CoachProfile> {
    assertRole(coach, 'coach');
    try {
      await this.users.updateCoachProfile(coach.id, profile);
      return profile;
    } catch (error) {
      if (isRecordNotFound(error)) throw profileRequired();
      throw error;
    }
  }

  // The operator's decision on a coach application (ADR 0019, from the admin app of ADR 0020).
  async decideCoachApplication(userId: string, decision: CoachDecision): Promise<void> {
    if (!(await this.users.decideCoachApplication(userId, decision))) {
      throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No pending coach application');
    }
  }

  // ADR 0021: blocking ends every session; the account keeps its data and its rights to export and delete it.
  async setBlock(userId: string, reason: string | null): Promise<void> {
    const block = reason === null ? null : { reason, at: this.clock.now() };
    if (!(await this.users.setBlock(userId, block, (tx, subject) => this.authAccounts.endSessions(tx, subject)))) {
      throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'No such user');
    }
  }

  async exportAccount(user: User): Promise<AccountExport> {
    const [consents, coaching] = await Promise.all([this.consents.list(user.id), this.coaching.exportAccountData(user.id)]);
    const [health, logs, nutrition, body, food, survey] = await Promise.all([
      this.plans.exportClientData(user.id, user.timezone, coaching.links),
      this.workoutLogs.exportClientData(user.id),
      this.nutrition.exportClientData(user.id, coaching.links),
      this.progress.exportClientData(user.id),
      this.foods.exportClientData(user.id),
      this.survey.ownSurvey(user.id),
    ]);
    return {
      exportedAt: this.clock.now().toISOString(),
      user,
      consents,
      links: coaching.links,
      invites: coaching.invites,
      plans: health.plans,
      calendarEntries: health.calendarEntries,
      workoutLogs: logs.workoutLogs,
      ...nutrition,
      ...body,
      ...food,
      survey,
    };
  }

  async deleteAccount(userId: string, authSubject: string): Promise<void> {
    await this.users.deleteAccount(userId, authSubject, async (tx) => {
      await this.coaching.closeAllForUser(userId, tx);
      await this.authAccounts.erase(tx, authSubject);
    });
  }
}

function profileExists(): ApiError {
  return new ApiError(CONFLICT_STATUS, 'PROFILE_EXISTS', 'A profile already exists for this account');
}
