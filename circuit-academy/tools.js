/* ===== Circuit Academy · Engineering tools, Challenges, Certificates, launch home sections =====
   Every tool reports the textbook answer AND the value the lab's own simulation engine gets for the
   same circuit (so the LED's real, non-ideal behaviour shows up). Every challenge is checked live. */
(function () {
'use strict';
const A = window.ACADEMY, CS = window.CS, $ = s => document.querySelector(s), esc = A.esc;
const E = (x, u, d) => CS.eng(x, u, d);
const pv = s => { const v = CS.parseVal(String(s || '')); return isFinite(v) ? v : NaN; };
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const nearestE12 = (v, up) => { if (!(v > 0)) return NaN; let best = null; for (let d = -1; d <= 7; d++) for (const m of E12) { const c = +(m * 10 ** d).toPrecision(3); if (up && c < v * 0.999) continue; if (!best || Math.abs(Math.log(c / v)) < Math.abs(Math.log(best / v))) best = c; } return best; };
const VF = () => CS.ENG.LED_VF;
const TC = v => CS.TC(v);
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

/* run a circuit through the real engine (isolated), then hand the engine back to the lab */
function simulate(parts, secs = 0.25, dt = 0.0005) {
  const cp = JSON.parse(JSON.stringify(parts)), G = CS.ENG;
  try { G.build(cp); if (G.reset) G.reset(cp); for (let t = 0; t < secs; t += dt) G.step(dt); } catch (e) { console.error(e); }
  try { G.build(CS.S.comps); } catch (e) {}
  return cp;
}
const L = (v) => CS.LOOP(340, 220, 340, 540, v);
const ohmLoop = (v, r) => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 760, y2: 220, v: r }, { t: 'W', x1: 760, y1: 220, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }];
const ledLoop = (v, r, color) => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 480, y2: 220 }, { t: 'R', x1: 480, y1: 220, x2: 640, y2: 220, v: r }, { t: 'W', x1: 640, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }];
const divLoop = (v, r1, r2) => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 700, y2: 220 }, { t: 'R', x1: 700, y1: 220, x2: 700, y2: 380, v: r1 }, { t: 'R', x1: 700, y1: 380, x2: 700, y2: 540, v: r2 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }];
const rcLoop = (v, r, c, on) => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: !!on }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: r }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'C', x1: 760, y1: 220, x2: 760, y2: 300, v: c }, { t: 'W', x1: 760, y1: 300, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }];
const rlLoop = (v, r, l) => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 420, y2: 220 }, { t: 'S', x1: 420, y1: 220, x2: 520, y2: 220, on: false }, { t: 'W', x1: 520, y1: 220, x2: 560, y2: 220 }, { t: 'R', x1: 560, y1: 220, x2: 680, y2: 220, v: r }, { t: 'W', x1: 680, y1: 220, x2: 760, y2: 220 }, { t: 'L', x1: 760, y1: 220, x2: 760, y2: 340, v: l }, { t: 'W', x1: 760, y1: 340, x2: 760, y2: 540 }, { t: 'W', x1: 760, y1: 540, x2: 340, y2: 540 }];
const RAILS = v => [...L(v), { t: 'W', x1: 340, y1: 220, x2: 700, y2: 220 }, { t: 'W', x1: 700, y1: 540, x2: 340, y2: 540 }];

/* =====================================================================
   ENGINEERING TOOLS
   ===================================================================== */
const BANDS = [['black', '#1b1b1b'], ['brown', '#7a4a22'], ['red', '#c8352b'], ['orange', '#e4822b'], ['yellow', '#e9c531'], ['green', '#2f8f4e'], ['blue', '#2d5fb3'], ['violet', '#7a4fb0'], ['gray', '#8c8c8c'], ['white', '#f4f4f4']];
const MULT = [...BANDS.slice(0, 8).map(([n, c], i) => [n, c, 10 ** i]), ['gold', '#c9a24a', 0.1], ['silver', '#b8bcc2', 0.01]];
const TOL = [['gold', '#c9a24a', '±5%'], ['silver', '#b8bcc2', '±10%'], ['brown', '#7a4a22', '±1%'], ['red', '#c8352b', '±2%']];
const TOOLS = [
  { id: 'ohm', name: 'Ohm’s law', icon: '<path d="M4 18h4a8 8 0 1 1 8 0h4"/>', desc: 'Enter any two of voltage, current and resistance.' },
  { id: 'led', name: 'LED resistor', icon: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z"/>', desc: 'Pick the series resistor for any LED and supply.' },
  { id: 'div', name: 'Voltage divider', icon: '<path d="M12 2v4M12 18v4"/><path d="m9 6 6 2-6 2 6 2-6 2 6 2"/>', desc: 'Get an output voltage, or find standard resistors for a target.' },
  { id: 'tau', name: 'RC / RL timing', icon: '<path d="M3 20c4 0 5-14 9-14s5 14 9 14"/>', desc: 'Time constants, settling time and cutoff frequency.' },
  { id: 'code', name: 'Resistor color code', icon: '<rect x="3" y="9" width="18" height="6" rx="3"/><path d="M8 9v6M11 9v6M14 9v6M18 9v6"/>', desc: 'Read the bands, or find the bands for a value.' },
];
let curTool = 'ohm';
function viewTools(pg) {
  const q = (location.hash.match(/^#tools-([a-z]+)$/) || [])[1] || ''; if (TOOLS.some(t => t.id === q)) curTool = q;
  pg.innerHTML = `<div class="wrap">
    <div class="lhead"><div><div class="eyebrow">Engineering tools</div><h1 class="h1" style="font-size:34px;margin-top:8px">Calculate it, then build it</h1><p class="lead" style="margin-top:8px">Each tool shows the textbook answer and what the lab’s simulation engine actually measures for that circuit. One click opens it on the 3D board.</p></div></div>
    <div class="tgrid"><nav class="tnav" role="tablist">${TOOLS.map(t => `<button role="tab" data-tool="${t.id}" class="${t.id === curTool ? 'on' : ''}" aria-selected="${t.id === curTool}">${SV(t.icon)}<span><b>${t.name}</b><small>${t.desc}</small></span></button>`).join('')}</nav>
    <section class="tpanel" id="tpanel" aria-live="polite"></section></div>
    <div class="sec-h" style="margin-top:44px"><h2 class="h2">Quick reference</h2></div>
    <div class="refgrid">${A.LESSONS.length ? window.CURRICULUM.GLOSSARY.map(([t, d]) => `<div class="ref"><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join('') : ''}</div></div>`;
  pg.querySelector('.tnav').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (!b) return; curTool = b.dataset.tool; pg.querySelectorAll('.tnav button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); drawTool(); });
  drawTool();
}
const field = (id, label, val, unit, help) => `<label class="tf"><span>${label}</span><div><input id="${id}" value="${esc(val)}" inputmode="decimal" autocomplete="off" spellcheck="false"><em>${unit}</em></div>${help ? `<small>${help}</small>` : ''}</label>`;
const outRow = (k, v, sub, cls) => `<div class="or ${cls ? 'o-' + cls : ''}"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
function drawTool() {
  const p = $('#tpanel'); if (!p) return; const T = TOOLS.find(t => t.id === curTool);
  const head = `<header class="tph"><div class="ic">${SV(T.icon)}</div><div><h2>${T.name}</h2><p>${T.desc}</p></div></header>`;
  if (curTool === 'ohm') {
    p.innerHTML = head + `<div class="tform">${field('oV', 'Voltage', '9', 'V')}${field('oI', 'Current', '', 'A', 'e.g. 20m = 20 mA')}${field('oR', 'Resistance', '470', 'Ω', 'e.g. 4.7k')}</div><p class="tnote2">Leave the value you want to find empty.</p><div class="tout" id="tout"></div>`;
    const run = () => {
      let V = pv($('#oV').value), I = pv($('#oI').value), R = pv($('#oR').value); const have = [V, I, R].filter(x => x > 0).length; const o = $('#tout');
      if (have < 2) { o.innerHTML = `<div class="tempty">Enter two values to solve for the third.</div>`; return; }
      if (!(V > 0)) V = I * R; else if (!(I > 0)) I = V / R; else if (!(R > 0)) R = V / I;
      if (Math.abs(V - I * R) > 1e-6 * V && [pv($('#oV').value), pv($('#oI').value), pv($('#oR').value)].every(x => x > 0)) { o.innerHTML = `<div class="tempty warn">Those three values don’t agree (V ≠ I × R). Clear one of them.</div>`; return; }
      const P = V * I, rate = P < 0.25 ? 'within a ¼ W resistor’s rating' : P < 0.5 ? 'needs a ½ W resistor' : P < 1 ? 'needs a 1 W resistor' : 'needs a power resistor';
      o.innerHTML = `<div class="ogrid">${outRow('Voltage', E(V, 'V'))}${outRow('Current', E(I, 'A'))}${outRow('Resistance', E(R, 'Ω'))}${outRow('Power', E(P, 'W'), rate, P >= 0.25 ? 'warn' : '')}</div>
        <div class="tfoot"><code>I = V ÷ R = ${E(V, 'V')} ÷ ${E(R, 'Ω')} = ${E(I, 'A')}</code><button class="btn pri" data-open>${SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/>')}Build it in the 3D lab</button></div>`;
      o.querySelector('[data-open]').onclick = () => A.openInLab(ohmLoop(+V.toPrecision(4), +R.toPrecision(4)), `Ohm’s law circuit: ${E(V, 'V')} across ${E(R, 'Ω')}`);
    };
    ['oV', 'oI', 'oR'].forEach(id => $('#' + id).addEventListener('input', run)); run();
  }
  if (curTool === 'led') {
    p.innerHTML = head + `<div class="tform">${field('lV', 'Supply voltage', '5', 'V')}<label class="tf"><span>LED color</span><div class="seg2" id="lC">${Object.keys(VF()).map(c => `<button data-c="${c}" class="${c === 'red' ? 'on' : ''}"><i class="sw" style="background:${'#' + CS.ENG.LED_HEX[c].toString(16).padStart(6, '0')}"></i>${c}</button>`).join('')}</div></label>${field('lI', 'Target current', '15m', 'A', 'Most indicator LEDs: 5–20 mA')}</div><div class="tout" id="tout"></div>`;
    let color = 'red';
    const run = () => {
      const V = pv($('#lV').value), I = pv($('#lI').value), vf = VF()[color], o = $('#tout');
      if (!(V > 0) || !(I > 0)) { o.innerHTML = `<div class="tempty">Enter the supply voltage and the current you want.</div>`; return; }
      if (V <= vf) { o.innerHTML = `<div class="tempty warn">${E(V, 'V')} is below a ${color} LED’s ≈${vf} V forward voltage, so it can’t light. Use a higher supply or put cells in series.</div>`; return; }
      const R = (V - vf) / I, Rs = nearestE12(R, true), sim = simulate(ledLoop(V, Rs, color)), d = sim.find(c => c.t === 'D'), r = sim.find(c => c.t === 'R');
      const Isim = Math.abs(d.I || 0), Pr = Math.abs((r.V || 0) * (r.I || 0));
      o.innerHTML = `<div class="ogrid">${outRow('Exact resistor', E(R, 'Ω'), `(${E(V, 'V')} − ${vf} V) ÷ ${E(I, 'A')}`)}${outRow('Standard value', E(Rs, 'Ω'), 'next E12 value up (safer)', 'hi')}${outRow('Simulated LED current', E(Isim, 'A'), d.burnt ? 'LED burned out!' : `with ${E(Rs, 'Ω')}, from the lab engine`, d.burnt ? 'warn' : 'ok')}${outRow('Resistor power', E(Pr, 'W'), Pr < 0.25 ? 'fine for a ¼ W resistor' : 'use a ½ W resistor or larger', Pr >= 0.25 ? 'warn' : '')}</div>
        <div class="tfoot"><code>The simulated LED drops a little more than ${vf} V, which is why the real current differs slightly from ${E(I, 'A')}.</code><button class="btn pri" data-open>${SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/>')}Build it in the 3D lab</button></div>`;
      o.querySelector('[data-open]').onclick = () => A.openInLab(ledLoop(V, Rs, color), `${color} LED with ${E(Rs, 'Ω')} from ${E(V, 'V')}`);
    };
    $('#lC').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; $('#lC').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); run(); });
    ['lV', 'lI'].forEach(id => $('#' + id).addEventListener('input', run)); run();
  }
  if (curTool === 'div') {
    p.innerHTML = head + `<div class="seg2" id="dMode" style="margin-bottom:16px"><button data-m="calc" class="on">I have two resistors</button><button data-m="design">I need a target voltage</button></div><div id="dForm"></div><div class="tout" id="tout"></div>`;
    let mode = 'calc';
    const form = () => {
      $('#dForm').innerHTML = mode === 'calc' ? `<div class="tform">${field('dV', 'Input voltage', '9', 'V')}${field('d1', 'R top (R1)', '10k', 'Ω')}${field('d2', 'R bottom (R2)', '4.7k', 'Ω')}</div>` : `<div class="tform">${field('dV', 'Input voltage', '5', 'V')}${field('dT', 'Target output', '3.3', 'V')}${field('dI', 'Max divider current', '1m', 'A', 'lower = less wasted power')}</div>`;
      $('#dForm').querySelectorAll('input').forEach(i => i.addEventListener('input', run)); run();
    };
    const run = () => {
      const o = $('#tout'), V = pv($('#dV').value); let r1, r2;
      if (mode === 'calc') { r1 = pv($('#d1').value); r2 = pv($('#d2').value); if (!(V > 0 && r1 > 0 && r2 > 0)) { o.innerHTML = `<div class="tempty">Enter the input voltage and both resistors.</div>`; return; } }
      else {
        const T = pv($('#dT').value), Imax = pv($('#dI').value); if (!(V > 0 && T > 0 && T < V && Imax > 0)) { o.innerHTML = `<div class="tempty">Enter an input voltage, a target below it, and a current limit.</div>`; return; }
        const minTot = V / Imax; let best = null;   // search every E12 pair whose total keeps the current under the limit
        for (let d1 = 1; d1 <= 6; d1++) for (const m1 of E12) for (let d2 = 1; d2 <= 6; d2++) for (const m2 of E12) {
          const a = +(m1 * 10 ** d1).toPrecision(3), b = +(m2 * 10 ** d2).toPrecision(3); if (a + b < minTot || a + b > minTot * 30) continue;
          const err = Math.abs(V * b / (a + b) - T); if (!best || err < best.err - 1e-9 || (Math.abs(err - best.err) < 1e-9 && a + b < best.a + best.b)) best = { a, b, err };
        }
        if (!best) { o.innerHTML = `<div class="tempty warn">No standard pair fits. Allow a little more current.</div>`; return; }
        r1 = best.a; r2 = best.b;
      }
      const Vo = V * r2 / (r1 + r2), I = V / (r1 + r2), sim = simulate(divLoop(V, r1, r2)), rb = sim.filter(c => c.t === 'R')[1], Vsim = Math.abs(rb.V || 0);
      o.innerHTML = `<div class="ogrid">${mode === 'design' ? outRow('R top (R1)', E(r1, 'Ω'), 'E12 standard', 'hi') + outRow('R bottom (R2)', E(r2, 'Ω'), 'E12 standard', 'hi') : ''}${outRow('Output voltage', E(Vo, 'V'), `simulated: ${E(Vsim, 'V')}${mode === 'design' ? ` · target ${E(pv($('#dT').value), 'V')}, off by ${E(Math.abs(Vo - pv($('#dT').value)), 'V')}` : ''}`, 'ok')}${outRow('Divider current', E(I, 'A'), `${E(V * I, 'W')} wasted as heat`)}${outRow('Ratio', (r2 / (r1 + r2)).toFixed(4), 'V_out ÷ V_in')}</div>
        <div class="tfoot"><code>V_out = ${E(V, 'V')} × ${E(r2, 'Ω')} ÷ (${E(r1, 'Ω')} + ${E(r2, 'Ω')})</code><button class="btn pri" data-open>${SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/>')}Build it in the 3D lab</button></div>
        ${mode === 'design' ? '<p class="tnote2">This is the closest pair of standard E12 values. For a tighter match, use 1% (E96) resistors or a trimmer potentiometer.</p>' : ''}<p class="tnote2">A load connected to the output sits in parallel with R2 and pulls the voltage down. Keep the load’s resistance at least 10× R2.</p>`;
      o.querySelector('[data-open]').onclick = () => A.openInLab(divLoop(V, r1, r2), `Divider: ${E(V, 'V')} → ${E(Vo, 'V')}`);
    };
    $('#dMode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $('#dMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); form(); });
    form();
  }
  if (curTool === 'tau') {
    p.innerHTML = head + `<div class="seg2" id="tMode" style="margin-bottom:16px"><button data-m="rc" class="on">RC (capacitor)</button><button data-m="rl">RL (inductor)</button></div><div id="tForm"></div><div class="tout" id="tout"></div>`;
    let mode = 'rc';
    const form = () => { $('#tForm').innerHTML = `<div class="tform">${field('tV', 'Supply', '5', 'V')}${field('tR', 'Resistance', mode === 'rc' ? '10k' : '100', 'Ω')}${mode === 'rc' ? field('tC', 'Capacitance', '100u', 'F', 'u = µ, e.g. 470u') : field('tL', 'Inductance', '1', 'H', 'm = milli, e.g. 220m')}</div>`; $('#tForm').querySelectorAll('input').forEach(i => i.addEventListener('input', run)); run(); };
    const run = () => {
      const o = $('#tout'), V = pv($('#tV').value), R = pv($('#tR').value), X = pv(mode === 'rc' ? $('#tC').value : $('#tL').value);
      if (!(V > 0 && R > 0 && X > 0)) { o.innerHTML = `<div class="tempty">Enter the supply, resistance and ${mode === 'rc' ? 'capacitance' : 'inductance'}.</div>`; return; }
      const tau = mode === 'rc' ? R * X : X / R, fc = 1 / (2 * Math.PI * tau);
      o.innerHTML = `<div class="ogrid">${outRow('Time constant τ', E(tau, 's'), mode === 'rc' ? 'R × C' : 'L ÷ R', 'hi')}${outRow('63% after', E(tau, 's'), mode === 'rc' ? `capacitor at ${E(V * 0.632, 'V')}` : `current at ${E(0.632 * V / R, 'A')}`)}${outRow('Settled (5τ)', E(5 * tau, 's'), '>99% of final value')}${outRow('Cutoff frequency', E(fc, 'Hz'), 'as a first-order filter')}</div>
        <canvas class="tchart" id="tch" height="180" aria-label="Charging curve"></canvas>
        <div class="tfoot"><code>${mode === 'rc' ? 'V_C(t) = V (1 − e^(−t/τ))' : 'I(t) = (V/R)(1 − e^(−t/τ))'}</code><button class="btn pri" data-open>${SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/>')}Build it in the 3D lab</button></div>`;
      drawCurve($('#tch'), tau, mode === 'rc' ? V : V / R, mode === 'rc' ? 'V' : 'A');
      o.querySelector('[data-open]').onclick = () => A.openInLab(mode === 'rc' ? rcLoop(V, R, X) : rlLoop(V, R, X), `Close the switch to watch τ = ${E(tau, 's')}${tau < 0.05 ? '. Tip: lower the speed to see it' : ''}`);
    };
    $('#tMode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $('#tMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); form(); });
    form();
  }
  if (curTool === 'code') {
    const sel = (id, list, v) => `<select id="${id}" class="inp">${list.map(([n], i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    p.innerHTML = head + `<div class="cc"><svg id="ccSvg" viewBox="0 0 360 90" role="img" aria-label="Resistor with color bands"></svg></div>
      <div class="tform">${'<label class="tf"><span>Band 1</span>' + sel('b1', BANDS, 4) + '</label><label class="tf"><span>Band 2</span>' + sel('b2', BANDS, 7) + '</label><label class="tf"><span>Multiplier</span>' + sel('b3', MULT, 2) + '</label><label class="tf"><span>Tolerance</span>' + sel('b4', TOL, 0) + '</label>'}</div>
      <div class="tform" style="margin-top:6px">${field('bv', 'Or type a value', '4.7k', 'Ω', 'Sets the bands for you (2 significant digits)')}</div><div class="tout" id="tout"></div>`;
    const run = () => {
      const a = +$('#b1').value, b = +$('#b2').value, m = MULT[+$('#b3').value], t = TOL[+$('#b4').value], R = (a * 10 + b) * m[2];
      const cols = [BANDS[a][1], BANDS[b][1], m[1], t[1]];
      $('#ccSvg').innerHTML = `<line x1="0" y1="45" x2="360" y2="45" stroke="#8c877a" stroke-width="5" stroke-linecap="round"/><rect x="70" y="18" width="220" height="54" rx="26" fill="#E8D2A6" stroke="#242424" stroke-width="2"/>${cols.map((c, i) => `<rect x="${[110, 140, 170, 238][i]}" y="19" width="16" height="52" fill="${c}" stroke="rgba(0,0,0,.25)"/>`).join('')}`;
      $('#tout').innerHTML = `<div class="ogrid">${outRow('Resistance', E(R, 'Ω'), `${BANDS[a][0]}-${BANDS[b][0]}-${m[0]}`, 'hi')}${outRow('Tolerance', t[2], `${E(R * (1 - parseFloat(t[2].slice(1)) / 100), 'Ω')} – ${E(R * (1 + parseFloat(t[2].slice(1)) / 100), 'Ω')}`)}${outRow('Standard series', A.TRACKS && window.CURRICULUM.isE12(R) ? 'E12 ✓' : 'not E12', window.CURRICULUM.isE12(R) ? 'easy to buy' : 'check E24/E96 stock')}${outRow('On 9 V it draws', E(9 / R, 'A'), E(81 / R, 'W'))}</div>
        <div class="tfoot"><code>(${a}·10 + ${b}) × ${m[2]} = ${E(R, 'Ω')}</code><button class="btn pri" data-open>${SV('<path d="M12 2 3 7v10l9 5 9-5V7z"/>')}Build it in the 3D lab</button></div>`;
      $('#tout').querySelector('[data-open]').onclick = () => A.openInLab(ohmLoop(9, R), `${E(R, 'Ω')} resistor on 9 V. Look at its bands in 3D`);
    };
    ['b1', 'b2', 'b3', 'b4'].forEach(id => $('#' + id).addEventListener('change', run));
    $('#bv').addEventListener('input', () => {
      const v = pv($('#bv').value); if (!(v >= 0.1)) return; let e = Math.floor(Math.log10(v)) - 1, d = Math.round(v / 10 ** e); if (d >= 100) { d = Math.round(d / 10); e++; }
      const mi = e >= 0 && e <= 7 ? e : e === -1 ? 8 : e === -2 ? 9 : -1; if (mi < 0) return;
      $('#b1').value = Math.floor(d / 10); $('#b2').value = d % 10; $('#b3').value = mi; run();
    });
    run();
  }
}
function drawCurve(cv, tau, final, unit) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth || 600, h = 180; cv.width = w * d; cv.height = h * d; const g = cv.getContext('2d'); g.scale(d, d);
  const pl = 52, pr = 14, pt = 12, pb = 28, W = w - pl - pr, H = h - pt - pb, X = t => pl + W * t / (5 * tau), Y = v => pt + H * (1 - v / final);
  g.font = '11px RobotoV, Roboto, sans-serif'; g.fillStyle = TC('--text2'); g.strokeStyle = TC('--line'); g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { g.beginPath(); g.moveTo(X(k * tau), pt); g.lineTo(X(k * tau), pt + H); g.stroke(); g.fillText(k + 'τ', X(k * tau) - 6, h - 9); }
  [0, 0.632, 1].forEach(f => { g.beginPath(); g.moveTo(pl, Y(final * f)); g.lineTo(pl + W, Y(final * f)); g.stroke(); g.fillText(CS.eng(final * f, unit, 2), 4, Y(final * f) + 4); });
  g.strokeStyle = '#2865B8'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i <= 200; i++) { const t = 5 * tau * i / 200, v = final * (1 - Math.exp(-t / tau)); i ? g.lineTo(X(t), Y(v)) : g.moveTo(X(t), Y(v)); } g.stroke();
  g.fillStyle = '#2BA57E'; g.beginPath(); g.arc(X(tau), Y(final * 0.632), 4.5, 0, 7); g.fill(); g.fillStyle = TC('--ink'); g.fillText('63% at τ = ' + CS.eng(tau, 's', 3), X(tau) + 8, Y(final * 0.632) - 6);
}

/* =====================================================================
   CHALLENGES · seeded, shareable, verified by the live simulation
   ===================================================================== */
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const DIFF = { e: { label: 'Easy', xp: 20, k: 1 }, m: { label: 'Medium', xp: 35, k: 0.5 }, h: { label: 'Hard', xp: 50, k: 0.25 } };
const TYPES = {
  led: { label: 'LED driver', icon: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z"/>', desc: 'Drive an LED at an exact current.',
    make(r, d) {
      const V = pick(r, [5, 9, 12]), color = pick(r, ['red', 'green', 'yellow', 'blue']), mA = pick(r, [6, 8, 10, 12, 15, 18]), tol = 0.16 * DIFF[d].k, vf = VF()[color];
      return { title: `${mA} mA ${color} indicator on ${V} V`, brief: `A ${color} LED is wired to a ${V} V supply, but the resistor is missing. There’s a gap in the top wire: drop a resistor into it.`,
        target: `Run the ${color} LED at <b>${mA} mA ± ${Math.round(tol * 100)}%</b>${d === 'h' ? ' using a <b>standard E12</b> resistor value' : ''}.`,
        hint: `Start from R = (V − V<sub>f</sub>) ÷ I = (${V} − ${vf}) ÷ ${mA / 1000} ≈ ${Math.round((V - vf) / (mA / 1000))} Ω, then fine-tune: the simulated LED drops slightly more than ${vf} V.`,
        start: () => [...L(V), { t: 'W', x1: 340, y1: 220, x2: 480, y2: 220 }, { t: 'W', x1: 600, y1: 220, x2: 820, y2: 220 }, { t: 'D', x1: 820, y1: 220, x2: 820, y2: 300, color }, { t: 'W', x1: 820, y1: 300, x2: 820, y2: 540 }, { t: 'W', x1: 820, y1: 540, x2: 340, y2: 540 }],
        check: c => c.all('D').some(x => !x.burnt && Math.abs(c.I(x) - mA / 1000) <= tol * mA / 1000) && (d !== 'h' || c.all('R').every(x => window.CURRICULUM.isE12(x.v))) };
    } },
  div: { label: 'Voltage reference', icon: '<path d="M12 2v4M12 18v4"/><path d="m9 6 6 2-6 2 6 2-6 2 6 2"/>', desc: 'Divide a supply down to an exact voltage.',
    make(r, d) {
      const V = pick(r, [5, 9, 12]), T = Math.round((1 + r() * (V - 2.2)) * 10) / 10, tol = +(0.16 * DIFF[d].k).toFixed(2), Imax = d === 'e' ? null : d === 'm' ? 2e-3 : 5e-4;
      return { title: `${T} V from ${V} V`, brief: `The rails are open on the right. Build a voltage divider between the top and bottom rail ends.`,
        target: `Make a node sit at <b>${T} V ± ${tol} V</b>${Imax ? ` while the supply current stays <b>below ${E(Imax, 'A')}</b>` : ''}.`,
        hint: `You need R_bottom ÷ (R_top + R_bottom) = ${(T / V).toFixed(3)}. The Voltage divider tool in Tools can find standard pairs.`,
        start: () => RAILS(V),
        check: c => window.CURRICULUM.divOK(c, V, T, tol) && (!Imax || c.I(c.first('V')) < Imax) };
    } },
  rc: { label: 'RC timer', icon: '<path d="M3 20c4 0 5-14 9-14s5 14 9 14"/>', desc: 'Hit a time constant with a fixed capacitor.',
    make(r, d) {
      const C = pick(r, [47e-6, 100e-6, 220e-6, 470e-6]), tau = pick(r, [0.5, 1, 2, 3, 4.7]), tol = 0.12 * DIFF[d].k;
      return { title: `τ = ${tau} s timer`, brief: `This RC circuit uses a ${E(C, 'F')} capacitor, which you may not change. Choose the resistor${d !== 'e' ? ', then prove it by charging the capacitor' : ''}.`,
        target: `Set τ = <b>${tau} s ± ${Math.round(tol * 100)}%</b>${d !== 'e' ? ' and close the switch until the capacitor passes <b>63% of 5 V</b>' : ''}${d === 'h' ? ' using an <b>E12</b> resistor' : ''}.`,
        hint: `R = τ ÷ C = ${tau} ÷ ${C} ≈ ${E(tau / C, 'Ω')}.`,
        start: () => rcLoop(5, 1000, C),
        check: c => { const R = c.first('R'), K = c.first('C'); if (!R || !K || Math.abs(K.v - C) > C * 1e-6) return false; const ok = Math.abs(R.v * K.v - tau) <= tau * tol; return ok && (d === 'e' || c.V(K) >= 3.16) && (d !== 'h' || window.CURRICULUM.isE12(R.v)); } };
    } },
  par: { label: 'Parallel load', icon: '<path d="M4 6h16M4 18h16M8 6v12M16 6v12"/>', desc: 'Draw an exact current with parallel resistors.',
    make(r, d) {
      const V = pick(r, [5, 6, 9, 12]), mA = pick(r, [15, 20, 25, 30, 40, 50]), tol = 0.1 * DIFF[d].k, n = d === 'h' ? 3 : 2;
      return { title: `${mA} mA from ${V} V, in parallel`, brief: `Connect resistors in parallel across the open rails so that they all see the full ${V} V.`,
        target: `Draw <b>${mA} mA ± ${Math.round(tol * 100)}%</b> from the battery using at least <b>${n} resistors in parallel</b>, each across the full supply.`,
        hint: `The total resistance must be ${V} ÷ ${mA / 1000} ≈ ${Math.round(V / (mA / 1000))} Ω. ${n} equal resistors in parallel each need ${n}× that value.`,
        start: () => RAILS(V),
        check: c => { const v = c.first('V'); return v && Math.abs(c.I(v) - mA / 1000) <= tol * mA / 1000 && c.all('R').filter(x => c.V(x) >= 0.97 * V && c.I(x) > 1e-5).length >= n; } };
    } },
  pow: { label: 'Power budget', icon: '<path d="M12 2v10"/><path d="M5.6 6.6a8 8 0 1 0 12.8 0"/>', desc: 'Dissipate an exact power, safely.',
    make(r, d) {
      const V = pick(r, [5, 9, 12]), mW = pick(r, [40, 60, 80, 100, 150, 200]), tol = 0.12 * DIFF[d].k;
      return { title: `${mW} mW heater on ${V} V`, brief: `Turn electrical power into heat on purpose, the way a heater, a fuse test or a dummy load does. The rails are open on the right.`,
        target: `Make one resistor dissipate <b>${mW} mW ± ${Math.round(tol * 100)}%</b>${d === 'h' ? ', with <b>no resistor above 150 mW</b>' : ''}.`,
        hint: `P = V² ÷ R, so R = ${V}² ÷ ${mW / 1000} ≈ ${Math.round(V * V / (mW / 1000))} Ω${d === 'h' && mW > 150 ? '. That’s more than one resistor may take, so share the voltage between two in series and measure one' : ''}.`,
        start: () => RAILS(V),
        check: c => c.all('R').some(x => Math.abs(c.I(x) * c.V(x) - mW / 1000) <= tol * mW / 1000) && (d !== 'h' || c.all('R').every(x => c.I(x) * c.V(x) <= 0.15)) };
    } },
};
window.CHALLENGES = {
  TYPES, DIFF,
  make(id) {
    const m = String(id).match(/^ch-(led|div|rc|par|pow)-([emh])-([0-9a-z]{1,8})$/); if (!m) return null;
    const [, type, d, s] = m, seed = parseInt(s, 36); const r = rng(seed); const base = TYPES[type].make(r, d);
    return Object.assign(base, { id: m[0].slice(0), type, diff: d, diffLabel: DIFF[d].label, typeLabel: TYPES[type].label, xp: DIFF[d].xp, solved: false });
  },
  random(type, d) { const ts = Object.keys(TYPES); return `ch-${type || ts[Math.floor(Math.random() * ts.length)]}-${d || 'm'}-${Math.floor(Math.random() * 2 ** 31).toString(36)}`; },
  daily() { const t = new Date(), n = t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(), ts = Object.keys(TYPES); return `ch-${ts[n % ts.length]}-m-${n.toString(36)}`; },
};
function viewChallenges(pg) {
  const P = A.P(), st = P.ch || { solved: 0, tried: 0, streak: 0, best: 0, byType: {}, log: [] };
  let diff = localStorage.getItem('ca-diff') || 'm';
  const daily = window.CHALLENGES.make(window.CHALLENGES.daily()), dailyDone = (st.log || []).some(l => l.id === daily.id);
  pg.innerHTML = `<div class="wrap">
    <div class="lhead"><div><div class="eyebrow">Challenges</div><h1 class="h1" style="font-size:34px;margin-top:8px">Design problems with no answer key</h1><p class="lead" style="margin-top:8px">Every challenge is generated fresh and checked by the live simulation. Calculate, build, and the board tells you when it works. Each one has its own link, so you can challenge a friend.</p></div></div>
    <div class="statrow"><div class="stat"><b>${st.solved}</b><span>Challenges solved</span></div><div class="stat"><b>${st.streak}</b><span>Current streak</span></div><div class="stat"><b>${st.best}</b><span>Best streak</span></div><div class="stat"><b>${st.tried ? Math.round(100 * st.solved / st.tried) + '%' : '—'}</b><span>Solve rate</span></div></div>
    <div class="cont" style="margin-bottom:34px"><div class="num">${SV('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>')}</div><div><h3>Daily challenge · ${esc(daily.typeLabel)}: ${esc(daily.title)}</h3><p>The same problem for everyone today. ${dailyDone ? '<b style="color:var(--green)">Solved ✓</b>' : 'Medium difficulty, +35 XP.'}</p></div><button class="btn pri" data-go="#lab-${daily.id}">${dailyDone ? 'Play again' : 'Start'}</button></div>
    <div class="sec-h"><h2 class="h2">Pick a challenge type</h2><div class="seg2" id="cDiff">${Object.entries(DIFF).map(([k, v]) => `<button data-d="${k}" class="${k === diff ? 'on' : ''}">${v.label}</button>`).join('')}</div></div>
    <div class="cgrid">${Object.entries(TYPES).map(([k, t]) => `<button class="ccard" data-type="${k}"><div class="ic">${SV(t.icon)}</div><h4>${t.label}</h4><p>${t.desc}</p><span class="meta">${(st.byType || {})[k] || 0} solved<span class="go">Start ${SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>')}</span></span></button>`).join('')}
      <button class="ccard surprise" data-type=""><div class="ic">${SV('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>')}</div><h4>Surprise me</h4><p>A random type at your chosen difficulty.</p><span class="meta">&nbsp;<span class="go">Start ${SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>')}</span></span></button></div>
    ${(st.log || []).length ? `<div class="panel2" style="margin-top:34px"><h3>Recently solved</h3><div class="hist">${st.log.slice(0, 8).map(l => `<div class="hrow"><i>✓</i><span>${esc(l.title)} <span class="muted">· ${l.secs}s</span></span><a class="lbtn" href="#lab-${esc(l.id)}" style="text-decoration:none">Replay</a></div>`).join('')}</div></div>` : ''}</div>`;
  pg.querySelector('#cDiff').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; diff = b.dataset.d; try { localStorage.setItem('ca-diff', diff); } catch (x) {} pg.querySelectorAll('#cDiff button').forEach(x => x.classList.toggle('on', x === b)); });
  pg.querySelector('.cgrid').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (!b) return; A.go('#lab-' + window.CHALLENGES.random(b.dataset.type || null, diff)); });
}

/* =====================================================================
   CERTIFICATES · drawn on canvas, saved as PNG
   ===================================================================== */
function certificate(trackId) {
  const P = A.P(), T = trackId ? A.TRACKS.find(t => t.id === trackId) : null, ls = T ? A.LESSONS.filter(l => l.track === T.id) : A.LESSONS;
  const steps = ls.reduce((a, l) => a + l.steps.length, 0), name = (P.name || '').trim();
  if (!name) { A.toastP('Add your name in Settings first, so it appears on the certificate'); A.go('#preferences'); return; }
  const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 1414; const g = cv.getContext('2d');
  g.fillStyle = '#F5F3EB'; g.fillRect(0, 0, 2000, 1414);
  g.strokeStyle = 'rgba(120,112,92,.12)'; g.lineWidth = 1; for (let x = 0; x < 2000; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1414); g.stroke(); } for (let y = 0; y < 1414; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(2000, y); g.stroke(); }
  g.strokeStyle = '#242424'; g.lineWidth = 4; g.strokeRect(60, 60, 1880, 1294); g.lineWidth = 1.5; g.strokeRect(80, 80, 1840, 1254);
  const tick = (x, y, sx, sy) => { g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + sy * 60); g.lineTo(x, y); g.lineTo(x + sx * 60, y); g.stroke(); };
  tick(110, 110, 1, 1); tick(1890, 110, -1, 1); tick(110, 1304, 1, -1); tick(1890, 1304, -1, -1);
  g.textAlign = 'center'; g.fillStyle = '#242424';
  g.font = '800 46px RobotoV, Roboto, Arial'; g.fillText('C I R C U I T   A C A D E M Y', 1000, 230);
  g.font = '600 24px RobotoV, Roboto, Arial'; g.fillStyle = '#77766F'; g.fillText('EXPLORE  ·  UNDERSTAND  ·  BUILD', 1000, 275);
  g.fillStyle = '#2865B8'; g.font = '700 34px RobotoV, Roboto, Arial'; g.fillText('CERTIFICATE OF COMPLETION', 1000, 420);
  g.fillStyle = '#5E5D57'; g.font = '400 34px RobotoV, Roboto, Arial'; g.fillText('This certifies that', 1000, 510);
  g.fillStyle = '#242424'; g.font = '800 104px RobotoV, Roboto, Arial'; g.fillText(name, 1000, 640);
  g.strokeStyle = '#D98B45'; g.lineWidth = 3; g.beginPath(); g.moveTo(560, 680); g.lineTo(1440, 680); g.stroke();
  g.fillStyle = '#5E5D57'; g.font = '400 34px RobotoV, Roboto, Arial'; g.fillText('has completed', 1000, 760);
  g.fillStyle = '#242424'; g.font = '700 56px RobotoV, Roboto, Arial'; g.fillText(T ? `Track ${T.n}: ${T.title}` : 'The complete Circuit Academy course', 1000, 845);
  g.fillStyle = '#5E5D57'; g.font = '400 30px RobotoV, Roboto, Arial';
  g.fillText(`${ls.length} hands-on lessons · ${steps} lab steps verified by live circuit simulation`, 1000, 915);
  g.font = '400 26px RobotoV, Roboto, Arial'; g.fillText(ls.map(l => l.title).join('  ·  ').slice(0, 150) + (ls.map(l => l.title).join('  ·  ').length > 150 ? '…' : ''), 1000, 965);
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  g.textAlign = 'left'; g.fillStyle = '#242424'; g.font = '600 30px RobotoV, Roboto, Arial'; g.fillText(date, 260, 1170); g.fillRect(260, 1190, 420, 2); g.fillStyle = '#77766F'; g.font = '400 24px RobotoV, Roboto, Arial'; g.fillText('Date', 260, 1228);
  g.textAlign = 'right'; g.fillStyle = '#242424'; g.font = 'italic 600 40px RobotoV, Roboto, Georgia'; g.fillText('Mohammad Tohfe', 1740, 1170); g.fillRect(1320, 1190, 420, 2); g.fillStyle = '#77766F'; g.font = '400 24px RobotoV, Roboto, Arial'; g.fillText('Creator, Circuit Academy', 1740, 1228);
  g.textAlign = 'center'; g.beginPath(); g.arc(1000, 1170, 62, 0, 7); g.fillStyle = '#2BA57E'; g.fill(); g.fillStyle = '#fff'; g.font = '800 54px RobotoV, Roboto, Arial'; g.fillText('✓', 1000, 1190);
  cv.toBlob(b => CS.offer(b, `Circuit-Academy-${(T ? T.title : 'Course').replace(/[^A-Za-z]+/g, '-')}-Certificate.png`, 'Certificate saved'), 'image/png');
  A.logEvent('done', `Downloaded the ${T ? T.title : 'course'} certificate`);
}
const _progress = A.VIEWS.progress;
A.VIEWS.progress = pg => {
  _progress(pg);
  const box = document.createElement('div'); box.className = 'panel2 certs';
  const all = A.LESSONS.every(A.lessonDone);
  box.innerHTML = `<h3>Certificates <span class="muted" style="font-size:12px;font-weight:600">finish a track to unlock</span></h3><div class="certrow">${[...A.TRACKS.map(t => ({ t, ls: A.LESSONS.filter(l => l.track === t.id) })), { t: null, ls: A.LESSONS }].map(({ t, ls }) => { const d = ls.filter(A.lessonDone).length, ok = d === ls.length; return `<div class="cert ${ok ? 'ok' : ''}"><b>${t ? esc(t.title) : 'Full course'}</b><small>${d}/${ls.length} lessons</small><button class="btn sm ${ok ? 'pri' : ''}" data-cert="${t ? t.id : 'all'}" ${ok ? '' : 'disabled'}>${ok ? 'Download' : 'Locked'}</button></div>`; }).join('')}</div>`;
  const grid = pg.querySelector('.pgrid'); if (grid) grid.before(box); else pg.querySelector('.wrap').appendChild(box);
  box.addEventListener('click', e => { const b = e.target.closest('[data-cert]'); if (b && !b.disabled) certificate(b.dataset.cert === 'all' ? null : b.dataset.cert); });
  void all;
};

/* =====================================================================
   HOME · launch sections for first-time visitors
   ===================================================================== */
const _home = A.VIEWS.home;
A.VIEWS.home = pg => {
  _home(pg);
  const w = pg.querySelector('.wrap'); if (!w) return;
  const daily = window.CHALLENGES.make(window.CHALLENGES.daily());
  w.insertAdjacentHTML('beforeend', `
    <section class="hsec"><div class="sec-h"><h2 class="h2">How it works</h2></div>
      <div class="how">${[['01', 'Learn the idea', 'A short concept and the key formula, no fluff.', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>'], ['02', 'Build it in 3D', 'Drag real parts onto the board and watch current flow.', '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>'], ['03', 'The physics checks you', 'Steps complete only when the simulated circuit really works.', '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'], ['04', 'Ask when stuck', 'An AI tutor reads your actual circuit and coaches you.', '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-6A8 8 0 1 1 21 12z"/>']].map(([n, t, d, ic]) => `<div class="hw"><span class="n">${n}</span>${SV(ic)}<h5>${t}</h5><p>${d}</p></div>`).join('')}</div></section>
    <section class="hsec two three">
      <button class="promo" data-go="#studio"><span class="eyebrow">Arduino Studio · new</span><h3>Write real Arduino code and watch it run</h3><p>A virtual Uno with LEDs, sensors, servos and self-driving robots. Exercises are graded automatically.</p><span class="go">Open the studio ${SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>')}</span></button>
      <button class="promo" data-go="#challenges"><span class="eyebrow">Daily challenge</span><h3>${esc(daily.title)}</h3><p>${esc(daily.typeLabel)} · the same problem for everyone today, checked by the simulation.</p><span class="go">Take the challenge ${SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>')}</span></button>
      <button class="promo" data-go="#tools"><span class="eyebrow">Engineering tools</span><h3>LED resistors, dividers, RC timing, color codes</h3><p>Calculators that also simulate the circuit, and open it in the 3D lab in one click.</p><span class="go">Open the tools ${SV('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>')}</span></button>
    </section>
    <section class="hsec"><div class="sec-h"><h2 class="h2">Questions</h2></div><div class="faq">${[
      ['Do I need to install anything?', 'No. Everything runs in your browser: the 3D lab, the circuit simulator, lessons and tools.'],
      ['How accurate is the simulation?', 'It uses modified nodal analysis, the same method as professional circuit simulators. It covers batteries with internal resistance, resistors, LEDs with a real diode model, capacitors, inductors and switches, over time. It’s built for learning DC and transient behaviour, not radio-frequency design.'],
      ['Is the AI tutor a real AI?', 'Yes. It’s Claude, and it receives your live circuit (parts, voltages, currents, warnings and recent changes) with every question. It runs on your own Claude account when you open Circuit Academy on claude.ai. Everything else works without it.'],
      ['Is my progress saved?', 'Yes, in your browser. Inside Claude it is also saved privately to your account, so it follows you across devices.'],
      ['Who is it for?', 'Students starting electronics or electrical engineering, hobbyists getting into Arduino, and anyone who learns better by building than by reading.'],
    ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
    <section class="hsec about"><div class="av">MT</div><div><span class="eyebrow">About the creator</span><h3>Built by Mohammad Tohfe</h3><p>Data Science student at the University of Michigan–Dearborn. I wrote the circuit simulator, the lessons and the 3D lab because I learned electronics by building things, and wanted a place where the circuit itself tells you whether you got it right.</p><a class="btn sm" href="https://moetohfe.github.io/portfolio/" target="_blank" rel="noopener">See my portfolio</a></div></section>
    <footer class="foot2"><span>© ${new Date().getFullYear()} Circuit Academy · In development</span><span><a href="#learn">Course</a><a href="#challenges">Challenges</a><a href="#tools">Tools</a><a href="#preferences">Settings</a></span></footer>`);
};
A.VIEWS.tools = viewTools; A.VIEWS.challenges = viewChallenges;
window.TOOLS_API = { simulate, nearestE12, certificate };
})();
