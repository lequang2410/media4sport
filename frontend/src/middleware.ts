import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  isValidWorkerBearer,
  verifyAdminSessionToken,
} from "@/lib/admin-auth";

const MAIN_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "media4sport.com",
  "www.media4sport.com",
]);

function isCustomDomainHost(rawHost: string | null): string | null {
  if (!rawHost) return null;
  const hostname = rawHost.split(":")[0].trim().toLowerCase();
  if (!hostname) return null;
  if (MAIN_HOSTS.has(hostname)) return null;
  if (hostname.endsWith(".vercel.app") || hostname.endsWith(".local")) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return null;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    try {
      const appHost = new URL(appUrl).hostname.toLowerCase();
      if (hostname === appHost) return null;
    } catch {
      // ignore invalid URL
    }
  }
  return hostname;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Bảo vệ API Admin (/api/admin/* trừ /api/admin/auth/*)
  if (pathname.startsWith("/api/admin") && !pathname.startsWith("/api/admin/auth")) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifyAdminSessionToken(token);
    const hasWorkerBearer = isValidWorkerBearer(request.headers.get("authorization"));

    if (!session && !hasWorkerBearer) {
      return NextResponse.json(
        { error: "Unauthorized — Vui lòng đăng nhập Admin Media4Sport." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 2. Bảo vệ giao diện Admin (/admin/*)
  if (pathname.startsWith("/admin")) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifyAdminSessionToken(token);

    if (pathname === "/admin/login") {
      if (session) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
      return NextResponse.next();
    }

    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 3. Tên miền riêng cho sự kiện (WBS 5.6 Custom Domain Rewrite)
  if (pathname === "/" && !request.nextUrl.searchParams.has("event")) {
    const customHost = isCustomDomainHost(request.headers.get("host"));
    if (customHost) {
      try {
        const lookupUrl = new URL(
          `/api/events/by-domain?host=${encodeURIComponent(customHost)}`,
          request.url
        );
        const res = await fetch(lookupUrl, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { slug?: string };
          if (data.slug) {
            const rewriteUrl = request.nextUrl.clone();
            rewriteUrl.searchParams.set("event", data.slug);
            rewriteUrl.searchParams.set("custom_domain", "1");
            return NextResponse.rewrite(rewriteUrl);
          }
        }
      } catch {
        // fallback gracefully to default homepage
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
