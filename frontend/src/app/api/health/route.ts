import { NextResponse } from "next/server";
import { healthCheckDb } from "@/lib/db";
import { healthCheckR2 } from "@/lib/r2";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const [db, r2] = await Promise.all([healthCheckDb(), healthCheckR2()]);
  const isHealthy = db.ok && Boolean(db.pgvectorVersion) && r2.ok;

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
      },
    },
    { status: isHealthy ? 200 : 503 }
  );
}
