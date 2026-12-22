export const ADMIN_SESSION_COOKIE = "m4s_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 ngày

export interface AdminSessionPayload {
  email: string;
  iat: number;
  exp: number;
}

function getSessionSecret(): string {
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.WORKER_AUTH_TOKEN ||
    (process.env.NODE_ENV !== "production" ? "m4s-dev-admin-secret-local-only" : "");
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is required in production");
  }
  return secret;
}

export function getExpectedAdminCredentials(): { email: string; password: string } | null {
  const email = (process.env.ADMIN_EMAIL || "admin@media4sport.com").trim().toLowerCase();
  const password =
    process.env.ADMIN_PASSWORD ||
    (process.env.NODE_ENV !== "production" ? "admin123456" : "");
  if (!password) return null;
  return { email, password };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const encoder = new TextEncoder();
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getSessionSecret());
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sig));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey(getSessionSecret());
    const sigBytes = fromBase64Url(sigB64);
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      encoder.encode(payloadB64)
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as AdminSessionPayload;
    if (!payload.email || !payload.exp) return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function isValidWorkerBearer(authHeader: string | null): boolean {
  const expectedToken = process.env.WORKER_AUTH_TOKEN;
  if (!expectedToken || !authHeader) return false;
  return authHeader === `Bearer ${expectedToken}`;
}

export function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getAdminSessionFromRequest(
  request: Request
): Promise<AdminSessionPayload | null> {
  const cookieHeader = request.headers.get("cookie");
  const token = parseCookieValue(cookieHeader, ADMIN_SESSION_COOKIE);
  return verifyAdminSessionToken(token);
}

export function getAdminCookieOptions() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const isHttpsProd = process.env.NODE_ENV === "production" && !appUrl.startsWith("http://");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttpsProd,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
