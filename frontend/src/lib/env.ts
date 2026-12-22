import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  R2_ENDPOINT: z.string().url("R2_ENDPOINT must be a valid URL"),
  R2_REGION: z.string().default("auto"),
  R2_ACCESS_KEY_ID: z.string().min(1, "R2_ACCESS_KEY_ID is required"),
  R2_SECRET_ACCESS_KEY: z.string().min(1, "R2_SECRET_ACCESS_KEY is required"),
  R2_PUBLIC_BUCKET: z.string().default("media4sport-public"),
  R2_PRIVATE_BUCKET: z.string().default("media4sport-private"),
  R2_PUBLIC_CDN_URL: z.string().url("R2_PUBLIC_CDN_URL must be a valid URL"),
  R2_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  REDIS_URL: z.string().optional(),
  WORKER_AUTH_TOKEN: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  ADMIN_SESSION_SECRET: z.string().optional(),
  SFTP_PUBLIC_HOST: z.string().optional(),
  SFTP_PUBLIC_PORT: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().optional(),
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
