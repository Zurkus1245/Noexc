import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { WorkoutLogSchema } from '@noexcuse/contracts';
import { todayInTimeZone } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { RateLimiter } from '../src/infra/rate-limit/rate-limiter.service';
import { DailyCleanup } from '../src/modules/maintenance/daily-cleanup.service';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { planWith } from './plan-helpers';
import { createTestApp, resetDatabase } from './support';

const NOW = new Date('2026-12-19T03:00:00.000Z');
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const HASH = 'a'.repeat(64);
const before = (ms: number) => new Date(NOW.getTime() - ms);

describe('daily cleanup', () => {
  let app: INestApplication;
  let now = NOW;

  beforeAll(async () => {
    app = await createTestApp({ clock: { now: () => now } });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    now = NOW;
    await resetDatabase(app);
  });

  const prisma = () => app.get(PrismaService);
  const cleanup = () => app.get(DailyCleanup, { strict: false }).run();
  const api = () => request(app.getHttpServer());

  it('removes expired service rows and keeps live ones', async () => {
    await prisma().rateLimitHit.createMany({
      data: [
        { key: 'old', windowStart: before(25 * HOUR_MS), hits: 1 },
        { key: 'live', windowStart: before(HOUR_MS), hits: 1 },
      ],
    });
    await prisma().idempotencyRecord.createMany({
      data: [
        { subject: 'old', key: randomUUID(), requestHash: HASH, expiresAt: before(MINUTE_MS) },
        { subject: 'live', key: randomUUID(), requestHash: HASH, expiresAt: before(-MINUTE_MS) },
      ],
    });
    await prisma().signInCode.createMany({
      data: [
        { addressKey: 'b'.repeat(64), codeHash: HASH, expiresAt: before(MINUTE_MS) },
        { addressKey: 'c'.repeat(64), codeHash: HASH, expiresAt: before(-MINUTE_MS) },
      ],
    });
    const session = (subject: string, idleMs: number, secondFactor: boolean) => ({
      id: randomUUID(),
      subject,
      currentHash: HASH,
      lastUsedAt: before(idleMs),
      secondFactor,
    });
    await prisma().authSession.createMany({
      data: [
        session('user-old', 91 * DAY_MS, false),
        session('user-live', 89 * DAY_MS, false),
        session('admin-old', 13 * HOUR_MS, true),
        session('admin-live', 11 * HOUR_MS, true),
      ],
    });

    expect(await cleanup()).toBe(true);

    expect((await prisma().rateLimitHit.findMany()).map((row) => row.key)).toEqual(['live']);
    expect((await prisma().idempotencyRecord.findMany()).map((row) => row.subject)).toEqual(['live']);
    expect((await prisma().signInCode.findMany()).map((row) => row.addressKey)).toEqual(['c'.repeat(64)]);
    expect((await prisma().authSession.findMany()).map((row) => row.subject).sort()).toEqual(['admin-live', 'user-live']);
  });

  it('runs the other steps and reports the failure when one fails', async () => {
    await prisma().signInCode.create({ data: { addressKey: HASH, codeHash: HASH, expiresAt: before(MINUTE_MS) } });
    const failing = vi.spyOn(app.get(RateLimiter, { strict: false }), 'purgePast').mockRejectedValueOnce(new Error('down'));

    expect(await cleanup()).toBe(false);

    expect(await prisma().signInCode.count()).toBe(0);
    failing.mockRestore();
  });

  describe('an unfinished workout', () => {
    const post = (path: string, actor: Actor, body: object, status: number) =>
      api().post(path).set('Authorization', actor.auth).send(body).expect(status);

    async function started(): Promise<{ client: Actor; logId: string; exerciseKey: string }> {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await linkBetween(app, coach, client);
      const workoutKey = randomUUID();
      const clientPath = `/v1/coach/clients/${client.id}`;
      await api()
        .put(`${clientPath}/plan`)
        .set('Authorization', coach.auth)
        .send({ baseVersion: 0, content: planWith(workoutKey, 'Push') })
        .expect(200);
      const entryId = randomUUID();
      await post(`${clientPath}/calendar`, coach, { id: entryId, date: todayInTimeZone('Europe/Berlin', now), workoutKey }, 201);
      const logId = randomUUID();
      const res = await post('/v1/client/workout-logs', client, { id: logId, calendarEntryId: entryId }, 201);
      const exerciseKey = WorkoutLogSchema.parse(res.body).workout.exercises[0]?.key as string;
      return { client, logId, exerciseKey };
    }
    const logSet = ({ client, logId, exerciseKey }: Awaited<ReturnType<typeof started>>, loggedAt?: Date) =>
      api()
        .put(`/v1/client/workout-logs/${logId}/sets/${randomUUID()}`)
        .set('Authorization', client.auth)
        .send({ exerciseKey, setIndex: loggedAt === undefined ? 1 : 2, reps: 8, weightKg: 60, ...(loggedAt && { loggedAt: loggedAt.toISOString() }) });
    const stored = (id: string) => prisma().workoutLog.findUniqueOrThrow({ where: { id } });

    it('completes at its last set, only once no late set can arrive', async () => {
      const workout = await started();
      now = new Date(NOW.getTime() + HOUR_MS);
      await logSet(workout).expect(200);

      // 107 h after midnight UTC of the day.
      now = new Date('2026-12-23T11:00:00.000Z');
      expect(await cleanup()).toBe(true);
      expect((await stored(workout.logId)).status).toBe('in_progress');

      now = new Date('2026-12-23T12:00:00.000Z');
      expect(await cleanup()).toBe(true);
      expect(await stored(workout.logId)).toMatchObject({
        status: 'completed',
        completedAt: new Date(NOW.getTime() + HOUR_MS),
        rpe: null,
        wellbeing: null,
        comment: null,
      });
      const history = await api()
        .get('/v1/client/workout-logs')
        .query({ from: '2026-12-19', to: '2026-12-23' })
        .set('Authorization', workout.client.auth)
        .expect(200);
      expect(history.body.items).toMatchObject([{ id: workout.logId, sets: 1 }]);
    });

    it('still takes a late set just before it would close', async () => {
      const workout = await started();
      await logSet(workout).expect(200);
      // The last moment of the Berlin day, sent 71 hours later.
      now = new Date('2026-12-22T21:59:00.000Z');
      await cleanup();
      await logSet(workout, new Date('2026-12-19T22:59:00.000Z')).expect(200);
    });

    it('stays as it is without any set', async () => {
      const { logId } = await started();
      now = new Date(NOW.getTime() + 30 * DAY_MS);
      expect(await cleanup()).toBe(true);
      expect((await stored(logId)).status).toBe('in_progress');
    });
  });
});
