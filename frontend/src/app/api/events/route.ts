import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSessionFromRequest, isValidWorkerBearer } from "@/lib/admin-auth";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

const createEventSchema = z
  .object({
    slug: z
      .string()
      .min(3)
      .regex(/^[a-z0-9-]+$/, "Slug chỉ gồm chữ thường, số và dấu gạch ngang"),
    name: z.string().min(3, "Tên sự kiện tối thiểu 3 ký tự"),
    sport_type: z.enum(["pickleball", "hyrox", "running", "trail", "triathlon", "motorsport", "other"]),
    event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sự kiện theo định dạng YYYY-MM-DD"),
    location: z.string().optional(),
    organizer: z.string().optional(),
    categories: z.array(z.string().min(1)).default([]),
    pricing_mode: z.enum(["paid", "free"]).default("paid"),
    single_photo_price_vnd: z.number().int().min(0).optional(),
    combo_all_price_vnd: z.number().int().min(0).optional(),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
  })
  .superRefine((d, ctx) => {
    if (d.pricing_mode === "paid") {
      if (!d.single_photo_price_vnd || d.single_photo_price_vnd <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["single_photo_price_vnd"],
          message: "Sự kiện bán có phí phải nhập giá ảnh lẻ lớn hơn 0đ",
        });
      }
      if (!d.combo_all_price_vnd || d.combo_all_price_vnd <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["combo_all_price_vnd"],
          message: "Sự kiện bán có phí phải nhập giá Combo lớn hơn 0đ",
        });
      }
    }
  });

export async function GET(request: Request) {
  const url = new URL(request.url);
  const includeAll = url.searchParams.get("all") === "1";

  const { rows } = await queryDb(
    `SELECT id, slug, name, sport_type, event_date, location, province, organizer, categories,
            pricing_mode, single_photo_price_vnd, combo_all_price_vnd, status, visibility,
            enable_bib_search, enable_face_search, live_ingest_enabled,
            (SELECT COUNT(*)::int FROM media_assets ma WHERE ma.event_id = events.id AND ma.is_hidden = FALSE) AS photo_count,
            COALESCE(
              cover_r2_key,
              (SELECT ma.r2_preview_key
               FROM media_assets ma
               WHERE ma.event_id = events.id AND ma.is_hidden = FALSE AND ma.r2_preview_key IS NOT NULL
               ORDER BY ma.is_featured DESC, ma.captured_at DESC NULLS LAST, ma.created_at DESC
               LIMIT 1)
            ) AS cover_preview_key
     FROM events
     ${includeAll ? "" : "WHERE status = 'published' AND visibility = 'public'"}
     ORDER BY event_date DESC, created_at DESC`
  );
  const events = rows.map((row) => ({
    ...row,
    cover_preview_url: row.cover_preview_key ? getPublicPreviewUrl(row.cover_preview_key) : null,
  }));
  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const session = await getAdminSessionFromRequest(request);
  const workerOk = isValidWorkerBearer(request.headers.get("authorization"));
  if (!session && !workerOk) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();
  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu khởi tạo sự kiện không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const singlePrice = d.pricing_mode === "free" ? 0 : (d.single_photo_price_vnd ?? 39000);
  const comboPrice = d.pricing_mode === "free" ? 0 : (d.combo_all_price_vnd ?? 249000);

  try {
    const { rows } = await queryDb(
      `INSERT INTO events (slug, name, sport_type, event_date, location, organizer, categories, pricing_mode, single_photo_price_vnd, combo_all_price_vnd, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11)
       RETURNING *`,
      [
        d.slug,
        d.name,
        d.sport_type,
        d.event_date,
        d.location?.trim() || null,
        d.organizer?.trim() || null,
        JSON.stringify(d.categories),
        d.pricing_mode,
        singlePrice,
        comboPrice,
        d.status,
      ]
    );

    return NextResponse.json({ event: rows[0] }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json({ error: "Slug sự kiện đã tồn tại, vui lòng chọn slug khác" }, { status: 409 });
    }
    throw err;
  }
}
