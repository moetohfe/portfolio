// World for the Princess Tower HQ viewer: time of day, procedural sky and environment map,
// ground, marina water, and generic low context massing. No remote assets.
// Context blocks are GENERIC massing. They are not real buildings and carry no names.

import * as THREE from 'three';
import { boxGeo, mergeParts } from './tower-hq.js';

const C = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------------------
// Time of day keyframes: 0 = day, 1/3 = golden hour, 2/3 = dusk, 1 = night
// ---------------------------------------------------------------------------
export const TIME_NAMES = ['day', 'golden', 'dusk', 'night'];
const KEYS = [
  { // day
    sunEl: 52, sunAz: 28, sunCol: 0xfff1dc, sunInt: 3.6, disc: 14,
    zen: 0x2468bd, mid: 0x6aa6e0, hor: 0xc2d9ee, ground: 0x8e9a9e,
    hemiSky: 0xa8cdf2, hemiGnd: 0x9a8d78, hemiInt: 0.35,
    fog: 0xbcd3e8, fogD: 0.00036, exposure: 0.92, envInt: 1.0, lit: 0.0, stars: 0.0,
    water: 0x0c4a5e, waterLight: 0x1e8a98, ctx: 0xffffff,
  },
  { // golden hour
    sunEl: 12, sunAz: 62, sunCol: 0xffb676, sunInt: 3.2, disc: 18,
    zen: 0x2c5090, mid: 0xb890a4, hor: 0xffb878, ground: 0x7a6a5e,
    hemiSky: 0xb9a8c8, hemiGnd: 0x8c6a4a, hemiInt: 0.32,
    fog: 0xe4bd9c, fogD: 0.00046, exposure: 1.0, envInt: 1.0, lit: 0.12, stars: 0.0,
    water: 0x1a4a5c, waterLight: 0x9a7a62, ctx: 0xffd9b0,
  },
  { // dusk
    sunEl: 2, sunAz: 96, sunCol: 0xff7d4a, sunInt: 0.55, disc: 5,
    zen: 0x1a2860, mid: 0x6a4c82, hor: 0xf08a62, ground: 0x30283a,
    hemiSky: 0x6a6aa8, hemiGnd: 0x2a2030, hemiInt: 0.34,
    fog: 0x6e5278, fogD: 0.00044, exposure: 1.1, envInt: 0.9, lit: 0.62, stars: 0.18,
    water: 0x14283e, waterLight: 0x7a4a58, ctx: 0xc0a0b8,
  },
  { // night
    sunEl: 42, sunAz: 40, sunCol: 0x8aa6e0, sunInt: 0.5, disc: 1.6,
    zen: 0x040816, mid: 0x0b1634, hor: 0x1c2a58, ground: 0x0a0e1c,
    hemiSky: 0x2a3c78, hemiGnd: 0x080a14, hemiInt: 0.36,
    fog: 0x0b1330, fogD: 0.00034, exposure: 1.3, envInt: 0.9, lit: 1.0, stars: 1.0,
    water: 0x050e1c, waterLight: 0x10204a, ctx: 0x7080b0,
  },
];
const NUM = ['sunEl', 'sunAz', 'sunInt', 'disc', 'hemiInt', 'fogD', 'exposure', 'envInt', 'lit', 'stars'];
const COL = ['sunCol', 'zen', 'mid', 'hor', 'ground', 'hemiSky', 'hemiGnd', 'fog', 'water', 'waterLight', 'ctx'];

export function sampleTime(t) {
  const x = Math.min(1, Math.max(0, t)) * 3;
  const i = Math.min(2, Math.floor(x));
  let f = x - i; f = f * f * (3 - 2 * f);
  const a = KEYS[i], b = KEYS[i + 1];
  const out = {};
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * f;
  for (const k of COL) out[k] = C(a[k]).lerp(C(b[k]), f);
  const el = THREE.MathUtils.degToRad(out.sunEl), az = THREE.MathUtils.degToRad(out.sunAz);
  out.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
  return out;
}
// Fog is mixed in after tone mapping, so give it the tone-mapped colour of the horizon to keep the horizon seamless.
// Same ACES fit as three.js uses (ACESFilmicToneMapping).
export function toneMapped(color, exposure) {
  const e = exposure / 0.6;
  let r = color.r * e, g = color.g * e, b = color.b * e;
  const m1 = [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]];
  const m2 = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
  const mul = (m, v) => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
  let v = mul(m1, [r, g, b]);
  v = v.map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081));
  v = mul(m2, v).map((x) => Math.min(1, Math.max(0, x)));
  return new THREE.Color(v[0], v[1], v[2]);
}
export function timeFromName(n) {
  const i = TIME_NAMES.indexOf(String(n).toLowerCase());
  return i < 0 ? null : i / 3;
}

// ---------------------------------------------------------------------------
// Sky: gradient dome with sun/moon glow and stars. Shared GLSL for dome, water and env.
// ---------------------------------------------------------------------------
export function makeSkyUniforms() {
  return {
    uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() }, uDisc: { value: 1 }, uStars: { value: 0 },
  };
}
export function applySky(U, p) {
  U.uZen.value.copy(p.zen); U.uMid.value.copy(p.mid); U.uHor.value.copy(p.hor); U.uGround.value.copy(p.ground);
  U.uSunDir.value.copy(p.sunDir); U.uSunCol.value.copy(p.sunCol); U.uDisc.value = p.disc; U.uStars.value = p.stars;
}
export const SKY_GLSL = /* glsl */`
uniform vec3 uZen; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uGround;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uDisc; uniform float uStars;
float skyHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 skyColor(vec3 d, bool withStars){
  float h = d.y;
  vec3 c;
  if (h >= 0.0) {
    c = mix(uHor, uMid, smoothstep(0.0, 0.28, h));
    c = mix(c, uZen, smoothstep(0.22, 0.9, h));
  } else {
    c = mix(uHor, uGround, smoothstep(0.0, 0.14, -h));
  }
  float s = max(dot(d, uSunDir), 0.0);
  float hg = pow(s, 5.0) * exp(-abs(h) * 5.0);
  c += uSunCol * (0.32 * hg + 0.30 * pow(s, 28.0) + 0.18 * pow(s, 4.0) * exp(-abs(h) * 3.0));
  c += uSunCol * uDisc * smoothstep(0.9995, 0.99985, s);
  if (withStars && uStars > 0.01 && h > 0.0) {
    vec3 q = floor(d * 900.0);
    float hs = skyHash(q);
    float st = step(0.9987, hs) * (0.4 + 0.6 * skyHash(q + 7.0));
    c += vec3(0.85, 0.9, 1.0) * st * uStars * smoothstep(0.02, 0.25, h) * 1.6;
  }
  return c;
}
`;
function skyMaterial(U, main) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${SKY_GLSL}
varying vec3 vDir;
void main(){
  vec3 c = skyColor(normalize(vDir), ${main ? 'true' : 'false'});
  gl_FragColor = vec4(c, 1.0);
  ${main ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>' : ''}
}`,
  });
}
export function createSky(U) {
  const geo = new THREE.SphereGeometry(1, 48, 24);
  const mat = skyMaterial(U, true);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky';
  mesh.scale.setScalar(9000);
  return { mesh, dispose: () => { geo.dispose(); mat.dispose(); } };
}

// ---------------------------------------------------------------------------
// Procedural environment map: sky dome plus a ring of low generic horizon blocks,
// converted with PMREMGenerator. Regenerated when the time of day changes.
// ---------------------------------------------------------------------------
export function createEnv(renderer, U, tier) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const envU = U; // same uniforms, so the env always matches the dome
  const domeGeo = new THREE.SphereGeometry(100, 32, 16);
  const domeMat = skyMaterial(envU, false); domeMat.depthTest = false;
  const dome = new THREE.Mesh(domeGeo, domeMat); dome.renderOrder = -10; dome.frustumCulled = false;
  scene.add(dome);

  // horizon massing (generic, for reflection variety only)
  let seed = 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const blocks = [];
  const N = tier === 'lite' ? 44 : 84;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.05;
    const w = 5 + rnd() * 8, h = 2 + Math.pow(rnd(), 1.6) * 20;
    const g = boxGeo(w, h, 5 + rnd() * 6);
    blocks.push({ geo: g, m: new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * 82, h / 2 - 2, Math.cos(a) * 82) });
  }
  const ringGeo = mergeParts(blocks);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x334455, fog: false });
  const ring = new THREE.Mesh(ringGeo, ringMat); scene.add(ring);
  // tiny lit windows scattered in the ring, only visible at dusk and night
  const wg = new THREE.PlaneGeometry(0.5, 0.5);
  const NW = tier === 'lite' ? 160 : 420;
  const wins = new THREE.InstancedMesh(wg, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.7, 0.8), fog: false, side: THREE.DoubleSide }), NW);
  const d = new THREE.Object3D();
  for (let i = 0; i < NW; i++) {
    const a = rnd() * Math.PI * 2, y = 0.5 + rnd() * 9;
    d.position.set(Math.sin(a) * 79.6, y, Math.cos(a) * 79.6); d.rotation.set(0, a + Math.PI, 0); d.updateMatrix();
    wins.setMatrixAt(i, d.matrix);
  }
  scene.add(wins);

  let rt = null;
  const update = (p) => {
    ringMat.color.copy(p.hor).lerp(p.ground, 0.55).multiplyScalar(0.8);
    wins.visible = p.lit > 0.25;
    if (rt) rt.dispose();
    rt = pmrem.fromScene(scene, 0, 1, 400);
    return rt.texture;
  };
  const dispose = () => {
    if (rt) rt.dispose();
    pmrem.dispose(); domeGeo.dispose(); domeMat.dispose(); ringGeo.dispose(); ringMat.dispose(); wg.dispose(); wins.material.dispose(); wins.dispose();
  };
  return { update, dispose };
}

// ---------------------------------------------------------------------------
// Ground: paved plaza near the tower, darker land beyond, a quay edge, marina water beyond.
// Water starts at z = QUAY_Z (in front of the tower, +Z side as in marina.webp).
// ---------------------------------------------------------------------------
export const QUAY_Z = 70;
export const WATER_Y = -0.6;

function pavingTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  x.fillStyle = '#b9b3a6'; x.fillRect(0, 0, 512, 512);
  const n = 4, s = 512 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = 168 + rnd() * 26;
    x.fillStyle = `rgb(${v + 8},${v + 3},${v - 8})`; x.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    for (let k = 0; k < 60; k++) { const w = 150 + rnd() * 80; x.fillStyle = `rgba(${w},${w},${w - 12},0.12)`; x.fillRect(i * s + rnd() * s, j * s + rnd() * s, 2, 2); }
  }
  x.fillStyle = 'rgba(60,56,50,0.55)';
  for (let i = 0; i <= n; i++) { x.fillRect(i * s - 1, 0, 2, 512); x.fillRect(0, i * s - 1, 512, 2); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function createGround(tier) {
  const group = new THREE.Group(); group.name = 'ground';
  const disposables = [];
  const tex = pavingTexture(); disposables.push(tex);
  const PLAZA = 560;
  tex.repeat.set(PLAZA / 9.6, (QUAY_Z + PLAZA / 2) / 9.6);   // 9.6 m per texture (4 x 2.4 m pavers)
  // soft fade on the left, right and far edges; hard edge at the quay
  const ac = document.createElement('canvas'); ac.width = ac.height = 256;
  const ax = ac.getContext('2d');
  ax.fillStyle = '#fff'; ax.fillRect(0, 0, 256, 256);
  ax.globalCompositeOperation = 'multiply';
  let gr = ax.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.28, '#fff'); gr.addColorStop(0.72, '#fff'); gr.addColorStop(1, '#000');
  ax.fillStyle = gr; ax.fillRect(0, 0, 256, 256);
  gr = ax.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.4, '#fff'); gr.addColorStop(1, '#fff');
  ax.fillStyle = gr; ax.fillRect(0, 0, 256, 256);
  const fade = new THREE.CanvasTexture(ac); disposables.push(fade);
  const plazaMat = new THREE.MeshStandardMaterial({ map: tex, alphaMap: fade, transparent: true, depthWrite: false, roughness: 0.88, metalness: 0 });
  const plazaGeo = new THREE.PlaneGeometry(PLAZA, QUAY_Z + PLAZA / 2).rotateX(-Math.PI / 2);
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  // plane spans z in [-depth/2, depth/2] around position.z, so the quay edge at QUAY_Z needs centre = QUAY_Z - depth/2
  plaza.position.set(0, 0.02, QUAY_Z - (QUAY_Z + PLAZA / 2) / 2);
  plaza.receiveShadow = true; plaza.name = 'plaza'; plaza.renderOrder = 1;
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.95, metalness: 0 });
  const outerGeo = new THREE.PlaneGeometry(16000, 8000 + QUAY_Z).rotateX(-Math.PI / 2);
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.set(0, -0.1, QUAY_Z - (8000 + QUAY_Z) / 2);
  outer.receiveShadow = true; outer.name = 'land';
  const kerbGeo = new THREE.BoxGeometry(16000, 1.0, 1.4);
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0xa9a49a, roughness: 0.85 });
  const kerb = new THREE.Mesh(kerbGeo, kerbMat); kerb.position.set(0, -0.35, QUAY_Z + 0.5); kerb.receiveShadow = true;
  group.add(outer, plaza, kerb);
  disposables.push(plazaMat, plazaGeo, outerMat, outerGeo, kerbGeo, kerbMat);
  return {
    group,
    setTone: () => {},
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function createWater(U) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uWater: { value: new THREE.Color() }, uWaterLight: { value: new THREE.Color() }, uRipple: { value: 1 },
    tReflect: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uUseRefl: { value: 0 }, uTexel: { value: new THREE.Vector2(0.002, 0.002) },
  }]);
  Object.assign(uniforms, U);
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true,
    vertexShader: `
#include <common>
#include <fog_pars_vertex>
uniform mat4 uTexMat;
varying vec3 vWorld;
varying vec4 vProj;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vProj = uTexMat * wp;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `
${SKY_GLSL}
#include <common>
#include <fog_pars_fragment>
uniform float uTime; uniform vec3 uWater; uniform vec3 uWaterLight; uniform float uRipple;
uniform sampler2D tReflect; uniform float uUseRefl; uniform vec2 uTexel;
varying vec3 vWorld;
varying vec4 vProj;
vec2 wave(vec2 p, vec2 dir, float freq, float spd, float amp){
  float ph = dot(p, dir) * freq + uTime * spd;
  return dir * cos(ph) * freq * amp;
}
void main(){
  vec3 V = cameraPosition - vWorld;
  float dist = length(V); V /= dist;
  vec2 p = vWorld.xz;
  vec2 g = vec2(0.0);
  g += wave(p, normalize(vec2(1.0, 0.35)), 0.09, 0.9, 0.35);
  g += wave(p, normalize(vec2(-0.4, 1.0)), 0.17, 1.2, 0.22);
  g += wave(p, normalize(vec2(0.8, -0.7)), 0.41, 1.7, 0.10);
  g += wave(p, normalize(vec2(-0.9, -0.3)), 0.93, 2.3, 0.05);
  g *= uRipple * (0.012 + 0.03 / (1.0 + dist * 0.004));
  g *= 1.0 - smoothstep(500.0, 3000.0, dist) * 0.85;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float NdV = max(dot(n, V), 0.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  float F = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
  vec3 refl;
  if (uUseRefl > 0.5) {
    vec2 uv = vProj.xy / vProj.w;
    uv += n.xz * 0.5 / (1.0 + dist * 0.0015);
    float bl = (1.5 + uRipple * 2.5) * (0.6 + 0.4 * smoothstep(0.0, 800.0, dist));
    vec3 acc = vec3(0.0);
    for (int i = -3; i <= 3; i++) acc += texture2D(tReflect, uv + vec2(0.0, float(i)) * uTexel * bl).rgb;
    refl = acc / 7.0;
    // far field falls back to analytic sky so the horizon stays clean
    refl = mix(refl, skyColor(R, true), smoothstep(2500.0, 6000.0, dist));
  } else {
    refl = skyColor(R, true);
  }
  vec3 body = mix(uWater, uWaterLight, pow(1.0 - NdV, 2.0) * 0.35 + 0.05);
  vec3 col = mix(body, refl, clamp(F * 1.15, 0.0, 1.0));
  float gl = pow(max(dot(R, uSunDir), 0.0), 900.0) * 2.5 + pow(max(dot(R, uSunDir), 0.0), 90.0) * 0.35;
  col += uSunCol * gl * uDisc * 0.06 * (0.5 + 0.5 * uRipple);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
  const geo = new THREE.PlaneGeometry(16000, 8000).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, WATER_Y, QUAY_Z + 4000); mesh.name = 'water'; mesh.renderOrder = 0;
  return {
    mesh, uniforms,
    setTone: (p) => { uniforms.uWater.value.copy(p.water); uniforms.uWaterLight.value.copy(p.waterLight); },
    setTime: (t) => { uniforms.uTime.value = t; },
    setRipple: (v) => { uniforms.uRipple.value = v; },
    dispose: () => { geo.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// Generic low context massing. Not real buildings. Window grid from a procedural texture.
// ---------------------------------------------------------------------------
export function createContext(tier) {
  let seed = 41; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const CELL = 3.6;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = e.height = 256;
  const y = e.getContext('2d');
  x.fillStyle = '#b4bac2'; x.fillRect(0, 0, 256, 256);
  y.fillStyle = '#000'; y.fillRect(0, 0, 256, 256);
  const n = 8, s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.fillStyle = '#6f8499'; x.fillRect(i * s + 1, j * s + 8, s - 2, s - 18);
    x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(i * s + 1, j * s + 8, s - 2, 4);
    if (rnd() < 0.3) { const k = 0.5 + rnd() * 0.5; y.fillStyle = `rgb(${255 * k},${(150 + rnd() * 70) * k},${(70 + rnd() * 70) * k})`; y.fillRect(i * s + 2, j * s + 9, s - 4, s - 20); }
  }
  const map = new THREE.CanvasTexture(c), emap = new THREE.CanvasTexture(e);
  for (const t of [map, emap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(1 / (n * CELL), 1 / (n * CELL)); }
  map.colorSpace = THREE.SRGBColorSpace; emap.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.55, metalness: 0.1 });

  const parts = [];
  const placed = [];
  const tints = [0xd6d8dc, 0xc8d0da, 0xdedad2, 0xbfc8d2, 0xd0ccc4];
  const tryPlace = (rMin, rMax, count, hMin, hMax, wMin, wMax, landOnly) => {
    let guard = 0;
    while (count > 0 && guard++ < 4000) {
      const a = rnd() * Math.PI * 2, r = rMin + rnd() * (rMax - rMin);
      const px = Math.sin(a) * r, pz = Math.cos(a) * r;
      if (landOnly && pz > QUAY_Z - 40) continue;
      const w = wMin + rnd() * (wMax - wMin), d = wMin + rnd() * (wMax - wMin);
      if (placed.some((q) => Math.hypot(q.x - px, q.z - pz) < (q.w + w) * 0.8 + 14)) continue;
      const h = hMin + rnd() * (hMax - hMin);
      placed.push({ x: px, z: pz, w });
      const g = boxGeo(w, h, d);
      const uv = g.attributes.uv;
      for (let i = 8; i < 16; i++) uv.setXY(i, 0.5 * n * CELL * 0.04, 0.5 * n * CELL * 0.04); // top and bottom: plain texel
      for (let i = 16; i < 24; i++) { /* sides keep metric uv */ }
      for (let i = 0; i < 8; i++) { /* x faces keep metric uv */ }
      const m = new THREE.Matrix4().makeRotationY(Math.round(rnd() * 2) * Math.PI / 2 + (rnd() - 0.5) * 0.12).setPosition(px, h / 2, pz);
      parts.push({ geo: g, m, color: new THREE.Color(tints[Math.floor(rnd() * tints.length)]) });
      count--;
    }
  };
  const nNear = tier === 'lite' ? 9 : 16, nFar = tier === 'lite' ? 16 : 44;
  tryPlace(300, 700, nNear, 45, 150, 30, 48, true);
  tryPlace(780, 2600, nFar, 30, 120, 36, 70, true);
  const geo = mergeParts(parts);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'genericContext'; mesh.receiveShadow = true; mesh.castShadow = false;
  return {
    mesh,
    setTone: (p) => { mat.emissiveIntensity = 0.85 * p.lit; },
    dispose: () => { geo.dispose(); mat.dispose(); map.dispose(); emap.dispose(); },
  };
}
