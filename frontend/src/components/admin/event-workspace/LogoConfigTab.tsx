"use client";

import { useState } from "react";
import { Image as ImageIcon, RotateCcw, Save, Upload } from "lucide-react";
import type { LogoConfig } from "@/lib/logo-config";
import type { AlbumModel, EventDetailModel } from "./types";

const POSITIONS: Array<{
  v: "top" | "bottom";
  h: "left" | "center" | "right";
  label: string;
}> = [
  { v: "top", h: "left", label: "Trên • Trái" },
  { v: "top", h: "center", label: "Trên • Giữa" },
  { v: "top", h: "right", label: "Trên • Phải" },
  { v: "bottom", h: "left", label: "Dưới • Trái" },
  { v: "bottom", h: "center", label: "Dưới • Giữa" },
  { v: "bottom", h: "right", label: "Dưới • Phải" },
];

export default function LogoConfigTab({
  event,
  albums,
  onSaved,
}: {
  event: EventDetailModel;
  albums: AlbumModel[];
  onSaved: () => Promise<void>;
}) {
  const [targetAlbumId, setTargetAlbumId] = useState<string>("");
  const activeInitial =
    (targetAlbumId
      ? albums.find((a) => a.id === targetAlbumId)?.logo_config
      : event.logo_config) ?? event.logo_config;

  const [config, setConfig] = useState<LogoConfig>({
    logo_r2_key: activeInitial.logo_r2_key,
    vertical_align: activeInitial.vertical_align,
    horizontal_align: activeInitial.horizontal_align,
    margin_x_px: activeInitial.margin_x_px,
    margin_y_px: activeInitial.margin_y_px,
    scale_pct: activeInitial.scale_pct,
    opacity: activeInitial.opacity,
    apply_on_preview: activeInitial.apply_on_preview,
    apply_on_download: activeInitial.apply_on_download,
  });
  const [logoUrl, setLogoUrl] = useState<string | null>(activeInitial.logo_url);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  function handleScopeChange(albumId: string) {
    setTargetAlbumId(albumId);
    setMsg(null);
    const src =
      (albumId ? albums.find((a) => a.id === albumId)?.logo_config : event.logo_config) ??
      event.logo_config;
    setConfig({
      logo_r2_key: src.logo_r2_key,
      vertical_align: src.vertical_align,
      horizontal_align: src.horizontal_align,
      margin_x_px: src.margin_x_px,
      margin_y_px: src.margin_y_px,
      scale_pct: src.scale_pct,
      opacity: src.opacity,
      apply_on_preview: src.apply_on_preview,
      apply_on_download: src.apply_on_download,
    });
    setLogoUrl(src.logo_url);
  }

  async function handleUploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (targetAlbumId) fd.append("album_id", targetAlbumId);
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/logo`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Tải logo thất bại" });
        return;
      }
      setConfig((prev) => ({ ...prev, logo_r2_key: data.logo_r2_key }));
      setLogoUrl(data.logo_url);
      setMsg({ type: "ok", text: "Đã tải lên file logo PNG trong suốt." });
      await onSaved();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/logo`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          album_id: targetAlbumId || null,
          logo_config: config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Lưu cấu hình logo thất bại" });
        return;
      }
      setMsg({ type: "ok", text: "Đã lưu cấu hình Logo BTC / Nhà tài trợ." });
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  async function handleClearAlbumOverride() {
    if (!targetAlbumId) return;
    setSaving(true);
    try {
      await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/logo`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ album_id: targetAlbumId, clear_override: true }),
      });
      setMsg({ type: "ok", text: "Đã xóa override — album con kế thừa logo của sự kiện." });
      await onSaved();
      handleScopeChange("");
    } finally {
      setSaving(false);
    }
  }

  // Tính style mô phỏng chính xác theo tỷ lệ khung 1280px cho Live Preview ngang & dọc
  function getPreviewLogoStyle(frameW: number, frameH: number): React.CSSProperties {
    const longSide = Math.max(frameW, frameH);
    const shortSide = Math.min(frameW, frameH);
    const ratio = longSide / 1280;
    const mx = Math.round(config.margin_x_px * ratio);
    const my = Math.round(config.margin_y_px * ratio);
    const boxSize = Math.max(16, Math.round(shortSide * (config.scale_pct / 100)));

    const style: React.CSSProperties = {
      position: "absolute",
      maxWidth: `${boxSize}px`,
      maxHeight: `${boxSize}px`,
      opacity: config.opacity,
      pointerEvents: "none",
    };

    if (config.vertical_align === "top") style.top = `${my}px`;
    else style.bottom = `${my}px`;

    if (config.horizontal_align === "left") style.left = `${mx}px`;
    else if (config.horizontal_align === "right") style.right = `${mx}px`;
    else {
      style.left = "50%";
      style.transform = "translateX(-50%)";
    }
    return style;
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Cột trái: Cấu hình */}
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Cấu hình Logo BTC / Nhà tài trợ (6 vị trí)
            </h3>
            <p className="text-xs text-slate-500">
              Định vị 6 góc (Trên/Dưới × Trái/Giữa/Phải), căn lề px và chọn đóng lên Preview/Download.
            </p>
          </div>
        </div>

        {/* Scope selector: Event hoặc Album con */}
        {albums.length > 0 && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Phạm vi áp dụng
            </label>
            <div className="flex gap-2">
              <select
                value={targetAlbumId}
                onChange={(e) => handleScopeChange(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="">Toàn bộ sự kiện (Mặc định)</option>
                {albums.map((al) => (
                  <option key={al.id} value={al.id}>
                    Override riêng Album: {al.name}
                    {al.logo_config?.logo_r2_key ? " (đang có logo riêng)" : ""}
                  </option>
                ))}
              </select>
              {targetAlbumId && (
                <button
                  type="button"
                  onClick={handleClearAlbumOverride}
                  title="Quay lại kế thừa logo sự kiện"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Kế thừa
                </button>
              )}
            </div>
          </div>
        )}

        {/* Upload file logo */}
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,transparent_0%_50%)] bg-[length:12px_12px] p-1.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Brand logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <ImageIcon className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-800">File Logo (PNG/WebP nền trong suốt)</div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blue">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Đang tải lên..." : logoUrl ? "Đổi file logo" : "Tải lên Logo"}
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml,image/jpeg"
                  onChange={handleUploadLogo}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              {config.logo_r2_key && (
                <button
                  type="button"
                  onClick={() => {
                    setConfig((p) => ({ ...p, logo_r2_key: null }));
                    setLogoUrl(null);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                >
                  Gỡ logo
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 6 vị trí */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Chọn vị trí đóng Logo (6 vị trí)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {POSITIONS.map((pos) => {
              const active =
                config.vertical_align === pos.v && config.horizontal_align === pos.h;
              return (
                <button
                  key={`${pos.v}-${pos.h}`}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      vertical_align: pos.v,
                      horizontal_align: pos.h,
                    }))
                  }
                  className={`rounded-xl border-2 px-2.5 py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-brand-navy bg-brand-navy text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {pos.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders căn lề px, tỷ lệ & độ mờ */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Khoảng cách lề ngang (X)</span>
              <span className="font-mono text-brand-navy">{config.margin_x_px} px</span>
            </label>
            <input
              type="range"
              min={0}
              max={200}
              value={config.margin_x_px}
              onChange={(e) => setConfig((p) => ({ ...p, margin_x_px: Number(e.target.value) }))}
              className="mt-1.5 w-full accent-brand-navy"
            />
          </div>
          <div>
            <label className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Khoảng cách lề dọc (Y)</span>
              <span className="font-mono text-brand-navy">{config.margin_y_px} px</span>
            </label>
            <input
              type="range"
              min={0}
              max={200}
              value={config.margin_y_px}
              onChange={(e) => setConfig((p) => ({ ...p, margin_y_px: Number(e.target.value) }))}
              className="mt-1.5 w-full accent-brand-navy"
            />
          </div>
          <div>
            <label className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Kích thước (% cạnh ngắn)</span>
              <span className="font-mono text-brand-navy">{config.scale_pct}%</span>
            </label>
            <input
              type="range"
              min={4}
              max={40}
              value={config.scale_pct}
              onChange={(e) => setConfig((p) => ({ ...p, scale_pct: Number(e.target.value) }))}
              className="mt-1.5 w-full accent-brand-navy"
            />
          </div>
          <div>
            <label className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Độ rõ (Opacity)</span>
              <span className="font-mono text-brand-navy">{Math.round(config.opacity * 100)}%</span>
            </label>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(config.opacity * 100)}
              onChange={(e) =>
                setConfig((p) => ({ ...p, opacity: Number(e.target.value) / 100 }))
              }
              className="mt-1.5 w-full accent-brand-navy"
            />
          </div>
        </div>

        {/* 2 checkboxes áp dụng Preview & Download */}
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-800">
            <input
              type="checkbox"
              checked={config.apply_on_preview}
              onChange={(e) => setConfig((p) => ({ ...p, apply_on_preview: e.target.checked }))}
              className="h-4 w-4 rounded accent-brand-navy"
            />
            Đóng logo lên <strong>ảnh xem trước (Preview WebP)</strong> cùng Tiled Watermark
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-800">
            <input
              type="checkbox"
              checked={config.apply_on_download}
              onChange={(e) => setConfig((p) => ({ ...p, apply_on_download: e.target.checked }))}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            Đóng logo lên <strong>ảnh gốc khi VĐV tải về (Download)</strong> — ảnh gốc lưu trữ vẫn nguyên vẹn
          </label>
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

        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy py-2.5 text-sm font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Đang lưu cấu hình..." : "Lưu cấu hình Logo"}
        </button>
      </div>

      {/* Cột phải: Live Preview Ảnh Ngang (3:2) & Ảnh Dọc (2:3) */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Xem trước trực tiếp (Live Preview Ngang &amp; Dọc)
          </h3>
          <p className="text-xs text-slate-500">
            Logo được tính tỷ lệ theo cạnh ngắn &amp; quy đổi chuẩn khung 1280px để chống lệch trên cả ảnh ngang lẫn ảnh dọc.
          </p>
        </div>

        <div className="space-y-4">
          {/* Landscape 3:2 */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase text-slate-500">
              Khung ảnh ngang (3:2 — 1280×853)
            </div>
            <div className="relative mx-auto aspect-[3/2] w-full max-w-[420px] overflow-hidden rounded-xl border border-slate-300 bg-gradient-to-br from-slate-800 via-brand-navy to-slate-700 shadow-inner">
              {event.cover_preview_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.cover_preview_url}
                  alt="Preview landscape"
                  className="h-full w-full object-cover opacity-80"
                />
              )}
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Overlay landscape"
                  style={getPreviewLogoStyle(420, 280)}
                  className="object-contain drop-shadow"
                />
              ) : (
                <div
                  style={getPreviewLogoStyle(420, 280)}
                  className="rounded bg-amber-400/90 px-2 py-1 text-[10px] font-bold text-slate-950"
                >
                  LOGO BTC
                </div>
              )}
            </div>
          </div>

          {/* Portrait 2:3 */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase text-slate-500">
              Khung ảnh dọc (2:3 — 853×1280)
            </div>
            <div className="relative mx-auto aspect-[2/3] w-full max-w-[230px] overflow-hidden rounded-xl border border-slate-300 bg-gradient-to-br from-slate-800 via-brand-blue to-slate-700 shadow-inner">
              {event.cover_preview_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.cover_preview_url}
                  alt="Preview portrait"
                  className="h-full w-full object-cover opacity-80"
                />
              )}
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Overlay portrait"
                  style={getPreviewLogoStyle(230, 345)}
                  className="object-contain drop-shadow"
                />
              ) : (
                <div
                  style={getPreviewLogoStyle(230, 345)}
                  className="rounded bg-amber-400/90 px-2 py-1 text-[10px] font-bold text-slate-950"
                >
                  LOGO BTC
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
