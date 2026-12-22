import sharp from "sharp";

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
 * Resize ảnh gốc về tối đa 1280px, phủ Tiled Watermark và nén định dạng WebP (~120-180KB).
 */
export async function generateWatermarkedWebP(originalBuffer: Buffer): Promise<{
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
  const wmSvg = buildTiledWatermarkSvg(width, height);

  const outputBuffer = await sharp(resizedBuf)
    .composite([{ input: wmSvg, top: 0, left: 0 }])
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
