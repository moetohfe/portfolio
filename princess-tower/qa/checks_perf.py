"""Performance: rAF frame deltas during the intro, transferred bytes, image weight."""
import statistics
from qalib import Result, pct

A = 'Performance'
INIT = "window.__d=[];(function(){let l=0;function f(n){if(l)window.__d.push(n-l);l=n;requestAnimationFrame(f)}requestAnimationFrame(f)})()"


def run(b, tgt, seconds=15.5):
    R = []
    table = []
    for label, vw, vh, dpr, mobile in (('desktop 1440x900', 1440, 900, 1, False), ('phone 390x844', 390, 844, 2, True)):
        for thr in (1, 4):
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=dpr, has_touch=mobile, is_mobile=mobile)
            pg = ctx.new_page()
            cdp = ctx.new_cdp_session(pg)
            cdp.send('Network.enable')
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': thr})
            sizes, kinds = {}, {}
            cdp.on('Network.responseReceived', lambda e: kinds.__setitem__(e['requestId'], (e.get('type'), e['response']['url'])))
            cdp.on('Network.loadingFinished', lambda e: sizes.__setitem__(e['requestId'], e.get('encodedDataLength', 0)))
            pg.add_init_script(INIT)
            pg.goto(tgt.url)
            pg.wait_for_timeout(int(seconds * 1000))
            d = [x for x in pg.evaluate('window.__d') if x < 1000]
            d.sort()
            n = len(d)
            if not n:
                R.append(Result(A, f'Frame time {label}, CPU {thr}x', 'NA', 'No rAF samples.'))
                ctx.close(); continue
            med, p95, worst = statistics.median(d), pct(d, .95), d[-1]
            over = sum(1 for x in d if x > 50)
            total = sum(sizes.values())
            img = sum(sizes.get(r, 0) for r, (t, u) in kinds.items() if t == 'Image')
            table.append((label, thr, n, med, p95, worst, over, total, img))
            status = 'PASS' if med < 20 else ('WARN' if thr == 4 or label.startswith('desktop') else 'FAIL')
            # plan target: median under 20 ms on a mid-range phone. 4x throttle is the stand-in.
            if mobile and thr == 4 and med >= 20:
                status = 'FAIL'
            R.append(Result(A, f'Frame time {label}, CPU {thr}x', status,
                            f'frames {n}; median {med:.1f} ms; p95 {p95:.1f} ms; worst {worst:.1f} ms; frames over 50 ms: {over}. Target: median under 20 ms.',
                            'Frontend', 'intro render loop (lite mode on phones)', f'Load page at {vw}x{vh}, CDP CPU throttle {thr}x, record rAF deltas for {seconds} s.'))
            if thr == 1:
                kb = total / 1024
                R.append(Result(A, f'Transfer size at {label}', 'PASS' if total < 3_000_000 else 'WARN',
                                f'total transferred {kb:.0f} KB (encoded) over {len(sizes)} requests; images {img/1024:.0f} KB. Budget used: 3 MB for first load.',
                                'Frontend', 'assets', 'Load page, sum Network.loadingFinished encodedDataLength.'))
            ctx.close()
    # scrolling after the intro (the long page with the 3D bridge and gallery)
    for label, vw, vh, dpr, mobile, thr in (('desktop 1440x900', 1440, 900, 1, False, 1), ('phone 390x844', 390, 844, 2, True, 4)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=dpr, has_touch=mobile, is_mobile=mobile)
        pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': thr})
        pg.add_init_script(INIT)
        pg.goto(tgt.url); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(2000)
        pg.evaluate('window.__d.length=0')
        pg.mouse.move(vw // 2, vh // 2)
        H = pg.evaluate('document.documentElement.scrollHeight')
        steps = 200
        for i in range(steps):
            pg.mouse.wheel(0, max(40, int(H / steps)))
            pg.wait_for_timeout(45)
        d = sorted(x for x in pg.evaluate('window.__d') if x < 1000)
        n = len(d)
        if n:
            med, p95, worst = statistics.median(d), pct(d, .95), d[-1]
            over = sum(1 for x in d if x > 50)
            R.append(Result(A, f'Frame time while scrolling the whole page, {label}, CPU {thr}x', 'PASS' if med < 20 else 'FAIL',
                            f'page height {H}px scrolled in {steps} wheel steps; frames {n}; median {med:.1f} ms; p95 {p95:.1f} ms; worst {worst:.1f} ms; over 50 ms: {over}.',
                            'Frontend', 'scroll-driven sections', 'Skip intro, wheel through the page, record rAF deltas.'))
            table.append((label + ' (scrolling page)', thr, n, med, p95, worst, over, 0, 0))
        ctx.close()
    R.append(Result(A, 'Real-device caveat', 'NA',
                    'Headless Chrome with software rendering (no GPU). Numbers are indicative only. CPU throttling 4x is a stand-in for a mid-range phone, not a measurement of one. A real-phone test is still needed.'))
    return R, table
