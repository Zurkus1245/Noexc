import type { INestApplication } from '@nestjs/common';
import { ProblemDetailsSchema, UserSchema } from '@noexcuse/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { approveCoach, signIn } from './coaching-helpers';
import { createTestApp, resetDatabase } from './support';

// ADR 0019: a coach applies, the operator decides, and only an approved coach invites clients.
describe('coach approval', () => {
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
  const me = async (auth: string) => UserSchema.parse((await api().get('/v1/me').set('Authorization', auth).expect(200)).body);

  it('starts a new coach as a pending application and a client without one', async () => {
    const coach = await signIn(app, 'coach', 'Coach', { approved: false });
    const client = await signIn(app, 'client');

    expect((await me(coach.auth)).coachApproval).toBe('pending');
    expect((await me(client.auth)).coachApproval).toBeUndefined();
  });

  it('refuses invites until the application is approved', async () => {
    const coach = await signIn(app, 'coach', 'Coach', { approved: false });

    const refused = await api().post('/v1/invites').set('Authorization', coach.auth).expect(403);
    expect(ProblemDetailsSchema.parse(refused.body)).toMatchObject({ code: 'COACH_NOT_APPROVED' });
    expect(await app.get(PrismaService).invite.count()).toBe(0);

    await approveCoach(app, coach.id);

    await api().post('/v1/invites').set('Authorization', coach.auth).expect(201);
    expect((await me(coach.auth)).coachApproval).toBe('approved');
  });

  it('refuses invites to a rejected coach', async () => {
    const coach = await signIn(app, 'coach', 'Coach', { approved: false });
    await app.get(PrismaService).user.update({ where: { id: coach.id }, data: { coachApproval: 'rejected' } });

    const refused = await api().post('/v1/invites').set('Authorization', coach.auth).expect(403);
    expect(ProblemDetailsSchema.parse(refused.body)).toMatchObject({ code: 'COACH_NOT_APPROVED' });
  });

  it('lets a pending coach fill the coach profile', async () => {
    const coach = await signIn(app, 'coach', 'Coach', { approved: false });

    await api()
      .put('/v1/me/coach-profile')
      .set('Authorization', coach.auth)
      .send({ specializations: ['strength'], experienceYears: 3 })
      .expect(200);
  });

  it('keeps the approval in the database consistent with the role', async () => {
    const prisma = app.get(PrismaService);
    const client = await signIn(app, 'client');
    const coach = await signIn(app, 'coach');

    await expect(prisma.user.update({ where: { id: client.id }, data: { coachApproval: 'approved' } })).rejects.toThrow();
    await expect(prisma.user.update({ where: { id: coach.id }, data: { coachApproval: null } })).rejects.toThrow();
  });
});
