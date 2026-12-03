import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import {
  CompleteWorkoutLogRequestSchema,
  type CompleteWorkoutLogRequest,
  PutSetLogRequestSchema,
  type PutSetLogRequest,
  type SetLog,
  type StrengthSeriesResponse,
  StartWorkoutLogRequestSchema,
  type StartWorkoutLogRequest,
  type User,
  UuidSchema,
  type WorkoutHistoryRangeQuery,
  WorkoutHistoryRangeQuerySchema,
  type WorkoutHistoryResponse,
  type WorkoutLog,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { IdempotencyInterceptor } from '../../infra/idempotency/idempotency.interceptor';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { WorkoutLogsService } from './workout-logs.service';

const UUID_PIPE = new ZodValidationPipe(UuidSchema);
const HISTORY_RANGE_PIPE = new ZodValidationPipe(WorkoutHistoryRangeQuerySchema);

// The caller is the data subject of every stored response here, so no @IdempotentDataSubject is needed.
@Controller('client/workout-logs')
export class ClientWorkoutLogsController {
  constructor(private readonly logs: WorkoutLogsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query(HISTORY_RANGE_PIPE) range: WorkoutHistoryRangeQuery,
  ): Promise<WorkoutHistoryResponse> {
    return this.logs.listOwnHistory(user, range);
  }

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  start(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(StartWorkoutLogRequestSchema)) body: StartWorkoutLogRequest,
  ): Promise<WorkoutLog> {
    return this.logs.start(user, body);
  }

  @Get(':logId')
  get(@CurrentUser() user: User, @Param('logId', UUID_PIPE) logId: string): Promise<WorkoutLog> {
    return this.logs.getOwn(user, logId);
  }

  @Put(':logId/sets/:setId')
  putSet(
    @CurrentUser() user: User,
    @Param('logId', UUID_PIPE) logId: string,
    @Param('setId', UUID_PIPE) setId: string,
    @Body(new ZodValidationPipe(PutSetLogRequestSchema)) body: PutSetLogRequest,
  ): Promise<SetLog> {
    return this.logs.putSet(user, logId, setId, body);
  }

  @Delete(':logId/sets/:setId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSet(
    @CurrentUser() user: User,
    @Param('logId', UUID_PIPE) logId: string,
    @Param('setId', UUID_PIPE) setId: string,
  ): Promise<void> {
    await this.logs.deleteSet(user, logId, setId);
  }

  @Post(':logId/complete')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(IdempotencyInterceptor)
  complete(
    @CurrentUser() user: User,
    @Param('logId', UUID_PIPE) logId: string,
    @Body(new ZodValidationPipe(CompleteWorkoutLogRequestSchema)) body: CompleteWorkoutLogRequest,
  ): Promise<WorkoutLog> {
    return this.logs.complete(user, logId, body);
  }
}

// Strength is derived from the client's own completed workouts, so it lives with the logs it reads.
@Controller('client/progress')
export class ClientStrengthController {
  constructor(private readonly logs: WorkoutLogsService) {}

  @Get('strength')
  strength(
    @CurrentUser() user: User,
    @Query(HISTORY_RANGE_PIPE) range: WorkoutHistoryRangeQuery,
  ): Promise<StrengthSeriesResponse> {
    return this.logs.getStrength(user, range);
  }
}

@Controller('coach/clients/:clientId/workout-logs')
export class CoachWorkoutLogsController {
  constructor(private readonly logs: WorkoutLogsService) {}

  @Get(':logId')
  get(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Param('logId', UUID_PIPE) logId: string,
  ): Promise<WorkoutLog> {
    return this.logs.getForCoach(user, clientId, logId);
  }
}
