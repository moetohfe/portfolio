#!/usr/bin/env python3
"""Make img/og.jpg (1200x630), the link preview, from the owner's night photograph. No text, nothing invented:
the graded night photo at its natural proportions (never enlarged past its own size), feathered at the sides like the page's
frames, on a dark, blurred, enlarged copy of the same photograph."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
W, H = 1200, 630
src = Image.open(ROOT / "img" / "night-g.webp").convert("RGB")          # 774 x 1029
# backdrop: the same photograph, covering the canvas, blurred and darkened
s = max(W / src.width, H / src.height)
bg = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
top = int((bg.height - H) * 0.30)
bg = bg.crop(((bg.width - W) // 2, top, (bg.width - W) // 2 + W, top + H)).filter(ImageFilter.GaussianBlur(26))
bg = ImageEnhance.Brightness(bg).enhance(0.38)
# foreground: full height of the card, so it is scaled down, not up
fh = H
fw = round(src.width * fh / src.height)
fg = src.resize((fw, fh), Image.LANCZOS)
a = np.ones((fh, fw), np.float32)
edge = int(fw * 0.16)
ramp = np.linspace(0, 1, edge) ** 1.6
a[:, :edge] *= ramp[None, :]
a[:, -edge:] *= ramp[::-1][None, :]
mask = Image.fromarray((a * 255).astype(np.uint8))
x = round(W * 0.60 - fw / 2)                                            # off centre, like the homepage
bg.paste(fg, (x, 0), mask)
# a soft vignette
yy, xx = np.mgrid[0:H, 0:W]
v = 1 - 0.55 * np.clip(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.95)) ** 2, 0, 1)
out = (np.asarray(bg, np.float32) * v[..., None]).clip(0, 255).astype(np.uint8)
Image.fromarray(out).save(ROOT / "img" / "og.jpg", quality=86, optimize=True, progressive=True)
print("img/og.jpg", (ROOT / "img" / "og.jpg").stat().st_size // 1024, "KB")
