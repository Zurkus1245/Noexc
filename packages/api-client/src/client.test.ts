import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoachProfile } from '@noexcuse/contracts';
import { ApiError, createApiClient, type FetchLike } from './index';
import { DEFAULT_REQUEST_TIMEOUT_MS } from './transport';

const BASE_URL = 'https://api.test';
const USER_ID = '123e4567-e89b-42d3-a456-426614174000';
const INVITE_ID = '223e4567-e89b-42d3-a456-426614174000';
const IDEMPOTENCY_KEY = '323e4567-e89b-42d3-a456-426614174000';
const INVITE_CODE = '7K2QM9XA';
const CREATED_AT = '2026-11-01T10:00:00.000Z';

const USER_PAYLOAD = {
  id: USER_ID,
  role: 'client',
  displayName: 'Ada',
  timezone: 'Europe/Berlin',
  createdAt: CREATED_AT,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const problem = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  json(status, { type: 'about:blank', title: 'Problem', status, code, detail: 'Problem detail', requestId: 'req-1', ...extra });

const setup = (...outcomes: (Response | Error)[]) => {
  const fetch = vi.fn<FetchLike>();
  for (const outcome of outcomes) {
    if (outcome instanceof Response) fetch.mockResolvedValueOnce(outcome);
    else fetch.mockRejectedValueOnce(outcome);
  }
  const onRefresh = vi.fn(async () => undefined);
  const getAccessToken = vi.fn(async () => 'token-1');
  const client = createApiClient({ baseUrl: BASE_URL, getAccessToken, onRefresh, fetch });
  return { client, fetch, onRefresh, getAccessToken };
};

const captureError = async (promise: Promise<unknown>): Promise<unknown> => promise.catch((error: unknown) => error);

describe('createApiClient', () => {
  it('parses success responses, strips unknown fields and maps unknown enum values', async () => {
    const { client, fetch } = setup(json(200, { ...USER_PAYLOAD, role: 'future-role', extra: true }));

    const user = await client.me.get();

    expect(user).toEqual({ ...USER_PAYLOAD, role: 'unknown' });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/me`);
    expect(init?.method).toBe('GET');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
  });

  it('maps problem+json responses to ApiError', async () => {
    const { client } = setup(
      problem(404, 'NOT_FOUND', { errors: [{ path: 'clientId', message: 'Not found' }] }),
    );

    const error = await captureError(client.me.get());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
      requestId: 'req-1',
      detail: 'Problem detail',
      errors: [{ path: 'clientId', message: 'Not found' }],
    });
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    const { client } = setup(new TypeError('connection reset'));

    const error = await captureError(client.me.get());

    expect(error).toMatchObject({ code: 'NETWORK_ERROR', status: null });
  });

  it('throws INVALID_RESPONSE for a non-JSON error body', async () => {
    const { client } = setup(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = await captureError(client.me.get());

    expect(error).toMatchObject({ code: 'INVALID_RESPONSE', status: 502 });
  });

  it('throws INVALID_RESPONSE when a success body violates the contract', async () => {
    const { client } = setup(json(200, { ...USER_PAYLOAD, timezone: 'Not/AZone' }));

    const error = await captureError(client.me.get());

    expect(error).toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('refreshes once and retries a 401 with the new token', async () => {
    const { client, fetch, onRefresh, getAccessToken } = setup(
      problem(401, 'UNAUTHENTICATED'),
      json(200, USER_PAYLOAD),
    );
    getAccessToken.mockResolvedValueOnce('token-1').mockResolvedValueOnce('token-2');

    const user = await client.me.get();

    expect(user.id).toBe(USER_ID);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    const retryHeaders = fetch.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(retryHeaders.Authorization).toBe('Bearer token-2');
  });

  it('throws UNAUTHENTICATED when the retry is also a 401', async () => {
    const { client, fetch, onRefresh } = setup(problem(401, 'UNAUTHENTICATED'), problem(401, 'UNAUTHENTICATED'));

    const error = await captureError(client.me.get());

    expect(error).toMatchObject({ code: 'UNAUTHENTICATED', status: 401, requestId: 'req-1' });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('sends the Idempotency-Key header on POST mutations', async () => {
    const { client, fetch } = setup(
      json(200, { id: INVITE_ID, code: INVITE_CODE, expiresAt: CREATED_AT }),
    );

    await client.invites.create({ idempotencyKey: IDEMPOTENCY_KEY });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/invites`);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });

  it('rejects a malformed idempotency key before fetch', async () => {
    const { client, fetch } = setup();

    const error = await captureError(client.invites.create({ idempotencyKey: 'not-a-uuid' }));

    expect(error).toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('throws INVALID_REQUEST for an invalid body before fetch', async () => {
    const { client, fetch } = setup();

    const error = await captureError(
      client.me.create({ role: 'coach', displayName: '', timezone: 'Europe/Berlin' }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'INVALID_REQUEST', status: null });
    expect((error as ApiError).errors).toEqual([expect.objectContaining({ path: 'displayName' })]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends cursor pagination parameters', async () => {
    const { client, fetch } = setup(json(200, { items: [], nextCursor: null }));

    const page = await client.coach.listClients({ limit: 5, cursor: 'abc' });

    expect(page).toEqual({ items: [], nextCursor: null });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/coach/clients?limit=5&cursor=abc`);
  });

  it('resolves 204 endpoints without parsing a body', async () => {
    const { client } = setup(new Response(null, { status: 204 }));

    await expect(client.me.delete()).resolves.toBeUndefined();
  });
});

describe('401 refresh', () => {
  const authOf = (init?: RequestInit) => (init?.headers as Record<string, string>).Authorization;

  // Accepts only the given token; any other bearer gets a 401, as the server does for a stale token.
  const acceptingOnly = (token: string) =>
    vi.fn<FetchLike>(async (_url, init) =>
      authOf(init) === `Bearer ${token}` ? json(200, USER_PAYLOAD) : problem(401, 'UNAUTHENTICATED'),
    );

  it('shares one refresh between parallel 401s and retries each request once', async () => {
    let current = 'token-1';
    let releaseRefresh = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    const onRefresh = vi.fn(async (rejectedToken: string | null) => {
      if (rejectedToken !== current) return;
      await gate;
      current = 'token-2';
    });
    const fetch = acceptingOnly('token-2');
    const client = createApiClient({ baseUrl: BASE_URL, getAccessToken: async () => current, onRefresh, fetch });

    const requests = Promise.all([client.me.get(), client.me.get()]);
    // Lets both 401s reach the refresh while it is still in flight.
    await new Promise((resolve) => setTimeout(resolve, 0));
    releaseRefresh();

    expect((await requests).map((user) => user.id)).toEqual([USER_ID, USER_ID]);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledWith('token-1');
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls.slice(2).map(([, init]) => authOf(init))).toEqual(['Bearer token-2', 'Bearer token-2']);
  });

  it('passes the rejected token so a 401 for an already-replaced token does not refresh again', async () => {
    let current = 'token-2';
    let refreshes = 0;
    const onRefresh = vi.fn(async (rejectedToken: string | null) => {
      if (rejectedToken !== current) return;
      refreshes += 1;
      current = 'token-3';
    });
    const getAccessToken = vi.fn<() => Promise<string | null>>().mockResolvedValueOnce('token-1').mockImplementation(async () => current);
    const fetch = acceptingOnly('token-2');
    const client = createApiClient({ baseUrl: BASE_URL, getAccessToken, onRefresh, fetch });

    expect(await client.me.get()).toMatchObject({ id: USER_ID });

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledWith('token-1');
    expect(refreshes).toBe(0);
    expect(authOf(fetch.mock.calls[1]?.[1])).toBe('Bearer token-2');
  });
});

describe('coach and client links', () => {
  const CLIENT_ID = '423e4567-e89b-42d3-a456-426614174000';
  const LINK = {
    id: INVITE_ID,
    coachId: USER_ID,
    clientId: CLIENT_ID,
    status: 'active',
    createdAt: CREATED_AT,
    endedAt: null,
    endedBy: null,
  };
  const DETAIL = { link: LINK, client: { id: CLIENT_ID, displayName: 'Ada', timezone: 'Europe/Berlin' }, flag: null };
  const LINK_SUMMARY = {
    id: INVITE_ID,
    coachId: USER_ID,
    coachDisplayName: 'Coach',
    coachSpecializations: ['strength'],
    status: 'paused',
    createdAt: CREATED_AT,
  };

  it('fetches a client detail for the coach and parses it', async () => {
    const { client, fetch } = setup(json(200, DETAIL));

    const detail = await client.coach.getClient(CLIENT_ID);

    expect(detail).toEqual(DETAIL);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/coach/clients/${CLIENT_ID}`);
    expect(init?.method).toBe('GET');
  });

  it('rejects a malformed client id before fetch', async () => {
    const { client, fetch } = setup();

    const error = await captureError(client.coach.getClient('not-a-uuid'));

    expect(error).toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('maps a foreign or hidden client to NOT_FOUND', async () => {
    const { client } = setup(problem(404, 'NOT_FOUND'));

    await expect(client.coach.getClient(CLIENT_ID)).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('lists a page of own client links with the coach display name', async () => {
    const { client, fetch } = setup(json(200, { items: [LINK_SUMMARY], nextCursor: 'next-1' }));

    expect(await client.links.listOwn({ limit: 5, cursor: 'cur-1' })).toEqual({
      items: [LINK_SUMMARY],
      nextCursor: 'next-1',
    });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/links?limit=5&cursor=cur-1`);
  });

  it('requests the default page size when no query is given', async () => {
    const { client, fetch } = setup(json(200, { items: [], nextCursor: null }));

    await client.links.listOwn();

    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/links?limit=20`);
  });

  it('rejects an invalid page query before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.links.listOwn({ limit: 101 })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects the bare array shape from the client links endpoint', async () => {
    const { client } = setup(json(200, [LINK_SUMMARY]));

    await expect(client.links.listOwn()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('sends the status and name search with the page of the coach client list', async () => {
    const { client, fetch } = setup(json(200, { items: [], nextCursor: null }));

    await client.coach.listClients({ status: 'paused', q: 'Анна', limit: 5 });

    const url = new URL(fetch.mock.calls[0]?.[0] as string);
    expect(url.pathname).toBe('/v1/coach/clients');
    expect(Object.fromEntries(url.searchParams)).toEqual({ limit: '5', status: 'paused', q: 'Анна' });
  });

  it('rejects an unknown status or an empty search before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.coach.listClients({ status: 'ended' as 'active' })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    await expect(client.coach.listClients({ q: '  ' })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('puts the client flag as a text or null and parses the answer', async () => {
    const { client, fetch } = setup(json(200, { flag: 'Колено' }));

    expect(await client.coach.setFlag(CLIENT_ID, 'Колено')).toEqual({ flag: 'Колено' });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/coach/clients/${CLIENT_ID}/flag`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual({ text: 'Колено' });
  });

  it('puts the coach profile and parses the saved profile', async () => {
    const profile: CoachProfile = { specializations: ['strength', 'nutrition'], experienceYears: 6 };
    const { client, fetch } = setup(json(200, profile));

    expect(await client.me.updateCoachProfile(profile)).toEqual(profile);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/me/coach-profile`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual(profile);
  });
});

describe('request timeout', () => {
  // A fake fetch that never answers, but rejects once its signal aborts, as the platform fetch does.
  const stalledFetch = vi.fn<FetchLike>(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }),
  );
  const clientWith = (requestTimeoutMs?: number) =>
    createApiClient({
      baseUrl: BASE_URL,
      getAccessToken: async () => 'token-1',
      onRefresh: async () => undefined,
      fetch: stalledFetch,
      requestTimeoutMs,
    });

  beforeEach(() => {
    stalledFetch.mockClear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fails a stalled request with NETWORK_ERROR after the default timeout', async () => {
    const outcome = captureError(clientWith().me.get());

    await vi.advanceTimersByTimeAsync(DEFAULT_REQUEST_TIMEOUT_MS);

    expect(await outcome).toMatchObject({ code: 'NETWORK_ERROR', status: null });
    expect(stalledFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it('uses the configured timeout and does not abort before it elapses', async () => {
    const outcome = captureError(clientWith(250).me.get());

    await vi.advanceTimersByTimeAsync(249);
    expect(stalledFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(await outcome).toMatchObject({ code: 'NETWORK_ERROR' });
  });
});

describe('plans and calendar', () => {
  const CLIENT_ID = '423e4567-e89b-42d3-a456-426614174000';
  const LINK_ID = '523e4567-e89b-42d3-a456-426614174000';
  const ENTRY_ID = '623e4567-e89b-42d3-a456-426614174000';
  const WORKOUT_KEY = '723e4567-e89b-42d3-a456-426614174000';
  const PLAN = {
    linkId: LINK_ID,
    clientId: CLIENT_ID,
    version: 2,
    content: { blocks: [] },
    updatedAt: CREATED_AT,
  };
  const ENTRY = {
    id: ENTRY_ID,
    linkId: LINK_ID,
    clientId: CLIENT_ID,
    coachId: USER_ID,
    date: '2026-11-23',
    workoutKey: WORKOUT_KEY,
    blockTitle: null,
    workout: null,
    dayStatus: 'not_marked',
    log: null,
  };
  const PLAN_PATH = `${BASE_URL}/v1/coach/clients/${CLIENT_ID}/plan`;
  const CALENDAR_PATH = `${BASE_URL}/v1/coach/clients/${CLIENT_ID}/calendar`;
  const headersOf = (init?: RequestInit) => init?.headers as Record<string, string>;

  it('gets the coach plan', async () => {
    const { client, fetch } = setup(json(200, PLAN));

    expect(await client.coach.getPlan(CLIENT_ID)).toEqual(PLAN);
    expect(fetch.mock.calls[0]?.[0]).toBe(PLAN_PATH);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('GET');
  });

  it('puts a plan with baseVersion, content and the Idempotency-Key header', async () => {
    const { client, fetch } = setup(json(200, PLAN));
    const body = { baseVersion: 1, content: { blocks: [] } };

    expect(await client.coach.putPlan(CLIENT_ID, body, { idempotencyKey: IDEMPOTENCY_KEY })).toEqual(PLAN);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(PLAN_PATH);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual(body);
    expect(headersOf(init)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });

  it('surfaces a stale baseVersion as VERSION_CONFLICT', async () => {
    const { client } = setup(problem(409, 'VERSION_CONFLICT'));

    await expect(
      client.coach.putPlan(CLIENT_ID, { baseVersion: 1, content: { blocks: [] } }, { idempotencyKey: IDEMPOTENCY_KEY }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT', status: 409 });
  });

  it('surfaces a removed scheduled workout as WORKOUT_SCHEDULED with the keys', async () => {
    const { client } = setup(
      problem(409, 'WORKOUT_SCHEDULED', { errors: [{ path: 'workoutKey', message: WORKOUT_KEY }] }),
    );

    const error = await captureError(client.coach.putPlan(CLIENT_ID, { baseVersion: 1, content: { blocks: [] } }));

    expect(error).toMatchObject({ code: 'WORKOUT_SCHEDULED', status: 409 });
    expect((error as ApiError).errors).toEqual([{ path: 'workoutKey', message: WORKOUT_KEY }]);
  });

  it('rejects a plan with duplicate keys before fetch', async () => {
    const { client, fetch } = setup();
    const block = { key: WORKOUT_KEY, title: 'Base', workouts: [] };

    const error = await captureError(
      client.coach.putPlan(CLIENT_ID, { baseVersion: 0, content: { blocks: [block, block] } }),
    );

    expect(error).toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lists plan versions with cursor pagination', async () => {
    const { client, fetch } = setup(json(200, { items: [{ version: 2, createdAt: CREATED_AT }], nextCursor: 'v1' }));

    expect(await client.coach.listPlanVersions(CLIENT_ID, { limit: 10, cursor: 'v3' })).toEqual({
      items: [{ version: 2, createdAt: CREATED_AT }],
      nextCursor: 'v1',
    });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${PLAN_PATH}/versions?limit=10&cursor=v3`);
  });

  it('gets one plan version by number', async () => {
    const { client, fetch } = setup(json(200, PLAN));

    expect(await client.coach.getPlanVersion(CLIENT_ID, 2)).toEqual(PLAN);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${PLAN_PATH}/versions/2`);
  });

  it('rejects version 0 before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.coach.getPlanVersion(CLIENT_ID, 0)).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('maps a missing plan version to NOT_FOUND', async () => {
    const { client } = setup(problem(404, 'NOT_FOUND'));

    await expect(client.coach.getPlanVersion(CLIENT_ID, 9)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('gets coach calendar entries for a date range', async () => {
    const { client, fetch } = setup(json(200, { items: [ENTRY], unscheduled: [] }));

    expect(await client.coach.getCalendar(CLIENT_ID, { from: '2026-11-21', to: '2026-11-27' })).toEqual({
      items: [ENTRY],
      unscheduled: [],
    });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${CALENDAR_PATH}?from=2026-11-21&to=2026-11-27`);
  });

  it('rejects a calendar range that ends before it starts before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.coach.getCalendar(CLIENT_ID, { from: '2026-11-27', to: '2026-11-21' })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('creates a calendar entry with the Idempotency-Key header', async () => {
    const { client, fetch } = setup(json(201, ENTRY));
    const body = { id: ENTRY_ID, date: '2026-11-23', workoutKey: WORKOUT_KEY };

    expect(await client.coach.createCalendarEntry(CLIENT_ID, body, { idempotencyKey: IDEMPOTENCY_KEY })).toEqual(ENTRY);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(CALENDAR_PATH);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(body);
    expect(headersOf(init)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });

  it('surfaces a workout missing from the plan as WORKOUT_NOT_IN_PLAN', async () => {
    const { client } = setup(problem(422, 'WORKOUT_NOT_IN_PLAN'));

    await expect(
      client.coach.createCalendarEntry(
        CLIENT_ID,
        { id: ENTRY_ID, date: '2026-11-23', workoutKey: WORKOUT_KEY },
        { idempotencyKey: IDEMPOTENCY_KEY },
      ),
    ).rejects.toMatchObject({ code: 'WORKOUT_NOT_IN_PLAN', status: 422 });
  });

  it('moves a calendar entry with PATCH and the new date', async () => {
    const { client, fetch } = setup(json(200, { ...ENTRY, date: '2026-11-24' }));

    const moved = await client.coach.moveCalendarEntry(CLIENT_ID, ENTRY_ID, { date: '2026-11-24' });

    expect(moved.date).toBe('2026-11-24');
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${CALENDAR_PATH}/${ENTRY_ID}`);
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(init?.body as string)).toEqual({ date: '2026-11-24' });
  });

  it('deletes a calendar entry', async () => {
    const { client, fetch } = setup(new Response(null, { status: 204 }));

    await expect(client.coach.deleteCalendarEntry(CLIENT_ID, ENTRY_ID)).resolves.toBeUndefined();

    expect(fetch.mock.calls[0]?.[0]).toBe(`${CALENDAR_PATH}/${ENTRY_ID}`);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('DELETE');
  });

  it('rejects a malformed entry id before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.coach.deleteCalendarEntry(CLIENT_ID, 'not-a-uuid')).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('gets the client calendar for a date range', async () => {
    const { client, fetch } = setup(json(200, { items: [ENTRY] }));

    expect(await client.client.getCalendar({ from: '2026-11-21', to: '2026-11-27' })).toEqual({ items: [ENTRY] });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/calendar?from=2026-11-21&to=2026-11-27`);
  });

  it('lists the client plans of open links', async () => {
    const { client, fetch } = setup(json(200, { items: [PLAN] }));

    expect(await client.client.listPlans()).toEqual({ items: [PLAN] });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/plans`);
  });

  it('rejects the bare array shape from the client plans endpoint', async () => {
    const { client } = setup(json(200, [PLAN]));

    await expect(client.client.listPlans()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('own plans, schedule and preferences', () => {
  const ENTRY_ID = '623e4567-e89b-42d3-a456-426614174001';
  const WORKOUT_KEY = '723e4567-e89b-42d3-a456-426614174001';
  const EXERCISE_KEY = '723e4567-e89b-42d3-a456-426614174002';
  const WORKOUT = {
    key: WORKOUT_KEY,
    title: 'Push',
    exercises: [{ key: EXERCISE_KEY, name: 'Bench press', sets: 3, repsMin: 8, repsMax: 8, weightKg: null, restSec: null, note: null }],
  };
  const OWN_ENTRY = {
    id: ENTRY_ID,
    linkId: null,
    clientId: USER_ID,
    coachId: null,
    date: '2026-11-23',
    workoutKey: WORKOUT_KEY,
    blockTitle: 'Week',
    workout: WORKOUT,
    dayStatus: 'not_marked',
    log: null,
  };
  const DAY = { entryId: ENTRY_ID, date: '2026-11-23', workoutKey: WORKOUT_KEY };
  const SCHEDULE_BODY = { blockTitle: 'Week', workouts: [WORKOUT], days: [DAY] };
  const ENTRY_PATH = `${BASE_URL}/v1/client/calendar/${ENTRY_ID}`;

  it('schedules workouts with the Idempotency-Key header and parses the new entries', async () => {
    const { client, fetch } = setup(json(201, { items: [OWN_ENTRY] }));

    expect(await client.client.scheduleWorkouts(SCHEDULE_BODY, { idempotencyKey: IDEMPOTENCY_KEY })).toEqual({
      items: [OWN_ENTRY],
    });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/client/calendar/schedule`);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(SCHEDULE_BODY);
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });

  it('rejects a day that uses a workout outside the request before fetch', async () => {
    const { client, fetch } = setup();

    const error = await captureError(
      client.client.scheduleWorkouts({ ...SCHEDULE_BODY, days: [{ ...DAY, workoutKey: EXERCISE_KEY }] }),
    );

    expect(error).toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('surfaces a logged day as ENTRY_LOGGED', async () => {
    const { client } = setup(problem(409, 'ENTRY_LOGGED'));

    await expect(client.client.scheduleWorkouts(SCHEDULE_BODY)).rejects.toMatchObject({ code: 'ENTRY_LOGGED', status: 409 });
  });

  it('moves an own entry with PATCH and the new date', async () => {
    const { client, fetch } = setup(json(200, { ...OWN_ENTRY, date: '2026-11-24' }));

    expect((await client.client.moveEntry(ENTRY_ID, { date: '2026-11-24' })).date).toBe('2026-11-24');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(ENTRY_PATH);
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(init?.body as string)).toEqual({ date: '2026-11-24' });
  });

  it('surfaces an occupied day as DAY_OCCUPIED', async () => {
    const { client } = setup(problem(409, 'DAY_OCCUPIED'));

    await expect(client.client.moveEntry(ENTRY_ID, { date: '2026-11-24' })).rejects.toMatchObject({
      code: 'DAY_OCCUPIED',
    });
  });

  it('deletes an own entry', async () => {
    const { client, fetch } = setup(new Response(null, { status: 204 }));

    await expect(client.client.deleteOwnEntry(ENTRY_ID)).resolves.toBeUndefined();

    expect(fetch.mock.calls[0]?.[0]).toBe(ENTRY_PATH);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('DELETE');
  });

  it('rejects a malformed own entry id before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.client.deleteOwnEntry('not-a-uuid')).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('gets the workout streak', async () => {
    const { client, fetch } = setup(json(200, { streak: 3 }));

    expect(await client.client.getStreak()).toEqual({ streak: 3 });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/progress/streak`);
  });

  it('rejects a negative streak as INVALID_RESPONSE', async () => {
    const { client } = setup(json(200, { streak: -1 }));

    await expect(client.client.getStreak()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('patches the streak preference and parses the client user', async () => {
    const { client, fetch } = setup(json(200, { ...USER_PAYLOAD, showStreak: false }));

    expect(await client.me.updatePreferences({ showStreak: false })).toEqual({ ...USER_PAYLOAD, showStreak: false });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/me/preferences`);
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(init?.body as string)).toEqual({ showStreak: false });
  });

  it('rejects a non-boolean streak preference before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.me.updatePreferences({ showStreak: 'yes' as unknown as boolean })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('workout logs', () => {
  const LOG_ID = '823e4567-e89b-42d3-a456-426614174000';
  const SET_ID = '923e4567-e89b-42d3-a456-426614174000';
  const ENTRY_ID = 'a23e4567-e89b-42d3-a456-426614174000';
  const EXERCISE_KEY = 'b23e4567-e89b-42d3-a456-426614174000';
  const CLIENT_ID = 'c23e4567-e89b-42d3-a456-426614174000';
  const LOG = {
    id: LOG_ID,
    linkId: INVITE_ID,
    clientId: CLIENT_ID,
    calendarEntryId: ENTRY_ID,
    date: '2026-11-30',
    workoutKey: USER_ID,
    planVersion: 1,
    blockTitle: 'Strength',
    workout: {
      key: USER_ID,
      title: 'Push',
      exercises: [{ key: EXERCISE_KEY, name: 'Squat', sets: 3, repsMin: 5, repsMax: 5, weightKg: 60, restSec: 90, note: null }],
    },
    status: 'in_progress',
    sets: [],
    report: null,
    summary: { totalSets: 0, plannedSets: 3, volumeKg: 0 },
    startedAt: CREATED_AT,
    completedAt: null,
    planChangedSince: false,
    records: [],
    previous: [],
  };
  const SET = { id: SET_ID, exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 62.5, loggedAt: CREATED_AT };
  const LOGS = `${BASE_URL}/v1/client/workout-logs`;

  it('starts a log with the Idempotency-Key header', async () => {
    const { client, fetch } = setup(json(201, LOG));

    expect(await client.client.startWorkoutLog({ id: LOG_ID, calendarEntryId: ENTRY_ID }, { idempotencyKey: IDEMPOTENCY_KEY })).toEqual(LOG);
    expect(fetch.mock.calls[0]?.[0]).toBe(LOGS);
    expect((fetch.mock.calls[0]?.[1]?.headers as Record<string, string>)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });

  it('puts a set by its id and parses the stored set', async () => {
    const { client, fetch } = setup(json(200, SET));

    expect(await client.client.putSet(LOG_ID, SET_ID, { exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 8, weightKg: 62.5 })).toEqual(SET);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${LOGS}/${LOG_ID}/sets/${SET_ID}`);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('PUT');
  });

  it('lists the completed history and the strength series by date range', async () => {
    const history = { items: [{ id: LOG_ID, date: '2026-11-18', title: 'Leg day', sets: 1, volumeKg: 500, rpe: 8, completedAt: CREATED_AT }] };
    const { client, fetch } = setup(json(200, history));

    expect(await client.client.listWorkoutHistory({ from: '2026-10-01', to: '2026-11-18' })).toEqual(history);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${LOGS}?from=2026-10-01&to=2026-11-18`);
  });

  it('reads the strength series by date range and refuses a range over a year before fetch', async () => {
    const series = { exercises: [] };
    const { client, fetch } = setup(json(200, series));

    expect(await client.client.getStrengthSeries({ from: '2026-01-01', to: '2026-11-18' })).toEqual(series);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/progress/strength?from=2026-01-01&to=2026-11-18`);
    await expect(client.client.getStrengthSeries({ from: '2025-01-01', to: '2026-11-18' })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects reps out of range before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.client.putSet(LOG_ID, SET_ID, { exerciseKey: EXERCISE_KEY, setIndex: 1, reps: 1000, weightKg: null })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('completes a log with the report', async () => {
    const report = { rpe: 8, wellbeing: 'good' as const, comment: null };
    const done = { ...LOG, status: 'completed', report, completedAt: CREATED_AT, sets: [SET] };
    const { client, fetch } = setup(json(200, done));

    expect(await client.client.completeWorkoutLog(LOG_ID, report)).toEqual(done);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${LOGS}/${LOG_ID}/complete`);
  });

  it('reads a log as the coach', async () => {
    const { client, fetch } = setup(json(200, LOG));

    expect(await client.coach.getWorkoutLog(CLIENT_ID, LOG_ID)).toEqual(LOG);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/coach/clients/${CLIENT_ID}/workout-logs/${LOG_ID}`);
  });
});

describe('nutrition and body', () => {
  const CLIENT_ID = 'c23e4567-e89b-42d3-a456-426614174000';
  const DAY = { kcal: 1800, proteinG: 120.5, fatG: 60, carbsG: 200 };
  const BODY = { weightKg: 78.4, waistCm: null, chestCm: null, hipsCm: null, bicepsCm: null };

  it('puts a nutrition day by date', async () => {
    const { client, fetch } = setup(json(200, { ...DAY, date: '2026-11-30', updatedAt: CREATED_AT }));

    expect(await client.client.putNutritionDay('2026-11-30', DAY)).toMatchObject(DAY);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/nutrition/days/2026-11-30`);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('PUT');
  });

  it('rejects an impossible date and kcal out of range before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.client.putNutritionDay('2026-02-30', DAY)).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    await expect(client.client.putNutritionDay('2026-11-30', { ...DAY, kcal: 10001 })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects a body entry without any measurement before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.client.putBodyEntry('2026-11-30', { ...BODY, weightKg: null })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('pages body entries with the cursor', async () => {
    const page = { items: [{ ...BODY, date: '2026-11-30', updatedAt: CREATED_AT }], nextCursor: null };
    const { client, fetch } = setup(json(200, page));

    expect(await client.client.listBodyEntries({ cursor: 'abc' })).toEqual(page);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/client/body?limit=20&cursor=abc`);
  });

  it('reads the coach Today queue', async () => {
    const queue = {
      items: [{ clientId: CLIENT_ID, displayName: 'Ada', clientStatus: 'missed', since: '2026-11-29', flag: null, missedEntryId: null, timezone: 'Europe/Berlin' }],
    };
    const { client, fetch } = setup(json(200, queue));

    expect(await client.coach.getToday()).toEqual(queue);
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/coach/today`);
  });
});

describe('foods', () => {
  const FOOD = { source: 'generic', id: USER_ID, name: 'Гречка', brand: null, values: { kcal: 343, proteinG: 13.3, fatG: 3.4, carbsG: 71.5 }, kcalMismatch: false };

  it('searches foods with the query and limit', async () => {
    const { client, fetch } = setup(json(200, { items: [FOOD] }));

    expect(await client.foods.search({ q: 'греч' })).toEqual({ items: [FOOD] });
    expect(fetch.mock.calls[0]?.[0]).toBe(`${BASE_URL}/v1/foods/search?q=%D0%B3%D1%80%D0%B5%D1%87&limit=20`);
  });

  it('rejects a one-letter query and an impossible own food before fetch', async () => {
    const { client, fetch } = setup();

    await expect(client.foods.search({ q: 'г' })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    await expect(
      client.foods.createOwn({ id: USER_ID, name: 'X', values: { kcal: 100, proteinG: 60, fatG: 30, carbsG: 20 } }),
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('logs a food entry with the Idempotency-Key header', async () => {
    const entry = {
      id: USER_ID, date: '2026-11-30', source: 'generic', foodId: USER_ID, name: 'Гречка', brand: null,
      per100: FOOD.values, grams: 150, totals: { kcal: 515, proteinG: 20, fatG: 5.1, carbsG: 107.3 }, meal: 'lunch', createdAt: CREATED_AT,
    };
    const { client, fetch } = setup(json(201, entry));

    const body = { id: USER_ID, date: '2026-11-30', source: 'generic' as const, foodId: USER_ID, grams: 150, meal: 'lunch' as const };
    expect(await client.foods.createEntry(body, { idempotencyKey: IDEMPOTENCY_KEY })).toEqual(entry);
    expect((fetch.mock.calls[0]?.[1]?.headers as Record<string, string>)['Idempotency-Key']).toBe(IDEMPOTENCY_KEY);
  });
});

describe('sign-in by email code', () => {
  const TOKENS = { accessToken: 'access', refreshToken: '123e4567-e89b-42d3-a456-000000000001.secret' };

  it('sends the code request without credentials and with the normalized address', async () => {
    const { client, fetch } = setup(new Response(null, { status: 204 }));
    await client.auth.sendEmailCode({ email: ' Anna@Example.RU' });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/v1/auth/email/code`);
    expect(new Headers(init?.headers).get('Authorization')).toBeNull();
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'anna@example.ru' });
  });

  it('opens a session and refreshes it', async () => {
    const { client } = setup(json(200, TOKENS), json(200, TOKENS));
    expect(await client.auth.openEmailSession({ email: 'anna@example.ru', code: '012345' })).toEqual(TOKENS);
    expect(await client.auth.refresh(TOKENS.refreshToken)).toEqual(TOKENS);
  });

  it('reports a refused refresh as UNAUTHENTICATED without trying to refresh again', async () => {
    const { client, onRefresh } = setup(problem(401, 'UNAUTHENTICATED'));
    await expect(client.auth.refresh(TOKENS.refreshToken)).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
