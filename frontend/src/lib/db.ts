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

function normalizeConnectionString(connectionString: string, stripSslMode: boolean): string {
  if (!stripSslMode) return connectionString;
  try {
    const parsed = new URL(connectionString);
    // pg-connection-string sẽ ghi đè ssl.rejectUnauthorized=false nếu còn giữ ?sslmode=require
    parsed.searchParams.delete("sslmode");
    return parsed.toString();
  } catch {
    return connectionString.replace(/([?&])sslmode=[^&]*(&?)/gi, (_, p1, p2) =>
      p1 === "?" && p2 ? "?" : p2 ? p1 : ""
    );
  }
}

export function getDbPool(): Pool {
  if (!global.__media4sportPgPool) {
    const env = getServerEnv();
    const useSsl = shouldUseSsl(env.DATABASE_URL);
    global.__media4sportPgPool = new Pool({
      connectionString: normalizeConnectionString(env.DATABASE_URL, useSsl),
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
