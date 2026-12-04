// What the app needs from SQLite; the native database and the tests' one both provide it.
export interface OfflineDatabase {
  readonly exec: (sql: string) => Promise<void>;
  readonly run: (sql: string, ...params: readonly (string | number)[]) => Promise<void>;
  readonly all: <Row>(sql: string, ...params: readonly (string | number)[]) => Promise<Row[]>;
}

// Forward only: a released entry never changes, a new version is a new entry.
const MIGRATIONS = [`CREATE TABLE cached_query (hash TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL);`];

export const migrate = async (database: OfflineDatabase): Promise<void> => {
  const [row] = await database.all<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (const [index, sql] of MIGRATIONS.entries()) {
    if (index >= current) await database.exec(`BEGIN; ${sql} PRAGMA user_version = ${index + 1}; COMMIT;`);
  }
};
