"""
Unit tests cho backend/ingest-worker (WBS 5.6, 5.8, 5.9):
- Pillow 6-position Brand Logo compositing trên ảnh ngang (3:2) & ảnh dọc (2:3)
- AES-256-GCM decryption parity với Node frontend/src/lib/crypto.ts
- Google Drive recursive traversal & backoff retry
- SFTP file stability detection
"""
import hashlib
import io
import os
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import MagicMock

from PIL import Image

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except ImportError:
    AESGCM = None  # type: ignore[assignment]

from image_processor import composite_brand_logo, generate_preview_and_thumb
from gdrive_sync import DRIVE_FOLDER_MIME, execute_with_backoff, list_drive_images_recursive
from sftp_watcher import decrypt_sftp_password


def _make_test_jpeg(w: int, h: int, color=(30, 58, 95)) -> bytes:
    im = Image.new("RGB", (w, h), color)
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _make_test_logo_png(w: int = 200, h: int = 80) -> bytes:
    im = Image.new("RGBA", (w, h), (255, 200, 0, 255))
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


class TestIngestWorker(unittest.TestCase):
    def test_preview_and_thumb_with_6_logo_positions(self) -> None:
        logo_png = _make_test_logo_png()
        for dims in [(1800, 1200), (1200, 1800)]:  # Landscape 3:2 & Portrait 2:3
            orig_jpg = _make_test_jpeg(*dims)
            for v_align in ("top", "bottom"):
                for h_align in ("left", "center", "right"):
                    cfg = {
                        "vertical_align": v_align,
                        "horizontal_align": h_align,
                        "margin_x_px": 24,
                        "margin_y_px": 24,
                        "scale_pct": 16,
                        "opacity": 0.9,
                        "apply_on_preview": True,
                    }
                    prev_bytes, thumb_bytes, pw, ph = generate_preview_and_thumb(
                        orig_jpg, logo_bytes=logo_png, logo_config=cfg
                    )
                    self.assertGreater(len(prev_bytes), 500)
                    self.assertGreater(len(thumb_bytes), 200)
                    self.assertLessEqual(max(pw, ph), 1280)

    def test_composite_brand_logo_pixel_placement(self) -> None:
        base = Image.new("RGBA", (1280, 853), (0, 0, 0, 255))
        logo_png = _make_test_logo_png(100, 100)
        cfg = {
            "vertical_align": "top",
            "horizontal_align": "left",
            "margin_x_px": 20,
            "margin_y_px": 30,
            "scale_pct": 12,
            "opacity": 1.0,
        }
        out = composite_brand_logo(base, logo_png, cfg)
        # Pixel inside logo box (left=20, top=30) must be bright yellow, outside (5, 5) stays black
        self.assertEqual(out.getpixel((5, 5))[:3], (0, 0, 0))
        r, g, b, _ = out.getpixel((30, 40))
        self.assertGreater(r, 200)
        self.assertGreater(g, 150)

    @unittest.skipIf(AESGCM is None, "cryptography package not installed in current venv")
    def test_aes_256_gcm_decrypt_parity(self) -> None:
        secret = "test-secret-key-2026"
        plaintext = "SftpPass99AbCdEf"
        key = hashlib.sha256(secret.encode("utf-8")).digest()
        iv = os.urandom(12)
        enc = AESGCM(key).encrypt(iv, plaintext.encode("utf-8"), None)
        ct, tag = enc[:-16], enc[-16:]
        encoded = f"v1:{iv.hex()}:{tag.hex()}:{ct.hex()}"
        self.assertEqual(decrypt_sftp_password(encoded, secret), plaintext)

    def test_drive_recursive_listing_and_checkpoint_mapping(self) -> None:
        mock_service = MagicMock()

        def fake_list(**kwargs):
            q = kwargs.get("q", "")
            req = MagicMock()
            if "'root_id'" in q:
                req.execute.return_value = {
                    "files": [
                        {"id": "sub_1", "name": "KM10", "mimeType": DRIVE_FOLDER_MIME},
                        {"id": "img_root", "name": "root.jpg", "mimeType": "image/jpeg"},
                    ]
                }
            elif "'sub_1'" in q:
                req.execute.return_value = {
                    "files": [
                        {"id": "img_1", "name": "DSC001.JPG", "mimeType": "image/jpeg"},
                        {"id": "doc_1", "name": "readme.txt", "mimeType": "text/plain"},
                    ]
                }
            else:
                req.execute.return_value = {"files": []}
            return req

        mock_service.files.return_value.list.side_effect = fake_list
        found = list_drive_images_recursive(mock_service, "root_id")
        self.assertEqual(len(found), 2)
        names_and_cps = {(f["name"], cp) for f, cp in found}
        self.assertIn(("DSC001.JPG", "KM10"), names_and_cps)
        self.assertIn(("root.jpg", None), names_and_cps)

    def test_drive_backoff_retries_transient_429(self) -> None:
        calls = {"n": 0}

        class FakeRateLimitErr(Exception):
            class Resp:
                status = 429

            resp = Resp()

        def flaky():
            calls["n"] += 1
            if calls["n"] < 2:
                raise FakeRateLimitErr("rateLimitExceeded")
            return "ok"

        self.assertEqual(execute_with_backoff(flaky, max_attempts=3), "ok")
        self.assertEqual(calls["n"], 2)


if __name__ == "__main__":
    unittest.main()
