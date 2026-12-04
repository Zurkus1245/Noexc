import { getRandomBytesAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { migrate, type OfflineDatabase } from './schema';

const DATABASE_NAME = 'offline.db';
const KEY_NAME = 'noexcuse.offlineKey';
const KEY_BYTES = 32;
// The key never leaves this device, so a backup of the file restored elsewhere stays unreadable.
const KEY_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
// SQLite's answer (SQLITE_NOTADB) to a file that the key does not open.
const WRONG_KEY_MESSAGE = /file is not a database/i;

let opened: SQLiteDatabase | null = null;

// One connection for the whole app: the key belongs to the connection, so withExclusiveTransactionAsync, which opens
// another one, cannot be used (ADR 0016). null: this build has no SQLCipher, and nothing is ever stored unencrypted.
export const openOfflineDatabase = async (): Promise<OfflineDatabase | null> => {
  const sqlite = await openDatabaseAsync(DATABASE_NAME);
  opened = sqlite;
  // Without SQLCipher `PRAGMA key` does nothing and reports no error; only this check tells.
  if ((await sqlite.getFirstAsync('PRAGMA cipher_version')) === null) {
    await deleteOfflineDatabase();
    return null;
  }
  try {
    await sqlite.execAsync(`PRAGMA key = "x'${await readOrCreateKey()}'"`);
    const database = toOfflineDatabase(sqlite);
    await migrate(database);
    return database;
  } catch (error) {
    if (!(error instanceof Error && WRONG_KEY_MESSAGE.test(error.message))) throw error;
    // The key is gone (restored backup, cleared keystore): the content is lost for good, so start with an empty file.
    await deleteOfflineDatabase();
    return openOfflineDatabase();
  }
};

// The key goes first: even if the file cannot be removed, nobody can read it any more.
export const deleteOfflineDatabase = async (): Promise<void> => {
  await SecureStore.deleteItemAsync(KEY_NAME);
  // Deleting needs a closed database and an existing file; opening creates a missing one.
  const sqlite = opened ?? (await openDatabaseAsync(DATABASE_NAME));
  opened = null;
  await sqlite.closeAsync();
  await deleteDatabaseAsync(DATABASE_NAME);
};

const readOrCreateKey = async (): Promise<string> => {
  const stored = await SecureStore.getItemAsync(KEY_NAME, KEY_OPTIONS);
  if (stored !== null) return stored;
  const bytes = await getRandomBytesAsync(KEY_BYTES);
  const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, KEY_OPTIONS);
  return key;
};

const toOfflineDatabase = (sqlite: SQLiteDatabase): OfflineDatabase => ({
  exec: (sql) => sqlite.execAsync(sql),
  run: async (sql, ...params) => {
    await sqlite.runAsync(sql, ...params);
  },
  all: (sql, ...params) => sqlite.getAllAsync(sql, ...params),
});
