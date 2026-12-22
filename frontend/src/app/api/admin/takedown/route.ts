import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbPool, queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

const resolveTakedownSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["in_review", "resolved", "rejected"]),
  hide_asset: z.boolean().default(true),
  resolution_notes: z.string().max(1000).optional(),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "";

  const params: unknown[] = [];
  const filter =
    status && ["pending", "in_review", "resolved", "rejected"].includes(status)
      ? `WHERE tr.status = $1`
      : "";
  if (filter) params.push(status);

  const { rows } = await queryDb(
    `SELECT tr.*, ma.r2_preview_key, ma.r2_thumb_key, ma.is_hidden,
            e.name AS event_name, e.slug AS event_slug
     FROM takedown_requests tr
     JOIN media_assets ma ON ma.id = tr.asset_id
     JOIN events e ON e.id = ma.event_id
     ${filter}
     ORDER BY
       CASE WHEN tr.status IN ('pending', 'in_review') THEN 0 ELSE 1 END,
       tr.created_at DESC
     LIMIT 100`,
    params
  );

  return NextResponse.json({
    requests: rows.map((r) => ({
      ...r,
      preview_url: r.r2_preview_key ? getPublicPreviewUrl(r.r2_preview_key) : null,
      thumb_url: r.r2_thumb_key
        ? getPublicPreviewUrl(r.r2_thumb_key)
        : r.r2_preview_key
          ? getPublicPreviewUrl(r.r2_preview_key)
          : null,
    })),
  });
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = resolveTakedownSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu xử lý gỡ ảnh không hợp lệ" }, { status: 400 });
  }

  const { id, status, hide_asset, resolution_notes } = parsed.data;
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const trRes = await client.query(
      `UPDATE takedown_requests
       SET status = $2,
           resolution_notes = $3,
           resolved_at = CASE WHEN $2 IN ('resolved', 'rejected') THEN NOW() ELSE resolved_at END
       WHERE id = $1
       RETURNING id, asset_id, status`,
      [id, status, resolution_notes?.trim() || null]
    );
    if (trRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Không tìm thấy yêu cầu gỡ ảnh" }, { status: 404 });
    }

    if (status === "resolved" && hide_asset) {
      await client.query(
        `UPDATE media_assets SET is_hidden = TRUE, updated_at = NOW() WHERE id = $1`,
        [trRes.rows[0].asset_id]
      );
    }

    await client.query("COMMIT");
    return NextResponse.json({ ok: true, request: trRes.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
