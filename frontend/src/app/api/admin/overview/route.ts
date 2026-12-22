import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getQueueStats } from "@/lib/queue";
import { getPublicPreviewUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

export async function GET() {
  const [kpiEvents, kpiPhotos, kpiOrders, todosRes, recentEventsRes, queueStats] =
    await Promise.all([
      queryDb<{
        total_events: number;
        published_events: number;
        paid_events: number;
        free_events: number;
      }>(`
        SELECT
          COUNT(*)::int AS total_events,
          COUNT(*) FILTER (WHERE status = 'published')::int AS published_events,
          COUNT(*) FILTER (WHERE pricing_mode = 'paid')::int AS paid_events,
          COUNT(*) FILTER (WHERE pricing_mode = 'free')::int AS free_events
        FROM events
      `),
      queryDb<{
        total_photos: number;
        ai_done_photos: number;
        ai_pending_photos: number;
        ai_failed_photos: number;
      }>(`
        SELECT
          COUNT(*) FILTER (WHERE is_hidden = FALSE)::int AS total_photos,
          COUNT(*) FILTER (WHERE is_hidden = FALSE AND ai_status = 'done')::int AS ai_done_photos,
          COUNT(*) FILTER (WHERE is_hidden = FALSE AND ai_status IN ('pending', 'queued', 'processing'))::int AS ai_pending_photos,
          COUNT(*) FILTER (WHERE is_hidden = FALSE AND ai_status = 'failed')::int AS ai_failed_photos
        FROM media_assets
      `),
      queryDb<{
        total_orders: number;
        paid_orders: number;
        pending_orders: number;
        underpaid_orders: number;
        free_orders: number;
        revenue_total_vnd: string;
        revenue_this_month_vnd: string;
      }>(`
        SELECT
          COUNT(*)::int AS total_orders,
          COUNT(*) FILTER (WHERE status IN ('paid', 'overpaid') AND order_type <> 'free_gift')::int AS paid_orders,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
          COUNT(*) FILTER (WHERE status = 'underpaid')::int AS underpaid_orders,
          COUNT(*) FILTER (WHERE order_type = 'free_gift')::int AS free_orders,
          COALESCE(SUM(total_amount_vnd) FILTER (WHERE status IN ('paid', 'overpaid')), 0)::bigint AS revenue_total_vnd,
          COALESCE(
            SUM(total_amount_vnd) FILTER (
              WHERE status IN ('paid', 'overpaid')
                AND COALESCE(paid_at, created_at) >= date_trunc('month', NOW())
            ),
            0
          )::bigint AS revenue_this_month_vnd
        FROM orders
      `),
      queryDb<{
        needs_review_bibs: number;
        pending_takedowns: number;
        failed_ingest_jobs: number;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM bib_detections bd JOIN media_assets ma ON ma.id = bd.asset_id
           WHERE bd.needs_review = TRUE AND bd.is_verified = FALSE AND ma.is_hidden = FALSE) AS needs_review_bibs,
          (SELECT COUNT(*)::int FROM takedown_requests WHERE status IN ('pending', 'in_review')) AS pending_takedowns,
          (SELECT COUNT(*)::int FROM ingest_jobs WHERE status IN ('failed', 'partial')) AS failed_ingest_jobs
      `),
      queryDb(`
        SELECT
          e.id, e.slug, e.name, e.sport_type, e.event_date, e.location, e.province,
          e.pricing_mode, e.single_photo_price_vnd, e.combo_all_price_vnd,
          e.status, e.visibility, e.live_ingest_enabled, e.cover_r2_key,
          (SELECT COUNT(*)::int FROM media_assets ma WHERE ma.event_id = e.id AND ma.is_hidden = FALSE) AS photo_count,
          (SELECT COUNT(*)::int FROM media_assets ma WHERE ma.event_id = e.id AND ma.is_hidden = FALSE AND ma.ai_status = 'done') AS ai_done_count,
          (SELECT COUNT(*)::int FROM orders o WHERE o.event_id = e.id AND o.status IN ('paid', 'overpaid')) AS order_count,
          (SELECT COALESCE(SUM(o.total_amount_vnd), 0)::bigint FROM orders o WHERE o.event_id = e.id AND o.status IN ('paid', 'overpaid')) AS revenue_vnd,
          COALESCE(
            e.cover_r2_key,
            (SELECT COALESCE(ma.r2_thumb_key, ma.r2_preview_key)
             FROM media_assets ma
             WHERE ma.event_id = e.id AND ma.is_hidden = FALSE AND ma.r2_preview_key IS NOT NULL
             ORDER BY ma.is_featured DESC, ma.captured_at DESC NULLS LAST, ma.created_at DESC
             LIMIT 1)
          ) AS resolved_cover_key
        FROM events e
        ORDER BY e.event_date DESC, e.created_at DESC
        LIMIT 30
      `),
      getQueueStats().catch(() => ({ pending: 0, dlq: 0, activeWorkers: 0 })),
    ]);

  const evRow = kpiEvents.rows[0];
  const phRow = kpiPhotos.rows[0];
  const ordRow = kpiOrders.rows[0];
  const todoRow = todosRes.rows[0];

  const recentEvents = recentEventsRes.rows.map((r) => ({
    ...r,
    revenue_vnd: Number(r.revenue_vnd ?? 0),
    cover_preview_url: r.resolved_cover_key ? getPublicPreviewUrl(r.resolved_cover_key) : null,
  }));

  return NextResponse.json({
    kpis: {
      total_events: evRow?.total_events ?? 0,
      published_events: evRow?.published_events ?? 0,
      paid_events: evRow?.paid_events ?? 0,
      free_events: evRow?.free_events ?? 0,
      total_photos: phRow?.total_photos ?? 0,
      ai_done_photos: phRow?.ai_done_photos ?? 0,
      ai_pending_photos: phRow?.ai_pending_photos ?? 0,
      ai_failed_photos: phRow?.ai_failed_photos ?? 0,
      total_orders: ordRow?.total_orders ?? 0,
      paid_orders: ordRow?.paid_orders ?? 0,
      pending_orders: ordRow?.pending_orders ?? 0,
      underpaid_orders: ordRow?.underpaid_orders ?? 0,
      free_orders: ordRow?.free_orders ?? 0,
      revenue_total_vnd: Number(ordRow?.revenue_total_vnd ?? 0),
      revenue_this_month_vnd: Number(ordRow?.revenue_this_month_vnd ?? 0),
    },
    todos: {
      needs_review_bibs: todoRow?.needs_review_bibs ?? 0,
      pending_takedowns: todoRow?.pending_takedowns ?? 0,
      underpaid_orders: ordRow?.underpaid_orders ?? 0,
      failed_ingest_jobs: todoRow?.failed_ingest_jobs ?? 0,
      ai_pending_queue: queueStats.pending,
      ai_dlq: queueStats.dlq,
      active_workers: queueStats.activeWorkers,
    },
    recent_events: recentEvents,
  });
}
