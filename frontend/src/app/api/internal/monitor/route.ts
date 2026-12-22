import { NextResponse } from "next/server";
import { healthCheckDb, queryDb } from "@/lib/db";
import { healthCheckR2 } from "@/lib/r2";
import { getQueueStats } from "@/lib/queue";
import { sendOpsAlert } from "@/lib/alerts";

export const dynamic = "force-dynamic";

/**
 * Production Watchdog Endpoint (Task 5.1)
 * Được gọi định kỳ mỗi 5 phút qua Vercel Cron / UptimeRobot để cảnh báo:
 * - Database / R2 lỗi
 * - Queue AI tồn đọng > 2.000 jobs hoặc có job lỗi DLQ
 * - PC GPU Worker offline khi đang có job pending
 * - Đơn hàng underpaid hoặc Takedown Request chờ xử lý > 12 giờ
 */
export async function GET(request: Request) {
  const expectedToken = process.env.WORKER_AUTH_TOKEN;
  const authHeader = request.headers.get("authorization");
  if (expectedToken && authHeader !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [db, r2, queue, anomalies] = await Promise.all([
    healthCheckDb(),
    healthCheckR2(),
    getQueueStats(),
    queryDb<{ underpaid_count: number; pending_takedowns: number }>(
      `SELECT
        (SELECT COUNT(*)::int FROM orders WHERE status = 'underpaid' AND created_at > NOW() - INTERVAL '24 hours') AS underpaid_count,
        (SELECT COUNT(*)::int FROM takedown_requests WHERE status IN ('pending', 'in_review')) AS pending_takedowns`
    ).catch(() => ({ rows: [{ underpaid_count: 0, pending_takedowns: 0 }] })),
  ]);

  const alerts: string[] = [];

  if (!db.ok || !db.pgvectorVersion) {
    alerts.push(`Database/pgvector lỗi: ${db.error ?? "thiếu extension vector"}`);
  }
  if (!r2.ok) {
    alerts.push(`Cloudflare R2 lỗi: public=${r2.publicBucket}, private=${r2.privateBucket}`);
  }
  if (queue.pending > 2000) {
    alerts.push(`Hàng đợi AI quá tải (${queue.pending} jobs pending) -> Cần bật Cloud GPU Burst!`);
  }
  if (queue.pending > 0 && queue.activeWorkers === 0) {
    alerts.push(`PC GPU Worker OFFLINE trong khi còn ${queue.pending} jobs -> Kích hoạt Fallback Cloud GPU!`);
  }
  if (queue.dlq > 0) {
    alerts.push(`Có ${queue.dlq} AI jobs lỗi rơi vào Dead-Letter Queue (DLQ).`);
  }

  const row = anomalies.rows[0];
  if (row && row.underpaid_count > 0) {
    alerts.push(`Có ${row.underpaid_count} đơn hàng VietQR chuyển thiếu tiền trong 24h qua.`);
  }
  if (row && row.pending_takedowns > 0) {
    alerts.push(`Có ${row.pending_takedowns} yêu cầu gỡ ảnh (Nghị định 13) đang chờ xử lý.`);
  }

  if (alerts.length > 0) {
    await sendOpsAlert(alerts.join("\n• "));
  }

  return NextResponse.json({
    ok: alerts.length === 0,
    checked_at: new Date().toISOString(),
    alerts,
    metrics: { db, r2, queue, anomalies: row },
  });
}
