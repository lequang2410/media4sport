import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbPool } from "@/lib/db";
import {
  buildVietQrCheckoutInfo,
  generateAccessToken,
  generateOrderCode,
} from "@/lib/vietqr";

const createOrderSchema = z.object({
  event_id: z.string().uuid(),
  order_type: z.enum(["single_pack", "combo_all", "free_gift"]).default("single_pack"),
  asset_ids: z.array(z.string().uuid()).min(1).max(300),
  customer_email: z.string().email().optional().or(z.literal("")),
  customer_phone: z.string().min(8).max(20).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const cleanEmail = d.customer_email?.trim() || null;
  const cleanPhone = d.customer_phone?.trim() || null;
  const uniqueAssetIds = Array.from(new Set(d.asset_ids));
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventRes = await client.query(
      `SELECT id, name, pricing_mode, single_photo_price_vnd, combo_all_price_vnd
       FROM events WHERE id = $1 AND status = 'published' LIMIT 1`,
      [d.event_id]
    );
    if (eventRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Event not found or not published" }, { status: 404 });
    }
    const event = eventRes.rows[0];
    const isFreeEvent = event.pricing_mode === "free";

    // Sự kiện bán có phí bắt buộc nhập Email hoặc SĐT để nhận link tải lại
    if (!isFreeEvent && !cleanEmail && !cleanPhone) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Vui lòng nhập Email hoặc Số điện thoại để nhận link tải lại ảnh." },
        { status: 400 }
      );
    }

    // Xác thực tất cả asset_ids thuộc đúng giải đấu và không bị ẩn (takedown)
    const assetsRes = await client.query(
      `SELECT id FROM media_assets
       WHERE event_id = $1 AND id = ANY($2::uuid[]) AND is_hidden = FALSE`,
      [d.event_id, uniqueAssetIds]
    );
    if (assetsRes.rows.length !== uniqueAssetIds.length) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Some selected photos are unavailable" }, { status: 400 });
    }

    const orderCode = generateOrderCode();
    const { token, tokenHash } = generateAccessToken();

    // LUỒNG 1: SỰ KIỆN TẶNG MIỄN PHÍ CHO VĐV (0đ -> mở khóa entitlements ngay, bỏ qua VietQR)
    if (isFreeEvent) {
      const orderRes = await client.query(
        `INSERT INTO orders (
           order_code, event_id, customer_email, customer_phone,
           order_type, total_amount_vnd, paid_amount_vnd,
           payment_provider, status, access_token_hash, paid_at
         )
         VALUES ($1, $2, $3, $4, 'free_gift', 0, 0, 'free_gift', 'paid', $5, NOW())
         RETURNING id, order_code, order_type, total_amount_vnd, status, paid_at, created_at`,
        [orderCode, d.event_id, cleanEmail, cleanPhone, tokenHash]
      );
      const order = orderRes.rows[0];

      for (const assetId of uniqueAssetIds) {
        await client.query(
          `INSERT INTO order_items (order_id, asset_id, unit_price_vnd, item_type, metadata)
           VALUES ($1, $2, 0, 'photo', '{}'::jsonb)`,
          [order.id, assetId]
        );
      }

      await client.query(
        `INSERT INTO entitlements (order_id, asset_id)
         SELECT order_id, asset_id FROM order_items
         WHERE order_id = $1 AND asset_id IS NOT NULL
         ON CONFLICT (order_id, asset_id) DO NOTHING`,
        [order.id]
      );

      await client.query("COMMIT");

      return NextResponse.json(
        {
          order,
          access_token: token,
          vietqr: null,
          is_free: true,
        },
        { status: 201 }
      );
    }

    // LUỒNG 2: SỰ KIỆN BÁN THEO ĐỊNH GIÁ NHẬP VÀO (tự động áp trần Combo nếu tổng ảnh lẻ >= giá Combo)
    const singleTotal = uniqueAssetIds.length * Number(event.single_photo_price_vnd);
    const comboPrice = Number(event.combo_all_price_vnd);
    const effectiveOrderType =
      d.order_type === "combo_all" || singleTotal >= comboPrice ? "combo_all" : "single_pack";
    const totalAmountVnd = effectiveOrderType === "combo_all" ? comboPrice : singleTotal;

    const orderRes = await client.query(
      `INSERT INTO orders (order_code, event_id, customer_email, customer_phone, order_type, total_amount_vnd, status, access_token_hash)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7)
       RETURNING id, order_code, order_type, total_amount_vnd, status, created_at`,
      [
        orderCode,
        d.event_id,
        cleanEmail,
        cleanPhone,
        effectiveOrderType,
        totalAmountVnd,
        tokenHash,
      ]
    );

    const order = orderRes.rows[0];
    const unitPrice =
      effectiveOrderType === "combo_all"
        ? Math.floor(totalAmountVnd / uniqueAssetIds.length)
        : Number(event.single_photo_price_vnd);

    for (const assetId of uniqueAssetIds) {
      await client.query(
        `INSERT INTO order_items (order_id, asset_id, unit_price_vnd, item_type, metadata)
         VALUES ($1, $2, $3, 'photo', '{}'::jsonb)`,
        [order.id, assetId, unitPrice]
      );
    }

    await client.query("COMMIT");

    const vietqr = buildVietQrCheckoutInfo({
      orderCode,
      amountVnd: totalAmountVnd,
      description: `Media4Sport ${event.name}`,
    });

    return NextResponse.json(
      {
        order,
        access_token: token,
        vietqr,
        is_free: false,
      },
      { status: 201 }
    );
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
