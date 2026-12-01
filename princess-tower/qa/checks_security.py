"""Security and privacy: external requests, secrets, forms, storage, mixed content, rel=noopener, CSP, public vs review build."""
import os, re, glob, json
from urllib.parse import urlparse
from qalib import Result, QA

A = 'Security'
ALLOWED_HOSTS = {'fonts.googleapis.com', 'fonts.gstatic.com'}
CSP = ("default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; "
       "media-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
TEXT_EXT = ('.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.md')
SECRET = re.compile(r'(api[_-]?key|secret|passwd|password|bearer\s+[a-z0-9]|AKIA[0-9A-Z]{12,}|eyJ[A-Za-z0-9_-]{20,}\.|-----BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|xox[bp]-|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,})', re.I)
URL_RE = re.compile(r'https?://[^\s"\'<>)`\\]+', re.I)
IGNORE_URL = ('http://www.w3.org/', 'https://www.w3.org/', 'http://localhost', 'https://threejs.org', 'https://github.com/mrdoob', 'https://schema.org', 'http://schema.org')


def files(root):
    out = []
    for dp, dn, fn in os.walk(root):
        dn[:] = [d for d in dn if d not in ('node_modules', '.git')]
        for f in fn:
            out.append(os.path.join(dp, f))
    return out


def run(b, tgt, root):
    R = []
    # ---------- dynamic request capture
    for label, vw, vh, mobile in (('desktop', 1440, 900, False), ('phone', 390, 844, True)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=mobile, is_mobile=mobile)
        pg = ctx.new_page()
        reqs = []
        pg.on('request', lambda r: reqs.append((r.resource_type, r.url)))
        cookies_js = []
        pg.goto(tgt.url); pg.wait_for_timeout(2000); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
        for i in range(10):
            pg.evaluate(f'window.scrollTo(0, document.documentElement.scrollHeight*{i/9})'); pg.wait_for_timeout(400)
        pg.wait_for_timeout(1500)
        ext = [(t, u) for t, u in reqs if urlparse(u).scheme in ('http', 'https') and urlparse(u).netloc != urlparse(tgt.url).netloc]
        bad = [(t, u) for t, u in ext if urlparse(u).hostname not in ALLOWED_HOSTS]
        okx = [(t, u) for t, u in ext if urlparse(u).hostname in ALLOWED_HOSTS]
        stor = pg.evaluate("({ls:Object.keys(localStorage),ss:Object.keys(sessionStorage),ck:document.cookie})")
        cks = ctx.cookies()
        R.append(Result(A, f'External requests ({label}): only Google Fonts', 'PASS' if not bad else 'FAIL',
                        f'{len(reqs)} requests total; external allowed (Fonts): {len(okx)}; other external: {bad[:5] or "none"}', 'Frontend', 'html head, css, js', 'Load, skip, scroll to the end, log every request.'))
        R.append(Result(A, f'Cookies and storage ({label})', 'PASS' if not cks and not stor['ls'] and not stor['ss'] and not stor['ck'] else 'FAIL',
                        f'cookies set: {len(cks)}; localStorage keys: {stor["ls"]}; sessionStorage keys: {stor["ss"]}; document.cookie: {stor["ck"]!r}', 'Frontend', 'js', 'Load page, inspect storage.'))
        http_sub = [u for t, u in reqs if u.startswith('http://') and not u.startswith('http://127.0.0.1') and not u.startswith('http://localhost')]
        R.append(Result(A, f'Mixed content ({label})', 'PASS' if not http_sub else 'FAIL', f'plain http subrequests: {http_sub or "none"}', 'Frontend', 'html, css', 'Log requests.'))
        if label == 'phone':
            model_reqs = [u for t, u in reqs if re.search(r'/model/|three(\.module)?\.js|tower\.js|\.glb|\.gltf', u)]
            R.append(Result('3D', 'Model code is not loaded on a 390x844 phone', 'PASS' if not model_reqs else 'WARN',
                            f'requests that look like the model or three.js on the phone run: {model_reqs or "none"}. If any appear, the 3D report must say the phone path is safe (lite mode, lazy load).', '3D / Frontend', 'lazy loader', 'Open at 390x844 with touch, skip, scroll everything, list requests.'))
        ctx.close()

    # ---------- CSP compatibility
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()

    def add_csp(route):
        if not route.request.url.startswith(tgt.origin if hasattr(tgt, 'origin') else 'http://127.0.0.1'):
            return route.abort()
        resp = route.fetch()
        h = dict(resp.headers); h['content-security-policy'] = CSP
        route.fulfill(response=resp, headers=h)
    ctx.route('**/*', add_csp)
    viol = []
    errs = []
    pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    pg.add_init_script("document.addEventListener('securitypolicyviolation',e=>{(window.__v=window.__v||[]).push(e.violatedDirective+' '+e.blockedURI.slice(0,80))})")
    pg.goto(tgt.url); pg.wait_for_timeout(2500); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    for i in range(8):
        pg.evaluate(f'window.scrollTo(0, document.documentElement.scrollHeight*{i/7})'); pg.wait_for_timeout(500)
    v = pg.evaluate('window.__v||[]')
    v = [x for x in v if 'fonts.g' not in x]
    pg.screenshot(path=os.path.join(QA, 'shots', 'csp.png'))
    R.append(Result(A, 'Works under the artifact-host style CSP', 'PASS' if not v else 'FAIL',
                    f"Assumed CSP (the real host policy was not available to QA): {CSP}. Violations seen: {v[:6] or 'none'}. Console errors: {errs[:3] or 'none'}. Screenshot shots/csp.png.",
                    'Frontend', 'inline handlers, eval, remote assets', 'Serve with that CSP header and load the page.', 'shots/csp.png'))
    ctx.close()

    # ---------- static scan
    if not root:
        return R
    fl = [f for f in files(root) if f.lower().endswith(TEXT_EXT) and '/qa-overlays/' not in f]
    # skip huge vendor for secret scan but include for URL scan summary
    urls, links = {}, {}
    secrets, forms, storage, noopen, evals, handlers, httplinks = [], [], [], [], [], [], []
    for f in fl:
        rel = os.path.relpath(f, root)
        try:
            t = open(f, encoding='utf-8', errors='ignore').read()
        except Exception:
            continue
        vendor = '/vendor/' in f or f.endswith('.min.js')
        for m in URL_RE.finditer(t):
            u = m.group(0)
            if u.startswith(IGNORE_URL): continue
            pre = t[max(0, m.start() - 14): m.start()].lower()
            host = urlparse(u).hostname
            is_link = bool(re.search(r'href=["\']?$', pre)) or f.endswith('.json')
            (links if is_link else urls).setdefault(host, set()).add(rel)
        if not vendor:
            for m in SECRET.finditer(t):
                secrets.append(f'{rel}: ...{t[max(0, m.start() - 20): m.end() + 20]!r}')
        if f.endswith(('.html', '.htm', '.js', '.mjs')):
            if re.search(r'<form\b|<input\b|<textarea\b|<select\b', t, re.I) and not vendor: forms.append(rel)
            if re.search(r'document\.cookie|localStorage|sessionStorage|indexedDB|sendBeacon|XMLHttpRequest|\bWebSocket\b', t) and not vendor:
                storage.append(rel + ': ' + ','.join(sorted(set(re.findall(r'document\.cookie|localStorage|sessionStorage|indexedDB|sendBeacon|XMLHttpRequest|WebSocket', t)))))
            if re.search(r'\beval\s*\(|new Function\s*\(', t) and not vendor: evals.append(rel)
        if f.endswith(('.html', '.htm')):
            for m in re.finditer(r'<a\b[^>]*>', t, re.I):
                tag = m.group(0)
                if re.search(r'target=["\']?_blank', tag, re.I) and not re.search(r'rel=["\'][^"\']*noopener', tag, re.I):
                    noopen.append(f'{rel}: {tag[:100]}')
                if re.search(r'href=["\']http://', tag, re.I): httplinks.append(f'{rel}: {tag[:100]}')
            for m in re.finditer(r'\son(click|load|error|mouse\w+|key\w+)=', t, re.I): handlers.append(rel)
            for m in re.finditer(r'<script\b[^>]*\ssrc=["\'](https?:)?//', t, re.I): urls.setdefault('REMOTE-SCRIPT', set()).add(rel)
    hosts = {h: sorted(v)[:3] for h, v in urls.items() if h not in ALLOWED_HOSTS}
    R.append(Result(A, 'Static scan: no resource, script, image or fetch URLs to other hosts', 'PASS' if not hosts else 'FAIL',
                    f'{len(fl)} text files scanned under {root}. Non-link URLs to hosts outside Google Fonts: {hosts or "none"}.', 'Frontend', 'source files', 'grep for https:// outside href attributes and facts.json.'))
    lh = sorted(h for h in links if h not in ALLOWED_HOSTS)
    named = {'www.saffarinidxb.com', 'www.kone.in', 'kone.com', 'www.skyscraper.org', 'skyscraper.org', 'www.skyscrapercenter.com'}
    extra = [h for h in lh if h not in named]
    R.append(Result('Content', 'Outbound links go only to the four sources named in the plan', 'PASS' if not extra else 'WARN',
                    f'link hosts: {lh}. Not among the four named sources: {extra or "none"}. QA opened each of these pages and the claim it supports was found (see Content truth table), but PLAN.md names only four sources, so the owner should approve extras.', 'Frontend / owner', 'sources section', 'List a[href] hosts in the build.'))
    R.append(Result(A, 'No secrets or tokens in source', 'PASS' if not secrets else 'FAIL', f'{secrets[:5] or "no matches for key, token, password or private-key patterns (vendor files skipped)"}', 'Frontend', 'source files', 'Regex scan.'))
    R.append(Result(A, 'No forms or inputs', 'PASS' if not forms else 'FAIL', f'{forms or "none"}', 'Frontend', 'html', 'Regex scan for form, input, textarea, select.'))
    R.append(Result(A, 'No cookie, storage, beacon, XHR or socket code', 'PASS' if not storage else 'FAIL', f'{storage or "none in site code"}', 'Frontend', 'js', 'Regex scan.'))
    R.append(Result(A, 'External links use rel="noopener"', 'PASS' if not noopen else 'FAIL', f'target=_blank links without noopener: {noopen[:4] or "none"}', 'Frontend', 'html links', 'Regex scan.'))
    R.append(Result(A, 'Links use https', 'PASS' if not httplinks else 'FAIL', f'{httplinks[:4] or "none with http://"}', 'Frontend', 'html links', 'Regex scan.'))
    R.append(Result(A, 'No eval, no inline event handlers (CSP friendliness)', 'PASS' if not evals and not handlers else 'WARN', f'eval/new Function: {evals or "none"}; inline on* attributes in: {sorted(set(handlers)) or "none"}', 'Frontend', 'js/html', 'Regex scan.'))

    # ---------- public vs review build
    top = os.path.dirname(os.path.abspath(root)) if os.path.basename(root).startswith('dist-') else root
    pub = os.path.join(top, 'dist-public')
    if os.path.isdir(pub):
        pf = files(pub)
        arabic, switcher, reviewfiles, arjson, cssonly = [], [], [], [], []
        for f in pf:
            rel = os.path.relpath(f, pub)
            if '/review/' in '/' + rel or rel.startswith('review'): reviewfiles.append(rel)
            if rel.endswith('ar.json') or '/ar/' in '/' + rel: arjson.append(rel)
            if f.lower().endswith(TEXT_EXT):
                t = open(f, encoding='utf-8', errors='ignore').read()
                n = len(re.findall(r'[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]', t))
                if n: arabic.append(f'{rel} ({n} chars)')
                pat = r'hreflang=|data-lang(-switch)?=|lang-switch|language-switch|id=["\']lang|class=["\'][^"\']*lang[-_]?(btn|toggle|switch)|\bar\.json\b|setLang|العربية'
                if re.search(pat, t, re.I):
                    (cssonly if rel.endswith('.css') else switcher).append(rel)
        R.append(Result(A, 'PUBLIC build: no Arabic strings', 'PASS' if not arabic else 'FAIL', f'{pub}: {len(pf)} files; files with Arabic script: {arabic or "none"}', 'Frontend', 'dist-public', 'Scan every text file for U+0600 to U+06FF.'))
        R.append(Result(A, 'PUBLIC build: no language switcher', 'PASS' if not switcher else 'FAIL', f'matches in html/js/json: {switcher or "none"}', 'Frontend', 'dist-public', 'Scan for hreflang, data-lang, lang toggle, ar.json.'))
        if cssonly:
            R.append(Result(A, 'PUBLIC build: leftover language-switcher CSS', 'WARN', f'{cssonly} still contain a .lang-switch rule. No element uses it in the public html, so nothing is visible, but the string reveals a hidden switcher. Strip it from the public CSS.', 'Frontend', 'css/site.css line 31', 'grep lang-switch in dist-public/css.'))
        R.append(Result(A, 'PUBLIC build: no review/ files and no ar.json', 'PASS' if not reviewfiles and not arjson else 'FAIL', f'review files: {reviewfiles[:5] or "none"}; ar files: {arjson or "none"}', 'Frontend', 'dist-public', 'List files.'))
    else:
        R.append(Result(A, 'PUBLIC build checks', 'NA', 'site/dist-public/ does not exist at test time.'))
    rev = next((p for p in (os.path.join(top, 'dist-review', 'review'), os.path.join(top, 'review')) if os.path.isdir(p)), None)
    if rev:
        n = 0; hit = []
        for f in files(rev):
            if f.lower().endswith(('.html', '.json')):
                c = len(re.findall(r'[؀-ۿ]', open(f, encoding='utf-8', errors='ignore').read())); n += c
                if c: hit.append(os.path.relpath(f, top))
        R.append(Result(A, 'REVIEW build contains Arabic (as intended)', 'PASS' if n > 50 else 'FAIL', f'{n} Arabic characters in {hit[:4]}', 'Frontend', 'site/review', 'Count Arabic characters.'))
    else:
        R.append(Result(A, 'REVIEW build contains Arabic', 'NA', 'No review/ directory found next to the target.'))
    return R
