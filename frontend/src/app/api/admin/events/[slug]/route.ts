import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { attachLogoPublicUrl, normalizeLogoConfig } from "@/lib/logo-config";
import { getPublicPreviewUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

const updateEventSchema = z
  .object({
    name: z.string().min(3).optional(),
    sport_type: z
      .enum(["pickleball", "hyrox", "running", "trail", "triathlon", "motorsport", "other"])
      .optional(),
    event_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    location: z.string().nullable().optional(),
    province: z.string().nullable().optional(),
    organizer: z.string().nullable().optional(),
    categories: z.array(z.string().min(1)).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    visibility: z.enum(["public", "unlisted"]).optional(),
    enable_bib_search: z.boolean().optional(),
    enable_face_search: z.boolean().optional(),
    live_ingest_enabled: z.boolean().optional(),
    cover_r2_key: z.string().nullable().optional(),
    custom_domain: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/, "Tên miền không hợp lệ")
      .nullable()
      .or(z.literal(""))
      .optional(),
    pricing_mode: z.enum(["paid", "free"]).optional(),
    single_photo_price_vnd: z.number().int().min(0).optional(),
    combo_all_price_vnd: z.number().int().min(0).optional(),
    hot_storage_days: z.number().int().min(7).max(365).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.pricing_mode === "paid") {
      if (d.single_photo_price_vnd !== undefined && d.single_photo_price_vnd <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["single_photo_price_vnd"],
          message: "Giá ảnh lẻ phải > 0đ cho sự kiện bán có phí",
        });
      }
      if (d.combo_all_price_vnd !== undefined && d.combo_all_price_vnd <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["combo_all_price_vnd"],
          message: "Giá Combo phải > 0đ cho sự kiện bán có phí",
        });
      }
    }
  });

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT * FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const event = eventRes.rows[0];

  const [statsRes, albumsRes, checkpointsRes, coverFallbackRes] = await Promise.all([
    queryDb(
      `SELECT
         (SELECT COUNT(*)::int FROM media_assets WHERE event_id = $1 AND is_hidden = FALSE) AS visible_photos,
         (SELECT COUNT(*)::int FROM media_assets WHERE event_id = $1 AND is_hidden = TRUE) AS hidden_photos,
         (SELECT COUNT(*)::int FROM media_assets WHERE event_id = $1 AND is_hidden = FALSE AND ai_status = 'done') AS ai_done,
         (SELECT COUNT(*)::int FROM media_assets WHERE event_id = $1 AND is_hidden = FALSE AND ai_status IN ('pending', 'queued', 'processing')) AS ai_pending,
         (SELECT COUNT(*)::int FROM media_assets WHERE event_id = $1 AND is_hidden = FALSE AND ai_status = 'failed') AS ai_failed,
         (SELECT COUNT(*)::int FROM bib_detections WHERE event_id = $1) AS bib_count,
         (SELECT COUNT(*)::int FROM face_embeddings WHERE event_id = $1) AS face_count,
         (SELECT COUNT(*)::int FROM orders WHERE event_id = $1 AND status IN ('paid', 'overpaid')) AS paid_orders,
         (SELECT COALESCE(SUM(total_amount_vnd), 0)::bigint FROM orders WHERE event_id = $1 AND status IN ('paid', 'overpaid')) AS revenue_vnd`,
      [event.id]
    ),
    queryDb(
      `SELECT a.id, a.event_id, a.name, a.location_tag, a.sort_order, a.logo_config, a.created_at,
              (SELECT COUNT(*)::int FROM media_assets ma WHERE ma.album_id = a.id AND ma.is_hidden = FALSE) AS photo_count
       FROM albums a
       WHERE a.event_id = $1
       ORDER BY a.sort_order ASC, a.created_at ASC`,
      [event.id]
    ),
    queryDb<{ checkpoint: string; count: number }>(
      `SELECT checkpoint, COUNT(*)::int AS count
       FROM media_assets
       WHERE event_id = $1 AND is_hidden = FALSE AND checkpoint IS NOT NULL
       GROUP BY checkpoint
       ORDER BY count DESC`,
      [event.id]
    ),
    queryDb<{ key: string }>(
      `SELECT COALESCE(r2_preview_key, r2_thumb_key) AS key
       FROM media_assets
       WHERE event_id = $1 AND is_hidden = FALSE AND r2_preview_key IS NOT NULL
       ORDER BY is_featured DESC, captured_at DESC NULLS LAST, created_at DESC
       LIMIT 1`,
      [event.id]
    ),
  ]);

  const resolvedCoverKey = event.cover_r2_key || coverFallbackRes.rows[0]?.key || null;
  const stats = statsRes.rows[0];

  return NextResponse.json({
    event: {
      ...event,
      cover_preview_url: resolvedCoverKey ? getPublicPreviewUrl(resolvedCoverKey) : null,
      logo_config: attachLogoPublicUrl(normalizeLogoConfig(event.logo_config)),
    },
    stats: {
      visible_photos: stats?.visible_photos ?? 0,
      hidden_photos: stats?.hidden_photos ?? 0,
      ai_done: stats?.ai_done ?? 0,
      ai_pending: stats?.ai_pending ?? 0,
      ai_failed: stats?.ai_failed ?? 0,
      bib_count: stats?.bib_count ?? 0,
      face_count: stats?.face_count ?? 0,
      paid_orders: stats?.paid_orders ?? 0,
      revenue_vnd: Number(stats?.revenue_vnd ?? 0),
    },
    albums: albumsRes.rows.map((al) => ({
      ...al,
      logo_config: al.logo_config ? attachLogoPublicUrl(normalizeLogoConfig(al.logo_config)) : null,
    })),
    checkpoints: checkpointsRes.rows,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật sự kiện không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existingRes = await queryDb(`SELECT * FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (existingRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const current = existingRes.rows[0];
  const d = parsed.data;

  // Đảm bảo nhất quán constraint events_pricing_consistency_check
  const nextPricingMode = d.pricing_mode ?? current.pricing_mode;
  let nextSinglePrice = d.single_photo_price_vnd ?? Number(current.single_photo_price_vnd);
  let nextComboPrice = d.combo_all_price_vnd ?? Number(current.combo_all_price_vnd);

  if (nextPricingMode === "free") {
    nextSinglePrice = 0;
    nextComboPrice = 0;
  } else {
    if (nextSinglePrice <= 0) nextSinglePrice = 39000;
    if (nextComboPrice <= 0) nextComboPrice = 249000;
  }

  const nextCustomDomain =
    d.custom_domain === undefined
      ? current.custom_domain
      : d.custom_domain === "" || d.custom_domain === null
        ? null
        : d.custom_domain;

  try {
    const { rows } = await queryDb(
      `UPDATE events
       SET name = $2,
           sport_type = $3,
           event_date = COALESCE($4::date, event_date),
           location = $5,
           province = $6,
           organizer = $7,
           categories = $8::jsonb,
           status = $9,
           visibility = $10,
           enable_bib_search = $11,
           enable_face_search = $12,
           live_ingest_enabled = $13,
           cover_r2_key = $14,
           custom_domain = $15,
           pricing_mode = $16,
           single_photo_price_vnd = $17,
           combo_all_price_vnd = $18,
           hot_storage_days = $19,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        current.id,
        d.name?.trim() ?? current.name,
        d.sport_type ?? current.sport_type,
        d.event_date ?? null,
        d.location === undefined ? current.location : d.location?.trim() || null,
        d.province === undefined ? current.province : d.province?.trim() || null,
        d.organizer === undefined ? current.organizer : d.organizer?.trim() || null,
        JSON.stringify(d.categories ?? current.categories ?? []),
        d.status ?? current.status,
        d.visibility ?? current.visibility,
        d.enable_bib_search ?? current.enable_bib_search,
        d.enable_face_search ?? current.enable_face_search,
        d.live_ingest_enabled ?? current.live_ingest_enabled,
        d.cover_r2_key === undefined ? current.cover_r2_key : d.cover_r2_key,
        nextCustomDomain,
        nextPricingMode,
        nextSinglePrice,
        nextComboPrice,
        d.hot_storage_days ?? current.hot_storage_days,
      ]
    );

    const updated = rows[0];
    return NextResponse.json({
      event: {
        ...updated,
        cover_preview_url: updated.cover_r2_key ? getPublicPreviewUrl(updated.cover_r2_key) : null,
        logo_config: attachLogoPublicUrl(normalizeLogoConfig(updated.logo_config)),
      },
    });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { error: "Tên miền riêng này đã được sử dụng cho một sự kiện khác." },
        { status: 409 }
      );
    }
    throw err;
  }
}
