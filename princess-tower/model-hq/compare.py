#!/usr/bin/env python3
"""Compare the HQ Three.js model silhouette with the real tower silhouette in marina.webp.

Run:  python3 compare.py
Needs: playwright (+ /usr/bin/google-chrome), numpy, Pillow.

Method
  1. Serve this folder on 127.0.0.1 and open compare-render.html in headless Chrome.
     That page renders the model with an orthographic front camera whose frame is
     679 x 940 px and whose scale is M_PER_PX metres per photo pixel, so the render
     is pixel-aligned with marina.webp. In silhouette mode every material is
     replaced by flat black on white, which gives an exact binary mask.
  2. The real silhouette is a HAND-TRACED polygon (row by row) built from measurements
     of marina.webp. It is not a full automatic segmentation: sky segmentation
     (blue minus red channel > 45) is reliable only for rows 44..262, where the sky is
     behind both edges, and those rows are taken from it. Rows above 44 (thin spire,
     clouds) and below 266 (neighbouring buildings touch the right edge, haze on the
     left) are traced by hand from sampled brightness steps, see TRACE below.
  3. Prints IoU (overall, crown, shaft, podium) and the width error at 10 heights.
"""
import base64, functools, http.server, io, json, os, sys, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, '..', 'img', 'marina.webp')
OUT = os.path.join(HERE, 'qa', 'compare')
os.makedirs(OUT, exist_ok=True)

W, H = 679, 940
TIP_Y, BASE_Y, AXIS_X = 5, 790, 354
M_PER_PX = 414.0 / (BASE_Y - TIP_Y)

# Hand-traced values (see MEASUREMENTS.md)
TRACE = {
    'shaft_left': 313, 'shaft_right': 395,        # inclusive pixel columns, rows 112..766 (measured on sample rows)
    'podium_cornice': (312, 397, 766, 772),       # x_left, x_right, y0, y1 (estimated)
    'podium_body': (313, 397, 772, 790),          # estimated, ground line y=790 is hidden by boats
}


def real_silhouette(photo):
    a = np.asarray(photo.convert('RGB')).astype(int)
    sky = (a[:, :, 2] - a[:, :, 0]) > 45
    mask = np.zeros((H, W), bool)
    prov = np.zeros((H, W), np.uint8)  # 1 = sky segmentation, 2 = hand trace
    for y in range(TIP_Y, 790):
        if y < 28:
            l, r, p = 352, 354, 2
        elif y < 32:
            l, r, p = 352, 355, 2                     # ring collar (hand estimate from crown.webp)
        elif y < 36:
            l, r, p = 351, 355, 2
        elif y <= 262:
            xs = np.where(~sky[y, 300:405])[0] + 300
            l, r, p = xs.min(), xs.max(), 1
        elif 293 <= y <= 298:
            l, r, p = 311, 396, 2                     # thin ledge, left edge measured, right edge mirrored (estimate)
        elif y < TRACE['podium_cornice'][2]:
            l, r, p = TRACE['shaft_left'], TRACE['shaft_right'], 2
        elif y < TRACE['podium_cornice'][3]:
            l, r, p = TRACE['podium_cornice'][0], TRACE['podium_cornice'][1], 2
        else:
            l, r, p = TRACE['podium_body'][0], TRACE['podium_body'][1], 2
        mask[y, l:r + 1] = True
        prov[y, l:r + 1] = p
    return mask, prov


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def render(page, url, size=(W, H)):
    page.goto(url)
    page.wait_for_function('window.__done === true', timeout=60000)
    data = page.evaluate("document.querySelector('canvas').toDataURL('image/png')")
    stats = page.evaluate('window.__stats')
    img = Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
    return img, stats


def iou(a, b):
    u = (a | b).sum()
    return float((a & b).sum() / u) if u else float('nan')


def main():
    handler = functools.partial(Quiet, directory=HERE)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{port}/compare-render.html'

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path='/usr/bin/google-chrome',
            args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
        )
        page = browser.new_page(viewport={'width': W, 'height': H}, device_scale_factor=1)
        errors = []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        tier = os.environ.get('TIER', 'high')
        sil_img, stats = render(page, base + '?mode=sil&tier=' + tier)
        shd_img, _ = render(page, base + '?mode=shaded&tier=' + tier)
        browser.close()
    srv.shutdown()
    if errors:
        print('PAGE ERRORS:', errors, file=sys.stderr)

    photo = Image.open(IMG).convert('RGB')
    assert photo.size == (W, H), photo.size
    model = np.asarray(sil_img.convert('L')) < 128
    real, prov = real_silhouette(photo)

    both = model & real
    res = {
        'render_stats': stats,
        'iou_overall': iou(model, real),
        'iou_crown_rows_5_111': iou(model[:112], real[:112]),
        'iou_shaft_rows_112_765': iou(model[112:766], real[112:766]),
        'iou_podium_rows_766_790': iou(model[766:791], real[766:791]),
        'iou_dome_to_drum_rows_43_111': iou(model[43:112], real[43:112]),
        'model_px': int(model.sum()), 'real_px': int(real.sum()),
        'real_px_from_sky_segmentation': int((prov == 1).sum()),
        'real_px_hand_traced': int((prov == 2).sum()),
        'iou_sky_segmented_rows_only_44_262': iou(model[44:263], real[44:263]),
    }

    def width(mask, y):
        xs = np.where(mask[y])[0]
        return int(xs.max() - xs.min() + 1) if len(xs) else 0

    heights = [52, 66, 76, 90, 102, 150, 232, 450, 700, 778]
    basis = {y: ('measured (sky)' if 44 <= y <= 262 else 'hand-traced') for y in heights}
    rows = []
    for y in heights:
        mw, rw = width(model, y), width(real, y)
        rows.append({
            'photo_y': y, 'height_m': round((BASE_Y - y) * M_PER_PX, 1),
            'real_px': rw, 'model_px': mw, 'error_px': mw - rw,
            'error_m': round((mw - rw) * M_PER_PX, 2),
            'error_pct': round(100.0 * (mw - rw) / rw, 1) if rw else None,
            'real_basis': basis[y],
        })
    res['width_bands'] = rows
    res['mean_abs_width_error_px'] = round(float(np.mean([abs(r['error_px']) for r in rows])), 2)
    res['mean_abs_width_error_pct'] = round(float(np.mean([abs(r['error_pct']) for r in rows])), 2)

    # also: per-row width error over every row that has real sky-segmented edges
    errs = [abs(width(model, y) - width(real, y)) for y in range(44, 263)]
    res['mean_abs_width_error_px_rows_44_262'] = round(float(np.mean(errs)), 2)
    res['max_abs_width_error_px_rows_44_262'] = int(np.max(errs))

    # ---- overlays -------------------------------------------------------
    crop = (230, 0, 480, 820)
    def save(img, name, scale=2):
        c = img.crop(crop)
        c = c.resize((c.width * scale, c.height * scale), Image.NEAREST)
        c.save(os.path.join(OUT, name))
    sil_img.save(os.path.join(OUT, 'model-silhouette.png'))
    shd_img.save(os.path.join(OUT, 'model-shaded-full.png'))
    Image.fromarray((~real * 255).astype(np.uint8)).save(os.path.join(OUT, 'real-silhouette-traced.png'))

    ph = np.asarray(photo).astype(float)
    ov = ph * 0.45
    ov[both] = ov[both] * 0.0 + np.array([40, 200, 90]) * 0.8 + ph[both] * 0.2
    ov[model & ~real] = np.array([240, 50, 50])
    ov[real & ~model] = np.array([60, 110, 255])
    ovi = Image.fromarray(ov.clip(0, 255).astype(np.uint8))
    ovi.save(os.path.join(OUT, 'overlay-silhouettes-full.png'))
    save(ovi, 'overlay-silhouettes.png')  # green = both, red = model only, blue = photo only

    shd = np.asarray(shd_img).astype(float)
    blend = ph * 0.5 + shd * 0.5
    save(Image.fromarray(blend.astype(np.uint8)), 'overlay-render-over-photo-50.png')
    # side by side: photo | render
    c1 = photo.crop(crop); c2 = shd_img.crop(crop)
    sb = Image.new('RGB', (c1.width * 2 + 10, c1.height), (10, 14, 28))
    sb.paste(c1, (0, 0)); sb.paste(c2, (c1.width + 10, 0))
    sb = sb.resize((sb.width * 2 // 1, sb.height * 2 // 1), Image.LANCZOS)
    sb.save(os.path.join(OUT, 'side-by-side.png'))
    # crown close-up (rows 0..130)
    crown_crop = (270, 0, 440, 130)
    def save_crown(img, name):
        c = img.crop(crown_crop); c = c.resize((c.width * 6, c.height * 6), Image.NEAREST); c.save(os.path.join(OUT, name))
    save_crown(ovi, 'overlay-silhouettes-crown.png')

    with open(os.path.join(OUT, 'results.json'), 'w') as f:
        json.dump(res, f, indent=2)

    print(json.dumps({k: v for k, v in res.items() if k != 'width_bands'}, indent=2))
    print('\nphoto_y  height_m  real_px  model_px  err_px  err_m  err_%   real basis')
    for r in rows:
        print(f"{r['photo_y']:7d}  {r['height_m']:8.1f}  {r['real_px']:7d}  {r['model_px']:8d}  {r['error_px']:6d}  {r['error_m']:5.2f}  {r['error_pct']:5.1f}   {r['real_basis']}")


if __name__ == '__main__':
    main()
