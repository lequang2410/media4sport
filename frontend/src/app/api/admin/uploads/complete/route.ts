import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { getPublicPreviewUrl, getR2Client } from "@/lib/r2";
import { generateThumbnailWebP, generateWatermarkedWebP } from "@/lib/watermark";
import { enqueueAiJob } from "@/lib/queue";

const completeSchema = z.object({
  asset_id: z.string().uuid(),
  generate_preview_inline: z.boolean().default(true),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { rows } = await queryDb(
    `SELECT ma.id, ma.event_id, ma.r2_original_key, e.sport_type
     FROM media_assets ma
     JOIN events e ON e.id = ma.event_id
     WHERE ma.id = $1 LIMIT 1`,
    [parsed.data.asset_id]
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  const asset = rows[0];
  let previewKey: string | null = null;
  let thumbKey: string | null = null;

  if (parsed.data.generate_preview_inline) {
    const env = getServerEnv();
    const r2 = getR2Client();
    const origObj = await r2.send(
      new GetObjectCommand({ Bucket: env.R2_PRIVATE_BUCKET, Key: asset.r2_original_key })
    );
    const bytes = await origObj.Body?.transformToByteArray();
    if (!bytes) {
      return NextResponse.json({ error: "Original object missing in Private Bucket" }, { status: 400 });
    }

    const origBuffer = Buffer.from(bytes);
    const [{ buffer, width, height }, thumbBuffer] = await Promise.all([
      generateWatermarkedWebP(origBuffer),
      generateThumbnailWebP(origBuffer),
    ]);
    previewKey = `events/${asset.event_id}/previews/${asset.id}.webp`;
    thumbKey = `events/${asset.event_id}/thumbs/${asset.id}.webp`;

    await Promise.all([
      r2.send(
        new PutObjectCommand({
          Bucket: env.R2_PUBLIC_BUCKET,
          Key: previewKey,
          Body: buffer,
          ContentType: "image/webp",
          CacheControl: "public, max-age=31536000, immutable",
        })
      ),
      r2.send(
        new PutObjectCommand({
          Bucket: env.R2_PUBLIC_BUCKET,
          Key: thumbKey,
          Body: thumbBuffer,
          ContentType: "image/webp",
          CacheControl: "public, max-age=31536000, immutable",
        })
      ),
    ]);

    await queryDb(
      `UPDATE media_assets SET r2_preview_key = $1, r2_thumb_key = $2, width = $3, height = $4, ai_status = 'queued', updated_at = NOW() WHERE id = $5`,
      [previewKey, thumbKey, width, height, asset.id]
    );
  } else {
    await queryDb(`UPDATE media_assets SET ai_status = 'queued', updated_at = NOW() WHERE id = $1`, [asset.id]);
  }

  // Đẩy job xử lý AI (Bib OCR + Face Embedding) vào Redis Queue cho Hybrid Worker
  // Tự động bỏ qua Bib OCR cho môn không đeo số Bib (Pickleball) để tăng tốc & chống đọc nhầm số sân
  await enqueueAiJob({
    job_type: "process_photo",
    asset_id: asset.id,
    event_id: asset.event_id,
    r2_original_key: asset.r2_original_key,
    skip_bib_ocr: asset.sport_type === "pickleball",
  });

  return NextResponse.json({
    ok: true,
    asset_id: asset.id,
    preview_url: previewKey ? getPublicPreviewUrl(previewKey) : null,
    thumb_url: thumbKey ? getPublicPreviewUrl(thumbKey) : null,
    ai_status: "queued",
  });
}
