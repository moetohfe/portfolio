/* ================= Circuit engine: nodal analysis =================
   Every part becomes a conductance (+ an optional current source):
   - resistor / wire / closed switch : conductance
   - battery  : Norton equivalent of an ideal source with 0.05 Ω internal resistance
   - capacitor, inductor : backward-Euler companion models (transient)
   - LED      : Shockley diode, linearised each Newton iteration
   Solve G·v = i with Gaussian elimination (partial pivoting).            */
const ENG = (() => {
  const R_WIRE = 1e-3, R_INT = 0.05, GMIN = 1e-9, NVT = 0.052;
  const LED_VF = { red: 1.8, yellow: 2.0, green: 2.1, blue: 3.0, white: 3.0 };
  const LED_HEX = { red: '#ff3b30', yellow: '#ffcc00', green: '#34c759', blue: '#2f7bff', white: '#f5f7ff' };
  let topo = null;

  function keyOf(x, y) { return x + ',' + y; }

  function build(comps) {
    const ground = new Set(comps.filter(c => c.t === 'G').map(c => keyOf(c.x1, c.y1)));
    const keys = new Set();
    comps.forEach(c => { if (c.t !== 'G') { keys.add(keyOf(c.x1, c.y1)); keys.add(keyOf(c.x2, c.y2)); } });
    if (!ground.size) {           // no ground placed: use the first battery's negative terminal
      const b = comps.find(c => c.t === 'V');
      const k = b ? keyOf(b.x1, b.y1) : [...keys][0];
      if (k) ground.add(k);
    }
    const idx = new Map(); let n = 0;
    keys.forEach(k => { idx.set(k, ground.has(k) ? -1 : n++); });
    ground.forEach(k => { if (!idx.has(k)) idx.set(k, -1); });
    const els = comps.filter(c => c.t !== 'G').map(c => ({ c, a: idx.get(keyOf(c.x1, c.y1)), b: idx.get(keyOf(c.x2, c.y2)) }));
    topo = { n, idx, els, autoGround: !comps.some(c => c.t === 'G') };
    return topo;
  }

  function dexp(x, lim) { if (x > lim) { const e = Math.exp(lim); return [e * (1 + x - lim), e]; } const e = Math.exp(x); return [e, e]; }
  const lim = color => LED_VF[color || 'red'] / NVT + 8;   // exponential up to ~8·nVt past Vf, then linear (avoids overflow)

  function solve(A, b, n) {
    for (let k = 0; k < n; k++) {
      let p = k, m = Math.abs(A[k * n + k]);
      for (let r = k + 1; r < n; r++) { const v = Math.abs(A[r * n + k]); if (v > m) { m = v; p = r; } }
      if (m < 1e-30) return false;
      if (p !== k) { for (let c = 0; c < n; c++) { const t = A[k * n + c]; A[k * n + c] = A[p * n + c]; A[p * n + c] = t; } const t = b[k]; b[k] = b[p]; b[p] = t; }
      const d = A[k * n + k];
      for (let r = k + 1; r < n; r++) {
        const f = A[r * n + k] / d; if (!f) continue;
        for (let c = k; c < n; c++) A[r * n + c] -= f * A[k * n + c];
        b[r] -= f * b[k];
      }
    }
    for (let k = n - 1; k >= 0; k--) { let s = b[k]; for (let c = k + 1; c < n; c++) s -= A[k * n + c] * b[c]; b[k] = s / A[k * n + k]; }
    return true;
  }

  /* one time step of length dt (seconds); updates c.V, c.I and reactive state */
  function step(dt) {
    if (!topo) return { ok: true, v: [] };
    const { n, els } = topo;
    let v = new Float64Array(n), ok = true;
    const leds = els.filter(e => e.c.t === 'D' && !e.c.burnt);
    const iters = leds.length ? 80 : 1;
    for (let it = 0; it < iters; it++) {
      const A = new Float64Array(n * n), rhs = new Float64Array(n);
      const g = (i, j, G) => { if (i >= 0) A[i * n + i] += G; if (j >= 0) A[j * n + j] += G; if (i >= 0 && j >= 0) { A[i * n + j] -= G; A[j * n + i] -= G; } };
      const src = (i, j, I) => { if (i >= 0) rhs[i] -= I; if (j >= 0) rhs[j] += I; };   // current I leaves i, enters j
      for (let k = 0; k < n; k++) A[k * n + k] += GMIN;
      for (const e of els) {
        const c = e.c, a = e.a, b = e.b;
        switch (c.t) {
          case 'R': g(a, b, 1 / Math.max(c.v, 1e-6)); break;
          case 'W': g(a, b, 1 / R_WIRE); break;
          case 'S': if (c.on) g(a, b, 1 / R_WIRE); break;
          case 'V': { const G = 1 / R_INT; g(a, b, G); src(a, b, c.v * G); break; }
          case 'C': { const G = Math.max(c.v, 1e-15) / dt; g(a, b, G); src(b, a, G * (c.vp || 0)); break; }
          case 'L': { const G = dt / Math.max(c.v, 1e-12); g(a, b, G); src(a, b, c.ip || 0); break; }
          case 'D': {
            if (c.burnt) break;
            const Is = 0.02 / Math.exp(LED_VF[c.color || 'red'] / NVT);
            const v0 = c.vg || 0; const [ex, dx] = dexp(v0 / NVT, lim(c.color));
            const id = Is * (ex - 1), gd = Is * dx / NVT + 1e-12;
            g(a, b, gd); src(a, b, id - gd * v0); break;
          }
        }
      }
      if (!solve(A, rhs, n)) { ok = false; break; }
      v = rhs;
      if (!leds.length) break;
      let conv = true;
      for (const e of leds) {
        const vn = (e.a >= 0 ? v[e.a] : 0) - (e.b >= 0 ? v[e.b] : 0), v0 = e.c.vg || 0;
        let d = vn - v0; if (d > 0.2) d = 0.2; if (d < -1) d = -1;
        if (Math.abs(d) > 1e-7) conv = false;
        e.c.vg = v0 + d;
      }
      if (conv) break;
    }
    // element voltages, currents and state updates
    for (const e of els) {
      const c = e.c, va = e.a >= 0 ? v[e.a] : 0, vb = e.b >= 0 ? v[e.b] : 0, V = va - vb;
      let I = 0;
      switch (c.t) {
        case 'R': I = V / Math.max(c.v, 1e-6); break;
        case 'W': I = V / R_WIRE; break;
        case 'S': I = c.on ? V / R_WIRE : 0; break;
        case 'V': I = (c.v + V) / R_INT; break;                 // through the battery, − → +
        case 'C': { const G = Math.max(c.v, 1e-15) / dt; I = G * V - G * (c.vp || 0); c.vp = V; break; }
        case 'L': { const G = dt / Math.max(c.v, 1e-12); I = G * V + (c.ip || 0); c.ip = I; break; }
        case 'D': {
          if (c.burnt) { I = 0; break; }
          const Is = 0.02 / Math.exp(LED_VF[c.color || 'red'] / NVT);
          I = Is * (dexp(V / NVT, lim(c.color))[0] - 1);
          if (I > 0.1) { c.burnt = true; c.burntAt = performance.now(); }
          break;
        }
      }
      c.V = V; c.I = I; c.va = va; c.vb = vb;
    }
    return { ok, v };
  }

  function nodeVoltage(key, v) { const i = topo && topo.idx.get(key); return i === undefined ? null : i < 0 ? 0 : v[i]; }
  function reset(comps) { comps.forEach(c => { c.vp = 0; c.ip = 0; c.vg = 0; c.V = 0; c.I = 0; }); }

  return { build, step, reset, nodeVoltage, keyOf, LED_VF, LED_HEX, R_INT };
})();
if (typeof module !== 'undefined') module.exports = ENG;
