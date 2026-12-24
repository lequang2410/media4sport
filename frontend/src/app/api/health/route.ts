import { NextResponse } from "next/server";
import { healthCheckDb } from "@/lib/db";
import { healthCheckR2 } from "@/lib/r2";
import { getQueueStats } from "@/lib/queue";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function checkSelfieService(): Promise<{ ok: boolean; latencyMs: number; url?: string }> {
  const raw = (process.env.SELFIE_SERVICE_URL || "").trim();
  if (!raw) return { ok: false, latencyMs: 0 };
  const healthUrl = raw.replace(/\/embed-selfie\/?$/, "") + "/health";
  const start = Date.now();
  try {
    const res = await fetch(healthUrl, { signal: AbortSignal.timeout(4000) });
    return { ok: res.ok, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const deep = url.searchParams.get("deep") === "1";

  const [db, r2] = await Promise.all([healthCheckDb(), healthCheckR2()]);
  const isHealthy = db.ok && Boolean(db.pgvectorVersion) && r2.ok;

  let extra: Record<string, unknown> = {};
  if (deep) {
    const [queue, selfie] = await Promise.all([getQueueStats(), checkSelfieService()]);
    extra = { queue, selfie_service: selfie };
  }

  if (!isHealthy) {
    logger.warn("Health check degraded", { db, r2 });
  }

  return NextResponse.json(
    {
      status: isHealthy ? "ok" : "degraded",
      service: "media4sport-web",
      timestamp: new Date().toISOString(),
      checks: {
        database: db,
        storage_r2: r2,
        ...extra,
      },
    },
    { status: isHealthy ? 200 : 503 }
  );
}
