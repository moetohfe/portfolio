// Closing credits. Scroll progress drives opacity and transform only. The crown line draws once (a timed stroke).
// Slot contract: #creator-slot holds the portrait later (see site/STATUS.md, "Creator slot"). Nothing here draws a person.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const o = (el, v) => { if (el) el.style.opacity = v.toFixed(3); };

export function initCreator(sec) {
  const root = document.documentElement;
  const lite = root.classList.contains('lite');
  const pin = sec.querySelector('.cr-pin'), stage = sec.querySelector('.cr-stage');
  const q = (s) => sec.querySelector(s);
  const tone = q('.cr-tone'), world = q('.cr-world'), niche = q('.cr-niche');
  const key = q('.cr-key'), rim = q('.cr-rim'), h1 = q('.cr-h1'), h2 = q('.cr-h2');
  const ruler = q('.cr-ruler'), fill = q('.cr-rl i'), rv = q('.cr-rv'), ticks = [...sec.querySelectorAll('.cr-t')];
  const crown = q('.cr-crown'), l1 = q('.cr-l1'), l3 = q('.cr-l3');
  const letters = [...sec.querySelectorAll('.cc, .cw')];
  const canvas = q('.cr-dots'), ctx = canvas.getContext('2d');
  sec.classList.add('live');
  let on = false, raf = 0, p = 0, lastT = 0, acc = 0;

  const progress = () => { const r = pin.getBoundingClientRect(); return clamp(-r.top / Math.max(1, pin.offsetHeight - innerHeight), 0, 1); };

  function render() {
    o(tone, 1 - sstep(0, 0.24, p));
    const lights = sstep(0.14, 0.42, p);
    o(niche, sstep(0.08, 0.36, p));
    o(key, lights); o(rim, sstep(0.24, 0.5, p));
    o(h1, sstep(0.18, 0.5, p)); o(h2, sstep(0.26, 0.58, p));
    key.style.transform = `scale(${(0.92 + 0.08 * lights).toFixed(3)})`;
    const e = sstep(0.1, 0.76, p), push = sstep(0.76, 1, p);
    const s = 0.7 + 0.28 * e + 0.03 * push;
    world.style.transform = `translate3d(0,${((1 - e) * 5).toFixed(2)}svh,0) scale(${s.toFixed(4)})`;
    h1.style.transform = `translate3d(${((p - 0.5) * -70).toFixed(1)}px,0,0) scale(${(1 + 0.25 * e).toFixed(3)})`;
    h2.style.transform = `translate3d(${((p - 0.5) * 90).toFixed(1)}px,0,0) scale(${(1 + 0.12 * e).toFixed(3)})`;
    o(ruler, sstep(0.34, 0.44, p));
    fill.style.transform = `scaleY(${sstep(0.38, 0.64, p).toFixed(4)})`;
    ticks.forEach((t, i) => o(t, sstep(0.4 + i * 0.03, 0.46 + i * 0.03, p)));
    o(rv, sstep(0.6, 0.7, p));
    o(crown, 0.5 * sstep(0.46, 0.56, p));
    sec.classList.toggle('draw', p > 0.5);
    o(canvas, sstep(0.28, 0.56, p));
    // type
    const t1 = sstep(0.64, 0.72, p);
    o(l1, t1); l1.style.transform = `translate3d(0,${((1 - t1) * 14).toFixed(1)}px,0)`;
    const n = letters.length;
    letters.forEach((el, i) => {
      const a = 0.68 + (i / Math.max(1, n)) * 0.12, v = sstep(a, a + 0.07, p);
      el.style.opacity = v.toFixed(3);
      el.style.transform = `translate3d(0,${((1 - v) * 30).toFixed(1)}px,0)`;
    });
    const t3 = sstep(0.84, 0.92, p);
    o(l3, t3); l3.style.transform = `translate3d(0,${((1 - t3) * 14).toFixed(1)}px,0)`;
  }

  // rising window lights and dust in the beam, on one small canvas
  const W = canvas.width, H = canvas.height;
  const dots = Array.from({ length: lite ? 34 : 72 }, () => ({
    x: Math.random(), y: Math.random(), v: 0.012 + Math.random() * 0.04, a: 0.3 + Math.random() * 0.7, ph: Math.random() * 6.28,
    w: Math.random() < 0.35 ? 2 : 1, dust: Math.random() < 0.35,
  }));
  function paint(dt, t) {
    ctx.clearRect(0, 0, W, H);
    const k = sstep(0.28, 0.6, p);
    for (const d of dots) {
      d.y -= d.v * dt * (d.dust ? 0.35 : 1);
      if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
      const tw = 0.55 + 0.45 * Math.sin(t * 0.0012 * (1 + d.a) + d.ph);
      const fade = clamp(d.y * 5, 0, 1) * clamp((1 - d.y) * 4, 0, 1);
      ctx.fillStyle = d.dust ? `rgba(255,226,190,${(0.22 * tw * fade * k).toFixed(3)})` : `rgba(255,179,92,${(0.85 * d.a * tw * fade * k).toFixed(3)})`;
      const x = Math.round(d.x * W), y = Math.round(d.y * H);
      if (d.dust) ctx.fillRect(x, y, 1, 1); else ctx.fillRect(x, y, d.w, d.w + 1);
    }
  }
  function frame(t) {
    raf = 0;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t;
    p = progress(); render();
    acc += dt;
    if (!lite || acc > 0.05) { paint(acc, t); acc = 0; }
    if (on) raf = requestAnimationFrame(frame);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) { lastT = 0; ask(); } }, { rootMargin: '5% 0px' }).observe(sec);
  addEventListener('resize', ask);
  addEventListener('scroll', ask, { passive: true });
  p = progress(); render(); paint(0.016, 0);

  // portrait layers (only when a portrait exists): the same shallow parallax as the gallery
  const pls = [...sec.querySelectorAll('.cr-pl')];
  if (pls.length && !matchMedia('(pointer:coarse)').matches) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 2, y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      pls.forEach((el) => { const d = +el.dataset.depth || 0; el.style.transform = `translate3d(${(-x * 8 * d).toFixed(1)}px,${(-y * 5 * d).toFixed(1)}px,0) scale(1.04)`; });
    });
  }
}
