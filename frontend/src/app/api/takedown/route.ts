import { NextResponse } from "next/server";
import { z } from "zod";
import { queryDb } from "@/lib/db";
import { sendOpsAlert } from "@/lib/alerts";

const takedownSchema = z.object({
  asset_id: z.string().uuid(),
  reason_code: z.enum(["self_opt_out", "sensitive_content", "minor_protection", "other"]),
  action_requested: z.enum(["hide", "blur_face"]).default("hide"),
  requester_contact: z.string().min(5).max(120),
  notes: z.string().max(1000).optional(),
});

/**
 * Cổng yêu cầu gỡ/làm mờ ảnh công khai theo Nghị định 13/2023/NĐ-CP (không yêu cầu đăng nhập).
 */
export async function POST(request: Request) {
  const body = await request.json();
  const parsed = takedownSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Thông tin yêu cầu gỡ ảnh chưa hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { rows } = await queryDb(
    `INSERT INTO takedown_requests (asset_id, reason_code, action_requested, requester_contact, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, status, created_at`,
    [d.asset_id, d.reason_code, d.action_requested, d.requester_contact, d.notes ?? null]
  );

  const urgent = d.reason_code === "sensitive_content" || d.reason_code === "minor_protection";
  await sendOpsAlert(
    `${urgent ? "🔴 KHẨN (2-4h)" : "🟡 SLA 24h"} Yêu cầu gỡ ảnh #${rows[0].id}\nAsset: ${d.asset_id}\nLý do: ${d.reason_code}\nLiên hệ: ${d.requester_contact}`
  );

  return NextResponse.json(
    {
      ok: true,
      request_id: rows[0].id,
      sla_hours: urgent ? 4 : 24,
      message: "Đã tiếp nhận yêu cầu gỡ ảnh. Đội ngũ Media4Sport sẽ xử lý theo SLA cam kết.",
    },
    { status: 201 }
  );
}
