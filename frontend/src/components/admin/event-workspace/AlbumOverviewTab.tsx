"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  FolderPlus,
  Image as ImageIcon,
  Star,
  Trash2,
} from "lucide-react";
import type { AlbumModel, EventDetailModel, EventStatsModel } from "./types";

interface AdminAssetRow {
  id: string;
  album_id: string | null;
  checkpoint: string | null;
  original_filename: string | null;
  thumb_url: string | null;
  preview_url: string | null;
  ai_status: string;
  is_hidden: boolean;
  is_featured: boolean;
  ingest_source: string;
}

export default function AlbumOverviewTab({
  event,
  stats,
  albums,
  checkpoints,
  onRefresh,
}: {
  event: EventDetailModel;
  stats: EventStatsModel;
  albums: AlbumModel[];
  checkpoints: Array<{ checkpoint: string; count: number }>;
  onRefresh: () => Promise<void>;
}) {
  // Sub-album creation
  const [albumName, setAlbumName] = useState("");
  const [albumTag, setAlbumTag] = useState("");
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  // Asset grid
  const [assets, setAssets] = useState<AdminAssetRow[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [hiddenFilter, setHiddenFilter] = useState("visible");
  const [aiFilter, setAiFilter] = useState("");
  const [checkpointFilter, setCheckpointFilter] = useState("");
  const [albumFilter, setAlbumFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);

  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "48",
        hidden: hiddenFilter,
      });
      if (aiFilter) params.set("ai_status", aiFilter);
      if (checkpointFilter) params.set("checkpoint", checkpointFilter);
      if (albumFilter) params.set("album_id", albumFilter);
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.slug)}/assets?${params.toString()}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setAssets(data.assets ?? []);
      setTotalPages(data.pagination?.total_pages ?? 1);
    } finally {
      setLoadingAssets(false);
    }
  }, [event.slug, page, hiddenFilter, aiFilter, checkpointFilter, albumFilter]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  async function handleCreateAlbum(e: React.FormEvent) {
    e.preventDefault();
    if (!albumName.trim()) return;
    setCreatingAlbum(true);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/albums`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: albumName.trim(),
          location_tag: albumTag.trim() || undefined,
          sort_order: albums.length,
        }),
      });
      if (res.ok) {
        setAlbumName("");
        setAlbumTag("");
        await onRefresh();
      }
    } finally {
      setCreatingAlbum(false);
    }
  }

  async function handleDeleteAlbum(albumId: string) {
    await fetch(
      `/api/admin/events/${encodeURIComponent(event.slug)}/albums?album_id=${encodeURIComponent(albumId)}`,
      { method: "DELETE" }
    );
    await onRefresh();
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function runAssetAction(
    action: "hide" | "unhide" | "feature" | "unfeature" | "set_cover",
    ids = selectedIds
  ) {
    if (ids.length === 0) return;
    setBusyAction(true);
    try {
      await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/assets`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset_ids: ids, action }),
      });
      setSelectedIds([]);
      await Promise.all([loadAssets(), onRefresh()]);
    } finally {
      setBusyAction(false);
    }
  }

  const aiPct =
    stats.visible_photos > 0 ? Math.round((stats.ai_done / stats.visible_photos) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* KPI Sự kiện */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Ảnh hiển thị</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {stats.visible_photos.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-slate-400">{stats.hidden_photos} ảnh đang ẩn</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase text-slate-500">AI Hoàn tất</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">{aiPct}%</div>
          <div className="text-[11px] text-slate-400">
            {stats.ai_pending} chờ • {stats.ai_failed} lỗi
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Khuôn mặt (512d)</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {stats.face_count.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-slate-400">
            {event.enable_face_search ? "Đang bật Face" : "Đang tắt Face"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Số Bib OCR</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {stats.bib_count.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-slate-400">
            {event.enable_bib_search ? "Đang bật Bib" : "Đang tắt Bib"}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-1">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Doanh thu giải</div>
          <div className="mt-1 text-xl font-bold text-brand-navy">
            {stats.revenue_vnd.toLocaleString("vi-VN")}đ
          </div>
          <div className="text-[11px] text-slate-400">{stats.paid_orders} đơn thành công</div>
        </div>
      </div>

      {/* Quản lý Album con */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Album con / Hạng mục ảnh ({albums.length})
        </h3>
        <form onSubmit={handleCreateAlbum} className="mt-3 flex flex-wrap gap-2">
          <input
            value={albumName}
            onChange={(e) => setAlbumName(e.target.value)}
            placeholder="Tên album con (VD: Khai mạc, Vạch đích, Trao giải)..."
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            value={albumTag}
            onChange={(e) => setAlbumTag(e.target.value)}
            placeholder="Mốc/vị trí (tuỳ chọn)"
            className="w-44 rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={creatingAlbum || !albumName.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
          >
            <FolderPlus className="h-3.5 w-3.5" /> Thêm album con
          </button>
        </form>

        {albums.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {albums.map((al) => (
              <div
                key={al.id}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-slate-800">{al.name}</span>
                {al.location_tag && <span className="text-slate-400">({al.location_tag})</span>}
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {al.photo_count} ảnh
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteAlbum(al.id)}
                  title="Xóa album con"
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Thư viện ảnh quản trị */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">Kho ảnh trong sự kiện</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={hiddenFilter}
              onChange={(e) => {
                setPage(1);
                setHiddenFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
            >
              <option value="visible">Ảnh đang hiện</option>
              <option value="hidden">Ảnh đã ẩn</option>
              <option value="all">Tất cả</option>
            </select>
            <select
              value={aiFilter}
              onChange={(e) => {
                setPage(1);
                setAiFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
            >
              <option value="">Mọi trạng thái AI</option>
              <option value="done">AI Done</option>
              <option value="queued">AI Queued</option>
              <option value="failed">AI Failed</option>
            </select>
            {checkpoints.length > 0 && (
              <select
                value={checkpointFilter}
                onChange={(e) => {
                  setPage(1);
                  setCheckpointFilter(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <option value="">Mọi Checkpoint</option>
                {checkpoints.map((cp) => (
                  <option key={cp.checkpoint} value={cp.checkpoint}>
                    {cp.checkpoint} ({cp.count})
                  </option>
                ))}
              </select>
            )}
            {albums.length > 0 && (
              <select
                value={albumFilter}
                onChange={(e) => {
                  setPage(1);
                  setAlbumFilter(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <option value="">Mọi Album con</option>
                {albums.map((al) => (
                  <option key={al.id} value={al.id}>
                    {al.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Bulk toolbar */}
        {selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs">
            <span className="font-bold text-amber-900">Đã chọn {selectedIds.length} ảnh:</span>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAssetAction("feature")}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-amber-800 shadow-2xs"
            >
              <Star className="h-3.5 w-3.5" /> Nổi bật
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAssetAction("set_cover", [selectedIds[0]])}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-brand-navy shadow-2xs"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Đặt làm ảnh bìa
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => runAssetAction(hiddenFilter === "hidden" ? "unhide" : "hide")}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white"
            >
              {hiddenFilter === "hidden" ? (
                <>
                  <Eye className="h-3.5 w-3.5" /> Hiện lại
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Ẩn ảnh
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="ml-auto text-slate-500 underline"
            >
              Bỏ chọn
            </button>
          </div>
        )}

        {loadingAssets ? (
          <div className="py-12 text-center text-xs text-slate-500">Đang tải thư viện ảnh...</div>
        ) : assets.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Chưa có ảnh nào. Hãy nhấn nút &quot;Tải ảnh lên&quot; ở góc trên để nạp ảnh từ Máy tính, Google Drive hoặc SFTP.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {assets.map((asset) => {
              const selected = selectedIds.includes(asset.id);
              return (
                <div
                  key={asset.id}
                  onClick={() => toggleSelect(asset.id)}
                  className={`group relative cursor-pointer overflow-hidden rounded-xl border-2 bg-slate-100 transition ${
                    selected ? "border-amber-500 ring-2 ring-amber-200" : "border-slate-200"
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    {asset.thumb_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.thumb_url}
                        alt={asset.original_filename || asset.id}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <span
                    className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shadow ${
                      selected ? "bg-amber-500 text-white" : "bg-white/90 text-slate-600"
                    }`}
                  >
                    {selected ? <Check className="h-3 w-3" /> : "+"}
                  </span>
                  {asset.is_featured && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-amber-400 p-1 text-slate-950 shadow">
                      <Star className="h-2.5 w-2.5 fill-current" />
                    </span>
                  )}
                  <div className="flex items-center justify-between bg-white px-2 py-1 text-[10px] text-slate-500">
                    <span className="truncate">{asset.checkpoint || asset.ingest_source}</span>
                    <span
                      className={`font-semibold ${
                        asset.ai_status === "done"
                          ? "text-emerald-600"
                          : asset.ai_status === "failed"
                            ? "text-red-600"
                            : "text-amber-600"
                      }`}
                    >
                      {asset.ai_status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <span>
              Trang {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
