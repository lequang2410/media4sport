import { Pool, type QueryResult, type QueryResultRow } from "pg";
import { getServerEnv } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __media4sportPgPool: Pool | undefined;
}

function shouldUseSsl(connectionString: string): boolean {
  const lower = connectionString.toLowerCase();
  if (lower.includes("sslmode=disable")) return false;
  if (lower.includes("sslmode=require") || lower.includes("supabase.co") || lower.includes("supabase.com")) {
    return true;
  }
  const isLocal =
    lower.includes("@localhost") ||
    lower.includes("@127.0.0.1") ||
    lower.includes("@postgres:");
  return !isLocal;
}

export function getDbPool(): Pool {
  if (!global.__media4sportPgPool) {
    const env = getServerEnv();
    const useSsl = shouldUseSsl(env.DATABASE_URL);
    global.__media4sportPgPool = new Pool({
      connectionString: env.DATABASE_URL,
      // Serverless (Vercel Hobby) dùng pool nhỏ để tránh cạn kết nối Supabase Free Tier
      max: process.env.VERCEL ? 5 : 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 8_000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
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
