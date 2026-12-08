import { Inject, Injectable } from '@nestjs/common';
import { type PutSurveyRequest, SURVEY_AGE_RANGE, type User } from '@noexcuse/contracts';
import { ageOn, todayInTimeZone } from '@noexcuse/domain';
import { ApiError } from '../../common/errors/api-error';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { isRecordNotFound } from '../../common/prisma/prisma-errors';
import { assertRole } from '../../common/request/assert-role';
import { AccessPolicy } from '../coaching';
import { profileRequired } from '../auth/session/session.service';
import { toSurvey } from './survey.mapper';
import { SurveyRepository } from './survey.repository';

const NOT_FOUND_STATUS = 404;
const UNPROCESSABLE_STATUS = 422;

// The onboarding survey of a client: health data, written only with the client's own health_data consent.
@Injectable()
export class SurveyService {
  constructor(
    private readonly repo: SurveyRepository,
    private readonly access: AccessPolicy,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(client: User): Promise<PutSurveyRequest> {
    assertRole(client, 'client');
    const survey = await this.ownSurvey(client.id);
    if (survey === null) throw new ApiError(NOT_FOUND_STATUS, 'NOT_FOUND', 'Not found');
    return survey;
  }

  async put(client: User, body: PutSurveyRequest): Promise<PutSurveyRequest> {
    assertRole(client, 'client');
    await this.access.assertOwnHealthConsent(client.id);
    const age = ageOn(body.birthDate, todayInTimeZone(client.timezone, this.clock.now()));
    if (age < SURVEY_AGE_RANGE.min || age > SURVEY_AGE_RANGE.max) throw ageOutOfRange();
    try {
      await this.repo.save(client.id, body);
    } catch (error) {
      // The account was deleted after the caller authenticated: the row to update is gone.
      if (isRecordNotFound(error)) throw profileRequired();
      throw error;
    }
    return body;
  }

  // CLIENT_TRAINING_TIME_READER for coaching, which checks the coach's access before asking. A time is kept even
  // while the rest of the survey is incomplete.
  async trainingTimeOf(clientId: string): Promise<string | null> {
    return (await this.repo.find(clientId))?.trainingTime ?? null;
  }

  // The survey of any user, or null while incomplete. Other modules read it through this method only.
  async ownSurvey(userId: string): Promise<PutSurveyRequest | null> {
    const row = await this.repo.find(userId);
    return row === null ? null : toSurvey(row);
  }
}

function ageOutOfRange(): ApiError {
  return new ApiError(
    UNPROCESSABLE_STATUS,
    'AGE_OUT_OF_RANGE',
    `GymBro is for adults aged ${SURVEY_AGE_RANGE.min} to ${SURVEY_AGE_RANGE.max}`,
  );
}
