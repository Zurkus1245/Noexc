import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import {
  type ClientFlagResponse,
  type CoachClientDetail,
  type CoachClientPage,
  type CoachClientsQuery,
  CoachClientsQuerySchema,
  type SetClientFlagRequest,
  SetClientFlagRequestSchema,
  UuidSchema,
  type TodayQueueResponse,
  type User,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { CoachingService } from './coaching.service';

@Controller('coach/clients')
export class CoachClientsController {
  constructor(private readonly coaching: CoachingService) {}

  @Get()
  listClients(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(CoachClientsQuerySchema)) query: CoachClientsQuery,
  ): Promise<CoachClientPage> {
    return this.coaching.listClients(user, query);
  }

  @Get(':clientId')
  getClient(
    @CurrentUser() user: User,
    @Param('clientId', new ZodValidationPipe(UuidSchema)) clientId: string,
  ): Promise<CoachClientDetail> {
    return this.coaching.getClientDetail(user, clientId);
  }

  @Put(':clientId/flag')
  setFlag(
    @CurrentUser() user: User,
    @Param('clientId', new ZodValidationPipe(UuidSchema)) clientId: string,
    @Body(new ZodValidationPipe(SetClientFlagRequestSchema)) body: SetClientFlagRequest,
  ): Promise<ClientFlagResponse> {
    return this.coaching.setClientFlag(user, clientId, body.text);
  }
}

@Controller('coach/today')
export class CoachTodayController {
  constructor(private readonly coaching: CoachingService) {}

  @Get()
  queue(@CurrentUser() user: User): Promise<TodayQueueResponse> {
    return this.coaching.todayQueue(user);
  }
}
