import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbPool, queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";
import { generateAccessToken } from "@/lib/vietqr";

export const dynamic = "force-dynamic";

const cskhActionSchema = z.object({
  action: z.enum(["mark_paid", "extend_entitlements", "refund", "regenerate_token"]),
  note: z.string().max(500).optional(),
  extra_days: z.number().int().min(1).max(365).optional(),
  extra_downloads: z.number().int().min(1).max(100).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  const { orderCode } = await context.params;
  const orderRes = await queryDb(
    `SELECT o.*, e.name AS event_name, e.slug AS event_slug, e.pricing_mode
     FROM orders o
     JOIN events e ON e.id = o.event_id
     WHERE o.order_code = $1
     LIMIT 1`,
    [orderCode]
  );

  if (orderRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
  }

  const order = orderRes.rows[0];
  const [itemsRes, webhooksRes] = await Promise.all([
    queryDb(
      `SELECT oi.id, oi.asset_id, oi.unit_price_vnd, oi.item_type, oi.metadata,
              ma.r2_preview_key, ma.r2_thumb_key, ma.original_filename, ma.storage_tier,
              en.download_count, en.max_downloads, en.expires_at
       FROM order_items oi
       LEFT JOIN media_assets ma ON ma.id = oi.asset_id
       LEFT JOIN entitlements en ON en.order_id = oi.order_id AND en.asset_id = oi.asset_id
       WHERE oi.order_id = $1`,
      [order.id]
    ),
    queryDb(
      `SELECT id, provider, idempotency_key, raw_payload, processed_at
       FROM payment_webhook_events
       WHERE order_id = $1
       ORDER BY processed_at DESC
       LIMIT 20`,
      [order.id]
    ),
  ]);

  const items = itemsRes.rows.map((r) => ({
    ...r,
    preview_url: r.r2_preview_key ? getPublicPreviewUrl(r.r2_preview_key) : null,
    thumb_url: r.r2_thumb_key
      ? getPublicPreviewUrl(r.r2_thumb_key)
      : r.r2_preview_key
        ? getPublicPreviewUrl(r.r2_preview_key)
        : null,
  }));

  return NextResponse.json({
    order: { ...order, access_token_hash: undefined },
    items,
    webhooks: webhooksRes.rows,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  const { orderCode } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = cskhActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Yêu cầu thao tác CSKH không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const orderRes = await client.query(
      `SELECT id, order_code, total_amount_vnd, status FROM orders WHERE order_code = $1 FOR UPDATE`,
      [orderCode]
    );
    if (orderRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }
    const order = orderRes.rows[0];
    const { action, note, extra_days, extra_downloads } = parsed.data;

    if (action === "mark_paid") {
      await client.query(
        `UPDATE orders
         SET status = 'paid',
             paid_amount_vnd = total_amount_vnd,
             payment_provider = 'manual',
             payment_reference = COALESCE(payment_reference, $2),
             paid_at = COALESCE(paid_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [order.id, note?.trim() || `MANUAL_${Date.now()}`]
      );

      await client.query(
        `INSERT INTO entitlements (order_id, asset_id)
         SELECT order_id, asset_id FROM order_items
         WHERE order_id = $1 AND asset_id IS NOT NULL
         ON CONFLICT (order_id, asset_id) DO NOTHING`,
        [order.id]
      );

      await client.query("COMMIT");
      return NextResponse.json({ ok: true, action, status: "paid" });
    }

    if (action === "extend_entitlements") {
      const days = extra_days ?? 30;
      const downloads = extra_downloads ?? 5;
      await client.query(
        `UPDATE entitlements
         SET expires_at = GREATEST(expires_at, NOW()) + ($2 || ' days')::interval,
             max_downloads = max_downloads + $3
         WHERE order_id = $1`,
        [order.id, String(days), downloads]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, action, extra_days: days, extra_downloads: downloads });
    }

    if (action === "refund") {
      await client.query(
        `UPDATE orders SET status = 'refunded', updated_at = NOW() WHERE id = $1`,
        [order.id]
      );
      await client.query(`UPDATE entitlements SET expires_at = NOW() WHERE order_id = $1`, [
        order.id,
      ]);
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, action, status: "refunded" });
    }

    // regenerate_token
    const { token, tokenHash } = generateAccessToken();
    await client.query(
      `UPDATE orders SET access_token_hash = $2, updated_at = NOW() WHERE id = $1`,
      [order.id, tokenHash]
    );
    await client.query("COMMIT");
    return NextResponse.json({
      ok: true,
      action,
      access_token: token,
      order_code: order.order_code,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
