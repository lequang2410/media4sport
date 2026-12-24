import { NextResponse } from "next/server";
import { z } from "zod";
import { getDbPool } from "@/lib/db";
import { logger } from "@/lib/logger";

const workerResultSchema = z.object({
  asset_id: z.string().uuid(),
  event_id: z.string().uuid(),
  status: z.enum(["done", "failed"]),
  error_message: z.string().optional(),
  replace_bibs: z.boolean().default(true),
  replace_faces: z.boolean().default(true),
  bib_detections: z
    .array(
      z.object({
        bib_number: z.string().min(1).max(32),
        bbox: z.record(z.number()),
        confidence: z.number().min(0).max(1),
        needs_review: z.boolean(),
      })
    )
    .default([]),
  face_embeddings: z
    .array(
      z.object({
        bbox: z.record(z.number()),
        embedding: z.array(z.number()).length(512),
        confidence: z.number().min(0).max(1),
        needs_review: z.boolean().default(false),
      })
    )
    .default([]),
});

export async function POST(request: Request) {
  const expectedToken = process.env.WORKER_AUTH_TOKEN;
  const authHeader = request.headers.get("authorization");
  if (!expectedToken || authHeader !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: "Unauthorized worker" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = workerResultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid worker payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const d = parsed.data;
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (d.status === "failed") {
      await client.query(
        `UPDATE media_assets SET ai_status = 'failed', ai_error_message = $1, updated_at = NOW() WHERE id = $2`,
        [d.error_message ?? "Unknown AI error", d.asset_id]
      );
      await client.query("COMMIT");
      return NextResponse.json({ ok: true, status: "failed" });
    }

    // Xóa detection cũ nếu chạy lại (hỗ trợ ghi đè riêng Bib hoặc riêng Face)
    if (d.replace_bibs) {
      await client.query(`DELETE FROM bib_detections WHERE asset_id = $1`, [d.asset_id]);
      for (const bib of d.bib_detections) {
        await client.query(
          `INSERT INTO bib_detections (asset_id, event_id, bib_number, bbox, confidence, needs_review)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
          [d.asset_id, d.event_id, bib.bib_number, JSON.stringify(bib.bbox), bib.confidence, bib.needs_review]
        );
      }
    }

    if (d.replace_faces) {
      await client.query(`DELETE FROM face_embeddings WHERE asset_id = $1`, [d.asset_id]);
      for (const face of d.face_embeddings) {
        const vectorLiteral = `[${face.embedding.join(",")}]`;
        await client.query(
          `INSERT INTO face_embeddings (asset_id, event_id, bbox, embedding, confidence, needs_review)
           VALUES ($1, $2, $3::jsonb, $4::vector, $5, $6)`,
          [d.asset_id, d.event_id, JSON.stringify(face.bbox), vectorLiteral, face.confidence, face.needs_review]
        );
      }
    }

    await client.query(
      `UPDATE media_assets SET ai_status = 'done', ai_error_message = NULL, updated_at = NOW() WHERE id = $1`,
      [d.asset_id]
    );

    await client.query("COMMIT");
    logger.info("AI results indexed", {
      asset_id: d.asset_id,
      bibs: d.bib_detections.length,
      faces: d.face_embeddings.length,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
