import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbPool } from "@/lib/db";
import { logger } from "@/lib/logger";
import { verifyPayOsSignature } from "@/lib/vietqr";
import { sendOpsAlert } from "@/lib/alerts";

const webhookSchema = z.object({
  provider: z.enum(["payos", "sepay"]).default("payos"),
  signature: z.string().optional(),
  data: z.object({
    reference: z.string().min(1),
    orderCode: z.string().min(1),
    amount: z.number().int().positive(),
  }),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  }

  const { provider, signature, data } = parsed.data;

  // 1. Xác thực chữ ký Webhook (bắt buộc ở production)
  if (process.env.NODE_ENV === "production") {
    const sigHeader = signature ?? request.headers.get("x-payos-signature");
    const isValid = verifyPayOsSignature(data as unknown as Record<string, unknown>, sigHeader);
    if (!isValid) {
      logger.warn("Rejected webhook with invalid signature", { provider, orderCode: data.orderCode });
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  }

  const idempotencyKey = `${provider}:${data.reference}`;
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 2. Idempotency Guard: chèn khóa duy nhất trước khi xử lý nghiệp vụ
    const idemRes = await client.query(
      `INSERT INTO payment_webhook_events (provider, idempotency_key, raw_payload)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [provider, idempotencyKey, JSON.stringify(body)]
    );

    if (idemRes.rows.length === 0) {
      await client.query("COMMIT");
      logger.info("Duplicate webhook ignored (idempotent)", { idempotencyKey });
      return NextResponse.json({ ok: true, idempotent: true });
    }

    // 3. Khóa dòng đơn hàng (SELECT ... FOR UPDATE) để tránh race condition
    const orderRes = await client.query(
      `SELECT id, total_amount_vnd, status FROM orders WHERE order_code = $1 FOR UPDATE`,
      [data.orderCode]
    );

    if (orderRes.rows.length === 0) {
      await client.query("COMMIT");
      await sendOpsAlert(`Webhook nhận mã đơn không tồn tại: ${data.orderCode} (${data.amount}đ)`);
      return NextResponse.json({ ok: true, warning: "order_not_found" });
    }

    const order = orderRes.rows[0];
    await client.query(
      `UPDATE payment_webhook_events SET order_id = $1 WHERE id = $2`,
      [order.id, idemRes.rows[0].id]
    );

    // 4. Đối soát số tiền chuyển khoản
    if (data.amount < Number(order.total_amount_vnd)) {
      await client.query(
        `UPDATE orders SET status = 'underpaid', paid_amount_vnd = paid_amount_vnd + $1, payment_reference = $2, updated_at = NOW() WHERE id = $3`,
        [data.amount, data.reference, order.id]
      );
      await client.query("COMMIT");
      await sendOpsAlert(
        `Đơn ${data.orderCode} chuyển THIẾU tiền: nhận ${data.amount}đ / cần ${order.total_amount_vnd}đ`
      );
      return NextResponse.json({ ok: true, status: "underpaid" });
    }

    const finalStatus = data.amount > Number(order.total_amount_vnd) ? "overpaid" : "paid";
    await client.query(
      `UPDATE orders
       SET status = $1, paid_amount_vnd = $2, payment_reference = $3, paid_at = NOW(), updated_at = NOW()
       WHERE id = $4`,
      [finalStatus, data.amount, data.reference, order.id]
    );

    // 5. Tự động cấp quyền tải file gốc (entitlements) cho các item có asset_id (CR-003a nullable-safe)
    await client.query(
      `INSERT INTO entitlements (order_id, asset_id)
       SELECT order_id, asset_id FROM order_items
       WHERE order_id = $1 AND asset_id IS NOT NULL
       ON CONFLICT (order_id, asset_id) DO NOTHING`,
      [order.id]
    );

    await client.query("COMMIT");

    if (finalStatus === "overpaid") {
      await sendOpsAlert(
        `Đơn ${data.orderCode} chuyển THỪA tiền: nhận ${data.amount}đ / cần ${order.total_amount_vnd}đ (đã mở khóa tải ảnh)`
      );
    }

    logger.info("VietQR payment confirmed & entitlements granted", {
      orderCode: data.orderCode,
      status: finalStatus,
    });

    return NextResponse.json({ ok: true, status: finalStatus });
  } catch (err) {
    await client.query("ROLLBACK");
    logger.error("Webhook transaction failed", {
      idempotencyKey,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Internal processing error" }, { status: 500 });
  } finally {
    client.release();
  }
}
