import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";
import { hashToken } from "@/lib/vietqr";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  const { orderCode } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Missing access token" }, { status: 401 });
  }

  const orderRes = await queryDb(
    `SELECT o.id, o.order_code, o.order_type, o.total_amount_vnd, o.status, o.paid_at, o.created_at,
            e.name AS event_name, e.slug AS event_slug
     FROM orders o
     JOIN events e ON e.id = o.event_id
     WHERE o.order_code = $1 AND o.access_token_hash = $2
     LIMIT 1`,
    [orderCode, hashToken(token)]
  );

  if (orderRes.rows.length === 0) {
    return NextResponse.json({ error: "Order not found or invalid token" }, { status: 404 });
  }

  const order = orderRes.rows[0];
  const itemsRes = await queryDb(
    `SELECT oi.asset_id, oi.item_type, oi.metadata,
            ma.r2_preview_key, ma.r2_thumb_key, ma.storage_tier,
            en.download_count, en.max_downloads, en.expires_at
     FROM order_items oi
     LEFT JOIN media_assets ma ON ma.id = oi.asset_id
     LEFT JOIN entitlements en ON en.order_id = oi.order_id AND en.asset_id = oi.asset_id
     WHERE oi.order_id = $1`,
    [order.id]
  );

  const items = itemsRes.rows.map((row) => ({
    asset_id: row.asset_id,
    item_type: row.item_type,
    metadata: row.metadata ?? {},
    preview_url: row.r2_preview_key ? getPublicPreviewUrl(row.r2_preview_key) : null,
    thumb_url: row.r2_thumb_key
      ? getPublicPreviewUrl(row.r2_thumb_key)
      : row.r2_preview_key
        ? getPublicPreviewUrl(row.r2_preview_key)
        : null,
    storage_tier: row.storage_tier ?? null,
    unlocked: row.asset_id ? Boolean(row.expires_at) : order.status === "paid" || order.status === "overpaid",
    download_count: row.download_count ?? 0,
    max_downloads: row.max_downloads ?? 10,
    expires_at: row.expires_at,
  }));

  return NextResponse.json({ order, items });
}
