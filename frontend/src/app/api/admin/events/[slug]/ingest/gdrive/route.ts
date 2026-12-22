import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { enqueueIngestJob } from "@/lib/queue";

export const dynamic = "force-dynamic";

const gdriveSyncSchema = z.object({
  drive_url: z.string().min(8, "Vui lòng dán link thư mục Google Drive hợp lệ"),
  album_id: z.string().uuid().nullable().optional(),
  live_sync: z.boolean().default(false),
});

function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch) return idMatch[1];
  if (/^[a-zA-Z0-9_-]{15,64}$/.test(trimmed)) return trimmed;
  return null;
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
  const eventId = eventRes.rows[0].id;

  const body = await request.json().catch(() => null);
  const parsed = gdriveSyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Link thư mục Google Drive không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const folderId = extractDriveFolderId(parsed.data.drive_url);
  if (!folderId) {
    return NextResponse.json(
      {
        error:
          "Không nhận diện được Folder ID từ đường dẫn Google Drive. Hãy dán link dạng https://drive.google.com/drive/folders/...",
      },
      { status: 400 }
    );
  }

  const { rows } = await queryDb(
    `INSERT INTO ingest_jobs (event_id, album_id, source_type, source_uri, status)
     VALUES ($1, $2, 'gdrive', $3, 'queued')
     RETURNING *`,
    [eventId, parsed.data.album_id ?? null, folderId]
  );
  const job = rows[0];

  if (parsed.data.live_sync) {
    await queryDb(`UPDATE events SET live_ingest_enabled = TRUE, updated_at = NOW() WHERE id = $1`, [
      eventId,
    ]);
  }

  const queued = await enqueueIngestJob({
    job_id: job.id,
    event_id: eventId,
    album_id: parsed.data.album_id ?? null,
    source_type: "gdrive",
    folder_id: folderId,
    live_sync: parsed.data.live_sync,
  });

  return NextResponse.json(
    {
      ok: true,
      job,
      folder_id: folderId,
      queued_to_redis: queued,
    },
    { status: 201 }
  );
}
