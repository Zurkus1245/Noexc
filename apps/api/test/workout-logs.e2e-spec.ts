import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { AccountExportSchema, CONSENT_VERSIONS, CalendarEntriesResponseSchema, WorkoutLogSchema, type PlanContent } from '@noexcuse/contracts';
import { addDays, todayInTimeZone } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { planWith } from './plan-helpers';
import { createTestApp, resetDatabase } from './support';

const CLIENT_TIMEZONE = 'Europe/Berlin';
const LOGS_PATH = '/v1/client/workout-logs';
const DAY_MS = 24 * 60 * 60 * 1000;

type Setup = { coach: Actor; client: Actor; linkId: string; workoutKey: string; entryId: string };

describe('workout logs', () => {
  let app: INestApplication;
  // Shifts the server clock to simulate the next day; reset before every test.
  let clockOffsetMs = 0;

  beforeAll(async () => {
    app = await createTestApp({ clock: { now: () => new Date(Date.now() + clockOffsetMs) } });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    clockOffsetMs = 0;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const today = () => todayInTimeZone(CLIENT_TIMEZONE, new Date());
  const prisma = () => app.get(PrismaService);
  const planPath = (client: Actor) => `/v1/coach/clients/${client.id}/plan`;
  const calendarPath = (client: Actor) => `/v1/coach/clients/${client.id}/calendar`;
  const putPlan = (coach: Actor, client: Actor, baseVersion: number, content: PlanContent) =>
    api().put(planPath(client)).set('Authorization', coach.auth).send({ baseVersion, content }).expect(200);
  const schedule = (s: Pick<Setup, 'coach' | 'client' | 'workoutKey'>, date: string, id = randomUUID()) =>
    api().post(calendarPath(s.client)).set('Authorization', s.coach.auth).send({ id, date, workoutKey: s.workoutKey }).expect(201);
  const start = (client: Actor, calendarEntryId: string, id: string = randomUUID()) =>
    api().post(LOGS_PATH).set('Authorization', client.auth).send({ id, calendarEntryId });
  const putSet = (client: Actor, logId: string, setId: string, body: object) =>
    api().put(`${LOGS_PATH}/${logId}/sets/${setId}`).set('Authorization', client.auth).send(body);
  const complete = (client: Actor, logId: string, body: object = { rpe: 7, wellbeing: 'good', comment: 'Колено ок' }) =>
    api().post(`${LOGS_PATH}/${logId}/complete`).set('Authorization', client.auth).send(body);
  const coachLog = (s: Setup, logId: string) =>
    api().get(`/v1/coach/clients/${s.client.id}/workout-logs/${logId}`).set('Authorization', s.coach.auth);

  // Linked pair, a plan with one workout (3 planned sets of one exercise) and an entry for today.
  async function setup(): Promise<Setup> {
    const coach = await signIn(app, 'coach');
    const client = await signIn(app, 'client');
    const linkId = (await linkBetween(app, coach, client)).id;
    const workoutKey = randomUUID();
    await putPlan(coach, client, 0, planWith(workoutKey, 'Push'));
    const entryId = randomUUID();
    await schedule({ coach, client, workoutKey }, today(), entryId);
    return { coach, client, linkId, workoutKey, entryId };
  }

  async function startedLog(s: Setup) {
    const res = await start(s.client, s.entryId).expect(201);
    const log = WorkoutLogSchema.parse(res.body);
    const exerciseKey = log.workout.exercises[0]?.key ?? '';
    return { log, exerciseKey };
  }

  const set = (exerciseKey: string, setIndex: number, reps = 5, weightKg: number | null = 60) => ({ exerciseKey, setIndex, reps, weightKg });

  it('keeps the snapshot of the version it started on when the coach edits the plan afterwards', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    expect(log).toMatchObject({ planVersion: 1, status: 'in_progress', workout: { title: 'Push' }, planChangedSince: false });
    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1, 8, 62.5)).expect(200);

    await putPlan(s.coach, s.client, 1, planWith(s.workoutKey, 'Pull'));

    const seen = await coachLog(s, log.id).expect(200);
    expect(seen.body).toMatchObject({
      planVersion: 1,
      workout: { title: 'Push' },
      planChangedSince: true,
      sets: [{ exerciseKey, setIndex: 1, reps: 8, weightKg: 62.5 }],
      summary: { totalSets: 1, plannedSets: 3, volumeKg: 500 },
    });
  });

  it('records sets, completes with the report, and shows the day as done', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    for (const index of [1, 2, 3]) await putSet(s.client, log.id, randomUUID(), set(exerciseKey, index)).expect(200);

    const done = await complete(s.client, log.id).expect(200);
    expect(done.body).toMatchObject({ status: 'completed', report: { rpe: 7, wellbeing: 'good', comment: 'Колено ок' } });
    expect(done.body.completedAt).not.toBeNull();

    const calendar = await api().get('/v1/client/calendar').query({ from: today(), to: today() }).set('Authorization', s.client.auth).expect(200);
    expect(CalendarEntriesResponseSchema.parse(calendar.body).items).toEqual([
      expect.objectContaining({ id: s.entryId, dayStatus: 'done', log: { id: log.id, status: 'completed' } }),
    ]);
  });

  it('replaces a set written again with the same id and refuses a second set id on the same slot', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    const setId = randomUUID();
    await putSet(s.client, log.id, setId, set(exerciseKey, 1, 5)).expect(200);
    await putSet(s.client, log.id, setId, set(exerciseKey, 1, 6)).expect(200);

    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1, 7)).expect(409).expect((res) => expect(res.body.code).toBe('VERSION_CONFLICT'));
    await putSet(s.client, log.id, randomUUID(), set(randomUUID(), 2)).expect(422).expect((res) => expect(res.body.code).toBe('VALIDATION_FAILED'));

    const read = await api().get(`${LOGS_PATH}/${log.id}`).set('Authorization', s.client.auth).expect(200);
    expect(read.body.sets).toEqual([expect.objectContaining({ id: setId, reps: 6 })]);
  });

  it('refuses to complete an empty log and to change a completed one', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    await complete(s.client, log.id).expect(422).expect((res) => expect(res.body.code).toBe('LOG_EMPTY'));

    const setId = randomUUID();
    await putSet(s.client, log.id, setId, set(exerciseKey, 1)).expect(200);
    await complete(s.client, log.id).expect(200);

    for (const res of [
      await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 2)),
      await api().delete(`${LOGS_PATH}/${log.id}/sets/${setId}`).set('Authorization', s.client.auth),
      await complete(s.client, log.id, { rpe: 8, wellbeing: 'good', comment: 'Колено ок' }),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('INVALID_TRANSITION');
    }
  });

  it('replays start and complete with the same Idempotency-Key and the same id without duplicates', async () => {
    const s = await setup();
    const logId = randomUUID();
    const startKey = randomUUID();
    const first = await start(s.client, s.entryId, logId).set('Idempotency-Key', startKey).expect(201);
    const replay = await start(s.client, s.entryId, logId).set('Idempotency-Key', startKey).expect(201);
    expect(replay.body).toEqual(first.body);
    // A new key with the same log id is a retry of the same start, not a second log.
    await start(s.client, s.entryId, logId).expect(201);

    const exerciseKey = first.body.workout.exercises[0].key as string;
    await putSet(s.client, logId, randomUUID(), set(exerciseKey, 1)).expect(200);
    const completeKey = randomUUID();
    const done = await complete(s.client, logId).set('Idempotency-Key', completeKey).expect(200);
    const again = await complete(s.client, logId).set('Idempotency-Key', completeKey).expect(200);
    expect(again.body).toEqual(done.body);

    expect(await prisma().workoutLog.count()).toBe(1);
  });

  it('lets exactly one of two concurrent starts of one entry win and names the winner to the loser', async () => {
    const s = await setup();
    const results = await Promise.all([start(s.client, s.entryId), start(s.client, s.entryId)]);
    const statuses = results.map((res) => res.status).sort();
    expect(statuses).toEqual([201, 409]);
    const winner = results.find((res) => res.status === 201);
    const loser = results.find((res) => res.status === 409);
    expect(loser?.body).toMatchObject({ code: 'WORKOUT_ALREADY_LOGGED', errors: [{ path: 'logId', message: winner?.body.id }] });
  });

  it('lets either the coach move the entry or the client start it, never both', async () => {
    const s = await setup();
    const tomorrow = addDays(today(), 1);
    const [move, begin] = await Promise.all([
      api().patch(`${calendarPath(s.client)}/${s.entryId}`).set('Authorization', s.coach.auth).send({ date: tomorrow }),
      start(s.client, s.entryId),
    ]);
    const outcome = [move.status, begin.status];
    expect([[200, 422], [409, 201]]).toContainEqual(outcome);
    expect(move.status === 200 ? begin.body.code : move.body.code).toBe(move.status === 200 ? 'ENTRY_NOT_TODAY' : 'ENTRY_LOGGED');
    expect(await prisma().workoutLog.count()).toBe(begin.status === 201 ? 1 : 0);
  });

  it('starts on one whole plan version when the coach saves the plan at the same moment', async () => {
    const s = await setup();
    const [, begin] = await Promise.all([putPlan(s.coach, s.client, 1, planWith(s.workoutKey, 'Pull')), start(s.client, s.entryId).expect(201)]);
    const log = WorkoutLogSchema.parse(begin.body);
    expect(log.workout.title).toBe(log.planVersion === 1 ? 'Push' : 'Pull');
  });

  it('never adds a set to a workout that another device completes at the same moment', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1)).expect(200);
    const [late, done] = await Promise.all([putSet(s.client, log.id, randomUUID(), set(exerciseKey, 2)), complete(s.client, log.id).expect(200)]);
    expect([200, 409]).toContain(late.status);
    expect(done.body.sets).toHaveLength(late.status === 200 ? 2 : 1);
    expect(await prisma().setLog.count()).toBe(done.body.sets.length);
  });

  it('starts only today\'s workout', async () => {
    const s = await setup();
    const tomorrow = await schedule(s, addDays(today(), 1));
    await start(s.client, tomorrow.body.id as string).expect(422).expect((res) => expect(res.body.code).toBe('ENTRY_NOT_TODAY'));
  });

  it('closes an unfinished log for writes once the client\x27s day is over', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1)).expect(200);

    clockOffsetMs = DAY_MS;

    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 2)).expect(409).expect((res) => expect(res.body.code).toBe('INVALID_TRANSITION'));
    await complete(s.client, log.id).expect(409);
    const calendar = await api().get('/v1/client/calendar').query({ from: today(), to: today() }).set('Authorization', s.client.auth).expect(200);
    expect(calendar.body.items[0]).toMatchObject({ dayStatus: 'partial', log: { id: log.id, status: 'in_progress' } });
  });

  describe('facts recorded without network and sent later (ADR 0016)', () => {
    const HOUR_MS = 60 * 60 * 1000;
    const at = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();
    const lateStart = (s: Setup, body: object, id: string = randomUUID()) =>
      api().post(LOGS_PATH).set('Authorization', s.client.auth).send({ id, calendarEntryId: s.entryId, ...body });

    it('accepts a whole workout two days later, on its own day and with its own times', async () => {
      const s = await setup();
      const recordedAt = at();
      clockOffsetMs = 2 * DAY_MS;

      const log = WorkoutLogSchema.parse((await lateStart(s, { startedAt: recordedAt, planVersion: 1 }).expect(201)).body);
      expect(log).toMatchObject({ date: today(), startedAt: recordedAt });
      const exerciseKey = log.workout.exercises[0]?.key ?? '';
      for (const index of [1, 2, 3]) {
        const saved = await putSet(s.client, log.id, randomUUID(), { ...set(exerciseKey, index), loggedAt: recordedAt }).expect(200);
        expect(saved.body.loggedAt).toBe(recordedAt);
      }
      const done = await complete(s.client, log.id, { rpe: 7, wellbeing: 'good', comment: null, completedAt: recordedAt }).expect(200);
      expect(done.body).toMatchObject({ status: 'completed', completedAt: recordedAt });

      const calendar = await api().get(calendarPath(s.client)).query({ from: today(), to: today() }).set('Authorization', s.coach.auth).expect(200);
      expect(calendar.body.items[0]).toMatchObject({ dayStatus: 'done' });
    });

    it('refuses facts older than the limit, from the future, and from another day', async () => {
      const s = await setup();
      const recordedAt = at();
      await lateStart(s, { startedAt: at(HOUR_MS) }).expect(422).expect((res) => expect(res.body.code).toBe('VALIDATION_FAILED'));
      await lateStart(s, { startedAt: at(-DAY_MS) }).expect(422).expect((res) => expect(res.body.code).toBe('ENTRY_NOT_TODAY'));

      const { log, exerciseKey } = await startedLog(s);
      await putSet(s.client, log.id, randomUUID(), { ...set(exerciseKey, 1), loggedAt: at(-DAY_MS) })
        .expect(409)
        .expect((res) => expect(res.body.code).toBe('INVALID_TRANSITION'));

      clockOffsetMs = 73 * HOUR_MS;
      await putSet(s.client, log.id, randomUUID(), { ...set(exerciseKey, 1), loggedAt: recordedAt })
        .expect(422)
        .expect((res) => expect(res.body.code).toBe('FACT_TOO_LATE'));
      expect(await prisma().setLog.count()).toBe(0);
    });

    it('takes the workout from the plan version the client trained on, and only from the plan of the entry', async () => {
      const s = await setup();
      await putPlan(s.coach, s.client, 1, planWith(s.workoutKey, 'Pull'));
      await lateStart(s, { planVersion: 9 }).expect(422).expect((res) => expect(res.body.code).toBe('WORKOUT_NOT_IN_PLAN'));

      const log = await lateStart(s, { startedAt: at(), planVersion: 1 }).expect(201);
      expect(log.body).toMatchObject({ planVersion: 1, workout: { title: 'Push' }, planChangedSince: true });
    });

    it('saves a workout the coach has since removed from the plan, if the client names the version', async () => {
      const s = await setup();
      const recordedAt = at();
      clockOffsetMs = DAY_MS;
      await putPlan(s.coach, s.client, 1, planWith(randomUUID(), 'Another'));

      await lateStart(s, { startedAt: recordedAt }).expect(422).expect((res) => expect(res.body.code).toBe('WORKOUT_NOT_IN_PLAN'));
      const log = await lateStart(s, { startedAt: recordedAt, planVersion: 1 }).expect(201);
      expect(log.body).toMatchObject({ workout: { title: 'Push' }, planChangedSince: true });
    });

    it('answers a repeated write with what is stored, long after the idempotency record is gone', async () => {
      const s = await setup();
      const { log, exerciseKey } = await startedLog(s);
      const setId = randomUUID();
      const saved = await putSet(s.client, log.id, setId, set(exerciseKey, 1)).expect(200);
      const done = await complete(s.client, log.id).expect(200);

      clockOffsetMs = 5 * DAY_MS;
      expect((await start(s.client, s.entryId, log.id).expect(201)).body.id).toBe(log.id);
      expect((await putSet(s.client, log.id, setId, set(exerciseKey, 1)).expect(200)).body).toEqual(saved.body);
      expect((await complete(s.client, log.id).expect(200)).body).toEqual(done.body);
      await putSet(s.client, log.id, setId, set(exerciseKey, 1, 12)).expect(409);
    });

    it('never ends a workout before it began', async () => {
      const s = await setup();
      const { log, exerciseKey } = await startedLog(s);
      await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1)).expect(200);
      const done = await complete(s.client, log.id, { rpe: null, wellbeing: null, comment: null, completedAt: new Date(Date.parse(log.startedAt) - 1).toISOString() }).expect(200);
      expect(done.body.completedAt).toBe(log.startedAt);
    });
  });

  it('pins a logged entry: the coach can no longer move or delete it', async () => {
    const s = await setup();
    await startedLog(s);
    const entryPath = `${calendarPath(s.client)}/${s.entryId}`;
    await api().patch(entryPath).set('Authorization', s.coach.auth).send({ date: addDays(today(), 1) }).expect(409).expect((res) => expect(res.body.code).toBe('ENTRY_LOGGED'));
    await api().delete(entryPath).set('Authorization', s.coach.auth).expect(409).expect((res) => expect(res.body.code).toBe('ENTRY_LOGGED'));
  });

  it('keeps a started workout of today when the link ends, removes the other future entries, and closes writes', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    const tomorrow = await schedule(s, addDays(today(), 1));

    await api().post(`/v1/links/${s.linkId}/end`).set('Authorization', s.client.auth).expect(200);

    const calendar = await api()
      .get('/v1/client/calendar')
      .query({ from: today(), to: addDays(today(), 1) })
      .set('Authorization', s.client.auth)
      .expect(200);
    expect(calendar.body.items.map((item: { id: string }) => item.id)).toEqual([s.entryId]);
    expect(calendar.body.items.map((item: { id: string }) => item.id)).not.toContain(tomorrow.body.id);

    await api().get(`${LOGS_PATH}/${log.id}`).set('Authorization', s.client.auth).expect(200);
    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1)).expect(404);
    await coachLog(s, log.id).expect(404);
  });

  it('hides the fact from the coach once health consent is withdrawn', async () => {
    const s = await setup();
    const { log } = await startedLog(s);
    await coachLog(s, log.id).expect(200);
    await api()
      .post('/v1/me/consents')
      .set('Authorization', s.client.auth)
      .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: false })
      .expect(201);
    await coachLog(s, log.id).expect(404);
  });

  it('exports the client\'s logs and deletes them with the account', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    await putSet(s.client, log.id, randomUUID(), set(exerciseKey, 1)).expect(200);

    const exported = AccountExportSchema.parse((await api().get('/v1/me/export').set('Authorization', s.client.auth).expect(200)).body);
    expect(exported.workoutLogs).toEqual([expect.objectContaining({ id: log.id, sets: [expect.objectContaining({ exerciseKey })] })]);
    const coachExport = AccountExportSchema.parse((await api().get('/v1/me/export').set('Authorization', s.coach.auth).expect(200)).body);
    expect(coachExport.workoutLogs).toEqual([]);

    await api().delete('/v1/me').set('Authorization', s.client.auth).expect(204);
    expect(await prisma().workoutLog.count()).toBe(0);
    expect(await prisma().setLog.count()).toBe(0);
    expect(await prisma().productEvent.count({ where: { userId: s.client.id } })).toBe(0);
  });

  it('writes each activation event once per link, also under concurrent set writes', async () => {
    const s = await setup();
    const { log, exerciseKey } = await startedLog(s);
    await Promise.all([1, 2, 3].map((index) => putSet(s.client, log.id, randomUUID(), set(exerciseKey, index)).expect(200)));
    await complete(s.client, log.id).expect(200);

    const events = await prisma().productEvent.findMany({ orderBy: { occurredAt: 'asc' } });
    const byType = (type: string) => events.filter((event) => event.type === type);
    expect(byType('invite_created')).toEqual([expect.objectContaining({ userId: s.coach.id, linkId: null })]);
    expect(byType('invite_redeemed')).toEqual([expect.objectContaining({ userId: s.client.id, linkId: s.linkId })]);
    expect(byType('first_set_logged')).toEqual([expect.objectContaining({ userId: s.client.id, linkId: s.linkId })]);
    expect(byType('first_workout_completed')).toEqual([expect.objectContaining({ userId: s.client.id, linkId: s.linkId })]);
  });
});
