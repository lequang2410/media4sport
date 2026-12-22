"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Download, Gift, Receipt, Tag, TrendingUp } from "lucide-react";

interface RevenueData {
  summary: {
    gross_revenue_vnd: number;
    paid_order_count: number;
    aov_vnd: number;
    single_pack_count: number;
    single_pack_revenue_vnd: number;
    combo_all_count: number;
    combo_all_revenue_vnd: number;
    free_order_count: number;
    refunded_count: number;
  };
  monthly: Array<{
    month: string;
    revenue_vnd: number;
    paid_orders: number;
    free_orders: number;
  }>;
  by_event: Array<{
    id: string;
    slug: string;
    name: string;
    event_date: string;
    pricing_mode: "paid" | "free";
    paid_orders: number;
    free_orders: number;
    revenue_vnd: number;
    aov_vnd: number;
  }>;
  events: Array<{ id: string; name: string; slug: string }>;
}

function formatVnd(n: number) {
  return `${Number(n || 0).toLocaleString("vi-VN")}đ`;
}

export default function AdminRevenuePage() {
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [eventId, setEventId] = useState("");

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (eventId) params.set("event_id", eventId);
    return params.toString();
  }, [from, to, eventId]);

  const loadRevenue = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQuery();
      const res = await fetch(`/api/admin/revenue${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) return;
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    loadRevenue();
  }, [loadRevenue]);

  const s = data?.summary;
  const maxMonthlyRevenue = Math.max(
    1,
    ...(data?.monthly.map((m) => m.revenue_vnd) ?? [1])
  );
  const exportUrl = `/api/admin/revenue/export${buildQuery() ? `?${buildQuery()}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Báo cáo Doanh thu</h1>
          <p className="text-sm text-slate-500">
            Theo dõi doanh thu theo tháng, hiệu suất từng sự kiện, tỷ lệ Combo và xuất CSV kế toán.
          </p>
        </div>
        <a
          href={exportUrl}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          Xuất báo cáo CSV
        </a>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Từ ngày</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Đến ngày</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Lọc theo sự kiện</label>
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          >
            <option value="">Tất cả sự kiện</option>
            {(data?.events ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Tổng thực thu</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">
            {s ? formatVnd(s.gross_revenue_vnd) : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {s?.paid_order_count ?? 0} đơn thành công • {s?.refunded_count ?? 0} hoàn tiền
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Giá trị đơn TB (AOV)</span>
            <Receipt className="h-4 w-4 text-brand-navy" />
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">
            {s ? formatVnd(s.aov_vnd) : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tính trên đơn có phát sinh thu</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Combo vs Ảnh lẻ</span>
            <Tag className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2.5 text-lg font-bold text-slate-900">
            {s ? `${s.combo_all_count} Combo / ${s.single_pack_count} Lẻ` : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Combo: {s ? formatVnd(s.combo_all_revenue_vnd) : "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Đơn tặng miễn phí</span>
            <Gift className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">
            {s ? s.free_order_count.toLocaleString("vi-VN") : "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">Lượt VĐV tải ảnh sự kiện tài trợ (0đ)</div>
        </div>
      </section>

      {/* Biểu đồ doanh thu theo tháng */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-brand-navy" />
          <h2 className="text-base font-bold text-slate-900">Doanh thu theo tháng</h2>
        </div>

        {loading && !data ? (
          <div className="py-10 text-center text-sm text-slate-500">Đang tải biểu đồ...</div>
        ) : !data || data.monthly.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Chưa có dữ liệu đơn hàng trong khoảng thời gian đã chọn.
          </div>
        ) : (
          <div className="mt-6 flex items-end gap-3 overflow-x-auto pb-2" style={{ minHeight: 210 }}>
            {data.monthly.map((m) => {
              const heightPct = Math.max(6, Math.round((m.revenue_vnd / maxMonthlyRevenue) * 100));
              return (
                <div key={m.month} className="flex min-w-[72px] flex-1 flex-col items-center gap-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    {m.revenue_vnd >= 1_000_000
                      ? `${(m.revenue_vnd / 1_000_000).toFixed(1)}tr`
                      : `${Math.round(m.revenue_vnd / 1000)}k`}
                  </div>
                  <div className="flex h-36 w-full max-w-[48px] items-end rounded-t-lg bg-slate-100 p-1">
                    <div
                      className="w-full rounded-t-md bg-brand-navy transition-all"
                      style={{ height: `${heightPct}%` }}
                      title={`${m.month}: ${formatVnd(m.revenue_vnd)} (${m.paid_orders} đơn)`}
                    />
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">{m.month}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bảng doanh thu theo sự kiện */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Doanh thu theo từng Sự kiện</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Sự kiện</th>
                <th className="px-4 py-3">Mô hình</th>
                <th className="px-4 py-3">Đơn có phí</th>
                <th className="px-4 py-3">Đơn miễn phí</th>
                <th className="px-4 py-3">AOV</th>
                <th className="px-5 py-3 text-right">Doanh thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.by_event ?? []).map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <Link
                      href={`/admin/events/${ev.slug}`}
                      className="font-semibold text-brand-navy hover:underline"
                    >
                      {ev.name}
                    </Link>
                    <div className="text-[11px] text-slate-400">
                      {String(ev.event_date).slice(0, 10)} • /{ev.slug}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {ev.pricing_mode === "free" ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                        Miễn phí
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                        Bán ảnh
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800">{ev.paid_orders}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{ev.free_orders}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatVnd(ev.aov_vnd)}</td>
                  <td className="px-5 py-3 text-right text-xs font-bold text-slate-900">
                    {formatVnd(ev.revenue_vnd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
