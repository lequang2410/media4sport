import crypto from "crypto";
import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/queue";
import { getPublicPreviewUrl } from "@/lib/r2";

export const maxDuration = 10;

function resolveSelfieEndpoint(): string {
  const raw = (process.env.SELFIE_SERVICE_URL ?? "http://localhost:8081/embed-selfie").trim();
  if (raw.endsWith("/embed-selfie")) return raw;
  return `${raw.replace(/\/+$/, "")}/embed-selfie`;
}

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const ipHash = crypto.createHash("sha256").update(ip).digest("hex");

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

    const form = await request.formData();
    const eventId = String(form.get("event_id") ?? "");
    const consent = String(form.get("consent_accepted") ?? "") === "true";
    const file = form.get("file");

    if (!consent) {
      return NextResponse.json(
        { error: "Bắt buộc đồng ý xử lý dữ liệu khuôn mặt tạm thời theo Nghị định 13/2023/NĐ-CP." },
        { status: 400 }
      );
    }
    if (!eventId || !(file instanceof File)) {
      return NextResponse.json({ error: "Thiếu event_id hoặc file ảnh Selfie." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ảnh Selfie không hợp lệ hoặc vượt quá 8 MB. Vui lòng chọn ảnh nhỏ hơn." },
        { status: 400 }
      );
    }

    const start = Date.now();
    const imageBuffer = Buffer.from(await file.arrayBuffer());

    // Gọi Selfie Embedding Service trên RAM (không lưu ổ cứng — Nghị định 13)
    const selfieServiceUrl = resolveSelfieEndpoint();
    let embedRes: Response;
    try {
      embedRes = await fetch(selfieServiceUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          ...(process.env.WORKER_AUTH_TOKEN
            ? { Authorization: `Bearer ${process.env.WORKER_AUTH_TOKEN}` }
            : {}),
        },
        body: imageBuffer,
        signal: AbortSignal.timeout(8500),
      });
    } catch (fetchErr) {
      console.error("[selfie-upload] Failed to reach Selfie Service:", fetchErr);
      return NextResponse.json(
        {
          error:
            "Dịch vụ AI nhận diện khuôn mặt đang tạm nghỉ hoặc mất kết nối Tunnel. Bạn vẫn có thể tìm ảnh bằng Số Bib hoặc thử lại sau giây lát.",
        },
        { status: 503 }
      );
    }

    const rawEmbedBody = await embedRes.text();
    if (!embedRes.ok) {
      return NextResponse.json(
        {
          error:
            embedRes.status === 422
              ? "Không phát hiện được khuôn mặt rõ nét trong ảnh Selfie. Vui lòng chụp chính diện, đủ sáng."
              : "Không thể trích xuất đặc trưng khuôn mặt từ ảnh Selfie.",
          detail: rawEmbedBody.slice(0, 300),
        },
        { status: embedRes.status === 422 ? 422 : 502 }
      );
    }

    let parsedEmbed: { embedding?: number[] } = {};
    try {
      parsedEmbed = rawEmbedBody ? JSON.parse(rawEmbedBody) : {};
    } catch {
      return NextResponse.json(
        { error: "Phản hồi từ dịch vụ AI không hợp lệ." },
        { status: 502 }
      );
    }

    const embedding = parsedEmbed.embedding;
    if (!Array.isArray(embedding) || embedding.length !== 512) {
      return NextResponse.json(
        { error: "Vector khuôn mặt trả về không đúng định dạng 512 chiều." },
        { status: 502 }
      );
    }

    await queryDb(
      `INSERT INTO biometric_consent_logs (event_id, consent_version, ip_hash) VALUES ($1, 'v1.0', $2)`,
      [eventId, ipHash]
    );

    const vectorLiteral = `[${embedding.join(",")}]`;
    const { rows } = await queryDb(
      `SELECT DISTINCT ON (ma.id)
              ma.id AS asset_id, ma.r2_preview_key, ma.r2_thumb_key, ma.width, ma.height,
              (1 - (fe.embedding <=> $2::vector)) AS similarity
       FROM face_embeddings fe
       JOIN media_assets ma ON ma.id = fe.asset_id
       WHERE fe.event_id = $1
         AND ma.is_hidden = FALSE
         AND ma.r2_preview_key IS NOT NULL
         AND (fe.embedding <=> $2::vector) <= 0.65
       ORDER BY ma.id, (fe.embedding <=> $2::vector) ASC
       LIMIT 150`,
      [eventId, vectorLiteral]
    );

    const sorted = rows
      .map((r) => ({
        id: r.asset_id,
        preview_url: getPublicPreviewUrl(r.r2_preview_key),
        thumb_url: r.r2_thumb_key
          ? getPublicPreviewUrl(r.r2_thumb_key)
          : getPublicPreviewUrl(r.r2_preview_key),
        similarity: Number(Number(r.similarity).toFixed(4)),
      }))
      .sort((a, b) => b.similarity - a.similarity);

    return NextResponse.json({
      latency_ms: Date.now() - start,
      photos: sorted.filter((p) => p.similarity >= 0.42),
      possible_matches: sorted.filter((p) => p.similarity >= 0.35 && p.similarity < 0.42),
    });
  } catch (err) {
    console.error("[selfie-upload] Unexpected error:", err);
    return NextResponse.json(
      { error: "Đã xảy ra lỗi nội bộ khi tìm kiếm khuôn mặt. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
