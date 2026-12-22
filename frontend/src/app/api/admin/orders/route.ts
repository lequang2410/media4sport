import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();
  const status = url.searchParams.get("status") || "";
  const eventId = url.searchParams.get("event_id") || "";
  const orderType = url.searchParams.get("order_type") || "";
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(10, Number.parseInt(url.searchParams.get("limit") || "30", 10) || 30));
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(o.order_code ILIKE $${params.length} OR COALESCE(o.customer_email,'') ILIKE $${params.length} OR COALESCE(o.customer_phone,'') ILIKE $${params.length} OR COALESCE(o.payment_reference,'') ILIKE $${params.length})`
    );
  }
  if (status && ["pending", "paid", "underpaid", "overpaid", "expired", "refunded"].includes(status)) {
    params.push(status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (eventId) {
    params.push(eventId);
    conditions.push(`o.event_id = $${params.length}`);
  }
  if (orderType && ["single_pack", "combo_all", "free_gift"].includes(orderType)) {
    params.push(orderType);
    conditions.push(`o.order_type = $${params.length}`);
  }
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    params.push(from);
    conditions.push(`o.created_at >= $${params.length}::date`);
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    params.push(to);
    conditions.push(`o.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRes, ordersRes, eventsRes] = await Promise.all([
    queryDb<{ total: number }>(`SELECT COUNT(*)::int AS total FROM orders o ${whereClause}`, params),
    queryDb(
      `SELECT
         o.id, o.order_code, o.event_id, o.customer_email, o.customer_phone,
         o.order_type, o.total_amount_vnd, o.paid_amount_vnd, o.payment_provider,
         o.payment_reference, o.status, o.paid_at, o.created_at,
         e.name AS event_name, e.slug AS event_slug, e.pricing_mode,
         (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
         (SELECT COALESCE(SUM(en.download_count), 0)::int FROM entitlements en WHERE en.order_id = o.id) AS total_downloads
       FROM orders o
       JOIN events e ON e.id = o.event_id
       ${whereClause}
       ORDER BY o.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    queryDb(`SELECT id, name, slug FROM events ORDER BY event_date DESC, created_at DESC LIMIT 100`),
  ]);

  const total = countRes.rows[0]?.total ?? 0;

  return NextResponse.json({
    orders: ordersRes.rows,
    events: eventsRes.rows,
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
