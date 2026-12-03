import type { INestApplication } from '@nestjs/common';
import { CONSENT_VERSIONS, CoachClientDetailSchema, CoachClientPageSchema, TodayQueueResponseSchema, UserSchema } from '@noexcuse/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Actor, linkBetween, signIn } from './coaching-helpers';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { createTestApp, resetDatabase } from './support';

const SPECS = ['strength', 'nutrition'];

describe('coach profile, client flag, client search and filters', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const put = (path: string, actor: Actor, body: object) => api().put(path).set('Authorization', actor.auth).send(body);
  const get = (path: string, actor: Actor) => api().get(path).set('Authorization', actor.auth);
  const post = (path: string, actor: Actor) => api().post(path).set('Authorization', actor.auth);

  // Walks every page of a coach list with the given query and returns the client display names in order.
  async function listAll(coach: Actor, query: string, limit = 2): Promise<string[]> {
    const names: string[] = [];
    let cursor: string | null = null;
    do {
      const path = `/v1/coach/clients?limit=${limit}&${query}${cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`}`;
      const page = CoachClientPageSchema.parse((await get(path, coach).expect(200)).body);
      names.push(...page.items.map((item) => item.displayName));
      cursor = page.nextCursor;
    } while (cursor !== null);
    return names;
  }

  describe('coach profile', () => {
    it('stores specializations and experience and returns them on the user', async () => {
      const coach = await signIn(app, 'coach');
      expect(UserSchema.parse((await get('/v1/me', coach).expect(200)).body).coachProfile).toBeNull();

      const saved = await put('/v1/me/coach-profile', coach, { specializations: SPECS, experienceYears: 7 }).expect(200);
      expect(saved.body).toEqual({ specializations: SPECS, experienceYears: 7 });

      const me = UserSchema.parse((await get('/v1/me', coach).expect(200)).body);
      expect(me.coachProfile).toEqual({ specializations: SPECS, experienceYears: 7 });
    });

    it('rejects more than three, duplicate or unknown specializations and experience outside 0–40', async () => {
      const coach = await signIn(app, 'coach');
      const bodies = [
        { specializations: ['strength', 'nutrition', 'rehab', 'functional'], experienceYears: 1 },
        { specializations: ['strength', 'strength'], experienceYears: 1 },
        { specializations: ['yoga'], experienceYears: 1 },
        { specializations: [], experienceYears: 1 },
        { specializations: SPECS, experienceYears: 41 },
        { specializations: SPECS, experienceYears: -1 },
        { specializations: SPECS, experienceYears: 2.5 },
      ];
      for (const body of bodies) {
        await put('/v1/me/coach-profile', coach, body).expect(400);
      }
      expect((await get('/v1/me', coach).expect(200)).body.coachProfile).toBeNull();
    });

    it('is refused to clients, and a client profile never carries a coach profile', async () => {
      const client = await signIn(app, 'client');
      await put('/v1/me/coach-profile', client, { specializations: SPECS, experienceYears: 3 }).expect(403);
      expect((await get('/v1/me', client).expect(200)).body).not.toHaveProperty('coachProfile');
    });

    it('shows the coach specializations to the client of a link', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await put('/v1/me/coach-profile', coach, { specializations: SPECS, experienceYears: 3 }).expect(200);
      await linkBetween(app, coach, client);

      const links = await get('/v1/client/links', client).expect(200);
      expect(links.body.items[0]).toMatchObject({ coachSpecializations: SPECS });
    });
  });

  describe('client flag', () => {
    it('lets the coach set, read, replace and clear the flag of an active link', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client', 'Олег');
      await linkBetween(app, coach, client);

      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Колено болит' }).expect(200, { flag: 'Колено болит' });
      expect(CoachClientDetailSchema.parse((await get(`/v1/coach/clients/${client.id}`, coach).expect(200)).body).flag).toBe(
        'Колено болит',
      );
      expect((await get('/v1/coach/clients', coach).expect(200)).body.items[0]).toMatchObject({ flag: 'Колено болит' });

      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Плечо' }).expect(200, { flag: 'Плечо' });
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: null }).expect(200, { flag: null });
      expect((await get('/v1/coach/clients', coach).expect(200)).body.items[0]).toMatchObject({ flag: null });
    });

    it('trims the text and refuses an empty or over-long one', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await linkBetween(app, coach, client);

      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: '  Спина  ' }).expect(200, { flag: 'Спина' });
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: '   ' }).expect(400);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'я'.repeat(81) }).expect(400);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, {}).expect(400);
    });

    it('answers 404 for a foreign coach, a client without a link, and a random id; refuses clients', async () => {
      const coach = await signIn(app, 'coach');
      const other = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await linkBetween(app, coach, client);
      const body = { text: 'Колено' };

      const foreign = await put(`/v1/coach/clients/${client.id}/flag`, other, body).expect(404);
      const unknown = await put(`/v1/coach/clients/${crypto.randomUUID()}/flag`, coach, body).expect(404);
      expect(foreign.body.code).toBe(unknown.body.code);
      await put(`/v1/coach/clients/${client.id}/flag`, client, body).expect(403);
    });

    it('keeps the flag while the link is paused and refuses it once the link ends', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Спина' }).expect(200);

      await post(`/v1/links/${link.id}/pause`, coach).expect(200);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Спина' }).expect(200);
      await post(`/v1/links/${link.id}/end`, coach).expect(200);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Спина' }).expect(404);
    });

    // The note names injuries, so it follows the rules of health data, not of the profile.
    it('hides the flag and refuses to write it while the client withholds health data', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      await linkBetween(app, coach, client);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Колено' }).expect(200);

      await post('/v1/me/consents', client).send({ type: 'health_data', granted: false, version: CONSENT_VERSIONS.health_data }).expect(201);

      expect((await get(`/v1/coach/clients/${client.id}`, coach).expect(200)).body.flag).toBeNull();
      expect((await get('/v1/coach/clients', coach).expect(200)).body.items[0].flag).toBeNull();
      expect((await get('/v1/coach/today', coach).expect(200)).body.items).toEqual([]);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Спина' }).expect(404);
    });

    it('is in the client export and not in the coach export, and is erased when the link ends', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Колено' }).expect(200);

      expect((await get('/v1/me/export', client).expect(200)).body.links[0].flag).toBe('Колено');
      expect((await get('/v1/me/export', coach).expect(200)).body.links[0].flag).toBeNull();

      await post(`/v1/links/${link.id}/end`, client).expect(200);
      expect((await app.get(PrismaService).coachClient.findUniqueOrThrow({ where: { id: link.id } })).flag).toBeNull();
    });

    it('does not survive the deletion of the client account', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client');
      const link = await linkBetween(app, coach, client);
      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Колено' }).expect(200);

      await api().delete('/v1/me').set('Authorization', client.auth).expect(204);
      const kept = await app.get(PrismaService).coachClient.findUniqueOrThrow({ where: { id: link.id } });
      expect(kept).toMatchObject({ clientId: null, flag: null });
    });

    it('puts a flagged client in the Today queue with the reason, and drops the reason when cleared', async () => {
      const coach = await signIn(app, 'coach');
      const client = await signIn(app, 'client', 'Мария');
      await linkBetween(app, coach, client);

      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: 'Колено' }).expect(200);
      const flagged = TodayQueueResponseSchema.parse((await get('/v1/coach/today', coach).expect(200)).body);
      expect(flagged.items).toEqual([expect.objectContaining({ clientId: client.id, flag: 'Колено' })]);

      await put(`/v1/coach/clients/${client.id}/flag`, coach, { text: null }).expect(200);
      const cleared = TodayQueueResponseSchema.parse((await get('/v1/coach/today', coach).expect(200)).body);
      expect(cleared.items).toEqual([expect.objectContaining({ clientId: client.id, flag: null })]);
    });
  });

  describe('clients list: filters and search', () => {
    // Four clients: two active, one paused, and one whose name carries ё.
    async function seedCoach() {
      const coach = await signIn(app, 'coach');
      const anna = await signIn(app, 'client', 'Анна Смирнова');
      const ivan = await signIn(app, 'client', 'Иван Петров');
      const kovalev = await signIn(app, 'client', 'Игорь Ковалёв');
      const annaTwo = await signIn(app, 'client', 'АННА Белова');
      const annaLink = await linkBetween(app, coach, anna);
      await linkBetween(app, coach, ivan);
      await linkBetween(app, coach, kovalev);
      await linkBetween(app, coach, annaTwo);
      await post(`/v1/links/${annaLink.id}/pause`, coach).expect(200);
      return { coach };
    }

    it('filters by link status on the server', async () => {
      const { coach } = await seedCoach();
      expect((await listAll(coach, 'status=paused')).sort()).toEqual(['Анна Смирнова']);
      expect((await listAll(coach, 'status=active')).sort()).toEqual(['АННА Белова', 'Иван Петров', 'Игорь Ковалёв']);
      expect((await listAll(coach, '')).length).toBe(4);
    });

    it('searches by a case-insensitive substring of the display name', async () => {
      const { coach } = await seedCoach();
      expect((await listAll(coach, 'q=анна')).sort()).toEqual(['АННА Белова', 'Анна Смирнова']);
      expect((await listAll(coach, 'q=АННА')).sort()).toEqual(['АННА Белова', 'Анна Смирнова']);
      expect((await listAll(coach, 'q=смирн')).sort()).toEqual(['Анна Смирнова']);
    });

    it('matches ё and е in either spelling', async () => {
      const { coach } = await seedCoach();
      expect(await listAll(coach, 'q=ковалев')).toEqual(['Игорь Ковалёв']);
      expect(await listAll(coach, 'q=КОВАЛЁВ')).toEqual(['Игорь Ковалёв']);
    });

    it('treats LIKE wildcards in the search as literal characters', async () => {
      const { coach } = await seedCoach();
      expect(await listAll(coach, 'q=%25')).toEqual([]);
      expect(await listAll(coach, 'q=_')).toEqual([]);
      await linkBetween(app, coach, await signIn(app, 'client', 'max_95%'));
      await linkBetween(app, coach, await signIn(app, 'client', 'maxX95'));
      expect(await listAll(coach, 'q=max_95')).toEqual(['max_95%']);
      expect(await listAll(coach, 'q=95%25')).toEqual(['max_95%']);
    });

    it('combines a status filter with a search and keeps keyset pages complete', async () => {
      const { coach } = await seedCoach();
      expect((await listAll(coach, 'q=анна&status=active'))).toEqual(['АННА Белова']);
      expect((await listAll(coach, 'q=анна', 1)).sort()).toEqual(['АННА Белова', 'Анна Смирнова']);
      expect((await listAll(coach, 'status=active', 1)).sort()).toEqual(['АННА Белова', 'Иван Петров', 'Игорь Ковалёв']);
    });

    it('answers a search with nothing matching by an empty page, not an error', async () => {
      const { coach } = await seedCoach();
      const page = await get('/v1/coach/clients?q=zzz', coach).expect(200);
      expect(page.body).toEqual({ items: [], nextCursor: null });
    });

    it('rejects an empty, over-long or unknown filter value', async () => {
      const { coach } = await seedCoach();
      await get('/v1/coach/clients?q=', coach).expect(400);
      await get(`/v1/coach/clients?q=${'а'.repeat(81)}`, coach).expect(400);
      await get('/v1/coach/clients?status=ended', coach).expect(400);
    });
  });
});
