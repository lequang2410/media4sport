import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const createJobSchema = z.object({
  source_type: z.enum(["web", "gdrive", "sftp", "cli"]).default("web"),
  album_id: z.string().uuid().nullable().optional(),
  source_uri: z.string().max(500).optional(),
  total_files: z.number().int().min(0).default(0),
});

const patchJobSchema = z.object({
  job_id: z.string().uuid(),
  status: z.enum(["queued", "running", "completed", "partial", "failed", "cancelled"]).optional(),
  failed_files: z.number().int().min(0).optional(),
  error_message: z.string().max(500).optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }

  const url = new URL(request.url);
  const sourceType = url.searchParams.get("source_type") || "";
  const params: unknown[] = [eventRes.rows[0].id];
  const filter =
    sourceType && ["web", "gdrive", "sftp", "cli"].includes(sourceType)
      ? `AND ij.source_type = $2`
      : "";
  if (filter) params.push(sourceType);

  const { rows } = await queryDb(
    `SELECT ij.*, al.name AS album_name
     FROM ingest_jobs ij
     LEFT JOIN albums al ON al.id = ij.album_id
     WHERE ij.event_id = $1 ${filter}
     ORDER BY ij.created_at DESC
     LIMIT 30`,
    params
  );

  return NextResponse.json({
    jobs: rows,
    service_account_email:
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
      "ingest-bot@media4sport.iam.gserviceaccount.com",
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu ingest job không hợp lệ" }, { status: 400 });
  }

  const d = parsed.data;
  const { rows } = await queryDb(
    `INSERT INTO ingest_jobs (event_id, album_id, source_type, source_uri, status, total_files, started_at)
     VALUES ($1, $2, $3, $4, 'running', $5, NOW())
     RETURNING *`,
    [eventRes.rows[0].id, d.album_id ?? null, d.source_type, d.source_uri ?? null, d.total_files]
  );

  return NextResponse.json({ job: rows[0] }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu cập nhật ingest job không hợp lệ" }, { status: 400 });
  }

  const d = parsed.data;
  const isTerminal =
    d.status === "completed" ||
    d.status === "partial" ||
    d.status === "failed" ||
    d.status === "cancelled";

  const { rows } = await queryDb(
    `UPDATE ingest_jobs
     SET status = COALESCE($3, status),
         failed_files = COALESCE($4, failed_files),
         error_log = CASE
           WHEN $5::text IS NOT NULL THEN error_log || jsonb_build_array(jsonb_build_object('at', NOW(), 'msg', $5::text))
           ELSE error_log
         END,
         finished_at = CASE WHEN $6 THEN NOW() ELSE finished_at END,
         updated_at = NOW()
     WHERE id = $1 AND event_id = $2
     RETURNING *`,
    [d.job_id, eventRes.rows[0].id, d.status ?? null, d.failed_files ?? null, d.error_message ?? null, isTerminal]
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy ingest job" }, { status: 404 });
  }
  return NextResponse.json({ job: rows[0] });
}
