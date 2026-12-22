import { Pool, type QueryResult, type QueryResultRow } from "pg";
import { getServerEnv } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __media4sportPgPool: Pool | undefined;
}

export function getDbPool(): Pool {
  if (!global.__media4sportPgPool) {
    const env = getServerEnv();
    global.__media4sportPgPool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return global.__media4sportPgPool;
}

export async function queryDb<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = getDbPool();
  return pool.query<T>(sql, params);
}

export async function healthCheckDb(): Promise<{
  ok: boolean;
  latencyMs: number;
  pgvectorVersion: string | null;
  error?: string;
}> {
  const start = Date.now();
  try {
    const res = await queryDb<{ extversion: string }>(
      "SELECT extversion FROM pg_extension WHERE extname = 'vector' LIMIT 1"
    );
    return {
      ok: true,
      latencyMs: Date.now() - start,
      pgvectorVersion: res.rows[0]?.extversion ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      pgvectorVersion: null,
      error: err instanceof Error ? err.message : "Unknown database error",
    };
  }
}
