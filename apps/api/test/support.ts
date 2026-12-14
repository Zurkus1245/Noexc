import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createLocalJWKSet } from 'jose';
import request from 'supertest';
import { configureApp } from '../src/app-setup';
import { AppModule } from '../src/app.module';
import { type Clock, CLOCK } from '../src/common/clock/clock';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { loadConfig } from '../src/config/config';
import { MAIL_PROVIDER, type MailProvider } from '../src/modules/auth/email/mail-provider';
import { JWKS_KEY_SET } from '../src/modules/auth/jwks-auth.provider';
import { loadSigningKey } from '../src/modules/auth/signing-key';
import { TEST_DATABASE_SCHEMA } from './database-url';

export type TestAppOptions = {
  env?: Partial<NodeJS.ProcessEnv>;
  clock?: Clock;
  // Email mode: receives the sign-in mail instead of an SMTP server.
  mail?: MailProvider;
};

// Real Nest app over the test schema. In local mode only the JWKS source is replaced: tokens are verified against the
// ephemeral key from the test environment instead of a remote URL that does not exist in tests. Email mode verifies
// with its own key, as in production.
export async function createTestApp(options: TestAppOptions = {}): Promise<INestApplication> {
  const config = loadConfig({ ...process.env, ...options.env });
  if (config.localAuthPrivateKeyPem === undefined) {
    throw new Error('Test environment must provide LOCAL_AUTH_PRIVATE_KEY_PEM');
  }

  let builder = Test.createTestingModule({ imports: [AppModule.register(config)] });
  if (config.auth.mode !== 'email') {
    builder = builder.overrideProvider(JWKS_KEY_SET).useValue(await localKeySet(config.localAuthPrivateKeyPem));
  }
  if (options.mail !== undefined) {
    builder = builder.overrideProvider(MAIL_PROVIDER).useValue(options.mail);
  }
  if (options.clock !== undefined) {
    builder = builder.overrideProvider(CLOCK).useValue(options.clock);
  }
  const app = (await builder.compile()).createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  // Listening once lets supertest reuse this address; an idle server per request exhausts ephemeral ports on Windows.
  await app.listen(0);
  return app;
}

// Same JWK the local issuer publishes: the kid is the RFC 7638 thumbprint of the public key.
export async function localPublicJwk(privateKeyPem: string) {
  return (await loadSigningKey(privateKeyPem)).publicJwk;
}

async function localKeySet(privateKeyPem: string) {
  return createLocalJWKSet({ keys: [await localPublicJwk(privateKeyPem)] });
}

export async function tokenFor(app: INestApplication, subject: string): Promise<string> {
  const response = await request(app.getHttpServer()).post('/v1/auth/local/token').send({ subject }).expect(201);
  return response.body.accessToken as string;
}

export async function resetDatabase(app: INestApplication): Promise<void> {
  const prisma = await testPrisma(app);
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "IdempotencyRecord", "RateLimitHit", "ProductEvent", "NutritionTargetVersion", "NutritionDay", "BodyEntry", "FoodEntry", "UserFood", "GenericFood", "OffProduct", "SetLog", "WorkoutLog", "Consent", "Invite", "CalendarEntry", "PlanVersion", "CoachClient", "User", "EmailIdentity", "SignInCode", "AuthSession", "Operator", "AdminAuditEntry", "AdminCase", "OperatorBackupCode" RESTART IDENTITY CASCADE`,
  );
}

// For tests that share seeded data: each still starts with unused rate limits.
export async function resetRateLimits(app: INestApplication): Promise<void> {
  await (await testPrisma(app)).rateLimitHit.deleteMany();
}

// Only the test schema is ever cleared: the guard refuses to run against any other schema.
async function testPrisma(app: INestApplication): Promise<PrismaService> {
  const prisma = app.get(PrismaService);
  const [current] = await prisma.$queryRaw<{ schema: string }[]>`SELECT current_schema() AS schema`;
  if (current?.schema !== TEST_DATABASE_SCHEMA) {
    throw new Error(`Refusing to reset schema "${current?.schema ?? 'unknown'}" outside the test schema`);
  }
  return prisma;
}
