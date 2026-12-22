import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { createSignedDownloadUrl } from "@/lib/r2";
import { hashToken } from "@/lib/vietqr";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderCode: string; assetId: string }> }
) {
  const { orderCode, assetId } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Missing access token" }, { status: 401 });
  }

  // Xác thực quyền tải hợp lệ & tăng bộ đếm download nguyên tử
  const res = await queryDb(
    `UPDATE entitlements en
     SET download_count = en.download_count + 1
     FROM orders o, media_assets ma, events e
     WHERE en.order_id = o.id
       AND en.asset_id = ma.id
       AND o.event_id = e.id
       AND o.order_code = $1
       AND o.access_token_hash = $2
       AND en.asset_id = $3
       AND o.status IN ('paid', 'overpaid')
       AND en.expires_at > NOW()
       AND en.download_count < en.max_downloads
       AND ma.storage_tier = 'hot_r2'
       AND ma.is_hidden = FALSE
     RETURNING ma.r2_original_key, e.slug AS event_slug, en.download_count, en.max_downloads`,
    [orderCode, hashToken(token), assetId]
  );

  if (res.rows.length === 0) {
    return NextResponse.json(
      { error: "Download unauthorized, expired, limit reached, or archived to NAS" },
      { status: 403 }
    );
  }

  const row = res.rows[0];
  const filename = `Media4Sport_${row.event_slug}_${assetId.slice(0, 8)}.jpg`;
  const signedUrl = await createSignedDownloadUrl({
    key: row.r2_original_key,
    downloadFilename: filename,
    expiresInSeconds: 900, // 15 phút
  });

  return NextResponse.json({
    download_url: signedUrl,
    filename,
    expires_in_seconds: 900,
    remaining_downloads: Number(row.max_downloads) - Number(row.download_count),
  });
}
