"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BadgeDollarSign,
  ExternalLink,
  FolderOpen,
  Gift,
  Globe,
  Image as ImageIcon,
  Radio,
  Settings2,
  Stamp,
  Tag,
  UploadCloud,
} from "lucide-react";
import AlbumOverviewTab from "@/components/admin/event-workspace/AlbumOverviewTab";
import DomainConfigTab from "@/components/admin/event-workspace/DomainConfigTab";
import EditEventTab from "@/components/admin/event-workspace/EditEventTab";
import LogoConfigTab from "@/components/admin/event-workspace/LogoConfigTab";
import PricingTab from "@/components/admin/event-workspace/PricingTab";
import UploadCenterPanel from "@/components/admin/event-workspace/UploadCenterPanel";
import type {
  AlbumModel,
  EventDetailModel,
  EventStatsModel,
} from "@/components/admin/event-workspace/types";

type SubTabKey = "overview" | "edit" | "logo" | "domain" | "pricing" | "upload";

const SUB_TABS: Array<{
  key: SubTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "overview", label: "Tổng quan album", icon: FolderOpen },
  { key: "edit", label: "Chỉnh sửa sự kiện", icon: Settings2 },
  { key: "logo", label: "Cấu hình logo riêng", icon: Stamp },
  { key: "domain", label: "Tên miền riêng", icon: Globe },
  { key: "pricing", label: "Cấu hình kinh doanh", icon: BadgeDollarSign },
  { key: "upload", label: "Tải ảnh lên (3 nguồn)", icon: UploadCloud },
];

export default function AdminEventWorkspacePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";

  const [activeTab, setActiveTab] = useState<SubTabKey>("overview");
  const [event, setEvent] = useState<EventDetailModel | null>(null);
  const [stats, setStats] = useState<EventStatsModel | null>(null);
  const [albums, setAlbums] = useState<AlbumModel[]>([]);
  const [checkpoints, setCheckpoints] = useState<Array<{ checkpoint: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!slug) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Không tìm thấy sự kiện");
        return;
      }
      const data = await res.json();
      setEvent(data.event);
      setStats(data.stats);
      setAlbums(data.albums ?? []);
      setCheckpoints(data.checkpoints ?? []);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse" aria-label="Đang tải Workspace sự kiện">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-4">
            <div className="h-16 w-24 rounded-xl bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-28 rounded bg-slate-200" />
              <div className="h-5 w-64 rounded bg-slate-200" />
              <div className="h-3 w-44 rounded bg-slate-100" />
            </div>
          </div>
          <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-9 w-28 rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !event || !stats) {
    return (
      <div className="space-y-4 rounded-2xl border border-red-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-red-700">{error || "Không tìm thấy sự kiện"}</p>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-navy hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách Sự kiện &amp; Album
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Event Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {event.cover_preview_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.cover_preview_url}
                  alt={event.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <ImageIcon className="h-5 w-5" />
                </div>
              )}
            </div>
            <div>
              <Link
                href="/admin/events"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-navy"
              >
                <ArrowLeft className="h-3 w-3" /> Sự kiện &amp; Album
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{event.name}</h1>
                {event.pricing_mode === "free" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <Gift className="h-3 w-3" /> Miễn phí
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    <Tag className="h-3 w-3" /> {event.single_photo_price_vnd.toLocaleString("vi-VN")}đ
                  </span>
                )}
                {event.live_ingest_enabled && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                    <Radio className="h-3 w-3" /> LIVE
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono">/{event.slug}</span>
                <span>•</span>
                <span>{String(event.event_date).slice(0, 10)}</span>
                {event.custom_domain && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-brand-accent">{event.custom_domain}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {event.status === "published" && (
              <Link
                href={`/?event=${event.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Trang VĐV <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-amber-400"
            >
              <UploadCloud className="h-4 w-4" /> Tải ảnh lên
            </button>
          </div>
        </div>

        {/* 5 Sub-tabs + Upload Center */}
        <div
          role="tablist"
          aria-label="Cấu hình sự kiện và album"
          className="no-scrollbar mt-5 flex snap-x gap-1.5 overflow-x-auto border-t border-slate-100 pt-3"
        >
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex min-h-[40px] shrink-0 snap-start items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-brand-navy text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-tab Content */}
      {activeTab === "overview" && (
        <AlbumOverviewTab
          event={event}
          stats={stats}
          albums={albums}
          checkpoints={checkpoints}
          onRefresh={loadWorkspace}
        />
      )}
      {activeTab === "edit" && <EditEventTab event={event} onSaved={loadWorkspace} />}
      {activeTab === "logo" && (
        <LogoConfigTab event={event} albums={albums} onSaved={loadWorkspace} />
      )}
      {activeTab === "domain" && <DomainConfigTab event={event} onSaved={loadWorkspace} />}
      {activeTab === "pricing" && <PricingTab event={event} onSaved={loadWorkspace} />}
      {activeTab === "upload" && (
        <UploadCenterPanel event={event} albums={albums} onUploaded={loadWorkspace} />
      )}
    </div>
  );
}
