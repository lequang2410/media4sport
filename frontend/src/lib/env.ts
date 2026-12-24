import { z } from "zod";

const trimmedString = () => z.string().trim();

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: trimmedString().min(1, "DATABASE_URL is required"),
  R2_ENDPOINT: trimmedString().url("R2_ENDPOINT must be a valid URL"),
  R2_REGION: trimmedString().default("auto"),
  R2_ACCESS_KEY_ID: trimmedString().min(1, "R2_ACCESS_KEY_ID is required"),
  R2_SECRET_ACCESS_KEY: trimmedString().min(1, "R2_SECRET_ACCESS_KEY is required"),
  R2_PUBLIC_BUCKET: trimmedString().default("media4sport-public"),
  R2_PRIVATE_BUCKET: trimmedString().default("media4sport-private"),
  R2_PUBLIC_CDN_URL: trimmedString().url("R2_PUBLIC_CDN_URL must be a valid URL"),
  R2_FORCE_PATH_STYLE: trimmedString()
    .optional()
    .transform((v) => v === "true"),
  REDIS_URL: trimmedString().optional(),
  WORKER_AUTH_TOKEN: trimmedString().optional(),
  ADMIN_EMAIL: trimmedString().optional(),
  ADMIN_PASSWORD: trimmedString().optional(),
  ADMIN_SESSION_SECRET: trimmedString().optional(),
  SFTP_PUBLIC_HOST: trimmedString().optional(),
  SFTP_PUBLIC_PORT: trimmedString().optional(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: trimmedString().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${details}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
