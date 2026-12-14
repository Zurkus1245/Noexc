import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  AdminCaseSchema,
  AdminCasesResponseSchema,
  AdminCoachesResponseSchema,
  AdminMetricsSchema,
  AdminOperatorsResponseSchema,
  AdminSessionsResponseSchema,
  BackupCodesResponseSchema,
  OperatorResetResponseSchema,
  AdminUserDetailSchema,
  AdminUsersPageSchema,
  SessionTokensSchema,
  UserSchema,
} from '@noexcuse/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/prisma/prisma.service';
import type { MailMessage } from '../src/modules/auth/email/mail-provider';
import { seal } from '../src/modules/admin/secret-box';
import { newTotpSecret, stepAt, totpCode } from '../src/modules/admin/totp';
import { signIn } from './coaching-helpers';
import { createTestApp, resetDatabase } from './support';

const ADMIN_EMAIL = 'boss@example.ru';
const TOTP_KEY = randomBytes(32);
const ADMIN_ENV = { ADMIN_TOTP_KEY: TOTP_KEY.toString('base64') };

// What `pnpm admins add` writes: an operator behind the subject of an email address.
async function addOperator(app: INestApplication, email = ADMIN_EMAIL): Promise<Buffer> {
  const prisma = app.get(PrismaService);
  const secret = newTotpSecret();
  const { subject } = await prisma.emailIdentity.create({
    data: { email, subject: `operator-${email}` },
  });
  await prisma.operator.create({ data: { subject, totpSecret: seal(TOTP_KEY, secret) } });
  return secret;
}

// The secret as an operator types it into an authenticator app.
function fromBase32(text: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...text].map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? []);
}

const codeAt = (secret: Buffer, offsetSteps = 0): string => totpCode(secret, stepAt(new Date()) + offsetSteps);

describe('admin app (ADR 0020), development sign-in', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp({ env: ADMIN_ENV });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const localSignIn = (totp: string, email = ADMIN_EMAIL) => api().post('/v1/admin/session/local').send({ email, totp });
  const adminAuth = async (secret: Buffer, offsetSteps = 0) =>
    `Bearer ${(await localSignIn(codeAt(secret, offsetSteps)).expect(200)).body.accessToken as string}`;

  it('answers 404 to no token, an app user and an unknown route alike', async () => {
    const client = await signIn(app, 'client');
    await api().get('/v1/admin/metrics').expect(404);
    await api().get('/v1/admin/metrics').set('Authorization', 'Bearer not-a-token').expect(404);
    await api().get('/v1/admin/metrics').set('Authorization', client.auth).expect(404);
    await api().get('/v1/admin/does-not-exist').set('Authorization', client.auth).expect(404);
  });

  it('refuses a wrong code, an unknown address and a code used twice with the same answer', async () => {
    const secret = await addOperator(app);
    const code = codeAt(secret);
    for (const response of [await localSignIn('000000'), await localSignIn(code, 'other@example.ru')]) {
      expect(response.status).toBe(422);
      expect(response.body.code).toBe('SIGN_IN_CODE_INVALID');
    }
    await localSignIn(code).expect(200);
    await localSignIn(code).expect(422);
  });

  it('closes access once the operator is removed', async () => {
    const secret = await addOperator(app);
    const auth = await adminAuth(secret);
    await api().get('/v1/admin/me').set('Authorization', auth).expect(200, { email: ADMIN_EMAIL });

    await app.get(PrismaService).operator.deleteMany();
    await api().get('/v1/admin/me').set('Authorization', auth).expect(404);
  });

  it('decides a pending coach application once, and records it', async () => {
    const secret = await addOperator(app);
    const auth = await adminAuth(secret);
    const coach = await signIn(app, 'coach', 'Coach', { approved: false });

    const pending = AdminCoachesResponseSchema.parse((await api().get('/v1/admin/coaches').set('Authorization', auth).expect(200)).body);
    expect(pending.items.map((item) => item.id)).toEqual([coach.id]);

    const decide = () => api().post(`/v1/admin/coaches/${coach.id}/decision`).set('Authorization', auth).send({ decision: 'approved' });
    await decide().expect(204);
    await decide().expect(404);

    const me = UserSchema.parse((await api().get('/v1/me').set('Authorization', coach.auth).expect(200)).body);
    expect(me.coachApproval).toBe('approved');
    const actions = await app.get(PrismaService).adminAuditEntry.findMany({ orderBy: { at: 'asc' } });
    expect(actions.map((entry) => [entry.action, entry.targetId])).toEqual([
      ['sign_in', null],
      ['coach_approved', coach.id],
    ]);
  });

  it('lists users page by page without health data, and counts them', async () => {
    const secret = await addOperator(app);
    const auth = await adminAuth(secret);
    await signIn(app, 'client', 'Анна');
    await signIn(app, 'client', 'Борис');
    await signIn(app, 'coach', 'Вера');

    const first = AdminUsersPageSchema.parse((await api().get('/v1/admin/users?limit=2').set('Authorization', auth).expect(200)).body);
    const second = AdminUsersPageSchema.parse(
      (await api().get(`/v1/admin/users?limit=2&cursor=${first.nextCursor}`).set('Authorization', auth).expect(200)).body,
    );
    expect([...first.items, ...second.items].map((user) => user.displayName).sort()).toEqual(['Анна', 'Борис', 'Вера']);
    expect(second.nextCursor).toBeNull();
    expect(Object.keys(first.items[0] ?? {}).sort()).toEqual(
      ['blockedAt', 'consents', 'coachApproval', 'createdAt', 'displayName', 'email', 'id', 'role'].sort(),
    );

    const found = AdminUsersPageSchema.parse((await api().get('/v1/admin/users?query=бор').set('Authorization', auth).expect(200)).body);
    expect(found.items.map((user) => user.displayName)).toEqual(['Борис']);

    const metrics = AdminMetricsSchema.parse((await api().get('/v1/admin/metrics').set('Authorization', auth).expect(200)).body);
    expect(metrics.users).toEqual({ coaches: 1, clients: 2, pendingCoaches: 0 });
    expect(metrics.signUps.last7Days).toBe(3);
  });

  it('blocks an account everywhere but export and deletion, and shows it on the card', async () => {
    const secret = await addOperator(app);
    const auth = await adminAuth(secret);
    const client = await signIn(app, 'client', 'Анна');
    const block = (reason: string) => api().post(`/v1/admin/users/${client.id}/block`).set('Authorization', auth).send({ reason });

    await block('').expect(400);
    await block('Спам в приглашениях').expect(204);
    const refused = await api().get('/v1/me').set('Authorization', client.auth).expect(403);
    expect(refused.body.code).toBe('ACCOUNT_BLOCKED');
    await api().get('/v1/me/export').set('Authorization', client.auth).expect(200);

    const card = AdminUserDetailSchema.parse((await api().get(`/v1/admin/users/${client.id}`).set('Authorization', auth).expect(200)).body);
    expect(card).toMatchObject({
      displayName: 'Анна',
      blockReason: 'Спам в приглашениях',
      activeLinks: 0,
      completedWorkouts30Days: 0,
    });
    expect(card.adminActions.map((entry) => [entry.action, entry.operatorEmail])).toEqual([
      ['user_viewed', ADMIN_EMAIL],
      ['user_blocked', ADMIN_EMAIL],
    ]);

    await api().post(`/v1/admin/users/${client.id}/unblock`).set('Authorization', auth).expect(204);
    await api().get('/v1/me').set('Authorization', client.auth).expect(200);
    await api().get(`/v1/admin/users/${crypto.randomUUID()}`).set('Authorization', auth).expect(404);
  });

  it('hides beta metrics over fewer than five people', async () => {
    const auth = await adminAuth(await addOperator(app));
    await signIn(app, 'client');
    const metrics = AdminMetricsSchema.parse((await api().get('/v1/admin/metrics').set('Authorization', auth).expect(200)).body);
    expect(metrics.beta).toEqual({
      weeklyActiveClients: 0,
      medianHoursToFirstWorkout: null,
      week1Retention: null,
      activeCoachShare: null,
      medianActiveClientsPerCoach: null,
    });
  });

  it('keeps a register of cases with deadlines, and counts the late ones (ADR 0022)', async () => {
    const auth = await adminAuth(await addOperator(app));
    const client = await signIn(app, 'client', 'Анна');
    const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
    const create = (body: object) => api().post('/v1/admin/cases').set('Authorization', auth).send(body);

    await create({ kind: 'subject_request', title: 'Без типа', openedAt: hoursAgo(1) }).expect(400);
    await create({
      kind: 'complaint',
      title: 'Чужой',
      userId: crypto.randomUUID(),
      openedAt: hoursAgo(1),
    }).expect(422);

    const request = AdminCaseSchema.parse(
      (
        await create({
          kind: 'subject_request',
          requestType: 'delete',
          title: 'Удалить данные',
          userId: client.id,
          openedAt: hoursAgo(24 * 31),
        }).expect(201)
      ).body,
    );
    expect(request.user).toEqual({ id: client.id, displayName: 'Анна' });
    expect(new Date(request.dueAt ?? '').getTime() - new Date(request.openedAt).getTime()).toBe(30 * 24 * 3_600_000);

    const incident = AdminCaseSchema.parse((await create({ kind: 'incident', title: 'Утечка логов', openedAt: hoursAgo(30) }).expect(201)).body);
    await create({
      kind: 'complaint',
      title: 'Грубит',
      userId: client.id,
      openedAt: hoursAgo(2),
    }).expect(201);

    const before = AdminMetricsSchema.parse((await api().get('/v1/admin/metrics').set('Authorization', auth).expect(200)).body);
    expect(before.cases).toEqual({
      open: { subject_request: 1, incident: 1, complaint: 1 },
      overdue: 2,
    });

    const patch = (id: string, body: object) => api().patch(`/v1/admin/cases/${id}`).set('Authorization', auth).send(body);
    await patch(request.id, { firstNoticeSent: true }).expect(422);
    const noticed = AdminCaseSchema.parse((await patch(incident.id, { firstNoticeSent: true }).expect(200)).body);
    expect(noticed.firstNoticeAt).not.toBeNull();
    const closed = AdminCaseSchema.parse((await patch(request.id, { status: 'closed', note: 'Удалено' }).expect(200)).body);
    expect(closed).toMatchObject({ status: 'closed', note: 'Удалено' });
    expect(closed.closedAt).not.toBeNull();

    const open = AdminCasesResponseSchema.parse(
      (await api().get('/v1/admin/cases?kind=subject_request').set('Authorization', auth).expect(200)).body,
    );
    expect(open.items).toEqual([]);
    const after = AdminMetricsSchema.parse((await api().get('/v1/admin/metrics').set('Authorization', auth).expect(200)).body);
    expect(after.cases.overdue).toBe(0);
    await api().get('/v1/admin/cases?kind=complaint').expect(404);
  });

  it('signs in once with each backup code, and lets another operator reset a lost authenticator (ADR 0023)', async () => {
    const mine = await addOperator(app);
    const theirs = await addOperator(app, 'second@example.ru');
    const auth = await adminAuth(mine);

    const { backupCodes } = BackupCodesResponseSchema.parse(
      (await api().post('/v1/admin/me/backup-codes').set('Authorization', auth).expect(200)).body,
    );
    expect(backupCodes).toHaveLength(10);
    const backupSignIn = (backupCode: string) => api().post('/v1/admin/session/local').send({ email: ADMIN_EMAIL, backupCode });
    await backupSignIn(backupCodes[0]?.toUpperCase() ?? '').expect(200);
    await backupSignIn(backupCodes[0] ?? '').expect(422);
    await api().post('/v1/admin/session/local').send({ email: ADMIN_EMAIL, totp: codeAt(mine, 1), backupCode: backupCodes[1] }).expect(400);

    const operators = AdminOperatorsResponseSchema.parse((await api().get('/v1/admin/operators').set('Authorization', auth).expect(200)).body);
    const me = operators.items.find((item) => item.isMe);
    const other = operators.items.find((item) => !item.isMe);
    expect(me).toMatchObject({ email: ADMIN_EMAIL, backupCodesLeft: 9 });
    expect(other).toMatchObject({ email: 'second@example.ru', backupCodesLeft: 0 });

    await api().post(`/v1/admin/operators/${me?.id ?? ''}/reset`).set('Authorization', auth).expect(404);
    const reset = OperatorResetResponseSchema.parse(
      (await api().post(`/v1/admin/operators/${other?.id ?? ''}/reset`).set('Authorization', auth).expect(200)).body,
    );
    expect(reset.backupCodes).toHaveLength(10);
    await localSignIn(codeAt(theirs), 'second@example.ru').expect(422);
    await localSignIn(codeAt(fromBase32(reset.secret)), 'second@example.ru').expect(200);
  });

  it('never accepts an app token as an admin token', async () => {
    await addOperator(app);
    const subject = (await app.get(PrismaService).emailIdentity.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } })).subject;
    const plain = (await api().post('/v1/auth/local/token').send({ subject }).expect(201)).body.accessToken as string;
    await api().get('/v1/admin/me').set('Authorization', `Bearer ${plain}`).expect(404);
  });
});

describe('admin app (ADR 0020), email sign-in', () => {
  let app: INestApplication;
  const sent: MailMessage[] = [];

  beforeAll(async () => {
    app = await createTestApp({
      env: {
        ...ADMIN_ENV,
        AUTH_MODE: 'email',
        AUTH_SIGNING_KEY_PEM: process.env.LOCAL_AUTH_PRIVATE_KEY_PEM,
        AUTH_CODE_SECRET: 'test-code-secret-of-at-least-32-characters',
        SMTP_URL: 'smtp://localhost:2525',
        MAIL_FROM: 'no-reply@example.ru',
      },
      mail: { send: async (message) => void sent.push(message) },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    sent.length = 0;
    await resetDatabase(app);
  });

  const api = () => request(app.getHttpServer());
  const emailCode = async (email = ADMIN_EMAIL): Promise<string> => {
    await api().post('/v1/auth/email/code').send({ email }).expect(204);
    return /(\d{6})/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';
  };
  const open = (code: string, totp: string, email = ADMIN_EMAIL) => api().post('/v1/admin/session').send({ email, code, totp });

  it('needs both codes, and its session refreshes as an admin session', async () => {
    const secret = await addOperator(app);
    await open(await emailCode(), '000000').expect(422);

    const tokens = SessionTokensSchema.parse((await open(await emailCode(), codeAt(secret)).expect(200)).body);
    await api().get('/v1/admin/me').set('Authorization', `Bearer ${tokens.accessToken}`).expect(200);

    const refreshed = SessionTokensSchema.parse(
      (await api().post('/v1/auth/session/refresh').send({ refreshToken: tokens.refreshToken }).expect(200)).body,
    );
    await api().get('/v1/admin/me').set('Authorization', `Bearer ${refreshed.accessToken}`).expect(200);
  });

  it('lists the operator\'s admin sessions and ends one (ADR 0023)', async () => {
    const secret = await addOperator(app);
    const first = SessionTokensSchema.parse((await open(await emailCode(), codeAt(secret)).expect(200)).body);
    const second = SessionTokensSchema.parse((await open(await emailCode(), codeAt(secret, 1)).expect(200)).body);
    const auth = `Bearer ${second.accessToken}`;
    const { items } = AdminSessionsResponseSchema.parse((await api().get('/v1/admin/me/sessions').set('Authorization', auth).expect(200)).body);
    expect(items).toHaveLength(2);
    expect(sent.some((mail) => mail.subject.includes('Вход в панель'))).toBe(true);

    for (const item of items) await api().delete(`/v1/admin/me/sessions/${item.id}`).set('Authorization', auth).expect(204);
    await api().post('/v1/auth/session/refresh').send({ refreshToken: first.refreshToken }).expect(401);
    await api().delete(`/v1/admin/me/sessions/${items[0]?.id ?? ''}`).set('Authorization', auth).expect(404);
  });

  it('gives an app sign-in of the same address no admin access', async () => {
    await addOperator(app);
    const body = (
      await api()
        .post('/v1/auth/email/session')
        .send({ email: ADMIN_EMAIL, code: await emailCode() })
        .expect(200)
    ).body;
    await api()
      .get('/v1/admin/me')
      .set('Authorization', `Bearer ${SessionTokensSchema.parse(body).accessToken}`)
      .expect(404);
  });

  it('refuses a non-operator with the answer of a wrong code', async () => {
    const response = await open(await emailCode('someone@example.ru'), '123456', 'someone@example.ru').expect(422);
    expect(response.body.code).toBe('SIGN_IN_CODE_INVALID');
  });
});
