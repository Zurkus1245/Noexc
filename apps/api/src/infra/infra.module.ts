import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { IdempotencyInterceptor } from './idempotency/idempotency.interceptor';
import { IdempotencyRepository } from './idempotency/idempotency.repository';
import { ProductEvents } from './product-events/product-events.service';
import { RateLimiter } from './rate-limit/rate-limiter.service';

// Cross-cutting services for feature modules: Postgres-backed rate limits, idempotent POSTs and activation events;
// health probes for the platform.
@Module({
  controllers: [HealthController],
  providers: [RateLimiter, IdempotencyRepository, IdempotencyInterceptor, ProductEvents],
  exports: [RateLimiter, IdempotencyRepository, IdempotencyInterceptor, ProductEvents],
})
export class InfraModule {}
