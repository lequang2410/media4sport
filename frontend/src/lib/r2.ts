import {
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "./env";

declare global {
  // eslint-disable-next-line no-var
  var __media4sportR2Client: S3Client | undefined;
}

export function getR2Client(): S3Client {
  if (!global.__media4sportR2Client) {
    const env = getServerEnv();
    const cleanEndpoint = env.R2_ENDPOINT.replace(/\/+$/, "");
    // Cloudflare R2 wildcard SSL (*.r2.cloudflarestorage.com) bắt buộc dùng path-style
    // để tránh lỗi TLS handshake (SSL alert 40) với subdomain 2 cấp <bucket>.<account>.r2.cloudflarestorage.com
    const usePathStyle =
      env.R2_FORCE_PATH_STYLE || cleanEndpoint.toLowerCase().includes("r2.cloudflarestorage.com");

    global.__media4sportR2Client = new S3Client({
      region: env.R2_REGION || "auto",
      endpoint: cleanEndpoint,
      forcePathStyle: usePathStyle,
      // Bắt buộc cho AWS SDK v3.729+ khi kết nối Cloudflare R2 để tránh lỗi checksum header
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return global.__media4sportR2Client;
}

/**
 * Trả về URL ảnh preview WebP có Tiled Watermark từ Public Bucket / CDN.
 */
export function getPublicPreviewUrl(previewKey: string): string {
  const env = getServerEnv();
  const base = env.R2_PUBLIC_CDN_URL.replace(/\/+$/, "");
  const cleanKey = previewKey.replace(/^\/+/, "");
  return `${base}/${cleanKey}`;
}

/**
 * Tạo Presigned PUT URL (hết hạn 10 phút) để thợ ảnh/Admin upload ảnh gốc
 * trực tiếp lên Private Bucket mà không nghẽn Control API.
 */
export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const env = getServerEnv();
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: env.R2_PRIVATE_BUCKET,
    Key: params.key,
    ContentType: params.contentType,
  });
  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 600,
  });
}

/**
 * Tạo Signed GET URL ngắn hạn (mặc định 15 phút) cho ảnh gốc không watermark
 * trong Private Bucket sau khi đã xác thực bảng entitlements.
 */
export async function createSignedDownloadUrl(params: {
  key: string;
  downloadFilename: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const env = getServerEnv();
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: env.R2_PRIVATE_BUCKET,
    Key: params.key,
    ResponseContentDisposition: `attachment; filename="${params.downloadFilename}"`,
  });
  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 900,
  });
}

export async function healthCheckR2(): Promise<{
  ok: boolean;
  publicBucket: boolean;
  privateBucket: boolean;
  error?: string;
}> {
  try {
    const env = getServerEnv();
    const client = getR2Client();
    const [pubRes, privRes] = await Promise.allSettled([
      client.send(new HeadBucketCommand({ Bucket: env.R2_PUBLIC_BUCKET })),
      client.send(new HeadBucketCommand({ Bucket: env.R2_PRIVATE_BUCKET })),
    ]);

    const publicBucket = pubRes.status === "fulfilled";
    const privateBucket = privRes.status === "fulfilled";
    const errors: string[] = [];
    if (pubRes.status === "rejected") {
      errors.push(
        `public(${env.R2_PUBLIC_BUCKET}): ${pubRes.reason instanceof Error ? pubRes.reason.message : String(pubRes.reason)}`
      );
    }
    if (privRes.status === "rejected") {
      errors.push(
        `private(${env.R2_PRIVATE_BUCKET}): ${privRes.reason instanceof Error ? privRes.reason.message : String(privRes.reason)}`
      );
    }

    return {
      ok: publicBucket && privateBucket,
      publicBucket,
      privateBucket,
      ...(errors.length > 0 ? { error: errors.join(" | ") } : {}),
    };
  } catch (err) {
    return {
      ok: false,
      publicBucket: false,
      privateBucket: false,
      error: err instanceof Error ? err.message : "Unknown R2 error",
    };
  }
}
