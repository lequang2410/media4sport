"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";

interface OrderRow {
  id: string;
  order_code: string;
  event_id: string;
  event_name: string;
  event_slug: string;
  customer_email: string | null;
  customer_phone: string | null;
  order_type: "single_pack" | "combo_all" | "free_gift";
  total_amount_vnd: number;
  paid_amount_vnd: number;
  payment_provider: string;
  payment_reference: string | null;
  status: "pending" | "paid" | "underpaid" | "overpaid" | "expired" | "refunded";
  item_count: number;
  total_downloads: number;
  paid_at: string | null;
  created_at: string;
}

interface OrderDetailData {
  order: OrderRow;
  items: Array<{
    id: string;
    asset_id: string | null;
    unit_price_vnd: number;
    item_type: string;
    original_filename: string | null;
    thumb_url: string | null;
    download_count: number | null;
    max_downloads: number | null;
    expires_at: string | null;
  }>;
  webhooks: Array<{
    id: string;
    provider: string;
    idempotency_key: string;
    processed_at: string;
  }>;
}

interface TakedownRow {
  id: string;
  asset_id: string;
  event_name: string;
  event_slug: string;
  reason_code: string;
  action_requested: string;
  requester_contact: string;
  notes: string | null;
  status: "pending" | "in_review" | "resolved" | "rejected";
  resolution_notes: string | null;
  is_hidden: boolean;
  thumb_url: string | null;
  created_at: string;
}

const STATUS_BADGES: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-800",
  overpaid: "bg-teal-100 text-teal-800",
  pending: "bg-amber-100 text-amber-800",
  underpaid: "bg-orange-100 text-orange-800",
  expired: "bg-slate-100 text-slate-500",
  refunded: "bg-rose-100 text-rose-700",
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"orders" | "takedowns">(
    searchParams.get("tab") === "takedowns" ? "takedowns" : "orders"
  );

  // Orders state
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [events, setEvents] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [eventFilter, setEventFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);

  // Order detail drawer
  const [detail, setDetail] = useState<OrderDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Takedowns state
  const [takedowns, setTakedowns] = useState<TakedownRow[]>([]);
  const [loadingTakedowns, setLoadingTakedowns] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "30" });
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (eventFilter) params.set("event_id", eventFilter);
      if (typeFilter) params.set("order_type", typeFilter);

      const res = await fetch(`/api/admin/orders?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data.orders ?? []);
      setEvents(data.events ?? []);
      setTotalOrders(data.pagination?.total ?? 0);
      setTotalPages(data.pagination?.total_pages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, eventFilter, typeFilter, page]);

  const loadTakedowns = useCallback(async () => {
    setLoadingTakedowns(true);
    try {
      const res = await fetch("/api/admin/takedown", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setTakedowns(data.requests ?? []);
    } finally {
      setLoadingTakedowns(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "orders") {
      const t = setTimeout(() => loadOrders(), 200);
      return () => clearTimeout(t);
    }
    loadTakedowns();
  }, [activeTab, loadOrders, loadTakedowns]);

  async function openOrderDetail(orderCode: string) {
    setLoadingDetail(true);
    setActionMessage(null);
    setGeneratedLink(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderCode)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      setDetail(await res.json());
    } finally {
      setLoadingDetail(false);
    }
  }

  async function runCskhAction(
    action: "mark_paid" | "extend_entitlements" | "refund" | "regenerate_token"
  ) {
    if (!detail) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(detail.order.order_code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage(data.error || "Thao tác thất bại");
        return;
      }

      if (action === "regenerate_token" && data.access_token && typeof window !== "undefined") {
        const link = `${window.location.origin}/api/orders/${encodeURIComponent(
          detail.order.order_code
        )}?token=${encodeURIComponent(data.access_token)}`;
        setGeneratedLink(link);
        setActionMessage("Đã tạo token tải ảnh mới cho khách (token cũ đã vô hiệu).");
      } else if (action === "mark_paid") {
        setActionMessage("Đã xác nhận thanh toán thủ công và mở khóa quyền tải ảnh.");
      } else if (action === "extend_entitlements") {
        setActionMessage("Đã gia hạn thêm 30 ngày và +5 lượt tải cho toàn bộ ảnh trong đơn.");
      } else if (action === "refund") {
        setActionMessage("Đã chuyển trạng thái hoàn tiền và khóa quyền tải.");
      }

      await Promise.all([openOrderDetail(detail.order.order_code), loadOrders()]);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleTakedown(id: string, status: "resolved" | "rejected", hideAsset: boolean) {
    await fetch("/api/admin/takedown", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        status,
        hide_asset: hideAsset,
        resolution_notes:
          status === "resolved"
            ? "Đã ẩn ảnh khỏi hệ thống theo Nghị định 13."
            : "Yêu cầu chưa đủ căn cứ xác minh.",
      }),
    });
    await loadTakedowns();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đơn hàng &amp; CSKH</h1>
          <p className="text-sm text-slate-500">
            Tra cứu đơn VietQR / Miễn phí, xử lý đơn chuyển thiếu, cấp lại link tải và duyệt yêu cầu gỡ ảnh.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "orders"
                ? "bg-brand-navy text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Đơn hàng ({totalOrders})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("takedowns")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "takedowns"
                ? "bg-brand-navy text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Gỡ ảnh NĐ13 ({takedowns.filter((t) => t.status === "pending" || t.status === "in_review").length})
          </button>
        </div>
      </div>

      {activeTab === "orders" ? (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => {
                  setPage(1);
                  setQ(e.target.value);
                }}
                placeholder="Tìm mã đơn M4S..., email, SĐT, mã GD..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-brand-navy focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="paid">Đã thanh toán (paid)</option>
              <option value="pending">Chờ thanh toán (pending)</option>
              <option value="underpaid">Chuyển thiếu (underpaid)</option>
              <option value="overpaid">Chuyển dư (overpaid)</option>
              <option value="refunded">Hoàn tiền (refunded)</option>
              <option value="expired">Hết hạn (expired)</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                setPage(1);
                setTypeFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-2"
            >
              <option value="">Mọi loại đơn</option>
              <option value="single_pack">Ảnh lẻ</option>
              <option value="combo_all">Combo trọn bộ</option>
              <option value="free_gift">Tặng miễn phí (0đ)</option>
            </select>
            <select
              value={eventFilter}
              onChange={(e) => {
                setPage(1);
                setEventFilter(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 md:col-span-3"
            >
              <option value="">Tất cả sự kiện</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:col-span-1"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Orders table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Đang tải danh sách đơn hàng...</div>
            ) : orders.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Chưa có đơn hàng nào khớp bộ lọc.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Mã đơn</th>
                      <th className="px-4 py-3">Sự kiện</th>
                      <th className="px-4 py-3">Khách hàng</th>
                      <th className="px-4 py-3">Loại / Số ảnh</th>
                      <th className="px-4 py-3">Số tiền</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Thời gian</th>
                      <th className="px-4 py-3 text-right">CSKH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-brand-navy">
                          {ord.order_code}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800">
                          {ord.event_name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>{ord.customer_email || "—"}</div>
                          {ord.customer_phone && (
                            <div className="text-[11px] text-slate-400">{ord.customer_phone}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <span className="font-medium">
                            {ord.order_type === "combo_all"
                              ? "Combo"
                              : ord.order_type === "free_gift"
                                ? "Miễn phí"
                                : "Ảnh lẻ"}
                          </span>{" "}
                          • {ord.item_count} ảnh
                          <div className="text-[11px] text-slate-400">
                            Đã tải: {ord.total_downloads} lượt
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs font-bold text-slate-900">
                            {Number(ord.total_amount_vnd).toLocaleString("vi-VN")}đ
                          </div>
                          {ord.status === "underpaid" && (
                            <div className="text-[11px] text-orange-700">
                              Đã nhận: {Number(ord.paid_amount_vnd).toLocaleString("vi-VN")}đ
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGES[ord.status] ?? "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatDateTime(ord.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openOrderDetail(ord.order_code)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                <span>
                  Trang {page} / {totalPages} ({totalOrders} đơn)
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
        </>
      ) : (
        /* Takedowns Tab (Nghị định 13) */
        <div className="space-y-3">
          {loadingTakedowns ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Đang tải yêu cầu gỡ ảnh...
            </div>
          ) : takedowns.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center text-sm text-emerald-800">
              Không có yêu cầu gỡ ảnh nào theo Nghị định 13.
            </div>
          ) : (
            takedowns.map((tr) => (
              <div
                key={tr.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {tr.thumb_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={tr.thumb_url} alt="Takedown" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{tr.event_name}</span>
                      <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                        {tr.reason_code}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 uppercase text-slate-600">
                        {tr.status}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Liên hệ: <strong>{tr.requester_contact}</strong> • Hành động:{" "}
                      <strong>{tr.action_requested}</strong>
                    </div>
                    {tr.notes && <p className="text-slate-500">Ghi chú: {tr.notes}</p>}
                    <div className="text-[11px] text-slate-400">{formatDateTime(tr.created_at)}</div>
                  </div>
                </div>
                {(tr.status === "pending" || tr.status === "in_review") && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleTakedown(tr.id, "resolved", true)}
                      className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      <EyeOff className="h-3.5 w-3.5" /> Ẩn ảnh &amp; Hoàn tất
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTakedown(tr.id, "rejected", false)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Từ chối
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Drawer Chi tiết đơn & CSKH */}
      {(detail || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-brand-navy">
                  Chi tiết đơn {detail?.order.order_code || "..."}
                </h2>
                <p className="text-xs text-slate-500">{detail?.order.event_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail || !detail ? (
              <div className="p-8 text-center text-sm text-slate-500">Đang tải chi tiết đơn...</div>
            ) : (
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {/* Summary */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div>
                    <span className="text-slate-500">Trạng thái:</span>{" "}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 font-semibold ${
                        STATUS_BADGES[detail.order.status] ?? "bg-slate-200"
                      }`}
                    >
                      {detail.order.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng tiền:</span>{" "}
                    <strong className="text-slate-900">
                      {Number(detail.order.total_amount_vnd).toLocaleString("vi-VN")}đ
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Đã nhận:</span>{" "}
                    <strong>{Number(detail.order.paid_amount_vnd).toLocaleString("vi-VN")}đ</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Cổng TT:</span>{" "}
                    <strong>{detail.order.payment_provider}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Khách hàng:</span>{" "}
                    <strong>
                      {detail.order.customer_email || "—"} / {detail.order.customer_phone || "—"}
                    </strong>
                  </div>
                </div>

                {/* CSKH Quick Actions */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tác vụ CSKH nhanh
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {detail.order.status !== "paid" && detail.order.status !== "overpaid" && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => runCskhAction("mark_paid")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Xác nhận TT &amp; Mở khóa
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => runCskhAction("extend_entitlements")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Clock className="h-3.5 w-3.5" /> Gia hạn +30 ngày / +5 lượt
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => runCskhAction("regenerate_token")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Cấp lại link tải mới
                    </button>
                    {detail.order.status !== "refunded" && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => runCskhAction("refund")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Đánh dấu hoàn tiền
                      </button>
                    )}
                  </div>

                  {actionMessage && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      {actionMessage}
                    </div>
                  )}

                  {generatedLink && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <div className="font-semibold text-amber-900">
                        Link kiểm tra/tải lại đơn (gửi cho VĐV):
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          readOnly
                          value={generatedLink}
                          className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(generatedLink);
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white"
                        >
                          {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          Copy
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Items */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Ảnh trong đơn ({detail.items.length})
                  </h3>
                  <div className="space-y-2">
                    {detail.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="h-12 w-16 overflow-hidden rounded-lg bg-slate-100">
                            {item.thumb_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumb_url}
                                alt="Item"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <div className="font-mono text-[11px] font-semibold text-slate-800">
                              {item.original_filename || item.asset_id?.slice(0, 12) || item.item_type}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {Number(item.unit_price_vnd).toLocaleString("vi-VN")}đ
                            </div>
                          </div>
                        </div>
                        <div className="text-right text-[11px] text-slate-600">
                          <div>
                            Tải: <strong>{item.download_count ?? 0}</strong>/{item.max_downloads ?? 0}
                          </div>
                          <div className="text-slate-400">
                            Hạn: {item.expires_at ? formatDateTime(item.expires_at) : "Chưa mở"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Webhooks log */}
                {detail.webhooks.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Lịch sử Webhook VietQR ({detail.webhooks.length})
                    </h3>
                    <div className="space-y-1.5">
                      {detail.webhooks.map((wh) => (
                        <div
                          key={wh.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600"
                        >
                          {wh.provider} • {wh.idempotency_key} • {formatDateTime(wh.processed_at)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Đang tải quản lý đơn hàng...
        </div>
      }
    >
      <AdminOrdersContent />
    </Suspense>
  );
}
