"""Accessibility: axe-core, measured contrast on photo backgrounds, alt text, headings, landmarks, lang/dir."""
import os, io, json, glob
from PIL import Image
import numpy as np
from qalib import Result, SHOTS, QA

A = 'Accessibility'
AXE = open(os.path.join(QA, 'node_modules/axe-core/axe.min.js')).read()

TEXT_JS = '''()=>{
 const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const seen=new Set();
 while(w.nextNode()){const n=w.currentNode;if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||seen.has(e))continue;
  if(['SCRIPT','STYLE','NOSCRIPT'].includes(e.tagName))continue;seen.add(e);
  const s=getComputedStyle(e);if(s.visibility==='hidden'||s.display==='none')continue;
  let op=1;for(let x=e;x;x=x.parentElement){op*=parseFloat(getComputedStyle(x).opacity)}
  const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;
  if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
  out.push({i:out.length,text:n.textContent.trim().slice(0,40),tag:e.tagName.toLowerCase(),cls:e.className&&e.className.baseVal===undefined?e.className:'',color:s.color,op,size:parseFloat(s.fontSize),weight:parseInt(s.fontWeight)||400,
   rect:[r.left,r.top,r.width,r.height],shadow:s.textShadow})}
 return out}'''


def _rgb(c):
    import re
    m = re.findall(r'[\d.]+', c)
    v = [float(x) for x in m[:4]]
    if len(v) == 3: v.append(1)
    return v


def _lum(rgb):
    def f(c):
        c = c / 255
        return c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    return .2126 * f(rgb[0]) + .7152 * f(rgb[1]) + .0722 * f(rgb[2])


def _cr(a, b):
    la, lb = _lum(a), _lum(b)
    if la < lb: la, lb = lb, la
    return (la + .05) / (lb + .05)


def contrast_scan(pg, tag):
    """Hide glyphs, photograph each text box, compare text colour with the background pixels beneath."""
    items = pg.evaluate(TEXT_JS)
    pg.add_style_tag(content='*{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}')
    pg.wait_for_timeout(250)
    png = pg.screenshot()
    img = np.array(Image.open(io.BytesIO(png)).convert('RGB')).astype(float)
    H, W = img.shape[:2]
    res = []
    for it in items:
        x, y, w, h = [int(round(v)) for v in it['rect']]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        patch = img[y0:y1, x0:x1].reshape(-1, 3)
        fg = _rgb(it['color'])
        if it['op'] < 0.5:
            continue
        a = fg[3] * min(1, it['op'])
        crs = []
        for px in patch[::max(1, len(patch) // 400)]:
            blended = [px[k] * (1 - a) + fg[k] * a for k in range(3)]
            crs.append(_cr(blended, px))
        crs.sort()
        worst, med = crs[int(len(crs) * .05)], crs[len(crs) // 2]
        large = it['size'] >= 24 or (it['size'] >= 18.66 and it['weight'] >= 700)
        need = 3.0 if large else 4.5
        res.append({**it, 'worst': worst, 'median': med, 'need': need})
    return res


def run(b, tgt, review_pages=None):
    R = []
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()
    pg.goto(tgt.url); pg.wait_for_timeout(1500)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)

    # axe at several scroll positions on the finished page
    viol = {}
    for sy in (0, 'mid', 'end'):
        if sy == 'mid': pg.evaluate('window.scrollTo(0, document.documentElement.scrollHeight/2)')
        elif sy == 'end': pg.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
        pg.wait_for_timeout(600)
        pg.evaluate(AXE) if False else pg.add_script_tag(content=AXE)
        r = pg.evaluate('axe.run(document,{resultTypes:["violations","incomplete"]}).then(r=>({v:r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.slice(0,3).map(n=>n.target.join(" ")+" | "+(n.failureSummary||"").slice(0,120)),count:v.nodes.length})),inc:r.incomplete.map(v=>v.id+":"+v.nodes.length)}))')
        for v in r['v']:
            viol.setdefault(v['id'], v)
        viol.setdefault('_incomplete', {'inc': []})['inc'] += r['inc']
    inc = sorted(set(viol.pop('_incomplete')['inc']))
    if viol:
        for v in viol.values():
            R.append(Result(A, f'axe: {v["id"]} ({v["impact"]})', 'FAIL' if v['impact'] in ('serious', 'critical') else 'WARN',
                            f'{v["help"]}; {v["count"]} node(s). Example: {v["nodes"][0] if v["nodes"] else ""}', 'Frontend', 'see node selector', 'Run axe-core on the page after skipping the intro.'))
    else:
        R.append(Result(A, 'axe-core violations (top, middle, end of page)', 'PASS', 'axe-core found 0 violations at three scroll positions on 1440x900. Items axe could not decide (need manual look): ' + (', '.join(inc) or 'none')))
    if inc and viol:
        R.append(Result(A, 'axe incomplete items', 'WARN', ', '.join(inc), 'Frontend', '', 'Review manually.'))

    # axe during the intro
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900})
    p2 = ctx2.new_page(); p2.goto(tgt.url); p2.wait_for_timeout(5000)
    p2.add_script_tag(content=AXE)
    r2 = p2.evaluate('axe.run(document).then(r=>r.violations.map(v=>v.id+":"+v.impact+":"+v.nodes.length))')
    R.append(Result(A, 'axe-core violations during the intro (5 s in)', 'PASS' if not r2 else ('FAIL' if any(x.split(':')[1] in ('serious', 'critical') for x in r2) else 'WARN'), 'none' if not r2 else '; '.join(r2), 'Frontend', 'intro markup', 'Load page, run axe at 5 s.'))
    ctx2.close()

    # contrast, measured against the rendered pixels, at several scroll positions and two intro moments
    bad, nchecked = [], 0
    spots = []
    H = pg.evaluate('document.documentElement.scrollHeight')
    vh = pg.evaluate('innerHeight')
    pos = list(range(0, int(H), int(vh * .8)))[:14]
    for k, y in enumerate(pos):
        c = b.new_context(viewport={'width': 1440, 'height': 900}); p = c.new_page()
        p.goto(tgt.url); p.wait_for_timeout(1200); p.keyboard.press('Escape'); p.wait_for_timeout(1400)
        p.evaluate(f'window.scrollTo(0,{y})'); p.wait_for_timeout(700)
        for it in contrast_scan(p, k):
            nchecked += 1
            if it['worst'] < it['need'] * 0.999:
                bad.append((y, it))
        c.close()
    # intro frames: ?at= sample if supported, else live timing
    for at in (3.0, 7.0, 10.5, 13.0):
        c = b.new_context(viewport={'width': 1440, 'height': 900}); p = c.new_page()
        p.goto(tgt.with_query(f'at={at}&p=0')); p.wait_for_timeout(2500)
        for it in contrast_scan(p, f'at{at}'):
            nchecked += 1
            if it['worst'] < it['need'] * 0.999:
                bad.append((f'at={at}', it))
        c.close()
    # dedupe by text
    uniq = {}
    for y, it in bad:
        key = (it['text'], it['size'])
        if key not in uniq or it['worst'] < uniq[key][1]['worst']:
            uniq[key] = (y, it)
    if uniq:
        lines = [f'"{it["text"]}" {it["tag"]} {it["size"]:.0f}px at {y}: worst {it["worst"]:.2f}:1, median {it["median"]:.2f}:1, need {it["need"]}' for y, it in list(uniq.values())[:14]]
        small = [u for u in uniq.values() if u[1]['size'] < 14]
        R.append(Result(A, 'Text contrast on the dark theme (measured on rendered pixels)', 'FAIL',
                        f'{len(uniq)} distinct text items below WCAG AA at the 5th-percentile pixel (of {nchecked} items checked, 1440x900); {len(small)} are under 14 px. ' + ' || '.join(lines),
                        'Frontend', 'caption, label and note colours', 'Sample each text box against the pixels beneath it (hide glyphs, screenshot, compare). Positions are scrollY or intro time.', ''))
    else:
        R.append(Result(A, 'Text contrast on the dark theme (measured on rendered pixels)', 'PASS', f'{nchecked} text items checked at 1440x900 across the page and 4 intro moments; all at or above WCAG AA (4.5:1, 3:1 for large text) at the 5th-percentile pixel.'))
    ctx.close()

    # alt text, headings, landmarks, lang
    c = b.new_context(viewport={'width': 1440, 'height': 900}); p = c.new_page()
    p.goto(tgt.url); p.wait_for_timeout(1500); p.keyboard.press('Escape'); p.wait_for_timeout(1000)
    info = p.evaluate('''()=>{
     const imgs=[...document.images].map(i=>({src:(i.currentSrc||i.src).split('/').pop(),alt:i.getAttribute('alt'),hidden:!!i.closest('[aria-hidden=true]'),role:i.getAttribute('role'),fig:(i.closest('figure')||{}).innerText||''}));
     const heads=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h=>[+h.tagName[1],(h.innerText||h.getAttribute('aria-label')||'').trim().slice(0,50)]);
     const lm={main:document.querySelectorAll('main,[role=main]').length,header:document.querySelectorAll('header,[role=banner]').length,footer:document.querySelectorAll('footer,[role=contentinfo]').length,nav:document.querySelectorAll('nav,[role=navigation]').length};
     const canv=[...document.querySelectorAll('canvas')].map(c=>({label:c.getAttribute('aria-label'),role:c.getAttribute('role'),hidden:c.getAttribute('aria-hidden')}));
     return {imgs,heads,lm,canv,lang:document.documentElement.lang,dir:document.documentElement.dir,title:document.title}}''')
    miss, short, deco = [], [], []
    for i in info['imgs']:
        if i['alt'] is None: miss.append(i['src'])
        elif i['alt'].strip() == '':
            deco.append(i['src'])
        elif len(i['alt'].split()) < 4: short.append(f"{i['src']}:{i['alt']!r}")
    R.append(Result(A, 'Every image has alt text; informative images are descriptive', 'PASS' if not miss and not short else 'FAIL',
                    f'{len(info["imgs"])} images; missing alt attribute: {miss or "none"}; informative alt under 4 words: {short or "none"}; empty alt (decorative, allowed only for backdrops and grain): {deco or "none"}',
                    'Frontend', 'img elements', 'List document.images and read each alt.'))
    # a photo with empty alt that is not a backdrop file
    odd = sorted(set(d for d in deco if d and d != 'index.html' and not any(k in d for k in ('bd-', 'bk-', 'win', 'grain', 'glow', 'mist', '-bg', '-mid', '-fg', 'gallery/'))))
    if odd:
        R.append(Result(A, 'Empty alt on photographs that are shown to the visitor', 'WARN', f'Files with alt="": {odd}. These are the graded photographs inside the pinned #tower bridge (section has aria-label "The tower, in three photographs") and duplicate image layers. If the section label is the only description, a screen reader user gets no photo description there. Add alt or hide the duplicates with aria-hidden.', 'Frontend', '#tower .b-ph and gallery layers', 'List document.images with alt="" and a photo file name.'))
    # heading order
    hs = info['heads']; probs = []
    if sum(1 for h in hs if h[0] == 1) != 1: probs.append(f'h1 count is {sum(1 for h in hs if h[0] == 1)}, expected 1')
    for a, bb in zip(hs, hs[1:]):
        if bb[0] > a[0] + 1: probs.append(f'jump h{a[0]} to h{bb[0]} ("{bb[1]}")')
    if not hs: probs.append('no headings')
    R.append(Result(A, 'Heading order', 'PASS' if not probs else 'FAIL', f'outline: {hs}; problems: {probs or "none"}', 'Frontend', 'headings', 'List h1 to h6 in document order.'))
    lm = info['lm']; lp = []
    if lm['main'] != 1: lp.append(f'main landmarks: {lm["main"]}')
    if lm['footer'] < 1: lp.append('no footer/contentinfo')
    if lm['header'] < 1: lp.append('no header/banner')
    R.append(Result(A, 'Landmarks', 'PASS' if not lp else 'FAIL', f'{lm}; problems: {lp or "none"}', 'Frontend', 'page structure', 'Count main, header, footer, nav.'))
    R.append(Result(A, 'Language attribute (English page)', 'PASS' if info['lang'].lower().startswith('en') else 'FAIL', f'html lang={info["lang"]!r}, dir={info["dir"]!r}, title={info["title"]!r}', 'Frontend', '<html>', 'Read the html element.'))
    for cv in info['canv']:
        if not (cv['label'] or cv['hidden'] == 'true' or cv['role']):
            R.append(Result(A, 'Canvas has an accessible name or is hidden', 'WARN', f'canvas without aria-label, role or aria-hidden: {cv}. Decorative canvases (for example #cr-dots) should carry aria-hidden="true"; the 3D canvas needs the aria text from data-aria.', 'Frontend', 'canvas elements', 'Inspect canvas elements.'))
    c.close()

    # Arabic review copy
    pages = review_pages or []
    for rp in pages:
        c = b.new_context(viewport={'width': 1440, 'height': 900}); p = c.new_page()
        p.goto(rp); p.wait_for_timeout(1500)
        li = p.evaluate("({lang:document.documentElement.lang,dir:document.documentElement.dir,ar:(document.body.innerText.match(/[\\u0600-\\u06FF]/g)||[]).length})")
        ok = li['lang'].startswith('ar') and li['dir'] == 'rtl' and li['ar'] > 20
        R.append(Result(A, f'Arabic review page lang and dir ({os.path.basename(rp)})', 'PASS' if ok else 'FAIL', str(li), 'Frontend', 'review/', 'Open the review page.'))
        c.close()
    if not pages:
        R.append(Result(A, 'Arabic review copy: lang="ar" dir="rtl"', 'NA', 'No review page found at the target (site/review/ does not exist yet).'))
    return R
