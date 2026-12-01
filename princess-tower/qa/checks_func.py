"""Functional checks: skip, replay, scroll, reduced motion, no-JS, keyboard, resize, viewports."""
import hashlib, os
from qalib import Result, SHOTS, VIEWPORTS, slug

SKIP = '#skip, [data-skip-intro], button:text-matches("^\\s*skip intro", "i")'
REPLAY = '#replay, [data-replay], button:text-matches("replay", "i")'
A = 'Functional'


def _sy(pg):
    return pg.evaluate('window.scrollY')


def _vis(pg, sel):
    loc = pg.locator(sel).first
    try:
        return loc.count() > 0 and loc.is_visible()
    except Exception:
        return False


def _hash(path):
    return hashlib.md5(open(path, 'rb').read()).hexdigest()


def _new(b, tgt, vw=1440, vh=900, **kw):
    ctx = b.new_context(viewport={'width': vw, 'height': vh}, **kw)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:200]))
    pg.on('console', lambda m: errs.append('console.error: ' + m.text[:200]) if m.type == 'error' else None)
    pg.errs = errs
    return ctx, pg


def _skip_via(b, tgt, how):
    ctx, pg = _new(b, tgt)
    pg.goto(tgt.url)
    pg.wait_for_timeout(2500)
    y0 = _sy(pg)
    pg.mouse.wheel(0, 1500)
    pg.wait_for_timeout(400)
    locked = _sy(pg) == y0
    skip_vis = _vis(pg, SKIP)
    if how == 'click':
        if skip_vis:
            pg.locator(SKIP).first.click()
    else:
        pg.keyboard.press(how)
    pg.wait_for_timeout(1500)
    skip_gone = not _vis(pg, SKIP)
    pg.mouse.wheel(0, 1500)
    pg.wait_for_timeout(700)
    y1 = _sy(pg)
    shot = f'shots/skip-{slug(how)}.png'
    pg.screenshot(path=os.path.join(SHOTS, os.path.basename(shot)))
    errs = list(pg.errs)
    ctx.close()
    return locked, skip_vis, skip_gone, y1, shot, errs


def run(b, tgt):
    R = []
    # 1-3 skip methods
    for how, label in (('click', 'Skip button (click)'), ('Escape', 'Skip with Esc'), ('Enter', 'Skip with Enter')):
        try:
            locked, skip_vis, gone, y1, shot, errs = _skip_via(b, tgt, how)
        except Exception as e:
            R.append(Result(A, label + ' unlocks scrolling', 'FAIL', 'harness error, retry once: ' + str(e).splitlines()[0][:160], 'Frontend', 'intro script', f'Use {label.lower()} at 2.5 s.'))
            continue
        ev = f'scroll locked while intro plays: {locked}; skip control visible: {skip_vis}; hidden after skip: {gone}; scrollY after skip + wheel 1500: {y1}'
        ok = skip_vis and y1 > 0
        R.append(Result(A, label + ' unlocks scrolling', 'PASS' if ok else 'FAIL', ev,
                        owner='Frontend', where='intro script', steps=f'Open page, wait 2.5 s, use {label.lower()}, then scroll wheel.', shot=shot))
        if not locked:
            R.append(Result(A, 'Scroll is locked while the intro plays', 'WARN', 'Wheel moved the page during the intro.', 'Frontend', 'intro script', 'Open page, scroll at 2.5 s.', shot))

    # 4 replay
    ctx, pg = _new(b, tgt)
    pg.goto(tgt.url); pg.wait_for_timeout(2000)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    rv = _vis(pg, REPLAY)
    if rv:
        pg.locator(REPLAY).first.click(); pg.wait_for_timeout(1500)
        y0 = _sy(pg); pg.mouse.wheel(0, 800); pg.wait_for_timeout(300)
        locked = _sy(pg) == y0; sk = _vis(pg, SKIP)
        pg.screenshot(path=os.path.join(SHOTS, 'replay.png'))
        R.append(Result(A, 'Replay works', 'PASS' if (locked and sk) else 'FAIL',
                        f'replay visible after intro: True; after click the page is locked: {locked}; skip control back: {sk}',
                        'Frontend', 'intro script', 'Skip intro, click Replay.', 'shots/replay.png'))
    else:
        R.append(Result(A, 'Replay works', 'FAIL', 'No visible replay control after the intro.', 'Frontend', 'intro script', 'Skip intro, look for Replay.', ''))
    ctx.close()

    # 5 scroll after intro pulls back and reaches content
    ctx, pg = _new(b, tgt)
    pg.goto(tgt.url); pg.wait_for_timeout(2000)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    pg.screenshot(path=os.path.join(SHOTS, 'after-skip-top.png'))
    h0 = _hash(os.path.join(SHOTS, 'after-skip-top.png'))
    H = pg.evaluate('document.documentElement.scrollHeight'); vh = pg.evaluate('innerHeight')
    pg.mouse.move(700, 450)
    for _ in range(12):
        pg.mouse.wheel(0, 250); pg.wait_for_timeout(60)
    pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(SHOTS, 'scroll-mid.png'))
    h1 = _hash(os.path.join(SHOTS, 'scroll-mid.png'))
    pg.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)'); pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(SHOTS, 'scroll-end.png'))
    main_vis = pg.evaluate('''()=>{const m=document.querySelector('main, section');if(!m)return null;
        const r=m.getBoundingClientRect();return {top:r.top,bottom:r.bottom,text:m.innerText.slice(0,80)}}''')
    maxy = _sy(pg)
    ok = H > vh * 1.5 and h0 != h1 and main_vis is not None and main_vis['bottom'] > 0
    R.append(Result(A, 'Scrolling after the intro pulls back and reaches the content', 'PASS' if ok else 'FAIL',
                    f'document height {H}px vs viewport {vh}px; view changes between top and scrolled: {h0 != h1}; max scrollY {maxy}; main/section rect: {main_vis}',
                    'Frontend', 'hero scroll pull-back', 'Skip, scroll with wheel to the bottom.', 'shots/scroll-mid.png'))
    ctx.close()

    # 6 reduced motion
    ctx, pg = _new(b, tgt, reduced_motion='reduce')
    pg.goto(tgt.url); pg.wait_for_timeout(1500)
    pg.screenshot(path=os.path.join(SHOTS, 'rm-a.png'))
    running = pg.evaluate("document.getAnimations().filter(a=>a.playState==='running' && a.effect && a.effect.getTiming().iterations===Infinity).length")
    finite = pg.evaluate("document.getAnimations().filter(a=>a.playState==='running').length")
    pg.wait_for_timeout(3000)
    pg.screenshot(path=os.path.join(SHOTS, 'rm-b.png'))
    same = _hash(os.path.join(SHOTS, 'rm-a.png')) == _hash(os.path.join(SHOTS, 'rm-b.png'))
    skipv = _vis(pg, SKIP)
    y0 = _sy(pg); pg.mouse.wheel(0, 600); pg.wait_for_timeout(500); moved = _sy(pg) > y0
    ok = same and running == 0 and not skipv
    R.append(Result(A, 'prefers-reduced-motion shows one still frame, no animation', 'PASS' if ok else 'FAIL',
                    f'frames 3 s apart identical: {same}; infinite CSS/WAAPI animations running: {running}; any running animations: {finite}; skip button shown: {skipv}; page scrolls: {moved}',
                    'Frontend', 'reduced-motion branch / CSS', 'Emulate prefers-reduced-motion: reduce, load, wait.', 'shots/rm-b.png'))
    ctx.close()

    # 7 no-JS
    ctx, pg = _new(b, tgt, java_script_enabled=False)
    pg.goto(tgt.url); pg.wait_for_timeout(1500)
    info = pg.evaluate('''()=>{const t=document.body.innerText.trim();
      const h1=document.querySelector('h1');
      const vis=[...document.querySelectorAll('h1,h2,p,dd,li')].filter(e=>{const s=getComputedStyle(e);const r=e.getBoundingClientRect();return e.innerText.trim()&&s.visibility!=='hidden'&&s.display!=='none'&&parseFloat(s.opacity)>0.05&&r.width>0&&r.height>0}).length;
      return {len:t.length,h1:h1?h1.innerText:null,vis,sh:document.documentElement.scrollHeight,ih:innerHeight,ov:getComputedStyle(document.documentElement).overflowY,
      noscript:document.querySelectorAll('noscript').length}}''')
    pg.screenshot(path=os.path.join(SHOTS, 'nojs-top.png'))
    pg.mouse.wheel(0, 3000); pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(SHOTS, 'nojs-scrolled.png'))
    ysc = _sy(pg)
    ok = info['len'] > 200 and info['vis'] >= 4 and ysc > 0
    R.append(Result(A, 'No-JS fallback shows readable content', 'PASS' if ok else 'FAIL',
                    f'text length {info["len"]}; visible text blocks {info["vis"]}; h1 {info["h1"]!r}; page scrolls (scrollY {ysc}); noscript tags {info["noscript"]}; overflow-y {info["ov"]}. Check shots/nojs-top.png and nojs-scrolled.png for readability.',
                    'Frontend', 'CSS: .js gate / noscript', 'Disable JavaScript in the browser and load the page.', 'shots/nojs-top.png'))
    ctx.close()

    # 8 keyboard path
    for phase in ('during intro', 'after intro'):
        ctx, pg = _new(b, tgt)
        pg.goto(tgt.url); pg.wait_for_timeout(2000)
        if phase == 'after intro':
            pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
        stops = []
        for i in range(10):
            pg.keyboard.press('Tab'); pg.wait_for_timeout(700)
            d = pg.evaluate('''()=>{const e=document.activeElement;if(!e||e===document.body)return null;const s=getComputedStyle(e);
              let op=1;for(let x=e;x;x=x.parentElement)op*=parseFloat(getComputedStyle(x).opacity);const r=e.getBoundingClientRect();
              return {invisible:op<0.2||r.width===0||r.bottom<0||r.top>innerHeight,tag:e.tagName.toLowerCase(),id:e.id,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,30),href:e.getAttribute('href'),
              outline:s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0,shadow:s.boxShadow!=='none'}}''')
            if d: stops.append(d)
        pg.screenshot(path=os.path.join(SHOTS, f'keyboard-{slug(phase)}.png'))
        first = stops[0] if stops else None
        has_skiplink = bool(first and first['tag'] == 'a' and (first['href'] or '').startswith('#'))
        unfocus = [s for s in stops if not (s['outline'] or s['shadow'])]
        ghost = [s for s in stops if s['invisible']]
        R.append(Result(A, f'Keyboard: no focus stop lands on an invisible control ({phase})', 'PASS' if not ghost else 'FAIL',
                        f'invisible tab stops: {[(g["tag"]+("#"+g["id"] if g["id"] else "")+"["+g["text"]+"]") for g in ghost] or "none"}. A control with opacity 0 or off screen that still takes focus leaves the keyboard user with nothing visible.',
                        'Frontend', 'hidden controls need visibility:hidden or tabindex=-1 while hidden', f'Load, {"wait 2 s" if phase=="during intro" else "skip with Esc"}, press Tab and watch where focus goes.', f'shots/keyboard-{slug(phase)}.png'))
        desc = ' > '.join(f"{s['tag']}{'#'+s['id'] if s['id'] else ''}[{s['text']}]" for s in stops)
        if phase == 'during intro':
            ok = bool(stops) and not unfocus
            R.append(Result(A, 'Keyboard: focus is visible on every stop (during intro)', 'PASS' if ok else 'FAIL', f'tab order: {desc}; stops without outline or shadow: {len(unfocus)}', 'Frontend', 'focus styles', 'Load, press Tab repeatedly.', f'shots/keyboard-{slug(phase)}.png'))
            R.append(Result(A, 'Keyboard: skip-to-content link is the first Tab stop', 'PASS' if has_skiplink else 'FAIL',
                            f'first stop: {first}', 'Frontend', 'top of body', 'Load, press Tab once. Expect a visible "Skip to content" link to #main.', f'shots/keyboard-{slug(phase)}.png'))
        else:
            ok = bool(stops) and not unfocus
            R.append(Result(A, 'Keyboard: focus is visible on every stop (after intro)', 'PASS' if ok else 'FAIL', f'tab order: {desc}; stops without outline or shadow: {len(unfocus)}', 'Frontend', 'focus styles', 'Skip with Esc, press Tab repeatedly.', f'shots/keyboard-{slug(phase)}.png'))
            if first and first['tag'] == 'a':
                pass
        # can the keyboard reach content?
        if phase == 'after intro':
            pg.evaluate('window.scrollTo(0,0);document.activeElement&&document.activeElement.blur()')
            pg.keyboard.press('Space'); pg.wait_for_timeout(1300)
            moved = _sy(pg) > 0
            R.append(Result(A, 'Keyboard: Space scrolls the page after the intro', 'PASS' if moved else 'FAIL', f'scrollY after Space: {_sy(pg)}', 'Frontend', 'intro keydown handler', 'Skip with Esc, press Space.', ''))
        ctx.close()

    # 9 resize and orientation
    ctx, pg = _new(b, tgt)
    pg.goto(tgt.url); pg.wait_for_timeout(1800); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    probs = []
    for i, (w, h) in enumerate([(1440, 900), (390, 844), (844, 390), (768, 1024), (1024, 768), (1440, 900)]):
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(700)
        m = pg.evaluate('''()=>{const s=document.querySelector('.stage,#stage,[data-stage]');const r=s?s.getBoundingClientRect():null;
          return {sw:document.documentElement.scrollWidth,iw:innerWidth,stage:r?[Math.round(r.width),Math.round(r.height)]:null}}''')
        if m['sw'] > m['iw'] + 1: probs.append(f'{w}x{h}: horizontal overflow {m["sw"]}>{m["iw"]}')
        if m['stage'] and abs(m['stage'][0] - w) > 2: probs.append(f'{w}x{h}: stage width {m["stage"][0]}')
        pg.screenshot(path=os.path.join(SHOTS, f'resize-{w}x{h}.png'))
    errs = list(pg.errs)
    R.append(Result(A, 'Resize and orientation changes do not break the stage', 'PASS' if not probs and not errs else 'FAIL',
                    'sequence 1440x900, 390x844, 844x390, 768x1024, 1024x768, 1440x900; ' + ('problems: ' + '; '.join(probs + errs) if (probs or errs) else 'no horizontal overflow, stage width matches, no script errors'),
                    'Frontend', 'stage layout', 'Resize through the sequence after the intro.', 'shots/resize-844x390.png'))
    ctx.close()

    # 10 viewport matrix
    for (w, h) in VIEWPORTS:
        ctx, pg = _new(b, tgt, w, h, device_scale_factor=1, has_touch=w < 500, is_mobile=w < 500)
        reqfail = []
        pg.on('requestfailed', lambda r: reqfail.append(r.url) if 'fonts.g' not in r.url else None)
        pg.on('response', lambda r: reqfail.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        pg.goto(tgt.url); pg.wait_for_timeout(2500)
        pg.screenshot(path=os.path.join(SHOTS, f'vp-{w}-intro.png'))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
        pg.screenshot(path=os.path.join(SHOTS, f'vp-{w}-top.png'))
        pg.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)'); pg.wait_for_timeout(800)
        pg.screenshot(path=os.path.join(SHOTS, f'vp-{w}-end.png'))
        m = pg.evaluate('''()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,
           broken:[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.currentSrc).map(i=>i.currentSrc.split('/').pop()),
           small:[...document.querySelectorAll('button,a')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.height<24||r.width<24)}).length,
           smallEx:[...document.querySelectorAll('button,a')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.height<24||r.width<24)}).slice(0,3).map(e=>(e.innerText||'').trim().slice(0,24)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))})''')
        probs = []
        if m['sw'] > m['iw'] + 1: probs.append(f'horizontal overflow {m["sw"]}>{m["iw"]}')
        if m['broken']: probs.append('broken images: ' + ','.join(m['broken']))
        if pg.errs: probs += pg.errs[:3]
        if reqfail: probs.append('failed or 4xx requests: ' + ', '.join(reqfail[:3]))
        if m['small'] and w < 500:
            R.append(Result(A, f'Touch targets at {w}x{h} are at least 24 px (WCAG 2.2 AA 2.5.8)', 'WARN', f'{m["small"]} links or buttons under 24 px tall, for example {m["smallEx"]}. Standalone source lines are not exempt as inline links.', 'Frontend', 'source links in facts, timeline, location', 'Open at 390x844 and measure a[href] boxes.', f'shots/vp-{w}-end.png'))
        R.append(Result(A, f'Viewport {w}x{h} loads, skips, scrolls', 'PASS' if not probs else 'FAIL',
                        '; '.join(probs) if probs else f'no overflow, no broken images, no script errors; touch targets under 24 px: {m["small"]}',
                        'Frontend', f'layout at {w}px', f'Open at {w}x{h}, skip, scroll to the end.', f'shots/vp-{w}-top.png'))
        ctx.close()
    return R
