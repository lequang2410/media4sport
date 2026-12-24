#!/usr/bin/env node
/**
 * Media4Sport.com — Live Pilot Verification Script (WBS 7.3)
 * Kiểm chứng toàn bộ SLA, Bảo mật & Nghị định 13 trên môi trường mạng thực tế (Vercel + Supabase + R2 + Tunnel).
 *
 * Cách chạy:
 *   node ops/qa-benchmark/verify_live_pilot.mjs https://media4sport-pilot.vercel.app
 */

const baseUrl = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");

const results = [];

async function runCheck(name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - start;
    results.push({ name, ok: true, ms, detail });
    console.log(`✅ [PASS] ${name} (${ms} ms) — ${detail}`);
  } catch (err) {
    const ms = Date.now() - start;
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, ms, detail: msg });
    console.error(`❌ [FAIL] ${name} (${ms} ms) — ${msg}`);
  }
}

async function main() {
  console.log(`\n🚀 Media4Sport Live Pilot Smoke & SLA Check -> ${baseUrl}\n`);

  let firstEventId = null;

  // 1. Deep Health Check (Supabase pgvector + Cloudflare R2 + Upstash Redis + Selfie Tunnel)
  await runCheck("1. Health Check (/api/health?deep=1)", async () => {
    const res = await fetch(`${baseUrl}/api/health?deep=1`);
    const data = await res.json();
    if (!res.ok || data.status !== "ok") {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(data.checks)}`);
    }
    const db = data.checks?.database;
    const r2 = data.checks?.storage_r2;
    const selfie = data.checks?.selfie_service;
    return `DB=${db?.ok} (pgvector ${db?.pgvectorVersion}), R2=${r2?.ok}, SelfieTunnel=${selfie?.ok ?? false}`;
  });

  // 2. Public Events Listing
  await runCheck("2. Danh sách Sự kiện B2C (/api/events)", async () => {
    const res = await fetch(`${baseUrl}/api/events`);
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.events)) {
      throw new Error(`HTTP ${res.status}`);
    }
    firstEventId = data.events[0]?.id ?? null;
    return `${data.events.length} sự kiện công khai`;
  });

  // 3. Bib Search Latency (< 1500ms SLA)
  await runCheck("3. Tìm kiếm Số Bib (< 1.5s SLA)", async () => {
    if (!firstEventId) return "Bỏ qua (chưa có sự kiện published)";
    const start = Date.now();
    const res = await fetch(`${baseUrl}/api/search/bib?event_id=${firstEventId}&bib=1001`);
    const elapsed = Date.now() - start;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (elapsed > 1500) {
      throw new Error(`Vượt SLA 1500ms: ${elapsed}ms`);
    }
    return `count=${data.count ?? 0}, api_latency=${data.latency_ms ?? elapsed}ms`;
  });

  // 4. Decree 13 Consent Guard on Selfie Upload
  await runCheck("4. Bảo vệ Đồng thuận Nghị định 13 (/api/search/selfie-upload)", async () => {
    const fd = new FormData();
    fd.append("event_id", firstEventId || "00000000-0000-0000-0000-000000000000");
    fd.append("consent_accepted", "false");
    const res = await fetch(`${baseUrl}/api/search/selfie-upload`, {
      method: "POST",
      body: fd,
    });
    if (res.status !== 400) {
      throw new Error(`Kỳ vọng HTTP 400 khi chưa đồng ý consent, nhận được HTTP ${res.status}`);
    }
    return "Chặn đúng yêu cầu chưa tick đồng thuận (HTTP 400)";
  });

  // 5. Admin Route Authentication Guard
  await runCheck("5. Bảo vệ Cổng Quản trị (/admin -> /admin/login)", async () => {
    const res = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
    const location = res.headers.get("location") || "";
    if (![302, 307, 308].includes(res.status) || !location.includes("/admin/login")) {
      throw new Error(`Kỳ vọng redirect /admin/login, nhận HTTP ${res.status} (${location})`);
    }
    return `Redirect an toàn -> ${location}`;
  });

  // 6. Public Takedown Portal (No login required - Decree 13)
  await runCheck("6. Cổng Gỡ ảnh Công khai (/takedown)", async () => {
    const res = await fetch(`${baseUrl}/takedown`);
    if (res.status !== 200) {
      throw new Error(`Kỳ vọng HTTP 200, nhận HTTP ${res.status}`);
    }
    return "Truy cập công khai không cần đăng nhập (HTTP 200)";
  });

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n📊 KẾT QUẢ LIVE PILOT CHECK: ${passed}/${results.length} PASS\n`);
  if (passed !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
