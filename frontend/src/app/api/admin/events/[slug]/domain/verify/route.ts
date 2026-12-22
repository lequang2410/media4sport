import dns from "dns/promises";
import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb<{ id: string; custom_domain: string | null }>(
    `SELECT id, custom_domain FROM events WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const domain = eventRes.rows[0].custom_domain;
  if (!domain) {
    return NextResponse.json({ error: "Sự kiện chưa cấu hình tên miền riêng" }, { status: 400 });
  }

  let cnameRecords: string[] = [];
  let aRecords: string[] = [];
  try {
    cnameRecords = await dns.resolveCname(domain);
  } catch {
    cnameRecords = [];
  }
  try {
    aRecords = await dns.resolve4(domain);
  } catch {
    aRecords = [];
  }

  const expectedTargets = ["cname.vercel-dns.com", "media4sport.com", "www.media4sport.com"];
  const cnameMatched = cnameRecords.some((c) =>
    expectedTargets.some((t) => c.toLowerCase().replace(/\.$/, "") === t)
  );
  const aMatched = aRecords.includes("76.76.21.21");
  const verified = cnameMatched || aMatched;

  return NextResponse.json({
    domain,
    verified,
    cname_records: cnameRecords,
    a_records: aRecords,
    message: verified
      ? "DNS đã trỏ đúng về hạ tầng Media4Sport / Vercel!"
      : "Chưa phát hiện bản ghi CNAME trỏ về cname.vercel-dns.com (hoặc A record 76.76.21.21). Vui lòng đợi DNS lan truyền 5–30 phút.",
  });
}
