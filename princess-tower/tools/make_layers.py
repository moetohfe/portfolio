#!/usr/bin/env python3
"""Cut the real photographs into depth layers for the gallery (PIL, numpy, OpenCV).
Run once; the webp files are committed to site/img/gallery/. Nothing here changes the photographs' content:
layers are cut-outs of the original pixels, the background layer has the cut-out regions filled in (so a layer can move
a few pixels without a gap), and a soft shadow plate is generated from each layer's own shape. No upscaling.
  python3 tools/make_layers.py [name ...]
"""
import sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "img", ROOT / "img" / "gallery"
OUT.mkdir(exist_ok=True)

def load(name):
    return np.array(Image.open(SRC / f"{name}.webp").convert("RGB"))

def save_rgba(rgb, alpha, path, q=88):
    a = np.clip(alpha, 0, 1)
    im = Image.fromarray(np.dstack([rgb, (a * 255 + .5).astype(np.uint8)]), "RGBA")
    im.save(path, "WEBP", quality=q, alpha_quality=92, method=6)

def save_rgb(rgb, path, q=88):
    Image.fromarray(rgb).save(path, "WEBP", quality=q, method=6)

def poly(shape, pts, ss=4):
    """Anti-aliased polygon mask (supersampled)."""
    h, w = shape[:2]
    m = np.zeros((h * ss, w * ss), np.uint8)
    cv2.fillPoly(m, [(np.array(pts, np.float32) * ss).astype(np.int32)], 255)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

def blur(m, s): return cv2.GaussianBlur(m, (0, 0), s)

def shadow_plate(alpha, name, sigma, strength, dx, dy):
    """Soft shadow cast by a layer onto the one behind it. Half resolution, black with alpha."""
    h, w = alpha.shape
    sm = cv2.resize(alpha, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    sm = blur(sm, sigma / 2)
    M = np.float32([[1, 0, dx / 2], [0, 1, dy / 2]])
    sm = cv2.warpAffine(sm, M, (w // 2, h // 2), borderValue=0) * strength
    save_rgba(np.zeros((h // 2, w // 2, 3), np.uint8), sm, OUT / f"{name}.webp", q=60)

def fill_behind(rgb, hole, mode="inpaint", grow=14):
    """Fill the pixels hidden behind a layer. hole: float mask 0..1."""
    hm = (cv2.dilate((hole > .02).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=grow) * 255)
    h, w = hm.shape
    if mode == "rows":       # open sky: use each row's own sky colour
        out = rgb.copy().astype(np.float32)
        keep = hm == 0
        med = np.zeros((h, 3), np.float32); ok = np.zeros(h, bool)
        for y in range(h):
            px = rgb[y][keep[y]]
            if len(px) > 8: med[y] = np.median(px, axis=0); ok[y] = True
        ys = np.arange(h)
        for c in range(3): med[:, c] = np.interp(ys, ys[ok], med[ok, c])
        for c in range(3): med[:, c] = cv2.GaussianBlur(med[:, c:c+1], (0, 0), 6)[:, 0]
        fillimg = np.repeat(med[:, None, :], w, axis=1)
        soft = blur((hm > 0).astype(np.float32), 2.0)[..., None]
        return (rgb * (1 - soft) + fillimg * soft).astype(np.uint8)
    s = 4
    small = cv2.resize(rgb, (w // s, h // s), interpolation=cv2.INTER_AREA)
    msk = cv2.resize(hm, (w // s, h // s), interpolation=cv2.INTER_NEAREST)
    small = cv2.inpaint(small, msk, 9, cv2.INPAINT_TELEA)
    big = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
    soft = blur((hm > 0).astype(np.float32), 1.5)[..., None]
    return (rgb * (1 - soft) + big * soft).astype(np.uint8)

def grabcut(rgb, pts, erode=9, dilate=14, iters=6):
    base = poly(rgb.shape, pts, 1) > .5
    k = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1, 2 * n + 1))
    core = cv2.erode(base.astype(np.uint8), k(erode)) > 0
    wide = cv2.dilate(base.astype(np.uint8), k(dilate)) > 0
    mask = np.full(base.shape, cv2.GC_BGD, np.uint8)
    mask[wide] = cv2.GC_PR_BGD
    mask[base] = cv2.GC_PR_FGD
    mask[core] = cv2.GC_FGD
    bgd, fgd = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
    m = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k(1))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k(2))
    return blur(m.astype(np.float32), 0.9)

def sky_cut(rgb, thr, bottom_touch=True):
    """Alpha for everything that is not open sky. Sky = clearly blue pixels connected to the top of the frame."""
    r, g, b = [rgb[..., i].astype(np.int32) for i in range(3)]
    skyish = ((b - r) > thr).astype(np.uint8)
    n, lab = cv2.connectedComponents(skyish, connectivity=4)
    top = set(np.unique(lab[0][skyish[0] > 0])) | set(np.unique(lab[:, 0][skyish[:, 0] > 0])) | set(np.unique(lab[:, -1][skyish[:, -1] > 0]))
    top.discard(0)
    sky = np.isin(lab, list(top))
    solid = (~sky).astype(np.uint8)
    # keep only solid pieces that reach the bottom (drops clouds and haze patches)
    n2, lab2 = cv2.connectedComponents(solid, connectivity=8)
    keep = set(np.unique(lab2[-1][solid[-1] > 0])); keep.discard(0)
    solid = np.isin(lab2, list(keep)).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    solid = cv2.erode(solid, np.ones((3, 3), np.uint8))          # drop the blue fringe
    return blur(solid.astype(np.float32), 0.8)

def smooth_ramp(h, w, y0, y1):
    y = np.clip((np.arange(h, dtype=np.float32) - y0) / (y1 - y0), 0, 1)
    y = y * y * (3 - 2 * y)
    return np.repeat(y[:, None], w, axis=1)

# ---------------------------------------------------------------- the four photographs
def night():
    rgb = load("night"); h, w = rgb.shape[:2]
    fg = np.clip(poly(rgb.shape, [(0, 0), (101, 0), (101, h), (0, h)]) +
                 poly(rgb.shape, [(612, 0), (w, 0), (w, h), (598, h), (597, 400), (592, 302), (611, 292), (610, 0)]) +
                 poly(rgb.shape, [(405, 785), (470, 740), (560, 710), (600, 702), (600, h), (405, h)]), 0, 1)
    mid = grabcut(rgb, [(385, 16), (392, 58), (425, 76), (440, 100), (446, 132), (460, 178), (463, 330), (467, 362), (467, 700),
                        (462, 738), (410, 742), (405, h), (312, h), (312, 372), (316, 350), (318, 190), (328, 150), (340, 112), (350, 94), (378, 56)])
    mid = np.clip(mid - fg * 0, 0, 1)
    save_rgba(rgb, mid, OUT / "night-mid.webp")
    save_rgba(rgb, fg, OUT / "night-fg.webp")
    bg = fill_behind(rgb, np.maximum(mid, fg), "inpaint", 10)
    save_rgb(bg, OUT / "night-bg.webp")
    shadow_plate(mid, "night-mid-sh", 16, .55, 8, 10)
    shadow_plate(fg, "night-fg-sh", 22, .6, 10, 12)

def marina():
    rgb = load("marina"); h, w = rgb.shape[:2]
    rects = [(0, 128, 100), (138, 240, 355), (309, 416, 0), (427, 510, 300), (535, 622, 343), (622, w, 690)]
    wide = np.zeros((h, w), bool)
    for x0, x1, y0 in rects: wide[y0:, x0:x1] = True
    out_px = ~wide; out_px[790:] = False
    rowc = np.zeros((h, 3), np.float32)
    for y in range(790):
        px = rgb[y][out_px[y]]
        rowc[y] = np.median(px, axis=0) if len(px) > 5 else rowc[y - 1]
    rowc[:790] = cv2.GaussianBlur(rowc[:790], (0, 0), 3)
    diff = np.abs(rgb.astype(np.float32) - rowc[:, None, :]).mean(axis=2)
    allowed = np.zeros((h, w), np.float32)
    for x0, x1, y0 in rects:                    # tighten each column to the building's real straight edges
        band = (diff[450:780, x0:x1] > 11).mean(axis=0) > .6
        xs = np.where(band)[0]
        if len(xs): x0, x1 = x0 + xs[0], x0 + xs[-1] + 1
        allowed[y0:, x0:x1] = 1
    solid = sky_cut(rgb, 46) * blur(allowed, .8)
    solid = np.where(np.arange(h)[:, None] > 440, blur(allowed, .8), solid)   # below the haze line the sides are straight
    solid[790:] = 1
    mid = solid
    ramp = smooth_ramp(h, w, 786, 812)               # boats and water, in front of the quay
    save_rgba(rgb, mid, OUT / "marina-mid.webp")
    save_rgba(rgb, ramp, OUT / "marina-fg.webp")
    bg = fill_behind(rgb, mid, "rows", 6)
    save_rgb(bg, OUT / "marina-bg.webp")
    shadow_plate(mid * (np.arange(h)[:, None] < 800), "marina-mid-sh", 14, .5, 6, 8)
    shadow_plate(ramp, "marina-fg-sh", 18, .5, 0, -10)

def crown():
    rgb = load("crown"); h, w = rgb.shape[:2]
    solid = sky_cut(rgb, 58)
    core = poly(rgb.shape, [(330, 300), (400, 290), (470, 310), (520, 350), (555, 420), (580, 490), (595, 560), (620, 640), (690, 705),
                            (700, 705), (700, h), (70, h), (75, 730), (140, 665), (155, 590), (170, 520), (195, 455), (225, 380), (270, 330)])
    solid = np.maximum(solid, core)
    save_rgba(rgb, solid, OUT / "crown-mid.webp")
    bg = fill_behind(rgb, solid, "rows", 6)
    save_rgb(bg, OUT / "crown-bg.webp")
    shadow_plate(solid, "crown-mid-sh", 18, .34, 8, 10)

def aerial():
    rgb = load("aerial"); h, w = rgb.shape[:2]
    mid = grabcut(rgb, [(414, 128), (418, 200), (385, 214), (338, 240), (308, 290), (292, 350), (278, 410), (290, 490), (302, 560),
                        (340, 640), (400, 718), (440, 748), (470, 700), (520, 610), (542, 545), (552, 470), (548, 400),
                        (522, 330), (503, 262), (470, 224), (430, 200), (422, 128)], erode=11, dilate=12)
    save_rgba(rgb, mid, OUT / "aerial-mid.webp")
    bg = fill_behind(rgb, mid, "inpaint", 10)
    save_rgb(bg, OUT / "aerial-bg.webp")
    shadow_plate(mid, "aerial-mid-sh", 22, .6, 12, 16)

JOBS = dict(night=night, marina=marina, crown=crown, aerial=aerial)

def crown_line():
    """Fine line drawing of the crown silhouette, traced from the crown photograph's own cut-out (alpha). Written to data/crown-line.json."""
    import json
    a = np.array(Image.open(OUT / "crown-mid.webp").split()[-1]) if False else np.array(Image.open(OUT / "crown-mid.webp").convert("RGBA"))[..., 3]
    h, w = a.shape
    m = (a > 128).astype(np.uint8)
    m = cv2.GaussianBlur(m * 255, (0, 0), 2.2)
    cs, _ = cv2.findContours((m > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)[:, 0, :]
    c = cv2.approxPolyDP(c.reshape(-1, 1, 2), 1.6, False)[:, 0, :]
    segs, cur = [], []
    for x, y in c:
        edge = y >= 690 or x <= 2 or x >= w - 3
        if edge:
            if len(cur) > 1: segs.append(cur)
            cur = []
        else: cur.append((int(x), int(y)))
    if len(cur) > 1: segs.append(cur)
    segs.sort(key=len, reverse=True)
    # tier lines: the bands of the drum and dome, as horizontal chords inside the silhouette
    chords = []
    for y in (338, 404, 452, 512, 566, 616):
        xs = np.where(m[y] > 127)[0]
        if len(xs): chords.append(f"M{xs[0]+30} {y}L{xs[-1]-30} {y}")
    d = " ".join("M" + "L".join(f"{x} {y}" for x, y in s) for s in segs[:2]) + " " + " ".join(chords)
    (ROOT / "data" / "crown-line.json").write_text(json.dumps({"w": w, "h": h, "d": d}), encoding="utf-8")
    print("crown line path chars:", len(d))

JOBS["crown-line"] = crown_line


if __name__ == "__main__":
    for n in (sys.argv[1:] or [k for k in JOBS if k != "crown-line"] + ["crown-line"]):
        print("layers:", n); JOBS[n]()
