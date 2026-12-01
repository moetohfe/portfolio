// Gallery: a pinned, scroll-driven 3D carousel (or a cross-fade for reduced motion).
// One source of truth: the scroll position. Buttons, keys and swipes scroll to a plate.
// Full mode builds a shadow box per plate from real layered cut-outs (img/gallery). Lite mode uses the single photograph.
// Everything that moves is transform or opacity. Layer images load only when the gallery is near.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PERSP = 1400;

export function initGallery(sec) {
  const root = document.documentElement;
  const calm = root.classList.contains('calm');
  const lite = root.classList.contains('lite') || innerWidth < 760;
  const rtl = root.dir === 'rtl';
  const pin = sec.querySelector('.gal-pin'), gs = sec.querySelector('.gs'), view = sec.querySelector('.gs-view');
  const plates = [...sec.querySelectorAll('.gp')];
  const N = plates.length;
  const prev = sec.querySelector('#gs-prev'), next = sec.querySelector('#gs-next');
  const dots = [...sec.querySelectorAll('.gs-dot')];
  const nEl = sec.querySelector('#gs-n'), live = sec.querySelector('#gs-live');
  const countTpl = sec.dataset.count || '{n} / {total}';
  let full = !calm && !lite;
  const sgn = rtl ? -1 : 1;
  gs.classList.toggle('g3d', full);
  const P = plates.map((el) => ({
    el, box: el.querySelector('.gp-3d'), shade: el.querySelector('.gp-shade'), sheen: el.querySelector('.gp-sheen'),
    layers: [...el.querySelectorAll('.gl')].map((l) => ({ el: l, z: +l.dataset.z, f: +l.dataset.f, sh: l.classList.contains('gl-sh') })),
    loaded: false,
  }));
  let C = [], head = sec.querySelector('.gs-head');
  const measure = () => {
    const w = plates.map((el) => el.offsetWidth); C = [0];
    for (let i = 1; i < N; i++) C[i] = C[i - 1] + (w[i - 1] + w[i]) / 2 * 0.8 + 70;
  };
  let cur = 0, tgt = 0, idx = -1, tx = 0, ty = 0, sx = 0, sy = 0, on = false, raf = 0, last = 0, drag = 0;

  function loadLayers(p) {
    if (!full || p.loaded) return;
    p.loaded = true;
    p.layers.forEach((l) => { const im = l.el.firstElementChild; if (im.dataset.src) im.src = im.dataset.src; });
  }
  const near = () => { P.forEach((p, i) => { if (Math.abs(i - tgt) < 2.01) loadLayers(p); }); };
  // Slow device guard: if animated frames average over ~40 ms, fall back to the single photographs (lite) for good.
  let slow = 0, seen = 0;
  function degrade() {
    full = false; gs.classList.remove('g3d');
    P.forEach((p) => { p.box.style.transform = ''; p.box.style.removeProperty('--zk'); if (p.shade) p.shade.style.opacity = ''; p.layers.forEach((l) => { l.el.style.transform = ''; }); });
  }

  function setIdx(i) {
    if (i === idx) return;
    idx = i;
    plates.forEach((el, k) => el.classList.toggle('on', k === i));
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    const n = countTpl.replace('{n}', i + 1).replace('{total}', N);
    nEl.textContent = n;
    const f = plates[i].querySelector('figcaption');
    live.textContent = n + '. ' + f.textContent.replace(/\s+/g, ' ').trim();
    prev.disabled = i === 0; next.disabled = i === N - 1;
  }

  function span() { return Math.max(1, pin.offsetHeight - innerHeight); }
  function rawFromScroll() {
    const r = pin.getBoundingClientRect();
    return clamp(-r.top / span(), 0, 1) * (N - 1);
  }
  function target() {
    if (!full && calm) return idx < 0 ? 0 : idx;
    const raw = rawFromScroll(), i = Math.floor(raw), f = raw - i;
    return Math.min(N - 1, i + sstep(.28, .72, f));   // each photograph dwells, then the move
  }

  function goTo(i) {
    i = clamp(i, 0, N - 1);
    if (calm) { tgt = cur = i; setIdx(i); render(0); return; }
    const r = pin.getBoundingClientRect();
    const top = scrollY + r.top + (i / (N - 1)) * span();
    scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function render(dt) {
    const k = 1 - Math.exp(-dt * 8.5);
    cur += (tgt - cur) * (dt ? k : 1);
    if (Math.abs(tgt - cur) < 0.0008) cur = tgt;
    sx += (tx - sx) * (1 - Math.exp(-dt * 6)); sy += (ty - sy) * (1 - Math.exp(-dt * 6));
    const W = view.clientWidth;
    const ci = Math.floor(clamp(cur, 0, N - 1)), cf = clamp(cur, 0, N - 1) - ci;
    const cc = C[ci] + ((C[Math.min(N - 1, ci + 1)] - C[ci]) * cf);
    if (head && !calm) head.style.opacity = (1 - sstep(0.15, 0.75, cur)).toFixed(3);
    setIdx(Math.round(clamp(cur, 0, N - 1)));
    for (let i = 0; i < N; i++) {
      const p = P[i], d = i - cur, ad = Math.abs(d);
      const vis = ad < 2.2;
      p.el.classList.toggle('v', vis);
      if (!vis) continue;
      if (calm) continue;
      const w = Math.max(0, 1 - ad);                      // how much this plate is "in front"
      const x = sgn * (C[i] - cc), z = -Math.min(ad, 2) * 250 - (ad > 1 ? (ad - 1) * 120 : 0);
      const ry = clamp(-sgn * d * 30, -46, 46);
      p.el.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
      const dim = clamp(ad * 0.72, 0, 0.9);
      if (p.shade) p.shade.style.opacity = dim.toFixed(3);
      const fig = p.el.lastElementChild; if (fig) fig.style.opacity = clamp(1 - ad * 2.2, 0, 1).toFixed(2);
      if (!full) continue;
      const rx = (-sy * 3.5 * w).toFixed(2), rY = (sx * 4.5 * w).toFixed(2);
      const zk = 0.06 + 0.94 * w * Math.sqrt(w);       // neighbours fold their depth flat so layers never fan apart
      p.box.style.transform = `rotateX(${rx}deg) rotateY(${rY}deg) scale3d(1,1,${zk.toFixed(3)})`;
      p.box.style.setProperty('--zk', zk.toFixed(3));
      for (const l of p.layers) {
        const f = l.f;
        const ox = (-sx * 6 * w - sgn * d * 10) * f, oy = -sy * 5 * f * w;
        const s = ((PERSP - l.z * zk) / PERSP) * 1.05;
        l.el.style.transform = `translate3d(${ox.toFixed(1)}px,${oy.toFixed(1)}px,${l.z}px) scale(${s.toFixed(4)})`;
      }
      if (p.sheen) {
        p.sheen.style.transform = `translate3d(${(sx * 38).toFixed(1)}%,${(sy * 38).toFixed(1)}%,0)`;
        p.sheen.style.opacity = (w * (0.25 + 0.75 * Math.min(1, Math.hypot(sx, sy) * 1.3))).toFixed(3);
      }
    }
  }

  function frame(t) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
    tgt = target();
    near();
    if (full && Math.abs(tgt - cur) > 0.01 && dt > 0 && dt < 0.2 && seen++ > 6) { slow += dt; if (seen > 46) { if (slow / 40 > 0.04) degrade(); slow = 0; seen = 7; } }
    render(dt);
    if (on && (Math.abs(tgt - cur) > 0.0008 || Math.abs(tx - sx) > .002 || Math.abs(ty - sy) > .002)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const ask = () => { if (!raf && on) raf = requestAnimationFrame(frame); };

  // decode every layer shortly before the gallery arrives, so the first move never waits for an image
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting && full) { P.forEach(loadLayers); o.disconnect(); } }, { rootMargin: '150% 0px' }).observe(gs.parentElement);
  new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) { last = 0; ask(); } }, { rootMargin: '30% 0px' }).observe(gs.parentElement);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { measure(); ask(); });

  // pointer tilt and sheen (mouse only), gyro where the browser offers it without a prompt
  if (full) {
    gs.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = gs.getBoundingClientRect();
      tx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      ty = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
      ask();
    });
    gs.addEventListener('pointerleave', () => { tx = ty = 0; ask(); });
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function' && matchMedia('(pointer:coarse)').matches) {
      addEventListener('deviceorientation', (e) => {
        if (e.gamma == null) return;
        tx = clamp(e.gamma / 25, -1, 1); ty = clamp((e.beta - 45) / 25, -1, 1); ask();
      }, { passive: true });
    }
  }

  // swipe: horizontal drags change the plate; vertical drags scroll as usual
  let sx0 = 0, sy0 = 0, down = false;
  view.addEventListener('pointerdown', (e) => { down = true; sx0 = e.clientX; sy0 = e.clientY; drag = 0; });
  view.addEventListener('pointermove', (e) => { if (down) drag = Math.max(drag, Math.hypot(e.clientX - sx0, e.clientY - sy0)); });
  const up = (e) => {
    if (!down) return; down = false;
    const dx = e.clientX - sx0, dy = e.clientY - sy0;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) goTo(idx + (dx < 0 ? 1 : -1) * sgn);
  };
  view.addEventListener('dragstart', (e) => e.preventDefault());
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', () => { down = false; });
  // a drag is not a click
  view.addEventListener('click', (e) => { if (drag > 8) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // a plate that is not in front brings itself forward instead of opening
  plates.forEach((el, i) => el.addEventListener('click', (e) => { if (i !== idx) { e.preventDefault(); e.stopImmediatePropagation(); goTo(i); } }, true));

  prev.addEventListener('click', () => goTo(idx - 1));
  next.addEventListener('click', () => goTo(idx + 1));
  dots.forEach((d) => d.addEventListener('click', () => goTo(+d.dataset.i)));
  gs.addEventListener('keydown', (e) => {
    if (e.target.closest('dialog')) return;
    const k = e.key;
    if (k === 'ArrowRight') { e.preventDefault(); goTo(idx + sgn); }
    else if (k === 'ArrowLeft') { e.preventDefault(); goTo(idx - sgn); }
    else if (k === 'Home') { e.preventDefault(); goTo(0); }
    else if (k === 'End') { e.preventDefault(); goTo(N - 1); }
  });

  measure();
  tgt = cur = calm ? 0 : target();
  setIdx(Math.round(cur)); near(); render(0);
  if (calm) { plates[0].classList.add('v'); }
  return { goTo };
}
