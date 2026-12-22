"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Gift,
  Image as ImageIcon,
  PlusCircle,
  Tag,
  Wrench,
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

interface EventRow {
  id: string;
  slug: string;
  name: string;
  sport_type: SportType;
  event_date: string;
  location: string | null;
  pricing_mode: PricingMode;
  single_photo_price_vnd: number;
  combo_all_price_vnd: number;
  status: EventStatus;
  photo_count: number;
  cover_preview_url: string | null;
}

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

export default function AdminEventsPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [sportType, setSportType] = useState<SportType>("pickleball");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [pricingMode, setPricingMode] = useState<PricingMode>("paid");
  const [singlePrice, setSinglePrice] = useState("39000");
  const [comboPrice, setComboPrice] = useState("249000");
  const [status, setStatus] = useState<EventStatus>("published");

  async function loadEvents() {
    setLoading(true);
    try {
      const res = await fetch("/api/events?all=1");
      if (!res.ok) return;
      const data = await res.json();
      setEvents(data.events ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim(),
        sport_type: sportType,
        event_date: eventDate,
        location: location.trim() || undefined,
        pricing_mode: pricingMode,
        single_photo_price_vnd: pricingMode === "free" ? 0 : Number(singlePrice),
        combo_all_price_vnd: pricingMode === "free" ? 0 : Number(comboPrice),
        status,
      };

      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        const fieldErrors = data.details?.fieldErrors as Record<string, string[]> | undefined;
        const firstFieldErr = fieldErrors ? Object.values(fieldErrors).flat()[0] : null;
        setErrorMsg(firstFieldErr || data.error || "Không thể khởi tạo sự kiện");
        return;
      }

      setSuccessMsg(
        pricingMode === "free"
          ? `Đã tạo sự kiện miễn phí "${data.event.name}" (0đ cho VĐV).`
          : `Đã tạo sự kiện bán ảnh "${data.event.name}" (Ảnh lẻ ${Number(data.event.single_photo_price_vnd).toLocaleString()}đ • Combo ${Number(data.event.combo_all_price_vnd).toLocaleString()}đ).`
      );
      setName("");
      setSlug("");
      setSlugEdited(false);
      setLocation("");
      await loadEvents();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-white px-4 py-6 shadow-sm">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Trang chủ VĐV
        </Link>
        <Link
          href="/admin/review"
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-brand-navy hover:bg-slate-100"
        >
          <Wrench className="h-3.5 w-3.5" /> Duyệt Bib OCR
        </Link>
      </div>

      <h1 className="mt-4 text-xl font-bold text-brand-navy">
        Admin — Khởi tạo &amp; Quản lý Sự kiện (Event)
      </h1>
      <p className="text-xs text-slate-500">
        Chọn chế độ triển khai cho từng sự kiện: <strong>Bán theo định giá nhập tay</strong> hoặc{" "}
        <strong>Tặng miễn phí cho Vận động viên</strong>.
      </p>

      {/* Form khởi tạo Event */}
      <form
        onSubmit={handleSubmit}
        className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-brand-navy">
          <PlusCircle className="h-4 w-4 text-brand-amber" />
          <span>Khởi tạo Sự kiện mới</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên sự kiện *
            </label>
            <input
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: HCMC Charity Run 2026"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              placeholder="vd: hcmc-charity-run-2026"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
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
              onChange={(e) => setSportType(e.target.value as SportType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Ngày diễn ra *
            </label>
            <input
              required
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Trạng thái phát hành
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EventStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="published">Công khai (Published)</option>
              <option value="draft">Nháp (Draft)</option>
              <option value="archived">Lưu trữ (Archived)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Địa điểm</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="VD: Quận 7, TP. Hồ Chí Minh"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        {/* Lựa chọn Chế độ triển khai: Bán theo định giá nhập vào vs Tặng miễn phí */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Chế độ triển khai sự kiện *
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPricingMode("paid")}
              className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition ${
                pricingMode === "paid"
                  ? "border-brand-navy bg-white shadow-sm"
                  : "border-slate-200 bg-slate-100/60 hover:bg-white"
              }`}
            >
              <Tag
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  pricingMode === "paid" ? "text-brand-amber" : "text-slate-400"
                }`}
              />
              <div>
                <div className="text-sm font-bold text-brand-navy">
                  Bán theo định giá nhập vào
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Admin tự nhập giá ảnh lẻ &amp; giá Combo trọn bộ. VĐV thanh toán qua VietQR để
                  mở khóa ảnh gốc.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPricingMode("free")}
              className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition ${
                pricingMode === "free"
                  ? "border-emerald-600 bg-emerald-50/70 shadow-sm"
                  : "border-slate-200 bg-slate-100/60 hover:bg-white"
              }`}
            >
              <Gift
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  pricingMode === "free" ? "text-emerald-600" : "text-slate-400"
                }`}
              />
              <div>
                <div className="text-sm font-bold text-emerald-900">
                  Tặng miễn phí cho Vận động viên
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-800/80">
                  Giá tự động khóa 0đ. VĐV tìm ảnh và tải ảnh gốc miễn phí ngay, bỏ qua bước VietQR.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Cấu hình giá chi tiết */}
        {pricingMode === "paid" ? (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Định giá Ảnh lẻ (VNĐ) *
              </label>
              <input
                required
                type="number"
                min={1000}
                step={1000}
                value={singlePrice}
                onChange={(e) => setSinglePrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Định giá Combo trọn bộ (VNĐ) *
              </label>
              <input
                required
                type="number"
                min={1000}
                step={1000}
                value={comboPrice}
                onChange={(e) => setComboPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
            🎁 Chế độ <strong>Tặng miễn phí</strong> đang được chọn: giá ảnh lẻ và giá Combo được
            đặt tự động là <strong>0đ</strong>. Vận động viên vẫn nhận ảnh gốc không watermark qua
            Signed URL an toàn (15 phút).
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            ⚠️ {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            ✅ {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy py-2.5 text-sm font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
        >
          <PlusCircle className="h-4 w-4" />
          {submitting ? "Đang khởi tạo..." : "Khởi tạo Sự kiện"}
        </button>
      </form>

      {/* Danh sách Events hiện có */}
      <section className="mt-6 space-y-3">
        <h2 className="text-sm font-bold text-brand-navy">
          Danh sách Sự kiện ({events.length})
        </h2>
        {loading ? (
          <p className="text-xs text-slate-500">Đang tải danh sách sự kiện...</p>
        ) : events.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có sự kiện nào.</p>
        ) : (
          <div className="space-y-2.5">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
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
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-brand-navy">{ev.name}</span>
                      {ev.pricing_mode === "free" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <Gift className="h-3 w-3" /> Tặng miễn phí (0đ)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          <Tag className="h-3 w-3" /> Bán: {ev.single_photo_price_vnd.toLocaleString()}đ /{" "}
                          {ev.combo_all_price_vnd.toLocaleString()}đ
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                        {ev.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {String(ev.event_date).slice(0, 10)}
                      </span>
                      <span className="font-mono text-[11px]">/{ev.slug}</span>
                      <span>{ev.photo_count} ảnh</span>
                    </div>
                  </div>
                </div>
                {ev.status === "published" && (
                  <Link
                    href={`/?event=${ev.slug}`}
                    className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-brand-navy hover:bg-slate-50 sm:self-center"
                  >
                    Mở trang VĐV <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
