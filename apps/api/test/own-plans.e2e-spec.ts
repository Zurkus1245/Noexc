import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { AccountExportSchema, CONSENT_VERSIONS, type PlanContent, type Workout } from '@noexcuse/contracts';
import { addDays } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { planWith } from './plan-helpers';
import { createTestApp, resetDatabase } from './support';

// Server date is pinned: 2026-12-09 is a Wednesday, so this week starts on Monday 2026-12-07.
const START = '2026-12-09';
const SCHEDULE_PATH = '/v1/client/calendar/schedule';
const CALENDAR_PATH = '/v1/client/calendar';
const LOGS_PATH = '/v1/client/workout-logs';
const PLANS_PATH = '/v1/client/plans';

const PUSH = '7e000001-0000-4000-8000-000000000001';
const PULL = '7e000001-0000-4000-8000-000000000002';
const LEGS = '7e000001-0000-4000-8000-000000000003';
const COACH_WORKOUT = '7e000001-0000-4000-8000-0000000000c0';

const exercise = (key: string, name: string, sets: number, reps: number) => ({
  key,
  name,
  sets,
  repsMin: reps,
  repsMax: reps,
  weightKg: null,
  restSec: 90,
  note: null,
});

// Real-looking week: push, pull and legs with fixed keys, so a repeated request names the same workouts.
const TEMPLATE: Workout[] = [
  {
    key: PUSH,
    title: 'Push',
    exercises: [
      exercise('7e000002-0000-4000-8000-000000000001', 'Bench press', 4, 8),
      exercise('7e000002-0000-4000-8000-000000000002', 'Overhead press', 3, 10),
    ],
  },
  {
    key: PULL,
    title: 'Pull',
    exercises: [
      exercise('7e000002-0000-4000-8000-000000000003', 'Barbell row', 4, 8),
      exercise('7e000002-0000-4000-8000-000000000004', 'Biceps curl', 3, 12),
    ],
  },
  {
    key: LEGS,
    title: 'Legs',
    exercises: [
      exercise('7e000002-0000-4000-8000-000000000005', 'Back squat', 5, 5),
      exercise('7e000002-0000-4000-8000-000000000006', 'Romanian deadlift', 3, 8),
    ],
  },
];

type Day = { entryId: string; date: string; workoutKey: string };
type EntryView = {
  id: string;
  date: string;
  linkId: string | null;
  coachId: string | null;
  workoutKey: string;
  dayStatus: string;
  log: { id: string } | null;
};
type PlanView = { linkId: string | null; clientId: string; version: number; content: PlanContent };
type LogView = { id: string; status: string; records: unknown[]; workout: { exercises: { key: string }[] } };

const workoutKeysOf = (content: PlanContent): string[] =>
  content.blocks.flatMap((block) => block.workouts.map((workout) => workout.key)).sort();

describe('own plans and entries of a client (ADR 0014)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  // The server clock follows the test: a day is "today" for the client exactly when the clock says so.
  let today = START;

  beforeAll(async () => {
    app = await createTestApp({ clock: { now: () => new Date(`${today}T10:00:00.000Z`) } });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    today = START;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const setToday = (date: string) => {
    today = date;
  };
  const dayOf = (date: string, workoutKey = PUSH): Day => ({ entryId: randomUUID(), date, workoutKey });
  const plus = (days: number) => addDays(today, days);

  const scheduleReq = (client: Actor, days: Day[], idempotencyKey?: string) => {
    const base = api().post(SCHEDULE_PATH).set('Authorization', client.auth);
    const keyed = idempotencyKey === undefined ? base : base.set('Idempotency-Key', idempotencyKey);
    const workouts = TEMPLATE.filter((workout) => days.some((day) => day.workoutKey === workout.key));
    return keyed.send({ blockTitle: 'Неделя', workouts, days: days.map(({ entryId, date, workoutKey }) => ({ entryId, date, workoutKey })) });
  };
  const calendarOf = async (client: Actor, from: string, to: string): Promise<EntryView[]> =>
    (await api().get(CALENDAR_PATH).query({ from, to }).set('Authorization', client.auth).expect(200)).body.items;
  const ownPlanOf = async (client: Actor): Promise<PlanView | undefined> => {
    const res = await api().get(PLANS_PATH).set('Authorization', client.auth).expect(200);
    return (res.body.items as PlanView[]).find((plan) => plan.linkId === null);
  };
  const moveReq = (client: Actor, entryId: string, date: string) =>
    api().patch(`${CALENDAR_PATH}/${entryId}`).set('Authorization', client.auth).send({ date });
  const deleteReq = (client: Actor, entryId: string) => api().delete(`${CALENDAR_PATH}/${entryId}`).set('Authorization', client.auth);
  const grantHealth = (client: Actor, granted: boolean) =>
    api()
      .post('/v1/me/consents')
      .set('Authorization', client.auth)
      .send({ type: 'health_data', granted, version: CONSENT_VERSIONS.health_data })
      .expect(201);

  // Schedules the day and works it out on that day: start, one set, completion unless told to stay open.
  async function trainOn(client: Actor, date: string, { complete = true } = {}): Promise<{ entryId: string; logId: string }> {
    setToday(date);
    const entry = dayOf(date);
    await scheduleReq(client, [entry]).expect(201);
    const started = await api()
      .post(LOGS_PATH)
      .set('Authorization', client.auth)
      .send({ id: randomUUID(), calendarEntryId: entry.entryId })
      .expect(201);
    const log = started.body as LogView;
    await api()
      .put(`${LOGS_PATH}/${log.id}/sets/${randomUUID()}`)
      .set('Authorization', client.auth)
      .send({ exerciseKey: log.workout.exercises[0]?.key, setIndex: 1, reps: 5, weightKg: 60 })
      .expect(200);
    if (complete) {
      await api()
        .post(`${LOGS_PATH}/${log.id}/complete`)
        .set('Authorization', client.auth)
        .send({ rpe: 7, wellbeing: 'good', comment: null })
        .expect(200);
    }
    return { entryId: entry.entryId, logId: log.id };
  }

  describe('scheduling', () => {
    it('schedules a template week as own entries without a link and creates plan version 1', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const days = [dayOf(plus(1)), dayOf(plus(3), PULL), dayOf(plus(5), LEGS)];

      const res = await scheduleReq(client, days).expect(201);

      const items = res.body.items as EntryView[];
      expect(items.map((item) => item.id).sort()).toEqual(days.map((day) => day.entryId).sort());
      for (const item of items) {
        expect(item).toMatchObject({ linkId: null, coachId: null, dayStatus: 'not_marked', log: null });
      }
      const plan = await ownPlanOf(client);
      expect(plan).toMatchObject({ version: 1, clientId: client.id });
      expect(workoutKeysOf(plan?.content ?? { blocks: [] })).toEqual([PUSH, PULL, LEGS].sort());
    });

    it('replaces an unlogged day and bumps the plan version', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const date = plus(1);
      await scheduleReq(client, [dayOf(date, PUSH)]).expect(201);

      await scheduleReq(client, [dayOf(date, PULL)]).expect(201);

      const entries = await calendarOf(client, date, date);
      expect(entries.map((entry) => entry.workoutKey)).toEqual([PULL]);
      expect(await ownPlanOf(client)).toMatchObject({ version: 2 });
    });

    it('answers a repeated request with the same entries and no new version, with or without the key', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const body = [dayOf(plus(2))];
      const key = randomUUID();

      const first = await scheduleReq(client, body, key).expect(201);
      const replayed = await scheduleReq(client, body, key).expect(201);
      const repeated = await scheduleReq(client, body).expect(201);

      expect(replayed.body).toEqual(first.body);
      expect(repeated.body.items.map((item: EntryView) => item.id)).toEqual([body[0]?.entryId]);
      expect(await ownPlanOf(client)).toMatchObject({ version: 1 });
    });

    it('refuses an entry id that another entry already uses, for the same client and for another one', async () => {
      const client = await signIn(app, 'client');
      const other = await signIn(app, 'client');
      await grantHealth(client, true);
      await grantHealth(other, true);
      const first = dayOf(plus(1));
      await scheduleReq(client, [first]).expect(201);

      const moved = await scheduleReq(client, [{ ...dayOf(plus(2)), entryId: first.entryId }]);
      const stolen = await scheduleReq(other, [{ ...dayOf(plus(2)), entryId: first.entryId }]);

      expect(moved.body).toMatchObject({ code: 'ENTRY_ID_CONFLICT' });
      expect(stolen.body).toMatchObject({ code: 'ENTRY_ID_CONFLICT' });
      expect((await calendarOf(client, plus(1), plus(2))).map((entry) => entry.id)).toEqual([first.entryId]);
    });

    it('refuses a logged day with ENTRY_LOGGED and changes nothing in the same request', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const logged = await trainOn(client, plus(0), { complete: false });
      const before = await ownPlanOf(client);
      const free = dayOf(plus(2));

      const res = await scheduleReq(client, [{ entryId: logged.entryId, date: plus(0), workoutKey: PULL }, free]);

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'ENTRY_LOGGED' });
      expect(await calendarOf(client, plus(2), plus(2))).toEqual([]);
      expect(await ownPlanOf(client)).toEqual(before);
    });

    it('refuses dates before today and after the window with VALIDATION_FAILED on days', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);

      const past = await scheduleReq(client, [dayOf(plus(-1))]).expect(400);
      const beyond = await scheduleReq(client, [dayOf(plus(400))]).expect(400);

      expect(past.body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [expect.objectContaining({ path: 'days' })] });
      expect(beyond.body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [expect.objectContaining({ path: 'days' })] });
      expect(await ownPlanOf(client)).toBeUndefined();
    });

    it('drops a workout that no kept entry uses from the next plan version', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      await scheduleReq(client, [dayOf(plus(1), PUSH), dayOf(plus(3), PULL)]).expect(201);
      expect(workoutKeysOf((await ownPlanOf(client))?.content ?? { blocks: [] })).toEqual([PUSH, PULL].sort());

      await scheduleReq(client, [dayOf(plus(1), LEGS)]).expect(201);

      const plan = await ownPlanOf(client);
      expect(plan).toMatchObject({ version: 2 });
      expect(workoutKeysOf(plan?.content ?? { blocks: [] })).toEqual([PULL, LEGS].sort());
    });

    it('answers 404 to every own write without health_data consent and after its withdrawal', async () => {
      const client = await signIn(app, 'client');
      const entry = dayOf(plus(1));

      await scheduleReq(client, [entry]).expect(404);

      await grantHealth(client, true);
      await scheduleReq(client, [entry]).expect(201);
      await grantHealth(client, false);

      await scheduleReq(client, [dayOf(plus(2))]).expect(404);
      await moveReq(client, entry.entryId, plus(2)).expect(404);
      await deleteReq(client, entry.entryId).expect(404);
      expect(await prisma.calendarEntry.count({ where: { id: entry.entryId } })).toBe(1);
    });
  });

  describe('moving and deleting', () => {
    it('moves a missed day of this week to today', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      setToday('2026-12-07');
      const missed = dayOf('2026-12-07');
      await scheduleReq(client, [missed]).expect(201);

      setToday(START);
      expect(await calendarOf(client, '2026-12-07', '2026-12-07')).toEqual([expect.objectContaining({ dayStatus: 'missed' })]);
      const moved = await moveReq(client, missed.entryId, START).expect(200);

      expect(moved.body).toMatchObject({ id: missed.entryId, date: START, linkId: null });
    });

    it('refuses to move or delete an entry dated before this week with ENTRY_IN_PAST', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      setToday('2026-12-06');
      const old = dayOf('2026-12-06');
      await scheduleReq(client, [old]).expect(201);
      setToday(START);

      expect((await moveReq(client, old.entryId, START)).body).toMatchObject({ code: 'ENTRY_IN_PAST' });
      expect((await deleteReq(client, old.entryId)).body).toMatchObject({ code: 'ENTRY_IN_PAST' });
    });

    it('refuses a move onto an occupied day with DAY_OCCUPIED and keeps both entries', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const thu = dayOf(plus(1), PUSH);
      const fri = dayOf(plus(2), PULL);
      await scheduleReq(client, [thu, fri]).expect(201);

      const res = await moveReq(client, thu.entryId, plus(2));

      expect(res.body).toMatchObject({ code: 'DAY_OCCUPIED' });
      expect((await calendarOf(client, plus(1), plus(2))).map((entry) => entry.id).sort()).toEqual(
        [thu.entryId, fri.entryId].sort(),
      );
    });

    it('refuses a move or a delete of a logged entry with ENTRY_LOGGED', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const logged = await trainOn(client, START, { complete: false });

      expect((await moveReq(client, logged.entryId, plus(2))).body).toMatchObject({ code: 'ENTRY_LOGGED' });
      expect((await deleteReq(client, logged.entryId)).body).toMatchObject({ code: 'ENTRY_LOGGED' });
    });

    it('refuses a date outside the window on move with VALIDATION_FAILED', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const entry = dayOf(plus(1));
      await scheduleReq(client, [entry]).expect(201);

      const beyond = await moveReq(client, entry.entryId, plus(400)).expect(400);
      const yesterday = await moveReq(client, entry.entryId, plus(-1)).expect(400);

      expect(beyond.body).toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(yesterday.body).toMatchObject({ code: 'VALIDATION_FAILED' });
    });

    it('moves and deletes a future own entry', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const entry = dayOf(plus(1));
      await scheduleReq(client, [entry]).expect(201);

      await moveReq(client, entry.entryId, plus(3)).expect(200);
      await deleteReq(client, entry.entryId).expect(204);

      expect(await calendarOf(client, plus(0), plus(5))).toEqual([]);
    });
  });

  describe('alongside a coach', () => {
    it('keeps a coach entry and an own entry on the same date and leaves own rows to the client', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      const date = plus(1);
      await api()
        .put(`/v1/coach/clients/${client.id}/plan`)
        .set('Authorization', coach.auth)
        .send({ baseVersion: 0, content: planWith(COACH_WORKOUT, 'Coach') })
        .expect(200);
      await api()
        .post(`/v1/coach/clients/${client.id}/calendar`)
        .set('Authorization', coach.auth)
        .send({ id: randomUUID(), date, workoutKey: COACH_WORKOUT })
        .expect(201);
      const own = dayOf(date, PUSH);
      await scheduleReq(client, [own]).expect(201);
      const ownBefore = await ownPlanOf(client);

      const entries = await calendarOf(client, date, date);
      expect(entries.map((entry) => entry.linkId).sort()).toEqual([link.id, null].sort());
      await api()
        .put(`/v1/coach/clients/${client.id}/plan`)
        .set('Authorization', coach.auth)
        .send({ baseVersion: 1, content: planWith(COACH_WORKOUT, 'Coach 2') })
        .expect(200);

      expect(await ownPlanOf(client)).toEqual(ownBefore);
      expect((await calendarOf(client, date, date)).map((entry) => entry.id)).toContain(own.entryId);
    });

    it('shows the linked coach none of the own plan, entries or logs on any coach endpoint', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await linkBetween(app, coach, client);
      const coachPlan = `/v1/coach/clients/${client.id}/plan`;
      await api().put(coachPlan).set('Authorization', coach.auth).send({ baseVersion: 0, content: planWith(COACH_WORKOUT, 'Coach') }).expect(200);
      await scheduleReq(client, [dayOf(plus(2), PULL)]).expect(201);
      const own = await trainOn(client, START, { complete: false });
      const ownIds = [...TEMPLATE.map((workout) => workout.key), own.entryId, own.logId];
      const assertNoOwnData = (body: unknown) => {
        for (const id of ownIds) expect(JSON.stringify(body)).not.toContain(id);
      };

      const plan = await api().get(coachPlan).set('Authorization', coach.auth).expect(200);
      assertNoOwnData(plan.body);
      const calendar = await api()
        .get(`/v1/coach/clients/${client.id}/calendar`)
        .query({ from: plus(-1), to: plus(3) })
        .set('Authorization', coach.auth)
        .expect(200);
      assertNoOwnData(calendar.body);
      await api().get(`/v1/coach/clients/${client.id}/workout-logs/${own.logId}`).set('Authorization', coach.auth).expect(404);
      assertNoOwnData((await api().get('/v1/coach/today').set('Authorization', coach.auth).expect(200)).body);
      const status = await api().get(`/v1/coach/clients/${client.id}`).set('Authorization', coach.auth).expect(200);
      assertNoOwnData(status.body);
    });

    it('keeps own rows untouched when the link ends', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      const future = dayOf(plus(2));
      await scheduleReq(client, [future]).expect(201);
      const own = await trainOn(client, START, { complete: false });
      const planBefore = await ownPlanOf(client);

      await api().post(`/v1/links/${link.id}/end`).set('Authorization', coach.auth).expect(200);

      expect(await ownPlanOf(client)).toEqual(planBefore);
      expect((await calendarOf(client, plus(-1), plus(3))).map((entry) => entry.id).sort()).toEqual(
        [own.entryId, future.entryId].sort(),
      );
      await api().get(`${LOGS_PATH}/${own.logId}`).set('Authorization', client.auth).expect(200);
      await moveReq(client, future.entryId, plus(4)).expect(200);
      expect(await prisma.calendarEntry.count({ where: { clientId: client.id, linkId: null } })).toBe(2);
    });
  });

  describe('workout, history, records and streak', () => {
    it('runs an own workout from start to completion and shows it in history, records and the streak', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);

      const { logId } = await trainOn(client, '2026-12-10');

      const log = await api().get(`${LOGS_PATH}/${logId}`).set('Authorization', client.auth).expect(200);
      expect(log.body).toMatchObject({ status: 'completed' });
      expect((log.body as LogView).records.length).toBeGreaterThan(0);
      const history = await api()
        .get(LOGS_PATH)
        .query({ from: '2026-12-03', to: '2026-12-10' })
        .set('Authorization', client.auth)
        .expect(200);
      expect(history.body.items.map((item: { id: string }) => item.id)).toEqual([logId]);
      const strength = await api()
        .get('/v1/client/progress/strength')
        .query({ from: '2026-12-03', to: '2026-12-10' })
        .set('Authorization', client.auth)
        .expect(200);
      expect(strength.body.exercises.length).toBeGreaterThan(0);
      const streak = await api().get('/v1/client/progress/streak').set('Authorization', client.auth).expect(200);
      expect(streak.body).toEqual({ streak: 1 });
    });

    it('breaks the streak at a missed own day and does not break it at a day of a paused link', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      await api()
        .put(`/v1/coach/clients/${client.id}/plan`)
        .set('Authorization', coach.auth)
        .send({ baseVersion: 0, content: planWith(COACH_WORKOUT, 'Coach') })
        .expect(200);

      await trainOn(client, '2026-12-04');
      await trainOn(client, '2026-12-05');
      setToday('2026-12-06');
      await scheduleReq(client, [dayOf('2026-12-06')]).expect(201);
      await trainOn(client, '2026-12-07');
      setToday('2026-12-08');
      await api()
        .post(`/v1/coach/clients/${client.id}/calendar`)
        .set('Authorization', coach.auth)
        .send({ id: randomUUID(), date: '2026-12-08', workoutKey: COACH_WORKOUT })
        .expect(201);
      await api().post(`/v1/links/${link.id}/pause`).set('Authorization', coach.auth).expect(200);
      await trainOn(client, '2026-12-09');

      setToday('2026-12-10');
      const streak = await api().get('/v1/client/progress/streak').set('Authorization', client.auth).expect(200);

      // Dec 9 and Dec 7 count; the paused coach day on Dec 8 is neutral; the missed Dec 6 ends the run before Dec 5.
      expect(streak.body).toEqual({ streak: 2 });
    });
  });

  describe('export and account deletion', () => {
    it('exports the own plan, entries and logs', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      const { entryId, logId } = await trainOn(client, START);

      const response = await api().get('/v1/me/export').set('Authorization', client.auth).expect(200);

      const exported = AccountExportSchema.parse(response.body);
      expect(exported.plans).toEqual([expect.objectContaining({ linkId: null, clientId: client.id, version: 1 })]);
      expect(exported.calendarEntries).toEqual([expect.objectContaining({ id: entryId, linkId: null, coachId: null })]);
      expect(exported.workoutLogs).toEqual([expect.objectContaining({ id: logId, calendarEntryId: entryId })]);
    });

    it('erases all own plans, entries and logs with the account', async () => {
      const client = await signIn(app, 'client');
      await grantHealth(client, true);
      await trainOn(client, START);
      await scheduleReq(client, [dayOf(plus(2))]).expect(201);
      expect(await prisma.planVersion.count()).toBeGreaterThan(0);

      await api().delete('/v1/me').set('Authorization', client.auth).expect(204);

      expect(await prisma.planVersion.count()).toBe(0);
      expect(await prisma.calendarEntry.count()).toBe(0);
      expect(await prisma.workoutLog.count()).toBe(0);
      expect(await prisma.setLog.count()).toBe(0);
    });
  });
});
