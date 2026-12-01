#!/usr/bin/env python3
"""Behaviour tests: lazy init, pause offscreen, eased camera tween, reduced-motion jump cut, dispose.
Software rendering only (SwiftShader): timings are not device frame rates."""
import functools, http.server, json, os, threading
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'qa')
ARGS = ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=HERE)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    # ---- embed: lazy init, pause, dispose
    page = b.new_page(viewport={'width': 1000, 'height': 700}); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
    page.goto(f'http://127.0.0.1:{port}/qa/embed-test.html'); page.wait_for_timeout(1500)
    res['lazy_before_scroll_canvas_created'] = page.evaluate('!!window.__hq.canvas')
    page.evaluate("document.getElementById('box').scrollIntoView()")
    page.wait_for_function('window.__ready === true', timeout=180000)
    res['lazy_after_scroll_canvas_created'] = page.evaluate('!!window.__hq.canvas')
    f0 = page.evaluate('window.__hq.internals.renderer.info.render.frame'); page.wait_for_timeout(1500)
    f1 = page.evaluate('window.__hq.internals.renderer.info.render.frame')
    res['frames_while_visible'] = f1 - f0
    page.evaluate('window.scrollTo(0,0)'); page.wait_for_timeout(800)
    g0 = page.evaluate('window.__hq.internals.renderer.info.render.frame'); page.wait_for_timeout(1500)
    g1 = page.evaluate('window.__hq.internals.renderer.info.render.frame')
    res['frames_while_offscreen'] = g1 - g0
    page.evaluate("document.getElementById('box').scrollIntoView()"); page.wait_for_timeout(1500)
    h1 = page.evaluate('window.__hq.internals.renderer.info.render.frame')
    res['frames_after_scrolling_back'] = h1 - g1
    page.evaluate('window.__hq.dispose()'); page.wait_for_timeout(300)
    res['after_dispose_canvas_in_dom'] = page.evaluate("!!document.querySelector('#box canvas')")
    res['after_dispose_label_in_dom'] = page.evaluate("!!document.querySelector('#box .pt-hq-label')")
    res['embed_errors'] = errs
    page.close()
    # ---- full page, normal motion: tween
    ctx = b.new_context(viewport={'width': 1000, 'height': 640}); page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{port}/index.html?q=lite&adaptive=0&rotate=0&time=day', wait_until='load')
    page.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=180000)
    pos = lambda: page.evaluate('(()=>{const c=window.__hq.internals.camera;return [c.position.x,c.position.y,c.position.z,c.fov]})()')
    start = pos()
    page.evaluate("window.__hq.goTo('crown')")
    samples = []
    for i in range(12):
        page.wait_for_timeout(450); samples.append([round(v, 1) for v in pos()])
    res['tween_samples_xyz_fov'] = samples
    res['tween_start'] = [round(v, 1) for v in start]
    page.screenshot(path=os.path.join(OUT, 'tween-end-crown.png'))
    page.evaluate("window.__hq.goTo('street')"); page.wait_for_timeout(1100)
    page.screenshot(path=os.path.join(OUT, 'tween-mid-street.png'))
    ctx.close()
    # ---- reduced motion: jump cut
    ctx = b.new_context(viewport={'width': 1000, 'height': 640}, reduced_motion='reduce'); page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{port}/index.html?q=lite&adaptive=0&time=day', wait_until='load')
    page.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=180000)
    page.evaluate("window.__hq.goTo('aerial')"); page.wait_for_timeout(250)
    res['reduced_motion_flag'] = page.evaluate('window.__hq.reducedMotion')
    res['reduced_motion_camera_after_250ms'] = [round(v, 1) for v in page.evaluate('(()=>{const c=window.__hq.internals.camera;return [c.position.x,c.position.y,c.position.z,c.fov]})()')]
    res['reduced_motion_autorotate'] = page.evaluate('window.__hq.internals.controls.autoRotate')
    ctx.close(); b.close()
srv.shutdown()
print(json.dumps(res, indent=1))
json.dump(res, open(os.path.join(OUT, 'motion-results.json'), 'w'), indent=1)
