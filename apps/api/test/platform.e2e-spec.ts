import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { createTestApp, resetDatabase } from './support';

const CLIENT_IP = '203.0.113.7';
const SPOOFED_IP = '198.51.100.9';
const LOCAL_TOKEN_KEY_PREFIX = 'auth:local-token:';

// Which address the per-IP limits counted, read back from the rate-limit table.
async function countedAddresses(app: INestApplication): Promise<string[]> {
  const rows = await app.get(PrismaService).rateLimitHit.findMany({ where: { key: { startsWith: LOCAL_TOKEN_KEY_PREFIX } } });
  return rows.map((row) => row.key.slice(LOCAL_TOKEN_KEY_PREFIX.length));
}

async function issueTokenVia(app: INestApplication, forwardedFor: string): Promise<void> {
  await request(app.getHttpServer()).post('/v1/auth/local/token').set('X-Forwarded-For', forwardedFor).send({ subject: 'probe' }).expect(201);
}

describe('platform', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('answers the health and readiness probes without a token', async () => {
    app = await createTestApp();

    await request(app.getHttpServer()).get('/v1/health').expect(200, { status: 'ok' });
    await request(app.getHttpServer()).get('/v1/ready').expect(200, { status: 'ok' });
  });

  it('ignores X-Forwarded-For when no proxy is trusted, so a client cannot pick its own rate-limit bucket', async () => {
    app = await createTestApp({ env: { TRUST_PROXY_HOPS: '0' } });
    await resetDatabase(app);

    await issueTokenVia(app, SPOOFED_IP);

    expect(await countedAddresses(app)).not.toContain(SPOOFED_IP);
  });

  it('counts the client address the trusted proxy saw, not the proxy itself', async () => {
    app = await createTestApp({ env: { TRUST_PROXY_HOPS: '1' } });
    await resetDatabase(app);

    // The client forged the first entry; the trusted proxy appended the address it really saw.
    await issueTokenVia(app, `${SPOOFED_IP}, ${CLIENT_IP}`);

    expect(await countedAddresses(app)).toEqual([CLIENT_IP]);
  });
});
