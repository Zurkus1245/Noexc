import { hashKey, type Query, type QueryClient, type QueryKey } from '@tanstack/react-query';
import type { z } from 'zod';
import { isAccessRefused } from '../api/api-error';
import { deleteOfflineDatabase, openOfflineDatabase } from './database';
import type { OfflineDatabase } from './schema';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface CachedQuery {
  readonly data: string;
  readonly updatedAt: number;
}

// Copy of the stored rows: queries take their first data from it synchronously, when a screen first asks.
const rows = new Map<string, CachedQuery>();

// undefined: not opened yet; null: this build cannot store anything.
let database: OfflineDatabase | null | undefined;
// Every database step waits for the one before, so an erase always comes after the writes it has to erase.
let lastStep: Promise<unknown> = Promise.resolve();

const enqueue = (step: () => Promise<void>): Promise<void> => {
  const done = lastStep.then(step);
  lastStep = done.catch(() => undefined);
  return done;
};

const withDatabase = (work: (open: OfflineDatabase) => Promise<void>): Promise<void> =>
  enqueue(async () => {
    if (database === undefined) database = await openOfflineDatabase();
    if (database !== null) await work(database);
  });

// The cache only adds to what the app does online: when storing fails, the app works as if there were no cache.
const bestEffort = (done: Promise<void>): Promise<void> => done.catch(() => undefined);

// Reads the rows of the last session; called before any query exists.
export const restoreReadCache = (): Promise<void> =>
  bestEffort(
    withDatabase(async (open) => {
      await open.run('DELETE FROM cached_query WHERE updated_at < ?', Date.now() - MAX_AGE_MS);
      const stored = await open.all<{ hash: string; data: string; updated_at: number }>('SELECT hash, data, updated_at FROM cached_query');
      for (const { hash, data, updated_at } of stored) rows.set(hash, { data, updatedAt: updated_at });
    }),
  );

// Rejects when the data could not be removed: the caller has to tell the user.
export const eraseReadCache = (): Promise<void> => {
  rows.clear();
  return enqueue(async () => {
    database = undefined;
    await deleteOfflineDatabase();
  });
};

// Drops the stored copies of every query under this key.
export const forgetOfflineReads = (queryKey: QueryKey): void => {
  // A hash is the key as JSON, so a longer key starts with the shorter one without its closing bracket.
  const prefix = hashKey(queryKey).slice(0, -1);
  [...rows.keys()].filter((hash) => hash.startsWith(prefix)).forEach(deleteRow);
};

const deleteRow = (hash: string): void => {
  if (rows.delete(hash)) void bestEffort(withDatabase((open) => open.run('DELETE FROM cached_query WHERE hash = ?', hash)));
};

// Query options of a read that also opens without network (the allow-list of ADR 0016 is every use of this function).
// `keep` refuses data that must not be stored, or no longer.
export const offlineRead = <Data>(queryKey: QueryKey, schema: z.ZodType<Data>, keep: (data: Data) => boolean = () => true) => ({
  initialData: () => readRow(queryKey, schema),
  initialDataUpdatedAt: () => rows.get(hashKey(queryKey))?.updatedAt,
  meta: { keepOffline: (data: unknown) => keep(data as Data) },
});

const readRow = <Data>(queryKey: QueryKey, schema: z.ZodType<Data>): Data | undefined => {
  const row = rows.get(hashKey(queryKey));
  if (row === undefined || row.updatedAt < Date.now() - MAX_AGE_MS) return undefined;
  // Written by an older app version, perhaps: what no longer fits the contract is not shown.
  return schema.safeParse(JSON.parse(row.data)).data;
};

// Stores the offline reads of this client from now on; returns the stop.
export const keepOfflineReads = (queryClient: QueryClient): (() => void) => {
  const queries = queryClient.getQueryCache();
  queries.getAll().forEach(storeOutcome);
  return queries.subscribe((event) => {
    if (event.type !== 'updated' || (event.action.type !== 'success' && event.action.type !== 'error')) return;
    // An answer that arrives after sign-out belongs to a query that is no longer in the cache.
    if (queries.get(event.query.queryHash) === event.query) storeOutcome(event.query);
  });
};

const storeOutcome = ({ meta, queryHash, state }: Query): void => {
  const keep = meta?.keepOffline;
  if (typeof keep !== 'function') return;
  const loaded = state.status === 'success';
  // A refusal (404 after the link ended, for one) also ends the right to the stored copy.
  if (isAccessRefused(state.error) || (loaded && !keep(state.data))) {
    deleteRow(queryHash);
    return;
  }
  // No answer keeps the stored copy; an unchanged one needs no write.
  if (!loaded || rows.get(queryHash)?.updatedAt === state.dataUpdatedAt) return;
  const row = { data: JSON.stringify(state.data), updatedAt: state.dataUpdatedAt };
  rows.set(queryHash, row);
  void bestEffort(
    withDatabase((open) =>
      open.run('INSERT OR REPLACE INTO cached_query (hash, data, updated_at) VALUES (?, ?, ?)', queryHash, row.data, row.updatedAt),
    ),
  );
};
