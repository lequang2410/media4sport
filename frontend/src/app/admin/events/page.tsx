"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Gift,
  Globe,
  Image as ImageIcon,
  PlusCircle,
  Radio,
  Search,
  Tag,
  X,
} from "lucide-react";

type PricingMode = "paid" | "free";
type SportType =
  | "pickleball"
  | "hyrox"
  | "running"
  | "trail"
  | "triathlon"
  | "motorsport"
  | "other";
type EventStatus = "draft" | "published" | "archived";
type Visibility = "public" | "unlisted";

interface AdminEventRow {
  id: string;
  slug: string;
  name: string;
  sport_type: SportType;
  event_date: string;
  location: string | null;
  province: string | null;
  organizer: string | null;
  pricing_mode: PricingMode;
  single_photo_price_vnd: number;
  combo_all_price_vnd: number;
  status: EventStatus;
  visibility: Visibility;
  enable_bib_search: boolean;
  enable_face_search: boolean;
  custom_domain: string | null;
  live_ingest_enabled: boolean;
  album_count: number;
  photo_count: number;
  ai_done_count: number;
  order_count: number;
  revenue_vnd: number;
  cover_preview_url: string | null;
}

const SPORT_LABELS: Record<SportType, string> = {
  pickleball: "Pickleball",
  running: "Chạy bộ",
  trail: "Trail",
  hyrox: "Hyrox",
  triathlon: "Triathlon",
  motorsport: "Motorsport",
  other: "Khác",
};

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function AdminEventsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [events, setEvents] = useState<AdminEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pricingFilter, setPricingFilter] = useState("");
  const [sportFilter, setSportFilter] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Create Modal state
  const [modalOpen, setModalOpen] = useState(searchParams.get("create") === "1");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [sportType, setSportType] = useState<SportType>("running");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [province, setProvince] = useState("");
  const [location, setLocation] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [categoriesInput, setCategoriesInput] = useState("");
  const [pricingMode, setPricingMode] = useState<PricingMode>("paid");
  const [singlePrice, setSinglePrice] = useState("39000");
  const [comboPrice, setComboPrice] = useState("249000");
  const [status, setStatus] = useState<EventStatus>("published");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [enableBibSearch, setEnableBibSearch] = useState(true);
  const [enableFaceSearch, setEnableFaceSearch] = useState(true);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (pricingFilter) params.set("pricing_mode", pricingFilter);
      if (sportFilter) params.set("sport_type", sportFilter);
      if (visibilityFilter) params.set("visibility", visibilityFilter);

      const res = await fetch(`/api/admin/events?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events ?? []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, pricingFilter, sportFilter, visibilityFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadEvents]);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  }

  function handleSportChange(value: SportType) {
    setSportType(value);
    if (value === "pickleball") {
      setEnableBibSearch(false);
    } else {
      setEnableBibSearch(true);
    }
  }

  function resetForm() {
    setName("");
    setSlug("");
    setSlugEdited(false);
    setProvince("");
    setLocation("");
    setOrganizer("");
    setCategoriesInput("");
    setErrorMsg(null);
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const categories = categoriesInput
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          sport_type: sportType,
          event_date: eventDate,
          province: province.trim() || undefined,
          location: location.trim() || undefined,
          organizer: organizer.trim() || undefined,
          categories,
          pricing_mode: pricingMode,
          single_photo_price_vnd: pricingMode === "free" ? 0 : Number(singlePrice),
          combo_all_price_vnd: pricingMode === "free" ? 0 : Number(comboPrice),
          status,
          visibility,
          enable_bib_search: enableBibSearch,
          enable_face_search: enableFaceSearch,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldErrors = data.details?.fieldErrors as Record<string, string[]> | undefined;
        const firstErr = fieldErrors ? Object.values(fieldErrors).flat()[0] : null;
        setErrorMsg(firstErr || data.error || "Không thể khởi tạo sự kiện");
        return;
      }

      resetForm();
      setModalOpen(false);
      await loadEvents();
      if (data.event?.slug) {
        router.push(`/admin/events/${data.event.slug}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function copyPublicLink(evSlug: string) {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/?event=${encodeURIComponent(evSlug)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedSlug(evSlug);
    setTimeout(() => setCopiedSlug(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sự kiện &amp; Album</h1>
          <p className="text-sm text-slate-500">
            Quản lý toàn bộ giải đấu, cấu hình bán/miễn phí, logo riêng, tên miền và tải ảnh đa nguồn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-blue"
        >
          <PlusCircle className="h-4 w-4 text-amber-400" />
          Khởi tạo sự kiện mới
        </button>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tên giải, slug, tỉnh thành, BTC..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-brand-navy focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="published">Công khai (Published)</option>
          <option value="draft">Nháp (Draft)</option>
          <option value="archived">Lưu trữ (Archived)</option>
        </select>
        <select
          value={pricingFilter}
          onChange={(e) => setPricingFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
        >
          <option value="">Tất cả chế độ giá</option>
          <option value="paid">Bán có phí (Paid)</option>
          <option value="free">Tặng miễn phí (Free)</option>
        </select>
        <select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
        >
          <option value="">Tất cả môn</option>
          {Object.entries(SPORT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={visibilityFilter}
          onChange={(e) => setVisibilityFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
        >
          <option value="">Mọi hiển thị</option>
          <option value="public">Hiện trên trang chủ</option>
          <option value="unlisted">Ẩn danh sách (Unlisted)</option>
        </select>
      </div>

      {/* Danh sách sự kiện */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Đang tải danh sách sự kiện...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              Không tìm thấy sự kiện nào khớp bộ lọc hiện tại.
            </p>
          </div>
        ) : (
          events.map((ev) => {
            const aiPct =
              ev.photo_count > 0 ? Math.round((ev.ai_done_count / ev.photo_count) * 100) : 0;
            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 lg:flex-row lg:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    {ev.cover_preview_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ev.cover_preview_url}
                        alt={ev.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/events/${ev.slug}`}
                        className="text-base font-bold text-brand-navy hover:underline"
                      >
                        {ev.name}
                      </Link>
                      {ev.pricing_mode === "free" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <Gift className="h-3 w-3" /> Miễn phí (0đ)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          <Tag className="h-3 w-3" /> {ev.single_photo_price_vnd.toLocaleString("vi-VN")}đ /{" "}
                          {ev.combo_all_price_vnd.toLocaleString("vi-VN")}đ
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ev.status === "published"
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : ev.status === "draft"
                              ? "bg-slate-100 text-slate-700"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {ev.status}
                      </span>
                      {ev.visibility === "unlisted" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          <EyeOff className="h-3 w-3" /> Unlisted
                        </span>
                      )}
                      {ev.live_ingest_enabled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          <Radio className="h-3 w-3" /> LIVE
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {String(ev.event_date).slice(0, 10)}
                      </span>
                      <span>{SPORT_LABELS[ev.sport_type] ?? ev.sport_type}</span>
                      {(ev.province || ev.location) && (
                        <span>• {ev.province || ev.location}</span>
                      )}
                      <span className="font-mono text-[11px] text-slate-400">/{ev.slug}</span>
                      {ev.custom_domain && (
                        <span className="inline-flex items-center gap-1 font-medium text-brand-accent">
                          <Globe className="h-3 w-3" /> {ev.custom_domain}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        <strong>{ev.photo_count.toLocaleString("vi-VN")}</strong> ảnh (AI {aiPct}%)
                      </span>
                      <span>
                        <strong>{ev.album_count}</strong> album con
                      </span>
                      <span>
                        Doanh thu: <strong>{ev.revenue_vnd.toLocaleString("vi-VN")}đ</strong> (
                        {ev.order_count} đơn)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        AI: {ev.enable_face_search ? "Face ✓" : "Face ✗"} •{" "}
                        {ev.enable_bib_search ? "Bib ✓" : "Bib ✗"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <button
                    type="button"
                    onClick={() => copyPublicLink(ev.slug)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {copiedSlug === ev.slug ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" /> Đã copy
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy link
                      </>
                    )}
                  </button>
                  {ev.status === "published" && (
                    <Link
                      href={`/?event=${ev.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Trang VĐV <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <Link
                    href={`/admin/events/${ev.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-blue"
                  >
                    Workspace Album <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Khởi tạo Sự kiện */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-brand-navy">Khởi tạo Sự kiện mới</h2>
                <p className="text-xs text-slate-500">
                  Thiết lập thông tin cơ bản, cấu hình AI và mô hình kinh doanh (Bán / Miễn phí).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tên sự kiện *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="VD: VnExpress Marathon Hue 2026"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Slug đường dẫn *
                  </label>
                  <input
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                    placeholder="vnexpress-marathon-hue-2026"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Môn thể thao
                  </label>
                  <select
                    value={sportType}
                    onChange={(e) => handleSportChange(e.target.value as SportType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {Object.entries(SPORT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngày diễn ra *
                  </label>
                  <input
                    required
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tỉnh / Thành phố
                  </label>
                  <input
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="VD: TP. Hồ Chí Minh"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Địa điểm chi tiết
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="VD: Công viên Bờ sông Sài Gòn"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Đơn vị tổ chức (BTC)
                  </label>
                  <input
                    value={organizer}
                    onChange={(e) => setOrganizer(e.target.value)}
                    placeholder="VD: Nexus Sport Events"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Trạng thái phát hành
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EventStatus)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="published">Công khai (Published)</option>
                    <option value="draft">Nháp (Draft)</option>
                    <option value="archived">Lưu trữ (Archived)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Chế độ hiển thị
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as Visibility)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="public">Hiển thị trên trang chủ</option>
                    <option value="unlisted">Ẩn danh sách (Chỉ mở qua link)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hạng mục (phẩy ngăn cách)
                  </label>
                  <input
                    value={categoriesInput}
                    onChange={(e) => setCategoriesInput(e.target.value)}
                    placeholder="5KM, 10KM, 21KM, 42KM"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Cấu hình AI tìm kiếm */}
              <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={enableFaceSearch}
                    onChange={(e) => setEnableFaceSearch(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-navy"
                  />
                  Bật tìm kiếm Khuôn mặt (InsightFace)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={enableBibSearch}
                    onChange={(e) => setEnableBibSearch(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-navy"
                  />
                  Bật tìm kiếm Số Bib (Tắt cho Pickleball để tăng tốc 2.5×)
                </label>
              </div>

              {/* Chế độ kinh doanh */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPricingMode("paid")}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition ${
                    pricingMode === "paid"
                      ? "border-brand-navy bg-blue-50/40"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Tag className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="text-xs font-bold text-brand-navy">Bán có phí (VietQR)</div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Tự định giá ảnh lẻ &amp; Combo trọn bộ.
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPricingMode("free")}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition ${
                    pricingMode === "free"
                      ? "border-emerald-600 bg-emerald-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-xs font-bold text-emerald-900">Tặng miễn phí (0đ)</div>
                    <p className="mt-0.5 text-[11px] text-emerald-700">
                      VĐV tải ngay bỏ qua VietQR, hỗ trợ đóng Logo tài trợ.
                    </p>
                  </div>
                </button>
              </div>

              {pricingMode === "paid" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Giá ảnh lẻ (VNĐ) *
                    </label>
                    <input
                      required
                      type="number"
                      min={1000}
                      step={1000}
                      value={singlePrice}
                      onChange={(e) => setSinglePrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Giá Combo trọn bộ (VNĐ) *
                    </label>
                    <input
                      required
                      type="number"
                      min={1000}
                      step={1000}
                      value={comboPrice}
                      onChange={(e) => setComboPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-5 py-2 text-xs font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4 text-amber-400" />
                  {submitting ? "Đang khởi tạo..." : "Khởi tạo & Mở Workspace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminEventsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Đang tải quản lý sự kiện...
        </div>
      }
    >
      <AdminEventsContent />
    </Suspense>
  );
}
