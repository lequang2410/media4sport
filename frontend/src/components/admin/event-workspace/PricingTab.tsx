"use client";

import { useState } from "react";
import { Gift, Save, Tag } from "lucide-react";
import type { EventDetailModel } from "./types";

export default function PricingTab({
  event,
  onSaved,
}: {
  event: EventDetailModel;
  onSaved: () => Promise<void>;
}) {
  const [pricingMode, setPricingMode] = useState<"paid" | "free">(event.pricing_mode);
  const [singlePrice, setSinglePrice] = useState(
    String(event.single_photo_price_vnd > 0 ? event.single_photo_price_vnd : 39000)
  );
  const [comboPrice, setComboPrice] = useState(
    String(event.combo_all_price_vnd > 0 ? event.combo_all_price_vnd : 249000)
  );
  const [hotStorageDays, setHotStorageDays] = useState(String(event.hot_storage_days || 60));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pricing_mode: pricingMode,
          single_photo_price_vnd: pricingMode === "free" ? 0 : Number(singlePrice),
          combo_all_price_vnd: pricingMode === "free" ? 0 : Number(comboPrice),
          hot_storage_days: Number(hotStorageDays),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể lưu cấu hình kinh doanh" });
        return;
      }
      setMsg({ type: "ok", text: "Đã cập nhật cấu hình kinh doanh & vòng đời lưu trữ nóng R2." });
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
      <div>
        <h3 className="text-base font-bold text-slate-900">Mô hình kinh doanh sự kiện</h3>
        <p className="text-xs text-slate-500">
          Chuyển đổi linh hoạt giữa bán lẻ/Combo qua VietQR hoặc tặng miễn phí 0đ cho VĐV.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setPricingMode("paid")}
          className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
            pricingMode === "paid"
              ? "border-brand-navy bg-blue-50/40 shadow-xs"
              : "border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Tag className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <div className="text-sm font-bold text-brand-navy">Sự kiện Thu phí (Paid — VietQR)</div>
            <p className="mt-1 text-xs text-slate-600">
              VĐV xem ảnh có Tiled Watermark, thanh toán tự động qua VietQR (PayOS/SePay) và tải ảnh gốc trong &lt; 5 giây.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPricingMode("free")}
          className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
            pricingMode === "free"
              ? "border-emerald-600 bg-emerald-50/70 shadow-xs"
              : "border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <div className="text-sm font-bold text-emerald-900">Sự kiện Miễn phí (Free — 0đ)</div>
            <p className="mt-1 text-xs text-emerald-800/80">
              Dành cho giải do BTC/nhà tài trợ chi trả. Tự cấp quyền tải tức thì; có thể bật đóng Logo tài trợ trên ảnh tải về.
            </p>
          </div>
        </button>
      </div>

      {pricingMode === "paid" ? (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Định giá Ảnh lẻ (VNĐ) *
            </label>
            <input
              type="number"
              required
              min={1000}
              step={1000}
              value={singlePrice}
              onChange={(e) => setSinglePrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Định giá Combo trọn bộ (VNĐ) *
            </label>
            <input
              type="number"
              required
              min={1000}
              step={1000}
              value={comboPrice}
              onChange={(e) => setComboPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Hệ thống tự động áp trần giá Combo nếu tổng tiền ảnh lẻ ≥ giá Combo.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          Chế độ Miễn phí đang được chọn: giá ảnh lẻ &amp; Combo tự động đặt là <strong>0đ</strong>. Khuyến nghị cấu hình thêm{" "}
          <strong>Logo nhà tài trợ (Sub-tab Cấu hình Logo)</strong> để gắn thương hiệu lên ảnh tải về.
        </div>
      )}

      <div className="max-w-xs">
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Thời gian lưu nóng trên Cloudflare R2 (ngày)
        </label>
        <input
          type="number"
          min={7}
          max={365}
          value={hotStorageDays}
          onChange={(e) => setHotStorageDays(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <p className="mt-1 text-[11px] text-slate-500">
          Sau số ngày này, file gốc sẽ đủ điều kiện chuyển sang NAS Cold Archive (WBS 6.2).
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Đang lưu..." : "Lưu cấu hình kinh doanh"}
        </button>
      </div>
    </form>
  );
}
