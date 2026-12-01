// Princess Tower HQ viewer module.
//   import { createTowerHQ } from './viewer.js';
//   const api = createTowerHQ(container, { quality: 'auto', onReady });
//   api.setTime('golden' | 0..1)   api.goTo('overview'|'crown'|'street'|'aerial')   api.dispose()
// Needs an import map for 'three' (see index.html). Illustrative, approximate, built from photographs.

import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.min.js';
import { buildTowerHQ, LABEL, TOTAL_HEIGHT } from './tower-hq.js';
import { sampleTime, toneMapped, timeFromName, makeSkyUniforms, applySky, createSky, createEnv, createGround, createWater, createContext, TIME_NAMES, WATER_Y } from './world.js';

export { LABEL, TIME_NAMES };
export const VIEWS = ['overview', 'crown', 'street', 'aerial'];

const CSS = `
.pt-hq{position:relative;overflow:hidden;background:#0a1020;touch-action:none}
.pt-hq canvas{display:block;width:100%;height:100%;outline:none}
.pt-hq-label{position:absolute;left:12px;bottom:12px;z-index:5;max-width:min(44ch,calc(100% - 24px));padding:7px 10px;font:500 12px/1.35 Jost,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f4f1ea;background:rgba(6,9,18,.78);border:1px solid rgba(255,196,120,.5);border-radius:7px;pointer-events:none}
.pt-hq-label small{display:block;margin-top:3px;font-weight:400;color:#c7ccd8}
.pt-hq-loading{position:absolute;inset:0;display:grid;place-items:center;font:400 13px Jost,system-ui,sans-serif;color:#b9c2d8;letter-spacing:.08em;background:#0a1020;transition:opacity .5s}
.pt-hq-loading[data-done]{opacity:0;pointer-events:none}
`;
function injectCss() {
  if (document.getElementById('pt-hq-css')) return;
  const s = document.createElement('style'); s.id = 'pt-hq-css'; s.textContent = CSS; document.head.appendChild(s);
}

function detectTier(q) {
  if (q === 'high' || q === 'lite') return q;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width || 9999, screen.height || 9999) < 700;
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  return coarse || small || mem <= 4 || cores <= 4 ? 'lite' : 'high';
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = THREE.MathUtils.clamp;

// Camera presets. Positions are world metres. aspect is width / height of the container.
// The controls dock covers the bottom of the frame, so framing is done for a usable sub-rectangle:
// k = full height / usable height, dy = shift of the view (fraction of height) that centres the usable area.
function uiFrame(aspect) {
  return aspect < 0.8 ? { k: 1.6, dy: 0.14 } : { k: 1.26, dy: 0.06 };
}
function presetFor(name, aspect) {
  const rad = THREE.MathUtils.degToRad;
  const { k } = uiFrame(aspect);
  const fitDist = (fov, needH, needW) => {
    const vf = rad(fov), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    return Math.max((needH * k) / 2 / Math.tan(vf / 2), needW / 2 / Math.tan(hf / 2));
  };
  const polar = (target, dist, azDeg, elDeg) => {
    const az = rad(azDeg), el = rad(elDeg);
    return target.clone().add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
  };
  switch (name) {
    case 'crown': {
      const target = new THREE.Vector3(0, 383, 0), fov = 34;
      const d = Math.max(95, fitDist(fov, 62, 52));
      return { target, pos: polar(target, d, 30, -5), fov };
    }
    case 'street': {
      const port = aspect < 0.8;
      const target = new THREE.Vector3(0, port ? 30 : 52, 0), fov = port ? 78 : 62;
      return { target, pos: new THREE.Vector3(port ? 20 : 36, 1.8, port ? 80 : 98), fov };
    }
    case 'aerial': {
      const target = new THREE.Vector3(0, 322, 0), fov = 42;
      const d = Math.max(430, fitDist(fov, 330, 300));
      return { target, pos: polar(target, d, 128, 36), fov };
    }
    default: { // overview
      const target = new THREE.Vector3(0, 207, 0), fov = 32;
      const d = fitDist(fov, TOTAL_HEIGHT * 1.04, 90);
      return { target, pos: polar(target, d, 24, 1.5), fov };
    }
  }
}

export function createTowerHQ(container, options = {}) {
  const opts = Object.assign({ quality: 'auto', onReady: null, onError: null, time: 'golden', view: 'overview', autoRotate: true, adaptive: true, label: true, context: true, reducedMotion: null }, options);
  injectCss();
  container.classList.add('pt-hq');
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  const reduced = opts.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tier = detectTier(opts.quality);

  // always-visible label and loading veil
  const labelEl = document.createElement('div');
  labelEl.className = 'pt-hq-label'; labelEl.setAttribute('role', 'note');
  const labelMain = document.createElement('span'); labelMain.textContent = LABEL;
  const labelSub = document.createElement('small'); labelSub.textContent = 'Surroundings are generic massing, not real buildings.';
  labelEl.append(labelMain, labelSub);
  if (opts.label !== false) container.appendChild(labelEl);
  const veil = document.createElement('div'); veil.className = 'pt-hq-loading'; veil.textContent = 'Preparing 3D model';
  veil.setAttribute('aria-live', 'polite');
  container.appendChild(veil);

  const S = {
    inited: false, disposed: false, visible: false, running: false, raf: 0,
    t: 0, p: null, view: opts.view, tween: null, timeTween: null, envDirty: true, lastEnv: 0, shadowDirty: true,
    pending: { time: opts.time, view: opts.view }, userMoved: false, resumeTimer: 0, stats: {}, firstFrame: null,
    frameAvg: 16, dpr: 1, maxDpr: 1, lastNow: 0, ctxOn: !!opts.context, onceDone: false,
  };
  let R = null; // runtime objects, created lazily

  // ------------------------------------------------------------------ init
  function init() {
    if (S.inited || S.disposed) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'Interactive illustrative 3D reconstruction of Princess Tower. Drag to orbit, scroll or pinch to zoom.');
      container.insertBefore(canvas, container.firstChild);
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      S.maxDpr = tier === 'lite' ? 1.5 : 2; S.dpr = Math.min(window.devicePixelRatio || 1, S.maxDpr);
      renderer.setPixelRatio(S.dpr);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0xbcd3e8, 0.0002);
      const skyU = makeSkyUniforms();
      const sky = createSky(skyU); scene.add(sky.mesh);
      const env = createEnv(renderer, skyU, tier);
      const hemi = new THREE.HemisphereLight(0xa8cdf2, 0x9a8d78, 0.35); scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xffffff, 3);
      sun.castShadow = true;
      const smap = tier === 'lite' ? 1024 : 4096;
      sun.shadow.mapSize.set(smap, smap);
      sun.shadow.bias = -0.0003; sun.shadow.normalBias = tier === 'lite' ? 0.9 : 0.45; sun.shadow.radius = 2.5;
      scene.add(sun, sun.target);

      const tower = buildTowerHQ({ tier });
      scene.add(tower.group);
      const ground = createGround(tier); scene.add(ground.group);
      const water = createWater(skyU); scene.add(water.mesh);
      const context = createContext(tier); scene.add(context.mesh); context.mesh.visible = S.ctxOn;

      const camera = new THREE.PerspectiveCamera(32, 1, 1, 20000);
      const controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true; controls.dampingFactor = 0.075; controls.rotateSpeed = 0.6; controls.zoomSpeed = 0.8;
      controls.minDistance = 22; controls.maxDistance = 1800; controls.screenSpacePanning = true;
      controls.minPolarAngle = 0.04; controls.maxPolarAngle = Math.PI - 0.04;
      controls.autoRotate = false; controls.autoRotateSpeed = 0.35;

      // planar reflection of the tower and context for the marina water (high tier only)
      let refl = null;
      if (tier === 'high') {
        refl = { rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(), key: '' };
        water.uniforms.tReflect.value = refl.rt.texture; water.uniforms.uUseRefl.value = 1;
      }
      R = { canvas, renderer, scene, skyU, sky, env, hemi, sun, tower, ground, water, context, camera, controls, refl };

      // interaction
      const cancelTween = () => { if (S.tween) { S.tween = null; controls.enabled = true; } };
      canvas.addEventListener('pointerdown', () => { cancelTween(); S.userMoved = true; stopAuto(); });
      canvas.addEventListener('wheel', () => { cancelTween(); S.userMoved = true; stopAuto(); }, { passive: true });
      controls.addEventListener('start', () => { stopAuto(); });
      controls.addEventListener('end', () => { S.shadowDirty = true; scheduleAuto(); });
      canvas.addEventListener('keydown', (e) => {
        const k = { '1': 'overview', '2': 'crown', '3': 'street', '4': 'aerial' }[e.key];
        if (k) api.goTo(k);
      });
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.running = false; cancelAnimationFrame(S.raf); });
      canvas.addEventListener('webglcontextrestored', () => { S.envDirty = true; S.shadowDirty = true; syncRunning(); });

      resize();
      // initial state
      const t0 = typeof S.pending.time === 'string' ? (timeFromName(S.pending.time) ?? 0.33) : S.pending.time;
      applyTime(t0, true);
      applyPreset(S.pending.view, true);
      S.inited = true;
      syncRunning();
    } catch (err) {
      console.error(err);
      veil.textContent = 'This 3D view needs WebGL, which is not available here.';
      veil.removeAttribute('data-done');
      if (opts.onError) opts.onError(err);
    }
  }

  // ------------------------------------------------------------------ time of day
  function applyTime(t, now) {
    S.t = t; const p = sampleTime(t); S.p = p;
    const { skyU, hemi, sun, scene, renderer, tower, water, ground, context } = R;
    applySky(skyU, p);
    sun.color.copy(p.sunCol); sun.intensity = p.sunInt;
    hemi.color.copy(p.hemiSky); hemi.groundColor.copy(p.hemiGnd); hemi.intensity = p.hemiInt;
    scene.fog.color.copy(toneMapped(p.hor.clone().lerp(p.mid, 0.12), p.exposure)); scene.fog.density = p.fogD;
    renderer.toneMappingExposure = p.exposure; scene.environmentIntensity = p.envInt;
    tower.setLit(p.lit); water.setTone(p); ground.setTone(p); context.setTone(p);
    S.shadowDirty = true; S.envDirty = true;
    if (now) refreshEnv(true);
    S.needsRender = true;
  }
  function refreshEnv(force) {
    const t = performance.now();
    if (!force && t - S.lastEnv < (tier === 'lite' ? 220 : 110)) return;
    R.scene.environment = R.env.update(S.p);
    S.lastEnv = t; S.envDirty = false;
  }
  function updateShadow() {
    const { sun, camera, controls } = R;
    const dir = S.p.sunDir;
    const c = controls.target.clone();
    const dist = camera.position.distanceTo(c);
    const ext = clamp(dist * 0.75, 55, 330);
    c.y = clamp(c.y, 30, 400);
    sun.target.position.copy(c);
    sun.position.copy(c).addScaledVector(dir, 1000);
    const sc = sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 300; sc.far = 1900;
    sc.updateProjectionMatrix(); sun.target.updateMatrixWorld();
    R.renderer.shadowMap.needsUpdate = true;
    S.shadowDirty = false;
  }

  // ------------------------------------------------------------------ camera
  function applyPreset(name, immediate, ms) {
    const aspect = R.camera.aspect || 1;
    const d = presetFor(VIEWS.includes(name) ? name : 'overview', aspect);
    S.view = VIEWS.includes(name) ? name : 'overview';
    if (immediate || reduced) {
      cancelTweenNow();
      R.camera.position.copy(d.pos); R.camera.fov = d.fov; R.camera.updateProjectionMatrix();
      R.controls.target.copy(d.target); R.controls.update();
      S.shadowDirty = true; S.needsRender = true; scheduleAuto();
      return;
    }
    const cam = R.camera, ctl = R.controls;
    const from = { tgt: ctl.target.clone(), fov: cam.fov, sph: new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)) };
    const to = { tgt: d.target, fov: d.fov, sph: new THREE.Spherical().setFromVector3(d.pos.clone().sub(d.target)) };
    let dth = to.sph.theta - from.sph.theta; dth = ((dth + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const travel = from.tgt.distanceTo(to.tgt) / 300 + Math.abs(dth) / 2 + Math.abs(Math.log(to.sph.radius / from.sph.radius)) / 2;
    S.tween = { t0: performance.now(), ms: ms ?? clamp(1500 + travel * 900, 1800, 3800), from, to, dth };
    ctl.enabled = false; stopAuto();
    S.needsRender = true;
  }
  function cancelTweenNow() { if (S.tween) { S.tween = null; R.controls.enabled = true; } }
  function stepTween(now) {
    const tw = S.tween; if (!tw) return;
    const u = clamp((now - tw.t0) / tw.ms, 0, 1), e = ease(u);
    const cam = R.camera, { from, to } = tw;
    const sph = new THREE.Spherical(
      Math.exp(THREE.MathUtils.lerp(Math.log(from.sph.radius), Math.log(to.sph.radius), e)),
      THREE.MathUtils.lerp(from.sph.phi, to.sph.phi, e),
      from.sph.theta + tw.dth * e);
    const tgt = from.tgt.clone().lerp(to.tgt, e);
    cam.position.setFromSpherical(sph).add(tgt);
    cam.fov = THREE.MathUtils.lerp(from.fov, to.fov, e); cam.updateProjectionMatrix();
    R.controls.target.copy(tgt); cam.lookAt(tgt);
    S.needsRender = true;
    if (u >= 1) { S.tween = null; R.controls.enabled = true; R.controls.update(); S.shadowDirty = true; scheduleAuto(); }
  }
  function stopAuto() { clearTimeout(S.resumeTimer); if (R) R.controls.autoRotate = false; }
  function scheduleAuto() {
    clearTimeout(S.resumeTimer);
    if (reduced || !opts.autoRotate || S.view !== 'overview') return;
    S.resumeTimer = setTimeout(() => { if (R && !S.tween) R.controls.autoRotate = true; }, S.userMoved ? 6000 : 2500);
  }

  // ------------------------------------------------------------------ size / loop
  function resize() {
    if (!R) return;
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    R.renderer.setSize(w, h, false);
    R.camera.aspect = w / h;
    R.camera.setViewOffset(w, h, 0, Math.round(uiFrame(w / h).dy * h), w, h);
    R.camera.updateProjectionMatrix();
    if (R.refl) {
      const rw = Math.max(64, Math.round(w * S.dpr * 0.5)), rh = Math.max(64, Math.round(h * S.dpr * 0.5));
      R.refl.rt.setSize(rw, rh); R.water.uniforms.uTexel.value.set(1 / rw, 1 / rh); R.refl.key = '';
    }
    S.needsRender = true;
  }
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _l = new THREE.Vector3(), _u = new THREE.Vector3();
  function renderReflection() {
    const { renderer, scene, camera, water, sky, refl } = R;
    camera.updateMatrixWorld();
    const key = camera.matrixWorld.elements.join(',') + '|' + camera.fov + '|' + S.t.toFixed(4) + '|' + camera.aspect + '|' + S.ctxOn;
    if (key === refl.key) return;
    refl.key = key;
    _p.setFromMatrixPosition(camera.matrixWorld);
    _m.extractRotation(camera.matrixWorld);
    _l.set(0, 0, -1).applyMatrix4(_m).add(_p);
    _u.set(0, 1, 0).applyMatrix4(_m);
    const vc = refl.cam;
    vc.position.set(_p.x, 2 * WATER_Y - _p.y, _p.z);
    vc.up.set(_u.x, -_u.y, _u.z);
    vc.lookAt(_l.x, 2 * WATER_Y - _l.y, _l.z);
    vc.updateMatrixWorld(); vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
    vc.projectionMatrix.copy(camera.projectionMatrix); vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    const tm = water.uniforms.uTexMat.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    water.mesh.visible = false;
    const sp = sky.mesh.position.clone(); sky.mesh.position.copy(vc.position);
    renderer.setRenderTarget(refl.rt); renderer.clear();
    renderer.render(scene, vc);
    renderer.setRenderTarget(null);
    S.reflStats = { drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    sky.mesh.position.copy(sp); water.mesh.visible = true;
  }
  function syncRunning() {
    const should = S.inited && S.visible && !document.hidden && !S.disposed;
    if (should && !S.running) { S.running = true; S.lastNow = performance.now(); S.raf = requestAnimationFrame(frame); }
    else if (!should && S.running) { S.running = false; cancelAnimationFrame(S.raf); }
  }
  function frame(now) {
    if (!S.running) return;
    S.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - S.lastNow) / 1000); S.lastNow = now;
    const { renderer, scene, camera, controls, sky, water } = R;
    // time-of-day tween
    if (S.timeTween) {
      const u = clamp((now - S.timeTween.t0) / S.timeTween.ms, 0, 1);
      applyTime(THREE.MathUtils.lerp(S.timeTween.a, S.timeTween.b, ease(u)), false);
      if (u >= 1) S.timeTween = null;
    }
    stepTween(now);
    if (!S.tween) controls.update(dt);
    // keep the camera above ground and the target in a sensible box
    controls.target.y = clamp(controls.target.y, 2, 430);
    controls.target.x = clamp(controls.target.x, -300, 300); controls.target.z = clamp(controls.target.z, -300, 300);
    if (camera.position.y < 1.4) camera.position.y = 1.4;
    if (S.envDirty) refreshEnv(false);
    if (S.shadowDirty && !S.tween) updateShadow();
    const dist = camera.position.distanceTo(controls.target);
    const near = clamp(dist * 0.012, 0.35, 25);
    if (Math.abs(near - camera.near) > camera.near * 0.2) { camera.near = near; camera.updateProjectionMatrix(); }
    sky.mesh.position.copy(camera.position);
    water.setTime(reduced ? 0 : now / 1000);
    if (R.refl) renderReflection();
    renderer.render(scene, camera);
    // stats and adaptive resolution
    const info = renderer.info.render;
    S.stats = { drawCalls: info.calls, triangles: info.triangles };
    if (!S.firstFrame) {
      S.firstFrame = { drawCalls: info.calls, triangles: info.triangles };
      veil.setAttribute('data-done', ''); setTimeout(() => veil.remove(), 700);
      if (opts.onReady) { try { opts.onReady(api); } catch (e) { console.error(e); } }
    }
    S.frameAvg += (dt * 1000 - S.frameAvg) * 0.05;
    S.slowFrames = (S.slowFrames || 0) + 1;
    if (opts.adaptive && S.slowFrames > 90 && S.slowFrames % 60 === 0 && S.frameAvg > 30 && S.dpr > 0.8) {
      S.dpr = Math.max(0.75, S.dpr - 0.25); renderer.setPixelRatio(S.dpr); resize();
    }
  }

  // ------------------------------------------------------------------ lifecycle observers
  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((es) => {
      for (const e of es) S.visible = e.isIntersecting;
      if (S.visible && !S.inited) setTimeout(init, 0);
      syncRunning();
    }, { threshold: 0.01 })
    : null;
  if (io) io.observe(container); else { S.visible = true; setTimeout(init, 0); }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(container);
  const onVis = () => syncRunning();
  document.addEventListener('visibilitychange', onVis);

  // ------------------------------------------------------------------ public API
  const api = {
    get tier() { return tier; },
    get reducedMotion() { return reduced; },
    get canvas() { return R && R.canvas; },
    /** t: 'day' | 'golden' | 'dusk' | 'night' or a number 0..1 (0 day, 1/3 golden, 2/3 dusk, 1 night). */
    setTime(t, o = {}) {
      const v = typeof t === 'string' ? timeFromName(t) : Number(t);
      if (v == null || Number.isNaN(v)) return;
      const target = clamp(v, 0, 1);
      if (!S.inited) { S.pending.time = target; return; }
      if (o.animate && !reduced) { S.timeTween = { t0: performance.now(), ms: 1400, a: S.t, b: target }; }
      else { S.timeTween = null; applyTime(target, false); }
    },
    getTime() { return S.t; },
    /** name: 'overview' | 'crown' | 'street' | 'aerial'. Eased cinematic move, or a jump cut under reduced motion. */
    goTo(name, o = {}) {
      if (!S.inited) { S.pending.view = name; return; }
      applyPreset(name, !!o.immediate, o.duration);
    },
    getView() { return S.view; },
    setContext(on) { S.ctxOn = !!on; if (R) { R.context.mesh.visible = S.ctxOn; S.needsRender = true; } labelSub.style.display = S.ctxOn ? '' : 'none'; },
    getStats() {
      return {
        tier, pixelRatio: S.dpr, frameAvgMs: Math.round(S.frameAvg * 10) / 10,
        ...S.stats, reflectionPass: S.reflStats || null, firstFrame: S.firstFrame,
        towerGeometry: R ? R.tower.stats : null,
        geometries: R ? R.renderer.info.memory.geometries : 0, textures: R ? R.renderer.info.memory.textures : 0,
      };
    },
    /** Render a frame now (used by QA after changing state while paused). */
    renderNow() { if (!R) return; if (S.shadowDirty) updateShadow(); if (S.envDirty) refreshEnv(true); if (R.refl) renderReflection(); R.renderer.render(R.scene, R.camera); },
    get internals() { return R; },
    dispose() {
      if (S.disposed) return;
      S.disposed = true; S.running = false; cancelAnimationFrame(S.raf); clearTimeout(S.resumeTimer);
      if (io) io.disconnect(); if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (R) {
        R.controls.dispose(); if (R.refl) R.refl.rt.dispose();
        R.tower.dispose(); R.ground.dispose(); R.water.dispose(); R.context.dispose(); R.sky.dispose(); R.env.dispose();
        R.scene.environment = null;
        R.sun.shadow.map && R.sun.shadow.map.dispose();
        R.renderer.dispose();
        R.renderer.forceContextLoss();
        R.canvas.remove();
      }
      labelEl.remove(); veil.remove();
      container.classList.remove('pt-hq');
      R = null;
    },
  };
  return api;
}
