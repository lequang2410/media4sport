import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/queue";
import { getPublicPreviewUrl } from "@/lib/r2";

const faceSearchSchema = z.object({
  event_id: z.string().uuid(),
  consent_accepted: z.literal(true, {
    errorMap: () => ({
      message: "Bắt buộc đồng ý xử lý dữ liệu khuôn mặt tạm thời theo Nghị định 13/2023/NĐ-CP.",
    }),
  }),
  embedding: z.array(z.number()).length(512),
});

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = crypto.createHash("sha256").update(ip).digest("hex");

  // 1. Rate Limiting chống quét danh tính (10 lượt / phút)
  const rl = await checkRateLimit({
    key: `face_search:${ipHash}`,
    limit: 10,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút." },
      { status: 429 }
    );
  }

  const body = await request.json();
  const parsed = faceSearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid face search payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { event_id, embedding } = parsed.data;
  const start = Date.now();

  // 2. Ghi nhận dấu vết đồng thuận Nghị định 13 (KHÔNG lưu ảnh hay vector selfie)
  await queryDb(
    `INSERT INTO biometric_consent_logs (event_id, consent_version, ip_hash) VALUES ($1, 'v1.0', $2)`,
    [event_id, ipHash]
  );

  // 3. Truy vấn pgvector HNSW Cosine Distance lọc cô lập theo event_id (< 1.5s SLA)
  const vectorLiteral = `[${embedding.join(",")}]`;
  const { rows } = await queryDb(
    `SELECT DISTINCT ON (ma.id)
            ma.id AS asset_id, ma.r2_preview_key, ma.width, ma.height, ma.captured_at,
            (1 - (fe.embedding <=> $2::vector)) AS similarity
     FROM face_embeddings fe
     JOIN media_assets ma ON ma.id = fe.asset_id
     WHERE fe.event_id = $1
       AND ma.is_hidden = FALSE
       AND ma.r2_preview_key IS NOT NULL
       AND (fe.embedding <=> $2::vector) <= 0.65
     ORDER BY ma.id, (fe.embedding <=> $2::vector) ASC
     LIMIT 150`,
    [event_id, vectorLiteral]
  );

  const sorted = rows
    .map((r) => ({
      asset_id: r.asset_id,
      preview_url: getPublicPreviewUrl(r.r2_preview_key),
      width: r.width,
      height: r.height,
      captured_at: r.captured_at,
      similarity: Number(Number(r.similarity).toFixed(4)),
    }))
    .sort((a, b) => b.similarity - a.similarity);

  return NextResponse.json({
    latency_ms: Date.now() - start,
    primary_matches: sorted.filter((p) => p.similarity >= 0.42),
    possible_matches: sorted.filter((p) => p.similarity >= 0.35 && p.similarity < 0.42),
    privacy_notice: "Dữ liệu khuôn mặt tìm kiếm chỉ xử lý tức thời và không được lưu trữ.",
  });
}
