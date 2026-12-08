import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query, UseInterceptors } from '@nestjs/common';
import {
  type CalendarRangeQuery,
  CalendarRangeQuerySchema,
  type ClientNutritionResponse,
  type CoachNutritionResponse,
  type LocalDate,
  LocalDateSchema,
  type NutritionDay,
  type NutritionDayValues,
  NutritionDayValuesSchema,
  type NutritionTarget,
  type PutOwnNutritionTargetRequest,
  PutOwnNutritionTargetRequestSchema,
  type PutNutritionTargetRequest,
  PutNutritionTargetRequestSchema,
  type User,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { IdempotencyInterceptor } from '../../infra/idempotency/idempotency.interceptor';
import { IdempotentDataSubject } from '../../infra/idempotency/idempotent-data-subject.decorator';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { CoachingService } from '../coaching';
import { NutritionService } from './nutrition.service';

const UUID_PIPE = new ZodValidationPipe(UuidSchema);
const DATE_PIPE = new ZodValidationPipe(LocalDateSchema);
const RANGE_PIPE = new ZodValidationPipe(CalendarRangeQuerySchema);

@Controller('coach/clients/:clientId/nutrition')
export class CoachNutritionController {
  constructor(private readonly nutrition: NutritionService) {}

  @Get()
  get(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Query(RANGE_PIPE) range: CalendarRangeQuery,
  ): Promise<CoachNutritionResponse> {
    return this.nutrition.getForCoach(user, clientId, range);
  }

  @Put('target')
  @IdempotentDataSubject('clientId')
  @UseInterceptors(IdempotencyInterceptor)
  putTarget(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Body(new ZodValidationPipe(PutNutritionTargetRequestSchema)) body: PutNutritionTargetRequest,
  ): Promise<NutritionTarget> {
    return this.nutrition.putTarget(user, clientId, body);
  }
}

// The client's links are read here, not in the service: the service never reaches into the coaching module.
@Controller('client/nutrition')
export class ClientNutritionController {
  constructor(
    private readonly nutrition: NutritionService,
    private readonly coaching: CoachingService,
  ) {}

  @Get()
  async get(@CurrentUser() user: User, @Query(RANGE_PIPE) range: CalendarRangeQuery): Promise<ClientNutritionResponse> {
    return this.nutrition.getForClient(user, range, await this.coaching.findClientLinks(user.id));
  }

  @Put('target')
  putOwnTarget(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(PutOwnNutritionTargetRequestSchema)) body: PutOwnNutritionTargetRequest,
  ): Promise<PutOwnNutritionTargetRequest> {
    return this.nutrition.putOwnTarget(user, body);
  }

  @Put('days/:date')
  putDay(
    @CurrentUser() user: User,
    @Param('date', DATE_PIPE) date: LocalDate,
    @Body(new ZodValidationPipe(NutritionDayValuesSchema)) body: NutritionDayValues,
  ): Promise<NutritionDay> {
    return this.nutrition.putDay(user, date, body);
  }

  @Delete('days/:date')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDay(@CurrentUser() user: User, @Param('date', DATE_PIPE) date: LocalDate): Promise<void> {
    await this.nutrition.deleteDay(user, date);
  }
}
