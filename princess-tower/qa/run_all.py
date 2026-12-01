#!/usr/bin/env python3
"""Run every QA check against a target and write a report.

usage: python3 qa/run_all.py [target] [--out qa/REPORT.md] [--skip-perf] [--title TEXT]
target: path to an index.html (or its folder) or an http(s) URL. Default: site/index.html
"""
import sys, os, json, glob, time, argparse, datetime, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from qalib import Target, Result, CHROME, ARGS, QA
import checks_func, checks_perf, checks_a11y, checks_content, checks_security, checks_3d

DEFAULT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'index.html')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('target', nargs='?', default=DEFAULT)
    ap.add_argument('--out', default=os.path.join(QA, 'REPORT.md'))
    ap.add_argument('--skip-perf', action='store_true')
    ap.add_argument('--title', default='QA report')
    ap.add_argument('--note', default='')
    a = ap.parse_args()
    tgt = Target(a.target)
    if not hasattr(tgt, "origin"): tgt.origin = "http://"
    root = tgt.root
    results, perf_table = [], []
    t0 = time.time()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=ARGS)

        def guard(name, fn):
            try:
                return fn()
            except Exception as e:
                tb = traceback.format_exc().splitlines()[-3:]
                results.append(Result('Harness', f'{name} crashed', 'FAIL', ' | '.join(tb), 'QA', 'qa/' + name))
                return []
        results += guard('checks_func', lambda: checks_func.run(b, tgt))
        if not a.skip_perf:
            r = guard('checks_perf', lambda: checks_perf.run(b, tgt))
            if r:
                results += r[0]; perf_table = r[1]
        top = os.path.dirname(root) if root and os.path.basename(root).startswith('dist-') else root
        rp = sorted(glob.glob(os.path.join(root or '', 'review', 'ar*.html')) or glob.glob(os.path.join(top or '', 'review', 'ar*.html')))
        rp = ['file://' + p for p in rp]
        results += guard('checks_a11y', lambda: checks_a11y.run(b, tgt, rp))
        results += guard('checks_content', lambda: checks_content.run(b, tgt, root))
        results += guard('checks_security', lambda: checks_security.run(b, tgt, root))
        results += guard('checks_3d', lambda: checks_3d.run(b, tgt, top or root, pw))
        b.close()
    tgt.stop()
    write_report(a, results, perf_table, time.time() - t0)
    c = {s: sum(1 for r in results if r.status == s) for s in ('PASS', 'FAIL', 'WARN', 'NA')}
    print(a.out, c)


def write_report(a, results, perf_table, secs):
    L = [f'# {a.title}', '', f'Target: `{a.target}`  ', f'Run: {datetime.datetime.now().strftime("%Y-%m-%d %H:%M")} (took {secs:.0f} s). Chrome headless with software rendering, so timing is indicative only.', '']
    areas = []
    for r in results:
        if r.area not in areas: areas.append(r.area)
    if a.note: L += [a.note, '']
    L += ['## Summary', '', '| Area | Pass | Fail | Warn | Not tested |', '| --- | --- | --- | --- | --- |']
    for ar in areas:
        rs = [r for r in results if r.area == ar]
        L.append(f'| {ar} | ' + ' | '.join(str(sum(1 for r in rs if r.status == s)) for s in ('PASS', 'FAIL', 'WARN', 'NA')) + ' |')
    tot = {s: sum(1 for r in results if r.status == s) for s in ('PASS', 'FAIL', 'WARN', 'NA')}
    L += [f'| **Total** | {tot["PASS"]} | {tot["FAIL"]} | {tot["WARN"]} | {tot["NA"]} |', '']
    L += ['## All checks', '', '| # | Area | Check | Result | Evidence |', '| --- | --- | --- | --- | --- |']
    for i, r in enumerate(results, 1):
        ev = (r.evidence or '').replace('|', '/').replace('\n', ' ')
        if len(ev) > 420: ev = ev[:417] + '...'
        L.append(f'| {i} | {r.area} | {r.name} | {r.status} | {ev} |')
    if perf_table:
        L += ['', '## Frame times during the intro', '', 'Software rendering in headless Chrome, 15.5 s capture from page load. Indicative only. A real-phone test is still needed.', '',
              '| Case | CPU throttle | Frames | Median ms | p95 ms | Worst ms | Over 50 ms | Transferred KB | Images KB |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |']
        for (lab, thr, n, med, p95, worst, over, total, img) in perf_table:
            L.append(f'| {lab} | {thr}x | {n} | {med:.1f} | {p95:.1f} | {worst:.1f} | {over} | ' + (f'{total/1024:.0f} | {img/1024:.0f} |' if total else '- | - |'))
    vf = json.load(open(os.path.join(QA, 'facts_verified.json')))
    L += ['', '## Content truth: fact by fact', '', f'Opened with WebFetch on {vf["checked"]}. Status is what QA saw on the source pages, not what the site claims.', '',
          '| Fact | Status | What the sources say | URLs |', '| --- | --- | --- | --- |']
    for k, v in vf['facts'].items():
        L.append(f'| {k} | {v["status"]} | {v["note"].replace("|", "/")} | ' + ' ; '.join(v['urls']) + ' |')
    bugs = [r for r in results if r.status in ('FAIL', 'WARN')]
    L += ['', '## Bug list', '']
    if not bugs: L.append('No failures or warnings.')
    order = {'FAIL': 0, 'WARN': 1}
    for i, r in enumerate(sorted(bugs, key=lambda r: order[r.status]), 1):
        L += [f'### B{i:02d} [{r.status}] {r.name}', f'- Owner: {r.owner or "unassigned"}', f'- Where: {r.where or "n/a"}',
              f'- Steps: {r.steps or "see check name"}', f'- Evidence: {r.evidence}', f'- Screenshot: {("qa/" + r.shot) if r.shot else "none"}', '']
    nt = [r for r in results if r.status == 'NA']
    L += ['## Not tested', '']
    L += [f'- {r.name}: {r.evidence}' for r in nt] or ['- nothing']
    open(a.out, 'w').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    main()
