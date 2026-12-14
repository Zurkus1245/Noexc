import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  type AdminCase,
  type AdminCasesQuery,
  AdminCasesQuerySchema,
  type AdminCasesResponse,
  type CreateCaseRequest,
  CreateCaseRequestSchema,
  type UpdateCaseRequest,
  UpdateCaseRequestSchema,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { Public } from '../auth/public.decorator';
import { CurrentSubject } from '../auth/session/current-user.decorator';
import { AdminGuard } from './admin.guard';
import { CasesService } from './cases.service';

// ADR 0022, behind the same 404 guard as the rest of the admin API (ADR 0020).
@Public()
@UseGuards(AdminGuard)
@Controller('admin/cases')
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Get()
  async list(@Query(new ZodValidationPipe(AdminCasesQuerySchema)) query: AdminCasesQuery): Promise<AdminCasesResponse> {
    return { items: await this.cases.list(query) };
  }

  @Post()
  create(@CurrentSubject() subject: string, @Body(new ZodValidationPipe(CreateCaseRequestSchema)) body: CreateCaseRequest): Promise<AdminCase> {
    return this.cases.create(subject, body);
  }

  @Patch(':caseId')
  update(
    @CurrentSubject() subject: string,
    @Param('caseId', new ZodValidationPipe(UuidSchema)) caseId: string,
    @Body(new ZodValidationPipe(UpdateCaseRequestSchema)) body: UpdateCaseRequest,
  ): Promise<AdminCase> {
    return this.cases.update(subject, caseId, body);
  }
}
