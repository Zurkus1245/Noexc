import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';
import {
  type BodyEntriesPage,
  type BodyEntry,
  type BodyEntryValues,
  BodyEntryValuesSchema,
  type ClientProgressResponse,
  type LocalDate,
  LocalDateSchema,
  type PageQuery,
  PageQuerySchema,
  type User,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { ProgressService } from './progress.service';

const UUID_PIPE = new ZodValidationPipe(UuidSchema);
const DATE_PIPE = new ZodValidationPipe(LocalDateSchema);
const PAGE_PIPE = new ZodValidationPipe(PageQuerySchema);

// Read-only for the coach: no write route exists on this side.
@Controller('coach/clients/:clientId/body')
export class CoachProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Param('clientId', UUID_PIPE) clientId: string,
    @Query(PAGE_PIPE) query: PageQuery,
  ): Promise<BodyEntriesPage> {
    return this.progress.listForCoach(user, clientId, query);
  }
}

@Controller('client')
export class ClientProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('body')
  list(@CurrentUser() user: User, @Query(PAGE_PIPE) query: PageQuery): Promise<BodyEntriesPage> {
    return this.progress.listOwn(user, query);
  }

  @Put('body/:date')
  put(
    @CurrentUser() user: User,
    @Param('date', DATE_PIPE) date: LocalDate,
    @Body(new ZodValidationPipe(BodyEntryValuesSchema)) body: BodyEntryValues,
  ): Promise<BodyEntry> {
    return this.progress.putEntry(user, date, body);
  }

  @Delete('body/:date')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: User, @Param('date', DATE_PIPE) date: LocalDate): Promise<void> {
    await this.progress.deleteEntry(user, date);
  }

  @Get('progress')
  state(@CurrentUser() user: User): Promise<ClientProgressResponse> {
    return this.progress.getProgressState(user);
  }
}
