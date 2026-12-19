import { deleteOfflineDatabase, openOfflineDatabase } from './database';
import type { OfflineDatabase } from './schema';

// The one connection of the read cache and the outbox (ADR 0016). undefined: not opened yet; null: this build cannot store.
let database: OfflineDatabase | null | undefined;
// Every database step waits for the one before, so an erase always comes after the writes it has to erase.
let lastStep: Promise<unknown> = Promise.resolve();
const eraseListeners = new Set<() => void>();

const enqueue = <Result>(step: () => Promise<Result>): Promise<Result> => {
  const done = lastStep.then(step);
  lastStep = done.catch(() => undefined);
  return done;
};

// Runs with the database; resolves to null when this build stores nothing.
export const withDatabase = <Result>(work: (open: OfflineDatabase) => Promise<Result>): Promise<Result | null> =>
  enqueue(async () => {
    if (database === undefined) database = await openOfflineDatabase();
    return database === null ? null : work(database);
  });

// Memory copies (the cache rows, the outbox) drop their content with the file.
export const onOfflineErase = (listener: () => void): (() => void) => {
  eraseListeners.add(listener);
  return () => eraseListeners.delete(listener);
};

// Deletes the key and the file. Rejects when the data could not be removed: the caller has to tell the user.
export const eraseOfflineData = (): Promise<void> => {
  eraseListeners.forEach((listener) => listener());
  return enqueue(async () => {
    database = undefined;
    await deleteOfflineDatabase();
  });
};
