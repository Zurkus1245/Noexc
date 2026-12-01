const DEFAULT_TEST_SCHEMA = 'test';
// The schema name ends up in the connection's search_path, so only plain identifiers are accepted.
const SCHEMA_NAME_PATTERN = /^[a-z_][a-z0-9_]*$/;

// Tests run in their own Postgres schema, never in the schema the developer's data lives in. API_TEST_SCHEMA lets
// parallel runs (several worktrees, CI shards) use separate schemas on one database.
export const TEST_DATABASE_SCHEMA = testSchema(process.env.API_TEST_SCHEMA);

function testSchema(value: string | undefined): string {
  if (value === undefined || value === '') return DEFAULT_TEST_SCHEMA;
  if (!SCHEMA_NAME_PATTERN.test(value)) throw new Error('API_TEST_SCHEMA must be a plain lowercase identifier');
  return value;
}

export function toTestDatabaseUrl(url: string | undefined): string {
  if (url === undefined) {
    throw new Error('DATABASE_URL is required to run the API tests');
  }
  const parsed = new URL(url);
  parsed.searchParams.set('schema', TEST_DATABASE_SCHEMA);
  return parsed.toString();
}
