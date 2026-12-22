import crypto from "crypto";

export interface VietQrWebhookPayload {
  provider: "payos" | "sepay";
  providerTxId: string;
  orderCode: string;
  amountVnd: number;
  raw: Record<string, unknown>;
}

/**
 * Tạo mã đơn hàng ngắn gọn, dễ đối soát sao kê ngân hàng (VD: M4S261221A8F3).
 */
export function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `M4S${yy}${mm}${dd}${rand}`;
}

export function generateAccessToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(24).toString("hex");
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Xác thực chữ ký HMAC-SHA256 từ PayOS Webhook (chống giả mạo giao dịch).
 */
export function verifyPayOsSignature(
  data: Record<string, unknown>,
  providedSignature: string | null
): boolean {
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
  if (!checksumKey || !providedSignature) return false;

  const sortedKeys = Object.keys(data).sort();
  const canonical = sortedKeys
    .map((k) => `${k}=${data[k] === null || data[k] === undefined ? "" : String(data[k])}`)
    .join("&");

  const expected = crypto
    .createHmac("sha256", checksumKey)
    .update(canonical)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(providedSignature);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Tạo payload VietQR cơ bản (trả về URL ảnh QR chuẩn VietQR.io khi chưa cấu hình API key production).
 */
export function buildVietQrCheckoutInfo(params: {
  orderCode: string;
  amountVnd: number;
  description: string;
}) {
  const bankBin = process.env.VIETQR_BANK_BIN ?? "970422"; // MB Bank default
  const accountNo = process.env.VIETQR_ACCOUNT_NO ?? "0000000000";
  const accountName = encodeURIComponent(process.env.VIETQR_ACCOUNT_NAME ?? "MEDIA4SPORT");
  const addInfo = encodeURIComponent(params.orderCode);

  const qrImageUrl = `https://img.vietqr.io/image/${bankBin}-${accountNo}-compact2.png?amount=${params.amountVnd}&addInfo=${addInfo}&accountName=${accountName}`;

  return {
    provider: "payos" as const,
    order_code: params.orderCode,
    amount_vnd: params.amountVnd,
    transfer_content: params.orderCode,
    description: params.description,
    qr_image_url: qrImageUrl,
  };
}
