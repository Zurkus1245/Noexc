import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { AccountExportSchema, CONSENT_VERSIONS, type PutSurveyRequest, ClientNutritionResponseSchema } from '@noexcuse/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../src/common/clock/clock';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { createTestApp, resetDatabase, tokenFor } from './support';

// Fixed clock: 2026-12-01 is the local today in Europe/Berlin (the zone signIn uses), so ages are deterministic.
const NOW = new Date('2026-12-01T12:00:00Z');
const clock: Clock = { now: () => NOW };
const TODAY = '2026-12-01';

const SURVEY: PutSurveyRequest = {
  birthDate: '1996-06-01',
  sex: 'male',
  heightCm: 180,
  goal: 'keep',
  level: 'mid',
  trainingDays: [1, 3, 5],
  trainingTime: '18:00',
};

// Male, 80 kg, 180 cm, 30 years, 3 training days, keep: BMR 1780 × 1.375 → 2450 kcal; 1.8 g/kg protein, 0.9 g/kg fat.
const AUTO_TARGET = { kcal: 2450, proteinG: 144, fatG: 72, carbsG: 307, text: null };

describe('onboarding survey and automatic norm (ADR 0014)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp({ clock });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  const auth = (actor: Actor) => ({ Authorization: actor.auth });
  const putSurvey = (actor: Actor, body: object = SURVEY) => request(app.getHttpServer()).put('/v1/me/survey').set(auth(actor)).send(body);
  const getSurvey = (actor: Actor) => request(app.getHttpServer()).get('/v1/me/survey').set(auth(actor));
  const grantHealth = (actor: Actor) =>
    request(app.getHttpServer())
      .post('/v1/me/consents')
      .set(auth(actor))
      .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: true })
      .expect(201);
  const putBody = (actor: Actor, date: string, weightKg: number) =>
    request(app.getHttpServer())
      .put(`/v1/client/body/${date}`)
      .set(auth(actor))
      .send({ weightKg, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null })
      .expect(200);
  const nutrition = (actor: Actor) =>
    request(app.getHttpServer()).get('/v1/client/nutrition').query({ from: TODAY, to: TODAY }).set(auth(actor)).expect(200);

  async function clientWithHealthConsent(): Promise<Actor> {
    const client = await signIn(app, 'client', 'Client Sam');
    await grantHealth(client);
    return client;
  }

  describe('survey', () => {
    it('answers 404 until a survey is saved, then returns it', async () => {
      const client = await clientWithHealthConsent();

      await getSurvey(client).expect(404);
      await putSurvey(client).expect(200);
      expect((await getSurvey(client).expect(200)).body).toEqual(SURVEY);
    });

    it('refuses to save without the health_data consent (404, no existence leak)', async () => {
      const client = await signIn(app, 'client');

      await putSurvey(client).expect(404);
    });

    it('refuses a coach by role', async () => {
      const coach = await signIn(app, 'coach');

      await putSurvey(coach).expect(403);
    });

    it.each([
      ['exactly 18 today', '2008-12-01', 200],
      ['17 until tomorrow', '2008-12-02', 422],
      ['exactly 95 today', '1931-12-01', 200],
      ['96 today', '1930-11-30', 422],
      ['born in the future', '2030-01-01', 422],
    ])('gates the age: %s', async (_label, birthDate, status) => {
      const client = await clientWithHealthConsent();

      const response = await putSurvey(client, { ...SURVEY, birthDate }).expect(status);
      if (status === 422) {
        expect(response.body).toMatchObject({ status: 422, code: 'AGE_OUT_OF_RANGE' });
      }
    });

    it('validates the body against the contract', async () => {
      const client = await clientWithHealthConsent();

      await putSurvey(client, { ...SURVEY, heightCm: 99 }).expect(400);
      await putSurvey(client, { ...SURVEY, trainingDays: [1, 1] }).expect(400);
      await putSurvey(client, { ...SURVEY, trainingTime: '25:00' }).expect(400);
    });

    it('includes the survey in the account export', async () => {
      const client = await clientWithHealthConsent();
      await putSurvey(client).expect(200);

      const exported = AccountExportSchema.parse((await request(app.getHttpServer()).get('/v1/me/export').set(auth(client)).expect(200)).body);

      expect(exported.survey).toEqual(SURVEY);
    });

    it('exports a null survey when none was saved', async () => {
      const client = await signIn(app, 'client');

      const exported = AccountExportSchema.parse((await request(app.getHttpServer()).get('/v1/me/export').set(auth(client)).expect(200)).body);

      expect(exported.survey).toBeNull();
    });

    it('removes the survey with the account', async () => {
      const subject = `subject-${randomUUID()}`;
      const first = { auth: `Bearer ${await tokenFor(app, subject)}`, id: '' };
      await request(app.getHttpServer()).post('/v1/me').set(auth(first)).send({ role: 'client', displayName: 'Gone', timezone: 'Europe/Berlin' }).expect(201);
      await grantHealth(first);
      await putSurvey(first).expect(200);
      await request(app.getHttpServer()).delete('/v1/me').set(auth(first)).expect(204);

      await request(app.getHttpServer()).post('/v1/me').set(auth(first)).send({ role: 'client', displayName: 'Again', timezone: 'Europe/Berlin' }).expect(201);

      await getSurvey(first).expect(404);
    });
  });

  describe('autoTarget in the client nutrition response', () => {
    it('is null without a survey and without a weight', async () => {
      const client = await signIn(app, 'client');

      expect(ClientNutritionResponseSchema.parse((await nutrition(client)).body).autoTarget).toBeNull();
    });

    it('is null with a survey but no body weight', async () => {
      const client = await clientWithHealthConsent();
      await putSurvey(client).expect(200);

      expect((await nutrition(client)).body.autoTarget).toBeNull();
    });

    it('is null with a weight but no survey', async () => {
      const client = await clientWithHealthConsent();
      await putBody(client, TODAY, 80);

      expect((await nutrition(client)).body.autoTarget).toBeNull();
    });

    it('is the norm of the survey and the latest weight', async () => {
      const client = await clientWithHealthConsent();
      await putSurvey(client).expect(200);
      await putBody(client, '2026-11-20', 82);
      await putBody(client, TODAY, 80);

      expect((await nutrition(client)).body.autoTarget).toEqual(AUTO_TARGET);
    });
  });
  describe('training time on the coach client detail', () => {
    const detail = (coach: Actor, client: Actor) =>
      request(app.getHttpServer()).get(`/v1/coach/clients/${client.id}`).set(auth(coach));
    const withdrawHealth = (actor: Actor) =>
      request(app.getHttpServer())
        .post('/v1/me/consents')
        .set(auth(actor))
        .send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: false })
        .expect(201);

    async function linkedClient(): Promise<{ coach: Actor; client: Actor }> {
      const coach = await signIn(app, 'coach', 'Coach Kim');
      const client = await signIn(app, 'client', 'Client Vasya');
      await linkBetween(app, coach, client);
      return { coach, client };
    }

    it('shows the linked coach the client time in the client zone', async () => {
      const { coach, client } = await linkedClient();
      await putSurvey(client, { ...SURVEY, trainingTime: '17:05' }).expect(200);

      const { body } = await detail(coach, client).expect(200);
      expect(body.client).toMatchObject({ trainingTime: '17:05', timezone: 'Europe/Berlin' });
    });

    it('leaves the field out while the client has no survey', async () => {
      const { coach, client } = await linkedClient();
      const { body } = await detail(coach, client).expect(200);
      expect(body.client).not.toHaveProperty('trainingTime');
    });

    it('leaves the field out once health data is withdrawn, without ending the link', async () => {
      const { coach, client } = await linkedClient();
      await putSurvey(client).expect(200);
      await withdrawHealth(client);

      const { body } = await detail(coach, client).expect(200);
      expect(body.client).not.toHaveProperty('trainingTime');
    });

    it('answers 404 to a coach without a link to the client', async () => {
      const { client } = await linkedClient();
      await putSurvey(client).expect(200);
      const stranger = await signIn(app, 'coach', 'Coach Other');
      const { body } = await detail(stranger, client).expect(404);
      expect(JSON.stringify(body)).not.toContain(SURVEY.trainingTime);
    });
  });
});
