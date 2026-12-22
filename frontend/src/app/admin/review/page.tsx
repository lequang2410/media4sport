"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, EyeOff, SkipForward, ArrowLeft } from "lucide-react";

interface ReviewItem {
  detection_id: string;
  asset_id: string;
  bib_number: string;
  confidence: number;
  preview_url: string | null;
}

export default function AdminReviewPage() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [bibInput, setBibInput] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadQueue() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/review");
      const data = await res.json();
      setItems(data.items ?? []);
      setBibInput(data.items?.[0]?.bib_number === "UNREAD" ? "" : data.items?.[0]?.bib_number ?? "");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  const current = items[0];

  async function submitAction(action: "confirm_bib" | "skip_no_bib" | "hide_asset") {
    if (!current) return;
    await fetch("/api/admin/review", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        detection_id: current.detection_id,
        action,
        bib_number: bibInput,
      }),
    });
    const next = items.slice(1);
    setItems(next);
    setBibInput(next[0]?.bib_number === "UNREAD" ? "" : next[0]?.bib_number ?? "");
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-white px-4 py-6 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent">
          <ArrowLeft className="h-3.5 w-3.5" /> Trang chủ
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/events"
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-brand-navy hover:bg-slate-100"
          >
            Quản lý Events
          </Link>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            Còn {items.length} ca needs_review
          </span>
        </div>
      </div>

      <h1 className="mt-4 text-lg font-bold text-brand-navy">
        Admin Duyệt nhanh Bib OCR (needs_review)
      </h1>
      <p className="text-xs text-slate-500">
        Nhập số Bib chính xác và nhấn Enter để duyệt nhanh.
      </p>

      {loading ? (
        <p className="mt-8 text-center text-sm text-slate-500">Đang tải hàng đợi duyệt...</p>
      ) : !current ? (
        <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm text-emerald-800">
          🎉 Tuyệt vời! Không còn ảnh nào trong hàng đợi needs_review.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {current.preview_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.preview_url}
                alt="Preview needs_review"
                className="max-h-96 w-full object-contain"
              />
            ) : (
              <div className="p-12 text-center text-xs text-slate-400">Không có ảnh preview</div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>OCR dự đoán: <strong>{current.bib_number}</strong></span>
            <span>Confidence: <strong>{(current.confidence * 100).toFixed(1)}%</strong></span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAction("confirm_bib");
            }}
            className="flex gap-2"
          >
            <input
              autoFocus
              value={bibInput}
              onChange={(e) => setBibInput(e.target.value.toUpperCase())}
              placeholder="Nhập số Bib chuẩn (VD: 1042)..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base font-bold tracking-wider"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Check className="h-4 w-4" /> Xác nhận
            </button>
          </form>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => submitAction("skip_no_bib")}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <SkipForward className="h-3.5 w-3.5" /> Không có Bib (Bỏ qua)
            </button>
            <button
              type="button"
              onClick={() => submitAction("hide_asset")}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <EyeOff className="h-3.5 w-3.5" /> Ẩn ảnh lỗi/nhòe
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
