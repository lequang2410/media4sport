"use client";

import { useState } from "react";
import { CheckCircle2, Globe, RefreshCw, Save, XCircle } from "lucide-react";
import type { EventDetailModel } from "./types";

export default function DomainConfigTab({
  event,
  onSaved,
}: {
  event: EventDetailModel;
  onSaved: () => Promise<void>;
}) {
  const [domain, setDomain] = useState(event.custom_domain || "");
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [verifyResult, setVerifyResult] = useState<{
    verified: boolean;
    message: string;
    cname_records: string[];
    a_records: string[];
  } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setVerifyResult(null);
    try {
      const clean = domain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "");
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custom_domain: clean || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể lưu tên miền riêng" });
        return;
      }
      setDomain(clean);
      setMsg({
        type: "ok",
        text: clean
          ? `Đã lưu tên miền riêng "${clean}". Hãy cấu hình bản ghi CNAME và bấm Kiểm tra DNS.`
          : "Đã gỡ tên miền riêng khỏi sự kiện.",
      });
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyDns() {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.slug)}/domain/verify`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Không thể kiểm tra DNS" });
        return;
      }
      setVerifyResult(data);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-blue-50 p-2.5 text-brand-navy">
          <Globe className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">Tên miền riêng cho Sự kiện</h3>
          <p className="text-xs text-slate-500">
            Gắn subdomain hoặc domain riêng của giải đấu (VD: <code>anh.vnexpressmarathon.vn</code>)
            trỏ thẳng vào trang tìm ảnh sự kiện này thông qua Middleware Rewrite.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="VD: photos.giai-chay-2026.com"
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-blue disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Đang lưu..." : "Lưu tên miền"}
          </button>
          {event.custom_domain && (
            <button
              type="button"
              disabled={verifying}
              onClick={handleVerifyDns}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`} />
              Kiểm tra DNS
            </button>
          )}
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

        {verifyResult && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              verifyResult.verified
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {verifyResult.verified ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <div className="space-y-1">
              <div className="font-semibold">{verifyResult.message}</div>
              <div className="font-mono text-[11px] opacity-80">
                CNAME: {verifyResult.cname_records.join(", ") || "(trống)"} • A:{" "}
                {verifyResult.a_records.join(", ") || "(trống)"}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Hướng dẫn cấu hình DNS */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="text-xs font-bold text-slate-800">Hướng dẫn trỏ DNS (Cloudflare / GoDaddy / Mắt Bão)</div>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left font-mono text-xs">
            <thead className="text-[11px] uppercase text-slate-500">
              <tr>
                <th className="pb-2 pr-4">Loại (Type)</th>
                <th className="pb-2 pr-4">Tên (Host / Name)</th>
                <th className="pb-2">Giá trị (Target / Value)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="py-2 pr-4 font-bold">CNAME</td>
                <td className="py-2 pr-4">{domain || "photos.tenmien.com"}</td>
                <td className="py-2 font-semibold text-brand-navy">cname.vercel-dns.com</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-bold">A (nếu root domain)</td>
                <td className="py-2 pr-4">@</td>
                <td className="py-2 font-semibold text-brand-navy">76.76.21.21</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 text-[11px] text-slate-500">
          Sau khi trỏ DNS, thêm tên miền tương ứng vào project Vercel để hệ thống tự cấp chứng chỉ SSL HTTPS miễn phí.
        </p>
      </div>
    </div>
  );
}
