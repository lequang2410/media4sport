import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

const assetPatchSchema = z.object({
  asset_ids: z.array(z.string().uuid()).min(1).max(200),
  action: z.enum(["hide", "unhide", "feature", "unfeature", "set_cover", "assign_album"]),
  album_id: z.string().uuid().nullable().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const eventId = eventRes.rows[0].id;

  const url = new URL(request.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(120, Math.max(12, Number.parseInt(url.searchParams.get("limit") || "48", 10) || 48));
  const offset = (page - 1) * limit;
  const hidden = url.searchParams.get("hidden") || "visible"; // visible | hidden | all
  const aiStatus = url.searchParams.get("ai_status") || "";
  const checkpoint = url.searchParams.get("checkpoint") || "";
  const albumId = url.searchParams.get("album_id") || "";

  const conditions: string[] = ["ma.event_id = $1"];
  const params: unknown[] = [eventId];

  if (hidden === "visible") conditions.push("ma.is_hidden = FALSE");
  else if (hidden === "hidden") conditions.push("ma.is_hidden = TRUE");

  if (aiStatus && ["pending", "queued", "processing", "done", "failed"].includes(aiStatus)) {
    params.push(aiStatus);
    conditions.push(`ma.ai_status = $${params.length}`);
  }
  if (checkpoint) {
    params.push(checkpoint);
    conditions.push(`ma.checkpoint = $${params.length}`);
  }
  if (albumId) {
    params.push(albumId);
    conditions.push(`ma.album_id = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [countRes, rowsRes] = await Promise.all([
    queryDb<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM media_assets ma ${whereClause}`,
      params
    ),
    queryDb(
      `SELECT ma.id, ma.album_id, ma.checkpoint, ma.original_filename, ma.r2_preview_key,
              ma.r2_thumb_key, ma.width, ma.height, ma.ai_status, ma.is_hidden,
              ma.is_featured, ma.ingest_source, ma.captured_at, ma.created_at
       FROM media_assets ma
       ${whereClause}
       ORDER BY ma.is_featured DESC, ma.captured_at DESC NULLS LAST, ma.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  const total = countRes.rows[0]?.total ?? 0;

  return NextResponse.json({
    assets: rowsRes.rows.map((a) => ({
      ...a,
      preview_url: a.r2_preview_key ? getPublicPreviewUrl(a.r2_preview_key) : null,
      thumb_url: a.r2_thumb_key
        ? getPublicPreviewUrl(a.r2_thumb_key)
        : a.r2_preview_key
          ? getPublicPreviewUrl(a.r2_preview_key)
          : null,
    })),
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    },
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
  const parsed = assetPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Yêu cầu thao tác ảnh không hợp lệ" }, { status: 400 });
  }

  const { asset_ids, action, album_id } = parsed.data;

  if (action === "hide" || action === "unhide") {
    await queryDb(
      `UPDATE media_assets SET is_hidden = $3, updated_at = NOW()
       WHERE event_id = $1 AND id = ANY($2::uuid[])`,
      [eventId, asset_ids, action === "hide"]
    );
  } else if (action === "feature" || action === "unfeature") {
    await queryDb(
      `UPDATE media_assets SET is_featured = $3, updated_at = NOW()
       WHERE event_id = $1 AND id = ANY($2::uuid[])`,
      [eventId, asset_ids, action === "feature"]
    );
  } else if (action === "assign_album") {
    await queryDb(
      `UPDATE media_assets SET album_id = $3, updated_at = NOW()
       WHERE event_id = $1 AND id = ANY($2::uuid[])`,
      [eventId, asset_ids, album_id ?? null]
    );
  } else if (action === "set_cover") {
    const assetRes = await queryDb(
      `SELECT r2_preview_key FROM media_assets WHERE event_id = $1 AND id = $2 LIMIT 1`,
      [eventId, asset_ids[0]]
    );
    const key = assetRes.rows[0]?.r2_preview_key;
    if (!key) {
      return NextResponse.json({ error: "Ảnh chưa có bản preview để đặt làm bìa" }, { status: 400 });
    }
    await queryDb(`UPDATE events SET cover_r2_key = $2, updated_at = NOW() WHERE id = $1`, [
      eventId,
      key,
    ]);
  }

  return NextResponse.json({ ok: true, action, count: asset_ids.length });
}
