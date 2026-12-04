import type { OfflineDatabase } from './schema';
import { migrate } from './schema';
import { createTestDatabase } from '../test/sqlite';

const DAY_MS = 24 * 60 * 60 * 1000;
const KEY = ['client', 'plans'];

let database: OfflineDatabase;

// One start of the app: its own module state over the same database file.
const launch = () => {
  jest.resetModules();
  const native = jest.requireMock<{ openOfflineDatabase: jest.Mock; deleteOfflineDatabase: jest.Mock }>('./database');
  native.openOfflineDatabase.mockImplementation(async () => database);
  native.deleteOfflineDatabase.mockImplementation(async () => {
    database = await createTestDatabase();
  });
  const cache = jest.requireActual<typeof import('./read-cache')>('./read-cache');
  const { QueryClient, QueryObserver } = jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query');
  const { ApiError } = jest.requireActual<typeof import('@noexcuse/api-client')>('@noexcuse/api-client');
  const { z } = jest.requireActual<typeof import('zod')>('zod');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const options = (queryFn: () => Promise<{ name: string }>, keep?: (data: { name: string }) => boolean) => ({
    queryKey: KEY,
    queryFn,
    ...cache.offlineRead(KEY, z.object({ name: z.string() }), keep),
  });
  return {
    ...cache,
    native,
    queryClient,
    options,
    load: (queryFn: () => Promise<{ name: string }>, keep?: (data: { name: string }) => boolean) =>
      queryClient.fetchQuery(options(queryFn, keep)),
    shown: () => new QueryObserver(queryClient, { ...options(async () => ({ name: 'server' })), enabled: false }).getCurrentResult().data,
    refusal: (status: number | null) =>
      new ApiError({ code: status === null ? 'NETWORK_ERROR' : 'NOT_FOUND', status, requestId: null, detail: '' }),
  };
};

const storedRows = () => database.all<{ hash: string; data: string }>('SELECT hash, data FROM cached_query');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('read cache', () => {
  beforeEach(async () => {
    database = await createTestDatabase();
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows after a restart what was loaded before', async () => {
    const first = launch();
    first.keepOfflineReads(first.queryClient);
    await first.load(async () => ({ name: 'Plan A' }));
    await settle();

    const second = launch();
    expect(second.shown()).toBeUndefined();
    await second.restoreReadCache();
    expect(second.shown()).toEqual({ name: 'Plan A' });
  });

  it('stores nothing until keeping starts, and nothing after it stops', async () => {
    const app = launch();
    await app.load(async () => ({ name: 'before' }));
    await settle();
    expect(await storedRows()).toEqual([]);

    const stop = app.keepOfflineReads(app.queryClient);
    await settle();
    expect(await storedRows()).toHaveLength(1);

    stop();
    await app.load(async () => ({ name: 'after' }));
    await settle();
    expect((await storedRows())[0]?.data).toContain('before');
  });

  it('never stores a query that is not an offline read', async () => {
    const app = launch();
    app.keepOfflineReads(app.queryClient);
    await app.queryClient.fetchQuery({ queryKey: ['client', 'body'], queryFn: async () => ({ weightKg: 80 }) });
    await settle();
    expect(await storedRows()).toEqual([]);
  });

  it('keeps the copy when the server is silent and drops it when access is refused', async () => {
    const app = launch();
    app.keepOfflineReads(app.queryClient);
    await app.load(async () => ({ name: 'Plan A' }));

    await expect(app.load(() => Promise.reject(app.refusal(null)))).rejects.toThrow();
    await settle();
    expect(await storedRows()).toHaveLength(1);

    await expect(app.load(() => Promise.reject(app.refusal(404)))).rejects.toThrow();
    await settle();
    expect(await storedRows()).toEqual([]);
  });

  it('drops a copy that may no longer be kept', async () => {
    const app = launch();
    app.keepOfflineReads(app.queryClient);
    const keep = (data: { name: string }) => data.name !== 'completed';
    await app.load(async () => ({ name: 'in progress' }), keep);
    await settle();
    expect(await storedRows()).toHaveLength(1);

    await app.load(async () => ({ name: 'completed' }), keep);
    await settle();
    expect(await storedRows()).toEqual([]);
  });

  it('deletes copies older than seven days and ignores one that no longer fits the contract', async () => {
    const insert = 'INSERT INTO cached_query (hash, data, updated_at) VALUES (?, ?, ?)';
    await database.run(insert, '["old"]', '{}', Date.now() - 8 * DAY_MS);
    await database.run(insert, JSON.stringify(KEY), '{"title":"another shape"}', Date.now());

    const app = launch();
    await app.restoreReadCache();
    expect((await storedRows()).map(({ hash }) => hash)).toEqual([JSON.stringify(KEY)]);
    expect(app.shown()).toBeUndefined();
  });

  it('erases after the writes already on their way', async () => {
    const app = launch();
    app.keepOfflineReads(app.queryClient)();
    const stop = app.keepOfflineReads(app.queryClient);
    await app.load(async () => ({ name: 'Plan A' }));
    stop();
    await app.eraseReadCache();
    await settle();
    expect(await storedRows()).toEqual([]);
  });

  it('works as without a cache when the build cannot encrypt, and asks for the database once', async () => {
    const app = launch();
    app.native.openOfflineDatabase.mockClear();
    app.native.openOfflineDatabase.mockImplementation(async () => null);
    await app.restoreReadCache();
    app.keepOfflineReads(app.queryClient);
    await expect(app.load(async () => ({ name: 'Plan A' }))).resolves.toEqual({ name: 'Plan A' });
    await settle();
    expect(app.native.openOfflineDatabase).toHaveBeenCalledTimes(1);
  });

  it('migrates a database only once', async () => {
    await expect(migrate(database)).resolves.toBeUndefined();
    expect(await database.all('PRAGMA user_version')).toEqual([expect.objectContaining({ user_version: 1 })]);
  });
});
