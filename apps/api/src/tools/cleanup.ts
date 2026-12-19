// Daily cleanup (ADR 0024). Built with `pnpm cleanup:build`, run once a day by the host's scheduler with the API's
// environment. Prints one line per step; exits with code 1 when a step failed.
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { loadConfig } from '../config/config';
import { DailyCleanup } from '../modules/maintenance/daily-cleanup.service';

const app = await NestFactory.createApplicationContext(AppModule.register(loadConfig(process.env)), { logger: ['error', 'warn'] });
try {
  if (!(await app.get(DailyCleanup, { strict: false }).run())) process.exitCode = 1;
} finally {
  await app.close();
}
