import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { getPublicPreviewUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

const createAdminEventSchema = z
  .object({
    slug: z
      .string()
      .min(3)
      .regex(/^[a-z0-9-]+$/, "Slug chỉ gồm chữ thường, số và dấu gạch ngang"),
    name: z.string().min(3, "Tên sự kiện tối thiểu 3 ký tự"),
    sport_type: z.enum([
      "pickleball",
      "hyrox",
      "running",
      "trail",
      "triathlon",
      "motorsport",
      "other",
    ]),
    event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sự kiện theo định dạng YYYY-MM-DD"),
    location: z.string().optional(),
    province: z.string().optional(),
    organizer: z.string().optional(),
    categories: z.array(z.string().min(1)).default([]),
    pricing_mode: z.enum(["paid", "free"]).default("paid"),
    single_photo_price_vnd: z.number().int().min(0).optional(),
    combo_all_price_vnd: z.number().int().min(0).optional(),
    hot_storage_days: z.number().int().min(7).max(365).default(60),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
    visibility: z.enum(["public", "unlisted"]).default("public"),
    enable_bib_search: z.boolean().default(true),
    enable_face_search: z.boolean().default(true),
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
  const q = (url.searchParams.get("q") || "").trim();
  const status = url.searchParams.get("status") || "";
  const pricingMode = url.searchParams.get("pricing_mode") || "";
  const sportType = url.searchParams.get("sport_type") || "";
  const visibility = url.searchParams.get("visibility") || "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(e.name ILIKE $${params.length} OR e.slug ILIKE $${params.length} OR COALESCE(e.location,'') ILIKE $${params.length} OR COALESCE(e.province,'') ILIKE $${params.length} OR COALESCE(e.organizer,'') ILIKE $${params.length})`
    );
  }
  if (status && ["draft", "published", "archived"].includes(status)) {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (pricingMode && ["paid", "free"].includes(pricingMode)) {
    params.push(pricingMode);
    conditions.push(`e.pricing_mode = $${params.length}`);
  }
  if (sportType) {
    params.push(sportType);
    conditions.push(`e.sport_type = $${params.length}`);
  }
  if (visibility && ["public", "unlisted"].includes(visibility)) {
    params.push(visibility);
    conditions.push(`e.visibility = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await queryDb(
    `SELECT
       e.id, e.slug, e.name, e.sport_type, e.event_date, e.location, e.province,
       e.organizer, e.categories, e.pricing_mode, e.single_photo_price_vnd,
       e.combo_all_price_vnd, e.hot_storage_days, e.status, e.visibility,
       e.enable_bib_search, e.enable_face_search, e.custom_domain,
       e.live_ingest_enabled, e.cover_r2_key, e.created_at,
       (SELECT COUNT(*)::int FROM albums al WHERE al.event_id = e.id) AS album_count,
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
     ${whereClause}
     ORDER BY e.event_date DESC, e.created_at DESC`,
    params
  );

  const events = rows.map((row) => ({
    ...row,
    revenue_vnd: Number(row.revenue_vnd ?? 0),
    cover_preview_url: row.resolved_cover_key ? getPublicPreviewUrl(row.resolved_cover_key) : null,
  }));

  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createAdminEventSchema.safeParse(body);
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
      `INSERT INTO events (
         slug, name, sport_type, event_date, location, province, organizer, categories,
         pricing_mode, single_photo_price_vnd, combo_all_price_vnd, hot_storage_days,
         status, visibility, enable_bib_search, enable_face_search
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING *`,
      [
        d.slug,
        d.name.trim(),
        d.sport_type,
        d.event_date,
        d.location?.trim() || null,
        d.province?.trim() || null,
        d.organizer?.trim() || null,
        JSON.stringify(d.categories),
        d.pricing_mode,
        singlePrice,
        comboPrice,
        d.hot_storage_days,
        d.status,
        d.visibility,
        d.enable_bib_search,
        d.enable_face_search,
      ]
    );

    return NextResponse.json({ event: rows[0] }, { status: 201 });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { error: "Slug sự kiện đã tồn tại, vui lòng chọn slug khác" },
        { status: 409 }
      );
    }
    throw err;
  }
}
