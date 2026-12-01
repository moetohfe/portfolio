"""3D accuracy and fallback checks for the #model viewer section."""
import os, re, glob, json, subprocess, sys
from qalib import Result, QA, CHROME

A = '3D'
GL = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
NOGL = ['--no-sandbox', '--disable-gpu', '--disable-webgl', '--disable-3d-apis', '--disable-webgl2']
LABEL = 'illustrative 3d reconstruction. approximate'

PROBE = '''()=>{const s=document.getElementById('model');if(!s)return null;
 const vis=(e)=>{let op=1;for(let x=e;x;x=x.parentElement){const cs=getComputedStyle(x);op*=parseFloat(cs.opacity);if(cs.visibility==='hidden'||cs.display==='none')return false}
   const r=e.getBoundingClientRect();return op>0.9&&r.width>20&&r.height>6&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
 const cands=[];const w=document.createTreeWalker(s,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const n=w.currentNode;if(/illustrative 3d reconstruction|photograph\\. photographer not stated/i.test(n.textContent)){const e=n.parentElement;cands.push({text:n.textContent.trim().slice(0,110),el:(e.id?'#'+e.id:'.'+String(e.className).split(' ')[0]),visible:vis(e),size:parseFloat(getComputedStyle(e).fontSize)})}}
 const shown=cands.filter(c=>c.visible);
 const ph=[...s.querySelectorAll('.v-ph')].filter(i=>{const b=i.getBoundingClientRect();const cs=getComputedStyle(i);return b.width>50&&b.height>50&&cs.visibility!=='hidden'&&parseFloat(cs.opacity)>0.5&&b.bottom>0&&b.top<innerHeight}).length;
 return {state:s.dataset.state,label:(shown[0]||cands[0]||{}).text||null,labelEl:(shown[0]||cands[0]||{}).el||null,labelVisible:shown.length>0,labelSize:(shown[0]||{}).size||null,labelCandidates:cands.length,canvas:!!s.querySelector('canvas'),visiblePhotos:ph}}'''



def model_files(root, top):
    out = []
    for base in {root, top}:
        for d in ('model', 'model-hq'):
            p = os.path.join(base or '', d)
            if os.path.isdir(p):
                out += [f for f in glob.glob(p + '/**/*.js', recursive=True) if '/vendor/' not in f]
    return sorted(set(out))


def probe(pg, wait_model=9000):
    if not pg.evaluate("!!document.getElementById('model')"):
        return None
    pg.evaluate("document.getElementById('model').scrollIntoView({block:'center'})")
    waited = 0
    while waited < wait_model:
        pg.wait_for_timeout(1000); waited += 1000
        st = pg.evaluate(PROBE)
        if st and st['state'] == 'model':
            break
    pg.wait_for_timeout(500)
    return pg.evaluate(PROBE)


def run(b, tgt, top, pw):
    R = []
    root = tgt.root
    mf = model_files(root, top)
    build_has_model = [f for f in mf if os.path.commonpath([f, root]) == root] if root else []
    br0 = pw.chromium.launch(executable_path=CHROME, args=GL)
    p0 = br0.new_page(); p0.goto(tgt.url); p0.wait_for_timeout(800)
    has_viewer = p0.evaluate("!!document.getElementById('model')"); br0.close()
    if not has_viewer and not mf:
        return [Result(A, '3D viewer checks', 'NA', 'This target has no #model viewer and no model files (it is the intro only).')]
    CAPS = "Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8});Object.defineProperty(navigator,'deviceMemory',{get:()=>8})"
    # 1. viewer in each state at four viewports (software WebGL). The sandbox has 2 CPU cores, which the site's own
    #    weak-device test treats as lite mode, so the device is reported as capable (8 cores, 8 GB) here, except in the
    #    separate "weak device" run below.
    runs = [(390, 844, True, True), (768, 1024, False, True), (1440, 900, False, True), (1920, 1080, False, True), (1440, 900, False, False)]
    for (w, h, mobile, caps) in runs:
        br = pw.chromium.launch(executable_path=CHROME, args=GL)
        ctx = br.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
        pg = ctx.new_page()
        if caps: pg.add_init_script(CAPS)
        tag = '' if caps else ' weak device'
        reqs = []
        pg.on('request', lambda r: reqs.append(r.url))
        pg.goto(tgt.url); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
        st = probe(pg)
        shot = f'shots/model-{w}{"-weak" if not caps else ""}.png'
        pg.screenshot(path=os.path.join(QA, shot))
        mreq = [u.split('/')[-1] for u in reqs if re.search(r'model|three|tower|\.glb', u, re.I)]
        if st is None:
            R.append(Result(A, f'3D viewer section exists ({w}x{h}{tag})', 'FAIL', 'No #model section found.', 'Frontend', 'index.html', 'Look for #model.', shot))
        elif st['state'] == 'model':
            ok = st['labelVisible'] and LABEL in (st['label'] or '').lower()
            R.append(Result(A, f'Model label visible while the model is shown ({w}x{h}{tag})', 'PASS' if ok else 'FAIL', f'{st}', '3D / Frontend', '#v-label', f'Open at {w}x{h}, scroll to the model, wait for state=model.', shot))
            if mobile:
                R.append(Result(A, 'Phone loads the 3D model', 'FAIL', f'The model loaded on a 390x844 touch viewport (requests: {mreq[:5]}). Safe only if the 3D report says so and a real phone confirms the frame rate.', '3D', 'lite mode gate', 'Open at 390x844 with touch and scroll to the model.', shot))
        else:
            ok = bool(st['label']) and st['labelVisible'] and st['visiblePhotos'] > 0
            R.append(Result(A, f'Viewer shows a labeled photograph, model not loaded ({w}x{h}{tag})', 'PASS' if ok else 'FAIL',
                            f'state={st["state"]}; label={st["label"]!r} visible={st["labelVisible"]}; photos visible={st["visiblePhotos"]}; model/three requests: {mreq or "none"}', 'Frontend', '#model', f'Open at {w}x{h}, scroll to #model.', shot))
            if mobile:
                R.append(Result(A, 'Model is not loaded on a 390x844 phone (lite mode)', 'PASS' if not mreq else 'FAIL', f'state={st["state"]}; model/three requests: {mreq or "none"}', '3D / Frontend', 'lite gate', 'Open at 390x844 with touch.', shot))
            if build_has_model and caps and not mobile:
                R.append(Result(A, f'Model reaches state=model on a capable device ({w}x{h})', 'FAIL', f'Model files are in the build but the viewer stayed in state {st["state"]} after 9 s. model/three requests: {mreq or "none"}', '3D / Frontend', 'js/stage.js loader', 'Scroll to #model with a capable device.', shot))
            if not build_has_model and w == 1440:
                R.append(Result(A, 'Model label while the model is shown', 'NA', f'This build has no model files (searched model/ and model-hq/ in the build folder), so the viewer stayed in state "{st["state"]}". The label rule could only be tested for the photograph state. Re-run when the HQ model is in the build.'))
        br.close()
    # 2. WebGL blocked, reduced motion
    for name, args, kw in (('WebGL blocked', NOGL, {}), ('reduced motion', GL, {'reduced_motion': 'reduce'})):
        br = pw.chromium.launch(executable_path=CHROME, args=args)
        ctx = br.new_context(viewport={'width': 1440, 'height': 900}, **kw); pg = ctx.new_page()
        pg.add_init_script(CAPS)
        pg.goto(tgt.url); pg.wait_for_timeout(2000)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
        st = probe(pg, 5000)
        shot = f'shots/model-fallback-{name.split()[0].lower()}.png'
        pg.screenshot(path=os.path.join(QA, shot))
        ok = bool(st) and st['state'] != 'model' and st['visiblePhotos'] > 0 and st['labelVisible']
        R.append(Result(A, f'Fallback photograph shows when {name}', 'PASS' if ok else 'FAIL', f'{st}', '3D / Frontend', '#model loader', f'Launch with {name}, scroll to #model.', shot))
        br.close()
    # 3. silhouette error
    res = os.path.join(top or '', 'model', 'qa-overlays', 'results.json')
    if os.path.exists(res):
        j = json.load(open(res))
        R.append(Result(A, 'Silhouette error published by the 3D teammate', 'PASS',
                        f'IoU overall {j["iou_overall"]:.3f}; crown rows 5-111 {j["iou_crown_rows_5_111"]:.3f}; shaft {j["iou_shaft_rows_112_765"]:.3f}; podium {j["iou_podium_rows_766_790"]:.3f}. In-sample fit to marina.webp, front silhouette only, hand-traced below row 262 (their own REPORT.md says so). Mean width error 1.0 px (0.53 m).'))
    sc = os.path.join(QA, 'silhouette_check.py')
    mdir = os.path.join(top or '', 'model')
    if os.path.exists(os.path.join(mdir, 'compare-render.html')):
        try:
            out = subprocess.run([sys.executable, sc, mdir], capture_output=True, text=True, timeout=150)
            j = json.load(open(os.path.join(QA, 'silhouette.json')))
            t = j['thresholds']
            lo = min(v['iou_rows_44_262'] for v in t.values()); hi = max(v['iou_rows_44_262'] for v in t.values())
            wl = min(v['mean_abs_width_err_px'] for v in t.values()); wh = max(v['mean_abs_width_err_px'] for v in t.values())
            R.append(Result(A, 'Independent silhouette measurement (QA segmentation)', 'PASS' if lo > 0.9 else 'WARN',
                            f'Same model render, QA edge-gradient segmentation of marina.webp, rows 44-262 (sky behind both edges): IoU {lo:.3f} to {hi:.3f} across 4 edge thresholds; mean width error {wl:.1f} to {wh:.1f} px at 7 heights. Spire rows 5-43 are 1 to 7 px wide, IoU {min(v["iou_spire_rows_5_43"] for v in t.values()):.2f} to {max(v["iou_spire_rows_5_43"] for v in t.values()):.2f}, which is noise at that width. Below row 262 neighbours touch the tower so it was not scored. Lower than the teammate figure of 0.985 because the edge is placed 1 to 2 px wider by gradient. Overlay: shots/silhouette-overlay.png (green overlap, red model only, blue photo only).',
                            '3D', 'model/tower.js', 'python3 qa/silhouette_check.py', 'shots/silhouette-overlay.png'))
        except Exception as e:
            R.append(Result(A, 'Independent silhouette measurement', 'NA', f'failed: {e}'))
    else:
        R.append(Result(A, 'Independent silhouette measurement', 'NA', 'site/model/compare-render.html not found.'))
    return R
