import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const url = new URL(request.url);

  const rawPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const rawLimit = Number.parseInt(url.searchParams.get("limit") ?? "100", 10);

  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 20), 200) : 100;
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const eventRes = await queryDb(
    `SELECT id, slug, name, sport_type, event_date, location, province, organizer, categories,
            pricing_mode, single_photo_price_vnd, combo_all_price_vnd, status, visibility,
            enable_bib_search, enable_face_search, custom_domain, live_ingest_enabled, cover_r2_key
     FROM events WHERE slug = $1 AND status = 'published' LIMIT 1`,
    [slug]
  );

  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const event = eventRes.rows[0];
  const [albumsRes, countRes] = await Promise.all([
    queryDb(
      `SELECT id, name, location_tag, sort_order FROM albums WHERE event_id = $1 ORDER BY sort_order ASC`,
      [event.id]
    ),
    queryDb<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM media_assets
       WHERE event_id = $1 AND is_hidden = FALSE AND r2_preview_key IS NOT NULL`,
      [event.id]
    ),
  ]);

  const totalPhotos = countRes.rows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalPhotos / limit));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * limit;

  const assetsRes = await queryDb(
    `SELECT id, album_id, checkpoint, r2_preview_key, r2_thumb_key, width, height, captured_at
     FROM media_assets
     WHERE event_id = $1 AND is_hidden = FALSE AND r2_preview_key IS NOT NULL
     ORDER BY captured_at DESC NULLS LAST, created_at DESC, id DESC
     LIMIT $2 OFFSET $3`,
    [event.id, limit, offset]
  );

  const photos = assetsRes.rows.map((a) => {
    const previewUrl = getPublicPreviewUrl(a.r2_preview_key);
    return {
      id: a.id,
      album_id: a.album_id,
      checkpoint: a.checkpoint ?? null,
      preview_url: previewUrl,
      thumb_url: a.r2_thumb_key ? getPublicPreviewUrl(a.r2_thumb_key) : previewUrl,
      width: a.width,
      height: a.height,
      captured_at: a.captured_at,
    };
  });

  return NextResponse.json({
    event,
    albums: albumsRes.rows,
    photos,
    pagination: {
      page,
      limit,
      total_photos: totalPhotos,
      total_pages: totalPages,
    },
  });
}
