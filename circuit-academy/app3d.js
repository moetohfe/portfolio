/* ================= Circuit Sandbox 2.0 · application ================= */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const GRID = 20;
const P = {
  V: { name: 'Battery', key: 'B', cat: 'Power', unit: 'V', def: 5, presets: [1.5, 3.3, 5, 9, 12], desc: 'DC source with 0.05 Ω internal resistance', half: 3.3 },
  R: { name: 'Resistor', key: 'R', cat: 'Passive', unit: 'Ω', def: 1000, presets: [220, 330, 1000, 4700, 10000, 100000], desc: 'Limits current · V = I·R', half: 2.2 },
  C: { name: 'Capacitor', key: 'C', cat: 'Passive', unit: 'F', def: 100e-6, presets: [1e-6, 10e-6, 100e-6, 470e-6, 1000e-6], desc: 'Stores charge · i = C·dV/dt' },
  L: { name: 'Inductor', key: 'I', cat: 'Passive', unit: 'H', def: 0.01, presets: [1e-3, 10e-3, 100e-3, 1], desc: 'Resists current change' },
  D: { name: 'LED', key: 'L', cat: 'Semiconductors', desc: 'Lights above its forward voltage' },
  W: { name: 'Wire', key: 'W', cat: 'Connections', desc: 'Joins points at the same voltage' },
  S: { name: 'Switch', key: 'S', cat: 'Connections', desc: 'Opens or closes the loop' },
  G: { name: 'Ground', key: 'G', cat: 'Reference', desc: '0 V reference point' },
};
const CATS = ['Power', 'Passive', 'Semiconductors', 'Connections', 'Reference'];
const MINLEN = { W: 1, R: 4, V: 6, C: 3, L: 5, D: 3, S: 4 };  // grid squares
const PREFIX = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
const BN = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
const BC = ['#151515', '#6e3d1d', '#cf2a1d', '#ee7a18', '#f2c014', '#2e9246', '#2b62c9', '#7f47cf', '#8a8f98', '#f2f2f2'];

const S = { comps: [], sel: null, tool: 'sel', running: true, speed: 1, t: 0, v: new Float64Array(0), ok: true, hist: [], fut: [], nid: 1,
  scope: [], trend: [], frame: 0, probeA: null, probeB: null, lastSnap: null,
  ui: { labels: true, nodeV: false, currents: false, legend: true, mini: true } };
let THUMBS = {}, glOK = true;

/* ---------- formatting ---------- */
/* theme-aware canvas colours (read from the CSS tokens, cached per theme) */
const _tc = {}; let _tcKey = '';
function TC(v) { const k = document.documentElement.dataset.theme || 'light'; if (k !== _tcKey) { _tcKey = k; for (const x in _tc) delete _tc[x]; } return _tc[v] || (_tc[v] = getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888'); }
function eng(x, unit, d = 3) {
  if (x === null || x === undefined || !isFinite(x)) return '—';
  const a = Math.abs(x); if (a < 1e-12) return '0 ' + unit;
  for (const [p, s] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]) if (a >= p * 0.9995) { let n = x / p, str = Math.abs(n) >= 100 ? n.toFixed(0) : n.toPrecision(d); if (str.includes('.')) str = str.replace(/\.?0+$/, ''); return str + ' ' + s + unit; }
  return x.toExponential(2) + ' ' + unit;
}
function parseVal(str) {
  const m = String(str).trim().replace(/\s+/g, '').match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[pnuµmkKMG]?)(?:ohms?|Ω|[VvFfHh])?$/i);
  if (!m) return NaN; const pre = m[2].toLowerCase() === 'meg' ? 1e6 : (PREFIX[m[2]] ?? PREFIX[m[2].toLowerCase()] ?? 1); return parseFloat(m[1]) * pre;
}
const bare = x => eng(x, '').replace(/\s+/g, '');
function bands(o) { if (!(o > 0)) return [0, 0, 0]; let e = Math.floor(Math.log10(o)) - 1, s = Math.round(o / Math.pow(10, e)); if (s >= 100) { s = Math.round(s / 10); e++; } return [Math.floor(s / 10), s % 10, e]; }
const bName = i => i === -1 ? 'gold' : i === -2 ? 'silver' : BN[i];
const bCol = i => i === -1 ? '#c9a227' : i === -2 ? '#b8bec6' : BC[i];

/* ---------- model helpers ---------- */
const byId = id => S.comps.find(c => c.id === id);
const len = c => Math.hypot(c.x2 - c.x1, c.y2 - c.y1);
const key = (x, y) => x + ',' + y;
const snap = v => Math.round(v / GRID) * GRID;
let nameMap = {};
function names() { const cnt = {}, out = {}, pre = { R: 'R', V: 'B', D: 'LED', C: 'C', L: 'L', S: 'S' }; S.comps.forEach(c => { if (pre[c.t]) { cnt[c.t] = (cnt[c.t] || 0) + 1; out[c.id] = pre[c.t] + cnt[c.t]; } else out[c.id] = P[c.t].name; }); return out; }
function strip(c) { const o = { t: c.t, x1: c.x1, y1: c.y1 }; if (c.t !== 'G') { o.x2 = c.x2; o.y2 = c.y2; } if (c.v !== undefined) o.v = c.v; if (c.color) o.color = c.color; if (c.t === 'S') o.on = !!c.on; return o; }
const snapshot = () => JSON.stringify(S.comps.map(strip));
function commit() { S.hist.push(S.lastSnap ?? snapshot()); if (S.hist.length > 150) S.hist.shift(); S.fut = []; }
function onSeg(x, y, w) { if (w.x1 === w.x2 && x === w.x1) return y > Math.min(w.y1, w.y2) && y < Math.max(w.y1, w.y2); if (w.y1 === w.y2 && y === w.y1) return x > Math.min(w.x1, w.x2) && x < Math.max(w.x1, w.x2); return false; }
function normalize() {
  let again = true, guard = 0;
  while (again && guard++ < 60) {
    again = false; const pts = []; S.comps.forEach(c => { pts.push([c.x1, c.y1]); if (c.t !== 'G') pts.push([c.x2, c.y2]); });
    for (const w of S.comps.filter(c => c.t === 'W')) { const p = pts.find(([x, y]) => onSeg(x, y, w)); if (p) { S.comps.push({ t: 'W', x1: p[0], y1: p[1], x2: w.x2, y2: w.y2, id: S.nid++ }); w.x2 = p[0]; w.y2 = p[1]; again = true; break; } }
  }
  S.comps = S.comps.filter(c => c.t === 'G' || len(c) > 0);
}
function changed(struct = true) {
  normalize(); if (struct) ENG.build(S.comps);
  S.lastSnap = snapshot(); save(); nameMap = names();
  if (glOK) { S3D.setCircuit(S.comps); applySel(); }
  buildLabels(); props(); $('#empty').hidden = S.comps.length > 0; updateButtons();
}
function load(list) { S.comps = list.map(o => ({ ...o, id: S.nid++ })); S.sel = null; S.t = 0; S.scope = []; S.trend = []; S.probeA = S.probeB = null; normalize(); ENG.build(S.comps); ENG.reset(S.comps); S.lastSnap = snapshot(); changed(false); }
function restore(s) { S.comps = JSON.parse(s).map(o => ({ ...o, id: S.nid++ })); S.sel = null; changed(); }
function undo() { if (!S.hist.length) return; S.fut.push(snapshot()); restore(S.hist.pop()); toast('Undo'); }
function redo() { if (!S.fut.length) return; S.hist.push(snapshot()); restore(S.fut.pop()); toast('Redo'); }
function addPart(t, x1, y1, x2, y2) {
  const c = { t, x1, y1, x2, y2, id: S.nid++ }; if (P[t].def !== undefined) c.v = P[t].def; if (t === 'D') c.color = 'red'; if (t === 'S') c.on = false; if (t === 'G') { delete c.x2; delete c.y2; }
  commit(); S.comps.push(c); S.sel = t === 'W' ? null : c.id; changed(); toast(`${P[t].name} placed`);
}
function remove(id) { if (!byId(id)) return; commit(); S.comps = S.comps.filter(c => c.id !== id); if (S.sel === id) S.sel = null; changed(); }
function partAt(t, cx, cy) { // default-size part centered on a grid point, horizontal
  const n = MINLEN[t] || 4, half = Math.round(n / 2) * GRID; return t === 'G' ? [cx, cy] : [cx - half, cy, cx - half + n * GRID, cy];
}
const clampB = p => ({ x: Math.max(-20, Math.min(1220, p.x)), y: Math.max(-40, Math.min(800, p.y)) });

/* ---------- selection + highlighting ---------- */
function applySel() {
  const c = byId(S.sel);
  const keys = c ? (c.t === 'G' ? [key(c.x1, c.y1)] : [key(c.x1, c.y1), key(c.x2, c.y2)]) : [];
  S3D.setSelection(c ? c.id : null, keys); S3D.setHandles(c && S.tool === 'sel' ? c : null);
  S3D.setProbes(S.probeA && kxy(S.probeA), S.probeB && kxy(S.probeB));
}
const kxy = k => { const [x, y] = k.split(',').map(Number); return { x, y }; };
function select(id) { S.sel = id; S.scope = []; applySel(); props(); buildLabels(); }

/* ---------- canvas interaction ---------- */
const cv = $('#gl');
let drag = null, pointers = new Map(), pinch = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (!glOK) return;
  cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null; return; }
  const navOnly = S3D.fromBelow();
  if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) { drag = { kind: 'pan', x: e.clientX, y: e.clientY }; return; }
  if (S3D.isExploded()) { const h = S3D.pick(e.clientX, e.clientY); if (h && h.id !== undefined) { const c = byId(h.id); select(c.id); S3D.focus(c, true); if (CS.onPick) CS.onPick(c); return; } drag = { kind: 'orbit', x: e.clientX, y: e.clientY, empty: true, moved: false }; return; }
  const bp = S3D.boardPoint(e.clientX, e.clientY), sp = bp ? clampB({ x: snap(bp.x), y: snap(bp.y) }) : null;
  if (navOnly || !bp) { drag = { kind: 'orbit', x: e.clientX, y: e.clientY }; return; }
  if (S.tool === 'probe') { probeClick(sp); return; }
  if (S.tool !== 'sel') {
    if (S.tool === 'G') { addPart('G', sp.x, sp.y); return; }
    drag = { kind: 'place', t: S.tool, a: sp, b: sp, x: e.clientX, y: e.clientY }; return;
  }
  const hit = S3D.pick(e.clientX, e.clientY);
  if (hit && hit.handle && S.sel) { commit(); drag = { kind: 'end', which: hit.handle, c: byId(S.sel), moved: false }; return; }
  if (hit && hit.id !== undefined) {
    const c = byId(hit.id), prev = S.sel;
    if (c.t !== 'S' || !prev) select(c.id);
    drag = { kind: 'move', c, start: sp, orig: { ...c }, moved: false, x: e.clientX, y: e.clientY }; return;
  }
  drag = { kind: S3D.isTop() ? 'pan' : 'orbit', x: e.clientX, y: e.clientY, empty: true, moved: false };
});
cv.addEventListener('pointermove', e => {
  if (!glOK) return;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; S3D.zoom(pinch.d / Math.max(d, 1)); S3D.pan(mx - pinch.mx, my - pinch.my); pinch = { d, mx, my }; return; }
  if (!drag) { hover(e); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.kind === 'orbit' || drag.kind === 'pan') {
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    drag.kind === 'orbit' ? S3D.orbit(dx, dy) : S3D.pan(dx, dy); drag.x = e.clientX; drag.y = e.clientY; markView(); cv.style.cursor = 'grabbing'; return;
  }
  const bp = S3D.boardPoint(e.clientX, e.clientY); if (!bp) return;
  const sp = clampB({ x: snap(bp.x), y: snap(bp.y) });
  if (drag.kind === 'place') {
    let b = { ...sp }; if (Math.abs(b.x - drag.a.x) >= Math.abs(b.y - drag.a.y)) b.y = drag.a.y; else b.x = drag.a.x; drag.b = b;
    const g = { t: drag.t, id: -1, x1: drag.a.x, y1: drag.a.y, x2: b.x, y2: b.y, v: P[drag.t].def, color: 'red', on: false };
    S3D.setGhost(len(g) > 0 ? g : null); S3D.setSnap(b, isNode(b)); chip(`${P[drag.t].name} · ${Math.round(len(g) / GRID)} squares · release to place`);
  } else if (drag.kind === 'move') {
    const ddx = sp.x - drag.start.x, ddy = sp.y - drag.start.y;
    if (!drag.moved && (ddx || ddy)) { drag.moved = true; commit(); }
    if (drag.moved) { const c = drag.c, o = drag.orig; c.x1 = o.x1 + ddx; c.y1 = o.y1 + ddy; if (c.t !== 'G') { c.x2 = o.x2 + ddx; c.y2 = o.y2 + ddy; } S3D.setCircuit(S.comps); applySel(); S3D.setSnap({ x: c.x1, y: c.y1 }, isNode({ x: c.x1, y: c.y1 }, c.id)); }
  } else if (drag.kind === 'end') {
    const c = drag.c; if (drag.which === '1') { c.x1 = sp.x; c.y1 = sp.y; } else { c.x2 = sp.x; c.y2 = sp.y; } drag.moved = true; S3D.setCircuit(S.comps); applySel(); S3D.setSnap(sp, isNode(sp, c.id));
  }
});
cv.addEventListener('pointerup', e => endPointer(e));
cv.addEventListener('pointercancel', e => endPointer(e));
function endPointer(e) {
  pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null;
  const d = drag; drag = null; cv.style.cursor = ''; S3D.setSnap(null); if (!d) return;
  if (d.kind === 'orbit' || d.kind === 'pan') { if (d.empty && !d.moved) select(null); return; }
  if (d.kind === 'place') {
    S3D.setGhost(null); let { a, b } = d;
    if (len({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }) < (MINLEN[d.t] || 1) * GRID) { if (d.t === 'W') { hintTool(); return; } const p = partAt(d.t, a.x, a.y); a = { x: p[0], y: p[1] }; b = { x: p[2], y: p[3] }; }
    addPart(d.t, a.x, a.y, b.x, b.y); hintTool();
  } else if (d.kind === 'move') { if (!d.moved && d.c.t === 'S') toggleSwitch(d.c); else if (d.moved) { S.sel = d.c.id; changed(); } if (!d.moved && d.c.t !== 'S') { S3D.focus(d.c); if (CS.onPick) CS.onPick(d.c); } }
  else if (d.kind === 'end') { const c = d.c; if (len(c) === 0) { S.hist.pop(); restore(S.lastSnap); toast('A part needs two different end points'); return; } changed(); }
}
cv.addEventListener('wheel', e => { e.preventDefault(); if (!glOK) return; const bp = S3D.boardPoint(e.clientX, e.clientY); S3D.zoom(Math.pow(1.0012, e.deltaY), bp && bp.world); markView(); }, { passive: false });
function isNode(p, exceptId) { return S.comps.some(c => c.id !== exceptId && ((c.x1 === p.x && c.y1 === p.y) || (c.t !== 'G' && c.x2 === p.x && c.y2 === p.y))); }
function nearestNode(px, py, maxD = 14) { let best = null, bd = maxD; const seen = new Set(); S.comps.forEach(c => [[c.x1, c.y1], [c.x2, c.y2]].forEach(([x, y]) => { if (x === undefined) return; const k = key(x, y); if (seen.has(k)) return; seen.add(k); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = { x, y, k }; } })); return best; }
function hover(e) {
  const tip = $('#tip3');
  if (S3D.fromBelow()) { tip.hidden = true; cv.style.cursor = 'grab'; return; }
  const bp = S3D.boardPoint(e.clientX, e.clientY);
  if (S.tool !== 'sel' && bp) { S3D.setSnap(clampB({ x: snap(bp.x), y: snap(bp.y) }), isNode({ x: snap(bp.x), y: snap(bp.y) })); }
  const n = bp && nearestNode(bp.x, bp.y, S.tool === 'probe' ? 22 : 12);
  const r = cv.getBoundingClientRect();
  if (n) { const v = ENG.nodeVoltage(n.k, S.v); if (v !== null) { tip.hidden = false; tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.textContent = `${eng(v, 'V')} to ground`; } }
  else tip.hidden = true;
  if (S.tool === 'sel') { const h = S3D.pick(e.clientX, e.clientY); S3D.setHover(h && h.id !== undefined ? h.id : null); cv.style.cursor = h ? (h.handle ? 'grab' : 'pointer') : (S3D.isTop() ? 'default' : 'grab'); }
  else cv.style.cursor = S.tool === 'probe' ? 'crosshair' : 'copy';
}
cv.addEventListener('pointerleave', () => { S3D.setHover(null); $('#tip3').hidden = true; if (!drag) S3D.setSnap(null); });
function toggleSwitch(c) { commit(); c.on = !c.on; changed(false); toast(c.on ? `${nameMap[c.id]} closed: the loop is complete` : `${nameMap[c.id]} opened: no current can flow`); }

/* measure / probe */
function probeClick(sp) {
  const n = nearestNode(sp.x, sp.y, 22); if (!n) { toast('Click on a connection point (gold pad)'); return; }
  if (!S.probeA || (S.probeA && S.probeB)) { S.probeA = n.k; S.probeB = null; } else S.probeB = n.k;
  applySel(); probeReadout();
}
function probeReadout() {
  const el = $('#probe'); if (S.tool !== 'probe' && !S.probeA) { el.hidden = true; return; }
  el.hidden = false;
  const va = S.probeA ? ENG.nodeVoltage(S.probeA, S.v) : null, vb = S.probeB ? ENG.nodeVoltage(S.probeB, S.v) : null;
  el.innerHTML = `<div><span class="k"><i style="background:#C8483A"></i>Probe A</span><b>${va === null ? 'click a pad' : eng(va, 'V')}</b></div>
    <div><span class="k"><i style="background:#F1EEE5;border:1px solid #9A988F"></i>Probe B</span><b>${vb === null ? (S.probeA ? 'click a 2nd pad' : '—') : eng(vb, 'V')}</b></div>
    <div class="d"><span class="k">Difference A − B</span><b>${va !== null && vb !== null ? eng(va - vb, 'V') : '—'}</b></div>
    <button class="ib" id="probeClr" data-tip="Clear probes" style="height:28px;min-width:28px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
}
document.addEventListener('click', e => { if (e.target.closest('#probeClr')) { S.probeA = S.probeB = null; applySel(); probeReadout(); } });

/* ---------- tools + library ---------- */
function setTool(t) {
  S.tool = t; $$('.tile').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#tSel').classList.toggle('on', t === 'sel'); $('#tProbe').classList.toggle('on', t === 'probe');
  S3D.setSnap(null); applySel(); hintTool(); probeReadout();
}
function hintTool() {
  const t = S.tool;
  chip(t === 'sel' ? null : t === 'probe' ? 'Measure: click two gold pads to compare voltages' : t === 'G' ? 'Ground: click a grid point' : `${P[t].name}: drag between two grid points, or click to drop one`);
}
function chip(txt) {
  const nav = S3D.isTop() ? '<span class="chip"><kbd>Drag</kbd> pan · <kbd>Wheel</kbd> zoom · <kbd>2</kbd> 3D view</span>' : '<span class="chip"><kbd>Drag</kbd> orbit · <kbd>Right-drag</kbd> pan · <kbd>Wheel</kbd> zoom</span>';
  $('#chips').innerHTML = (txt ? `<span class="chip tool"><b>${txt}</b><kbd>Esc</kbd></span>` : '') + nav + (S3D.fromBelow() ? '<span class="chip"><b style="color:var(--amber)">Underside view: editing is off</b></span>' : '');
}
function buildLibrary(filter = '') {
  const f = filter.trim().toLowerCase();
  $('#tiles').innerHTML = CATS.map(cat => {
    const items = Object.entries(P).filter(([t, p]) => p.cat === cat && (!f || (p.name + ' ' + p.desc + ' ' + cat).toLowerCase().includes(f)));
    if (!items.length) return '';
    return `<div class="cat"><button aria-expanded="true">${cat}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button><div class="tiles">${items.map(([t, p]) =>
      `<div class="tile${S.tool === t ? ' on' : ''}" data-t="${t}" role="button" tabindex="0" title="${p.name}: ${p.desc} (${p.key})"><kbd>${p.key}</kbd><img alt="" src="${THUMBS[t] || ''}"><div class="nm">${p.name}</div><div class="ds">${p.desc}</div></div>`).join('')}</div></div>`;
  }).join('') || '<p style="color:var(--text3);padding:10px">No components match.</p>';
}
$('#q').addEventListener('input', e => buildLibrary(e.target.value));
$('#tiles').addEventListener('click', e => { const h = e.target.closest('.cat>button'); if (h) { const c = h.parentElement; c.classList.toggle('closed'); h.setAttribute('aria-expanded', !c.classList.contains('closed')); } });
$('#tiles').addEventListener('keydown', e => { const t = e.target.closest('.tile'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setTool(t.dataset.t); } });
$('#tSel').onclick = () => setTool('sel'); $('#tProbe').onclick = () => setTool('probe');
// drag-and-drop from the library onto the board
let ldrag = null;
$('#tiles').addEventListener('pointerdown', e => { const t = e.target.closest('.tile'); if (!t || e.button > 0) return; ldrag = { t: t.dataset.t, x: e.clientX, y: e.clientY, moved: false }; t.setPointerCapture(e.pointerId); });
document.addEventListener('pointermove', e => {
  if (!ldrag) return;
  if (!ldrag.moved && Math.hypot(e.clientX - ldrag.x, e.clientY - ldrag.y) > 6) { ldrag.moved = true; document.body.style.cursor = 'copy'; }
  if (!ldrag.moved) return;
  const bp = glOK && S3D.boardPoint(e.clientX, e.clientY), r = cv.getBoundingClientRect(), inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
  if (bp && inside) { const sp = clampB({ x: snap(bp.x), y: snap(bp.y) }), p = partAt(ldrag.t, sp.x, sp.y); S3D.setGhost({ t: ldrag.t, id: -1, x1: p[0], y1: p[1], x2: p[2], y2: p[3], v: P[ldrag.t].def, color: 'red', on: false }); S3D.setSnap({ x: p[0], y: p[1] }, isNode({ x: p[0], y: p[1] })); }
  else { S3D.setGhost(null); S3D.setSnap(null); }
});
document.addEventListener('pointerup', e => {
  if (!ldrag) return; const d = ldrag; ldrag = null; document.body.style.cursor = ''; S3D.setGhost(null); S3D.setSnap(null);
  if (!d.moved) { setTool(S.tool === d.t ? 'sel' : d.t); return; }
  const bp = glOK && S3D.boardPoint(e.clientX, e.clientY), r = cv.getBoundingClientRect();
  if (bp && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { const sp = clampB({ x: snap(bp.x), y: snap(bp.y) }), p = partAt(d.t, sp.x, sp.y); addPart(d.t, ...p); setTool('sel'); }
});

/* ---------- part actions ---------- */
function rotate(c) {
  if (!c || c.t === 'G') return; commit();
  const mx = snap((c.x1 + c.x2) / 2), my = snap((c.y1 + c.y2) / 2), r = ([x, y]) => [mx - (y - my), my + (x - mx)];
  [c.x1, c.y1] = r([c.x1, c.y1]); [c.x2, c.y2] = r([c.x2, c.y2]); changed(); toast(`${nameMap[c.id]} rotated 90°`);
}
function flip(c) { if (!c || c.t === 'G') return; commit(); [c.x1, c.y1, c.x2, c.y2] = [c.x2, c.y2, c.x1, c.y1]; changed(); toast(c.t === 'V' || c.t === 'D' ? `${nameMap[c.id]} polarity reversed` : `${nameMap[c.id]} direction flipped`); }
function duplicate(c) { if (!c) return; commit(); const n = { ...strip(c), id: S.nid++ }; n.x1 += 40; n.y1 += 40; if (n.t !== 'G') { n.x2 += 40; n.y2 += 40; } S.comps.push(n); S.sel = n.id; changed(); toast(`Duplicated ${nameMap[c.id]}`); }

/* ---------- labels overlay (projected every frame) ---------- */
let labelEls = [];
function buildLabels() {
  const L = $('#labels'); L.innerHTML = ''; labelEls = [];
  if (S.ui.labels) S.comps.forEach(c => { if (c.t === 'W') return; const el = document.createElement('div'); el.className = 'lbl' + (c.id === S.sel ? ' sel' : ''); L.appendChild(el); labelEls.push({ el, c, kind: 'name', h: { R: 1.6, V: 2.3, C: 2.6, L: 2.0, D: 2.3, S: 2.4, G: 1.7 }[c.t] }); });
  if (S.ui.currents) S.comps.forEach(c => { if (c.t === 'G' || c.t === 'W') return; const el = document.createElement('div'); el.className = 'lbl ci'; L.appendChild(el); labelEls.push({ el, c, kind: 'cur', h: 0.1 }); });
  if (S.ui.nodeV) { const seen = new Set(); S.comps.forEach(c => [[c.x1, c.y1], [c.x2, c.y2]].forEach(([x, y]) => { if (x === undefined) return; const k = key(x, y); if (seen.has(k)) return; seen.add(k); const el = document.createElement('div'); el.className = 'lbl nv'; L.appendChild(el); labelEls.push({ el, k, x, y, kind: 'node', h: 0.3 }); })); }
}
function labelText(c) { return c.t === 'R' ? eng(c.v, 'Ω') : c.t === 'V' ? eng(c.v, 'V') : c.t === 'C' ? eng(c.v, 'F') : c.t === 'L' ? eng(c.v, 'H') : c.t === 'D' ? (c.burnt ? 'burned out' : c.color) : c.t === 'S' ? (c.on ? 'closed' : 'open') : '0 V'; }
function placeLabels() {
  for (const L of labelEls) {
    let x, y; if (L.kind === 'node') { x = L.x; y = L.y; } else { const c = L.c; x = c.t === 'G' ? c.x1 : (c.x1 + c.x2) / 2; y = c.t === 'G' ? c.y1 : (c.y1 + c.y2) / 2; }
    const p = S3D.project(x, y, L.h);
    if (!p.vis) { L.el.style.display = 'none'; continue; } L.el.style.display = '';
    L.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) ` + (L.kind === 'name' ? 'translate(-50%,-100%)' : L.kind === 'node' ? 'translate(10px,-50%)' : 'translate(-50%,10px)');
    if (S.frame % 6 === 0 || !L.el.textContent) {
      if (L.kind === 'name') L.el.innerHTML = `${nameMap[L.c.id]} <em>· ${labelText(L.c)}</em>`;
      else if (L.kind === 'cur') L.el.textContent = eng(Math.abs(L.c.I || 0), 'A');
      else { const v = ENG.nodeVoltage(L.k, S.v); L.el.textContent = v === null ? '—' : eng(v, 'V'); }
    }
  }
}

/* ---------- properties panel ---------- */
function props() {
  const c = byId(S.sel), body = $('#pbody');
  $('#propTitle').textContent = c ? 'Properties' : 'Circuit';
  if (!c) { body.innerHTML = overviewHTML(); return; }
  const m = P[c.t], nm = nameMap[c.id];
  let edit = '';
  if (m.unit) edit = `<div class="field"><label for="val">${{ R: 'Resistance', V: 'Voltage', C: 'Capacitance', L: 'Inductance' }[c.t]}</label><div class="inw" id="valw"><input id="val" value="${bare(c.v)}" spellcheck="false" autocomplete="off" aria-describedby="valerr"><span>${m.unit}</span></div><div class="err" id="valerr" hidden>Try 220, 4.7k or 100u</div>
    <div class="presets">${m.presets.map(p => `<button data-preset="${p}" class="${Math.abs(p - c.v) / p < 1e-9 ? 'on' : ''}">${eng(p, m.unit).replace(' ', '')}</button>`).join('')}</div></div>`;
  if (c.t === 'R') { const [a, b, mm] = bands(c.v); edit += `<div class="presets" style="margin-top:9px" aria-label="Color code">${[a, b, mm, -1].map((i, n) => `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--text2);padding:2px 7px;border:1px solid var(--line);border-radius:999px"><i style="width:9px;height:9px;border-radius:3px;background:${bCol(i)}"></i>${n === 3 ? 'gold ±5%' : bName(i)}</span>`).join('')}</div>`; }
  if (c.t === 'D') edit = `<div class="field"><label>Color · forward voltage</label><div class="presets">${Object.keys(ENG.LED_VF).map(k => `<button class="sw${c.color === k ? ' on' : ''}" data-color="${k}" title="${k} · ${ENG.LED_VF[k]} V" aria-label="${k} LED" style="background:${ENG.LED_HEX[k]};padding:0"></button>`).join('')}</div>${c.burnt ? '<button class="toggle" id="replace" style="margin-top:9px">Replace burned-out LED</button>' : ''}</div>`;
  if (c.t === 'S') edit = `<button class="toggle${c.on ? ' on' : ''}" id="tog">${c.on ? 'Closed · click to open' : 'Open · click to close'}</button>`;
  body.innerHTML = `<div class="card"><div class="ihead"><img alt="" src="${THUMBS[c.t] || ''}"><div><h2>${nm}</h2><div class="k">${m.name}${c.t === 'D' ? ' · ' + c.color : ''}</div></div></div>
      <div class="acts"><button id="aRot" data-tip="Rotate 90° (Shift+R)" aria-label="Rotate" ${c.t === 'G' ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg></button>
      <button id="aFlip" data-tip="Flip direction (X)" aria-label="Flip" ${c.t === 'G' ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></button>
      <button id="aDup" data-tip="Duplicate (Ctrl+D)" aria-label="Duplicate"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>
      <button id="aDel" class="danger" data-tip="Delete (Del)" aria-label="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div></div>
    ${edit ? `<div class="card">${edit}</div>` : ''}
    ${c.t !== 'G' ? `<div class="card"><div class="ctitle">Live readings</div><div class="reads"><div class="rd v"><span>Voltage</span><b id="rV">—</b></div><div class="rd i"><span>Current</span><b id="rI">—</b></div><div class="rd"><span>Resistance</span><b id="rR">—</b></div><div class="rd"><span>Power</span><b id="rP">—</b></div></div><div class="state" id="rS"><i></i><span></span></div></div>
    <div class="card"><div class="scope"><div class="sh">Scope<span class="lg"><span><i style="background:#2865B8"></i>V</span><span><i style="background:#D98B45"></i>I</span><button class="lnk" id="bExpand">Expand ↗</button></span></div><canvas id="scope" width="600" height="300"></canvas></div></div>
    <div class="card explain" id="explain"></div>` : `<div class="card explain"><p>Ground is the 0 V reference: every voltage on the board is measured from here. Without one, the battery's − terminal is used.</p></div>`}`;
  live(true);
  if (window.CS && CS.onProps) { try { CS.onProps(c, body); } catch (e) { console.error(e); } }
}
function overviewHTML() {
  const n = S.comps.filter(c => c.t !== 'W' && c.t !== 'G').length;
  return `<div class="card"><div class="ctitle">Circuit summary</div><div class="kv"><div class="rd"><span>Parts</span><b>${n}</b></div><div class="rd"><span>Wires</span><b>${S.comps.filter(c => c.t === 'W').length}</b></div><div class="rd"><span>Nodes</span><b>${new Set(S.comps.flatMap(c => c.t === 'G' ? [key(c.x1, c.y1)] : [key(c.x1, c.y1), key(c.x2, c.y2)])).size}</b></div></div></div>
    <div class="card"><div class="ctitle">Get started</div><div class="keys"><div>Inspect a part<span>click it</span></div><div>Flip a switch<span>click it</span></div><div>Measure voltage<span class="kbd">M</span></div><div>Precise editing<span class="kbd">1</span> top view</div><div>All shortcuts<span class="kbd">?</span></div></div></div>
    <div class="card" id="ovWarn"></div>`;
}
$('#pbody').addEventListener('click', e => {
  const c = byId(S.sel); const w = e.target.closest('[data-warn]'); if (w) { select(+w.dataset.warn); return; }
  if (!c) return;
  if (e.target.closest('#aRot')) return rotate(c); if (e.target.closest('#aFlip')) return flip(c); if (e.target.closest('#aDup')) return duplicate(c); if (e.target.closest('#aDel')) return remove(c.id);
  const pr = e.target.closest('[data-preset]'); if (pr) { commit(); c.v = +pr.dataset.preset; changed(true); return; }
  const co = e.target.closest('[data-color]'); if (co) { commit(); c.color = co.dataset.color; c.vg = 0; changed(true); return; }
  if (e.target.closest('#tog')) return toggleSwitch(c);
  if (e.target.closest('#replace')) { commit(); c.burnt = false; c.vg = 0; changed(true); toast('New LED fitted. Add a resistor this time!'); }
  if (e.target.closest('#bExpand')) openDrawer(true);
});
$('#pbody').addEventListener('change', e => { if (e.target.id !== 'val') return; const c = byId(S.sel), v = parseVal(e.target.value); if (!(v > 0)) { $('#valw').classList.add('bad'); $('#valerr').hidden = false; return; } commit(); c.v = v; changed(true); });
$('#pbody').addEventListener('input', e => { if (e.target.id === 'val') { const ok = parseVal(e.target.value) > 0; $('#valw').classList.toggle('bad', !ok); $('#valerr').hidden = ok; } });

function live(force) {
  const c = byId(S.sel); if (!c || c.t === 'G') { if (!c) warnInto($('#ovWarn')); return; }
  const V = c.t === 'V' ? (c.vb || 0) - (c.va || 0) : (c.V || 0), I = Math.abs(c.I || 0), Pw = Math.abs(V * (c.I || 0));
  const set = (id, s) => { const n = $(id); if (n && n.textContent !== s) n.textContent = s; };
  set('#rV', eng(V, 'V')); set('#rI', eng(I, 'A')); set('#rP', eng(Pw, 'W'));
  set('#rR', c.t === 'R' ? eng(c.v, 'Ω') : c.t === 'S' ? (c.on ? '≈ 0 Ω' : 'open') : c.t === 'W' ? '≈ 0 Ω' : I > 1e-9 ? '≈ ' + eng(Math.abs(V) / I, 'Ω') + ' eff.' : '—');
  const st = status(c, V, I, Pw), rs = $('#rS'); if (rs) { rs.className = 'state ' + st[0]; rs.querySelector('span').textContent = st[1]; }
  const ex = $('#explain'); if (ex) ex.innerHTML = explain(c, V, I, Pw);
}
function status(c, V, I, Pw) {
  switch (c.t) {
    case 'D': if (c.burnt) return ['bad', 'Burned out: too much current flowed']; if (c.I > 0.025) return ['bad', 'Overcurrent: it will burn out']; if (c.I > 0.002) return ['good', 'Lit at a safe current']; if (c.I > 1e-4) return ['warn', 'Glowing dimly']; return ['', V < -0.5 ? 'Off: installed backwards' : 'Off: below forward voltage'];
    case 'R': return Pw > 0.25 ? ['bad', `Overheating: ${eng(Pw, 'W')} exceeds ¼ W`] : I > 1e-6 ? ['good', 'Within its ¼ W rating'] : ['', 'No current: is the loop closed?'];
    case 'V': return I > 2 ? ['bad', 'Short circuit: huge current'] : I > 1e-6 ? ['good', `Delivering ${eng(Pw, 'W')}`] : ['', 'Idle: open circuit'];
    case 'C': { const q = Math.abs(c.v * V); return I > 1e-6 ? ['good', `${(c.I > 0) === (V >= 0) ? 'Charging' : 'Discharging'} · holds ${eng(q, 'C')}`] : ['', `Steady · holds ${eng(q, 'C')}`]; }
    case 'L': return I > 1e-6 ? ['good', `Storing ${eng(0.5 * c.v * I * I, 'J')} in its field`] : ['', 'No current'];
    case 'S': return c.on ? ['good', 'Closed: conducts like a wire'] : ['', 'Open: blocks current'];
    case 'W': return I > 1e-6 ? ['good', 'Carrying current'] : ['', 'No current'];
  }
  return ['', ''];
}
function explain(c, V, I, Pw) {
  const F = (a, b) => `<div class="formula">${a}${b ? `<small>${b}</small>` : ''}</div>`;
  switch (c.t) {
    case 'R': { const [a, b, m] = bands(c.v); return `<div class="ctitle">Formulas · live values</div>${F(`V = I × R`)}${F(`${eng(V, 'V')} = ${eng(I, 'A')} × ${eng(c.v, 'Ω')}`, 'Ohm’s law with your circuit’s numbers')}${F(`P = V × I = <em>${eng(Pw, 'W')}</em>`, Pw > 0.25 ? 'over a ¼ W rating: use a larger resistor' : 'heat dissipated; fine for ¼ W')}<p>Color code: <b>${bName(a)}</b>, <b>${bName(b)}</b> are the digits, <b>${bName(m)}</b> is the multiplier (×10^${m}).</p>`; }
    case 'V': return `<div class="ctitle">Formulas · live values</div>${F(`P = V × I = ${eng(V, 'V')} × ${eng(I, 'A')} = <em>${eng(Pw, 'W')}</em>`, 'power delivered to the circuit')}<p>Current leaves the <b>+</b> terminal and returns to <b>−</b>. The 0.05 Ω internal resistance makes the terminal voltage sag under heavy load.</p>`;
    case 'D': { const vf = ENG.LED_VF[c.color || 'red']; return `<div class="ctitle">Formulas · live values</div>${F(`R = (V<sub>s</sub> − V<sub>f</sub>) ÷ I`, `5 V supply, ${c.color} LED, 15 mA: (5 − ${vf}) ÷ 0.015 ≈ ${eng((5 - vf) / 0.015, 'Ω')}`)}${F(`Now: ${eng(V, 'V')} across · <em>${eng(Math.max(0, c.I || 0), 'A')}</em>`, 'safe range ≈ 5–20 mA')}<p>An LED conducts only above its forward voltage (${vf} V here), then current rises extremely fast. A series resistor is what keeps it safe.</p>`; }
    case 'C': return `<div class="ctitle">Formulas · live values</div>${F(`Q = C × V = <em>${eng(Math.abs(c.v * V), 'C')}</em>`)}${F(`E = ½ C V² = <em>${eng(0.5 * c.v * V * V, 'J')}</em>`, 'stored energy')}${F(`τ = R × C`, '63% charged after one τ, ~full after 5τ')}<p>Current flows only while the voltage is changing.</p>`;
    case 'L': return `<div class="ctitle">Formulas · live values</div>${F(`V = L × dI/dt`)}${F(`E = ½ L I² = <em>${eng(0.5 * c.v * I * I, 'J')}</em>`, 'energy in the magnetic field')}${F(`τ = L ÷ R`, 'watch slow changes at 0.01×')}<p>The violet loops show the magnetic field: they brighten with the simulated current.</p>`;
    case 'S': return `<p>${c.on ? 'Closed: acts like a wire (≈ 0 Ω).' : 'Open: infinite resistance, so no current can flow anywhere in this loop.'}</p>`;
    case 'W': return `<p>Ideal wires have almost no resistance, so every point on a connected wire is at the same voltage. Wires connect only at their ends; a wire end landing mid-wire creates a junction.</p>`;
  }
  return '';
}

/* ---------- warnings ---------- */
function warnList() {
  const out = []; if (!S.ok) out.push([null, 'bad', 'The circuit can’t be solved. Check for loops made only of wires.']);
  S.comps.forEach(c => {
    const nm = nameMap[c.id];
    if (c.t === 'D' && c.burnt) out.push([c.id, 'bad', `${nm} burned out: LEDs need a series resistor.`]);
    else if (c.t === 'D' && c.I > 0.025) out.push([c.id, 'bad', `${nm} carries ${eng(c.I, 'A')} (safe < 20 mA).`]);
    if (c.t === 'R' && Math.abs((c.V || 0) * (c.I || 0)) > 0.25) out.push([c.id, 'warn', `${nm} dissipates ${eng(Math.abs(c.V * c.I), 'W')}, over a ¼ W rating.`]);
    if (c.t === 'V' && Math.abs(c.I || 0) > 2) out.push([c.id, 'bad', `Short circuit: ${nm} supplies ${eng(Math.abs(c.I), 'A')}.`]);
  });
  return out;
}
const WICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/></svg>';
function warnInto(el) { if (!el) return; const w = warnList(); const h = `<div class="ctitle">Safety check<span>${w.length || ''}</span></div>` + (w.length ? w.map(([id, k, t]) => `<div class="warn ${k}" ${id ? `data-warn="${id}"` : ''}>${WICON}${t}</div>`).join('') : '<div class="ok"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>Every part is within its limits.</div>'); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } }

/* ---------- scopes, trend, minimap ---------- */
function drawWave(cvs, d, big, hoverX) {
  if (!cvs) return; const ctx = cvs.getContext('2d'), w = cvs.width, h = cvs.height, padL = big ? 70 : 86, padR = big ? 70 : 84, padT = 14, padB = big ? 30 : 34, fs = big ? 12.5 : 22;
  ctx.clearRect(0, 0, w, h); ctx.font = `${fs}px ui-monospace,Consolas,monospace`;
  const iw = w - padL - padR, ih = h - padT - padB;
  ctx.strokeStyle = TC('--line'); ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const y = padT + ih * i / 4; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); }
  for (let i = 0; i <= 6; i++) { const x = padL + iw * i / 6; ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ih); ctx.stroke(); }
  if (d.length < 2) { ctx.fillStyle = TC('--text3'); ctx.fillText(S.running ? 'collecting samples…' : 'paused', padL + 10, padT + ih / 2); return; }
  const t0 = d[0].t, t1 = d[d.length - 1].t, span = Math.max(t1 - t0, 1e-9);
  const rng = k => { let mn = Math.min(0, ...d.map(p => p[k])), mx = Math.max(0, ...d.map(p => p[k])); if (mx - mn < 1e-12) mx = mn + 1e-12; const pd = (mx - mn) * 0.1; return [mn - (mn < 0 ? pd : 0), mx + pd]; };
  const [vmn, vmx] = rng('v'), [imn, imx] = rng('i');
  const X = t => padL + (t - t0) / span * iw, Yv = v => padT + ih - (v - vmn) / (vmx - vmn) * ih, Yi = i => padT + ih - (i - imn) / (imx - imn) * ih;
  const line = (k, Y, col) => { ctx.strokeStyle = col; ctx.lineWidth = big ? 2 : 3.5; ctx.lineJoin = 'round'; ctx.beginPath(); d.forEach((p, i) => { const x = X(p.t), y = Y(p[k]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); };
  line('i', Yi, '#D98B45'); line('v', Yv, '#2865B8');
  ctx.fillStyle = '#2865B8'; ctx.textAlign = 'right'; for (let i = 0; i <= 2; i++) { const v = vmn + (vmx - vmn) * i / 2; ctx.fillText(eng(v, 'V', 2), padL - 6, Yv(v) + fs * 0.35); }
  ctx.fillStyle = '#D98B45'; ctx.textAlign = 'left'; for (let i = 0; i <= 2; i++) { const v = imn + (imx - imn) * i / 2; ctx.fillText(eng(v, 'A', 2), w - padR + 6, Yi(v) + fs * 0.35); }
  ctx.fillStyle = TC('--text3'); ctx.textAlign = 'center'; for (let i = 0; i <= 3; i++) { const t = t0 + span * i / 3; ctx.fillText(eng(t, 's', 3), X(t), h - 6); }
  if (hoverX !== undefined && hoverX >= padL && hoverX <= w - padR) {
    const t = t0 + (hoverX - padL) / iw * span; let p = d[0]; for (const q of d) { if (q.t >= t) { p = q; break; } }
    ctx.strokeStyle = TC('--line2'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(p.t), padT); ctx.lineTo(X(p.t), padT + ih); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = TC('--surface'); ctx.fillRect(X(p.t) + 8, padT + 6, 170, 54); ctx.textAlign = 'left'; ctx.fillStyle = TC('--text2'); ctx.fillText('t = ' + eng(p.t, 's', 4), X(p.t) + 16, padT + 22); ctx.fillStyle = '#2865B8'; ctx.fillText('V = ' + eng(p.v, 'V', 4), X(p.t) + 16, padT + 38); ctx.fillStyle = '#D98B45'; ctx.fillText('I = ' + eng(p.i, 'A', 4), X(p.t) + 16, padT + 54);
  }
  ctx.textAlign = 'left';
}
let bigHover;
$('#bigScope').addEventListener('pointermove', e => { const r = e.target.getBoundingClientRect(); bigHover = (e.clientX - r.left) * (e.target.width / r.width); });
$('#bigScope').addEventListener('pointerleave', () => bigHover = undefined);
function drawTrend() {
  const c = $('#tl'); if (!c) return; const ctx = c.getContext('2d'), w = c.width, h = c.height, d = S.trend; ctx.clearRect(0, 0, w, h);
  if (d.length < 2) return; const mx = Math.max(1e-9, ...d.map(p => p.i)), t0 = d[0].t, sp = Math.max(1e-9, d[d.length - 1].t - t0);
  const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(46,158,131,.6)'); g.addColorStop(1, '#2865B8');
  ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); d.forEach((p, i) => { const x = (p.t - t0) / sp * w, y = h - 3 - p.i / mx * (h - 6); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
}
function drawMini() {
  if (!S.ui.mini) return; const c = $('#mini canvas'), ctx = c.getContext('2d'), w = c.width, h = c.height; ctx.clearRect(0, 0, w, h);
  const sx = w / (S3D.BW * S3D.U), sy = h / (S3D.BD * S3D.U), ox = S3D.CX - S3D.BW * S3D.U / 2, oy = S3D.CY - S3D.BD * S3D.U / 2, M = (x, y) => [(x - ox) * sx, (y - oy) * sy];
  ctx.fillStyle = TC('--surface'); ctx.fillRect(0, 0, w, h);
  const col = { W: TC('--text3'), R: '#E2C896', V: '#2865B8', C: '#4A7FC8', L: '#C8743A', D: '#C8483A', S: TC('--ink') };
  S.comps.forEach(cp => { if (cp.t === 'G') { const [x, y] = M(cp.x1, cp.y1); ctx.fillStyle = TC('--ink'); ctx.fillRect(x - 3, y - 3, 6, 6); return; } const [a, b] = M(cp.x1, cp.y1), [cc, d] = M(cp.x2, cp.y2); ctx.strokeStyle = cp.id === S.sel ? '#2865B8' : col[cp.t]; ctx.lineWidth = cp.t === 'W' ? 2.5 : 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(cc, d); ctx.stroke(); });
  const g = S3D.CAM.cur, [tx, ty] = M(g.tx * S3D.U + S3D.CX, g.tz * S3D.U + S3D.CY), r = Math.min(80, g.r * 1.3);
  ctx.strokeStyle = 'rgba(40,101,184,0.765)'; ctx.fillStyle = 'rgba(40,101,184,0.102)'; ctx.lineWidth = 2;
  const ang = Math.atan2(-Math.cos(g.th), -Math.sin(g.th)); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.arc(tx, ty, r, ang - 0.5, ang + 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2865B8'; ctx.beginPath(); ctx.arc(tx, ty, 4, 0, 7); ctx.fill();
}
$('#mini').addEventListener('pointerdown', e => { const r = e.currentTarget.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; S3D.CAM.goal.tx = (fx - 0.5) * S3D.BW; S3D.CAM.goal.tz = (fy - 0.5) * S3D.BD; });

/* ---------- main loop ---------- */
let last = performance.now(), stepOnce = false;
function frame(now) {
  if (window.CS && CS.hidden && !CS.mirror) { last = now; requestAnimationFrame(frame); return; }   // a platform page covers the lab: skip simulation + rendering
  if (window.CS && CS.hidden && CS.mirror && glOK) {   // home hero: run the real scene with a slow orbit and copy it into the page
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.running && S.comps.length) { for (let i = 0; i < 6; i++) { const r = ENG.step(dt * S.speed / 6); S.ok = r.ok; S.v = r.v; } S.t += dt * S.speed; }
    if (CS.preRender) { try { CS.preRender(dt); } catch (e) { console.error(e); } } else if (!S3D.settings.reduced) S3D.CAM.goal.th += dt * 0.14;
    let vmax = 1; S.comps.forEach(c => { if (c.t === 'V') vmax = Math.max(vmax, Math.abs(c.v)); });
    S3D.camStep(dt); S3D.update(dt, S.comps, vmax, S.running); S3D.render();
    try { CS.mirror(cv); } catch (e) {}
    requestAnimationFrame(frame); return;
  }
  const dtR = Math.min(0.05, (now - last) / 1000); last = now;
  if ((S.running || stepOnce) && S.comps.length) {
    const sim = (stepOnce && !S.running ? 1 / 60 : dtR) * S.speed, sub = 10; stepOnce = false;
    const burnt = new Set(S.comps.filter(c => c.burnt).map(c => c.id));
    for (let i = 0; i < sub; i++) { const r = ENG.step(sim / sub); S.ok = r.ok; S.v = r.v; }
    S.t += sim;
    const nb = S.comps.filter(c => c.burnt && !burnt.has(c.id)); if (nb.length) { S3D.setCircuit(S.comps); applySel(); props(); toast(`${nameMap[nb[0].id]} burned out: too much current`); }
    const c = byId(S.sel); if (c && c.t !== 'G') { S.scope.push({ t: S.t, v: c.t === 'V' ? (c.vb || 0) - (c.va || 0) : c.V || 0, i: Math.abs(c.I || 0) }); if (S.scope.length > 600) S.scope.shift(); }
    S.trend.push({ t: S.t, i: S.comps.filter(x => x.t === 'V').reduce((s, x) => s + Math.abs(x.I || 0), 0) }); if (S.trend.length > 300) S.trend.shift();
  }
  if (glOK) {
    let vmax = 1; S.comps.forEach(c => { if (c.t === 'V') vmax = Math.max(vmax, Math.abs(c.v)); });
    const moved = S3D.camStep(dtR); S3D.update(dtR, S.comps, vmax, S.running); S3D.render(); placeLabels();
    if (moved && S.frame % 4 === 0) markView();
    $('#lgHi').textContent = '+' + eng(vmax, 'V', 2); $('#lgMin').textContent = '−' + eng(vmax, 'V', 2);
  }
  S.frame++;
  if (S.frame % 6 === 0) { live(); drawWave($('#scope'), S.scope, false); if (!$('#drawer').classList.contains('closed')) drawWave($('#bigScope'), S.scope, true, bigHover); drawTrend(); probeReadoutLive(); summary(); }
  if (S.frame % 10 === 0) drawMini();
  if (window.CS && CS.onFrame && S.frame % 8 === 0) { try { CS.onFrame(); } catch (e) { console.error(e); } }
  if (S.frame % 20 === 0) { warnInto($('#ovWarn')); drawerList(); }
  requestAnimationFrame(frame);
}
function probeReadoutLive() { if (!$('#probe').hidden && S.probeA) probeReadout(); }
function summary() {
  const bat = S.comps.filter(c => c.t === 'V'), I = bat.reduce((s, c) => s + Math.abs(c.I || 0), 0), Pw = bat.reduce((s, c) => s + (c.I || 0) * ((c.vb || 0) - (c.va || 0)), 0);
  let vmx = 0; for (let i = 0; i < S.v.length; i++) vmx = Math.max(vmx, Math.abs(S.v[i]));
  const set = (id, s) => { const n = $(id); if (n.textContent !== s) n.textContent = s; };
  set('#mT', eng(S.t, 's', 3)); set('#stT', eng(S.t, 's', 3)); set('#mI', eng(I, 'A')); set('#mP', eng(Pw, 'W')); set('#mV', eng(vmx, 'V'));
  const w = warnList(); set('#mW', String(w.length)); $('#mWw').className = 'met' + (w.some(x => x[1] === 'bad') ? ' bad' : w.length ? ' warn' : '');
  const st = $('#status'); st.className = 'status ' + (!S.ok ? 'err' : S.running ? 'run' : ''); set('#stTxt', !S.ok ? 'Solver error' : S.running ? 'Running' : 'Paused');
}
function drawerList() { const el = $('#dlist'); if ($('#drawer').classList.contains('closed')) return; warnInto(el); const c = byId(S.sel); $('#dTitle').textContent = c ? `Waveform · ${nameMap[c.id]}` : 'Waveform · select a part'; }

/* ---------- toolbar wiring ---------- */
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
function setRunning(r) { S.running = r; ['#bPlay', '#bPlay2'].forEach(s => $(s).innerHTML = r ? PAUSE : PLAY); $('#bStep').disabled = r; summary(); }
$('#bPlay').onclick = $('#bPlay2').onclick = () => setRunning(!S.running);
$('#bStep').onclick = () => { stepOnce = true; };
$('#bReset').onclick = () => { S.comps.forEach(c => c.burnt = false); ENG.reset(S.comps); S.t = 0; S.scope = []; S.trend = []; S3D.setCircuit(S.comps); applySel(); props(); toast('Simulation restarted at t = 0'); };
$('#speed').onchange = e => { S.speed = +e.target.value; S.scope = []; };
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
function updateButtons() { $('#bUndo').disabled = !S.hist.length; $('#bRedo').disabled = !S.fut.length; }
$('#bNew').onclick = () => { if (!S.comps.length) return; confirmBox('Start a new circuit?', 'The current board will be cleared. You can still undo.', 'Clear board', () => { commit(); load([]); toast('New circuit'); }); };
$('#bSave').onclick = saveFile;
function saveFile() { const blob = new Blob([JSON.stringify({ app: 'circuit-sandbox', version: 2, parts: S.comps.map(strip) }, null, 1)], { type: 'application/json' }); offer(blob, 'circuit.json', 'Saved circuit.json'); }
$('#bOpen').onclick = () => $('#file').click();
$('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const parts = Array.isArray(j) ? j : j.parts; if (!Array.isArray(parts) || !parts.every(p => P[p.t] && isFinite(p.x1) && isFinite(p.y1))) throw 0; commit(); load(parts); S3D.fit(S.comps); toast(`Opened ${f.name}`); } catch (err) { toast('That file isn’t a Circuit Sandbox circuit'); } e.target.value = ''; };
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
function b32enc(str) { const by = new TextEncoder().encode(str); let out = '', buf = 0, n = 0; for (const b of by) { buf = (buf << 8) | b; n += 8; while (n >= 5) { out += B32[(buf >>> (n - 5)) & 31]; n -= 5; } } if (n > 0) out += B32[(buf << (5 - n)) & 31]; return out; }
function b32dec(s) { const by = []; let buf = 0, n = 0; for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) throw new Error('bad'); buf = (buf << 5) | v; n += 5; if (n >= 8) { by.push((buf >>> (n - 8)) & 255); n -= 8; } } return new TextDecoder().decode(new Uint8Array(by)); }
$('#bShare').onclick = async () => { const code = b32enc(snapshot()); try { history.replaceState(null, '', '#c-' + code); } catch (e) {} try { await navigator.clipboard.writeText(location.href); toast('Share link copied'); } catch (e) { toast('Share link is in the address bar'); } };
$('#bShot').onclick = () => { const url = S3D.screenshot(); fetch(url).then(r => r.blob()).then(b => offer(b, 'circuit-sandbox.png', 'Screenshot exported')); };
/* Files: inside the Claude artifact viewer, saves go through its downloads capability (viewer confirms);
   opened as a plain file/page, a normal browser download is used. */
let DLNS; const dlReady = (window.claude && window.claude.use) ? window.claude.use('downloads').then(n => (DLNS = n)).catch(() => (DLNS = null)) : Promise.resolve(DLNS = undefined);
async function offer(blob, name, okMsg) {
  await dlReady;
  if (DLNS) {
    try { await DLNS.save({ filename: name, data: blob }); toast(okMsg); }
    catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled' : e && e.code === 'rate_limited' ? 'A save prompt is already open' : 'Saving isn’t available here'); }
    return;
  }
  if (DLNS === null) { toast('Saving isn’t available in this view'); return; }
  const url = URL.createObjectURL(blob); dl(url, name); setTimeout(() => URL.revokeObjectURL(url), 4000); toast(okMsg);
}
function dl(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
$('#views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) view(b.dataset.view); });
function view(v) { S3D.preset(v); markView(v); }
function markView(force) {
  const g = S3D.CAM.goal; let v = force; if (!v) { for (const [k, p] of Object.entries({ top: [0, 0.0001], iso: [0.62, 0.92], front: [0, 1.32], side: [Math.PI / 2, 1.32], under: [0.35, Math.PI - 0.6] })) { const dth = Math.abs(((g.th - p[0]) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); if (dth < 0.06 && Math.abs(g.ph - p[1]) < 0.06) v = k; } }
  $$('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === v)); chip(currentHint());
}
const currentHint = () => S.tool === 'sel' ? null : S.tool === 'probe' ? 'Measure: click two gold pads to compare voltages' : S.tool === 'G' ? 'Ground: click a grid point' : `${P[S.tool].name}: drag between two grid points, or click to drop one`;
$('#bFit').onclick = () => S3D.fit(S.comps);
$('#bCenter').onclick = () => { const c = byId(S.sel); if (!c) { toast('Select a part first'); return; } const x = c.t === 'G' ? c.x1 : (c.x1 + c.x2) / 2, y = c.t === 'G' ? c.y1 : (c.y1 + c.y2) / 2; S3D.CAM.goal.tx = (x - S3D.CX) / S3D.U; S3D.CAM.goal.tz = (y - S3D.CY) / S3D.U; S3D.CAM.goal.r = Math.min(S3D.CAM.goal.r, 22); };
$('#bCamReset').onclick = () => { view('iso'); S3D.fit(S.comps); };
$('#bZin').onclick = () => S3D.zoom(0.8); $('#bZout').onclick = () => S3D.zoom(1.25);
$('#bEx').onclick = $('#bEmptyEx').onclick = () => modal(examplesHTML(), drawExThumbs);
$('#bKeys').onclick = () => modal(keysHTML());
$('#bDrawer').onclick = () => openDrawer($('#drawer').classList.contains('closed'));
function openDrawer(open) { $('#drawer').classList.toggle('closed', !open); $('#bDrawer').classList.toggle('on', open); if (open) { sizeBig(); drawerList(); } }
function sizeBig() { const c = $('#bigScope'), r = c.getBoundingClientRect(); c.width = Math.max(300, r.width * devicePixelRatio); c.height = Math.max(120, r.height * devicePixelRatio); }
let gripY = null; $('#grip').addEventListener('pointerdown', e => { gripY = e.clientY; e.target.setPointerCapture(e.pointerId); });
$('#grip').addEventListener('pointermove', e => { if (gripY === null) return; const d = $('#drawer'), h = d.getBoundingClientRect().height - (e.clientY - gripY); gripY = e.clientY; d.style.setProperty('--dh', Math.max(160, Math.min(window.innerHeight * 0.6, h)) + 'px'); sizeBig(); });
$('#grip').addEventListener('pointerup', () => gripY = null);
$('#bLibX').onclick = () => panel('lib', false); $('#bLibO').onclick = () => panel('lib', true); $('#bPropX').onclick = () => panel('props', false); $('#bPropO').onclick = () => panel('props', true);
function panel(which, open) { $('#ws').classList.toggle(which === 'lib' ? 'nolib' : 'noprops', !open); $(which === 'lib' ? '#bLibO' : '#bPropO').hidden = open; setTimeout(() => { S3D.resize(); sizeBig(); }, 380); }

/* view & effects menu */
const FX = [['particles', 'Current particles', 'fx'], ['glow', 'LED light & glow', 'fx'], ['shadows', 'Soft shadows', 'fx'], ['reflections', 'Studio reflections', 'fx'], ['labels', 'Part labels', 'ui'], ['nodeV', 'Node voltages', 'ui'], ['currents', 'Current values', 'ui'], ['legend', 'Voltage legend', 'ui'], ['mini', 'Minimap', 'ui'], ['reduced', 'Reduce motion', 'fx'], ['quality', 'High-resolution rendering', 'q']];
function fxMenu() {
  const on = (k, kind) => kind === 'ui' ? S.ui[k] : kind === 'q' ? S3D.settings.quality === 'high' : S3D.settings[k];
  $('#fxMenu').innerHTML = '<h5>Simulation visuals</h5>' + FX.slice(0, 4).map(r => row(r, on)).join('') + '<h5>Overlays</h5>' + FX.slice(4, 9).map(r => row(r, on)).join('') + '<h5>Performance</h5>' + FX.slice(9).map(r => row(r, on)).join('');
  function row([k, label, kind], on) { return `<div class="mrow" data-fx="${k}" data-kind="${kind}" role="switch" aria-checked="${on(k, kind)}">${label}<span class="tg${on(k, kind) ? ' on' : ''}"></span></div>`; }
}
$('#bFx').onclick = e => { e.stopPropagation(); const m = $('#fxMenu'); m.hidden = !m.hidden; if (!m.hidden) fxMenu(); };
$('#fxMenu').addEventListener('click', e => {
  e.stopPropagation(); const r = e.target.closest('[data-fx]'); if (!r) return; const k = r.dataset.fx, kind = r.dataset.kind;
  if (kind === 'ui') { S.ui[k] = !S.ui[k]; buildLabels(); $('#legend').hidden = !S.ui.legend; $('#mini').hidden = !S.ui.mini; }
  else if (kind === 'q') S3D.apply({ quality: S3D.settings.quality === 'high' ? 'balanced' : 'high' });
  else S3D.apply({ [k]: !S3D.settings[k] });
  savePrefs(); fxMenu();
});
document.addEventListener('click', () => { $('#fxMenu').hidden = true; });

/* ---------- modals ---------- */
function modal(inner, after) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${inner}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); const ex = e.target.closest('[data-ex]'); if (ex) { loadExample(+ex.dataset.ex); closeModal(); } const ok = e.target.closest('[data-ok]'); if (ok && m._ok) { m._ok(); closeModal(); } });
  m.addEventListener('pointermove', e => { const card = e.target.closest('.ex'); $$('.ex').forEach(x => { if (x !== card) x.style.transform = ''; }); if (!card || S3D.settings.reduced) return; const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; card.style.transform = `rotateY(${px * 12}deg) rotateX(${-py * 12}deg) translateZ(12px)`; });
  document.body.appendChild(m); if (after) after(m); const f = m.querySelector('button'); if (f) f.focus(); return m; }
function closeModal() { $$('.modal').forEach(m => m.remove()); }
function confirmBox(title, text, okLabel, fn) { const m = modal(`<div class="shh"><div><h2>${title}</h2><p>${text}</p></div></div><div style="display:flex;justify-content:flex-end;gap:8px;padding:8px 20px 20px"><button class="ib" data-close style="height:36px;padding:0 14px">Cancel</button><button class="ib primary" data-ok style="height:36px;padding:0 14px">${okLabel}</button></div>`); m.querySelector('.sheet').style.maxWidth = '440px'; m._ok = fn; }
const X = '<button class="ib" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
function examplesHTML() { return `<div class="shh"><div><h2>Example circuits</h2><p>Each one demonstrates a real concept using the same simulation engine. Open one, then click its parts.</p></div>${X}</div><div class="exg">${EXAMPLES.map((e, i) => `<button class="ex" data-ex="${i}"><div class="th"><canvas width="560" height="240" data-thumb="${i}"></canvas></div><div class="tx"><span class="tag">${e.tag}</span><h3>${e.title}</h3><p>${e.desc}</p></div></button>`).join('')}</div>`; }
function drawExThumbs(m) {
  m.querySelectorAll('[data-thumb]').forEach(c => {
    const e = EXAMPLES[+c.dataset.thumb], ctx = c.getContext('2d'), pts = e.parts.flatMap(p => p.t === 'G' ? [[p.x1, p.y1]] : [[p.x1, p.y1], [p.x2, p.y2]]);
    const x0 = Math.min(...pts.map(p => p[0])) - 60, x1 = Math.max(...pts.map(p => p[0])) + 60, y0 = Math.min(...pts.map(p => p[1])) - 40, y1 = Math.max(...pts.map(p => p[1])) + 50;
    const s = Math.min(c.width / (x1 - x0), c.height / (y1 - y0)), ox = (c.width - (x1 - x0) * s) / 2, oy = (c.height - (y1 - y0) * s) / 2, M = (x, y) => [ox + (x - x0) * s, oy + (y - y0) * s];
    const col = { W: TC('--text3'), R: '#E2C896', V: '#2865B8', C: '#4A7FC8', L: '#C8743A', D: '#C8483A', S: TC('--ink') };
    e.parts.forEach(p => { if (p.t === 'G') { const [x, y] = M(p.x1, p.y1); ctx.strokeStyle = TC('--ink'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 10, y + 6); ctx.lineTo(x + 10, y + 6); ctx.moveTo(x - 6, y + 11); ctx.lineTo(x + 6, y + 11); ctx.stroke(); return; }
      const [a, b] = M(p.x1, p.y1), [cc, d] = M(p.x2, p.y2); ctx.strokeStyle = TC('--text3'); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(cc, d); ctx.stroke();
      if (p.t !== 'W') { const mx = (a + cc) / 2, my = (b + d) / 2, hz = Math.abs(cc - a) > Math.abs(d - b); ctx.fillStyle = p.t === 'D' ? ENG.LED_HEX[p.color || 'red'] : col[p.t]; ctx.shadowColor = p.t === 'D' ? ctx.fillStyle : 'transparent'; ctx.shadowBlur = p.t === 'D' ? 14 : 0; ctx.beginPath(); ctx.roundRect(mx - (hz ? 22 : 10), my - (hz ? 10 : 22), hz ? 44 : 20, hz ? 20 : 44, 6); ctx.fill(); ctx.shadowBlur = 0; } });
  });
}
function keysHTML() { const r = (a, b) => `<div><span>${a}</span><span>${b}</span></div>`, k = s => s.split(' ').map(x => `<span class="kbd">${x}</span>`).join(' ');
  return `<div class="shh"><div><h2>Keyboard shortcuts</h2><p>Everything here also has a button.</p></div>${X}</div><div class="short">
  <h4>Build</h4>${r('Battery · Resistor · Capacitor', k('B R C'))}${r('Inductor · LED · Switch', k('I L S'))}${r('Wire · Ground', k('W G'))}${r('Select tool · cancel', k('Esc'))}${r('Measure voltages', k('M'))}${r('Rotate 90° · flip direction', k('Shift+R X'))}${r('Duplicate · delete', k('Ctrl+D Del'))}${r('Undo · redo', k('Ctrl+Z Ctrl+Y'))}
  <h4>Camera</h4>${r('Top · 3D · Front · Side · Under', k('1 2 3 4 5'))}${r('Reset camera · fit circuit', k('0 F'))}${r('Center on selection', k('C'))}${r('Zoom', k('+ −'))}${r('Orbit', 'drag empty board')}${r('Pan', 'right-drag / Shift-drag')}${r('Exploded view · replay assembly', k('E A'))}${r('Annotations · lessons strip', k('N T'))}${r('Search everything', k('Ctrl+K'))}
  <h4>Simulation</h4>${r('Run / pause', k('Space'))}${r('Single step (paused)', k('.'))}${r('Save · open', k('Ctrl+S Ctrl+O'))}${r('This list', k('?'))}</div>`; }

/* ---------- keyboard ---------- */
document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea') || (window.CS && CS.hidden) || document.querySelector('.cmd,.onb')) return; const k = e.key, mod = e.ctrlKey || e.metaKey, c = byId(S.sel);
  if (mod && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k.toLowerCase() === 'd') { e.preventDefault(); duplicate(c); return; }
  if (mod && k.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
  if (mod && k.toLowerCase() === 'o') { e.preventDefault(); $('#file').click(); return; }
  if (mod || e.altKey) return;
  if (k === 'Escape') { if ($('.modal')) return closeModal(); drag = null; S3D.setGhost(null); setTool('sel'); return; }
  if ((k === 'Delete' || k === 'Backspace') && c) { e.preventDefault(); remove(c.id); return; }
  if (k === ' ') { e.preventDefault(); setRunning(!S.running); return; }
  if (k === '.') { stepOnce = true; return; }
  if (k === '?') { modal(keysHTML()); return; }
  if ('12345'.includes(k)) { view(['top', 'iso', 'front', 'side', 'under'][+k - 1]); return; }
  if (k === '0') { $('#bCamReset').click(); return; } if (k === 'f' || k === 'F') { S3D.fit(S.comps); return; }
  if (k === '+' || k === '=') { S3D.zoom(0.8); return; } if (k === '-') { S3D.zoom(1.25); return; }
  if (k === 'R' && e.shiftKey) { rotate(c); return; } if (k === 'x' || k === 'X') { flip(c); return; }
  if (k === 'c' && c && !S.tool.match(/^[A-Z]$/) && e.shiftKey === false && false) return;
  const map = { w: 'W', r: 'R', b: 'V', l: 'D', c: 'C', i: 'L', s: 'S', g: 'G', m: 'probe' };
  if (map[k]) setTool(S.tool === map[k] ? 'sel' : map[k]);
});

/* ---------- examples (same circuits, same engine) ---------- */
const LOOP = (x0, y0, x1, y1, v) => [{ t: 'V', x1: x0, y1: y1 - 100, x2: x0, y2: y0 + 100, v }, { t: 'W', x1: x0, y1: y0 + 100, x2: x0, y2: y0 }, { t: 'W', x1: x0, y1: y1, x2: x0, y2: y1 - 100 }, { t: 'G', x1: x0, y1: y1 }];
const EXAMPLES = [
  { tag: 'Start here', title: 'Light an LED (Arduino 5 V)', desc: 'Why every LED needs a resistor. Close the switch.', sel: 'D', hint: 'Click the switch to close it',
    parts: [...LOOP(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 220 }, { t: 'W', x1: 680, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color: 'red' }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'Ohm’s law', title: 'Voltage divider', desc: 'Two resistors split 9 V. Probe the middle node.', sel: 'R2', nodeV: true, hint: 'Vout = 9 V × 4.7k ÷ 14.7k ≈ 2.88 V',
    parts: [...LOOP(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 700, y2: 220 }, { t: 'R', x1: 700, y1: 220, x2: 700, y2: 380, v: 10000 }, { t: 'R', x1: 700, y1: 380, x2: 700, y2: 540, v: 4700 }, { t: 'W', x1: 700, y1: 380, x2: 900, y2: 380 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'Series & parallel', title: 'Splitting current', desc: 'Two equal parallel resistors share the current 50/50.', sel: 'R1', currents: true, hint: 'R2 and R3 each carry half of R1’s current',
    parts: [...LOOP(340, 220, 340, 540, 6), { t: 'R', x1: 340, y1: 220, x2: 560, y2: 220, v: 100 }, { t: 'W', x1: 560, y1: 220, x2: 700, y2: 220 }, { t: 'R', x1: 700, y1: 220, x2: 700, y2: 460, v: 200 }, { t: 'W', x1: 700, y1: 220, x2: 860, y2: 220 }, { t: 'R', x1: 860, y1: 220, x2: 860, y2: 460, v: 200 }, { t: 'W', x1: 860, y1: 460, x2: 700, y2: 460 }, { t: 'W', x1: 700, y1: 460, x2: 700, y2: 540 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'Time constant', title: 'Charging a capacitor', desc: 'RC = 10 kΩ × 100 µF = 1 s. Watch the blue ring fill.', sel: 'C', hint: 'Close the switch: 63% charged after 1 s',
    parts: [...LOOP(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 10000 }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'C', x1: 760, y1: 220, x2: 760, y2: 300, v: 100e-6 }, { t: 'W', x1: 760, y1: 300, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'Magnetism', title: 'Inductor ramp-up', desc: 'L/R = 1 H ÷ 100 Ω = 10 ms, shown at 0.01× speed.', sel: 'L', speed: 0.01, hint: 'Close the switch: current ramps up, the field loops brighten',
    parts: [...LOOP(340, 220, 340, 540, 5), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: 100 }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'L', x1: 760, y1: 220, x2: 760, y2: 340, v: 1 }, { t: 'W', x1: 760, y1: 340, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'What not to do', title: 'LED with no resistor', desc: '9 V straight into an LED. Close the switch… if you dare.', sel: 'D', hint: 'Close the switch to see why LEDs need a resistor',
    parts: [...LOOP(340, 220, 340, 540, 9), { t: 'W', x1: 340, y1: 220, x2: 480, y2: 220 }, { t: 'S', x1: 480, y1: 220, x2: 580, y2: 220, on: false }, { t: 'W', x1: 580, y1: 220, x2: 760, y2: 220 }, { t: 'D', x1: 760, y1: 220, x2: 760, y2: 300, color: 'blue' }, { t: 'W', x1: 760, y1: 300, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }] },
  { tag: 'Energy storage', title: 'LED fade-out', desc: 'A capacitor keeps the LED glowing after the switch opens.', sel: 'D', hint: 'Open the switch: the capacitor powers the LED as it fades',
    parts: [...LOOP(300, 220, 300, 540, 9), { t: 'W', x1: 300, y1: 220, x2: 380, y2: 220 }, { t: 'S', x1: 380, y1: 220, x2: 480, y2: 220, on: true }, { t: 'W', x1: 480, y1: 220, x2: 600, y2: 220 }, { t: 'C', x1: 600, y1: 220, x2: 600, y2: 300, v: 1000e-6 }, { t: 'W', x1: 600, y1: 300, x2: 600, y2: 540 }, { t: 'W', x1: 600, y1: 220, x2: 700, y2: 220 }, { t: 'R', x1: 700, y1: 220, x2: 820, y2: 220, v: 330 }, { t: 'W', x1: 820, y1: 220, x2: 880, y2: 220 }, { t: 'D', x1: 880, y1: 220, x2: 880, y2: 300, color: 'green' }, { t: 'W', x1: 880, y1: 300, x2: 880, y2: 540 }, { t: 'W', x1: 880, y1: 540, x2: 300, y2: 540 }] },
];
function pick(spec) { const m = String(spec).match(/^([A-Z])(\d*)$/); if (!m) return null; const l = S.comps.filter(c => c.t === m[1]); const c = l[(+m[2] || 1) - 1]; return c ? c.id : null; }
function loadExample(i) {
  const e = EXAMPLES[i]; commit(); load(e.parts);
  S.speed = e.speed || 1; $('#speed').value = String(S.speed); S.ui.nodeV = !!e.nodeV; S.ui.currents = !!e.currents;
  select(pick(e.sel)); setTool('sel'); S3D.fit(S.comps); if (!S3D.isTop()) view('iso'); toast(`${e.title} · ${e.hint}`);
}

/* ---------- persistence ---------- */
function save() { try { localStorage.setItem('circuit-sandbox', S.lastSnap); } catch (e) {} }
function savePrefs() { try { localStorage.setItem('cs-prefs', JSON.stringify({ ui: S.ui, fx: { particles: S3D.settings.particles, glow: S3D.settings.glow, shadows: S3D.settings.shadows, reflections: S3D.settings.reflections, quality: S3D.settings.quality, reduced: S3D.settings.reduced } })); } catch (e) {} }
function loadPrefs() { try { const p = JSON.parse(localStorage.getItem('cs-prefs') || 'null'); if (p) { Object.assign(S.ui, p.ui || {}); S3D.apply(p.fx || {}); } } catch (e) {} $('#legend').hidden = !S.ui.legend; $('#mini').hidden = !S.ui.mini; }
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------- boot ---------- */
function boot() {
  setRunning(true);
  try { S3D.init(cv); } catch (err) { glOK = false; console.error(err); }
  if (!glOK) { $('#loading').classList.add('done'); $('#stage').insertAdjacentHTML('beforeend', '<div class="glfail"><div><h3 style="color:var(--text);font-family:var(--display)">3D graphics are unavailable</h3><p>Your browser couldn’t start WebGL. Try Chrome, Edge or Firefox with hardware acceleration turned on.</p></div></div>'); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) S3D.apply({ reduced: true });
  loadPrefs();
  $('#loadMsg').textContent = 'Building components…';
  setTimeout(() => {
    try { THUMBS = S3D.thumbnails(['V', 'R', 'C', 'L', 'D', 'W', 'S', 'G']); } catch (e) { THUMBS = {}; }
    buildLibrary();
    let list = null; const m = location.hash.match(/^#c-([a-z2-7]+)$/);
    if (m) { try { list = JSON.parse(b32dec(m[1])); } catch (e) { toast('That share link is broken: opened an example instead'); } }
    if (!list) { try { const s = localStorage.getItem('circuit-sandbox'); if (s) { const l = JSON.parse(s); if (Array.isArray(l) && l.length) list = l; } } catch (e) {} }
    S3D.resize();
    if (list) { load(list); S3D.fit(S.comps); } else { loadExample(0); }
    // cinematic entrance: start high and far, glide into the 3D view
    const g = S3D.CAM.goal, c = S3D.CAM.cur; Object.assign(c, { ...g, r: g.r * 2.1, th: g.th - 1.4, ph: 0.35 });
    view('iso'); setTool('sel');
    $('#loading').classList.add('done');
    
    CS.ready = true; dispatchEvent(new Event('cs-ready'));
    requestAnimationFrame(frame);
  }, 30);
}
$('#bIntro').onclick = () => { $('#intro').hidden = true; try { localStorage.setItem('cs-intro', '1'); } catch (e) {} };
addEventListener('resize', () => { S3D.resize(); sizeBig(); });
function setFx(k, val) {
  const r = FX.find(f => f[0] === k); if (!r) return; const kind = r[2];
  if (kind === 'ui') { S.ui[k] = !!val; buildLabels(); $('#legend').hidden = !S.ui.legend; $('#mini').hidden = !S.ui.mini; }
  else if (kind === 'q') S3D.apply({ quality: val ? 'high' : 'balanced' });
  else S3D.apply({ [k]: !!val });
  savePrefs();
}
function fxState() { const o = {}; FX.forEach(([k, label, kind]) => o[k] = { label, on: kind === 'ui' ? !!S.ui[k] : kind === 'q' ? S3D.settings.quality === 'high' : !!S3D.settings[k] }); return o; }
function setSpeed(v) { S.speed = v; $('#speed').value = String(v); }
window.CS = { TC, parseVal, offer, thumbs: () => THUMBS, S, ENG, S3D, P, loadExample, EXAMPLES, LOOP, view, select, byId, load, commit, names, warnList, setTool, toast, eng, setFx, fxState, setSpeed, panel, strip,
  ready: false, onFrame: null };
boot();
})();
