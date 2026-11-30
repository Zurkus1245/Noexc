import { Module } from '@nestjs/common';
import { InfraModule } from '../../infra/infra.module';
import { SessionModule } from '../auth/session/session.module';
import { CoachingModule } from '../coaching';
import { ClientFoodsController, FoodsController } from './foods.controller';
import { FoodsRepository } from './foods.repository';
import { FoodsService } from './foods.service';

// Depends on coaching (AccessPolicy) only; nutrition reads entries through FoodsService, identity exports them.
@Module({
  imports: [InfraModule, SessionModule, CoachingModule],
  controllers: [FoodsController, ClientFoodsController],
  providers: [FoodsService, FoodsRepository],
  exports: [FoodsService],
})
export class FoodsModule {}
