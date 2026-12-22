"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldAlert, CheckCircle2, ArrowLeft } from "lucide-react";

export default function TakedownPage() {
  const [assetId, setAssetId] = useState("");
  const [reason, setReason] = useState("self_opt_out");
  const [actionRequested, setActionRequested] = useState("hide");
  const [contact, setContact] = useState("");
  const [notes, setNotes] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/takedown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_id: assetId.trim(),
          reason_code: reason,
          action_requested: actionRequested,
          requester_contact: contact.trim(),
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error ?? "Không thể gửi yêu cầu. Vui lòng kiểm tra lại Mã ảnh.");
      } else {
        setStatusMsg(`✅ ${data.message} (Mã yêu cầu: ${data.request_id})`);
        setAssetId("");
        setNotes("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-white px-4 py-6 shadow-sm">
      <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent">
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Media4Sport
      </Link>

      <div className="mt-4 flex items-center gap-2 text-brand-navy">
        <ShieldAlert className="h-5 w-5 text-brand-amber" />
        <h1 className="text-lg font-bold">Yêu cầu Gỡ / Làm mờ Ảnh (Nghị định 13)</h1>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Không cần đăng nhập. Yêu cầu ảnh nhạy cảm/trẻ em được ưu tiên xử lý trong 2–4 giờ; yêu cầu thông thường tối đa 24 giờ.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Mã ảnh (Asset UUID) *</label>
          <input
            required
            value={assetId}
            onChange={(e) => setAssetId(e.target.value)}
            placeholder="VD: 550e8400-e29b-41d4-a716-446655440000"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Lý do yêu cầu *</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="self_opt_out">Tôi là người trong ảnh và không muốn công khai</option>
            <option value="sensitive_content">Ảnh nhạy cảm / sự cố trang phục</option>
            <option value="minor_protection">Bảo vệ hình ảnh trẻ vị thành niên</option>
            <option value="other">Lý do khác</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Hình thức xử lý *</label>
          <select
            value={actionRequested}
            onChange={(e) => setActionRequested(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="hide">Gỡ hoàn toàn khỏi hệ thống</option>
            <option value="blur_face">Làm mờ khuôn mặt</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Email hoặc Số điện thoại nhận thông báo *</label>
          <input
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="email@example.com hoặc 09xx..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Ghi chú thêm (tùy chọn)</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-navy py-2.5 text-sm font-semibold text-white hover:bg-brand-blue disabled:opacity-60"
        >
          {submitting ? "Đang gửi yêu cầu..." : "Gửi yêu cầu gỡ ảnh"}
        </button>
      </form>

      {statusMsg && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}
    </main>
  );
}
