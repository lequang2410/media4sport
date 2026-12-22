import crypto from "crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { attachLogoPublicUrl, logoConfigSchema, normalizeLogoConfig } from "@/lib/logo-config";
import { getPublicPreviewUrl, getR2Client } from "@/lib/r2";

export const dynamic = "force-dynamic";

const patchLogoSchema = z.object({
  album_id: z.string().uuid().nullable().optional(),
  clear_override: z.boolean().optional(),
  logo_config: logoConfigSchema.optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id, logo_config FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const event = eventRes.rows[0];

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const albumId = (form?.get("album_id") as string | null) || null;

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu file logo" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "File logo tối đa 5MB" }, { status: 400 });
  }

  const rawBuf = Buffer.from(await file.arrayBuffer());
  // Chuẩn hóa logo về PNG trong suốt tối đa 1000px để đóng ổn định bằng sharp & Pillow
  const pngBuf = await sharp(rawBuf)
    .ensureAlpha()
    .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();

  const hash = crypto.createHash("sha256").update(pngBuf).digest("hex").slice(0, 12);
  const scopePrefix = albumId ? `album_${albumId.slice(0, 8)}` : "event";
  const key = `events/${event.id}/branding/logo_${scopePrefix}_${hash}.png`;

  const env = getServerEnv();
  const r2 = getR2Client();
  await r2.send(
    new PutObjectCommand({
      Bucket: env.R2_PUBLIC_BUCKET,
      Key: key,
      Body: pngBuf,
      ContentType: "image/png",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  if (albumId) {
    const albRes = await queryDb(
      `SELECT logo_config FROM albums WHERE id = $1 AND event_id = $2 LIMIT 1`,
      [albumId, event.id]
    );
    if (albRes.rows.length === 0) {
      return NextResponse.json({ error: "Album con không tồn tại" }, { status: 404 });
    }
    const nextCfg = {
      ...normalizeLogoConfig(albRes.rows[0].logo_config ?? event.logo_config),
      logo_r2_key: key,
    };
    await queryDb(`UPDATE albums SET logo_config = $2::jsonb WHERE id = $1`, [
      albumId,
      JSON.stringify(nextCfg),
    ]);
    return NextResponse.json({
      ok: true,
      logo_r2_key: key,
      logo_url: getPublicPreviewUrl(key),
      logo_config: attachLogoPublicUrl(nextCfg),
    });
  }

  const nextCfg = {
    ...normalizeLogoConfig(event.logo_config),
    logo_r2_key: key,
  };
  await queryDb(`UPDATE events SET logo_config = $2::jsonb, updated_at = NOW() WHERE id = $1`, [
    event.id,
    JSON.stringify(nextCfg),
  ]);

  return NextResponse.json({
    ok: true,
    logo_r2_key: key,
    logo_url: getPublicPreviewUrl(key),
    logo_config: attachLogoPublicUrl(nextCfg),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const eventId = eventRes.rows[0].id;

  const body = await request.json().catch(() => null);
  const parsed = patchLogoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Cấu hình logo không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { album_id, clear_override, logo_config } = parsed.data;

  if (album_id) {
    if (clear_override) {
      await queryDb(`UPDATE albums SET logo_config = NULL WHERE id = $1 AND event_id = $2`, [
        album_id,
        eventId,
      ]);
      return NextResponse.json({ ok: true, cleared: true });
    }
    const normalized = normalizeLogoConfig(logo_config);
    await queryDb(
      `UPDATE albums SET logo_config = $3::jsonb WHERE id = $1 AND event_id = $2`,
      [album_id, eventId, JSON.stringify(normalized)]
    );
    return NextResponse.json({ ok: true, logo_config: attachLogoPublicUrl(normalized) });
  }

  const normalized = normalizeLogoConfig(logo_config);
  await queryDb(`UPDATE events SET logo_config = $2::jsonb, updated_at = NOW() WHERE id = $1`, [
    eventId,
    JSON.stringify(normalized),
  ]);
  return NextResponse.json({ ok: true, logo_config: attachLogoPublicUrl(normalized) });
}
