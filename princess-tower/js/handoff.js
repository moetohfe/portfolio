// Hand-offs between the pinned stages. Opacity and transform only.
//   bridge -> 3D stage: the last photograph fades to black while the stage is held in place over it (a dissolve, not a scroll),
//                       a thin line of light crosses the black, and the 3D stage comes up out of it.
//   3D stage -> architecture: the stage settles into the architecture's tone before it scrolls away.
// The viewer section overlaps the last screen of the bridge (html.hand sets the negative margin).
const root = document.documentElement;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;

export function initHandoff(viewer) {
  const stage = viewer.querySelector('.v-stage');
  const dip = viewer.querySelector('.v-dip'), out = viewer.querySelector('.v-out'), line = viewer.querySelector('.v-line');
  if (!stage || !dip || !out || !line) return;
  root.classList.add('hand');
  let raf = 0, last = '', on = false;

  function frame() {
    raf = 0;
    const vh = innerHeight, r = viewer.getBoundingClientRect(), top = r.top;
    let o = 1, ty = 0, dipO = 0, sx = 1, lineO = 0, outO = 0;
    if (top > 0) {
      // arriving: held in place over the bridge while the black comes up
      const u = top >= vh ? 0 : clamp(1 - top / (0.55 * vh), 0, 1);
      o = sine(u); dipO = 1;
      if (top < vh) ty = -top;
      sx = sine(clamp((u - 0.5) / 0.5, 0, 1)); lineO = sx;
    } else {
      const q = -top / vh;
      dipO = 1 - sine(clamp((q - 0.05) / 0.4, 0, 1));
      lineO = 1 - sine(clamp((q - 0.28) / 0.3, 0, 1));
      outO = sine(1 - clamp((r.bottom - vh) / (0.45 * vh), 0, 1));
    }
    const key = [o.toFixed(3), ty.toFixed(1), dipO.toFixed(3), sx.toFixed(3), lineO.toFixed(3), outO.toFixed(3)].join();
    if (key === last) return;
    last = key;
    stage.style.opacity = o.toFixed(3);
    stage.style.transform = ty ? `translate3d(0,${ty.toFixed(1)}px,0)` : '';
    dip.style.opacity = dipO.toFixed(3);
    out.style.opacity = outO.toFixed(3);
    line.style.opacity = lineO.toFixed(3);
    line.style.transform = `scaleX(${sx.toFixed(3)})`;
    // while the stage is black, off screen or under a dip, nothing in it may take a click or a Tab stop
    const hidden = o < 0.5 || dipO > 0.98 || outO > 0.98;
    viewer.classList.toggle('v-off', hidden);
    stage.style.pointerEvents = top > 0 ? 'none' : '';
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  frame();
}
