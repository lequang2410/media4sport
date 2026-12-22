import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptSecret, encryptSecret, generateSecurePassword } from "@/lib/crypto";
import { queryDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const createSftpSchema = z.object({
  album_id: z.string().uuid().nullable().optional(),
  valid_days: z.number().int().min(1).max(180).default(30),
});

const patchSftpSchema = z.object({
  credential_id: z.string().uuid(),
  action: z.enum(["rotate_password", "toggle_active", "extend_expiry"]),
  extra_days: z.number().int().min(1).max(180).optional(),
});

function buildSftpHostInfo() {
  return {
    host: process.env.SFTP_PUBLIC_HOST || "sftp.media4sport.com",
    port: Number(process.env.SFTP_PUBLIC_PORT || "2222"),
  };
}

function buildSftpUsername(slug: string): string {
  const clean = slug.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 14) || "event";
  const rand = crypto.randomBytes(2).toString("hex");
  return `ev_${clean}_${rand}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id, slug FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }

  const { rows } = await queryDb(
    `SELECT c.id, c.event_id, c.album_id, c.username, c.password_encrypted, c.sftp_dir,
            c.is_active, c.expires_at, c.last_rotated_at, c.created_at,
            al.name AS album_name
     FROM event_sftp_credentials c
     LEFT JOIN albums al ON al.id = c.album_id
     WHERE c.event_id = $1
     ORDER BY c.created_at DESC`,
    [eventRes.rows[0].id]
  );

  const credentials = rows.map((r) => {
    let passwordPlain = "";
    try {
      passwordPlain = decryptSecret(r.password_encrypted);
    } catch {
      passwordPlain = "(cần reset mật khẩu)";
    }
    return {
      id: r.id,
      event_id: r.event_id,
      album_id: r.album_id,
      album_name: r.album_name,
      username: r.username,
      password: passwordPlain,
      sftp_dir: r.sftp_dir,
      is_active: r.is_active,
      expires_at: r.expires_at,
      last_rotated_at: r.last_rotated_at,
      created_at: r.created_at,
    };
  });

  return NextResponse.json({
    connection: buildSftpHostInfo(),
    credentials,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id, slug FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const event = eventRes.rows[0];

  const body = await request.json().catch(() => ({}));
  const parsed = createSftpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu khởi tạo SFTP không hợp lệ" }, { status: 400 });
  }

  const username = buildSftpUsername(event.slug);
  const passwordPlain = generateSecurePassword(16);
  const passwordEncrypted = encryptSecret(passwordPlain);

  const { rows } = await queryDb(
    `INSERT INTO event_sftp_credentials (event_id, album_id, username, password_encrypted, sftp_dir, is_active, expires_at)
     VALUES ($1, $2, $3, $4, '/upload', TRUE, NOW() + ($5 || ' days')::interval)
     RETURNING id, event_id, album_id, username, sftp_dir, is_active, expires_at, last_rotated_at, created_at`,
    [event.id, parsed.data.album_id ?? null, username, passwordEncrypted, String(parsed.data.valid_days)]
  );

  return NextResponse.json(
    {
      connection: buildSftpHostInfo(),
      credential: {
        ...rows[0],
        password: passwordPlain,
      },
    },
    { status: 201 }
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const eventRes = await queryDb(`SELECT id FROM events WHERE slug = $1 LIMIT 1`, [slug]);
  if (eventRes.rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy sự kiện" }, { status: 404 });
  }
  const eventId = eventRes.rows[0].id;

  const body = await request.json().catch(() => null);
  const parsed = patchSftpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Yêu cầu cập nhật SFTP không hợp lệ" }, { status: 400 });
  }

  const { credential_id, action, extra_days } = parsed.data;

  if (action === "rotate_password") {
    const newPass = generateSecurePassword(16);
    const enc = encryptSecret(newPass);
    const { rows } = await queryDb(
      `UPDATE event_sftp_credentials
       SET password_encrypted = $3, last_rotated_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND event_id = $2
       RETURNING id, username, is_active, expires_at, last_rotated_at`,
      [credential_id, eventId, enc]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản SFTP" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, credential: { ...rows[0], password: newPass } });
  }

  if (action === "toggle_active") {
    const { rows } = await queryDb(
      `UPDATE event_sftp_credentials
       SET is_active = NOT is_active, updated_at = NOW()
       WHERE id = $1 AND event_id = $2
       RETURNING id, username, is_active, expires_at`,
      [credential_id, eventId]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản SFTP" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, credential: rows[0] });
  }

  const days = extra_days ?? 30;
  const { rows } = await queryDb(
    `UPDATE event_sftp_credentials
     SET expires_at = GREATEST(expires_at, NOW()) + ($3 || ' days')::interval,
         is_active = TRUE,
         updated_at = NOW()
     WHERE id = $1 AND event_id = $2
     RETURNING id, username, is_active, expires_at`,
    [credential_id, eventId, String(days)]
  );
  if (rows.length === 0) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản SFTP" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, credential: rows[0] });
}
