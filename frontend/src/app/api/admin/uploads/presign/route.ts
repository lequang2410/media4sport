import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { createPresignedUploadUrl } from "@/lib/r2";

const presignSchema = z.object({
  event_id: z.string().uuid(),
  album_id: z.string().uuid().optional().nullable(),
  photographer_id: z.string().uuid().optional().nullable(),
  checkpoint: z.string().max(100).optional().nullable(),
  original_filename: z.string().max(255).optional().nullable(),
  ingest_source: z.enum(["web", "gdrive", "sftp", "cli"]).default("web"),
  ingest_job_id: z.string().uuid().optional().nullable(),
  sha256_hash: z.string().min(32).max(128),
  content_type: z.enum(["image/jpeg", "image/png", "image/webp"]).default("image/jpeg"),
  file_size_bytes: z.number().int().positive(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  captured_at: z.string().datetime({ offset: true }).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = presignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;

  // 1. Kiểm tra trùng lặp bằng SHA-256 trong cùng giải đấu (Dedup)
  const existing = await queryDb(
    `SELECT id, r2_original_key, ai_status FROM media_assets WHERE event_id = $1 AND sha256_hash = $2 LIMIT 1`,
    [d.event_id, d.sha256_hash]
  );

  if (existing.rows.length > 0) {
    if (d.ingest_job_id) {
      await queryDb(
        `UPDATE ingest_jobs SET duplicate_files = duplicate_files + 1, updated_at = NOW() WHERE id = $1`,
        [d.ingest_job_id]
      ).catch(() => {});
    }
    return NextResponse.json({
      duplicate: true,
      asset_id: existing.rows[0].id,
      ai_status: existing.rows[0].ai_status,
    });
  }

  // 2. Tạo bản ghi media_assets & cấp Presigned PUT URL lên Private Bucket
  const assetId = crypto.randomUUID();
  const ext = d.content_type === "image/png" ? "png" : d.content_type === "image/webp" ? "webp" : "jpg";
  const r2OriginalKey = `events/${d.event_id}/originals/${assetId}.${ext}`;

  await queryDb(
    `INSERT INTO media_assets (
       id, event_id, album_id, photographer_id, checkpoint, original_filename, ingest_source,
       sha256_hash, r2_original_key, file_size_bytes, width, height, captured_at, ai_status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending')`,
    [
      assetId,
      d.event_id,
      d.album_id ?? null,
      d.photographer_id ?? null,
      d.checkpoint?.trim() || null,
      d.original_filename?.trim() || null,
      d.ingest_source,
      d.sha256_hash,
      r2OriginalKey,
      d.file_size_bytes,
      d.width ?? null,
      d.height ?? null,
      d.captured_at ?? null,
    ]
  );

  const uploadUrl = await createPresignedUploadUrl({
    key: r2OriginalKey,
    contentType: d.content_type,
    expiresInSeconds: 600,
  });

  return NextResponse.json({
    duplicate: false,
    asset_id: assetId,
    r2_original_key: r2OriginalKey,
    upload_url: uploadUrl,
    expires_in_seconds: 600,
  });
}
