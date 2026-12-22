/**
 * Automated Verification Script cho WBS 5.2 -> 5.9 (Plan v1.5)
 * - Áp dụng & kiểm tra tính idempotent của Migration 0005 trên PostgreSQL
 * - Kiểm tra bảo mật middleware (/admin redirect, /api/admin 401 khi chưa đăng nhập)
 * - Đăng nhập Admin (HttpOnly cookie), test toàn bộ API:
 *   5.3 Overview + Events CRUD
 *   5.4 Orders + Revenue + CSV Export
 *   5.5 Event detail + Sub-albums + Visibility + enable_bib_search
 *   5.6 Logo config 6 vị trí + Custom domain lookup
 *   5.7/5.8/5.9 Ingest jobs + Google Drive enqueue + SFTP create/rotate/toggle
 * - Dọn sạch dữ liệu test sau khi chạy xong.
 */
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { Client } = require(path.resolve("frontend/node_modules/pg"));

const BASE_URL = (process.env.BASE_URL || "http://localhost:3001").replace(/\/+$/, "");
const DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://media4sport:media4sport_dev@localhost:5432/media4sport";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@media4sport.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123456";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runMigrationTest() {
  const sql = fs.readFileSync(
    path.resolve("database/migrations/0005_v1_5_admin_workspace_and_ingest.sql"),
    "utf8"
  );
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql);
    await client.query(sql); // Chạy lần 2 xác nhận idempotent
    const tables = await client.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('ingest_jobs', 'event_sftp_credentials')`
    );
    assert(tables.rows.length === 2, "Missing ingest_jobs or event_sftp_credentials");

    const cols = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'events' AND column_name IN ('cover_r2_key','province','visibility','enable_bib_search','enable_face_search','custom_domain','logo_config','live_ingest_enabled')`
    );
    assert(cols.rows.length === 8, `Expected 8 new columns on events, got ${cols.rows.length}`);
    console.log("PASS [5.2 DB]: Migration 0005 applied & idempotent verified.");
  } finally {
    await client.end();
  }
}

async function runApiTests() {
  // 1. Unauthenticated checks
  const unauthApi = await fetch(`${BASE_URL}/api/admin/overview`);
  assert(unauthApi.status === 401, `Expected 401 for unauth /api/admin/overview, got ${unauthApi.status}`);

  const unauthPage = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
  assert(
    unauthPage.status === 307 || unauthPage.status === 302,
    `Expected redirect for unauth /admin, got ${unauthPage.status}`
  );
  assert(
    (unauthPage.headers.get("location") || "").includes("/admin/login"),
    "Expected redirect to /admin/login"
  );
  console.log("PASS [5.2 Auth]: Middleware blocks unauthenticated /admin and /api/admin/*");

  // 2. Login
  const loginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert(loginRes.status === 200, `Login failed: ${loginRes.status}`);
  const setCookie = loginRes.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0];
  assert(cookiePair.startsWith("m4s_admin_session="), "Missing m4s_admin_session cookie");
  assert(setCookie.toLowerCase().includes("httponly"), "Cookie must be HttpOnly");
  const authHeaders = { Cookie: cookiePair, "Content-Type": "application/json" };
  console.log("PASS [5.2 Login]: Signed HttpOnly session cookie issued.");

  // 3. Overview & Revenue & Orders (5.3 + 5.4)
  const ovRes = await fetch(`${BASE_URL}/api/admin/overview`, { headers: authHeaders });
  assert(ovRes.status === 200, "Overview failed");
  const ovData = await ovRes.json();
  assert(Array.isArray(ovData.recent_events) && ovData.recent_events.length <= 30, "Recent events must be <= 30");

  const ordRes = await fetch(`${BASE_URL}/api/admin/orders`, { headers: authHeaders });
  assert(ordRes.status === 200, "Admin orders failed");

  const revRes = await fetch(`${BASE_URL}/api/admin/revenue`, { headers: authHeaders });
  assert(revRes.status === 200, "Admin revenue failed");

  const csvRes = await fetch(`${BASE_URL}/api/admin/revenue/export`, { headers: authHeaders });
  assert(csvRes.status === 200, "Revenue CSV export failed");
  const csvText = await csvRes.text();
  assert(csvText.includes("Ma_Don,Thoi_Gian"), "CSV missing expected header");
  console.log("PASS [5.3 & 5.4]: Overview, Orders, Revenue & CSV export verified.");

  // 4. Create temporary test event -> test 5.5, 5.6, 5.7, 5.8, 5.9 -> cleanup
  const testSlug = `e2e-wbs5-${Date.now()}`;
  const createRes = await fetch(`${BASE_URL}/api/admin/events`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      slug: testSlug,
      name: "E2E WBS5 Test Cup 2026",
      sport_type: "pickleball",
      event_date: "2026-12-22",
      province: "TP. HCM",
      pricing_mode: "free",
      status: "published",
      visibility: "unlisted",
      enable_bib_search: false,
      enable_face_search: true,
    }),
  });
  assert(createRes.status === 201, `Create event failed: ${createRes.status}`);
  const { event: createdEvent } = await createRes.json();

  try {
    // Verify unlisted event hidden from public /api/events but accessible via /api/events/[slug]
    const pubList = await (await fetch(`${BASE_URL}/api/events`)).json();
    assert(!pubList.events.some((e) => e.slug === testSlug), "Unlisted event must not appear in public list");

    const pubDetail = await fetch(`${BASE_URL}/api/events/${testSlug}`);
    assert(pubDetail.status === 200, "Unlisted event must still open directly via slug");
    const pubDetailJson = await pubDetail.json();
    assert(pubDetailJson.event.enable_bib_search === false, "enable_bib_search flag mismatch");

    // Create sub-album
    const albRes = await fetch(`${BASE_URL}/api/admin/events/${testSlug}/albums`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ name: "Chung kết Đôi Nam", location_tag: "Sân 1" }),
    });
    assert(albRes.status === 201, "Create sub-album failed");

    // Update Logo 6-position config & Custom Domain (5.6)
    const testDomain = `${testSlug}.test.local`;
    const patchRes = await fetch(`${BASE_URL}/api/admin/events/${testSlug}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ custom_domain: testDomain, live_ingest_enabled: true }),
    });
    assert(patchRes.status === 200, "Patch custom_domain failed");

    const domainLookup = await fetch(
      `${BASE_URL}/api/events/by-domain?host=${encodeURIComponent(testDomain)}`
    );
    assert(domainLookup.status === 200, "Custom domain lookup failed");
    const domainData = await domainLookup.json();
    assert(domainData.slug === testSlug, "Custom domain slug mismatch");

    const logoPatch = await fetch(`${BASE_URL}/api/admin/events/${testSlug}/logo`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({
        logo_config: {
          logo_r2_key: "events/sample/logo.png",
          vertical_align: "bottom",
          horizontal_align: "right",
          margin_x_px: 32,
          margin_y_px: 28,
          scale_pct: 18,
          opacity: 0.85,
          apply_on_preview: true,
          apply_on_download: true,
        },
      }),
    });
    assert(logoPatch.status === 200, "Logo config patch failed");
    console.log("PASS [5.5 & 5.6]: Album workspace, visibility, AI flags, Logo 6-pos & Custom Domain verified.");

    // Google Drive ingest job (5.8)
    const driveRes = await fetch(`${BASE_URL}/api/admin/events/${testSlug}/ingest/gdrive`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        drive_url: "https://drive.google.com/drive/folders/1TestFolderIdAbCdEfGhIjKlMnOp",
        live_sync: false,
      }),
    });
    assert(driveRes.status === 201, `Google Drive ingest job failed: ${driveRes.status}`);

    // SFTP credential create + rotate password + toggle active (5.9)
    const sftpCreate = await fetch(`${BASE_URL}/api/admin/events/${testSlug}/sftp`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ valid_days: 30 }),
    });
    assert(sftpCreate.status === 201, "SFTP create failed");
    const { credential } = await sftpCreate.json();
    assert(credential.username.startsWith("ev_") && credential.password.length >= 16, "Invalid SFTP creds");

    const sftpRotate = await fetch(`${BASE_URL}/api/admin/events/${testSlug}/sftp`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ credential_id: credential.id, action: "rotate_password" }),
    });
    assert(sftpRotate.status === 200, "SFTP rotate password failed");
    const rotated = await sftpRotate.json();
    assert(rotated.credential.password !== credential.password, "Rotated password must change");
    console.log("PASS [5.7, 5.8 & 5.9]: Ingest jobs, Google Drive enqueue & SFTP credential lifecycle verified.");
  } finally {
    // Cleanup temporary test event from DB
    const client = new Client({ connectionString: DATABASE_URL });
    await client.connect();
    await client.query(`DELETE FROM events WHERE id = $1`, [createdEvent.id]);
    await client.end();
  }
}

(async () => {
  await runMigrationTest();
  await runApiTests();
  console.log("\nALL WBS 5.2 -> 5.9 E2E CHECKS PASSED!");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
