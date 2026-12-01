// The bridge: one pinned stage, three photographs, one camera. Scroll progress drives transforms and opacity only.
// Photo points are pinned to screen points, so the camera never shows the edge of a photograph.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const sine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const seg = (t, a, b, e = sine) => e(clamp((t - a) / (b - a), 0, 1));
// The beats finish at HOLD of the scroll. The rest is a pause on the last statement, then the dissolve into the 3D stage (js/handoff.js).
const HOLD = 0.82;

export function initBridge(sec) {
  const stage = sec.querySelector('.b-stage');
  const plates = [...sec.querySelectorAll('.b-plate')].map((el) => ({ el, cam: el.querySelector('.b-cam') }));
  const [marina, crown, night] = plates;
  const lines = [...sec.querySelectorAll('.b-line')];
  const cap = sec.querySelector('.b-cap');
  const ruler = sec.querySelector('.b-ruler');
  const occ = ruler.querySelector('.r-occ'), tip = ruler.querySelector('.r-tip');
  const OCC = parseFloat(getComputedStyle(ruler).getPropertyValue('--occ')) || 0.862;
  let W = 0, H = 0, on = false, raf = 0, lastKey = '';

  const measure = () => { const f = sec.querySelector('.b-frame'); W = f.offsetWidth; H = f.offsetHeight; };
  const camera = (p, s, fx, fy, gx, gy) => {
    const x = clamp(W * (gx - s * fx), W * (1 - s), 0);
    const y = clamp(H * (gy - s * fy), H * (1 - s), 0);
    p.cam.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
  };
  const op = (el, v) => { el.style.opacity = v.toFixed(3); };

  function progress() {
    const r = sec.getBoundingClientRect();
    // lead: 0 while the bridge is still below the screen, 1 once it is pinned. The first photograph comes up with it,
    // so the intro's fade to black is followed by the same tower, not by an empty screen.
    return [clamp(-r.top / Math.max(1, sec.offsetHeight - innerHeight), 0, 1), seg(clamp((innerHeight - r.top) / (innerHeight * 0.9), 0, 1), 0, 1)];
  }

  function render([p0, lead]) {
    const p = clamp(p0 / HOLD, 0, 1);
    // marina: out of the black, then a slow climb up the shaft
    const m = seg(p, 0, 0.34);
    op(marina.el, Math.max(lead, seg(p, 0, 0.07)) * (1 - seg(p, 0.3, 0.37)));
    camera(marina, mix(1, 1.3, m), 0.52, mix(0.5, 0.15, m), 0.5, mix(0.5, 0.36, m));
    // crown: the camera comes back down from the spire to the arches, the opposite of the intro's tilt
    const c = seg(p, 0.36, 0.66);
    op(crown.el, seg(p, 0.36, 0.44) * (1 - seg(p, 0.6, 0.66)));
    camera(crown, mix(1.34, 1.12, c), 0.52, mix(0.3, 0.62, c), 0.5, 0.46);
    // night: a slow pull-back to the whole tower
    const n = seg(p, 0.66, 1);
    op(night.el, seg(p, 0.66, 0.75));
    camera(night, mix(1.34, 1, n), 0.5, mix(0.12, 0.5, n), 0.5, mix(0.3, 0.5, n));

    op(lines[0], seg(p, 0.05, 0.11) * (1 - seg(p, 0.25, 0.31)));
    op(lines[1], seg(p, 0.42, 0.48) * (1 - seg(p, 0.56, 0.61)));
    op(lines[2], seg(p, 0.8, 0.88));
    op(cap, seg(p, 0.02, 0.08));

    // height scale: fills to the highest occupied floor, then to the tip as the crown arrives
    const r = p < 0.3 ? OCC * seg(p, 0.04, 0.3) : OCC + (1 - OCC) * seg(p, 0.3, 0.5);
    const key = r.toFixed(3);
    if (key !== lastKey) {
      lastKey = key;
      ruler.style.setProperty('--r', key);
      occ.classList.toggle('on', r >= OCC - 0.004);
      tip.classList.toggle('on', r >= 0.999);
    }
    op(ruler, seg(p, 0.02, 0.08));
  }

  function frame() { raf = 0; if (on) render(progress()); }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver((es) => { on = es[0].isIntersecting; ask(); }, { rootMargin: '10% 0px' }).observe(sec);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { measure(); ask(); });
  measure(); render(progress());
}
