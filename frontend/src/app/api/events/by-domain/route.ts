import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = (url.searchParams.get("host") || "").trim().toLowerCase();
  if (!host) {
    return NextResponse.json({ error: "Missing host" }, { status: 400 });
  }

  const { rows } = await queryDb<{ id: string; slug: string; name: string }>(
    `SELECT id, slug, name
     FROM events
     WHERE LOWER(custom_domain) = $1
       AND status = 'published'
     LIMIT 1`,
    [host]
  );

  if (rows.length === 0) {
    return NextResponse.json({ found: false }, { status: 404 });
  }

  return NextResponse.json({
    found: true,
    id: rows[0].id,
    slug: rows[0].slug,
    name: rows[0].name,
  });
}
