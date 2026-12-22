"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Cpu,
  EyeOff,
  FolderKanban,
  Gift,
  Image as ImageIcon,
  PlusCircle,
  Radio,
  Receipt,
  RefreshCw,
  ScanText,
  ShieldAlert,
  Tag,
  TrendingUp,
} from "lucide-react";

interface OverviewData {
  kpis: {
    total_events: number;
    published_events: number;
    paid_events: number;
    free_events: number;
    total_photos: number;
    ai_done_photos: number;
    ai_pending_photos: number;
    ai_failed_photos: number;
    total_orders: number;
    paid_orders: number;
    pending_orders: number;
    underpaid_orders: number;
    free_orders: number;
    revenue_total_vnd: number;
    revenue_this_month_vnd: number;
  };
  todos: {
    needs_review_bibs: number;
    pending_takedowns: number;
    underpaid_orders: number;
    failed_ingest_jobs: number;
    ai_pending_queue: number;
    ai_dlq: number;
    active_workers: number;
  };
  recent_events: Array<{
    id: string;
    slug: string;
    name: string;
    sport_type: string;
    event_date: string;
    location: string | null;
    province: string | null;
    pricing_mode: "paid" | "free";
    single_photo_price_vnd: number;
    combo_all_price_vnd: number;
    status: "draft" | "published" | "archived";
    visibility: "public" | "unlisted";
    live_ingest_enabled: boolean;
    photo_count: number;
    ai_done_count: number;
    order_count: number;
    revenue_vnd: number;
    cover_preview_url: string | null;
  }>;
}

function formatVnd(amount: number): string {
  return `${Number(amount || 0).toLocaleString("vi-VN")}đ`;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) {
        setError("Không thể tải dữ liệu tổng quan");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const kpis = data?.kpis;
  const todos = data?.todos;
  const aiProgressPct =
    kpis && kpis.total_photos > 0
      ? Math.round((kpis.ai_done_photos / kpis.total_photos) * 100)
      : 100;

  const totalActionItems = todos
    ? todos.needs_review_bibs +
      todos.pending_takedowns +
      todos.underpaid_orders +
      todos.failed_ingest_jobs +
      todos.ai_dlq
    : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan vận hành</h1>
          <p className="text-sm text-slate-500">
            Theo dõi KPI nền tảng, việc cần xử lý ngay và danh sách tối đa 30 sự kiện gần đây.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
          <Link
            href="/admin/events?create=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-navy px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-blue"
          >
            <PlusCircle className="h-4 w-4 text-amber-400" />
            Tạo sự kiện mới
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Doanh thu tháng này
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {kpis ? formatVnd(kpis.revenue_this_month_vnd) : "—"}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Lũy kế: <strong className="text-slate-700">{kpis ? formatVnd(kpis.revenue_total_vnd) : "—"}</strong>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sự kiện &amp; Album
            </span>
            <div className="rounded-lg bg-blue-50 p-2 text-brand-navy">
              <FolderKanban className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {kpis ? kpis.total_events : "—"}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-slate-500">
            <span>{kpis?.published_events ?? 0} công khai</span>
            <span>•</span>
            <span>{kpis?.paid_events ?? 0} bán</span>
            <span>•</span>
            <span>{kpis?.free_events ?? 0} miễn phí</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Kho ảnh &amp; AI Index
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <ImageIcon className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {kpis ? kpis.total_photos.toLocaleString("vi-VN") : "—"}
          </div>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>AI hoàn tất: {aiProgressPct}%</span>
              <span>{kpis?.ai_pending_photos ?? 0} đang chờ</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{ width: `${aiProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Đơn hàng
            </span>
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {kpis ? kpis.total_orders.toLocaleString("vi-VN") : "—"}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-slate-500">
            <span className="text-emerald-700 font-medium">{kpis?.paid_orders ?? 0} đã thanh toán</span>
            <span>•</span>
            <span>{kpis?.free_orders ?? 0} miễn phí</span>
          </div>
        </div>
      </section>

      {/* Việc cần làm (Action Center) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Việc cần làm</h2>
            {totalActionItems > 0 ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                {totalActionItems} mục cần chú ý
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Hệ thống ổn định
              </span>
            )}
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Cpu className="h-3.5 w-3.5 text-slate-400" />
            AI Workers online: <strong className="text-slate-800">{todos?.active_workers ?? 0}</strong>
            <span className="mx-1">|</span>
            Queue pending: <strong className="text-slate-800">{todos?.ai_pending_queue ?? 0}</strong>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/admin/review"
            className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
              (todos?.needs_review_bibs ?? 0) > 0
                ? "border-amber-200 bg-amber-50/70 hover:bg-amber-50"
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <ScanText className="h-5 w-5 text-amber-600" />
              <div>
                <div className="text-xs font-semibold text-slate-700">Duyệt Bib OCR</div>
                <div className="text-lg font-bold text-slate-900">
                  {todos?.needs_review_bibs ?? 0}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/orders?tab=takedowns"
            className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
              (todos?.pending_takedowns ?? 0) > 0
                ? "border-red-200 bg-red-50/70 hover:bg-red-50"
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <div>
                <div className="text-xs font-semibold text-slate-700">Yêu cầu gỡ ảnh (NĐ13)</div>
                <div className="text-lg font-bold text-slate-900">
                  {todos?.pending_takedowns ?? 0}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/orders?status=underpaid"
            className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
              (todos?.underpaid_orders ?? 0) > 0
                ? "border-orange-200 bg-orange-50/70 hover:bg-orange-50"
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
              <div>
                <div className="text-xs font-semibold text-slate-700">Đơn chuyển thiếu</div>
                <div className="text-lg font-bold text-slate-900">
                  {todos?.underpaid_orders ?? 0}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/admin/events"
            className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
              (todos?.failed_ingest_jobs ?? 0) + (todos?.ai_dlq ?? 0) > 0
                ? "border-rose-200 bg-rose-50/70 hover:bg-rose-50"
                : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <Cpu className="h-5 w-5 text-slate-600" />
              <div>
                <div className="text-xs font-semibold text-slate-700">Job Ingest / AI DLQ lỗi</div>
                <div className="text-lg font-bold text-slate-900">
                  {(todos?.failed_ingest_jobs ?? 0) + (todos?.ai_dlq ?? 0)}
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </section>

      {/* Tối đa 30 sự kiện gần đây */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Sự kiện gần đây ({data?.recent_events.length ?? 0}/30)
            </h2>
            <p className="text-xs text-slate-500">
              Hiển thị tối đa 30 sự kiện mới nhất để thao tác nhanh vào Workspace Album.
            </p>
          </div>
          <Link
            href="/admin/events"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-accent hover:underline"
          >
            Xem toàn bộ <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading && !data ? (
          <div className="p-8 text-center text-sm text-slate-500">Đang tải danh sách sự kiện...</div>
        ) : !data || data.recent_events.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có sự kiện nào. Nhấn &quot;Tạo sự kiện mới&quot; để bắt đầu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Sự kiện</th>
                  <th className="px-4 py-3">Chế độ</th>
                  <th className="px-4 py-3">Kho ảnh &amp; AI</th>
                  <th className="px-4 py-3">Doanh thu</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_events.map((ev) => {
                  const pct =
                    ev.photo_count > 0 ? Math.round((ev.ai_done_count / ev.photo_count) * 100) : 0;
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            {ev.cover_preview_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={ev.cover_preview_url}
                                alt={ev.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <ImageIcon className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/admin/events/${ev.slug}`}
                                className="truncate font-semibold text-brand-navy hover:underline"
                              >
                                {ev.name}
                              </Link>
                              {ev.live_ingest_enabled && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                                  <Radio className="h-2.5 w-2.5" /> LIVE
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" /> {String(ev.event_date).slice(0, 10)}
                              </span>
                              <span className="font-mono text-[11px]">/{ev.slug}</span>
                              {ev.province && <span>• {ev.province}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {ev.pricing_mode === "free" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            <Gift className="h-3 w-3" /> Miễn phí
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                            <Tag className="h-3 w-3" /> {ev.single_photo_price_vnd.toLocaleString("vi-VN")}đ
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-semibold text-slate-800">
                          {ev.photo_count.toLocaleString("vi-VN")} ảnh
                        </div>
                        <div className="text-[11px] text-slate-500">
                          AI: {ev.ai_done_count.toLocaleString("vi-VN")} ({pct}%)
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-bold text-slate-900">
                          {formatVnd(ev.revenue_vnd)}
                        </div>
                        <div className="text-[11px] text-slate-500">{ev.order_count} đơn</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                              ev.status === "published"
                                ? "bg-emerald-100 text-emerald-800"
                                : ev.status === "draft"
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {ev.status}
                          </span>
                          {ev.visibility === "unlisted" && (
                            <span
                              title="Không hiển thị trên trang chủ công khai"
                              className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              <EyeOff className="h-3 w-3" /> Ẩn list
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/events/${ev.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-navy transition hover:bg-slate-100"
                        >
                          Quản lý <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
