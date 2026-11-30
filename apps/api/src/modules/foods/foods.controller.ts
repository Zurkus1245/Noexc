import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, UseInterceptors } from '@nestjs/common';
import {
  BarcodeSchema,
  type CreateFoodEntryRequest,
  CreateFoodEntryRequestSchema,
  type CreateUserFoodRequest,
  CreateUserFoodRequestSchema,
  type FoodEntry,
  type FoodItem,
  type FoodSearchQuery,
  FoodSearchQuerySchema,
  type FoodSearchResponse,
  type User,
  type UserFoodsResponse,
  UuidSchema,
} from '@noexcuse/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { IdempotencyInterceptor } from '../../infra/idempotency/idempotency.interceptor';
import { CurrentUser } from '../auth/session/current-user.decorator';
import { FoodsService } from './foods.service';

const UUID_PIPE = new ZodValidationPipe(UuidSchema);

@Controller('foods')
export class FoodsController {
  constructor(private readonly foods: FoodsService) {}

  @Get('search')
  search(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(FoodSearchQuerySchema)) query: FoodSearchQuery,
  ): Promise<FoodSearchResponse> {
    return this.foods.search(user, query);
  }

  @Get('barcode/:code')
  barcode(@CurrentUser() user: User, @Param('code', new ZodValidationPipe(BarcodeSchema)) code: string): Promise<FoodItem> {
    return this.foods.byBarcode(user, code);
  }
}

// The caller is the data subject of every stored response here, so no @IdempotentDataSubject is needed.
@Controller('client')
export class ClientFoodsController {
  constructor(private readonly foods: FoodsService) {}

  @Get('foods')
  list(@CurrentUser() user: User): Promise<UserFoodsResponse> {
    return this.foods.listOwnFoods(user);
  }

  @Post('foods')
  @UseInterceptors(IdempotencyInterceptor)
  create(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(CreateUserFoodRequestSchema)) body: CreateUserFoodRequest,
  ): Promise<FoodItem> {
    return this.foods.createOwnFood(user, body);
  }

  @Delete('foods/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(@CurrentUser() user: User, @Param('id', UUID_PIPE) id: string): Promise<void> {
    await this.foods.archiveOwnFood(user, id);
  }

  @Post('food-entries')
  @UseInterceptors(IdempotencyInterceptor)
  createEntry(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(CreateFoodEntryRequestSchema)) body: CreateFoodEntryRequest,
  ): Promise<FoodEntry> {
    return this.foods.createEntry(user, body);
  }

  @Delete('food-entries/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteEntry(@CurrentUser() user: User, @Param('id', UUID_PIPE) id: string): Promise<void> {
    await this.foods.deleteEntry(user, id);
  }
}
