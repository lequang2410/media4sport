"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

function TakedownForm() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const [assetId, setAssetId] = useState("");
  const [reason, setReason] = useState("self_opt_out");
  const [actionRequested, setActionRequested] = useState("hide");
  const [contact, setContact] = useState("");
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    requestId?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const presetAssetId = searchParams.get("asset_id");
    if (presetAssetId) {
      setAssetId(presetAssetId);
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg =
          data.error ?? "Không thể gửi yêu cầu. Vui lòng kiểm tra lại Mã ảnh (UUID).";
        setResult({ ok: false, message: errMsg });
        toast.error(errMsg);
      } else {
        setResult({
          ok: true,
          message: data.message ?? "Đã tiếp nhận yêu cầu gỡ ảnh của bạn.",
          requestId: data.request_id,
        });
        toast.success("Đã gửi yêu cầu gỡ ảnh thành công!");
        setAssetId("");
        setNotes("");
      }
    } catch {
      const errMsg = "Lỗi kết nối máy chủ. Vui lòng thử lại sau.";
      setResult({ ok: false, message: errMsg });
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  }

  async function copyRequestId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      toast.success("Đã sao chép mã yêu cầu");
    } catch {
      toast.error("Không thể sao chép tự động");
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7fa] px-4 py-6 sm:py-10">
      <main className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        {/* Top bar */}
        <div className="border-b border-slate-100 bg-gradient-to-br from-brand-navy to-slate-900 px-6 py-6 text-white">
          <Link
            href="/"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100 transition hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Media4Sport
          </Link>

          <div className="mt-4 flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">
                Yêu cầu Gỡ / Làm mờ Ảnh
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-200/90">
                Cổng bảo vệ quyền riêng tư theo <strong>Nghị định 13/2023/NĐ-CP</strong> — không yêu cầu đăng nhập tài khoản.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-slate-100">
              <Clock className="h-4 w-4 shrink-0 text-amber-300" />
              <span>Ảnh nhạy cảm / trẻ em: ưu tiên 2–4 giờ</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-slate-100">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              <span>Yêu cầu thông thường: tối đa 24 giờ</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label htmlFor="takedown-asset-id" className="block text-xs font-bold text-slate-700">
              Mã ảnh (Asset UUID) *
            </label>
            <input
              id="takedown-asset-id"
              required
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              placeholder="VD: 550e8400-e29b-41d4-a716-446655440000"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Mẹo: Nhấn vào biểu tượng xem ảnh lớn trên trang sự kiện và chọn &ldquo;Yêu cầu gỡ ảnh&rdquo; để tự điền mã ảnh.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="takedown-reason" className="block text-xs font-bold text-slate-700">
                Lý do yêu cầu *
              </label>
              <select
                id="takedown-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
              >
                <option value="self_opt_out">Tôi là người trong ảnh và không muốn công khai</option>
                <option value="sensitive_content">Ảnh nhạy cảm / sự cố trang phục</option>
                <option value="minor_protection">Bảo vệ hình ảnh trẻ vị thành niên</option>
                <option value="other">Lý do khác</option>
              </select>
            </div>

            <div>
              <label htmlFor="takedown-action" className="block text-xs font-bold text-slate-700">
                Hình thức xử lý *
              </label>
              <select
                id="takedown-action"
                value={actionRequested}
                onChange={(e) => setActionRequested(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
              >
                <option value="hide">Gỡ hoàn toàn khỏi hệ thống</option>
                <option value="blur_face">Làm mờ khuôn mặt</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="takedown-contact" className="block text-xs font-bold text-slate-700">
              Email hoặc Số điện thoại nhận thông báo kết quả *
            </label>
            <input
              id="takedown-contact"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="email@example.com hoặc 09xx..."
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="takedown-notes" className="block text-xs font-bold text-slate-700">
              Ghi chú thêm (tùy chọn)
            </label>
            <textarea
              id="takedown-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mô tả vị trí người cần làm mờ hoặc thông tin hỗ trợ xác minh nhanh..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-navy py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-blue disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {submitting ? "Đang gửi yêu cầu..." : "Gửi yêu cầu gỡ / làm mờ ảnh"}
          </button>

          {result && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs ${
                result.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : "border-red-200 bg-red-50 text-red-950"
              }`}
            >
              {result.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              )}
              <div className="flex-1 space-y-1.5">
                <p className="font-semibold leading-relaxed">{result.message}</p>
                {result.requestId && (
                  <button
                    type="button"
                    onClick={() => copyRequestId(result.requestId!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800 shadow-xs ring-1 ring-emerald-200 hover:bg-emerald-100/50"
                  >
                    Mã yêu cầu: {result.requestId} <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}

export default function TakedownPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4f7fa] text-xs text-slate-500">
          Đang tải cổng yêu cầu gỡ ảnh...
        </div>
      }
    >
      <TakedownForm />
    </Suspense>
  );
}
