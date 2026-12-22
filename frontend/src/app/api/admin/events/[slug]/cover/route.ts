import crypto from "crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { queryDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { getPublicPreviewUrl, getR2Client } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const eventId = eventRes.rows[0].id;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu file ảnh bìa" }, { status: 400 });
  }
  if (file.size > 15 * 1024 * 1024) {
    return NextResponse.json({ error: "Ảnh bìa tối đa 15MB" }, { status: 400 });
  }

  const rawBuf = Buffer.from(await file.arrayBuffer());
  const webpBuf = await sharp(rawBuf)
    .rotate()
    .resize({ width: 1600, height: 900, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();

  const hash = crypto.createHash("sha256").update(webpBuf).digest("hex").slice(0, 10);
  const key = `events/${eventId}/branding/cover_${hash}.webp`;
  const env = getServerEnv();
  const r2 = getR2Client();

  await r2.send(
    new PutObjectCommand({
      Bucket: env.R2_PUBLIC_BUCKET,
      Key: key,
      Body: webpBuf,
      ContentType: "image/webp",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  await queryDb(`UPDATE events SET cover_r2_key = $2, updated_at = NOW() WHERE id = $1`, [
    eventId,
    key,
  ]);

  return NextResponse.json({
    ok: true,
    cover_r2_key: key,
    cover_preview_url: getPublicPreviewUrl(key),
  });
}
