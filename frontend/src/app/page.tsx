"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  Download,
  Eye,
  Gift,
  Image as ImageIcon,
  PlusCircle,
  Search,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";

interface EventInfo {
  id: string;
  slug: string;
  name: string;
  pricing_mode: "paid" | "free";
  single_photo_price_vnd: number;
  combo_all_price_vnd: number;
  photo_count?: number;
  cover_preview_url?: string | null;
}

interface PhotoItem {
  id: string;
  preview_url: string;
  similarity?: number;
}

interface OrderState {
  orderCode: string;
  amountVnd: number;
  accessToken: string;
  qrImageUrl: string | null;
  paid: boolean;
  isFree: boolean;
  assetIds: string[];
}

export default function HomePage() {
  const [eventsList, setEventsList] = useState<EventInfo[]>([]);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [possiblePhotos, setPossiblePhotos] = useState<PhotoItem[]>([]);
  const [tab, setTab] = useState<"bib" | "selfie">("selfie");
  const [bibQuery, setBibQuery] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [searchInfo, setSearchInfo] = useState<string>("");
  const [searching, setSearching] = useState(false);

  // Live Camera Selfie Modal state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoItem | null>(null);
  const [email, setEmail] = useState("vdv-test@media4sport.com");
  const [order, setOrder] = useState<OrderState | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  async function loadGallery(targetSlug?: string, updateUrl = false) {
    const slugToLoad = targetSlug ?? event?.slug ?? "saigon-pickleball-open-2026";
    const res = await fetch(`/api/events/${slugToLoad}`);
    if (!res.ok) return;
    const data = await res.json();
    setEvent(data.event);
    setPhotos(data.photos ?? []);
    setPossiblePhotos([]);
    setSelectedIds([]);
    setOrder(null);
    setSearchInfo(`Hiển thị ${data.photos?.length ?? 0} ảnh mới nhất của giải`);
    if (updateUrl && typeof window !== "undefined") {
      window.history.replaceState(null, "", `/?event=${encodeURIComponent(slugToLoad)}`);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get("event");

    async function init() {
      const listRes = await fetch("/api/events");
      let list: EventInfo[] = [];
      if (listRes.ok) {
        const listData = await listRes.json();
        list = listData.events ?? [];
        setEventsList(list);
      }
      const initialSlug = requestedSlug || list[0]?.slug || "saigon-pickleball-open-2026";
      await loadGallery(initialSlug);
    }

    init();
    return () => stopCameraStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function openLiveCamera() {
    if (!consentChecked) return;
    setCameraError(null);

    // Nếu trình duyệt không hỗ trợ getUserMedia (VD: HTTP LAN trên iOS), mở thẳng camera trước qua input capture="user"
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mobileCameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      // Fallback sang input camera gốc của điện thoại nếu quyền webcam bị từ chối
      setCameraError("Không mở được camera trực tiếp trên trình duyệt — đang chuyển sang máy ảnh thiết bị...");
      mobileCameraInputRef.current?.click();
    }
  }

  function closeLiveCamera() {
    stopCameraStream();
    setCameraOpen(false);
  }

  async function submitSelfieBlob(blob: Blob, filename = "selfie-capture.jpg") {
    if (!event || !consentChecked) return;
    setSearching(true);
    setPossiblePhotos([]);
    setSearchInfo("Đang quét khuôn mặt Selfie & đối chiếu trên toàn bộ dataset...");
    try {
      const fd = new FormData();
      fd.append("event_id", event.id);
      fd.append("consent_accepted", "true");
      fd.append("file", new File([blob], filename, { type: blob.type || "image/jpeg" }));

      const res = await fetch("/api/search/selfie-upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchInfo(`⚠️ ${data.error ?? "Không thể tìm kiếm khuôn mặt"}`);
        return;
      }
      setPhotos(data.photos ?? []);
      setPossiblePhotos(data.possible_matches ?? []);
      setSearchInfo(
        `✅ Quét Selfie AI hoàn tất (${data.latency_ms} ms): khớp ${data.photos?.length ?? 0} ảnh chính` +
          (data.possible_matches?.length ? ` + ${data.possible_matches.length} ảnh có thể là bạn` : "")
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleCaptureAndScan() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    closeLiveCamera();

    canvas.toBlob(
      async (blob) => {
        if (blob) {
          await submitSelfieBlob(blob, "live-selfie.jpg");
        }
      },
      "image/jpeg",
      0.92
    );
  }

  async function handleBibSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !bibQuery.trim()) return;
    setSearching(true);
    setPossiblePhotos([]);
    try {
      const res = await fetch(
        `/api/search/bib?event_id=${event.id}&bib=${encodeURIComponent(bibQuery.trim())}`
      );
      const data = await res.json();
      setPhotos(
        (data.photos ?? []).map((p: { asset_id: string; preview_url: string }) => ({
          id: p.asset_id,
          preview_url: p.preview_url,
        }))
      );
      setSearchInfo(
        `Tìm Bib #${bibQuery.trim()}: ${data.count ?? 0} ảnh (${data.latency_ms ?? 0} ms)`
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleSelfieFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await submitSelfieBlob(file, file.name);
    e.target.value = "";
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreateOrder(orderType: "single_pack" | "combo_all" | "free_gift") {
    if (!event || selectedIds.length === 0) return;
    const isFree = event.pricing_mode === "free";
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_id: event.id,
        order_type: isFree ? "free_gift" : orderType,
        asset_ids: selectedIds,
        customer_email: email || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Không thể tạo đơn hàng");
      return;
    }
    setOrder({
      orderCode: data.order.order_code,
      amountVnd: data.order.total_amount_vnd,
      accessToken: data.access_token,
      qrImageUrl: data.vietqr?.qr_image_url ?? null,
      paid: data.order.status === "paid",
      isFree: Boolean(data.is_free),
      assetIds: [...selectedIds],
    });
    setCheckoutOpen(true);
  }

  async function handleSimulateVietQrPaid() {
    if (!order) return;
    const res = await fetch("/api/webhooks/vietqr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "payos",
        data: {
          reference: `DEV-LOCAL-${Date.now()}`,
          orderCode: order.orderCode,
          amount: order.amountVnd,
        },
      }),
    });
    if (res.ok) {
      setOrder({ ...order, paid: true });
    }
  }

  async function handleDownloadOriginal(assetId: string) {
    if (!order) return;
    const res = await fetch(
      `/api/orders/${order.orderCode}/download/${assetId}?token=${order.accessToken}`
    );
    const data = await res.json();
    if (res.ok && data.download_url) {
      window.open(data.download_url, "_blank");
    } else {
      alert(data.error ?? "Không thể tải ảnh gốc");
    }
  }

  function renderPhotoCard(p: PhotoItem) {
    const isSelected = selectedIds.includes(p.id);
    return (
      <div
        key={p.id}
        onClick={() => toggleSelect(p.id)}
        className={`group relative cursor-pointer overflow-hidden rounded-xl border-2 transition ${
          isSelected ? "border-brand-amber ring-2 ring-amber-200" : "border-slate-200"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={p.preview_url}
          alt="Media4Sport Preview"
          loading="lazy"
          className="aspect-[3/2] w-full object-cover"
        />
        <button
          type="button"
          title="Xem ảnh lớn"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxPhoto(p);
          }}
          className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-90 shadow transition hover:bg-black/80"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
        <div className="absolute right-2 top-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shadow ${
              isSelected ? "bg-brand-amber text-white" : "bg-white/90 text-slate-700"
            }`}
          >
            {isSelected ? <Check className="h-3.5 w-3.5" /> : "+"}
          </span>
        </div>
        {p.similarity !== undefined && (
          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
            Khớp {(p.similarity * 100).toFixed(0)}%
          </span>
        )}
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col bg-white pb-24 shadow-sm sm:max-w-3xl">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <Link href="/" className="flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-media4sport.png"
            alt="Media4Sport.com"
            className="h-9 w-auto object-contain"
          />
        </Link>
        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-brand-navy hover:bg-slate-100"
          >
            <PlusCircle className="h-3 w-3" /> Events
          </Link>
          <Link
            href="/admin/review"
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-brand-navy hover:bg-slate-100"
          >
            <Wrench className="h-3 w-3" /> Review
          </Link>
        </div>
      </header>

      <section className="flex flex-1 flex-col gap-5 px-4 py-5">
        {/* Danh sách giải đấu có hình thumbnail */}
        {eventsList.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Giải đấu đang mở ({eventsList.length})
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {eventsList.map((ev) => {
                const isActive = ev.slug === event?.slug;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => loadGallery(ev.slug, true)}
                    className={`flex w-52 shrink-0 flex-col overflow-hidden rounded-xl border-2 text-left transition ${
                      isActive
                        ? "border-brand-navy bg-slate-50 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="relative h-24 w-full bg-slate-100">
                      {ev.cover_preview_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.cover_preview_url}
                          alt={ev.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                          <ImageIcon className="h-5 w-5" />
                          <span className="text-[10px]">Chưa có ảnh</span>
                        </div>
                      )}
                      <span
                        className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow ${
                          ev.pricing_mode === "free"
                            ? "bg-emerald-600 text-white"
                            : "bg-brand-navy/90 text-white"
                        }`}
                      >
                        {ev.pricing_mode === "free"
                          ? "Miễn phí"
                          : `${ev.single_photo_price_vnd.toLocaleString()}đ/ảnh`}
                      </span>
                    </div>
                    <div className="p-2">
                      <div className="line-clamp-1 text-xs font-bold text-brand-navy">
                        {ev.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ev.photo_count ?? 0} ảnh
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1.5 text-center">
          <h1 className="text-xl font-bold text-brand-navy">
            {event?.name ?? "Media4Sport — Ảnh Thể thao AI"}
          </h1>
          {event?.pricing_mode === "free" ? (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              <Gift className="h-3.5 w-3.5" /> Tặng miễn phí cho Vận động viên — Tải ảnh gốc 0đ
            </p>
          ) : (
            <p className="text-xs text-slate-600">
              Ảnh lẻ {(event?.single_photo_price_vnd ?? 39000).toLocaleString()}đ • Combo trọn bộ{" "}
              {(event?.combo_all_price_vnd ?? 249000).toLocaleString()}đ
            </p>
          )}
        </div>

        {/* Dual Search Box */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("selfie")}
              className={`rounded-md py-2 transition ${
                tab === "selfie" ? "bg-white text-brand-navy shadow-sm" : "text-slate-600"
              }`}
            >
              Tìm bằng Selfie AI
            </button>
            <button
              type="button"
              onClick={() => setTab("bib")}
              className={`rounded-md py-2 transition ${
                tab === "bib" ? "bg-white text-brand-navy shadow-sm" : "text-slate-600"
              }`}
            >
              Tìm theo Số Bib
            </button>
          </div>

          {tab === "bib" ? (
            <form onSubmit={handleBibSearch} className="mt-3 flex gap-2">
              <input
                value={bibQuery}
                onChange={(e) => setBibQuery(e.target.value.toUpperCase())}
                placeholder="Nhập số Bib (VD: 1042)..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
              >
                <Search className="h-4 w-4" /> Tìm
              </button>
            </form>
          ) : (
            <div className="mt-3 space-y-3">
              <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand-navy"
                />
                <span>
                  Tôi đồng ý xử lý khuôn mặt tạm thời để tìm ảnh trong giải này (tự xóa sau 24h theo{" "}
                  <strong>Nghị định 13/2023/NĐ-CP</strong>).
                </span>
              </label>

              {/* 2 nút: Chụp Selfie trực tiếp bằng Camera + Chọn ảnh từ thư viện */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!consentChecked || searching}
                  onClick={openLiveCamera}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-navy py-2.5 text-sm font-semibold text-white hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Camera className="h-4 w-4 text-brand-amber" />
                  {searching ? "Đang quét AI..." : "Chụp ảnh Selfie ngay"}
                </button>

                <label
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-brand-accent bg-white py-2.5 text-sm font-semibold text-brand-navy ${
                    !consentChecked || searching ? "pointer-events-none opacity-45" : "hover:bg-slate-50"
                  }`}
                >
                  <ImageIcon className="h-4 w-4 text-brand-accent" />
                  Chọn ảnh từ thư viện
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSelfieFile}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Hidden mobile front-camera fallback (capture="user") */}
              <input
                ref={mobileCameraInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleSelfieFile}
                className="hidden"
              />

              {cameraError && <p className="text-xs text-amber-700">{cameraError}</p>}
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{searchInfo}</span>
          <button
            type="button"
            onClick={() => loadGallery()}
            className="font-medium text-brand-accent hover:underline"
          >
            Xem tất cả ảnh
          </button>
        </div>

        {/* Primary Photo Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => renderPhotoCard(p))}
        </div>

        {/* Possible Matches (0.35 - 0.42 similarity — góc nghiêng / đội mũ) */}
        {possiblePhotos.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <UserCheck className="h-4 w-4 text-brand-accent" />
              <span>Có thể là bạn (góc nghiêng / ánh sáng yếu — {possiblePhotos.length} ảnh)</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {possiblePhotos.map((p) => renderPhotoCard(p))}
            </div>
          </div>
        )}
      </section>

      {/* Lightbox xem ảnh preview lớn */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-200">
              <span>Xem trước ảnh (có Watermark)</span>
              <button type="button" onClick={() => setLightboxPhoto(null)}>
                <X className="h-5 w-5 text-slate-300 hover:text-white" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-black p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxPhoto.preview_url}
                alt="Xem trước ảnh lớn"
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900 px-4 py-3">
              <span className="text-xs text-slate-300">
                Mã ảnh: <strong className="font-mono">{lightboxPhoto.id.slice(0, 8)}</strong>
              </span>
              <button
                type="button"
                onClick={() => toggleSelect(lightboxPhoto.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                  selectedIds.includes(lightboxPhoto.id)
                    ? "bg-brand-amber hover:bg-amber-600"
                    : "bg-brand-navy hover:bg-brand-blue"
                }`}
              >
                {selectedIds.includes(lightboxPhoto.id) ? (
                  <>
                    <Check className="h-4 w-4" /> Đã chọn ảnh này
                  </>
                ) : (
                  "+ Chọn ảnh này"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold">Chụp Selfie để quét AI</span>
              <button type="button" onClick={closeLiveCamera}>
                <X className="h-5 w-5 text-slate-300" />
              </button>
            </div>
            <div className="relative aspect-square w-full bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
              {/* Khung oval hướng dẫn đặt khuôn mặt */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-56 w-44 rounded-full border-2 border-dashed border-amber-400/85" />
              </div>
            </div>
            <div className="space-y-2 p-4 text-center">
              <p className="text-[11px] text-slate-300">
                Đặt khuôn mặt vào giữa khung, đủ sáng — ảnh chỉ xử lý trên RAM và không lưu trữ.
              </p>
              <button
                type="button"
                onClick={handleCaptureAndScan}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-amber py-3 text-sm font-bold text-white hover:bg-amber-600"
              >
                <Camera className="h-4 w-4" /> Chụp &amp; Quét Ảnh Trùng Ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Cart Bar */}
      {selectedIds.length > 0 && (() => {
        const isFreeEvent = event?.pricing_mode === "free";
        const singlePrice = event?.single_photo_price_vnd ?? 39000;
        const comboPrice = event?.combo_all_price_vnd ?? 249000;
        const rawTotal = selectedIds.length * singlePrice;
        const effectiveTotal = isFreeEvent ? 0 : Math.min(rawTotal, comboPrice);
        const comboApplied = !isFreeEvent && rawTotal >= comboPrice;

        return (
          <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white px-4 py-3 shadow-lg">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
              <div className="text-xs">
                <div className="font-bold text-brand-navy">
                  Đã chọn {selectedIds.length} ảnh
                </div>
                <div className={isFreeEvent ? "font-semibold text-emerald-700" : "text-slate-500"}>
                  {isFreeEvent
                    ? "Miễn phí (0đ)"
                    : `${effectiveTotal.toLocaleString()}đ${comboApplied ? " (Áp trần Combo)" : ""}`}
                </div>
              </div>
              {isFreeEvent ? (
                <button
                  type="button"
                  onClick={() => handleCreateOrder("free_gift")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Gift className="h-4 w-4" /> Nhận ảnh gốc miễn phí
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCreateOrder("single_pack")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-blue"
                >
                  <ShoppingCart className="h-4 w-4" /> Thanh toán VietQR
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* VietQR Checkout & Free Gift Download Modal */}
      {checkoutOpen && order && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-brand-navy">
                {order.paid
                  ? order.isFree
                    ? "🎁 Ảnh gốc miễn phí đã sẵn sàng!"
                    : "🎉 Thanh toán thành công!"
                  : `Thanh toán VietQR — ${order.orderCode}`}
              </h2>
              <button type="button" onClick={() => setCheckoutOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {!order.paid ? (
              <div className="mt-4 space-y-3 text-center">
                {order.qrImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={order.qrImageUrl}
                    alt="VietQR"
                    className="mx-auto h-52 w-52 rounded-lg border border-slate-200 object-contain"
                  />
                )}
                <p className="text-xs text-slate-600">
                  Số tiền: <strong>{order.amountVnd.toLocaleString()}đ</strong> • Nội dung:{" "}
                  <strong>{order.orderCode}</strong>
                </p>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  placeholder="Email nhận link tải lại"
                />
                <button
                  type="button"
                  onClick={handleSimulateVietQrPaid}
                  className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  ⚡ Giả lập Webhook VietQR Thành công (Chế độ Test Local)
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <p className="flex items-center gap-1.5 text-xs text-emerald-700">
                  <ShieldCheck className="h-4 w-4" /> Đã mở khóa ảnh gốc không watermark (Signed URL 15 phút):
                </p>
                {order.assetIds.map((aid, idx) => (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => handleDownloadOriginal(aid)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-brand-navy hover:bg-slate-50"
                  >
                    <span>Ảnh gốc #{idx + 1} ({aid.slice(0, 8)})</span>
                    <span className="inline-flex items-center gap-1 text-brand-accent">
                      <Download className="h-3.5 w-3.5" /> Tải gốc
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="mt-auto flex items-center justify-between border-t border-slate-100 px-4 py-4 text-xs text-slate-500">
        <span>© 2026 Media4Sport.com</span>
        <Link href="/takedown" className="font-medium text-brand-accent hover:underline">
          Yêu cầu gỡ / ẩn ảnh
        </Link>
      </footer>
    </main>
  );
}
