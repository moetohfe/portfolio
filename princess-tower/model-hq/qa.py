#!/usr/bin/env python3
"""Playwright QA for the HQ viewer. Screenshots every time of day and camera preset at 1440x900 and 390x844.
Run from anywhere:  python3 qa.py [--only desktop|mobile] [--quick]
Software rendering (SwiftShader) only: frame times printed here mean nothing for real devices."""
import functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'qa')
os.makedirs(OUT, exist_ok=True)
ARGS = ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

def main():
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    quick = '--quick' in sys.argv
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=HERE))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{port}/index.html'
    results = {}
    configs = [('desktop', dict(viewport={'width': 1440, 'height': 900}, device_scale_factor=1), 'high'),
               ('mobile', dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True), 'auto')]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        for name, kw, q in configs:
            if only and only != name: continue
            ctx = browser.new_context(reduced_motion='reduce', **kw)  # reduced motion: jump cuts, static water, deterministic frames
            page = ctx.new_page()
            logs = []
            page.on('console', lambda m, logs=logs: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            page.on('pageerror', lambda e, logs=logs: logs.append('pageerror: ' + str(e)))
            page.on('requestfailed', lambda r, logs=logs: logs.append('requestfailed: ' + r.url))
            t0 = time.time()
            page.goto(f'{base}?q={q}&adaptive=0&rotate=0&stats=1&time=golden', wait_until='load')
            page.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=180000)
            results[name] = {'ready_s': round(time.time() - t0, 1)}
            def settle(ms=700):
                page.wait_for_timeout(ms)
                page.evaluate('window.__hq.renderNow()')
                page.wait_for_timeout(250)
            times = ['day', 'golden', 'dusk', 'night']
            views = ['overview', 'crown', 'street', 'aerial']
            # each time of day at the overview
            page.evaluate("window.__hq.goTo('overview',{immediate:true})")
            for t in times:
                page.evaluate(f"window.__hq.setTime('{t}')"); settle()
                page.screenshot(path=os.path.join(OUT, f'{name}-time-{t}.png'))
            if quick:
                continue
            # each view at golden hour and at night
            for t in ['golden', 'night']:
                page.evaluate(f"window.__hq.setTime('{t}')")
                for v in views:
                    page.evaluate(f"window.__hq.goTo('{v}',{{immediate:true}})"); settle()
                    page.screenshot(path=os.path.join(OUT, f'{name}-view-{v}-{t}.png'))
            page.evaluate("window.__hq.setTime('day')")
            for v in views:
                page.evaluate(f"window.__hq.goTo('{v}',{{immediate:true}})"); settle()
                page.screenshot(path=os.path.join(OUT, f'{name}-view-{v}-day.png'))
            results[name]['stats'] = page.evaluate('window.__hq.getStats()')
            results[name]['logs'] = logs
            ctx.close()
        browser.close()
    srv.shutdown()
    with open(os.path.join(OUT, 'qa-results.json'), 'w') as f:
        json.dump(results, f, indent=2)
    print(json.dumps(results, indent=2))

if __name__ == '__main__':
    main()
