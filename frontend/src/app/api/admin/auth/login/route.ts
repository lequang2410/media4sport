import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getAdminCookieOptions,
  getExpectedAdminCredentials,
} from "@/lib/admin-auth";

const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Thông tin đăng nhập không hợp lệ", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const expected = getExpectedAdminCredentials();
  if (!expected) {
    return NextResponse.json(
      { error: "Hệ thống chưa cấu hình ADMIN_PASSWORD trên môi trường Production." },
      { status: 503 }
    );
  }

  const emailMatch = safeEqual(parsed.data.email.trim().toLowerCase(), expected.email);
  const passMatch = safeEqual(parsed.data.password, expected.password);

  if (!emailMatch || !passMatch) {
    return NextResponse.json(
      { error: "Email hoặc mật khẩu quản trị không đúng." },
      { status: 401 }
    );
  }

  const token = await createAdminSessionToken(expected.email);
  const response = NextResponse.json({
    ok: true,
    admin: { email: expected.email },
  });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
  return response;
}
