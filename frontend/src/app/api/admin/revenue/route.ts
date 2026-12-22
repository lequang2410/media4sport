import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  const eventId = url.searchParams.get("event_id") || "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    params.push(from);
    conditions.push(`COALESCE(o.paid_at, o.created_at) >= $${params.length}::date`);
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    params.push(to);
    conditions.push(`COALESCE(o.paid_at, o.created_at) < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (eventId) {
    params.push(eventId);
    conditions.push(`o.event_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [summaryRes, monthlyRes, byEventRes, eventsRes] = await Promise.all([
    queryDb(
      `SELECT
         COALESCE(SUM(o.total_amount_vnd) FILTER (WHERE o.status IN ('paid', 'overpaid')), 0)::bigint AS gross_revenue_vnd,
         COUNT(*) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type <> 'free_gift')::int AS paid_order_count,
         COUNT(*) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type = 'single_pack')::int AS single_pack_count,
         COALESCE(SUM(o.total_amount_vnd) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type = 'single_pack'), 0)::bigint AS single_pack_revenue_vnd,
         COUNT(*) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type = 'combo_all')::int AS combo_all_count,
         COALESCE(SUM(o.total_amount_vnd) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type = 'combo_all'), 0)::bigint AS combo_all_revenue_vnd,
         COUNT(*) FILTER (WHERE o.order_type = 'free_gift')::int AS free_order_count,
         COUNT(*) FILTER (WHERE o.status = 'refunded')::int AS refunded_count
       FROM orders o
       ${whereClause}`,
      params
    ),
    queryDb(
      `SELECT
         TO_CHAR(date_trunc('month', COALESCE(o.paid_at, o.created_at)), 'YYYY-MM') AS month,
         COALESCE(SUM(o.total_amount_vnd) FILTER (WHERE o.status IN ('paid', 'overpaid')), 0)::bigint AS revenue_vnd,
         COUNT(*) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type <> 'free_gift')::int AS paid_orders,
         COUNT(*) FILTER (WHERE o.order_type = 'free_gift')::int AS free_orders
       FROM orders o
       ${whereClause}
       GROUP BY 1
       ORDER BY 1 ASC
       LIMIT 24`,
      params
    ),
    queryDb(
      `SELECT
         e.id, e.slug, e.name, e.event_date, e.pricing_mode,
         COUNT(o.id) FILTER (WHERE o.status IN ('paid', 'overpaid') AND o.order_type <> 'free_gift')::int AS paid_orders,
         COUNT(o.id) FILTER (WHERE o.order_type = 'free_gift')::int AS free_orders,
         COALESCE(SUM(o.total_amount_vnd) FILTER (WHERE o.status IN ('paid', 'overpaid')), 0)::bigint AS revenue_vnd
       FROM events e
       LEFT JOIN orders o ON o.event_id = e.id
         ${conditions.length > 0 ? `AND ${conditions.join(" AND ")}` : ""}
       GROUP BY e.id
       ORDER BY revenue_vnd DESC, e.event_date DESC`,
      params
    ),
    queryDb(`SELECT id, name, slug FROM events ORDER BY event_date DESC, created_at DESC LIMIT 100`),
  ]);

  const s = summaryRes.rows[0];
  const gross = Number(s?.gross_revenue_vnd ?? 0);
  const paidCount = Number(s?.paid_order_count ?? 0);

  return NextResponse.json({
    summary: {
      gross_revenue_vnd: gross,
      paid_order_count: paidCount,
      aov_vnd: paidCount > 0 ? Math.round(gross / paidCount) : 0,
      single_pack_count: Number(s?.single_pack_count ?? 0),
      single_pack_revenue_vnd: Number(s?.single_pack_revenue_vnd ?? 0),
      combo_all_count: Number(s?.combo_all_count ?? 0),
      combo_all_revenue_vnd: Number(s?.combo_all_revenue_vnd ?? 0),
      free_order_count: Number(s?.free_order_count ?? 0),
      refunded_count: Number(s?.refunded_count ?? 0),
    },
    monthly: monthlyRes.rows.map((m) => ({
      month: m.month,
      revenue_vnd: Number(m.revenue_vnd ?? 0),
      paid_orders: Number(m.paid_orders ?? 0),
      free_orders: Number(m.free_orders ?? 0),
    })),
    by_event: byEventRes.rows.map((e) => {
      const rev = Number(e.revenue_vnd ?? 0);
      const po = Number(e.paid_orders ?? 0);
      return {
        ...e,
        revenue_vnd: rev,
        aov_vnd: po > 0 ? Math.round(rev / po) : 0,
      };
    }),
    events: eventsRes.rows,
  });
}
