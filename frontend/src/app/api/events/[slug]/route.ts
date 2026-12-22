import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(
    `SELECT id, slug, name, sport_type, event_date, location, organizer, categories,
            pricing_mode, single_photo_price_vnd, combo_all_price_vnd, status
     FROM events WHERE slug = $1 LIMIT 1`,
    [slug]
  );

  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const event = eventRes.rows[0];
  const [albumsRes, assetsRes] = await Promise.all([
    queryDb(
      `SELECT id, name, location_tag, sort_order FROM albums WHERE event_id = $1 ORDER BY sort_order ASC`,
      [event.id]
    ),
    queryDb(
      `SELECT id, album_id, checkpoint, r2_preview_key, r2_thumb_key, width, height, captured_at
       FROM media_assets
       WHERE event_id = $1 AND is_hidden = FALSE AND r2_preview_key IS NOT NULL
       ORDER BY captured_at DESC NULLS LAST, created_at DESC
       LIMIT 60`,
      [event.id]
    ),
  ]);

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
  });
}
