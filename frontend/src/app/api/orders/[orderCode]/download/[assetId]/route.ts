import crypto from "crypto";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { queryDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { resolveEffectiveLogoConfig } from "@/lib/logo-config";
import { createSignedDownloadUrl, getR2Client } from "@/lib/r2";
import { hashToken } from "@/lib/vietqr";
import { applyBrandLogoToDownload } from "@/lib/watermark";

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
     FROM orders o
     JOIN events e ON e.id = o.event_id
     JOIN media_assets ma ON ma.id = $3
     LEFT JOIN albums al ON al.id = ma.album_id
     WHERE en.order_id = o.id
       AND en.asset_id = ma.id
       AND o.order_code = $1
       AND o.access_token_hash = $2
       AND o.status IN ('paid', 'overpaid')
       AND en.expires_at > NOW()
       AND en.download_count < en.max_downloads
       AND ma.storage_tier = 'hot_r2'
       AND ma.is_hidden = FALSE
     RETURNING ma.r2_original_key, e.id AS event_id, e.slug AS event_slug,
               e.logo_config AS event_logo_config, al.logo_config AS album_logo_config,
               en.download_count, en.max_downloads`,
    [orderCode, hashToken(token), assetId]
  );

  if (res.rows.length === 0) {
    return NextResponse.json(
      { error: "Download unauthorized, expired, limit reached, or archived to NAS" },
      { status: 403 }
    );
  }

  const row = res.rows[0];
  let downloadKey: string = row.r2_original_key;

  // WBS 5.6: Nếu sự kiện/album bật đóng Logo riêng trên ảnh tải về -> render & cache bản branded trên Private Bucket
  const effectiveLogo = resolveEffectiveLogoConfig(row.event_logo_config, row.album_logo_config);
  if (effectiveLogo.apply_on_download && effectiveLogo.logo_r2_key) {
    const cfgHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(effectiveLogo))
      .digest("hex")
      .slice(0, 12);
    const brandedKey = `events/${row.event_id}/branded/${assetId}_${cfgHash}.jpg`;
    const env = getServerEnv();
    const r2 = getR2Client();

    let exists = false;
    try {
      await r2.send(new HeadObjectCommand({ Bucket: env.R2_PRIVATE_BUCKET, Key: brandedKey }));
      exists = true;
    } catch {
      exists = false;
    }

    if (!exists) {
      try {
        const [origObj, logoObj] = await Promise.all([
          r2.send(new GetObjectCommand({ Bucket: env.R2_PRIVATE_BUCKET, Key: row.r2_original_key })),
          r2.send(new GetObjectCommand({ Bucket: env.R2_PUBLIC_BUCKET, Key: effectiveLogo.logo_r2_key })),
        ]);
        const [origBytes, logoBytes] = await Promise.all([
          origObj.Body?.transformToByteArray(),
          logoObj.Body?.transformToByteArray(),
        ]);
        if (origBytes && logoBytes) {
          const brandedBuf = await applyBrandLogoToDownload(
            Buffer.from(origBytes),
            Buffer.from(logoBytes),
            effectiveLogo
          );
          await r2.send(
            new PutObjectCommand({
              Bucket: env.R2_PRIVATE_BUCKET,
              Key: brandedKey,
              Body: brandedBuf,
              ContentType: "image/jpeg",
            })
          );
          exists = true;
        }
      } catch {
        // Fallback an toàn về ảnh gốc nếu logo không tải được
        exists = false;
      }
    }

    if (exists) {
      downloadKey = brandedKey;
    }
  }

  const filename = `Media4Sport_${row.event_slug}_${assetId.slice(0, 8)}.jpg`;
  const signedUrl = await createSignedDownloadUrl({
    key: downloadKey,
    downloadFilename: filename,
    expiresInSeconds: 900, // 15 phút
  });

  return NextResponse.json({
    download_url: signedUrl,
    filename,
    branded_logo_applied: downloadKey !== row.r2_original_key,
    expires_in_seconds: 900,
    remaining_downloads: Number(row.max_downloads) - Number(row.download_count),
  });
}
