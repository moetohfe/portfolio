/* ===== Circuit Academy · Arduino Studio =====
   Editor (syntax highlight, line numbers, error markers) · the real interpreter (arduino.js) running on a live
   virtual Uno · interactive devices · 2D robot arena with differential-drive physics · Serial Monitor with input ·
   auto-graded exercises · save · Arduino-IDE-ready .zip export · AI code help (Claude via the sample capability). */
(function () {
'use strict';
const A = window.ACADEMY, CS = window.CS, AR = window.ARDUINO, SK = window.SKETCHES, esc = A.esc, $ = s => document.querySelector(s);
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = { play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>', check: '<path d="m5 12 5 5L20 7"/>', reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8"/>', dl: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5h10"/>', send: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>', clear: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>' };

/* ---------------- state ---------------- */
const ST = { cur: null, kind: 'ex', code: '', name: '', hw: [], running: false, runner: null, board: null, speed: 1, raf: 0, last: 0, warn: [], tab: 'ex', sound: false, ai: null };
const P = () => A.P();
const saveDraft = () => { try { localStorage.setItem('ca-studio', JSON.stringify({ id: ST.cur && ST.cur.id, kind: ST.kind, code: ST.code, name: ST.name })); } catch (e) {} };

/* ---------------- live board (devices + robot) ---------------- */
function LiveBoard(hw) {
  const b = AR.TestBoard({}); b.dev = {}; b.floatWarned = {};
  hw.forEach(d => { if (d.type === 'button') b.dev['btn' + d.pin] = false; if (d.type === 'pir') b.dev['pir' + d.pin] = false; if (d.type === 'pot') b.dev['pot' + d.pin] = 512; if (d.type === 'ldr') b.dev.light = 70; if (d.type === 'temp') b.dev.tempC = 22; if (d.type === 'ultra') b.dev.dist = 80; });
  const robot = hw.find(d => d.type === 'robot');
  b.digitalRead = p => {
    const btn = hw.find(d => d.type === 'button' && d.pin === p);
    if (btn) { const pressed = b.dev['btn' + p]; if (pressed) return 0; if (b.modes[p] === 2) return 1; if (!b.floatWarned[p]) { b.floatWarned[p] = 1; b.warn(`Pin ${p} is floating while the button is released (no pull-up), so it reads random values. Use pinMode(${p}, INPUT_PULLUP).`); } return Math.random() < 0.5 ? 1 : 0; }
    if (hw.find(d => d.type === 'pir' && d.pin === p)) return b.dev['pir' + p] ? 1 : 0;
    if (robot && (p === robot.irL || p === robot.irR)) return ARENA.ir(p === robot.irL ? -1 : 1) ? 1 : 0;
    if (robot && p === robot.echo) return 0;
    return b.pins[p] || 0;
  };
  b.analogRead = p => {
    const k = p >= 14 ? p : p + 14;
    if (hw.find(d => d.type === 'pot' && d.pin === k)) return Math.round(b.dev['pot' + k]);
    if (hw.find(d => d.type === 'ldr' && d.pin === k)) return Math.round(40 + b.dev.light * 9.4 + (Math.random() - 0.5) * 6);
    if (hw.find(d => d.type === 'temp' && d.pin === k)) return Math.max(0, Math.min(1023, Math.round((0.5 + 0.01 * b.dev.tempC) / 5 * 1023 + (Math.random() - 0.5) * 2)));
    return Math.round(Math.random() * 40 + 300);   // unconnected analog pin floats
  };
  b.pulseIn = (pin, level, timeout) => {
    const u = hw.find(d => d.type === 'ultra' && d.echo === pin); let d = null;
    if (u) d = b.dev.dist; else if (robot && pin === robot.echo) d = ARENA.sonar();
    if (d == null || d > 400) return { width: 0, waited: Math.min(timeout, 30000) };
    const w = Math.round(d * 58.2); return w > timeout ? { width: 0, waited: timeout } : { width: w, waited: w + 400 };
  };
  b.warn = msg => { ST.warn.push(msg); con('warn', msg); };
  const _tone = b.tone, _no = b.noTone; b.tone = (p, f, dur) => { _tone(p, f); audio(f); if (dur) setTimeout(() => { if (b.tones[p] === f) { b.tones[p] = 0; audio(0); } }, dur / ST.speed); }; b.noTone = p => { _no(p); audio(0); };
  b.serialWrite = s => { b.serial += s; serialOut(s); };
  return b;
}

/* ---------------- 2D robot arena: differential drive + sensors ---------------- */
const ARENA = {
  mode: 'free', W: 300, H: 200, r: { x: 40, y: 100, th: 0 }, obstacles: [], path: [], trail: [],
  setup(mode) {
    this.mode = mode; this.trail = [];
    this.obstacles = mode === 'obstacle' ? [[120, 30, 30, 50], [200, 120, 50, 26], [90, 140, 26, 40], [240, 30, 24, 40], [160, 80, 18, 18]] : [];
    if (mode === 'line') { this.path = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2; this.path.push([150 + 105 * Math.cos(a) + 18 * Math.cos(3 * a), 100 + 62 * Math.sin(a)]); } this.r = { x: this.path[0][0], y: this.path[0][1], th: Math.PI / 2 }; }
    else this.r = { x: 40, y: 100, th: 0 };
  },
  hit(x, y) { if (x < 0 || y < 0 || x > this.W || y > this.H) return true; return this.obstacles.some(([ox, oy, w, h]) => x >= ox && x <= ox + w && y >= oy && y <= oy + h); },
  sonar() { const { x, y, th } = this.r; for (let d = 2; d <= 400; d += 0.5) { const px = x + Math.cos(th) * (8 + d), py = y + Math.sin(th) * (8 + d); if (this.hit(px, py)) return d; } return 401; },
  ir(side) { if (this.mode !== 'line') return false; const { x, y, th } = this.r; const fx = x + Math.cos(th) * 7 - Math.sin(th) * side * 2.4, fy = y + Math.sin(th) * 7 + Math.cos(th) * side * 2.4; return this.distToPath(fx, fy) < 1.6; },
  distToPath(px, py) { let m = 1e9; const P = this.path; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i]; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(px - ax - t * dx, py - ay - t * dy)); } return m; },
  step(dt, b, rb) {
    const side = (a, c, en) => ((b.pins[a] ? 1 : 0) - (b.pins[c] ? 1 : 0)) * ((b.pwm[en] ?? (b.pins[en] ? 255 : 0)) / 255);
    const L = side(rb.in1, rb.in2, rb.ena), R = side(rb.in3, rb.in4, rb.enb), v = 42, wb = 13;
    const vl = L * v, vr = R * v, lin = (vl + vr) / 2, ang = (vr - vl) / wb;
    this.motor = [L, R];
    const n = Math.max(1, Math.ceil(dt / 0.01));
    for (let k = 0; k < n; k++) {
      const h = dt / n, th = this.r.th - ang * h, nx = this.r.x + Math.cos(th) * lin * h, ny = this.r.y + Math.sin(th) * lin * h;
      this.r.th = th; if (!this.hit(nx + Math.cos(th) * 7, ny + Math.sin(th) * 7) && !this.hit(nx, ny)) { this.r.x = nx; this.r.y = ny; } else this.bumped = true;
    }
    if (!this.trail.length || Math.hypot(this.trail[this.trail.length - 1][0] - this.r.x, this.trail[this.trail.length - 1][1] - this.r.y) > 1.5) { this.trail.push([this.r.x, this.r.y]); if (this.trail.length > 600) this.trail.shift(); }
  },
  draw(cv) {
    if (!cv) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w * d) { cv.width = w * d; cv.height = h * d; }
    const g = cv.getContext('2d'), s = Math.min(w / this.W, h / this.H) * d, ox = (w * d - this.W * s) / 2, oy = (h * d - this.H * s) / 2; const dark = document.documentElement.dataset.theme === 'dark';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, ox, oy);
    g.fillStyle = dark ? '#151c27' : '#FBFAF5'; g.fillRect(0, 0, this.W, this.H);
    g.strokeStyle = dark ? 'rgba(148,163,184,.12)' : 'rgba(120,112,92,.14)'; g.lineWidth = 0.4; for (let x = 0; x <= this.W; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.H); g.stroke(); } for (let y = 0; y <= this.H; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(this.W, y); g.stroke(); }
    g.strokeStyle = dark ? '#cbd5e1' : '#242424'; g.lineWidth = 1.6; g.strokeRect(0, 0, this.W, this.H);
    if (this.mode === 'line') { g.strokeStyle = '#111'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.beginPath(); this.path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    this.obstacles.forEach(([x, y, ow, oh]) => { g.fillStyle = dark ? '#334155' : '#E6DFCD'; g.fillRect(x, y, ow, oh); g.strokeStyle = dark ? '#cbd5e1' : '#242424'; g.lineWidth = 1; g.strokeRect(x, y, ow, oh); });
    g.strokeStyle = 'rgba(40,101,184,.45)'; g.lineWidth = 0.8; g.setLineDash([2, 2]); g.beginPath(); this.trail.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
    const { x, y, th } = this.r;
    if (this.mode === 'obstacle' || this.sonarOn) { const dd = Math.min(this.sonar(), 400); g.fillStyle = 'rgba(43,165,126,.12)'; g.beginPath(); g.moveTo(x + Math.cos(th) * 8, y + Math.sin(th) * 8); g.arc(x + Math.cos(th) * 8, y + Math.sin(th) * 8, dd, th - 0.13, th + 0.13); g.closePath(); g.fill(); }
    g.save(); g.translate(x, y); g.rotate(th);
    g.fillStyle = dark ? '#e2e8f0' : '#242424'; g.fillRect(-6, -8.6, 9, 2.6); g.fillRect(-6, 6, 9, 2.6);
    g.fillStyle = dark ? '#2865B8' : '#2865B8'; g.strokeStyle = dark ? '#e2e8f0' : '#242424'; g.lineWidth = 0.9; g.beginPath(); g.roundRect(-9, -6.5, 18, 13, 3); g.fill(); g.stroke();
    g.fillStyle = '#C9CED6'; g.fillRect(8, -3.4, 2.6, 2.4); g.fillRect(8, 1, 2.6, 2.4);
    if (this.mode === 'line') [-1, 1].forEach(sd => { g.fillStyle = this.ir(sd) ? '#D98B45' : '#2BA57E'; g.beginPath(); g.arc(7, sd * 2.4, 1.1, 0, 7); g.fill(); });
    g.restore();
  },
};

/* ---------------- audio (only after a click, as browsers require) ---------------- */
let actx = null, osc = null;
function audio(f) { if (!ST.sound) { if (osc) { try { osc.stop(); } catch (e) {} osc = null; } return; } try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (!f) { if (osc) { osc.stop(); osc = null; } return; } if (!osc) { osc = actx.createOscillator(); const gn = actx.createGain(); gn.gain.value = 0.04; osc.type = 'square'; osc.connect(gn).connect(actx.destination); osc.start(); } osc.frequency.value = f; } catch (e) {} }

/* ---------------- syntax highlighting ---------------- */
const KW = new Set(['void', 'int', 'long', 'float', 'double', 'bool', 'boolean', 'byte', 'char', 'unsigned', 'const', 'static', 'volatile', 'String', 'word', 'short', 'if', 'else', 'for', 'while', 'do', 'return', 'break', 'continue', 'switch', 'case', 'default', 'true', 'false', 'Servo', 'uint8_t', 'uint16_t', 'uint32_t', 'int16_t', 'int32_t', 'size_t']);
const FN = new Set(['pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds', 'millis', 'micros', 'map', 'constrain', 'min', 'max', 'abs', 'pow', 'sqrt', 'random', 'randomSeed', 'pulseIn', 'tone', 'noTone', 'setup', 'loop', 'Serial', 'attach', 'write', 'print', 'println', 'begin', 'available', 'read']);
const CONST = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'PI', 'HEX', 'BIN', 'DEC']);
function highlight(src) {
  let out = '', i = 0; const n = src.length; const e = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; out += `<i class="hc">${e(src.slice(i, j))}</i>`; i = j; continue; }
    if (c === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out += `<i class="hc">${e(src.slice(i, j))}</i>`; i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } j = Math.min(n, j + 1); out += `<i class="hs">${e(src.slice(i, j))}</i>`; i = j; continue; }
    if (c === '#' && (i === 0 || src[i - 1] === '\n')) { let j = src.indexOf('\n', i); if (j < 0) j = n; out += `<i class="hp">${e(src.slice(i, j))}</i>`; i = j; continue; }
    if (/[0-9]/.test(c)) { let j = i; while (j < n && /[0-9a-fA-FxXbB.uUlL]/.test(src[j])) j++; out += `<i class="hn">${e(src.slice(i, j))}</i>`; i = j; continue; }
    if (/[A-Za-z_]/.test(c)) { let j = i; while (j < n && /\w/.test(src[j])) j++; const w = src.slice(i, j); out += KW.has(w) ? `<i class="hk">${w}</i>` : FN.has(w) ? `<i class="hf">${w}</i>` : CONST.has(w) ? `<i class="hq">${w}</i>` : w; i = j; continue; }
    out += e(c); i++;
  }
  return out + '\n';
}

/* ---------------- view ---------------- */
function view(pg) {
  if (!ST.cur) { let d = null; try { d = JSON.parse(localStorage.getItem('ca-studio') || 'null'); } catch (e) {} const pool = d && d.kind === 'exr' ? SK.EXR : SK.EX; const it = d && pool.find(x => x.id === d.id); load(it || SK.EX[0], it ? d.kind : 'ex', d && it ? d.code : null, d && d.name); }
  pg.innerHTML = `<div class="studio">
    <header class="sh"><div class="st"><div class="eyebrow">Arduino Studio</div><input id="skName" class="sk-name" value="${esc(ST.name)}" aria-label="Sketch name" spellcheck="false"></div>
      <div class="sbar">
        <button class="btn sm" id="sVerify" data-tip="Check the code without running (Ctrl+R)">${SV(IC.check)}Verify</button>
        <button class="btn sm pri" id="sRun">${SV(IC.play)}Run</button>
        <button class="btn sm" id="sReset" data-tip="Restart the sketch from setup()">${SV(IC.reset)}Restart</button>
        <select class="inp sm" id="sSpeed" aria-label="Simulation speed"><option value="0.25">¼× speed</option><option value="0.5">½× speed</option><option value="1" selected>1× real time</option><option value="2">2× speed</option><option value="5">5× speed</option></select>
        <span class="sp2"></span>
        <button class="btn sm" id="sSave">${SV(IC.save)}Save</button>
        <button class="btn sm" id="sZip" data-tip="A .zip that opens in the Arduino IDE">${SV(IC.dl)}Download</button>
        <button class="btn sm" id="sCopy" aria-label="Copy code">${SV(IC.copy)}</button>
      </div></header>
    <div class="sgrid2">
      <aside class="slist"><div class="stabs" role="tablist"><button data-t="ex">Projects</button><button data-t="exr">Exercises</button><button data-t="mine">Saved</button></div><div id="sList" class="slist-b"></div></aside>
      <section class="scode">
        <div id="sGoal"></div>
        <div class="ed" id="ed"><div class="gut" id="gut" aria-hidden="true"></div><div class="edw"><pre class="hl" id="hl" aria-hidden="true"></pre><textarea id="src" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Arduino code editor"></textarea></div></div>
        <div class="cons" id="cons" aria-live="polite"></div>
        <div class="smon"><div class="smh"><b>Serial Monitor</b><span class="muted" id="smBaud">9600 baud</span><span class="sp2"></span><button class="ib" id="smClear" aria-label="Clear the serial monitor">${SV(IC.clear)}</button></div><pre id="smOut" class="smo"></pre><form class="smi" id="smForm"><input id="smIn" placeholder="Send to the board (e.g. F)…" autocomplete="off" aria-label="Send text to the board"><button class="btn sm" type="submit">Send</button></form></div>
      </section>
      <section class="shw"><div class="shw-h"><b>Virtual hardware</b><span class="muted" id="hwState">stopped</span><label class="snd"><input type="checkbox" id="sSound"> Sound</label></div><div id="hw" class="hw"></div>
        <div class="aip"><div class="aih"><b>${SV(IC.spark)}AI code help</b></div><div class="aib"><button class="lbtn" data-ai="explain">Explain this code</button><button class="lbtn" data-ai="debug">Why isn’t it working?</button><button class="lbtn" data-ai="next">What should I add next?</button></div><div id="aiOut" class="aio"></div></div></section>
    </div></div>`;
  const src = $('#src'); src.value = ST.code; syncEd();
  src.addEventListener('input', () => { ST.code = src.value; syncEd(); saveDraft(); markers([]); });
  src.addEventListener('scroll', () => { $('#hl').scrollTop = src.scrollTop; $('#hl').scrollLeft = src.scrollLeft; $('#gut').scrollTop = src.scrollTop; });
  src.addEventListener('keydown', edKeys);
  $('#skName').addEventListener('change', e => { ST.name = e.target.value.trim() || 'Sketch'; saveDraft(); });
  $('#sVerify').onclick = verify; $('#sRun').onclick = () => ST.running ? stop() : run(); $('#sReset').onclick = () => { stop(); run(); };
  $('#sSpeed').onchange = e => ST.speed = +e.target.value; $('#sSpeed').value = String(ST.speed);
  $('#sSave').onclick = saveSketch; $('#sZip').onclick = downloadZip; $('#sCopy').onclick = () => navigator.clipboard.writeText(ST.code).then(() => CS.toast('Code copied'), () => CS.toast('Copy isn’t allowed here. Select the code and press Ctrl+C'));
  $('#smClear').onclick = () => { $('#smOut').textContent = ''; };
  $('#smForm').addEventListener('submit', e => { e.preventDefault(); const t = $('#smIn').value; if (!t) return; if (!ST.board) { CS.toast('Run the sketch first'); return; } for (const ch of t) ST.board.serialIn.push(ch.charCodeAt(0)); $('#smIn').value = ''; serialOut('› ' + t + '\n', true); });
  $('#sSound').checked = ST.sound; $('#sSound').onchange = e => { ST.sound = e.target.checked; if (!ST.sound) audio(0); };
  pg.querySelector('.stabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { ST.tab = b.dataset.t; drawList(); } });
  $('#sList').addEventListener('click', onList);
  pg.querySelector('.aib').addEventListener('click', e => { const b = e.target.closest('[data-ai]'); if (b) aiHelp(b.dataset.ai); });
  ST.tab = ST.kind === 'exr' ? 'exr' : ST.tab; drawList(); drawGoal(); drawHW(); con('info', 'Press Run to start the sketch on the virtual Uno.');
  const tick = now => { if (!document.contains(src)) { stop(); return; } ST.raf = requestAnimationFrame(tick); frame(now); };
  cancelAnimationFrame(ST.raf); ST.raf = requestAnimationFrame(tick);
}
function edKeys(e) {
  const t = e.target;
  if (e.key === 'Tab') { e.preventDefault(); const s = t.selectionStart; t.setRangeText('  ', s, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); }
  else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { const s = t.selectionStart, line = t.value.slice(0, s).split('\n').pop(), ind = (line.match(/^\s*/) || [''])[0] + (/[{(]\s*$/.test(line) ? '  ' : ''); e.preventDefault(); t.setRangeText('\n' + ind, s, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); ST.running ? (stop(), run()) : run(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') { e.preventDefault(); verify(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopPropagation(); saveSketch(); }
}
function syncEd() { $('#hl').innerHTML = highlight(ST.code); const n = ST.code.split('\n').length; $('#gut').innerHTML = Array.from({ length: n }, (_, i) => `<span data-l="${i + 1}">${i + 1}</span>`).join(''); }
function markers(list) { $$('#gut span').forEach(s => s.className = ''); list.forEach(m => { const s = $(`#gut span[data-l="${m.line}"]`); if (s) s.className = m.kind; }); }
const $$ = s => [...document.querySelectorAll(s)];
function con(kind, msg, line) { const c = $('#cons'); if (!c) return; if (kind === 'reset') { c.innerHTML = ''; return; } const d = document.createElement('div'); d.className = 'cl2 ' + kind; d.innerHTML = `${line ? `<button class="ln" data-line="${line}">Line ${line}</button>` : ''}<span>${esc(msg)}</span>`; c.appendChild(d); while (c.children.length > 40) c.firstChild.remove(); c.scrollTop = c.scrollHeight; d.querySelector('.ln') && (d.querySelector('.ln').onclick = () => jump(line)); }
function jump(line) { const t = $('#src'), lines = t.value.split('\n'); let pos = 0; for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1; t.focus(); t.setSelectionRange(pos, pos + (lines[line - 1] || '').length); t.scrollTop = Math.max(0, (line - 4) * 20); }
let serialBuf = '';
function serialOut(s, mine) { const o = $('#smOut'); if (!o) return; if (mine) { o.insertAdjacentHTML('beforeend', `<span class="me">${esc(s)}</span>`); } else o.insertAdjacentText('beforeend', s); if (o.textContent.length > 20000) o.textContent = o.textContent.slice(-12000); o.scrollTop = o.scrollHeight; serialBuf = (serialBuf + s).slice(-2000); }

/* ---------------- compile / run ---------------- */
function verify() {
  con('reset'); const c = AR.compile(ST.code); const all = [...c.errors.map(x => ({ ...x, kind: 'err' })), ...c.warnings.map(x => ({ ...x, kind: 'warn' }))];
  markers(all); if (c.ok) con('ok', `Compiled: no errors${c.warnings.length ? `, ${c.warnings.length} warning${c.warnings.length > 1 ? 's' : ''}` : ''}.`);
  c.errors.forEach(x => con('err', x.msg, x.line)); c.warnings.forEach(x => con('warn', x.msg, x.line)); return c;
}
function run() {
  const c = verify(); if (!c.ok) { CS.toast('Fix the highlighted error first'); return; }
  ST.warn = []; serialBuf = ''; $('#smOut').textContent = '';
  ST.board = LiveBoard(ST.hw); const rb = ST.hw.find(d => d.type === 'robot'); if (rb) ARENA.setup(rb.mode);
  ST.runner = AR.Runner(c.ast, ST.board); ST.running = true; ST.last = 0; ST.lastUs = 0;
  $('#sRun').innerHTML = SV(IC.stop) + 'Stop'; $('#sRun').classList.remove('pri'); $('#hwState').textContent = 'running'; $('#hwState').className = 'on';
  con('info', 'Running on the virtual Uno.');
  const P0 = P(); P0.studio = P0.studio || { runs: 0, done: {} }; P0.studio.runs++; if (P0.studio.runs === 1) A.logEvent('start', 'Ran a first sketch in Arduino Studio'); A.save();
}
function stop() {
  if (!ST.running) return; ST.running = false; audio(0);
  const r = $('#sRun'); if (r) { r.innerHTML = SV(IC.play) + 'Run'; r.classList.add('pri'); } const h = $('#hwState'); if (h) { h.textContent = 'stopped'; h.className = ''; }
}
function frame(now) {
  if (!ST.running) { drawLive(); return; }
  const dt = ST.last ? Math.min(0.1, (now - ST.last) / 1000) : 0.016; ST.last = now;
  const b = ST.board, target = b.clock.us + dt * 1e6 * ST.speed; let res;
  try { res = ST.runner.runUntil(target, 80000); }
  catch (e) { stop(); con('err', e.message || String(e), e.line); markers([{ line: e.line, kind: 'err' }]); return; }
  const rb = ST.hw.find(d => d.type === 'robot'); const adv = (b.clock.us - (ST.lastUs || 0)) / 1e6; ST.lastUs = b.clock.us; if (rb && adv > 0) ARENA.step(Math.min(adv, 0.5), b, rb);
  const slow = res && res.busy; const hs = $('#hwState'); if (hs) hs.textContent = slow ? 'running · CPU-bound (slower than real time)' : `running · t = ${(b.clock.us / 1e6).toFixed(1)} s`;
  drawLive();
}

/* ---------------- hardware panel ---------------- */
const PINS = [...Array(14).keys()].map(i => 'D' + i).concat(['A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
function drawHW() {
  const box = $('#hw'); if (!box) return; const hw = ST.hw, robot = hw.find(d => d.type === 'robot');
  let h = `<div class="uno"><div class="uno-t"><b>Arduino Uno</b><small>ATmega328P · 5 V · 16 MHz</small></div><div class="pins">${PINS.map((n, i) => `<span class="pin${n.startsWith('D') && AR.PWM.has(i) ? ' pwm' : ''}" data-p="${i}" title="${n}${n.startsWith('D') && AR.PWM.has(i) ? ' (PWM ~)' : ''}"><i></i>${n.replace('D', '')}${n.startsWith('D') && AR.PWM.has(i) ? '~' : ''}</span>`).join('')}</div></div>`;
  if (robot) h += `<div class="arena"><canvas id="arena" aria-label="Robot arena"></canvas><div class="ar-b"><span id="arInfo" class="muted">${robot.mode === 'line' ? 'IR sensors: green = white floor, orange = black line' : robot.mode === 'obstacle' ? 'Green cone = ultrasonic beam' : 'Send F, B, L, R or S from the Serial Monitor'}</span><button class="lbtn" id="arReset">Reset robot</button></div><small class="muted">Click the arena to move the robot there.</small></div>`;
  h += `<div class="devs">${hw.filter(d => d.type !== 'robot').map(dev).join('')}${robot ? `<div class="dev"><div class="dh"><b>Motors (L298N)</b><small>ENA ${robot.ena} · IN1 ${robot.in1} · IN2 ${robot.in2} · ENB ${robot.enb} · IN3 ${robot.in3} · IN4 ${robot.in4}</small></div><div class="mot"><span>Left <i id="mL"></i></span><span>Right <i id="mR"></i></span></div></div>` : ''}</div>`;
  box.innerHTML = h;
  box.querySelectorAll('[data-btn]').forEach(b => { const p = +b.dataset.btn; const set = v => { if (ST.board) ST.board.dev['btn' + p] = v; b.classList.toggle('down', v); }; b.addEventListener('pointerdown', e => { e.preventDefault(); set(true); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, () => set(false))); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }); b.addEventListener('keyup', () => set(false)); });
  box.querySelectorAll('input[data-dev]').forEach(inp => inp.addEventListener('input', () => { if (!ST.board) return; const k = inp.dataset.dev; ST.board.dev[k] = +inp.value; }));
  box.querySelectorAll('[data-pir]').forEach(b => b.onclick = () => { if (!ST.board) { CS.toast('Run the sketch first'); return; } const k = 'pir' + b.dataset.pir; ST.board.dev[k] = !ST.board.dev[k]; b.classList.toggle('on', ST.board.dev[k]); b.textContent = ST.board.dev[k] ? 'Motion: yes (click to stop)' : 'Wave in front of the sensor'; });
  const ar = $('#arena'); if (ar) { if (!ST.running) ARENA.setup(robot.mode); ar.addEventListener('click', e => { const r = ar.getBoundingClientRect(), s = Math.min(r.width / ARENA.W, r.height / ARENA.H), ox = (r.width - ARENA.W * s) / 2, oy = (r.height - ARENA.H * s) / 2; const x = (e.clientX - r.left - ox) / s, y = (e.clientY - r.top - oy) / s; if (!ARENA.hit(x, y)) { ARENA.r.x = x; ARENA.r.y = y; ARENA.trail = []; } }); $('#arReset').onclick = () => ARENA.setup(robot.mode); }
}
function dev(d) {
  const lab = esc(d.label || d.type);
  switch (d.type) {
    case 'led': return `<div class="dev"><div class="dh"><b>${lab}</b></div><div class="led" data-led="${d.pin}" style="--lc:${({ red: '#E5484D', green: '#2BA57E', blue: '#3B82F6', yellow: '#F2B035', white: '#F7F5EF' })[d.color] || '#E5484D'}"><i></i><span class="muted" data-ledv="${d.pin}">off</span></div></div>`;
    case 'button': return `<div class="dev"><div class="dh"><b>${lab}</b><small>hold to press (or focus + Space)</small></div><button class="pbtn" data-btn="${d.pin}" aria-label="Push button on pin ${d.pin}"><i></i></button></div>`;
    case 'pot': return `<div class="dev"><div class="dh"><b>${lab}</b><small id="potv${d.pin}">512</small></div><input type="range" min="0" max="1023" value="512" data-dev="pot${d.pin}" aria-label="Potentiometer"></div>`;
    case 'ldr': return `<div class="dev"><div class="dh"><b>${lab}</b><small>room light</small></div><input type="range" min="0" max="100" value="70" data-dev="light" aria-label="Light level"><div class="rng"><span>dark</span><span>bright</span></div></div>`;
    case 'temp': return `<div class="dev"><div class="dh"><b>${lab}</b><small id="tmpv">22 °C</small></div><input type="range" min="-10" max="60" value="22" data-dev="tempC" aria-label="Temperature"></div>`;
    case 'pir': return `<div class="dev"><div class="dh"><b>${lab}</b></div><button class="lbtn" data-pir="${d.pin}">Wave in front of the sensor</button></div>`;
    case 'ultra': return `<div class="dev"><div class="dh"><b>${lab}</b><small id="usv">80 cm</small></div><input type="range" min="2" max="300" value="80" data-dev="dist" aria-label="Obstacle distance"><div class="rng"><span>2 cm</span><span>3 m</span></div></div>`;
    case 'servo': return `<div class="dev"><div class="dh"><b>${lab}</b><small data-servov="${d.pin}">90°</small></div><svg class="servo" viewBox="0 0 120 70" aria-hidden="true"><rect x="30" y="38" width="60" height="26" rx="4"/><g data-servo="${d.pin}" transform="rotate(0 60 40)"><rect x="56" y="6" width="8" height="38" rx="4"/></g><circle cx="60" cy="40" r="6"/></svg></div>`;
    case 'buzzer': return `<div class="dev"><div class="dh"><b>${lab}</b><small data-buzz="${d.pin}">silent</small></div><div class="buzz" data-buzzv="${d.pin}"><i></i><i></i><i></i></div></div>`;
  }
  return '';
}
function drawLive() {
  const b = ST.board; if (!b || !$('#hw')) return;
  $$('#hw .pin').forEach(p => { const n = +p.dataset.p, out = b.modes[n] === 1, v = out ? (b.pwm[n] ?? (b.pins[n] ? 255 : 0)) : 0; p.style.setProperty('--pv', (v / 255).toFixed(2)); p.classList.toggle('hi', v > 0); p.classList.toggle('in', b.modes[n] === 0 || b.modes[n] === 2); });
  $$('#hw [data-led]').forEach(l => { const p = +l.dataset.led, v = b.modes[p] === 1 ? (b.pwm[p] ?? (b.pins[p] ? 255 : 0)) : (b.pins[p] ? 60 : 0); l.style.setProperty('--lv', (v / 255).toFixed(2)); const t = l.querySelector('[data-ledv]'); t.textContent = v >= 255 ? 'on' : v > 0 ? `PWM ${v}/255 (${Math.round(v / 2.55)}%)` : 'off'; });
  $$('#hw [data-servo]').forEach(g => { const a = b.servos[+g.dataset.servo]; if (a != null) { g.setAttribute('transform', `rotate(${90 - a} 60 40)`); const t = $(`#hw [data-servov="${g.dataset.servo}"]`); if (t) t.textContent = a + '°'; } });
  $$('#hw [data-buzz]').forEach(s => { const f = b.tones[+s.dataset.buzz]; s.textContent = f ? f + ' Hz' : 'silent'; const v = $(`#hw [data-buzzv="${s.dataset.buzz}"]`); if (v) v.classList.toggle('on', !!f); });
  const pv = $('#hw [data-dev^="pot"]'); if (pv) { const s = $(`#potv${pv.dataset.dev.slice(3)}`); if (s) s.textContent = pv.value; }
  const tv = $('#hw [data-dev="tempC"]'); if (tv && $('#tmpv')) $('#tmpv').textContent = tv.value + ' °C';
  const uv = $('#hw [data-dev="dist"]'); if (uv && $('#usv')) $('#usv').textContent = uv.value + ' cm';
  const ar = $('#arena'); if (ar) { ARENA.draw(ar); const m = ARENA.motor || [0, 0]; const f = x => x === 0 ? 'stopped' : `${x > 0 ? 'forward' : 'reverse'} ${Math.round(Math.abs(x) * 100)}%`; if ($('#mL')) { $('#mL').textContent = f(m[0]); $('#mR').textContent = f(m[1]); } }
}

/* ---------------- lists: projects / exercises / saved ---------------- */
function drawList() {
  $$('.stabs button').forEach(b => b.classList.toggle('on', b.dataset.t === ST.tab));
  const box = $('#sList'), done = (P().studio || {}).done || {};
  if (ST.tab === 'ex') { const cats = [...new Set(SK.EX.map(e => e.cat))]; box.innerHTML = cats.map(c => `<div class="lgrp">${c}</div>${SK.EX.filter(e => e.cat === c).map(e => `<button class="li${ST.kind === 'ex' && ST.cur.id === e.id ? ' on' : ''}" data-ex="${e.id}"><b>${esc(e.title)}</b><small>${e.level} · ${esc(e.learn)}</small></button>`).join('')}`).join(''); }
  else if (ST.tab === 'exr') box.innerHTML = `<div class="lgrp">Auto-graded · ${SK.EXR.filter(x => done[x.id]).length}/${SK.EXR.length} done</div>` + SK.EXR.map(x => `<button class="li${ST.kind === 'exr' && ST.cur.id === x.id ? ' on' : ''}" data-exr="${x.id}"><b>${done[x.id] ? '✓ ' : ''}${esc(x.title)}</b><small>${x.level}</small></button>`).join('');
  else { const list = P().sketches || []; box.innerHTML = list.length ? list.map(s => `<div class="li sv"><button data-mine="${s.id}"><b>${esc(s.name)}</b><small>saved ${new Date(s.t).toLocaleDateString()}</small></button><button class="ib" data-del="${s.id}" aria-label="Delete ${esc(s.name)}">${SV(IC.clear)}</button></div>`).join('') : `<p class="muted" style="padding:12px;font-size:13px">Sketches you save appear here, stored with your progress.</p>`; }
}
function onList(e) {
  const b = e.target.closest('[data-ex],[data-exr],[data-mine],[data-del]'); if (!b) return;
  if (b.dataset.del) { const P0 = P(); P0.sketches = (P0.sketches || []).filter(s => s.id !== b.dataset.del); A.save(); drawList(); return; }
  stop();
  if (b.dataset.ex) load(SK.EX.find(x => x.id === b.dataset.ex), 'ex');
  else if (b.dataset.exr) load(SK.EXR.find(x => x.id === b.dataset.exr), 'exr');
  else { const s = (P().sketches || []).find(x => x.id === b.dataset.mine); if (!s) return; const base = SK.EX.find(x => x.id === s.base) || SK.EXR.find(x => x.id === s.base) || SK.EX[0]; load(base, SK.EXR.includes(base) ? 'exr' : 'ex', s.code, s.name); }
  $('#src').value = ST.code; $('#skName').value = ST.name; syncEd(); markers([]); con('reset'); con('info', ST.kind === 'exr' ? 'Edit the code, then press “Check my code”.' : 'Press Run to start the sketch on the virtual Uno.'); $('#smOut').textContent = ''; drawList(); drawGoal(); drawHW(); saveDraft();
}
function load(it, kind, code, name) { ST.cur = it; ST.kind = kind; ST.code = code || (kind === 'exr' ? it.start : it.code); ST.name = name || it.title; ST.hw = it.hw; ST.board = null; ST.aiCtx = null; }
function drawGoal() {
  const g = $('#sGoal'); if (!g) return; const it = ST.cur;
  if (ST.kind === 'exr') { const done = ((P().studio || {}).done || {})[it.id]; g.innerHTML = `<div class="goal"><div><span class="eyebrow">Exercise · ${it.level}</span><p>${esc(it.goal)}</p><details><summary>Hint</summary><p>${esc(it.hint)}</p></details><div id="gRes"></div></div><div class="gb"><button class="btn sm pri" id="gCheck">${SV(IC.check)}Check my code</button><button class="lbtn" id="gReset">Start over</button>${done ? '<span class="donechip">✓ Completed</span>' : ''}</div></div>`; $('#gCheck').onclick = grade; $('#gReset').onclick = () => { ST.code = it.start; $('#src').value = ST.code; syncEd(); saveDraft(); }; }
  else g.innerHTML = `<details class="explain2"><summary><b>${esc(it.title)}</b> · ${it.level} · learn ${esc(it.learn)}</summary><ul>${(it.explain || []).map(([k, v]) => `<li><code>${esc(k)}</code> ${esc(v)}</li>`).join('')}</ul></details>`;
}
function grade() {
  const it = ST.cur, out = $('#gRes'); let r; try { r = it.check(ST.code); } catch (e) { r = { pass: false, msg: e.message || String(e) }; }
  out.innerHTML = `<div class="gres ${r.pass ? 'ok' : 'no'}">${r.pass ? '✓ ' : ''}${esc(r.msg)}</div>`;
  if (r.pass) { const P0 = P(); P0.studio = P0.studio || { runs: 0, done: {} }; if (!P0.studio.done[it.id]) { P0.studio.done[it.id] = Date.now(); P0.xp += 30; A.logEvent('done', `Solved Arduino exercise: ${it.title}`); A.celebrate('Exercise passed · +30 XP'); A.save(); drawList(); drawGoal(); $('#gRes').innerHTML = `<div class="gres ok">✓ ${esc(r.msg)}</div>`; } }
  else { const c = AR.compile(ST.code); if (!c.ok) verify(); }
}
function saveSketch() {
  const P0 = P(); P0.sketches = P0.sketches || []; const ex = P0.sketches.find(s => s.name === ST.name && s.base === ST.cur.id);
  if (ex) { ex.code = ST.code; ex.t = Date.now(); } else { P0.sketches.unshift({ id: 's' + Date.now().toString(36), name: ST.name, code: ST.code, base: ST.cur.id, t: Date.now() }); P0.sketches = P0.sketches.slice(0, 40); }
  A.save(); CS.toast(`Saved “${ST.name}”`); if (ST.tab === 'mine') drawList();
}

/* ---------------- Arduino-IDE-ready zip (store method) ---------------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
function zip(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = CRC(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), name); off += 30 + name.length + data.length;
  });
  const csize = cen.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function downloadZip() {
  const base = (ST.name || 'Sketch').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Sketch';
  const wiring = ST.hw.map(d => d.type === 'robot' ? `Robot: L298N ENA=${d.ena} IN1=${d.in1} IN2=${d.in2} ENB=${d.enb} IN3=${d.in3} IN4=${d.in4}; HC-SR04 TRIG=${d.trig} ECHO=${d.echo}; IR left=${d.irL} right=${d.irR}` : `${d.label || d.type}`).join('\n- ');
  const readme = `${ST.name}\n${'='.repeat(ST.name.length)}\n\nMade in Circuit Academy · Arduino Studio.\n\nOpen ${base}/${base}.ino in the Arduino IDE, choose Tools > Board > Arduino Uno, and upload.\n\nWiring:\n- ${wiring}\n`;
  CS.offer(zip([{ name: `${base}/${base}.ino`, data: ST.code }, { name: `${base}/README.txt`, data: readme }]), `${base}.zip`, `Downloaded ${base}.zip: open the .ino inside with the Arduino IDE`);
}

/* ---------------- AI help (Claude via the sample capability) ---------------- */
async function aiHelp(kind) {
  const out = $('#aiOut'), T = A.T;
  if (!T || !T.fn) { out.innerHTML = `<p class="muted">AI help runs on Claude, so it works when Circuit Academy is opened on claude.ai.</p>`; return; }
  const c = AR.compile(ST.code), b = ST.board;
  const pinsNow = b ? Object.keys(b.modes).map(p => `pin ${p}: ${b.modes[p] === 1 ? 'OUTPUT' : b.modes[p] === 2 ? 'INPUT_PULLUP' : 'INPUT'}${b.modes[p] === 1 ? ' = ' + (b.pwm[p] ?? (b.pins[p] ? 255 : 0)) + '/255' : ''}`).join('; ') : 'sketch not running';
  const ask = { explain: 'Explain what this sketch does, section by section, for a beginner. Point out one Arduino concept worth remembering.', debug: 'The student says it is not working as expected. Find the most likely bugs (logic, wiring assumptions, timing, types such as 16-bit int overflow) using the compiler messages, serial output and pin states below. Explain each bug and show the corrected lines.', next: 'Suggest one small, concrete improvement or extension the student could add next, with the code to add and why it teaches something new.' }[kind];
  const prompt = `You are the Arduino tutor inside Circuit Academy's Arduino Studio. The sketch runs on a simulated Arduino Uno (16-bit int, 2 KB RAM, PWM on 3/5/6/9/10/11). Use only facts from the data below; never invent readings. Refer to code by line number. Format: short paragraphs, "- " bullets, code in \`backticks\` or short fenced blocks. Learner level: ${P().level || 'beginner'}. Keep it under 220 words.

TASK: ${ask}
${ST.kind === 'exr' ? `EXERCISE GOAL: ${ST.cur.goal}\n` : ''}SKETCH "${ST.name}" (line-numbered):
${ST.code.split('\n').map((l, i) => String(i + 1).padStart(3) + ' ' + l).join('\n').slice(0, 9000)}

WIRED HARDWARE: ${ST.hw.map(d => d.label || d.type).join('; ')}
COMPILER: ${c.ok ? 'compiles' : 'ERRORS: ' + c.errors.map(e => `line ${e.line}: ${e.msg}`).join('; ')}${c.warnings.length ? ' | WARNINGS: ' + c.warnings.map(e => `line ${e.line}: ${e.msg}`).join('; ') : ''}
RUNTIME WARNINGS: ${ST.warn.slice(-5).join(' | ') || 'none'}
PIN STATES NOW: ${pinsNow}
LAST SERIAL OUTPUT: ${serialBuf.slice(-600) || '(none)'}`;
  out.innerHTML = `<div class="think"><i></i><i></i><i></i>&nbsp;Reading your sketch…</div>`;
  try { const r = await T.fn(prompt, { cache: false, onText: ({ text }) => { out.innerHTML = A.renderMD(text); } }); out.innerHTML = A.renderMD(r.text); }
  catch (e) { out.innerHTML = `<p class="msg err">${esc(e && e.code === 'not_granted' ? 'Claude access wasn’t allowed for this app.' : e && e.code === 'rate_limited' ? 'Claude is busy or you’ve hit a usage limit. Try again shortly.' : 'The AI couldn’t be reached. Try again.')}</p>`; }
}

A.VIEWS.studio = view;
window.STUDIO = { ST, ARENA, highlight, zip };
})();
