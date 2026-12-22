import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function csvEscape(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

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

  const { rows } = await queryDb(
    `SELECT
       o.order_code,
       COALESCE(o.paid_at, o.created_at) AS order_time,
       e.name AS event_name,
       e.slug AS event_slug,
       o.order_type,
       o.status,
       o.payment_provider,
       o.customer_email,
       o.customer_phone,
       o.total_amount_vnd,
       o.paid_amount_vnd,
       (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS photo_count
     FROM orders o
     JOIN events e ON e.id = o.event_id
     ${whereClause}
     ORDER BY COALESCE(o.paid_at, o.created_at) DESC
     LIMIT 10000`,
    params
  );

  const header = [
    "Ma_Don",
    "Thoi_Gian",
    "Su_Kien",
    "Slug",
    "Loai_Don",
    "Trang_Thai",
    "Cong_Thanh_Toan",
    "Email",
    "SDT",
    "So_Anh",
    "Tong_Tien_VND",
    "Thuc_Thu_VND",
  ];

  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.order_code,
        r.order_time ? new Date(r.order_time).toISOString() : "",
        r.event_name,
        r.event_slug,
        r.order_type,
        r.status,
        r.payment_provider,
        r.customer_email || "",
        r.customer_phone || "",
        r.photo_count,
        r.total_amount_vnd,
        r.paid_amount_vnd,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  const csvBody = `\uFEFF${lines.join("\n")}`;
  const filename = `Media4Sport_DoanhThu_${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
