import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { AccountExportSchema, CONSENT_VERSIONS } from '@noexcuse/contracts';
import { addDays, normalizeSearchName, todayInTimeZone } from '@noexcuse/domain';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { createTestApp, resetDatabase } from './support';

const CLIENT_TIMEZONE = 'Europe/Berlin';
const BUCKWHEAT = { kcal: 343, proteinG: 13.3, fatG: 3.4, carbsG: 71.5 };
const COTTAGE = { kcal: 121, proteinG: 17, fatG: 5, carbsG: 1.8 };

describe('food database and food log', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
    await seedReferenceFoods();
  });

  const api = () => request(app.getHttpServer());
  const prisma = () => app.get(PrismaService);
  const today = () => todayInTimeZone(CLIENT_TIMEZONE, new Date());
  const auth = (actor: Actor) => ({ Authorization: actor.auth });
  const search = async (client: Actor, q: string) =>
    (await api().get('/v1/foods/search').query({ q }).set(auth(client)).expect(200)).body.items as { source: string; id: string; name: string }[];
  const logFood = (client: Actor, body: object) =>
    api().post('/v1/client/food-entries').set(auth(client)).send({ id: randomUUID(), date: today(), ...body });

  // Reference rows as the import tool writes them: a base food and a Russian product.
  async function seedReferenceFoods(): Promise<void> {
    await prisma().genericFood.create({
      data: { sourceRef: '2512378', sourceVersion: 'test', nameRu: 'Гречка (крупа), сухая', nameEn: 'Buckwheat', searchName: normalizeSearchName('Гречка (крупа), сухая'), ...BUCKWHEAT, kcalMismatch: false },
    });
    await prisma().offProduct.create({
      data: { barcode: '4600000000017', name: 'Творог Ёлочка 5%', brand: 'Простоквашино', searchName: normalizeSearchName('Творог Ёлочка 5%'), ...COTTAGE, kcalMismatch: false, importedAt: new Date() },
    });
  }

  async function client(): Promise<Actor> {
    const actor = await signIn(app, 'client');
    await api().post('/v1/me/consents').set(auth(actor)).send({ type: 'health_data', version: CONSENT_VERSIONS.health_data, granted: true }).expect(201);
    return actor;
  }

  it('finds base foods and Russian products by substring, typo and ё, and own foods first', async () => {
    const me = await client();
    await api().post('/v1/client/foods').set(auth(me)).send({ id: randomUUID(), name: 'Гречка с молоком (моя)', values: { kcal: 130, proteinG: 5, fatG: 3, carbsG: 21 } }).expect(201);

    expect((await search(me, 'греч')).map((item) => item.source)).toEqual(['user', 'generic']);
    expect((await search(me, 'гречька')).some((item) => item.source === 'generic')).toBe(true);
    expect(await search(me, 'елочка')).toEqual([expect.objectContaining({ source: 'off', id: '4600000000017', name: 'Творог Ёлочка 5%' })]);
    expect(await search(me, 'xyzxyz')).toEqual([]);
    // LIKE wildcards in the query are literal: '%' matches only names with a percent sign.
    expect((await search(me, '5%')).map((item) => item.id)).toEqual(['4600000000017']);
    expect(await search(me, '__')).toEqual([]);

    const byBarcode = await api().get('/v1/foods/barcode/4600000000017').set(auth(me)).expect(200);
    expect(byBarcode.body).toMatchObject({ source: 'off', brand: 'Простоквашино', values: COTTAGE });
  });

  it('logs grams with totals computed from the snapshot, which later source changes do not touch', async () => {
    const me = await client();
    const buckwheat = await prisma().genericFood.findUniqueOrThrow({ where: { sourceRef: '2512378' } });

    const entry = await logFood(me, { source: 'generic', foodId: buckwheat.id, grams: 70 }).expect(201);
    expect(entry.body).toMatchObject({ name: 'Гречка (крупа), сухая', per100: BUCKWHEAT, grams: 70, totals: { kcal: 240, proteinG: 9.3, fatG: 2.4, carbsG: 50.1 } });

    await prisma().genericFood.update({ where: { id: buckwheat.id }, data: { kcal: 300, nameRu: 'Гречка (переименована)' } });
    const nutrition = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(me)).expect(200);
    expect(nutrition.body.entries).toEqual([expect.objectContaining({ id: entry.body.id, name: 'Гречка (крупа), сухая', per100: BUCKWHEAT })]);
  });

  it('refuses unknown foods, foreign own foods, future dates and grams out of range', async () => {
    const me = await client();
    const other = await client();
    const foreign = randomUUID();
    await api().post('/v1/client/foods').set(auth(other)).send({ id: foreign, name: 'Чужое', values: COTTAGE }).expect(201);

    await logFood(me, { source: 'off', foodId: '4600000000099', grams: 100 }).expect(404);
    await logFood(me, { source: 'user', foodId: foreign, grams: 100 }).expect(404);
    await logFood(me, { source: 'off', foodId: '4600000000017', grams: 100, date: addDays(today(), 1) }).expect(400);
    await logFood(me, { source: 'off', foodId: '4600000000017', grams: 0 }).expect(400);
    await api().post('/v1/client/foods').set(auth(me)).send({ id: randomUUID(), name: 'Невозможное', values: { kcal: 500, proteinG: 60, fatG: 30, carbsG: 20 } }).expect(400);
  });

  it('archives an own food: gone from search, history kept', async () => {
    const me = await client();
    const foodId = randomUUID();
    await api().post('/v1/client/foods').set(auth(me)).send({ id: foodId, name: 'Сырники домашние', values: { kcal: 220, proteinG: 18, fatG: 9, carbsG: 16 } }).expect(201);
    await logFood(me, { source: 'user', foodId, grams: 200 }).expect(201);

    await api().delete(`/v1/client/foods/${foodId}`).set(auth(me)).expect(204);
    expect(await search(me, 'сырники')).toEqual([]);
    const nutrition = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(me)).expect(200);
    expect(nutrition.body.entries).toEqual([expect.objectContaining({ name: 'Сырники домашние', totals: expect.objectContaining({ kcal: 440 }) })]);
  });

  it('replays an entry with the same id and Idempotency-Key without a duplicate', async () => {
    const me = await client();
    const body = { id: randomUUID(), date: today(), source: 'off', foodId: '4600000000017', grams: 180 };
    const key = randomUUID();
    const first = await api().post('/v1/client/food-entries').set(auth(me)).set('Idempotency-Key', key).send(body).expect(201);
    const again = await api().post('/v1/client/food-entries').set(auth(me)).set('Idempotency-Key', key).send(body).expect(201);
    expect(again.body).toEqual(first.body);
    expect(await prisma().foodEntry.count()).toBe(1);
  });

  it('shows the coach entries from the link start only, and exports and deletes them with the account', async () => {
    const coach = await signIn(app, 'coach');
    const me = await client();
    await logFood(me, { source: 'off', foodId: '4600000000017', grams: 100, date: addDays(today(), -1) }).expect(201);
    await linkBetween(app, coach, me);
    await logFood(me, { source: 'off', foodId: '4600000000017', grams: 150 }).expect(201);

    const coachView = await api().get(`/v1/coach/clients/${me.id}/nutrition`).query({ from: addDays(today(), -7), to: today() }).set(auth(coach)).expect(200);
    expect(coachView.body.entries.map((entry: { date: string }) => entry.date)).toEqual([today()]);

    const exported = AccountExportSchema.parse((await api().get('/v1/me/export').set(auth(me)).expect(200)).body);
    expect(exported.foodEntries).toHaveLength(2);

    await api().delete('/v1/me').set(auth(me)).expect(204);
    expect(await prisma().foodEntry.count()).toBe(0);
    expect(await prisma().offProduct.count()).toBe(1);
  });

  it('stores the meal of an entry, accepts entries without one, refuses an unknown meal, and exports the meal', async () => {
    const me = await client();
    const lunch = await logFood(me, { source: 'off', foodId: '4600000000017', grams: 100, meal: 'lunch' }).expect(201);
    expect(lunch.body).toMatchObject({ meal: 'lunch' });
    const untagged = await logFood(me, { source: 'off', foodId: '4600000000017', grams: 50 }).expect(201);
    expect(untagged.body.meal).toBeNull();
    await logFood(me, { source: 'off', foodId: '4600000000017', grams: 50, meal: 'brunch' }).expect(400);

    const nutrition = await api().get('/v1/client/nutrition').query({ from: today(), to: today() }).set(auth(me)).expect(200);
    expect(nutrition.body.entries.map((entry: { meal: string | null }) => entry.meal)).toEqual(['lunch', null]);
    const exported = AccountExportSchema.parse((await api().get('/v1/me/export').set(auth(me)).expect(200)).body);
    expect(exported.foodEntries.map((entry) => entry.meal)).toEqual(['lunch', null]);
  });
});
