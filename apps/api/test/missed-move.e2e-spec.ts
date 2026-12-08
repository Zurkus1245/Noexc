import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../src/common/clock/clock';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { planWith } from './plan-helpers';
import { createTestApp, resetDatabase } from './support';

// Wednesday 2026-11-18, 11:00 in Berlin (the clients' zone): Monday 16th and Tuesday 17th are missed days of this week.
const NOW = new Date('2026-11-18T10:00:00.000Z');
const LAST_WEEK = '2026-11-12';
const MONDAY = '2026-11-16';
const TUESDAY = '2026-11-17';
const TODAY = '2026-11-18';
const TOMORROW = '2026-11-19';

describe('moving a missed day of this week', () => {
  let app: INestApplication;
  const clock: Clock = { now: () => NOW };

  beforeAll(async () => {
    app = await createTestApp({ clock });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const coachCalendar = (client: Actor) => `/v1/coach/clients/${client.id}/calendar`;

  // A linked pair with one coach entry on the given day, which nobody has started.
  const plannedPair = async (date: string) => {
    const coach = await signIn(app, 'coach');
    const client = await signIn(app, 'client');
    await linkBetween(app, coach, client);
    const workoutKey = randomUUID();
    await api()
      .put(`/v1/coach/clients/${client.id}/plan`)
      .set('Authorization', coach.auth)
      .send({ baseVersion: 0, content: planWith(workoutKey, 'Push') })
      .expect(200);
    const entryId = randomUUID();
    await api().post(coachCalendar(client)).set('Authorization', coach.auth).send({ id: entryId, date, workoutKey }).expect(201);
    return { coach, client, entryId };
  };

  it('lets the coach move a missed day forward, not to another past day nor from last week', async () => {
    const { coach, client, entryId } = await plannedPair(MONDAY);
    const move = (date: string) => api().patch(`${coachCalendar(client)}/${entryId}`).set('Authorization', coach.auth).send({ date });

    const back = await move(TUESDAY).expect(400);
    expect(back.body).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ path: 'date' }] });
    const moved = await move(TOMORROW).expect(200);
    expect(moved.body).toMatchObject({ id: entryId, date: TOMORROW });

    const old = await plannedPair(LAST_WEEK);
    const refused = await api()
      .patch(`${coachCalendar(old.client)}/${old.entryId}`)
      .set('Authorization', old.coach.auth)
      .send({ date: TOMORROW })
      .expect(409);
    expect(refused.body.code).toBe('ENTRY_IN_PAST');
  });

  it('lets the client move a missed coach day to today, and the coach sees the new day', async () => {
    const { coach, client, entryId } = await plannedPair(TUESDAY);

    const moved = await api().patch(`/v1/client/calendar/${entryId}`).set('Authorization', client.auth).send({ date: TODAY }).expect(200);

    expect(moved.body).toMatchObject({ id: entryId, date: TODAY, coachId: coach.id });
    const seen = await api().get(coachCalendar(client)).query({ from: MONDAY, to: TOMORROW }).set('Authorization', coach.auth).expect(200);
    expect(seen.body.items.map((item: { date: string }) => item.date)).toEqual([TODAY]);
  });

  it('answers 404 to a client who moves a day of another client', async () => {
    const { entryId } = await plannedPair(TUESDAY);
    const stranger = await signIn(app, 'client');

    await api().patch(`/v1/client/calendar/${entryId}`).set('Authorization', stranger.auth).send({ date: TODAY }).expect(404);
  });

  it('names the missed day of this week in the coach queue, with the client zone, and no day from last week', async () => {
    const { coach, client, entryId } = await plannedPair(TUESDAY);
    const old = await plannedPair(LAST_WEEK);
    const queue = async (actor: Actor) => (await api().get('/v1/coach/today').set('Authorization', actor.auth).expect(200)).body.items;

    expect(await queue(coach)).toEqual([
      expect.objectContaining({ clientId: client.id, clientStatus: 'missed', since: TUESDAY, missedEntryId: entryId, timezone: 'Europe/Berlin' }),
    ]);
    expect(await queue(old.coach)).toEqual([expect.objectContaining({ clientStatus: 'missed', since: LAST_WEEK, missedEntryId: null })]);
  });
});
