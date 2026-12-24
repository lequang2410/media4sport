"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ScanText,
  X,
} from "lucide-react";

const PRIMARY_NAV = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/admin/events", label: "Sự kiện & album", icon: FolderKanban, exact: false },
  { href: "/admin/orders", label: "Đơn hàng", icon: Receipt, exact: false },
  { href: "/admin/revenue", label: "Doanh thu", icon: BarChart3, exact: false },
];

function resolvePageTitle(pathname: string): string {
  if (pathname === "/admin") return "Tổng quan";
  if (pathname.startsWith("/admin/events/")) return "Chi tiết sự kiện";
  if (pathname.startsWith("/admin/events")) return "Sự kiện & album";
  if (pathname.startsWith("/admin/orders")) return "Đơn hàng";
  if (pathname.startsWith("/admin/revenue")) return "Doanh thu";
  if (pathname.startsWith("/admin/review")) return "Duyệt Bib OCR";
  return "Media4Sport Admin";
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string>("");

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) return;
    fetch("/api/admin/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.admin?.email) setAdminEmail(data.admin.email);
      })
      .catch(() => {});
  }, [isLoginPage]);

  // Đóng mobile drawer khi nhấn phím Escape
  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <Link
          href="/admin"
          className="flex items-center gap-2.5"
          onClick={() => setMobileOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-media4sport.png"
            alt="Media4Sport"
            className="h-9 w-9 rounded-xl bg-white p-1 shadow-xs"
          />
          <div>
            <div className="text-sm font-extrabold tracking-tight text-white">Media4Sport</div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Admin Workspace
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Đóng menu điều hướng"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* 4 Tab Chính */}
      <nav aria-label="Điều hướng quản trị" className="flex-1 space-y-1 px-3 py-4">
        <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Vận hành chính
        </div>
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                active
                  ? "bg-amber-500 font-bold text-slate-950 shadow-sm"
                  : "font-medium text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="px-3 pb-1.5 pt-6 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Công cụ AI &amp; B2C
        </div>
        <Link
          href="/admin/review"
          aria-current={pathname.startsWith("/admin/review") ? "page" : undefined}
          onClick={() => setMobileOpen(false)}
          className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
            pathname.startsWith("/admin/review")
              ? "bg-slate-800 font-semibold text-amber-400"
              : "font-medium text-slate-300 hover:bg-slate-900 hover:text-white"
          }`}
        >
          <ScanText className="h-4 w-4 shrink-0" />
          <span>Duyệt Bib OCR</span>
        </Link>
        <Link
          href="/"
          target="_blank"
          className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Mở trang VĐV</span>
        </Link>
      </nav>

      {/* Footer user + logout */}
      <div className="border-t border-slate-800/80 p-3">
        {adminEmail && (
          <div
            className="mb-2 truncate rounded-lg bg-slate-900/70 px-3 py-2 text-xs text-slate-300"
            title={adminEmail}
          >
            {adminEmail}
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-red-500/15 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7fa] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:fixed lg:inset-y-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div className="w-72 max-w-[82vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Đóng nền"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-950/60 backdrop-blur-xs"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            <Menu className="h-4 w-4" /> Menu
          </button>
          <span className="truncate px-2 text-sm font-extrabold text-brand-navy">
            {resolvePageTitle(pathname)}
          </span>
          <Link
            href="/"
            target="_blank"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-brand-accent hover:bg-slate-50"
          >
            B2C <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
