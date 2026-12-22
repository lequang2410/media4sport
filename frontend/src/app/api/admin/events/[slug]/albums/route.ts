import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const createAlbumSchema = z.object({
  name: z.string().min(1, "Vui lòng nhập tên album").max(120),
  location_tag: z.string().max(120).optional(),
  sort_order: z.number().int().min(0).default(0),
});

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
  const parsed = createAlbumSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu album không hợp lệ" }, { status: 400 });
  }

  const { rows } = await queryDb(
    `INSERT INTO albums (event_id, name, location_tag, sort_order)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      eventRes.rows[0].id,
      parsed.data.name.trim(),
      parsed.data.location_tag?.trim() || null,
      parsed.data.sort_order,
    ]
  );

  return NextResponse.json({ album: rows[0] }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const albumId = url.searchParams.get("album_id");
  if (!albumId) {
    return NextResponse.json({ error: "Thiếu album_id" }, { status: 400 });
  }

  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }

  await queryDb(`DELETE FROM albums WHERE id = $1 AND event_id = $2`, [
    albumId,
    eventRes.rows[0].id,
  ]);
  return NextResponse.json({ ok: true });
}
