"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  FolderUp,
  HardDrive,
  KeyRound,
  PlusCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  Upload,
  XCircle,
} from "lucide-react";
import type { AlbumModel, EventDetailModel } from "./types";

interface IngestJobRow {
  id: string;
  source_type: "web" | "gdrive" | "sftp" | "cli";
  source_uri: string | null;
  album_name: string | null;
  status: string;
  total_files: number;
  processed_files: number;
  duplicate_files: number;
  failed_files: number;
  created_at: string;
  finished_at: string | null;
}

interface SftpCredentialRow {
  id: string;
  album_id: string | null;
  album_name: string | null;
  username: string;
  password: string;
  sftp_dir: string;
  is_active: boolean;
  expires_at: string;
  last_rotated_at: string;
}

interface QueuedLocalFile {
  file: File;
  checkpoint: string | null;
  status: "pending" | "hashing" | "uploading" | "done" | "duplicate" | "failed";
  error?: string;
}

const VALID_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function resolveImageMime(file: File): "image/jpeg" | "image/png" | "image/webp" | null {
  if (VALID_IMAGE_TYPES.has(file.type)) {
    return file.type as "image/jpeg" | "image/png" | "image/webp";
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

async function computeSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function collectFilesFromDataTransfer(
  items: DataTransferItemList
): Promise<Array<{ file: File; checkpoint: string | null }>> {
  const results: Array<{ file: File; checkpoint: string | null }> = [];

  async function traverseEntry(entry: FileSystemEntry, topFolder: string | null): Promise<void> {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      await new Promise<void>((resolve) => {
        fileEntry.file(
          (f) => {
            if (resolveImageMime(f)) {
              results.push({ file: f, checkpoint: topFolder });
            }
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const nextTop = topFolder ?? entry.name;
      await new Promise<void>((resolve) => {
        const readBatch = () => {
          reader.readEntries(
            async (entries) => {
              if (!entries.length) {
                resolve();
                return;
              }
              for (const child of entries) {
                await traverseEntry(child, nextTop);
              }
              readBatch();
            },
            () => resolve()
          );
        };
        readBatch();
      });
    }
  }

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const webkitEntry = item.webkitGetAsEntry?.();
    if (webkitEntry) {
      await traverseEntry(webkitEntry, null);
    } else {
      const f = item.getAsFile();
      if (f && resolveImageMime(f)) {
        results.push({ file: f, checkpoint: null });
      }
    }
  }
  return results;
}

export default function UploadCenterPanel({
  event,
  albums,
  onUploaded,
}: {
  event: EventDetailModel;
  albums: AlbumModel[];
  onUploaded: () => Promise<void>;
}) {
  const [sourceTab, setSourceTab] = useState<"computer" | "gdrive" | "sftp">("computer");
  const [liveMode, setLiveMode] = useState(event.live_ingest_enabled);
  const [togglingLive, setTogglingLive] = useState(false);

  // Computer Upload state
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [checkpointOverride, setCheckpointOverride] = useState("");
  const [queue, setQueue] = useState<QueuedLocalFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadStats, setUploadStats] = useState({ done: 0, duplicate: 0, failed: 0, total: 0 });
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  // Google Drive state
  const [driveUrl, setDriveUrl] = useState("");
  const [driveAlbumId, setDriveAlbumId] = useState("");
  const [driveLiveSync, setDriveLiveSync] = useState(false);
  const [submittingDrive, setSubmittingDrive] = useState(false);
  const [driveMsg, setDriveMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [serviceAccountEmail, setServiceAccountEmail] = useState(
    "ingest-bot@media4sport.iam.gserviceaccount.com"
  );
  const [jobs, setJobs] = useState<IngestJobRow[]>([]);

  // SFTP state
  const [sftpConn, setSftpConn] = useState({ host: "sftp.media4sport.com", port: 2222 });
  const [sftpCreds, setSftpCreds] = useState<SftpCredentialRow[]>([]);
  const [sftpAlbumId, setSftpAlbumId] = useState("");
  const [creatingSftp, setCreatingSftp] = useState(false);
  const [showPassId, setShowPassId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sftpGuide, setSftpGuide] = useState<"filezilla" | "cyberduck" | "winscp">("filezilla");

  const loadJobs = useCallback(async () => {
    const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/ingest-jobs`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    setJobs(data.jobs ?? []);
    if (data.service_account_email) setServiceAccountEmail(data.service_account_email);
  }, [event.slug]);

  const loadSftp = useCallback(async () => {
    const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/sftp`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.connection) setSftpConn(data.connection);
    setSftpCreds(data.credentials ?? []);
  }, [event.slug]);

  useEffect(() => {
    loadJobs();
    loadSftp();
  }, [loadJobs, loadSftp]);

  // Poll ingest jobs when any job is queued/running
  useEffect(() => {
    const hasActive = jobs.some((j) => j.status === "queued" || j.status === "running");
    if (!hasActive) return;
    const timer = setInterval(() => {
      loadJobs();
    }, 4000);
    return () => clearInterval(timer);
  }, [jobs, loadJobs]);

  function copyValue(key: string, val: string) {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  async function handleToggleLiveMode() {
    setTogglingLive(true);
    try {
      const next = !liveMode;
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ live_ingest_enabled: next }),
      });
      if (res.ok) {
        setLiveMode(next);
        await onUploaded();
      }
    } finally {
      setTogglingLive(false);
    }
  }

  function addFilesToQueue(items: Array<{ file: File; checkpoint: string | null }>) {
    if (items.length === 0) return;
    const mapped: QueuedLocalFile[] = items.map((i) => ({
      file: i.file,
      checkpoint: checkpointOverride.trim() || i.checkpoint,
      status: "pending",
    }));
    setQueue((prev) => [...prev, ...mapped]);
  }

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list) return;
    const picked: Array<{ file: File; checkpoint: string | null }> = [];
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i];
      if (!resolveImageMime(f)) continue;
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || "";
      const parts = rel.split("/").filter(Boolean);
      const inferredCp = parts.length >= 3 ? parts[1] : parts.length === 2 ? parts[0] : null;
      picked.push({ file: f, checkpoint: inferredCp });
    }
    addFilesToQueue(picked);
    e.target.value = "";
  }

  async function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.items) {
      const collected = await collectFilesFromDataTransfer(e.dataTransfer.items);
      addFilesToQueue(collected);
    }
  }

  async function runUploadQueue(onlyFailed = false) {
    const targets = queue
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => (onlyFailed ? item.status === "failed" : item.status === "pending"));
    if (targets.length === 0) return;

    setUploading(true);
    let done = 0;
    let duplicate = 0;
    let failed = 0;
    setUploadStats({ done: 0, duplicate: 0, failed: 0, total: targets.length });

    // Tạo bản ghi ingest_jobs cho batch web upload
    let jobId: string | null = null;
    try {
      const jobRes = await fetch(
        `/api/admin/events/${encodeURIComponent(event.slug)}/ingest-jobs`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source_type: "web",
            album_id: selectedAlbumId || null,
            source_uri: `Web upload (${targets.length} ảnh)`,
            total_files: targets.length,
          }),
        }
      );
      if (jobRes.ok) {
        const jData = await jobRes.json();
        jobId = jData.job?.id ?? null;
      }
    } catch {
      jobId = null;
    }

    let cursor = 0;
    const concurrency = 4;

    const updateStatus = (idx: number, status: QueuedLocalFile["status"], error?: string) => {
      setQueue((prev) => prev.map((it, i) => (i === idx ? { ...it, status, error } : it)));
    };

    async function worker() {
      while (cursor < targets.length) {
        const current = targets[cursor];
        cursor += 1;
        const { item, idx } = current;
        const contentType = resolveImageMime(item.file) ?? "image/jpeg";

        try {
          updateStatus(idx, "hashing");
          const sha256 = await computeSha256Hex(item.file);

          updateStatus(idx, "uploading");
          const presignRes = await fetch("/api/admin/uploads/presign", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              event_id: event.id,
              album_id: selectedAlbumId || null,
              checkpoint: item.checkpoint || null,
              original_filename: item.file.name,
              ingest_source: "web",
              ingest_job_id: jobId,
              sha256_hash: sha256,
              content_type: contentType,
              file_size_bytes: item.file.size,
            }),
          });
          const presign = await presignRes.json();
          if (!presignRes.ok) {
            throw new Error(presign.error || "Presign thất bại");
          }

          if (presign.duplicate) {
            duplicate += 1;
            updateStatus(idx, "duplicate");
            setUploadStats({ done, duplicate, failed, total: targets.length });
            continue;
          }

          const putRes = await fetch(presign.upload_url, {
            method: "PUT",
            headers: { "Content-Type": contentType },
            body: item.file,
          });
          if (!putRes.ok) {
            throw new Error(`Upload R2 lỗi HTTP ${putRes.status}`);
          }

          const compRes = await fetch("/api/admin/uploads/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              asset_id: presign.asset_id,
              generate_preview_inline: true,
              ingest_job_id: jobId,
            }),
          });
          if (!compRes.ok) {
            throw new Error("Sinh Preview WebP / đẩy AI Queue thất bại");
          }

          done += 1;
          updateStatus(idx, "done");
        } catch (err) {
          failed += 1;
          updateStatus(idx, "failed", err instanceof Error ? err.message : "Upload lỗi");
        }
        setUploadStats({ done, duplicate, failed, total: targets.length });
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));

    if (jobId) {
      await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/ingest-jobs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          status: failed === 0 ? "completed" : done + duplicate > 0 ? "partial" : "failed",
          failed_files: failed,
        }),
      }).catch(() => {});
    }

    setUploading(false);
    await Promise.all([loadJobs(), onUploaded()]);
  }

  async function handleStartGdriveSync(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingDrive(true);
    setDriveMsg(null);
    try {
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.slug)}/ingest/gdrive`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            drive_url: driveUrl.trim(),
            album_id: driveAlbumId || null,
            live_sync: driveLiveSync,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setDriveMsg({ type: "err", text: data.error || "Không thể khởi tạo job Google Drive" });
        return;
      }
      setDriveUrl("");
      setDriveMsg({
        type: "ok",
        text: `Đã đẩy yêu cầu đồng bộ Google Drive (Folder ID: ${data.folder_id}) vào hàng đợi ingest-worker!`,
      });
      await loadJobs();
    } finally {
      setSubmittingDrive(false);
    }
  }

  async function handleCancelJob(jobId: string) {
    await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/ingest-jobs`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job_id: jobId, status: "cancelled" }),
    });
    await loadJobs();
  }

  async function handleCreateSftp() {
    setCreatingSftp(true);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/sftp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ album_id: sftpAlbumId || null, valid_days: 30 }),
      });
      if (res.ok) {
        await loadSftp();
      }
    } finally {
      setCreatingSftp(false);
    }
  }

  async function handleSftpAction(
    credentialId: string,
    action: "rotate_password" | "toggle_active" | "extend_expiry"
  ) {
    await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}/sftp`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential_id: credentialId, action }),
    });
    await loadSftp();
  }

  const pendingCount = queue.filter((f) => f.status === "pending").length;
  const failedCount = queue.filter((f) => f.status === "failed").length;

  return (
    <div className="space-y-6">
      {/* Header + Live Mode Switch */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Tải ảnh chủ động Đa nguồn (PC / Google Drive / SFTP)
          </h3>
          <p className="text-xs text-slate-500">
            Mọi nguồn đều tự động dedup SHA-256, sinh WebP Preview/Thumb (+Logo nếu bật) và đẩy vào AI Queue.
          </p>
        </div>
        <button
          type="button"
          disabled={togglingLive}
          onClick={handleToggleLiveMode}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
            liveMode
              ? "border-red-300 bg-red-50 text-red-700"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <Radio className={`h-4 w-4 ${liveMode ? "animate-pulse text-red-600" : "text-slate-400"}`} />
          Chế độ Trực tiếp (LIVE): {liveMode ? "ĐANG BẬT" : "ĐANG TẮT"}
        </button>
      </div>

      {/* 3 Source Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setSourceTab("computer")}
          className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
            sourceTab === "computer"
              ? "bg-brand-navy text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <HardDrive className="h-4 w-4" /> Từ Máy tính
        </button>
        <button
          type="button"
          onClick={() => setSourceTab("gdrive")}
          className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
            sourceTab === "gdrive"
              ? "bg-brand-navy text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Cloud className="h-4 w-4" /> Từ Google Drive
        </button>
        <button
          type="button"
          onClick={() => setSourceTab("sftp")}
          className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
            sourceTab === "sftp"
              ? "bg-brand-navy text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Server className="h-4 w-4" /> Qua SFTP (FileZilla)
        </button>
      </div>

      {/* TAB 1: COMPUTER UPLOAD */}
      {sourceTab === "computer" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Album con đích (tuỳ chọn)
              </label>
              <select
                value={selectedAlbumId}
                onChange={(e) => setSelectedAlbumId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Không chọn (mặc định sự kiện)</option>
                {albums.map((al) => (
                  <option key={al.id} value={al.id}>
                    {al.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Mốc chụp / Checkpoint (để trống = tự lấy tên thư mục con)
              </label>
              <input
                value={checkpointOverride}
                onChange={(e) => setCheckpointOverride(e.target.value)}
                placeholder="VD: KM10, Vạch đích, Sân 1..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging
                ? "border-amber-500 bg-amber-50/70"
                : "border-slate-300 bg-slate-50 hover:border-brand-navy"
            }`}
          >
            <FolderUp className="h-10 w-10 text-brand-navy" />
            <div className="mt-3 text-sm font-bold text-slate-900">
              Kéo-thả cả thư mục ảnh hoặc nhiều file JPG/PNG/WebP vào đây
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Tính SHA-256 trên trình duyệt để lọc ảnh trùng trước khi đẩy thẳng lên Cloudflare R2 (Presigned PUT).
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => filesInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue"
              >
                <Upload className="h-3.5 w-3.5" /> Chọn nhiều file ảnh
              </button>
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-brand-navy hover:bg-slate-50"
              >
                <FolderUp className="h-3.5 w-3.5" /> Chọn cả thư mục
              </button>
            </div>
            <input
              ref={filesInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileInputChange}
              className="hidden"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              onChange={handleFileInputChange}
              className="hidden"
            />
          </div>

          {/* Queue & Progress */}
          {queue.length > 0 && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800">
                  Hàng đợi: {queue.length} ảnh • Thành công:{" "}
                  <span className="text-emerald-700">{uploadStats.done}</span> • Trùng SHA-256:{" "}
                  <span className="text-amber-700">{uploadStats.duplicate}</span> • Lỗi:{" "}
                  <span className="text-red-600">{uploadStats.failed}</span>
                </div>
                <div className="flex gap-2">
                  {failedCount > 0 && !uploading && (
                    <button
                      type="button"
                      onClick={() => runUploadQueue(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Thử lại {failedCount} lỗi
                    </button>
                  )}
                  {pendingCount > 0 && (
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => runUploadQueue(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? "Đang tải lên R2..." : `Bắt đầu tải ${pendingCount} ảnh`}
                    </button>
                  )}
                  {!uploading && (
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600"
                    >
                      Xóa hàng đợi
                    </button>
                  )}
                </div>
              </div>

              {uploadStats.total > 0 && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{
                      width: `${Math.round(
                        ((uploadStats.done + uploadStats.duplicate + uploadStats.failed) /
                          uploadStats.total) *
                          100
                      )}%`,
                    }}
                  />
                </div>
              )}

              <div className="max-h-56 space-y-1 overflow-y-auto text-xs">
                {queue.slice(0, 100).map((it, i) => (
                  <div
                    key={`${it.file.name}-${i}`}
                    className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5"
                  >
                    <span className="truncate font-mono text-[11px] text-slate-700">
                      {it.checkpoint ? `[${it.checkpoint}] ` : ""}
                      {it.file.name}
                    </span>
                    <span
                      className={`ml-2 shrink-0 font-semibold ${
                        it.status === "done"
                          ? "text-emerald-600"
                          : it.status === "duplicate"
                            ? "text-amber-600"
                            : it.status === "failed"
                              ? "text-red-600"
                              : "text-slate-500"
                      }`}
                    >
                      {it.status === "done"
                        ? "Đã tải ✓"
                        : it.status === "duplicate"
                          ? "Trùng (Bỏ qua)"
                          : it.status === "failed"
                            ? `Lỗi: ${it.error || ""}`
                            : it.status === "hashing"
                              ? "SHA-256..."
                              : it.status === "uploading"
                                ? "Đang tải..."
                                : "Chờ"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GOOGLE DRIVE SYNC */}
      {sourceTab === "gdrive" && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
            <div className="font-bold">Không cần đăng nhập Google OAuth phức tạp!</div>
            <p className="mt-1 text-blue-900/80">
              Chọn 1 trong 2 cách: (1) Chia sẻ thư mục Google Drive ở chế độ{" "}
              <strong>Bất kỳ ai có đường liên kết (Người xem)</strong>, hoặc (2) Chia sẻ riêng tư
              quyền Xem cho tài khoản Bot Media4Sport bên dưới:
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold">
                {serviceAccountEmail}
              </code>
              <button
                type="button"
                onClick={() => copyValue("sa_email", serviceAccountEmail)}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-navy px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                {copiedKey === "sa_email" ? (
                  <>
                    <Check className="h-3 w-3" /> Đã copy
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy email Bot
                  </>
                )}
              </button>
            </div>
          </div>

          <form onSubmit={handleStartGdriveSync} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Link thư mục Google Drive *
              </label>
              <input
                required
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/1AbC..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Album con đích (tuỳ chọn)
                </label>
                <select
                  value={driveAlbumId}
                  onChange={(e) => setDriveAlbumId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">Tự động ánh xạ thư mục con thành Checkpoint</option>
                  {albums.map((al) => (
                    <option key={al.id} value={al.id}>
                      {al.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={driveLiveSync}
                    onChange={(e) => setDriveLiveSync(e.target.checked)}
                    className="h-4 w-4 rounded accent-red-600"
                  />
                  Tự động quét ảnh mới định kỳ (Chế độ Trực tiếp)
                </label>
              </div>
            </div>

            {driveMsg && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  driveMsg.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {driveMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingDrive}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
            >
              <Cloud className="h-4 w-4" />
              {submittingDrive ? "Đang gửi job..." : "Bắt đầu đồng bộ từ Google Drive"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: SFTP */}
      {sourceTab === "sftp" && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Tài khoản SFTP cô lập riêng cho sự kiện này
              </h4>
              <p className="text-xs text-slate-500">
                Thợ ảnh dùng FileZilla / Cyberduck / WinSCP đẩy hàng nghìn ảnh vào thư mục <code>/upload</code>;
                SFTP Watcher sẽ tự động chuyển lên R2 &amp; kích hoạt AI.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {albums.length > 0 && (
                <select
                  value={sftpAlbumId}
                  onChange={(e) => setSftpAlbumId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <option value="">Toàn sự kiện</option>
                  {albums.map((al) => (
                    <option key={al.id} value={al.id}>
                      Album: {al.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={creatingSftp}
                onClick={handleCreateSftp}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {creatingSftp ? "Đang tạo..." : "Cấp tài khoản SFTP"}
              </button>
            </div>
          </div>

          {sftpCreds.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Chưa có tài khoản SFTP nào cho sự kiện này. Nhấn &quot;Cấp tài khoản SFTP&quot; để khởi tạo.
            </div>
          ) : (
            <div className="space-y-3">
              {sftpCreds.map((cred) => {
                const revealed = showPassId === cred.id;
                return (
                  <div
                    key={cred.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-brand-navy">{cred.username}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            cred.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {cred.is_active ? "Đang hoạt động" : "Đã tạm khóa"}
                        </span>
                        {cred.album_name && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                            Album: {cred.album_name}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSftpAction(cred.id, "rotate_password")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <KeyRound className="h-3 w-3" /> Reset mật khẩu
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSftpAction(cred.id, "extend_expiry")}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          +30 ngày
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSftpAction(cred.id, "toggle_active")}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {cred.is_active ? "Tạm khóa" : "Mở lại"}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-lg bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-400">Host (SFTP)</div>
                        <div className="mt-0.5 flex items-center justify-between font-mono font-semibold">
                          <span className="truncate">{sftpConn.host}</span>
                          <button
                            type="button"
                            onClick={() => copyValue(`host-${cred.id}`, sftpConn.host)}
                            className="text-slate-400 hover:text-brand-navy"
                          >
                            {copiedKey === `host-${cred.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-400">Port &amp; Thư mục</div>
                        <div className="mt-0.5 font-mono font-semibold">
                          {sftpConn.port} • {cred.sftp_dir}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-400">Username</div>
                        <div className="mt-0.5 flex items-center justify-between font-mono font-semibold">
                          <span className="truncate">{cred.username}</span>
                          <button
                            type="button"
                            onClick={() => copyValue(`user-${cred.id}`, cred.username)}
                            className="text-slate-400 hover:text-brand-navy"
                          >
                            {copiedKey === `user-${cred.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2.5">
                        <div className="text-[10px] uppercase text-slate-400">Password</div>
                        <div className="mt-0.5 flex items-center justify-between gap-1 font-mono font-semibold">
                          <span className="truncate">
                            {revealed ? cred.password : "••••••••••••••••"}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setShowPassId(revealed ? null : cred.id)}
                              className="text-slate-400 hover:text-brand-navy"
                            >
                              {revealed ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyValue(`pass-${cred.id}`, cred.password)}
                              className="text-slate-400 hover:text-brand-navy"
                            >
                              {copiedKey === `pass-${cred.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 text-[11px] text-slate-500">
                      Hết hạn tự động: <strong>{new Date(cred.expires_at).toLocaleDateString("vi-VN")}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick client guide */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Hướng dẫn kết nối nhanh cho Thợ ảnh</span>
              <div className="flex gap-1">
                {(["filezilla", "cyberduck", "winscp"] as const).map((tool) => (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => setSftpGuide(tool)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                      sftpGuide === tool
                        ? "bg-brand-navy text-white"
                        : "bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {tool}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2.5 text-slate-600">
              {sftpGuide === "filezilla" &&
                `Mở FileZilla → Nhập Host: sftp://${sftpConn.host}, Port: ${sftpConn.port}, Username & Password ở trên → Bấm Quickconnect → Kéo thư mục ảnh vào thư mục /upload.`}
              {sftpGuide === "cyberduck" &&
                `Mở Cyberduck (macOS/Windows) → Open Connection → Chọn giao thức SFTP (SSH File Transfer Protocol) → Nhập Server: ${sftpConn.host}, Port: ${sftpConn.port}, Username & Password → Kéo ảnh vào /upload.`}
              {sftpGuide === "winscp" &&
                `Mở WinSCP (Windows) → File protocol: SFTP → Host name: ${sftpConn.host}, Port: ${sftpConn.port} → Login → Kéo ảnh hoặc thư mục con (tự ánh xạ Checkpoint) vào /upload.`}
            </p>
          </div>
        </div>
      )}

      {/* Lịch sử Ingest Jobs */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h4 className="text-sm font-bold text-slate-900">
            Lịch sử &amp; Tiến độ Đồng bộ ({jobs.length})
          </h4>
          <button
            type="button"
            onClick={loadJobs}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-accent hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Làm mới
          </button>
        </div>
        {jobs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">Chưa có lịch sử đồng bộ nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Nguồn</th>
                  <th className="px-4 py-2.5">Chi tiết / Folder</th>
                  <th className="px-4 py-2.5">Tiến độ</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-2.5 font-bold uppercase text-brand-navy">
                      {job.source_type}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-slate-600">
                      {job.source_uri || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <strong>{job.processed_files}</strong>/{job.total_files || "?"} mới •{" "}
                      {job.duplicate_files} trùng •{" "}
                      <span className={job.failed_files > 0 ? "font-bold text-red-600" : ""}>
                        {job.failed_files} lỗi
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          job.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : job.status === "running" || job.status === "queued"
                              ? "bg-blue-100 text-blue-800"
                              : job.status === "failed"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(job.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {(job.status === "queued" || job.status === "running") && (
                        <button
                          type="button"
                          onClick={() => handleCancelJob(job.id)}
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Hủy
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
