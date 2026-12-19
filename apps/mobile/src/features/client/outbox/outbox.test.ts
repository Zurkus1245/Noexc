import type { ApiClient } from '@noexcuse/api-client';
import type { WorkoutLog } from '@noexcuse/contracts';
import { QueryClient } from '@tanstack/react-query';
import type { OfflineDatabase } from '../../../shared/offline/schema';
import { createTestDatabase } from '../../../shared/test/sqlite';
import type { Operation } from '../../../shared/offline/outbox-store';

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const LOG = '33333333-3333-4333-8333-333333333333';
const SERVER_LOG = '44444444-4444-4444-8444-444444444444';
const KEY = '55555555-5555-4555-8555-555555555555';
const EXERCISE = '66666666-6666-4666-8666-666666666666';
const ENTRY = '77777777-7777-4777-8777-777777777777';
const SET = (n: number) => `88888888-8888-4888-8888-${String(n).padStart(12, '0')}`;
const AT = '2026-11-18T11:00:00.000Z';

let database: OfflineDatabase;

const local: WorkoutLog = {
  id: LOG,
  linkId: null,
  clientId: USER,
  calendarEntryId: ENTRY,
  date: '2026-11-18',
  workoutKey: KEY,
  planVersion: 1,
  blockTitle: null,
  workout: {
    key: KEY,
    title: 'Leg day',
    exercises: [{ key: EXERCISE, name: 'Squat', sets: 2, repsMin: 5, repsMax: 8, weightKg: 100, restSec: null, note: null }],
  },
  status: 'in_progress',
  sets: [],
  report: null,
  summary: { totalSets: 0, plannedSets: 2, volumeKg: 0 },
  startedAt: AT,
  completedAt: null,
  planChangedSince: false,
  records: [],
  previous: [],
};

const start: Operation = {
  kind: 'start',
  logId: LOG,
  idempotencyKey: KEY,
  body: { id: LOG, calendarEntryId: ENTRY, recorded: { startedAt: AT, linkId: null, planVersion: 1, workoutKey: KEY } },
  local,
};
const set = (n: number): Operation => ({
  kind: 'set',
  logId: LOG,
  setId: SET(n),
  body: { exerciseKey: EXERCISE, setIndex: n, reps: 8, weightKg: 100, loggedAt: AT },
});
const complete: Operation = { kind: 'complete', logId: LOG, idempotencyKey: KEY, body: { rpe: 8, wellbeing: 'good', comment: null, completedAt: AT } };

// The ApiError class of the current launch: jest.resetModules gives each launch its own.
let ApiErrorClass: typeof import('@noexcuse/api-client').ApiError;
const refusal = (status: number | null, code: string, message?: string) =>
  new ApiErrorClass({
    code: code as never,
    status,
    requestId: null,
    detail: '',
    errors: message === undefined ? [] : [{ path: 'logId', message }],
  });

// One start of the app: its own module state over the same database file.
const launch = () => {
  jest.resetModules();
  const native = jest.requireMock<{ openOfflineDatabase: jest.Mock; deleteOfflineDatabase: jest.Mock }>('../../../shared/offline/database');
  native.openOfflineDatabase.mockImplementation(async () => database);
  native.deleteOfflineDatabase.mockImplementation(async () => {
    database = await createTestDatabase();
  });
  const store = jest.requireActual<typeof import('../../../shared/offline/outbox-store')>('../../../shared/offline/outbox-store');
  const sender = jest.requireActual<typeof import('./outbox-sender')>('./outbox-sender');
  const view = jest.requireActual<typeof import('./workout-view')>('./workout-view');
  ApiErrorClass = jest.requireActual<typeof import('@noexcuse/api-client')>('@noexcuse/api-client').ApiError;
  const operations = jest.requireActual<typeof import('./exercise-operations')>('./exercise-operations');
  return { ...store, ...sender, ...view, ...operations };
};

const fakeApi = (answer: (kind: string) => Promise<unknown>) => {
  const sent: string[] = [];
  const call = (kind: string) => {
    sent.push(kind);
    return answer(kind);
  };
  const api = {
    client: {
      startWorkoutLog: () => call('start'),
      putSet: (_log: string, setId: string) => call(`set:${setId}`),
      deleteSet: (_log: string, setId: string) => call(`delete:${setId}`),
      completeWorkoutLog: () => call('complete'),
    },
  } as unknown as ApiClient;
  return { api, sent };
};

const queryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

describe('workout outbox (ADR 0016 §3)', () => {
  beforeEach(async () => {
    database = await createTestDatabase();
  });

  it('keeps recorded facts across a restart, in their order', async () => {
    const first = launch();
    await first.loadOutbox();
    await first.addOperation(USER, start);
    await first.addOperation(USER, set(1));

    const second = launch();
    await second.loadOutbox();
    expect(second.useOutbox.getState().entries.map((entry) => entry.operation.kind)).toEqual(['start', 'set']);
  });

  it('sends one at a time in the recorded order and removes each after a 2xx', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    for (const operation of [start, set(1), set(2), complete]) await outbox.addOperation(USER, operation);
    const { api, sent } = fakeApi(async (kind) => (kind === 'complete' || kind === 'start' ? { ...local, id: LOG } : {}));

    await expect(outbox.flushOutbox(api, queryClient(), USER)).resolves.toBe(true);
    expect(sent).toEqual(['start', `set:${SET(1)}`, `set:${SET(2)}`, 'complete']);
    expect(outbox.useOutbox.getState().entries).toEqual([]);
    expect(await database.all('SELECT seq FROM outbox')).toEqual([]);
  });

  it('keeps everything after no answer or a server error, and stops for now', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, set(1));
    await outbox.addOperation(USER, set(2));

    for (const error of [new TypeError('Network request failed'), refusal(null, 'NETWORK_ERROR'), refusal(503, 'INTERNAL'), refusal(429, 'RATE_LIMITED')]) {
      const { api, sent } = fakeApi(() => Promise.reject(error));
      await expect(outbox.flushOutbox(api, queryClient(), USER)).resolves.toBe(false);
      expect(sent).toHaveLength(1);
    }
    expect(outbox.useOutbox.getState().entries.map((entry) => entry.failure)).toEqual([null, null]);
  });

  it('marks a refused set Not saved and goes on with the other facts of the log', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, set(1));
    await outbox.addOperation(USER, set(2));
    const { api, sent } = fakeApi((kind) => (kind === `set:${SET(1)}` ? Promise.reject(refusal(409, 'VERSION_CONFLICT')) : Promise.resolve({})));

    await outbox.flushOutbox(api, queryClient(), USER);
    expect(sent).toEqual([`set:${SET(1)}`, `set:${SET(2)}`]);
    const [left] = outbox.useOutbox.getState().entries;
    expect(left?.failure).toBe('VERSION_CONFLICT');

    const view = outbox.workoutView(local, outbox.useOutbox.getState().entries, LOG);
    expect(view?.setStatus.get(outbox.slotKey({ exerciseKey: EXERCISE, setIndex: 1 }))).toMatchObject({ state: 'unsent', failure: 'VERSION_CONFLICT' });
  });

  it('stops the rest of a log after NOT_FOUND, and keeps it until the client decides', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, set(1));
    await outbox.addOperation(USER, complete);
    const { api, sent } = fakeApi(() => Promise.reject(refusal(404, 'NOT_FOUND')));

    await outbox.flushOutbox(api, queryClient(), USER);
    expect(sent).toEqual([`set:${SET(1)}`]);
    expect(outbox.workoutView(local, outbox.useOutbox.getState().entries, LOG)?.failure).toBe('NOT_FOUND');
  });

  it('moves the facts into the log another device started for the same entry', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, start);
    await outbox.addOperation(USER, set(1));
    const { api, sent } = fakeApi((kind) =>
      kind === 'start' ? Promise.reject(refusal(409, 'WORKOUT_ALREADY_LOGGED', SERVER_LOG)) : Promise.resolve({}),
    );

    await outbox.flushOutbox(api, queryClient(), USER);
    expect(sent).toEqual(['start', `set:${SET(1)}`]);
    expect(outbox.useOutbox.getState().movedLogs).toEqual({ [LOG]: SERVER_LOG });
    expect(outbox.useOutbox.getState().entries).toEqual([]);
  });

  it('erases everything when the account is gone', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, set(1));
    const { api } = fakeApi(() => Promise.reject(refusal(403, 'PROFILE_REQUIRED')));

    await outbox.flushOutbox(api, queryClient(), USER);
    expect(outbox.useOutbox.getState().entries).toEqual([]);
    // The key and the file are deleted (here: a fresh empty database stands in for the new file).
    expect(await database.all('SELECT seq FROM outbox')).toEqual([]);
  });

  it('sends only the facts of the signed-in account and drops another account\'s', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(OTHER_USER, set(1));
    const { api, sent } = fakeApi(() => Promise.resolve({}));

    await outbox.flushOutbox(api, queryClient(), USER);
    expect(sent).toEqual([]);
    await outbox.dropForeignEntries(USER);
    expect(outbox.useOutbox.getState().entries).toEqual([]);
  });

  it('refuses a new fact when the outbox is full', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    for (let n = 1; n <= outbox.OUTBOX_MAX_OPERATIONS; n += 1) await outbox.addOperation(USER, set(1));
    await expect(outbox.addOperation(USER, set(2))).rejects.toBeInstanceOf(outbox.OutboxFullError);
  });

  describe('a correction of a recorded exercise (amendment 2026-12-19)', () => {
    const NEW_ID = SET(99);
    const stored = (n: number, reps = 8) => ({ id: SET(n), exerciseKey: EXERCISE, setIndex: n, reps, weightKg: 100, loggedAt: AT });
    const change = { logId: LOG, exerciseKey: EXERCISE, at: AT, newId: () => NEW_ID };
    const remove = (n: number): Operation => ({ kind: 'deleteSet', logId: LOG, setId: SET(n), deletedAt: AT });
    const kinds = (operations: readonly Operation[]) =>
      operations.map((operation) => ('setId' in operation ? `${operation.kind}:${operation.setId}` : operation.kind));

    it('records only what differs: the same id for a changed set, a new id for an added one, a deletion for one that is gone', () => {
      const { exerciseOperations } = launch();
      const same = { reps: 8, weightKg: 100 };
      const record = (logged: number[], values: { reps: number; weightKg: number }[]) =>
        kinds(exerciseOperations({ ...change, logged: logged.map((n) => stored(n)), values, entries: [] }).operations);

      expect(record([1, 2], [same, same])).toEqual([]);
      expect(record([1, 2], [same, { ...same, reps: 6 }])).toEqual([`set:${SET(2)}`]);
      expect(record([1], [same, same])).toEqual([`set:${NEW_ID}`]);
      expect(record([1, 2], [same])).toEqual([`deleteSet:${SET(2)}`]);
      expect(record([1, 2], [])).toEqual([`deleteSet:${SET(1)}`, `deleteSet:${SET(2)}`]);
    });

    it('takes the place of the waiting write of the same set, also after a restart', async () => {
      const first = launch();
      await first.loadOutbox();
      await first.addOperation(USER, set(1));
      await first.addOperation(USER, set(2));
      const { entries } = first.useOutbox.getState();
      const { operations, replaced } = first.exerciseOperations({ ...change, logged: [stored(1), stored(2)], values: [{ reps: 5, weightKg: 100 }], entries });
      await first.recordOperations(USER, operations, replaced);

      const second = launch();
      await second.loadOutbox();
      expect(kinds(second.useOutbox.getState().entries.map((entry) => entry.operation))).toEqual([`set:${SET(1)}`, `deleteSet:${SET(2)}`]);
      const view = second.workoutView({ ...local, sets: [stored(1), stored(2)] }, second.useOutbox.getState().entries, LOG);
      expect(view?.log.sets.map((item) => item.reps)).toEqual([5]);
      expect(view?.setStatus.get(second.slotKey({ exerciseKey: EXERCISE, setIndex: 1 }))).toMatchObject({ state: 'unsent' });
    });

    it('records all of a correction or none of it', async () => {
      const outbox = launch();
      await outbox.loadOutbox();
      await outbox.addOperation(USER, set(1));
      const [entry] = outbox.useOutbox.getState().entries;
      const run = database.run;
      let inserts = 0;
      database = {
        ...database,
        run: (sql, ...params) => (sql.startsWith('INSERT') && (inserts += 1) === 2 ? Promise.reject(new Error('disk full')) : run(sql, ...params)),
      };
      const failing = launch();
      await failing.loadOutbox();
      await expect(failing.recordOperations(USER, [set(1), remove(2)], [entry?.seq ?? 0])).rejects.toThrow('disk full');

      expect(kinds(failing.useOutbox.getState().entries.map((item) => item.operation))).toEqual([`set:${SET(1)}`]);
      expect(await database.all('SELECT seq FROM outbox')).toEqual([{ seq: entry?.seq }]);
    });

    it('counts a deletion as sent when the server does not have the set, and sends the rest', async () => {
      const outbox = launch();
      await outbox.loadOutbox();
      await outbox.recordOperations(USER, [remove(2), set(1)], []);
      const { api, sent } = fakeApi((kind) => (kind.startsWith('delete') ? Promise.reject(refusal(404, 'NOT_FOUND')) : Promise.resolve({})));

      await expect(outbox.flushOutbox(api, queryClient(), USER)).resolves.toBe(true);
      expect(sent).toEqual([`delete:${SET(2)}`, `set:${SET(1)}`]);
      expect(outbox.useOutbox.getState().entries).toEqual([]);
    });

    it('shows a refused deletion on the set that stays, and goes on with the log', async () => {
      const outbox = launch();
      await outbox.loadOutbox();
      await outbox.recordOperations(USER, [remove(2), set(1)], []);
      const { api, sent } = fakeApi((kind) => (kind.startsWith('delete') ? Promise.reject(refusal(422, 'FACT_TOO_LATE')) : Promise.resolve({})));

      await outbox.flushOutbox(api, queryClient(), USER);
      expect(sent).toHaveLength(2);
      const view = outbox.workoutView({ ...local, sets: [stored(1), stored(2)] }, outbox.useOutbox.getState().entries, LOG);
      expect(view?.log.sets).toHaveLength(2);
      expect(view?.setStatus.get(outbox.slotKey({ exerciseKey: EXERCISE, setIndex: 2 }))).toMatchObject({ failure: 'FACT_TOO_LATE' });
      expect(view?.failure).toBeNull();
    });
  });

  it('shows an unsent completion as finished on the phone, with the phone\'s own summary', async () => {
    const outbox = launch();
    await outbox.loadOutbox();
    await outbox.addOperation(USER, start);
    await outbox.addOperation(USER, set(1));
    await outbox.addOperation(USER, complete);

    const view = outbox.workoutView(undefined, outbox.useOutbox.getState().entries, LOG);
    expect(view).toMatchObject({ completionUnsent: true, unsentCount: 3, log: { status: 'completed', summary: { totalSets: 1, volumeKg: 800 } } });
  });
});
