import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

const reviewActionSchema = z.object({
  detection_id: z.string().uuid(),
  action: z.enum(["confirm_bib", "skip_no_bib", "hide_asset"]),
  bib_number: z.string().max(32).optional(),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const eventId = url.searchParams.get("event_id");

  const params: unknown[] = [];
  const eventFilter = eventId ? "AND bd.event_id = $1" : "";
  if (eventId) params.push(eventId);

  const { rows } = await queryDb(
    `SELECT bd.id AS detection_id, bd.asset_id, bd.event_id, bd.bib_number,
            bd.bbox, bd.confidence, ma.r2_preview_key
     FROM bib_detections bd
     JOIN media_assets ma ON ma.id = bd.asset_id
     WHERE bd.needs_review = TRUE
       AND bd.is_verified = FALSE
       AND ma.is_hidden = FALSE
       ${eventFilter}
     ORDER BY bd.confidence ASC
     LIMIT 50`,
    params
  );

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      preview_url: r.r2_preview_key ? getPublicPreviewUrl(r.r2_preview_key) : null,
    })),
  });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const parsed = reviewActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review action" }, { status: 400 });
  }

  const { detection_id, action, bib_number } = parsed.data;

  if (action === "confirm_bib") {
    const cleanBib = (bib_number ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!cleanBib) {
      return NextResponse.json({ error: "bib_number required" }, { status: 400 });
    }
    await queryDb(
      `UPDATE bib_detections
       SET bib_number = $1, needs_review = FALSE, is_verified = TRUE, verified_at = NOW()
       WHERE id = $2`,
      [cleanBib, detection_id]
    );
  } else if (action === "skip_no_bib") {
    await queryDb(`DELETE FROM bib_detections WHERE id = $1`, [detection_id]);
  } else if (action === "hide_asset") {
    await queryDb(
      `UPDATE media_assets SET is_hidden = TRUE, updated_at = NOW()
       WHERE id = (SELECT asset_id FROM bib_detections WHERE id = $1)`,
      [detection_id]
    );
  }

  return NextResponse.json({ ok: true, detection_id, action });
}
