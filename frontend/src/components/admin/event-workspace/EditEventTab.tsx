"use client";

import { useState } from "react";
import { Image as ImageIcon, Save, Upload } from "lucide-react";
import type { EventDetailModel } from "./types";

export default function EditEventTab({
  event,
  onSaved,
}: {
  event: EventDetailModel;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(event.name);
  const [sportType, setSportType] = useState(event.sport_type);
  const [eventDate, setEventDate] = useState(String(event.event_date).slice(0, 10));
  const [province, setProvince] = useState(event.province || "");
  const [location, setLocation] = useState(event.location || "");
  const [organizer, setOrganizer] = useState(event.organizer || "");
  const [categories, setCategories] = useState((event.categories || []).join(", "));
  const [status, setStatus] = useState(event.status);
  const [visibility, setVisibility] = useState(event.visibility);
  const [enableBibSearch, setEnableBibSearch] = useState(event.enable_bib_search);
  const [enableFaceSearch, setEnableFaceSearch] = useState(event.enable_face_search);
  const [liveIngestEnabled, setLiveIngestEnabled] = useState(event.live_ingest_enabled);

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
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
          name: name.trim(),
          sport_type: sportType,
          event_date: eventDate,
          province: province.trim() || null,
          location: location.trim() || null,
          organizer: organizer.trim() || null,
          categories: categories
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          status,
          visibility,
          enable_bib_search: enableBibSearch,
          enable_face_search: enableFaceSearch,
          live_ingest_enabled: liveIngestEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Lưu thất bại" });
        return;
      }
      setMsg({ type: "ok", text: "Đã lưu thông tin sự kiện & cấu hình AI." });
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/cover`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể tải ảnh bìa" });
        return;
      }
      setMsg({ type: "ok", text: "Đã cập nhật ảnh bìa sự kiện." });
      await onSaved();
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
      {/* Ảnh bìa */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div className="h-28 w-48 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          {event.cover_preview_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.cover_preview_url}
              alt={event.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <ImageIcon className="h-6 w-6" />
            </div>
          )}
        </div>
        <div className="space-y-2">
          <div className="text-sm font-bold text-slate-900">Ảnh bìa sự kiện (Cover Banner)</div>
          <p className="text-xs text-slate-500">
            Khuyến nghị tỷ lệ 16:9 (1600×900px). Tự động nén WebP lên Public CDN.
          </p>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-brand-navy hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            {uploadingCover ? "Đang tải ảnh bìa..." : "Tải ảnh bìa mới"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleCoverUpload}
              disabled={uploadingCover}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Thông tin chung */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Tên sự kiện *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Môn thể thao</label>
          <select
            value={sportType}
            onChange={(e) => setSportType(e.target.value as EventDetailModel["sport_type"])}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="pickleball">Pickleball</option>
            <option value="running">Chạy bộ (Running)</option>
            <option value="trail">Trail</option>
            <option value="hyrox">Hyrox</option>
            <option value="triathlon">Triathlon</option>
            <option value="motorsport">Motorsport</option>
            <option value="other">Khác</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Ngày diễn ra *</label>
          <input
            type="date"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Tỉnh / Thành phố</label>
          <input
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            placeholder="VD: Đà Nẵng"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Địa điểm chi tiết</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Đơn vị tổ chức (BTC)</label>
          <input
            value={organizer}
            onChange={(e) => setOrganizer(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Hạng mục / Cự ly (ngăn cách bằng dấu phẩy)
          </label>
          <input
            value={categories}
            onChange={(e) => setCategories(e.target.value)}
            placeholder="VD: 5KM, 10KM, 21KM, 42KM hoặc Đôi Nam, Đôi Nữ"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Trạng thái, Hiển thị & AI */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Trạng thái phát hành</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as EventDetailModel["status"])}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="published">Công khai (Published)</option>
            <option value="draft">Nháp (Draft — ẩn với VĐV)</option>
            <option value="archived">Lưu trữ (Archived)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Hiển thị trên trang chủ công khai
          </label>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as EventDetailModel["visibility"])}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="public">Công khai (Hiển thị trên danh sách trang chủ)</option>
            <option value="unlisted">Ẩn danh sách (Unlisted — chỉ truy cập bằng link/tên miền)</option>
          </select>
        </div>

        <div className="space-y-2.5 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={enableFaceSearch}
              onChange={(e) => setEnableFaceSearch(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-navy"
            />
            Bật tìm kiếm bằng Khuôn mặt (Selfie AI — InsightFace 512-dim)
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={enableBibSearch}
              onChange={(e) => setEnableBibSearch(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-navy"
            />
            Bật tìm kiếm bằng Số Bib (Tắt cho Pickleball/sự kiện không đeo Bib để tăng tốc AI 2.5×)
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={liveIngestEnabled}
              onChange={(e) => setLiveIngestEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-red-600"
            />
            Bật Chế độ Trực tiếp (LIVE Mode — tự động quét nguồn mới &amp; ưu tiên hiển thị ảnh tức thời)
          </label>
        </div>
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
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}
