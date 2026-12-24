"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Flag,
  Gift,
  Image as ImageIcon,
  Loader2,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface EventInfo {
  id: string;
  slug: string;
  name: string;
  sport_type?: string;
  event_date?: string;
  location?: string | null;
  pricing_mode: "paid" | "free";
  single_photo_price_vnd: number;
  combo_all_price_vnd: number;
  enable_bib_search?: boolean;
  enable_face_search?: boolean;
  live_ingest_enabled?: boolean;
  photo_count?: number;
  cover_preview_url?: string | null;
}

interface PhotoItem {
  id: string;
  preview_url: string;
  thumb_url?: string;
  width?: number | null;
  height?: number | null;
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

const SKELETON_HEIGHTS = [
  "h-44",
  "h-60",
  "h-52",
  "h-48",
  "h-64",
  "h-44",
  "h-56",
  "h-52",
  "h-60",
  "h-48",
  "h-52",
  "h-44",
];

/**
 * Nén ảnh Selfie phía trình duyệt về tối đa 1024px (~150-250KB)
 * để tải nhanh trên mạng 4G và luôn dưới ngưỡng 4.5MB của Vercel Serverless.
 */
async function compressSelfieBlob(blob: Blob): Promise<Blob> {
  if (typeof window === "undefined" || blob.size <= 350 * 1024) {
    return blob;
  }
  try {
    const imgUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return blob;
      ctx.drawImage(img, 0, 0, w, h);
      const out = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.86)
      );
      return out && out.size < blob.size ? out : blob;
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    return blob;
  }
}

export default function HomePage() {
  const toast = useToast();
  const [eventsList, setEventsList] = useState<EventInfo[]>([]);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [possiblePhotos, setPossiblePhotos] = useState<PhotoItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const galleryTopRef = useRef<HTMLDivElement | null>(null);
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
  const touchStartXRef = useRef<number | null>(null);
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<OrderState | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const allVisiblePhotos = useMemo(
    () => [...photos, ...possiblePhotos],
    [photos, possiblePhotos]
  );

  const lightboxIndex = useMemo(() => {
    if (!lightboxPhoto) return -1;
    return allVisiblePhotos.findIndex((p) => p.id === lightboxPhoto.id);
  }, [allVisiblePhotos, lightboxPhoto]);

  const navigateLightbox = useCallback(
    (delta: number) => {
      if (lightboxIndex < 0 || allVisiblePhotos.length <= 1) return;
      const nextIdx = (lightboxIndex + delta + allVisiblePhotos.length) % allVisiblePhotos.length;
      setLightboxPhoto(allVisiblePhotos[nextIdx]);
    },
    [allVisiblePhotos, lightboxIndex]
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  // Keyboard shortcuts cho Lightbox (←, →, Esc, Space)
  useEffect(() => {
    if (!lightboxPhoto) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxPhoto(null);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        navigateLightbox(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navigateLightbox(1);
      } else if (e.key === " ") {
        e.preventDefault();
        if (lightboxPhoto) toggleSelect(lightboxPhoto.id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxPhoto, navigateLightbox, toggleSelect]);

  async function loadGallery(options?: {
    targetSlug?: string;
    targetPage?: number;
    targetLimit?: number;
    updateUrl?: boolean;
    scrollToGrid?: boolean;
    resetSelection?: boolean;
  }) {
    const slugToLoad = options?.targetSlug ?? event?.slug ?? "saigon-pickleball-open-2026";
    const pageToLoad = options?.targetPage ?? 1;
    const limitToLoad = options?.targetLimit ?? pageSize;
    const isSwitchingEvent = Boolean(options?.targetSlug && event && options.targetSlug !== event.slug);

    setLoadingPage(true);
    try {
      const res = await fetch(
        `/api/events/${slugToLoad}?page=${pageToLoad}&limit=${limitToLoad}`
      );
      if (!res.ok) return;
      const data = await res.json();
      const pag = data.pagination ?? {
        page: pageToLoad,
        limit: limitToLoad,
        total_photos: data.photos?.length ?? 0,
        total_pages: 1,
      };

      setEvent(data.event);
      if (data.event?.enable_face_search === false && data.event?.enable_bib_search !== false) {
        setTab("bib");
      } else if (data.event?.enable_bib_search === false && data.event?.enable_face_search !== false) {
        setTab("selfie");
      }
      setPhotos(data.photos ?? []);
      setPossiblePhotos([]);
      setIsSearchMode(false);
      setPage(pag.page);
      setPageSize(pag.limit);
      setTotalPhotos(pag.total_photos);
      setTotalPages(pag.total_pages);

      if (isSwitchingEvent || options?.resetSelection) {
        setSelectedIds([]);
        setOrder(null);
      }

      const startIdx = pag.total_photos === 0 ? 0 : (pag.page - 1) * pag.limit + 1;
      const endIdx = Math.min(pag.page * pag.limit, pag.total_photos);
      setSearchInfo(
        pag.total_photos > 0
          ? `Hiển thị ${startIdx}–${endIdx} / ${pag.total_photos.toLocaleString("vi-VN")} ảnh (Trang ${pag.page}/${pag.total_pages})`
          : "Chưa có ảnh trong giải đấu này"
      );

      if (options?.updateUrl && typeof window !== "undefined") {
        window.history.replaceState(
          null,
          "",
          `/?event=${encodeURIComponent(slugToLoad)}&page=${pag.page}&limit=${pag.limit}`
        );
      }
      if (options?.scrollToGrid && galleryTopRef.current) {
        galleryTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch {
      toast.error("Không thể tải thư viện ảnh. Vui lòng thử lại.");
    } finally {
      setLoadingPage(false);
    }
  }

  function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: Array<number | "ellipsis"> = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push("ellipsis");
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < total - 1) pages.push("ellipsis");
    pages.push(total);
    return pages;
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get("event");
    const requestedPage = Number.parseInt(params.get("page") ?? "1", 10);
    const requestedLimit = Number.parseInt(params.get("limit") ?? "100", 10);
    const validPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const validLimit = [60, 100, 200].includes(requestedLimit) ? requestedLimit : 100;

    async function init() {
      const listRes = await fetch("/api/events");
      let list: EventInfo[] = [];
      if (listRes.ok) {
        const listData = await listRes.json();
        list = listData.events ?? [];
        setEventsList(list);
      }
      const initialSlug = requestedSlug || list[0]?.slug || "saigon-pickleball-open-2026";
      await loadGallery({
        targetSlug: initialSlug,
        targetPage: validPage,
        targetLimit: validLimit,
      });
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
      setCameraError(
        "Không mở được camera trực tiếp trên trình duyệt — đang chuyển sang máy ảnh thiết bị..."
      );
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
    setSearchInfo("Đang nén ảnh Selfie & quét khuôn mặt AI trên toàn bộ sự kiện...");
    try {
      const optimizedBlob = await compressSelfieBlob(blob);
      const fd = new FormData();
      fd.append("event_id", event.id);
      fd.append("consent_accepted", "true");
      fd.append(
        "file",
        new File([optimizedBlob], filename, { type: optimizedBlob.type || "image/jpeg" })
      );

      const res = await fetch("/api/search/selfie-upload", {
        method: "POST",
        body: fd,
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        latency_ms?: number;
        photos?: PhotoItem[];
        possible_matches?: PhotoItem[];
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          const msg = `Máy chủ trả về phản hồi không hợp lệ (HTTP ${res.status}). Vui lòng thử lại.`;
          setSearchInfo(msg);
          toast.error(msg);
          return;
        }
      }
      if (!res.ok) {
        const msg = data.error ?? `Không thể tìm kiếm khuôn mặt (HTTP ${res.status})`;
        setSearchInfo(msg);
        toast.error(msg);
        return;
      }
      const matchedCount = data.photos?.length ?? 0;
      const possibleCount = data.possible_matches?.length ?? 0;
      setPhotos(data.photos ?? []);
      setPossiblePhotos(data.possible_matches ?? []);
      setIsSearchMode(true);
      setSearchInfo(
        `Quét Selfie AI hoàn tất (${data.latency_ms ?? 0} ms): khớp ${matchedCount} ảnh chính` +
          (possibleCount ? ` + ${possibleCount} ảnh có thể là bạn` : "")
      );
      if (matchedCount + possibleCount > 0) {
        toast.success(`Tìm thấy ${matchedCount + possibleCount} ảnh của bạn!`);
        galleryTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        toast.info("Chưa tìm thấy ảnh khớp khuôn mặt này. Hãy thử ảnh rõ sáng hơn.");
      }
    } catch {
      const msg = "Không thể kết nối đến máy chủ tìm kiếm khuôn mặt. Vui lòng thử lại.";
      setSearchInfo(msg);
      toast.error(msg);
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
      0.88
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
      if (!res.ok) {
        toast.error(data.error ?? "Không thể tìm theo số Bib");
        return;
      }
      const matched = (data.photos ?? []).map(
        (p: { asset_id: string; preview_url: string; thumb_url?: string }) => ({
          id: p.asset_id,
          preview_url: p.preview_url,
          thumb_url: p.thumb_url,
        })
      );
      setPhotos(matched);
      setIsSearchMode(true);
      setSearchInfo(
        `Kết quả Bib #${bibQuery.trim()}: ${data.count ?? 0} ảnh (${data.latency_ms ?? 0} ms)`
      );
      if (matched.length > 0) {
        toast.success(`Tìm thấy ${matched.length} ảnh cho số Bib #${bibQuery.trim()}`);
      } else {
        toast.info(`Không tìm thấy ảnh cho Bib #${bibQuery.trim()}. Hãy thử tìm bằng Selfie AI.`);
      }
    } catch {
      toast.error("Lỗi kết nối khi tìm theo số Bib.");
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

  function handleSelectAllVisible() {
    const ids = allVisiblePhotos.map((p) => p.id);
    if (ids.length === 0) return;
    const allSelected = ids.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      toast.info("Đã bỏ chọn tất cả ảnh trong danh sách này.");
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
      toast.success(`Đã chọn ${ids.length} ảnh.`);
    }
  }

  async function handleCreateOrder(orderType: "single_pack" | "combo_all" | "free_gift") {
    if (!event || selectedIds.length === 0) return;
    const isFree = event.pricing_mode === "free";
    if (!isFree && !email.trim()) {
      setCheckoutOpen(true);
      setOrder(null);
      return;
    }

    setCreatingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: event.id,
          order_type: isFree ? "free_gift" : orderType,
          asset_ids: selectedIds,
          customer_email: email.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Không thể tạo đơn hàng");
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
      toast.success(
        data.is_free
          ? "Ảnh gốc miễn phí của bạn đã sẵn sàng tải về!"
          : `Đã tạo mã VietQR cho đơn ${data.order.order_code}`
      );
    } catch {
      toast.error("Lỗi kết nối khi tạo đơn hàng.");
    } finally {
      setCreatingOrder(false);
    }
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
      toast.success("Thanh toán thành công! Đã mở khóa ảnh gốc.");
    } else {
      toast.error("Không thể xác nhận webhook thanh toán.");
    }
  }

  async function handleDownloadOriginal(assetId: string) {
    if (!order) return;
    setDownloadingId(assetId);
    try {
      const res = await fetch(
        `/api/orders/${order.orderCode}/download/${assetId}?token=${order.accessToken}`
      );
      const data = await res.json();
      if (res.ok && data.download_url) {
        window.open(data.download_url, "_blank");
      } else {
        toast.error(data.error ?? "Không thể tải ảnh gốc");
      }
    } catch {
      toast.error("Lỗi mạng khi lấy link tải ảnh gốc.");
    } finally {
      setDownloadingId(null);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error("Trình duyệt không hỗ trợ sao chép nhanh.");
    }
  }

  function renderPhotoCard(p: PhotoItem) {
    const isSelected = selectedIds.includes(p.id);
    const displaySrc = p.thumb_url || p.preview_url;
    return (
      <div
        key={p.id}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={isSelected ? "Bỏ chọn ảnh này" : "Chọn ảnh này"}
        onClick={() => toggleSelect(p.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleSelect(p.id);
          }
        }}
        className={`group relative mb-3 break-inside-avoid cursor-pointer overflow-hidden rounded-2xl border-2 bg-slate-100 shadow-xs transition duration-200 hover:shadow-md ${
          isSelected
            ? "border-brand-amber ring-2 ring-amber-300/70"
            : "border-slate-200/80 hover:border-slate-300"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={displaySrc}
          alt="Ảnh sự kiện Media4Sport (có watermark)"
          loading="lazy"
          decoding="async"
          className="block h-auto w-full object-contain transition duration-300 group-hover:scale-[1.02]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/40 to-transparent" />

        {/* Nút xem lớn Lightbox (touch target 36px+) */}
        <button
          type="button"
          title="Xem ảnh lớn"
          aria-label="Xem ảnh lớn"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxPhoto(p);
          }}
          className="absolute left-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white shadow backdrop-blur-sm transition hover:bg-black/85 active:scale-95"
        >
          <Eye className="h-4 w-4" />
        </button>

        {/* Nút chọn nhanh */}
        <div className="absolute right-2 top-2">
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold shadow transition ${
              isSelected
                ? "scale-105 bg-brand-amber text-white"
                : "bg-white/95 text-slate-700 group-hover:bg-white"
            }`}
          >
            {isSelected ? <Check className="h-4 w-4 stroke-[2.5]" /> : "+"}
          </span>
        </div>

        {p.similarity !== undefined && (
          <span className="absolute bottom-2 left-2 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 backdrop-blur-sm">
            Khớp {(p.similarity * 100).toFixed(0)}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f7fa]">
      {/* Sticky Full-Width Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-media4sport.png"
              alt="Media4Sport.com"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/takedown"
              className="hidden items-center gap-1 rounded-full px-3 py-2 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-brand-navy sm:inline-flex"
            >
              <Flag className="h-3.5 w-3.5" /> Gỡ ảnh
            </Link>
            <Link
              href="/admin"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-semibold text-brand-navy transition hover:border-slate-300 hover:bg-slate-100"
            >
              <Wrench className="h-3.5 w-3.5" /> Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 pb-28 sm:px-6">
        {/* Horizontal Event Switcher Carousel */}
        {eventsList.length > 1 && (
          <section aria-label="Danh sách giải đấu" className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Giải đấu đang mở ({eventsList.length})
              </h2>
              <span className="text-[11px] text-slate-400 sm:hidden">Vuốt ngang để chọn →</span>
            </div>
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
              {eventsList.map((ev) => {
                const isActive = ev.slug === event?.slug;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() =>
                      loadGallery({
                        targetSlug: ev.slug,
                        targetPage: 1,
                        updateUrl: true,
                        resetSelection: true,
                      })
                    }
                    className={`group flex w-56 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border-2 text-left transition ${
                      isActive
                        ? "border-brand-navy bg-white shadow-md ring-2 ring-brand-navy/10"
                        : "border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    <div className="relative h-24 w-full overflow-hidden bg-slate-100">
                      {ev.cover_preview_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.cover_preview_url}
                          alt={ev.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-[50%_20%] transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                          <ImageIcon className="h-5 w-5" />
                          <span className="text-[10px]">Chưa có ảnh bìa</span>
                        </div>
                      )}
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow ${
                          ev.pricing_mode === "free"
                            ? "bg-emerald-600 text-white"
                            : "bg-brand-navy/90 text-white"
                        }`}
                      >
                        {ev.pricing_mode === "free"
                          ? "Miễn phí"
                          : `${ev.single_photo_price_vnd.toLocaleString("vi-VN")}đ`}
                      </span>
                      {ev.live_ingest_enabled && (
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          <Radio className="h-2.5 w-2.5 animate-pulse" /> LIVE
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="line-clamp-1 text-xs font-bold text-slate-900">
                        {ev.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {(ev.photo_count ?? 0).toLocaleString("vi-VN")} ảnh
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Event Hero & Dual AI Search Card */}
        <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          {/* Athletic Hero Header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-brand-navy via-brand-blue to-slate-900 px-5 py-6 text-white sm:px-8 sm:py-7">
            {event?.cover_preview_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.cover_preview_url}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-2.5 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {event?.live_ingest_enabled && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/90 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                    <Radio className="h-3 w-3 animate-pulse" /> Đang cập nhật trực tiếp
                  </span>
                )}
                {event?.pricing_mode === "free" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
                    <Gift className="h-3.5 w-3.5" /> Tặng miễn phí cho VĐV — Tải ảnh gốc 0đ
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-slate-100 ring-1 ring-white/20">
                    Ảnh lẻ {(event?.single_photo_price_vnd ?? 39000).toLocaleString("vi-VN")}đ • Combo trọn bộ{" "}
                    {(event?.combo_all_price_vnd ?? 249000).toLocaleString("vi-VN")}đ
                  </span>
                )}
              </div>

              <h1 className="max-w-2xl text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {event?.name ?? "Media4Sport — Tìm Ảnh Thể thao AI"}
              </h1>

              <p className="max-w-xl text-xs text-slate-200/90 sm:text-sm">
                Tìm lại khoảnh khắc thi đấu của bạn chỉ trong 1 giây bằng Khuôn mặt Selfie AI hoặc Số Bib.
              </p>
            </div>
          </div>

          {/* Dual Search Box */}
          {(event?.enable_face_search !== false || event?.enable_bib_search !== false) && (
            <div className="mx-auto max-w-2xl p-4 sm:p-6">
              <div
                role="tablist"
                aria-label="Phương thức tìm ảnh"
                className={`grid gap-1.5 rounded-2xl bg-slate-100 p-1.5 text-xs font-bold ${
                  event?.enable_face_search !== false && event?.enable_bib_search !== false
                    ? "grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {event?.enable_face_search !== false && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "selfie"}
                    onClick={() => setTab("selfie")}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 transition ${
                      tab === "selfie"
                        ? "bg-white text-brand-navy shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-brand-amber" />
                    Tìm bằng Selfie AI
                  </button>
                )}
                {event?.enable_bib_search !== false && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "bib"}
                    onClick={() => setTab("bib")}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 transition ${
                      tab === "bib"
                        ? "bg-white text-brand-navy shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Search className="h-3.5 w-3.5 text-brand-accent" />
                    Tìm theo Số Bib
                  </button>
                )}
              </div>

              {tab === "bib" && event?.enable_bib_search !== false ? (
                <form onSubmit={handleBibSearch} className="mt-4 flex gap-2">
                  <input
                    value={bibQuery}
                    onChange={(e) => setBibQuery(e.target.value.toUpperCase())}
                    placeholder="Nhập số Bib của bạn (VD: 1042, A8383)..."
                    aria-label="Nhập số Bib"
                    className="min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold tracking-wide text-slate-900 placeholder:font-normal placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={searching || !bibQuery.trim()}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {searching ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Tìm
                  </button>
                </form>
              ) : (
                <div className="mt-4 space-y-3.5">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-xs transition ${
                      consentChecked
                        ? "border-emerald-200 bg-emerald-50/50 text-slate-800"
                        : "border-amber-200 bg-amber-50/40 text-slate-700 hover:border-amber-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-navy"
                    />
                    <span className="leading-relaxed">
                      Tôi đồng ý xử lý khuôn mặt tạm thời trên RAM để tìm ảnh trong giải đấu này (không lưu trữ ảnh Selfie, tự hủy theo{" "}
                      <strong className="font-semibold text-brand-navy">Nghị định 13/2023/NĐ-CP</strong>).
                    </span>
                  </label>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!consentChecked || searching}
                      onClick={openLiveCamera}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-blue active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {searching ? (
                        <Loader2 className="h-4 w-4 animate-spin text-brand-amber" />
                      ) : (
                        <Camera className="h-4 w-4 text-brand-amber" />
                      )}
                      {searching ? "Đang quét AI..." : "Chụp ảnh Selfie ngay"}
                    </button>

                    <label
                      className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-brand-navy/20 bg-white px-4 py-3 text-sm font-bold text-brand-navy transition ${
                        !consentChecked || searching
                          ? "pointer-events-none opacity-45"
                          : "hover:border-brand-navy/40 hover:bg-slate-50 active:scale-[0.99]"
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

                  <input
                    ref={mobileCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleSelfieFile}
                    className="hidden"
                  />

                  {cameraError && (
                    <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      {cameraError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Gallery Status Bar & Actions */}
        <div
          ref={galleryTopRef}
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-800">{searchInfo}</span>
            {isSearchMode && (
              <button
                type="button"
                onClick={() => loadGallery({ targetPage: 1, updateUrl: true })}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-brand-navy transition hover:bg-slate-200"
              >
                <RotateCcw className="h-3 w-3" /> Xem toàn bộ ảnh
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSearchMode && allVisiblePhotos.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-amber/40 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Chọn tất cả ({allVisiblePhotos.length})
              </button>
            )}

            {!isSearchMode && totalPhotos > 0 && (
              <label className="inline-flex items-center gap-1.5 text-slate-500">
                <span>Hiển thị:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    const nextLimit = Number(e.target.value);
                    loadGallery({
                      targetPage: 1,
                      targetLimit: nextLimit,
                      updateUrl: true,
                    });
                  }}
                  className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-brand-navy"
                >
                  <option value={60}>60 / trang</option>
                  <option value={100}>100 / trang</option>
                  <option value={200}>200 / trang</option>
                </select>
              </label>
            )}
          </div>
        </div>

        {/* Masonry Gallery / Skeleton / Empty State */}
        {loadingPage || searching ? (
          <div
            aria-label="Đang tải thư viện ảnh"
            className="columns-2 gap-3 sm:columns-3 lg:columns-4"
          >
            {SKELETON_HEIGHTS.map((h, i) => (
              <div
                key={i}
                className={`mb-3 w-full break-inside-avoid animate-pulse rounded-2xl bg-slate-200/80 ${h}`}
              />
            ))}
          </div>
        ) : photos.length === 0 && possiblePhotos.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ImageIcon className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              {isSearchMode ? "Chưa tìm thấy ảnh phù hợp" : "Sự kiện chưa có ảnh nào"}
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
              {isSearchMode
                ? "Mẹo: Hãy thử tải ảnh Selfie chính diện đủ sáng (không đeo kính râm/khẩu trang), hoặc kiểm tra lại số Bib."
                : "Ban tổ chức đang đồng bộ ảnh lên hệ thống. Vui lòng quay lại sau ít phút."}
            </p>
            {isSearchMode && (
              <button
                type="button"
                onClick={() => loadGallery({ targetPage: 1, updateUrl: true })}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-blue"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Quay lại xem tất cả ảnh
              </button>
            )}
          </div>
        ) : (
          <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
            {photos.map((p) => renderPhotoCard(p))}
          </div>
        )}

        {/* Pagination Bar */}
        {!isSearchMode && totalPages > 1 && (
          <nav
            aria-label="Phân trang thư viện ảnh"
            className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:flex-row sm:justify-between"
          >
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || loadingPage}
                onClick={() =>
                  loadGallery({ targetPage: page - 1, updateUrl: true, scrollToGrid: true })
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" /> Trước
              </button>

              {buildPageNumbers(page, totalPages).map((item, idx) =>
                item === "ellipsis" ? (
                  <span key={`e-${idx}`} className="px-1 text-xs text-slate-400">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    disabled={loadingPage}
                    aria-current={item === page ? "page" : undefined}
                    onClick={() =>
                      loadGallery({ targetPage: item, updateUrl: true, scrollToGrid: true })
                    }
                    className={`min-h-[38px] min-w-[38px] rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                      item === page
                        ? "bg-brand-navy text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={page >= totalPages || loadingPage}
                onClick={() =>
                  loadGallery({ targetPage: page + 1, updateUrl: true, scrollToGrid: true })
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Sau <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <span>Đến trang:</span>
              <select
                value={page}
                disabled={loadingPage}
                onChange={(e) =>
                  loadGallery({
                    targetPage: Number(e.target.value),
                    updateUrl: true,
                    scrollToGrid: true,
                  })
                }
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-navy"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <option key={pNum} value={pNum}>
                    Trang {pNum} / {totalPages}
                  </option>
                ))}
              </select>
            </label>
          </nav>
        )}

        {/* Possible Matches (góc nghiêng / đội mũ) */}
        {possiblePhotos.length > 0 && (
          <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <UserCheck className="h-4 w-4 text-brand-accent" />
              <span>Có thể là bạn (góc nghiêng / ánh sáng yếu — {possiblePhotos.length} ảnh)</span>
            </div>
            <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
              {possiblePhotos.map((p) => renderPhotoCard(p))}
            </div>
          </section>
        )}
      </main>

      {/* Lightbox xem ảnh lớn (hỗ trợ Prev/Next, Keyboard & Touch Swipe) */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem trước ảnh lớn"
          onClick={() => setLightboxPhoto(null)}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (startX !== null && endX !== null) {
              const delta = endX - startX;
              if (Math.abs(delta) > 48) {
                navigateLightbox(delta < 0 ? 1 : -1);
              }
            }
          }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-slate-900 shadow-2xl ring-1 ring-white/10"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <span className="font-semibold">
                  {lightboxIndex >= 0
                    ? `Ảnh ${lightboxIndex + 1} / ${allVisiblePhotos.length}`
                    : "Xem trước ảnh"}
                </span>
                {lightboxPhoto.similarity !== undefined && (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    Khớp {(lightboxPhoto.similarity * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label="Đóng xem trước"
                onClick={() => setLightboxPhoto(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black p-2 sm:p-4">
              {allVisiblePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Ảnh trước"
                    onClick={() => navigateLightbox(-1)}
                    className="absolute left-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/85 sm:left-4"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    aria-label="Ảnh tiếp theo"
                    onClick={() => navigateLightbox(1)}
                    className="absolute right-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/85 sm:right-4"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxPhoto.preview_url}
                alt="Xem trước ảnh lớn có Watermark"
                fetchPriority="high"
                className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900 px-4 py-3">
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <span>
                  Mã ảnh: <strong className="font-mono text-white">{lightboxPhoto.id.slice(0, 8)}</strong>
                </span>
                <Link
                  href={`/takedown?asset_id=${encodeURIComponent(lightboxPhoto.id)}`}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 transition hover:text-amber-300"
                >
                  <Flag className="h-3 w-3" /> Yêu cầu gỡ ảnh
                </Link>
              </div>
              <button
                type="button"
                onClick={() => toggleSelect(lightboxPhoto.id)}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white transition ${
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chụp ảnh Selfie trực tiếp"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/10">
            <div className="flex items-center justify-between px-4 py-3.5">
              <span className="text-sm font-bold">Chụp Selfie để quét AI</span>
              <button
                type="button"
                aria-label="Đóng camera"
                onClick={closeLiveCamera}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-square w-full bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-56 w-44 rounded-full border-2 border-dashed border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
            </div>
            <div className="space-y-3 p-4 text-center">
              <p className="text-[11px] leading-relaxed text-slate-300">
                Đặt khuôn mặt vào giữa khung oval, đủ ánh sáng — ảnh chỉ xử lý trên RAM và không lưu trữ.
              </p>
              <button
                type="button"
                onClick={handleCaptureAndScan}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-amber py-3 text-sm font-bold text-white shadow-md transition hover:bg-amber-600 active:scale-[0.99]"
              >
                <Camera className="h-4 w-4" /> Chụp &amp; Quét Ảnh Trùng Ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Cart Bar (iOS Safe-Area Ready) */}
      {selectedIds.length > 0 && (() => {
        const isFreeEvent = event?.pricing_mode === "free";
        const singlePrice = event?.single_photo_price_vnd ?? 39000;
        const comboPrice = event?.combo_all_price_vnd ?? 249000;
        const rawTotal = selectedIds.length * singlePrice;
        const effectiveTotal = isFreeEvent ? 0 : Math.min(rawTotal, comboPrice);
        const comboApplied = !isFreeEvent && rawTotal > comboPrice;
        const savedAmount = comboApplied ? rawTotal - comboPrice : 0;

        return (
          <div className="pb-safe fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 px-4 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  title="Bỏ chọn tất cả"
                  aria-label="Bỏ chọn tất cả ảnh"
                  onClick={() => setSelectedIds([])}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <div className="text-xs">
                  <div className="font-bold text-slate-900">
                    Đã chọn {selectedIds.length} ảnh
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={
                        isFreeEvent
                          ? "font-bold text-emerald-700"
                          : "font-bold text-brand-navy"
                      }
                    >
                      {isFreeEvent
                        ? "Miễn phí (0đ)"
                        : `${effectiveTotal.toLocaleString("vi-VN")}đ`}
                    </span>
                    {savedAmount > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Trần Combo • Tiết kiệm {savedAmount.toLocaleString("vi-VN")}đ
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isFreeEvent ? (
                <button
                  type="button"
                  disabled={creatingOrder}
                  onClick={() => handleCreateOrder("free_gift")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
                >
                  {creatingOrder ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Gift className="h-4 w-4" />
                  )}
                  Nhận ảnh gốc miễn phí
                </button>
              ) : (
                <button
                  type="button"
                  disabled={creatingOrder}
                  onClick={() => handleCreateOrder("single_pack")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-blue active:scale-[0.99] disabled:opacity-60"
                >
                  {creatingOrder ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShoppingCart className="h-4 w-4" />
                  )}
                  Thanh toán VietQR
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* VietQR Checkout & Free Gift Download Modal */}
      {checkoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Thanh toán và tải ảnh gốc"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-brand-navy">
                {!order
                  ? "Nhập thông tin nhận link tải ảnh"
                  : order.paid
                    ? order.isFree
                      ? "Ảnh gốc miễn phí đã sẵn sàng!"
                      : "Thanh toán thành công!"
                    : `Thanh toán VietQR — ${order.orderCode}`}
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={() => setCheckoutOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!order ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCreateOrder("single_pack");
                }}
                className="mt-4 space-y-4"
              >
                <p className="text-xs leading-relaxed text-slate-600">
                  Vui lòng nhập Email để nhận mã đơn hàng &amp; link tải lại ảnh gốc chất lượng cao (hiệu lực 30 ngày).
                </p>
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-semibold text-slate-700">
                    Email nhận ảnh *
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vdv@example.com"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingOrder}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-brand-navy py-2.5 text-sm font-bold text-white transition hover:bg-brand-blue disabled:opacity-60"
                >
                  {creatingOrder ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Tạo mã VietQR ngay ({selectedIds.length} ảnh)
                </button>
              </form>
            ) : !order.paid ? (
              <div className="mt-4 space-y-4 text-center">
                {order.qrImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={order.qrImageUrl}
                    alt="Mã thanh toán VietQR"
                    className="mx-auto h-56 w-56 rounded-2xl border border-slate-200 bg-white p-2 object-contain shadow-xs"
                  />
                )}

                <div className="space-y-2 rounded-2xl bg-slate-50 p-3.5 text-left text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Số tiền cần chuyển:</span>
                    <button
                      type="button"
                      onClick={() => copyText(String(order.amountVnd), "số tiền")}
                      className="inline-flex items-center gap-1 font-bold text-brand-navy hover:text-brand-accent"
                    >
                      {order.amountVnd.toLocaleString("vi-VN")}đ <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Nội dung chuyển khoản:</span>
                    <button
                      type="button"
                      onClick={() => copyText(order.orderCode, "mã đơn hàng")}
                      className="inline-flex items-center gap-1 font-mono font-bold text-brand-navy hover:text-brand-accent"
                    >
                      {order.orderCode} <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {process.env.NODE_ENV !== "production" && (
                  <button
                    type="button"
                    onClick={handleSimulateVietQrPaid}
                    className="min-h-[44px] w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                  >
                    Giả lập Webhook VietQR Thành công (Chế độ Test)
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Đã mở khóa ảnh gốc không watermark (Signed URL 15 phút).</span>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {order.assetIds.map((aid, idx) => (
                    <button
                      key={aid}
                      type="button"
                      disabled={downloadingId === aid}
                      onClick={() => handleDownloadOriginal(aid)}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-brand-navy transition hover:border-brand-accent/40 hover:bg-slate-50 disabled:opacity-60"
                    >
                      <span>
                        Ảnh gốc #{idx + 1} <span className="font-mono text-slate-400">({aid.slice(0, 8)})</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-brand-accent">
                        {downloadingId === aid ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Tải gốc
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <span>© 2026 Media4Sport.com — Ảnh Thể thao AI</span>
          <Link href="/takedown" className="font-semibold text-brand-accent hover:underline">
            Yêu cầu gỡ / làm mờ ảnh (Nghị định 13)
          </Link>
        </div>
      </footer>
    </div>
  );
}
