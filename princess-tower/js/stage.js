// The 3D stage. Four camera views and three times of day. With the HQ viewer present (./model-hq/viewer.js, createTowerHQ)
// the buttons drive its camera and light. Without it, or if it fails, each view is a real photograph of the tower.
// The viewer is mounted when the stage nears the screen and disposed when it is far away, so no GPU memory is held for nothing.
// Scroll steps through the views until the visitor picks one.
const root = document.documentElement;
const ORDER = ['overview', 'street', 'crown', 'aerial'];
const DEFAULT_TIME = 'dusk';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TIMEOUT_MS = 15000;   // no first frame after this long: show the photographs
const NEAR = '700px 0px';   // mount when the stage is this close to the screen
const FAR = '2600px 0px';   // dispose when it is farther than this

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}

export function initStage(sec) {
  const d = sec.dataset;
  const views = [...sec.querySelectorAll('.v-view')];
  const btns = [...sec.querySelectorAll('.v-btn')];
  const tbtns = [...sec.querySelectorAll('.v-tbtn')];
  const tgroup = sec.querySelector('.v-time');
  const host = sec.querySelector('#v-gl');
  const copy = sec.querySelector('#v-copy');
  const label = sec.querySelector('#v-label');
  const calm = root.classList.contains('calm');
  let current = null, manual = false, time = DEFAULT_TIME, viewer = null;

  function setText() {
    const st = sec.dataset.state;
    copy.textContent = st === 'model' ? d.copyModel : d.copyPhoto;
    label.textContent = st === 'model' ? d.labelModel : (st === 'loading' ? d.loading : d.labelPhoto);
    // while the model is shown the module draws the required label itself, so the page's copy is hidden (not duplicated)
    label.setAttribute('aria-hidden', st === 'model' ? 'true' : 'false');
    tgroup.hidden = st !== 'model';
  }

  function setView(id) {
    if (id === current) return;
    current = id;
    views.forEach((v) => { const on = v.dataset.view === id; v.classList.toggle('on', on); v.setAttribute('aria-hidden', on ? 'false' : 'true'); });
    btns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === id ? 'true' : 'false'));
    if (viewer && sec.dataset.state === 'model') { try { viewer.goTo(id); } catch (e) { console.warn('3D view change failed:', e && e.message); } }
  }
  function setTime(t) {
    time = t;
    tbtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.time === t ? 'true' : 'false'));
    if (viewer && sec.dataset.state === 'model') { try { viewer.setTime(t, { animate: true }); } catch (e) { console.warn('3D light change failed:', e && e.message); } }
  }

  btns.forEach((b) => b.addEventListener('click', () => { manual = true; setView(b.dataset.view); }));
  tbtns.forEach((b) => b.addEventListener('click', () => setTime(b.dataset.time)));
  setView('overview'); setTime(time);
  setText();

  if (!calm) {
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      if (manual) return;
      const r = sec.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, sec.offsetHeight - innerHeight), 0, 0.999);
      setView(ORDER[Math.floor(p * ORDER.length)]);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  }

  // ---- HQ viewer: only when the build shipped ./model-hq/, WebGL exists, motion is allowed and the device is not in lite mode ----
  const url = d.hq && new URL(d.hq, document.baseURI).href;   // import() resolves against this module, so make it absolute
  if (!url || calm || root.classList.contains('lite') || !webgl() || !('IntersectionObserver' in window)) return;

  let modP = null, failed = false, mounted = false, gen = 0, timer = 0;

  function toPhotos(why) {
    clearTimeout(timer);
    if (why) console.warn('3D model not shown:', why);
    try { viewer && viewer.dispose(); } catch (e) { /* ignore */ }
    viewer = null; mounted = false; gen++;
    host.replaceChildren(); host.hidden = true;
    sec.dataset.state = 'photo';
    setText();
  }

  // pointer and touch manners: the page must always keep scrolling.
  // Wheel zoom works only after a click on the model, one-finger vertical drags scroll the page, sideways drags turn the model.
  function tame(v) {
    const R = v.internals; if (!R) return;
    const c = R.controls, cv = R.canvas;
    c.enableZoom = false;
    cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', () => { manual = true; c.enableZoom = true; }, { passive: true });
    cv.addEventListener('pointerleave', () => { c.enableZoom = false; }, { passive: true });
    cv.addEventListener('blur', () => { c.enableZoom = false; });
  }

  async function mount() {
    if (mounted || failed) return;
    mounted = true;
    const my = ++gen;
    sec.dataset.state = 'loading'; setText();
    clearTimeout(timer);
    timer = setTimeout(() => { if (my === gen) { failed = true; toPhotos('no first frame after 15 s'); } }, TIMEOUT_MS);
    try {
      modP = modP || import(url);
      const mod = await modP;
      if (my !== gen) return;   // disposed or replaced while loading
      if (typeof mod.createTowerHQ !== 'function') throw new Error('createTowerHQ missing');
      host.hidden = false;
      const startView = current || 'overview', startTime = time;
      const v = mod.createTowerHQ(host, {
        quality: 'auto', time: startTime, view: startView, autoRotate: true, adaptive: true, context: true,
        onReady: () => {
          if (my !== gen) return;
          clearTimeout(timer);
          sec.dataset.state = 'model'; setText();
          tame(v);
          // the visitor may have picked something while it loaded
          if (current !== startView) v.goTo(current, { immediate: true });
          if (time !== startTime) v.setTime(time);
        },
        onError: (err) => { if (my === gen) { failed = true; toPhotos(err && err.message || 'viewer error'); } },
      });
      if (my !== gen) { try { v.dispose(); } catch (e) { /* ignore */ } return; }
      viewer = v;
    } catch (err) {
      if (my === gen) { failed = true; toPhotos(err && err.message); }
    }
  }

  function unmount() { if (mounted) toPhotos(''); }

  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) mount(); }, { rootMargin: NEAR }).observe(sec);
  new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) unmount(); }, { rootMargin: FAR }).observe(sec);
}
