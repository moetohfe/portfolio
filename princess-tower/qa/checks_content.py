"""Content truth: facts.json against qa/facts_verified.json, numbers and banned claims in visible text, labels."""
import os, re, json
from qalib import Result, QA

A = 'Content'
VERIFIED = json.load(open(os.path.join(QA, 'facts_verified.json')))
ALLOWED_NUM = set(VERIFIED['allowed_numbers'])
ALLOWED_NUM |= {'679', '826', '1534', '775', '774', '711', '25.089', '55.147', '2026', '25.088713', '55.146679', '3'}
BANNED = [
    (r'\b(AED|USD|dirham|price[sd]?|pricing|from \$|\$\s?\d|per month|payment plan|ROI|yield)\b', 'price or money'),
    (r'\b(for sale|for rent|to let|available|availability|book (a )?(viewing|now)|enquir|inquir|contact (us|sales)|register your interest|call (us|now)|whatsapp)\b', 'listing, availability or enquiry'),
    (r'\b(floor ?plans?|\d[- ]?bed(room)?s?|studio apartment|penthouse|duplex|sq\.? ?ft|square feet)\b', 'floor plan or unit type'),
    (r'\b(amenit(y|ies)|gym|swimming pool|spa\b|sauna|concierge|parking|sky ?lounge|jacuzzi|playground|facilities)\b', 'facility claim'),
    (r'\b(iconic|stunning|breathtaking|world-class|world class|unparalleled|unrivalled|unrivaled|luxur(y|ious)|prestigious|exclusive|state-of-the-art|landmark|masterpiece|majestic|magnificent|dream|ultimate|premier|best-in|must-see|symbol of)\b', 'marketing superlative'),
    (r'\b(tallest|highest|largest|biggest|record-(setting|breaking)|world.s (first|only))\b', 'superlative (check it is in the plan)'),
    (r'[—–]', 'em or en dash'),
]
SUPER_OK = ['tallest all-residential', 'tallest residential building in the world', 'no prices', 'tallest all-residential building in the world', 'highest occupied floor', 'the tallest of a group of towers', 'the tallest of a group']


def visible_text(pg):
    return pg.evaluate('''()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,noscript,template').forEach(e=>e.remove());
        const out=[];const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);while(w.nextNode())out.push(w.currentNode.textContent);return out.join(' ').replace(/\\s+/g,' ').trim()}''')


def run(b, tgt, root):
    R = []
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); pg.goto(tgt.url); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
    for i in range(12):
        pg.evaluate(f'window.scrollTo(0, document.documentElement.scrollHeight*{i/11})'); pg.wait_for_timeout(350)
    pg.wait_for_timeout(2500)
    text = visible_text(pg)
    data = pg.evaluate('''()=>({figs:[...document.querySelectorAll('#photographs figure, figure')].map(f=>({imgs:[...f.querySelectorAll('img')].map(i=>(i.getAttribute('src')||'').split('/').pop()),text:f.textContent.replace(/\\s+/g,' ').trim()})),
        footer:(document.querySelector('footer')||{innerText:''}).innerText.replace(/\\s+/g,' ').trim(),
        imgs:[...document.images].map(i=>({src:(i.currentSrc||i.src).split('/').pop(),alt:i.alt}))})''')
    pg.screenshot(path=os.path.join(QA, 'shots', 'content-top.png'))
    ctx.close()

    # facts.json
    fpath = os.path.join(root or '', 'data', 'facts.json') if root else None
    facts = None
    if fpath and os.path.exists(fpath):
        facts = json.load(open(fpath))
        flat = json.dumps(facts)
        nosrc = []
        items = facts if isinstance(facts, list) else facts.get('facts', facts)
        it = items.values() if isinstance(items, dict) else items
        for f in it:
            if isinstance(f, dict) and not any(k in f for k in ('source', 'sources', 'url', 'source_url')):
                nosrc.append(str(f)[:80])
        R.append(Result(A, 'facts.json: every fact has a source URL', 'PASS' if not nosrc else 'FAIL', f'{len(flat)} bytes; entries without source: {nosrc or "none"}', 'Frontend', 'data/facts.json', 'Open the file.'))
        for f in (items.values() if isinstance(items, dict) else items):
            if isinstance(f, dict) and 'Skyscraper Museum' in str(f.get('source', '')):
                v = str(f.get('value', ''))
                if 'LLC' in v or 'Office' in v:
                    R.append(Result(A, f'Source attribution: {f.get("label")} credited to the Skyscraper Museum', 'FAIL',
                                    f'facts.json credits "{v}" to the Skyscraper Museum, but the Museum page reads "Eng. Adnan Saffarini" and "Tameer Holding Investment Gemstone Development". The wording "Office" and "LLC" comes from the KONE reference page. Credit KONE or use the Museum wording.',
                                    'Frontend', 'data/facts.json ids architect and developer', 'Open skyscraper.org/supertall/building/princess-tower/ and compare.'))
        # compare to verified table
        for k, v in VERIFIED['facts'].items():
            if not v['match']: continue
            hit = any(str(tok) in flat for tok in v['match'])
            R.append(Result(A, f'Fact on site: {k}', ('PASS' if hit else 'WARN'),
                            f'verification: {v["status"]} ({v["note"]}); present in facts.json: {hit}; sources: {", ".join(v["urls"])}', 'Frontend' if not hit else '', 'data/facts.json'))
    else:
        R.append(Result(A, 'facts.json exists', 'NA', 'No data/facts.json at this target. Visible text is checked instead.'))

    # visible-text numbers
    nums = set(re.findall(r'(?<![\w.])\d[\d,]*(?:\.\d+)?', text))
    unknown = sorted(n for n in nums if n.replace(',', '') not in ALLOWED_NUM and len(n.replace(',', '')) >= 2)
    R.append(Result(A, 'Every number on the page is in the fact table', 'PASS' if not unknown else 'FAIL',
                    f'numbers found: {sorted(nums)}; not in fact table: {unknown or "none"}', 'Frontend', 'visible text', 'Extract numbers from body text, compare with PLAN.md section 2.'))

    # banned claims
    hits = []
    low = text
    for pat, label in BANNED:
        for m in re.finditer(pat, low, re.I):
            ctxs = low[max(0, m.start() - 40): m.end() + 40]
            if any(ok in low[max(0, m.start() - 30): m.end() + 60].lower() for ok in SUPER_OK):
                continue
            hits.append(f'{label}: "{m.group(0)}" in "...{ctxs}..."')
    R.append(Result(A, 'No prices, availability, floor plans, facilities, superlatives or dashes', 'PASS' if not hits else 'FAIL',
                    f'{len(hits)} hit(s). ' + ' || '.join(hits[:8]) if hits else 'No matches on prices, listing words, floor plans, facilities, marketing superlatives, em or en dashes.',
                    'Frontend', 'visible text and i18n/en.json', 'Search visible text with the QA pattern list in qa/checks_content.py.'))

    # labels
    figs = data['figs']
    names = ['night', 'marina', 'crown', 'entrance', 'aerial', 'interior']
    for n in names:
        f = [x for x in figs if (n + '.webp') in x['imgs']]
        f = sorted(f, key=lambda x: 0 if re.search(r'photograph|illustrative', x['text'], re.I) else 1)
        if not f:
            R.append(Result(A, f'Photo {n}: figure with label and credit', 'NA' if len(figs) == 0 else 'FAIL', 'Not found in a <figure> on the page.' + (' No figures at all at this target.' if not figs else ''), 'Frontend', 'gallery', 'Look for the photo in the gallery.'))
            continue
        t = f[0]['text']
        want = 'Illustrative' if n == 'interior' else 'Photograph'
        ok = want.lower() in t.lower() and ('photographer not stated' in t.lower() or 'not stated' in t.lower())
        if n == 'interior' and 'not confirmed' not in (t + ' ' + text).lower():
            R.append(Result(A, 'Interior photo says it is not confirmed to be inside Princess Tower', 'FAIL', f'figure text: {t[:160]!r}; no "not confirmed" wording found anywhere on the page.', 'Frontend', 'gallery caption', 'Read the interior caption.'))
        elif n == 'interior' and 'not confirmed' not in t.lower():
            R.append(Result(A, 'Interior caption itself carries the "not confirmed" note', 'WARN', f'Caption reads {t[:120]!r}. The note exists elsewhere on the page but is not on the image caption, so a shared screenshot of the plate loses it. PLAN.md caption basis: Not confirmed to be inside Princess Tower.', 'Frontend', 'gallery caption', 'Read the interior caption.'))
        wrong = ('Photograph' in t and n == 'interior' and 'Illustrative' not in t)
        R.append(Result(A, f'Photo {n}: label "{want}", caption, "photographer not stated"', 'PASS' if ok and not wrong else 'FAIL', f'figure text: {t[:160]!r}', 'Frontend', 'gallery', 'Read the figure caption.'))
    if not figs:
        R.append(Result(A, 'Intro photographs carry a Photograph label', 'WARN' if 'Photograph' in ' '.join(i['alt'] for i in data['imgs']) else 'FAIL',
                        'No figures. Alt text of intro photos: ' + '; '.join(f"{i['src']}:{i['alt'][:50]!r}" for i in data['imgs'] if i['alt']), 'Frontend', 'intro', 'Read alt text.'))
    if 'MOHAMED' in text.upper() and 'MOHAMMAD' not in text.upper():
        R.append(Result(A, 'Creator name spelling matches the owner', 'WARN', 'The creator section reads "MOHAMMAD TOHFE". PLAN.md names the owner as "Mohammad Tohfe". Confirm the spelling with the owner before publishing.', 'Frontend / owner', '#creator, i18n creator.* strings', 'Read the last section of the page.'))
    # footer independence note
    ft = data['footer'].lower()
    ok = bool(ft) and 'independent' in ft and ('not affiliated' in ft or 'not connected' in ft or 'unaffiliated' in ft)
    R.append(Result(A, "Footer states the site is independent and not affiliated", 'PASS' if ok else 'FAIL', f'footer text: {data["footer"][:200]!r}' if ft else 'No footer element on the page.', 'Frontend', 'footer', 'Read the footer.'))
    # model label
    has = 'illustrative 3d reconstruction' in text.lower() and 'approximate' in text.lower()
    R.append(Result(A, 'Model label text present in page', 'PASS' if has else ('NA' if not os.path.isdir(os.path.join(root or '', 'model')) or not os.listdir(os.path.join(root or '', 'model', 'vendor') if os.path.isdir(os.path.join(root or '', 'model', 'vendor')) else []) else 'FAIL'),
                    'Text "Illustrative 3D reconstruction. Approximate." ' + ('found.' if has else 'not found in page text.'), 'Frontend', '3D section', 'Search page text.'))
    # unverified claim sentences: report sentences not matched by any known phrase (informational)
    return R
