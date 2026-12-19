import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import {
  CompleteWorkoutLogRequestSchema,
  type CompleteWorkoutLogRequest,
  DeleteSetLogQuerySchema,
  type DeleteSetLogQuery,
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
  type WorkoutStreakResponse,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { IdempotencyInterceptor } from '../../infra/idempotency/idempotency.interceptor';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { CoachingService } from '../coaching';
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
    @Query(new ZodValidationPipe(DeleteSetLogQuerySchema)) query: DeleteSetLogQuery,
  ): Promise<void> {
    await this.logs.deleteSet(user, logId, setId, query);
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

// Strength and streak are derived from the client's own completed workouts, so they live with the logs they read.
// The links are read here (see ClientPlansController): a paused link's missed day is not a miss.
@Controller('client/progress')
export class ClientTrainingProgressController {
  constructor(
    private readonly logs: WorkoutLogsService,
    private readonly coaching: CoachingService,
  ) {}

  @Get('strength')
  strength(
    @CurrentUser() user: User,
    @Query(HISTORY_RANGE_PIPE) range: WorkoutHistoryRangeQuery,
  ): Promise<StrengthSeriesResponse> {
    return this.logs.getStrength(user, range);
  }

  @Get('streak')
  async streak(@CurrentUser() user: User): Promise<WorkoutStreakResponse> {
    return this.logs.getStreak(user, await this.coaching.findClientLinks(user.id));
  }
}

@Controller('coach/clients/:clientId/workout-logs')
export class CoachWorkoutLogsController {
  constructor(private readonly logs: WorkoutLogsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Query(HISTORY_RANGE_PIPE) range: WorkoutHistoryRangeQuery,
  ): Promise<WorkoutHistoryResponse> {
    return this.logs.listHistoryForCoach(user, clientId, range);
  }

  @Get(':logId')
  get(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Param('logId', UUID_PIPE) logId: string,
  ): Promise<WorkoutLog> {
    return this.logs.getForCoach(user, clientId, logId);
  }
}

// The client's strength as the coach sees it: from the logs of the current link only.
@Controller('coach/clients/:clientId/progress')
export class CoachTrainingProgressController {
  constructor(private readonly logs: WorkoutLogsService) {}

  @Get('strength')
  strength(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Query(HISTORY_RANGE_PIPE) range: WorkoutHistoryRangeQuery,
  ): Promise<StrengthSeriesResponse> {
    return this.logs.getStrengthForCoach(user, clientId, range);
  }
}
