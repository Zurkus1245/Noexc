import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock/clock';
import { AppLogger } from '../../common/logging/app-logger';
import { IdempotencyRepository } from '../../infra/idempotency/idempotency.repository';
import { RateLimiter } from '../../infra/rate-limit/rate-limiter.service';
import { AuthAccountsRepository } from '../auth/accounts/auth-accounts.repository';
import { WorkoutLogsService } from '../workout-logs/workout-logs.service';

// The daily cleanup (ADR 0024): each module clears its own rows, this service only calls them in turn.
@Injectable()
export class DailyCleanup {
  constructor(
    private readonly rateLimiter: RateLimiter,
    private readonly idempotency: IdempotencyRepository,
    private readonly accounts: AuthAccountsRepository,
    private readonly workoutLogs: WorkoutLogsService,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly logger: AppLogger,
  ) {}

  // False when a step failed; the steps after it still run.
  async run(): Promise<boolean> {
    const now = this.clock.now();
    const steps: Readonly<Record<string, () => Promise<number>>> = {
      rate_limits: () => this.rateLimiter.purgePast(now),
      idempotency_records: () => this.idempotency.purgeExpired(now),
      sign_in_codes: () => this.accounts.purgeExpiredCodes(now),
      idle_sessions: () => this.accounts.purgeIdleSessions(now),
      unfinished_workouts: () => this.workoutLogs.closeUnfinished(now),
    };
    let succeeded = true;
    for (const [step, work] of Object.entries(steps)) {
      try {
        this.logger.info('cleanup_step_done', { step, rows: await work() });
      } catch (error) {
        succeeded = false;
        // Only the error name: a database message can quote the row.
        this.logger.error('cleanup_step_failed', { step, errorName: error instanceof Error ? error.name : typeof error });
      }
    }
    return succeeded;
  }
}
