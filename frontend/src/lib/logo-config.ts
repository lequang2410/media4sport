import { z } from "zod";
import { getPublicPreviewUrl } from "./r2";

export const logoConfigSchema = z.object({
  logo_r2_key: z.string().min(1).nullable().optional(),
  vertical_align: z.enum(["top", "bottom"]).default("bottom"),
  horizontal_align: z.enum(["left", "center", "right"]).default("right"),
  margin_x_px: z.number().int().min(0).max(300).default(24),
  margin_y_px: z.number().int().min(0).max(300).default(24),
  scale_pct: z.number().min(4).max(45).default(16),
  opacity: z.number().min(0.1).max(1).default(0.9),
  apply_on_preview: z.boolean().default(false),
  apply_on_download: z.boolean().default(false),
});

export type LogoConfig = z.infer<typeof logoConfigSchema>;

export const DEFAULT_LOGO_CONFIG: LogoConfig = {
  logo_r2_key: null,
  vertical_align: "bottom",
  horizontal_align: "right",
  margin_x_px: 24,
  margin_y_px: 24,
  scale_pct: 16,
  opacity: 0.9,
  apply_on_preview: false,
  apply_on_download: false,
};

export function normalizeLogoConfig(raw: unknown): LogoConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_LOGO_CONFIG };
  const parsed = logoConfigSchema.safeParse(raw);
  if (!parsed.success) return { ...DEFAULT_LOGO_CONFIG };
  return {
    ...DEFAULT_LOGO_CONFIG,
    ...parsed.data,
    logo_r2_key: parsed.data.logo_r2_key ?? null,
  };
}

/**
 * Resolve cấu hình logo hiệu lực: ưu tiên override từ album con nếu có logo_r2_key,
 * ngược lại kế thừa từ event.
 */
export function resolveEffectiveLogoConfig(
  eventLogoRaw: unknown,
  albumLogoRaw?: unknown
): LogoConfig {
  const albumCfg = albumLogoRaw ? normalizeLogoConfig(albumLogoRaw) : null;
  if (albumCfg && albumCfg.logo_r2_key) {
    return albumCfg;
  }
  return normalizeLogoConfig(eventLogoRaw);
}

export function attachLogoPublicUrl(config: LogoConfig): LogoConfig & { logo_url: string | null } {
  return {
    ...config,
    logo_url: config.logo_r2_key ? getPublicPreviewUrl(config.logo_r2_key) : null,
  };
}
