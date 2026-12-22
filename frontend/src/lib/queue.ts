import Redis from "ioredis";
import { logger } from "./logger";

export const AI_QUEUE_KEY = "m4s:queue:ai_jobs";
export const AI_DLQ_KEY = "m4s:queue:ai_dlq";
export const INGEST_QUEUE_KEY = "m4s:queue:ingest_jobs";
export const WORKER_HEARTBEAT_PREFIX = "m4s:worker:hb:";

declare global {
  // eslint-disable-next-line no-var
  var __media4sportRedis: Redis | undefined;
}

export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!global.__media4sportRedis) {
    global.__media4sportRedis = new Redis(url, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });
  }
  return global.__media4sportRedis;
}

export interface AiJobPayload {
  job_type: "process_photo";
  asset_id: string;
  event_id: string;
  r2_original_key: string;
  skip_bib_ocr?: boolean;
  attempt?: number;
  enqueued_at?: string;
}

export async function enqueueAiJob(job: AiJobPayload): Promise<boolean> {
  const redis = getRedis();
  if (!redis) {
    logger.warn("REDIS_URL not configured; skipping enqueueAiJob", { asset_id: job.asset_id });
    return false;
  }
  const payload = JSON.stringify({
    ...job,
    attempt: job.attempt ?? 1,
    enqueued_at: new Date().toISOString(),
  });
  await redis.lpush(AI_QUEUE_KEY, payload);
  return true;
}

export interface IngestJobPayload {
  job_id: string;
  event_id: string;
  album_id?: string | null;
  source_type: "gdrive" | "sftp";
  folder_id?: string;
  live_sync?: boolean;
  enqueued_at?: string;
}

export async function enqueueIngestJob(job: IngestJobPayload): Promise<boolean> {
  const redis = getRedis();
  if (!redis) {
    logger.warn("REDIS_URL not configured; skipping enqueueIngestJob", { job_id: job.job_id });
    return false;
  }
  const payload = JSON.stringify({
    ...job,
    enqueued_at: new Date().toISOString(),
  });
  await redis.lpush(INGEST_QUEUE_KEY, payload);
  return true;
}

export async function getQueueStats(): Promise<{
  pending: number;
  dlq: number;
  activeWorkers: number;
}> {
  const redis = getRedis();
  if (!redis) return { pending: 0, dlq: 0, activeWorkers: 0 };

  const [pending, dlq, workerKeys] = await Promise.all([
    redis.llen(AI_QUEUE_KEY),
    redis.llen(AI_DLQ_KEY),
    redis.keys(`${WORKER_HEARTBEAT_PREFIX}*`),
  ]);

  return { pending, dlq, activeWorkers: workerKeys.length };
}

/**
 * Sliding/fixed window Rate Limiter trên Redis (bắt buộc cho endpoint tìm Selfie - Nghị định 13).
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  const redis = getRedis();
  if (!redis) {
    return { allowed: true, remaining: params.limit };
  }
  const fullKey = `m4s:rl:${params.key}`;
  const current = await redis.incr(fullKey);
  if (current === 1) {
    await redis.expire(fullKey, params.windowSeconds);
  }
  return {
    allowed: current <= params.limit,
    remaining: Math.max(0, params.limit - current),
  };
}
