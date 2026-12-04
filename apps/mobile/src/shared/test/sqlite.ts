import { DatabaseSync } from 'node:sqlite';
import { migrate, type OfflineDatabase } from '../offline/schema';

// Real SQLite in memory behind the app's interface. Encryption is native and is checked on a device, not here.
export const createTestDatabase = async () => {
  const sqlite = new DatabaseSync(':memory:');
  const database: OfflineDatabase = {
    exec: async (sql) => sqlite.exec(sql),
    run: async (sql, ...params) => {
      sqlite.prepare(sql).run(...params);
    },
    all: async <Row>(sql: string, ...params: readonly (string | number)[]) => sqlite.prepare(sql).all(...params) as Row[],
  };
  await migrate(database);
  return database;
};
