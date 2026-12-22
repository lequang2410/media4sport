"""
Media4Sport Image Processor (Pillow) — đồng nhất với frontend/src/lib/watermark.ts:
- EXIF transpose
- WebP Preview 1280px (~120-180KB) + Tiled Watermark + Logo riêng 6 vị trí (nếu apply_on_preview=True)
- WebP Thumbnail 400px (~15-25KB) + Tiled Watermark
- Trích xuất EXIF DateTimeOriginal
"""
from datetime import datetime, timezone
import io
import math
from typing import Any, Dict, Optional, Tuple

from PIL import Image, ImageDraw, ImageFont, ImageOps


def extract_captured_at(image_bytes: bytes) -> Optional[str]:
    try:
        with Image.open(io.BytesIO(image_bytes)) as im:
            exif = im.getexif()
            raw_dt = exif.get(36867) or exif.get(306)
            if raw_dt:
                dt = datetime.strptime(str(raw_dt), "%Y:%m:%d %H:%M:%S")
                return dt.replace(tzinfo=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return None
    return None


def _apply_tiled_watermark(base_rgba: Image.Image, label: str = "MEDIA4SPORT.COM") -> Image.Image:
    width, height = base_rgba.size
    diag = int(math.hypot(width, height)) + 200
    overlay = Image.new("RGBA", (diag, diag), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    font = ImageFont.load_default()

    step_x = 240
    step_y = 160
    for y in range(0, diag, step_y):
        for x in range(0, diag, step_x):
            draw.text((x + 1, y + 1), label, fill=(0, 0, 0, 48), font=font)
            draw.text((x, y), label, fill=(255, 255, 255, 76), font=font)

    rotated = overlay.rotate(28, resample=Image.Resampling.BICUBIC)
    left = (rotated.width - width) // 2
    top = (rotated.height - height) // 2
    cropped = rotated.crop((left, top, left + width, top + height))
    return Image.alpha_composite(base_rgba, cropped)


def composite_brand_logo(
    base_rgba: Image.Image,
    logo_bytes: bytes,
    logo_config: Dict[str, Any],
) -> Image.Image:
    """
    Đóng Logo riêng BTC/Nhà tài trợ theo 6 vị trí (Trên/Dưới × Trái/Giữa/Phải)
    + căn lề margin_x_px / margin_y_px + tỷ lệ cạnh ngắn (đồng nhất với sharp).
    """
    base_w, base_h = base_rgba.size
    short_side = min(base_w, base_h)
    long_side = max(base_w, base_h)

    scale_pct = float(logo_config.get("scale_pct", 16))
    opacity = min(1.0, max(0.1, float(logo_config.get("opacity", 0.9))))
    margin_x_px = int(logo_config.get("margin_x_px", 24))
    margin_y_px = int(logo_config.get("margin_y_px", 24))
    v_align = str(logo_config.get("vertical_align", "bottom"))
    h_align = str(logo_config.get("horizontal_align", "right"))

    target_box = max(24, round(short_side * (scale_pct / 100.0)))
    max_w = min(target_box, round(base_w * 0.45))
    max_h = min(target_box, round(base_h * 0.45))

    with Image.open(io.BytesIO(logo_bytes)) as logo_im:
        logo = logo_im.convert("RGBA")
        logo.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)

        if opacity < 0.999:
            r, g, b, a = logo.split()
            a = a.point(lambda px: round(px * opacity))
            logo = Image.merge("RGBA", (r, g, b, a))

        logo_w, logo_h = logo.size
        margin_scale = long_side / 1280.0
        mx = round(margin_x_px * margin_scale)
        my = round(margin_y_px * margin_scale)

        if h_align == "center":
            left = round((base_w - logo_w) / 2)
        elif h_align == "right":
            left = base_w - logo_w - mx
        else:
            left = mx

        if v_align == "top":
            top = my
        else:
            top = base_h - logo_h - my

        left = max(0, min(base_w - logo_w, left))
        top = max(0, min(base_h - logo_h, top))

        out = base_rgba.copy()
        out.alpha_composite(logo, dest=(left, top))
        return out


def generate_preview_and_thumb(
    original_bytes: bytes,
    logo_bytes: Optional[bytes] = None,
    logo_config: Optional[Dict[str, Any]] = None,
) -> Tuple[bytes, bytes, int, int]:
    """
    Trả về (preview_webp_bytes, thumb_webp_bytes, preview_width, preview_height).
    """
    with Image.open(io.BytesIO(original_bytes)) as im:
        normalized = ImageOps.exif_transpose(im).convert("RGBA")

        # 1. Preview 1280px
        preview_img = normalized.copy()
        preview_img.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
        preview_img = _apply_tiled_watermark(preview_img)

        if logo_bytes and logo_config and logo_config.get("apply_on_preview"):
            preview_img = composite_brand_logo(preview_img, logo_bytes, logo_config)

        pw, ph = preview_img.size
        prev_buf = io.BytesIO()
        preview_img.convert("RGB").save(prev_buf, format="WEBP", quality=78, method=4)

        # 2. Thumb 400px
        thumb_img = normalized.copy()
        thumb_img.thumbnail((400, 400), Image.Resampling.LANCZOS)
        thumb_img = _apply_tiled_watermark(thumb_img)
        thumb_buf = io.BytesIO()
        thumb_img.convert("RGB").save(thumb_buf, format="WEBP", quality=72, method=4)

        return prev_buf.getvalue(), thumb_buf.getvalue(), pw, ph
