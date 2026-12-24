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

  // Hỗ trợ giải đấu có Bib kèm tiền tố chữ cái (VD: VM HPH A83836, B83920, D81192):
  // - Nhập phần số >= 3 ký tự (83836) -> khớp cả "83836" lẫn "A83836", "D83836"
  // - Nhập chữ + số >= 3 chữ số (A83836) -> khớp chính xác "A83836" và fallback "83836" nếu OCR bị khuất chữ cái đầu
  const isDigits3Plus = /^\d{3,}$/.test(rawBib);
  const alphaPrefixMatch = rawBib.match(/^[A-Z]{1,2}(\d{3,})$/);

  let whereBibSql = "bd.bib_number = $2";
  const params: unknown[] = [eventId, rawBib];

  if (isDigits3Plus) {
    whereBibSql = "(bd.bib_number = $2 OR bd.bib_number ~ $3)";
    params.push(`^[A-Z]{1,2}${rawBib}$`);
  } else if (alphaPrefixMatch) {
    whereBibSql = "(bd.bib_number = $2 OR bd.bib_number = $3)";
    params.push(alphaPrefixMatch[1]);
  }

  const { rows } = await queryDb(
    `SELECT * FROM (
       SELECT DISTINCT ON (ma.id)
              ma.id AS asset_id, ma.r2_preview_key, ma.r2_thumb_key, ma.width, ma.height, ma.captured_at,
              bd.bib_number, bd.confidence, bd.needs_review,
              CASE WHEN bd.bib_number = $2 THEN 0 ELSE 1 END AS match_rank
       FROM bib_detections bd
       JOIN media_assets ma ON ma.id = bd.asset_id
       WHERE bd.event_id = $1
         AND ${whereBibSql}
         AND ma.is_hidden = FALSE
         AND ma.r2_preview_key IS NOT NULL
       ORDER BY ma.id, match_rank ASC, bd.confidence DESC
     ) sub
     ORDER BY sub.match_rank ASC, sub.confidence DESC
     LIMIT 150`,
    params
  );

  return NextResponse.json({
    query: { event_id: eventId, bib: rawBib },
    latency_ms: Date.now() - start,
    count: rows.length,
    photos: rows.map((r) => {
      const previewUrl = getPublicPreviewUrl(r.r2_preview_key);
      return {
        asset_id: r.asset_id,
        preview_url: previewUrl,
        thumb_url: r.r2_thumb_key ? getPublicPreviewUrl(r.r2_thumb_key) : previewUrl,
        width: r.width,
        height: r.height,
        captured_at: r.captured_at,
        bib_number: r.bib_number,
        confidence: r.confidence,
        needs_review: r.needs_review,
      };
    }),
  });
}
