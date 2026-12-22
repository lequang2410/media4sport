import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const eventId = url.searchParams.get("event_id");
  const rawBib = (url.searchParams.get("bib") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (!eventId || !rawBib) {
    return NextResponse.json({ error: "event_id and bib are required" }, { status: 400 });
  }

  const start = Date.now();
  const { rows } = await queryDb(
    `SELECT DISTINCT ON (ma.id)
            ma.id AS asset_id, ma.r2_preview_key, ma.width, ma.height, ma.captured_at,
            bd.bib_number, bd.confidence, bd.needs_review
     FROM bib_detections bd
     JOIN media_assets ma ON ma.id = bd.asset_id
     WHERE bd.event_id = $1
       AND bd.bib_number = $2
       AND ma.is_hidden = FALSE
       AND ma.r2_preview_key IS NOT NULL
     ORDER BY ma.id, bd.confidence DESC
     LIMIT 150`,
    [eventId, rawBib]
  );

  return NextResponse.json({
    query: { event_id: eventId, bib: rawBib },
    latency_ms: Date.now() - start,
    count: rows.length,
    photos: rows.map((r) => ({
      asset_id: r.asset_id,
      preview_url: getPublicPreviewUrl(r.r2_preview_key),
      width: r.width,
      height: r.height,
      captured_at: r.captured_at,
      bib_number: r.bib_number,
      confidence: r.confidence,
      needs_review: r.needs_review,
    })),
  });
}
