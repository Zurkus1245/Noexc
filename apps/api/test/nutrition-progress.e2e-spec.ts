import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { AccountExportSchema, CONSENT_VERSIONS, type PlanContent } from '@noexcuse/contracts';
import { addDays, todayInTimeZone } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { planWith } from './plan-helpers';
import { createTestApp, resetDatabase } from './support';

const CLIENT_TIMEZONE = 'Europe/Berlin';
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_KCAL = 1200;
const DAY = { kcal: 1800, proteinG: 120.5, fatG: 60, carbsG: 200 };
const TARGET = { kcal: 2030, proteinG: 150, fatG: 70, carbsG: 200, text: 'Овощи к каждому приёму пищи' };
const BODY = { weightKg: 78.4, waistCm: 82.5, chestCm: null, hipsCm: null, bicepsCm: null };

describe('nutrition, body progress and coach overview', () => {
  let app: INestApplication;
  // Shifts the server clock forward to simulate later days; reset before every test.
  let clockOffsetMs = 0;

  beforeAll(async () => {
    app = await createTestApp({
      env: { NUTRITION_MIN_KCAL: String(MIN_KCAL) },
      clock: { now: () => new Date(Date.now() + clockOffsetMs) },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    clockOffsetMs = 0;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const today = () => todayInTimeZone(CLIENT_TIMEZONE, new Date(Date.now() + clockOffsetMs));
  const prisma = () => app.get(PrismaService);
  const auth = (actor: Actor) => ({ Authorization: actor.auth });
  const putDay = (client: Actor, date: string, body: object = DAY) => api().put(`/v1/client/nutrition/days/${date}`).set(auth(client)).send(body);
  const putBody = (client: Actor, date: string, body: object = BODY) => api().put(`/v1/client/body/${date}`).set(auth(client)).send(body);
  const coachNutrition = (coach: Actor, client: Actor, from: string, to: string) =>
    api().get(`/v1/coach/clients/${client.id}/nutrition`).query({ from, to }).set(auth(coach));
  const putTarget = (coach: Actor, client: Actor, baseVersion: number, content: object = TARGET) =>
    api().put(`/v1/coach/clients/${client.id}/nutrition/target`).set(auth(coach)).send({ baseVersion, content });
  const schedule = async (coach: Actor, client: Actor, workoutKey: string, date: string) =>
    (
      await api()
        .post(`/v1/coach/clients/${client.id}/calendar`)
        .set(auth(coach))
        .send({ id: randomUUID(), date, workoutKey })
        .expect(201)
    ).body.id as string;
  const putPlan = (coach: Actor, client: Actor, content: PlanContent) =>
    api().put(`/v1/coach/clients/${client.id}/plan`).set(auth(coach)).send({ baseVersion: 0, content }).expect(200);
  const queue = async (coach: Actor) => (await api().get('/v1/coach/today').set(auth(coach)).expect(200)).body.items;
  const listedStatus = async (coach: Actor, client: Actor) => {
    const page = await api().get('/v1/coach/clients').set(auth(coach)).expect(200);
    return page.body.items.find((item: { clientId: string }) => item.clientId === client.id)?.clientStatus;
  };

  // Without a coach the client has not consented through an invite yet; health records still need that consent.
  async function soloClient(): Promise<Actor> {
    const client = await signIn(app, 'client');
    await api()
      .post('/v1/me/consents')
      .set(auth(client))
      .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: true })
      .expect(201);
    return client;
  }

  async function linked() {
    const coach = await signIn(app, 'coach', 'Coach');
    const client = await signIn(app, 'client', 'Client');
    const link = await linkBetween(app, coach, client);
    return { coach, client, linkId: link.id };
  }

  describe('nutrition', () => {
    const putOwn = (client: Actor, content: object | null) => api().put('/v1/client/nutrition/target').set(auth(client)).send({ content });
    const OWN = { kcal: 2424, proteinG: 144, fatG: 72, carbsG: 300, text: null };

    it('lets a client set own macros, checks their kcal and goes back to the automatic norm', async () => {
      const client = await soloClient();
      await putOwn(client, OWN).expect(200).expect((res) => expect(res.body).toEqual({ content: OWN }));
      const own = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(client)).expect(200);
      expect(own.body.ownTarget).toEqual(OWN);

      await putOwn(client, { ...OWN, kcal: 2500 })
        .expect(400)
        .expect((res) => expect(res.body.errors).toEqual([expect.objectContaining({ path: 'content.kcal' })]));
      await putOwn(client, null).expect(200).expect((res) => expect(res.body).toEqual({ content: null }));
      const back = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(client)).expect(200);
      expect(back.body.ownTarget).toBeNull();
    });

    it('refuses own macros without health consent and from a coach', async () => {
      const client = await signIn(app, 'client');
      await putOwn(client, OWN).expect(404);
      const coach = await signIn(app, 'coach');
      await putOwn(coach, OWN).expect(403);
    });

    it('lets the coach set a versioned target, the client see it, and returns the configured threshold', async () => {
      const { coach, client, linkId } = await linked();
      const first = await putTarget(coach, client, 0).expect(200);
      expect(first.body).toMatchObject({ linkId, version: 1, content: TARGET, minKcalWarning: MIN_KCAL });
      await putTarget(coach, client, 0).expect(409).expect((res) => expect(res.body.code).toBe('VERSION_CONFLICT'));
      await putTarget(coach, client, 1, { ...TARGET, kcal: 2000 })
        .expect(400)
        .expect((res) => expect(res.body.errors).toEqual([expect.objectContaining({ path: 'content.kcal' })]));
      await putTarget(coach, client, 1, { ...TARGET, kcal: 2130, carbsG: 225 }).expect(200);

      const own = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(client)).expect(200);
      expect(own.body).toMatchObject({ minKcalWarning: MIN_KCAL, targets: [{ linkId, version: 2, content: { kcal: 2130 } }] });
    });

    it('lets exactly one of two concurrent target saves on one base version win', async () => {
      const { coach, client } = await linked();
      const statuses = (await Promise.all([putTarget(coach, client, 0), putTarget(coach, client, 0)])).map((res) => res.status).sort();
      expect(statuses).toEqual([200, 409]);
    });

    it('saves, replaces and deletes a day; refuses a future date; keeps working without a coach', async () => {
      const client = await soloClient();
      await putDay(client, today()).expect(200);
      await putDay(client, today(), { ...DAY, kcal: 1750 }).expect(200);
      await putDay(client, addDays(today(), -3)).expect(200);
      await putDay(client, addDays(today(), 1)).expect(400).expect((res) => expect(res.body.code).toBe('VALIDATION_FAILED'));

      const own = await api().get('/v1/client/nutrition').query({ from: addDays(today(), -7), to: today() }).set(auth(client)).expect(200);
      expect(own.body.targets).toEqual([]);
      expect(own.body.days.map((day: { date: string; kcal: number }) => [day.date, day.kcal])).toEqual([
        [addDays(today(), -3), DAY.kcal],
        [today(), 1750],
      ]);

      await api().delete(`/v1/client/nutrition/days/${today()}`).set(auth(client)).expect(204);
      await api().delete(`/v1/client/nutrition/days/${today()}`).set(auth(client)).expect(404);
    });

    it('shows the coach only days from the start of the current link', async () => {
      const coach = await signIn(app, 'coach');
      const client = await soloClient();
      await putDay(client, addDays(today(), -2)).expect(200);
      await linkBetween(app, coach, client);
      await putDay(client, today()).expect(200);

      const seen = await coachNutrition(coach, client, addDays(today(), -7), today()).expect(200);
      expect(seen.body.days.map((day: { date: string }) => day.date)).toEqual([today()]);
    });

    it('refuses client writes once health consent is withdrawn and hides the data from the coach', async () => {
      const { coach, client } = await linked();
      await api()
        .post('/v1/me/consents')
        .set(auth(client))
        .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: false })
        .expect(201);
      await putDay(client, today()).expect(404);
      await coachNutrition(coach, client, today(), today()).expect(404);
    });
  });

  describe('body entries', () => {
    it('keeps one entry per date, pages newest first, and lets the coach read only the link window', async () => {
      const coach = await signIn(app, 'coach');
      const client = await soloClient();
      await putBody(client, addDays(today(), -10)).expect(200);
      await linkBetween(app, coach, client);
      await putBody(client, today()).expect(200);
      await putBody(client, today(), { ...BODY, weightKg: 78.1 }).expect(200);

      const first = await api().get('/v1/client/body').query({ limit: 1 }).set(auth(client)).expect(200);
      expect(first.body.items).toEqual([expect.objectContaining({ date: today(), weightKg: 78.1 })]);
      const second = await api().get('/v1/client/body').query({ limit: 1, cursor: first.body.nextCursor }).set(auth(client)).expect(200);
      expect(second.body).toMatchObject({ items: [{ date: addDays(today(), -10) }], nextCursor: null });

      const coachView = await api().get(`/v1/coach/clients/${client.id}/body`).set(auth(coach)).expect(200);
      expect(coachView.body.items.map((entry: { date: string }) => entry.date)).toEqual([today()]);
    });

    it('refuses an empty entry and a tampered cursor, and deletes an entry', async () => {
      const client = await soloClient();
      await putBody(client, today(), { ...BODY, weightKg: null, waistCm: null }).expect(400);
      await api().get('/v1/client/body').query({ cursor: 'not-a-cursor' }).set(auth(client)).expect(400);
      await putBody(client, today()).expect(200);
      await api().delete(`/v1/client/body/${today()}`).set(auth(client)).expect(204);
      expect(await prisma().bodyEntry.count()).toBe(0);
    });

    it('reports whether a coach sees the health data', async () => {
      const { client } = await linked();
      await api().get('/v1/client/progress').set(auth(client)).expect(200, { coachSeesHealthData: true });
      await api()
        .post('/v1/me/consents')
        .set(auth(client))
        .send({ type: 'coach_access', version: CONSENT_VERSIONS.coach_access, granted: false })
        .expect(201);
      await api().get('/v1/client/progress').set(auth(client)).expect(200, { coachSeesHealthData: false });
    });
  });

  describe('client status and the Today queue', () => {
    it('moves a client from waiting_plan to active to missed, and clears the miss after a done day', async () => {
      const { coach, client, linkId } = await linked();
      expect(await listedStatus(coach, client)).toBe('waiting_plan');
      expect(await queue(coach)).toEqual([expect.objectContaining({ clientId: client.id, clientStatus: 'waiting_plan', since: null })]);

      const workoutKey = randomUUID();
      const content = planWith(workoutKey, 'Push');
      await putPlan(coach, client, content);
      const day1 = today();
      await schedule(coach, client, workoutKey, day1);
      const day2Entry = await schedule(coach, client, workoutKey, addDays(day1, 1));
      await schedule(coach, client, workoutKey, addDays(day1, 5));
      expect(await listedStatus(coach, client)).toBe('active');
      expect(await queue(coach)).toEqual([]);

      clockOffsetMs = DAY_MS;
      expect(await listedStatus(coach, client)).toBe('missed');
      expect(await queue(coach)).toEqual([expect.objectContaining({ clientStatus: 'missed', since: day1 })]);

      const started = await api().post('/v1/client/workout-logs').set(auth(client)).send({ id: randomUUID(), calendarEntryId: day2Entry }).expect(201);
      const exerciseKey = started.body.workout.exercises[0].key as string;
      for (const setIndex of [1, 2, 3]) {
        await api()
          .put(`/v1/client/workout-logs/${started.body.id}/sets/${randomUUID()}`)
          .set(auth(client))
          .send({ exerciseKey, setIndex, reps: 5, weightKg: null })
          .expect(200);
      }
      await api().post(`/v1/client/workout-logs/${started.body.id}/complete`).set(auth(client)).send({ rpe: null, wellbeing: null, comment: null }).expect(200);

      clockOffsetMs = 2 * DAY_MS;
      expect(await listedStatus(coach, client)).toBe('active');

      await api().post(`/v1/links/${linkId}/pause`).set(auth(coach)).expect(200);
      expect(await listedStatus(coach, client)).toBe('paused');
      expect(await queue(coach)).toEqual([]);
    });

    it('hides the status while the client withholds health data and keeps them out of the queue', async () => {
      const { coach, client } = await linked();
      await api()
        .post('/v1/me/consents')
        .set(auth(client))
        .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: false })
        .expect(201);
      expect(await listedStatus(coach, client)).toBeNull();
      expect(await queue(coach)).toEqual([]);
    });
  });

  it('exports nutrition and body records and deletes them with the account', async () => {
    const { coach, client } = await linked();
    await putTarget(coach, client, 0).expect(200);
    await putDay(client, today()).expect(200);
    await api().put('/v1/client/nutrition/target').set(auth(client)).send({ content: TARGET }).expect(200);
    await putBody(client, today()).expect(200);

    const exported = AccountExportSchema.parse((await api().get('/v1/me/export').set(auth(client)).expect(200)).body);
    expect(exported.nutritionTargets).toEqual([expect.objectContaining({ version: 1, content: TARGET })]);
    expect(exported.ownNutritionTarget).toEqual(TARGET);
    expect(exported.nutritionDays).toEqual([expect.objectContaining({ date: today(), kcal: DAY.kcal })]);
    expect(exported.bodyEntries).toEqual([expect.objectContaining({ date: today(), weightKg: BODY.weightKg })]);

    await api().delete('/v1/me').set(auth(client)).expect(204);
    expect(await prisma().nutritionTargetVersion.count()).toBe(0);
    expect(await prisma().ownNutritionTarget.count()).toBe(0);
    expect(await prisma().nutritionDay.count()).toBe(0);
    expect(await prisma().bodyEntry.count()).toBe(0);
  });
});
