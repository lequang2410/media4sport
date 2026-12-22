import sharp from "sharp";
import type { LogoConfig } from "./logo-config";

/**
 * Tạo SVG Tiled Watermark lặp đều khắp khung hình để chống cắt ghép/xóa watermark bằng AI.
 */
function buildTiledWatermarkSvg(width: number, height: number, label = "MEDIA4SPORT.COM"): Buffer {
  const tileW = 260;
  const tileH = 180;
  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="wm" width="${tileW}" height="${tileH}" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <text x="10" y="90" font-family="Arial, sans-serif" font-size="22" font-weight="700"
                fill="rgba(255,255,255,0.28)" stroke="rgba(0,0,0,0.18)" stroke-width="0.6" letter-spacing="2">
            ${label}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wm)" />
    </svg>
  `;
  return Buffer.from(svg);
}

/**
 * Chuẩn bị overlay logo BTC/Nhà tài trợ theo 6 vị trí (Trên/Dưới × Trái/Trung tâm/Phải)
 * + căn lề margin_x_px / margin_y_px + tỷ lệ cạnh ngắn (đồng đều giữa ảnh ngang & dọc).
 */
async function buildBrandLogoOverlay(
  baseWidth: number,
  baseHeight: number,
  logoBuffer: Buffer,
  config: LogoConfig
): Promise<sharp.OverlayOptions> {
  const shortSide = Math.min(baseWidth, baseHeight);
  const longSide = Math.max(baseWidth, baseHeight);
  const targetBox = Math.max(24, Math.round(shortSide * (config.scale_pct / 100)));

  const { data: resizedRaw, info } = await sharp(logoBuffer)
    .ensureAlpha()
    .resize({
      width: Math.min(targetBox, Math.round(baseWidth * 0.45)),
      height: Math.min(targetBox, Math.round(baseHeight * 0.45)),
      fit: "inside",
      withoutEnlargement: false,
    })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Áp opacity lên kênh alpha
  const opacity = Math.min(1, Math.max(0.1, config.opacity));
  if (opacity < 0.999) {
    for (let i = 3; i < resizedRaw.length; i += 4) {
      resizedRaw[i] = Math.round(resizedRaw[i] * opacity);
    }
  }

  const logoPng = await sharp(resizedRaw, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .png()
    .toBuffer();

  // Quy đổi margin_x_px / margin_y_px theo tỷ lệ so với khung chuẩn 1280px để preview & hi-res khớp vị trí
  const marginScale = longSide / 1280;
  const mx = Math.round(config.margin_x_px * marginScale);
  const my = Math.round(config.margin_y_px * marginScale);

  let left = mx;
  if (config.horizontal_align === "center") {
    left = Math.round((baseWidth - info.width) / 2);
  } else if (config.horizontal_align === "right") {
    left = baseWidth - info.width - mx;
  }

  let top = my;
  if (config.vertical_align === "bottom") {
    top = baseHeight - info.height - my;
  }

  return {
    input: logoPng,
    left: Math.max(0, Math.min(baseWidth - info.width, left)),
    top: Math.max(0, Math.min(baseHeight - info.height, top)),
  };
}

/**
 * Resize ảnh gốc về tối đa 1280px, phủ Tiled Watermark (+ Logo riêng nếu bật apply_on_preview)
 * và nén định dạng WebP (~120-180KB).
 */
export async function generateWatermarkedWebP(
  originalBuffer: Buffer,
  brandLogo?: { buffer: Buffer; config: LogoConfig } | null
): Promise<{
  buffer: Buffer;
  width: number;
  height: number;
}> {
  const { data: resizedBuf, info } = await sharp(originalBuffer)
    .rotate()
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const composites: sharp.OverlayOptions[] = [
    { input: buildTiledWatermarkSvg(width, height), top: 0, left: 0 },
  ];

  if (brandLogo && brandLogo.config.apply_on_preview) {
    const logoOverlay = await buildBrandLogoOverlay(width, height, brandLogo.buffer, brandLogo.config);
    composites.push(logoOverlay);
  }

  const outputBuffer = await sharp(resizedBuf)
    .composite(composites)
    .webp({ quality: 78, effort: 4 })
    .toBuffer();

  return { buffer: outputBuffer, width, height };
}

/**
 * Resize ảnh gốc về tối đa 400px WebP (~15-25KB) cho lưới ảnh mobile siêu nhẹ (CR-003 r2_thumb_key).
 */
export async function generateThumbnailWebP(originalBuffer: Buffer): Promise<Buffer> {
  const { data: resizedBuf, info } = await sharp(originalBuffer)
    .rotate()
    .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });

  const wmSvg = buildTiledWatermarkSvg(info.width, info.height);
  return sharp(resizedBuf)
    .composite([{ input: wmSvg, top: 0, left: 0 }])
    .webp({ quality: 72, effort: 4 })
    .toBuffer();
}

/**
 * Đóng Logo BTC/Nhà tài trợ lên ảnh gốc tải về (không phủ tiled watermark)
 * khi sự kiện bật logo_config.apply_on_download = true (WBS 5.6).
 */
export async function applyBrandLogoToDownload(
  originalBuffer: Buffer,
  logoBuffer: Buffer,
  config: LogoConfig
): Promise<Buffer> {
  const { data: rotatedBuf, info } = await sharp(originalBuffer)
    .rotate()
    .toBuffer({ resolveWithObject: true });

  const logoOverlay = await buildBrandLogoOverlay(info.width, info.height, logoBuffer, config);
  return sharp(rotatedBuf)
    .composite([logoOverlay])
    .jpeg({ quality: 94, mozjpeg: true })
    .toBuffer();
}
