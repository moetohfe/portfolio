// Princess Tower, Dubai Marina: illustrative, approximate HQ reconstruction.
// Built from owner-supplied photographs. NOT an official model. See REPORT.md and MEASUREMENTS.md.
//
// Units: metres. Tower axis is the Y axis, base at y = 0, tip at y = 414.
// The face seen in marina.webp looks toward +Z.
//
// buildTowerHQ({ tier: 'high' | 'lite', seed }) returns
//   { group, setLit(0..1), dims, stats, uniforms, dispose }
// It needs a browser (canvas textures) and an import map for 'three'.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Photo-derived constants (marina.webp, 679 x 940). See MEASUREMENTS.md.
// ---------------------------------------------------------------------------
export const PHOTO = { tipY: 5, baseY: 790, axisX: 354, width: 679, height: 940 };
export const TOTAL_HEIGHT = 414;                                   // verified fact (m)
export const M_PER_PX = TOTAL_HEIGHT / (PHOTO.baseY - PHOTO.tipY); // derived, 0.5274 m per photo pixel
export const LABEL = 'Illustrative 3D reconstruction. Approximate. Built from photographs, not an official model.';

const S = M_PER_PX;
const H = (y) => (PHOTO.baseY - y) * S;   // photo row -> metres above ground
const R = (px) => px * S;                  // photo pixels -> metres

export const DIMS = {
  podiumTop: H(766),
  podiumBodyTop: H(772),
  shaftTop: H(110),
  shaftWidth: R(82.5),
  shaftDepth: R(83),               // ASSUMED: plan depth is not visible in any photo
  bandBottom: H(244), bandTop: H(225),
  ledgeBottom: H(298), ledgeTop: H(293),
  floorPitch: 7.35 * S,
  floors: 89,
  domeApex: H(43),
  tip: TOTAL_HEIGHT,
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry helpers. All UVs are in metres so one cladding texture tiles correctly.
// ---------------------------------------------------------------------------
export function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  return g;
}

export function mergeParts(parts) {
  let total = 0;
  const withColor = parts.some((p) => p.color);
  const prepared = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  const col = withColor ? new Float32Array(total * 3).fill(1) : null;
  let o = 0;
  for (let pi = 0; pi < prepared.length; pi++) {
    const g = prepared[pi];
    const n = g.attributes.position.count;
    if (col && parts[pi].color) { const c = parts[pi].color; for (let k = 0; k < n; k++) { col[(o + k) * 3] = c.r; col[(o + k) * 3 + 1] = c.g; col[(o + k) * 3 + 2] = c.b; } }
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// Lathe from [photoRow, halfWidthPx] points, ascending in height. UVs in metres.
function latheGeo(ptsPx, segs, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = ptsPx.map(([y, r]) => new THREE.Vector2(R(r), H(y)));
  return latheMetric(pts, segs, phiStart, phiLength);
}
function latheMetric(pts, segs, phiStart = 0, phiLength = Math.PI * 2) {
  const g = new THREE.LatheGeometry(pts, segs, phiStart, phiLength);
  const n = pts.length;
  const acc = [0];
  for (let j = 1; j < n; j++) acc[j] = acc[j - 1] + pts[j].distanceTo(pts[j - 1]);
  const uv = g.attributes.uv;
  for (let i = 0; i <= segs; i++) for (let j = 0; j < n; j++) {
    const k = i * n + j;
    uv.setXY(k, (i / segs) * phiLength * Math.max(pts[j].x, 0.3), acc[j]);
  }
  return g;
}

function smoothProfile(pts, n) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), false, 'centripetal');
  return curve.getPoints(n).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y));
}

// Ribbon (thin double-sided strip) along a 2D path (x, z) between heights y0..y1, offset outward.
function ribbonGeo(path, y0, y1) {
  const pos = [], nor = [], uv = [];
  let u = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1];
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
    const nx = dz / len, nz = -dx / len;
    const v = [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y0, z0], [x1, y1, z1], [x0, y1, z0]];
    const us = [u, u + len, u + len, u, u + len, u];
    const vs = [y0, y0, y1, y0, y1, y1];
    v.forEach((p, k) => { pos.push(...p); nor.push(nx, 0, nz); uv.push(us[k], vs[k]); });
    u += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function archPath(shape, w, springY, rise, steps = 24) {
  // arch outline helper: rectangle up to springY then half ellipse
  shape.moveTo(-w / 2, 0);
  shape.lineTo(-w / 2, springY);
  shape.absellipse(0, springY, w / 2, rise, Math.PI, 0, true, 0);
  shape.lineTo(w / 2, 0);
  shape.closePath();
  return shape;
}

// ---------------------------------------------------------------------------
// Procedural textures
// ---------------------------------------------------------------------------
function canvasTex(size, draw, { srgb = true, repeat = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(repeat, repeat);
  return t;
}
function speckle(ctx, size, n, rnd, lo, hi, a) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(lo + rnd() * (hi - lo));
    ctx.fillStyle = `rgba(${v},${v},${v},${a})`;
    ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// ---------------------------------------------------------------------------
// Window light patch. Instance attribute aWin = (height fraction 0..1, random 0..1).
// uLit 0..1: share of occupied windows that are lit. Deterministic per instance.
// ---------------------------------------------------------------------------
function patchWindows(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = U.uLit;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aWin;\nvarying vec2 vWin;\nvarying vec2 vWUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin; vWUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLit;\nvarying vec2 vWin;\nvarying vec2 vWUv;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float r = vWin.y;
          float occupied = step(r, 0.78);
          float thr = fract(r * 17.13) * 0.82 + (1.0 - vWin.x) * 0.16;
          float on = occupied * smoothstep(thr, thr + 0.05, uLit * 0.62);
          float k = fract(r * 5.71);
          vec3 warm = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.72, 0.36), k);
          vec3 cool = vec3(0.70, 0.84, 1.0);
          vec3 c = (fract(r * 3.37) > 0.92) ? cool : warm;
          float lamp = 0.45 + 0.55 * smoothstep(0.0, 1.0, vWUv.y);
          float blind = (fract(r * 11.3) > 0.8) ? 0.35 : 1.0;
          totalEmissiveRadiance += c * on * lamp * blind * (0.5 + 0.8 * fract(r * 13.7)) * 1.15;
        }`);
  };
  mat.customProgramCacheKey = () => 'pt-hq-window';
}

// ---------------------------------------------------------------------------
export function buildTowerHQ(opts = {}) {
  const tier = opts.tier === 'lite' ? 'lite' : 'high';
  const lite = tier === 'lite';
  const rand = mulberry32(opts.seed ?? 7);
  const group = new THREE.Group();
  group.name = 'PrincessTowerHQ';

  const tracked = { geo: [], mat: [], tex: [] };
  const G = (g) => (tracked.geo.push(g), g);
  const Mt = (m) => (tracked.mat.push(m), m);
  const Tx = (t) => (tracked.tex.push(t), t);

  const U = { uLit: { value: 0 } };
  const TILE = 1.2933;  // three cladding panels per measured floor pitch

  // ---- textures -----------------------------------------------------------
  const cladTex = Tx(canvasTex(256, (ctx, s) => {
    const r = mulberry32(11);
    ctx.fillStyle = '#efebe1'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 2200, r, 190, 250, 0.10);
    ctx.fillStyle = 'rgba(120,112,98,0.38)';
    ctx.fillRect(0, 0, s, 3); ctx.fillRect(0, 0, 3, s);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 3, s, 2); ctx.fillRect(3, 0, 2, s);
  }, { repeat: 1 / TILE }));
  const cladBump = Tx(canvasTex(256, (ctx, s) => {
    const r = mulberry32(12);
    ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 1500, r, 150, 255, 0.25);
    ctx.fillStyle = '#303030'; ctx.fillRect(0, 0, s, 4); ctx.fillRect(0, 0, 4, s);
  }, { srgb: false, repeat: 1 / TILE }));
  const crownTex = Tx(canvasTex(256, (ctx, s) => {
    const r = mulberry32(13);
    ctx.fillStyle = '#efeae0'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 1800, r, 200, 250, 0.08);
    ctx.fillStyle = 'rgba(130,122,108,0.22)'; ctx.fillRect(0, 0, s, 2); ctx.fillRect(0, 0, 2, s);
  }, { repeat: 1 / 2.2 }));
  const concTex = Tx(canvasTex(256, (ctx, s) => {
    const r = mulberry32(21);
    ctx.fillStyle = '#b3afa6'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 4000, r, 120, 215, 0.14);
    ctx.fillStyle = 'rgba(70,66,60,0.35)'; ctx.fillRect(0, 0, s, 2); ctx.fillRect(0, s / 2, s, 1);
    ctx.fillRect(0, 0, 2, s);
  }, { repeat: 1 / 2.4 }));

  // ---- materials ----------------------------------------------------------
  const cream = Mt(new THREE.MeshStandardMaterial({ color: 0xffffff, map: cladTex, bumpMap: cladBump, bumpScale: 2.0, roughness: 0.58, metalness: 0.0 }));
  const concrete = Mt(new THREE.MeshStandardMaterial({ color: 0xffffff, map: concTex, roughness: 0.92, metalness: 0 }));
  const crownCream = Mt(new THREE.MeshStandardMaterial({ color: 0xffffff, map: crownTex, roughness: 0.5, metalness: 0.02, emissive: 0xffa070, emissiveIntensity: 0 }));
  const glass = Mt(new THREE.MeshPhysicalMaterial({ color: 0x2b6d86, metalness: 0.6, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.04 }));
  const podGlass = Mt(new THREE.MeshPhysicalMaterial({ color: 0x1f5e9a, metalness: 0.55, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }));
  const spandrel = Mt(new THREE.MeshStandardMaterial({ color: 0x20394a, metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide }));
  const metal = Mt(new THREE.MeshStandardMaterial({ color: 0xd2cbbb, metalness: 0.95, roughness: 0.3 }));
  const darkMetal = Mt(new THREE.MeshStandardMaterial({ color: 0x3c3f46, metalness: 0.8, roughness: 0.4 }));
  const recess = Mt(new THREE.MeshStandardMaterial({ color: 0x30343d, metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide }));
  const bandGlass = Mt(new THREE.MeshPhysicalMaterial({ color: 0x1d5a9a, metalness: 0.3, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide, emissive: 0xffb070, emissiveIntensity: 0 }));
  const railGlass = Mt(new THREE.MeshPhysicalMaterial({ color: 0x9fd0dc, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }));
  const goreDark = Mt(new THREE.MeshStandardMaterial({ color: 0x80766a, metalness: 0.55, roughness: 0.38, side: THREE.DoubleSide }));
  const goreLight = Mt(new THREE.MeshStandardMaterial({ color: 0xd9d2c3, metalness: 0.2, roughness: 0.45, side: THREE.DoubleSide, emissive: 0xffa070, emissiveIntensity: 0 }));
  const greenery = Mt(new THREE.MeshStandardMaterial({ color: 0x3f6637, roughness: 0.98 }));
  const winMat = Mt(new THREE.MeshPhysicalMaterial({ color: 0x1f5f7a, metalness: 0.6, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }));
  patchWindows(winMat, U);
  const slotGlass = Mt(new THREE.MeshPhysicalMaterial({ color: 0x1b4678, metalness: 0.7, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));

  // ---- sign texture -------------------------------------------------------
  const signTex = Tx(canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#17181c'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#c9b27a';
    ctx.font = '600 56px "Jost", "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    ctx.fillText('PRINCESS TOWER', s / 2, s / 2);
  }, { repeat: 1 }));
  signTex.wrapS = signTex.wrapT = THREE.ClampToEdgeWrapping;
  const signMat = Mt(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5, metalness: 0.3 }));

  // ---- shared dimensions --------------------------------------------------
  const W = DIMS.shaftWidth, D = DIMS.shaftDepth, hw = W / 2;
  const yS0 = DIMS.podiumTop, yS1 = DIMS.shaftTop;
  const pitch = DIMS.floorPitch;
  const NF = DIMS.floors;
  const pierW = 7.5, pierD = 3.0, cornerZone = 5.0;
  const bayW = W - 2 * (pierW + cornerZone);       // centre bay, about 18.5 m
  const wallZ = hw - 2.3;                          // face of the recessed core
  const faces = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);

  const P = { cream: [], metal: [], conc: [], pod: [], spand: [], dark: [], green: [], slot: [], recess: [], sign: [] };
  const Mface = (phi, lx, y, lz, ry = 0) => {
    const c = Math.cos(phi), s = Math.sin(phi);
    const m = new THREE.Matrix4().makeRotationY(phi + ry);
    m.setPosition(lx * c + lz * s, y, -lx * s + lz * c);
    return m;
  };
  const box = (list, w, h, d, x, y, z, ry = 0) => {
    const m = new THREE.Matrix4().makeRotationY(ry); m.setPosition(x, y, z);
    list.push({ geo: boxGeo(w, h, d), m });
  };
  const boxFaces = (list, w, h, d, lx, y, lz) => {
    for (const phi of faces) list.push({ geo: boxGeo(w, h, d), m: Mface(phi, lx, y, lz) });
  };
  const geoFaces = (list, geo, lx = 0, y = 0, lz = 0) => {
    for (const phi of faces) list.push({ geo, m: Mface(phi, lx, y, lz) });
  };

  // ===== 1. SHAFT ==========================================================
  // Recessed opaque core (spandrel tone), full height.
  box(P.spand, 2 * wallZ, yS1 - yS0, 2 * wallZ, 0, (yS0 + yS1) / 2, 0);

  // Piers: cream, small windows, with pilaster ribs on their edges.
  for (const sgn of [-1, 1]) {
    const lx = sgn * (hw - cornerZone - pierW / 2);
    boxFaces(P.cream, pierW, yS1 - yS0, pierD, lx, (yS0 + yS1) / 2, hw - pierD / 2);
    for (const e of [-1, 1]) {
      boxFaces(P.cream, 0.4, yS1 - yS0, 0.5, lx + e * (pierW / 2 - 0.2), (yS0 + yS1) / 2, hw - 0.25);
    }
  }
  // Corner zones: solid cream behind the rounded balconies, as a narrow core strip.
  for (const sgn of [-1, 1]) {
    boxFaces(P.cream, 1.2, yS1 - yS0, 1.2, sgn * (hw - 0.6), (yS0 + yS1) / 2, hw - 0.6);
  }

  const slotW = 4.9;
  const bandB = DIMS.bandBottom, bandT = DIMS.bandTop;

  // Stepped band, full width, with a thin ledge underneath (marina.webp rows 225..244, 293..298).
  const ringBox = (hgt, proj, yc, thick = 2.6) => {
    const half = hw + proj;
    for (const phi of faces) P.cream.push({ geo: boxGeo(2 * half, hgt, thick), m: Mface(phi, 0, yc, half - thick / 2) });
  };
  ringBox(bandT - bandB, 0.9, (bandT + bandB) / 2);
  ringBox(1.5, 1.5, bandT - 0.75);
  ringBox(1.0, 1.5, bandB + 0.5);
  ringBox(DIMS.ledgeTop - DIMS.ledgeBottom, 0.55, (DIMS.ledgeTop + DIMS.ledgeBottom) / 2);
  // Dentils under the top of the band and under the shaft cap
  const dentils = (yc, half, sz, step) => {
    const n = Math.floor((2 * half) / step);
    for (const phi of faces) for (let i = 0; i < n; i++) {
      const lx = -half + step * (i + 0.5);
      P.cream.push({ geo: boxGeo(sz * 0.6, sz, sz), m: Mface(phi, lx, yc, half + sz * 0.5 - 0.1) });
    }
  };
  if (!lite) { dentils(bandB - 0.3, hw + 0.9, 0.6, 1.1); }

  // Shaft cap (roof slab), measured wider than shaft: 84 px against 82.5 px
  box(P.cream, 44.3, 1.6, 44.3, 0, yS1 - 0.8, 0);
  if (!lite) dentils(yS1 - 1.9, 22.0, 0.55, 1.2);

  // Roof terrace planting corners (aerial.webp shows planting on the roof at the corners). Approximate.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(P.green, 6.5, 0.5, 6.5, sx * (hw - 3.6), yS1 + 0.25, sz * (hw - 3.6));
  }

  // Tall dark arched slot on each face, with arched cream surround and keystone (marina.webp, night.webp).
  {
    const y0 = bandT + 0.4, y1 = yS1 - 4.2;
    const sh = new THREE.Shape();
    sh.moveTo(-slotW / 2, y0); sh.lineTo(-slotW / 2, y1 - slotW / 2);
    sh.absarc(0, y1 - slotW / 2, slotW / 2, Math.PI, 0, true);
    sh.lineTo(slotW / 2, y0); sh.closePath();
    const sg = G(new THREE.ShapeGeometry(sh, 10));
    geoFaces(P.slot, sg, 0, 0, hw + 0.04);
    // surround: arched band around the slot top
    const outer = new THREE.Shape();
    const oR = slotW / 2 + 0.9;
    outer.moveTo(-oR, y1 - 20); outer.lineTo(-oR, y1 - slotW / 2);
    outer.absarc(0, y1 - slotW / 2, oR, Math.PI, 0, true);
    outer.lineTo(oR, y1 - 20); outer.lineTo(slotW / 2, y1 - 20); outer.lineTo(slotW / 2, y1 - slotW / 2);
    outer.absarc(0, y1 - slotW / 2, slotW / 2, 0, Math.PI, false);
    outer.lineTo(-slotW / 2, y1 - 20); outer.closePath();
    const eg = G(new THREE.ExtrudeGeometry(outer, { depth: 0.7, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 10 }));
    geoFaces(P.cream, eg, 0, 0, hw - 0.5);
    // keystone and pediment cartouche above the slot
    for (const phi of faces) {
      P.cream.push({ geo: boxGeo(2.2, 2.6, 1.4), m: Mface(phi, 0, y1 + 0.6, hw - 0.3) });
      P.cream.push({ geo: boxGeo(7.0, 0.8, 1.2), m: Mface(phi, 0, y1 + 2.2, hw - 0.5) });
    }
  }

  // ===== 2. PODIUM and ENTRANCE =============================================
  const pw = W + 0.4, phh = DIMS.podiumBodyTop, pTop = DIMS.podiumTop, ph = pw / 2;
  box(P.pod, pw - 0.2, phh, pw - 0.2, 0, phh / 2, 0);
  // stone plinth and kerb
  box(P.conc, pw + 1.2, 0.9, pw + 1.2, 0, 0.45, 0);
  // Cornice (heavy, cream) and raised central block above the entrance (entrance.webp)
  const corniceHalf = 22.6;
  for (const phi of faces) {
    P.cream.push({ geo: boxGeo(2 * corniceHalf, 1.2, 2.2), m: Mface(phi, 0, phh + 0.6, corniceHalf - 1.1) });
    P.cream.push({ geo: boxGeo(2 * (corniceHalf - 0.3), pTop - phh - 1.2, 2.0), m: Mface(phi, 0, (phh + 1.2 + pTop) / 2, corniceHalf - 1.4) });
  }
  if (!lite) dentils(phh - 0.35, corniceHalf - 0.2, 0.5, 1.0);
  {
    const sh = new THREE.Shape();
    sh.moveTo(-7.2, 0); sh.lineTo(7.2, 0); sh.lineTo(5.0, 2.0); sh.lineTo(-5.0, 2.0); sh.closePath();
    const bg = G(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }));
    P.cream.push({ geo: bg, m: new THREE.Matrix4().makeTranslation(0, pTop, corniceHalf - 1.7) });
  }
  // Pilasters: corners of each face and beside the entrance
  for (const phi of faces) for (const sgn of [-1, 1]) {
    P.cream.push({ geo: boxGeo(3.2, phh, 1.0), m: Mface(phi, sgn * (ph - 1.6), phh / 2, ph - 0.05) });
  }
  for (const sgn of [-1, 1]) {
    P.cream.push({ geo: boxGeo(1.6, phh, 1.4), m: Mface(0, sgn * 6.7, phh / 2, ph + 0.4) });
    P.cream.push({ geo: boxGeo(0.7, phh, 1.8), m: Mface(0, sgn * 7.7, phh / 2, ph + 0.5) });
  }
  // Curtain wall grid on the podium faces (metal), skipping the entrance opening
  {
    const x0 = ph - 3.4;
    for (const phi of faces) {
      for (let x = -x0 + 0.4; x <= x0; x += 1.6) {
        if (phi === 0 && Math.abs(x) < 6.0) continue;
        P.metal.push({ geo: boxGeo(0.1, phh - 1.0, 0.16), m: Mface(phi, x, 0.9 + (phh - 1.0) / 2, ph - 0.05) });
      }
      for (const yy of [3.0, 5.2, 7.4]) {
        const segs = phi === 0 ? [[-x0, -6.0], [6.0, x0]] : [[-x0, x0]];
        for (const [a, b] of segs) P.metal.push({ geo: boxGeo(b - a, 0.1, 0.16), m: Mface(phi, (a + b) / 2, yy, ph - 0.05) });
      }
    }
  }
  // Arched entrance: cream surround ring, glazing with fan mullions, door grid, sign panel
  {
    const iw = 8.0, spring = 4.0, ringT = 1.15;
    const outer = new THREE.Shape();
    outer.moveTo(-iw / 2 - ringT, 0); outer.lineTo(-iw / 2 - ringT, spring);
    outer.absellipse(0, spring, iw / 2 + ringT, iw / 2 + ringT, Math.PI, 0, true);
    outer.lineTo(iw / 2 + ringT, 0); outer.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-iw / 2, 0); hole.lineTo(-iw / 2, spring);
    hole.absellipse(0, spring, iw / 2, iw / 2, Math.PI, 0, true);
    hole.lineTo(iw / 2, 0); hole.closePath();
    outer.holes.push(hole);
    const ring = G(new THREE.ExtrudeGeometry(outer, { depth: 0.9, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 20 }));
    P.cream.push({ geo: ring, m: new THREE.Matrix4().makeTranslation(0, 0.9, ph + 0.05) });
    const inf = new THREE.Shape();
    inf.moveTo(-iw / 2, 0); inf.lineTo(-iw / 2, spring);
    inf.absellipse(0, spring, iw / 2, iw / 2, Math.PI, 0, true);
    inf.lineTo(iw / 2, 0); inf.closePath();
    const ig = G(new THREE.ShapeGeometry(inf, 20));
    P.pod.push({ geo: ig, m: new THREE.Matrix4().makeTranslation(0, 0.9, ph + 0.15) });
    // fan mullions
    const fy = 0.9 + spring;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      const ln = iw / 2;
      const mm = new THREE.Matrix4().makeTranslation(Math.cos(a) * ln / 2, fy + Math.sin(a) * ln / 2, ph + 0.2);
      const rot = new THREE.Matrix4().makeRotationZ(a);
      P.metal.push({ geo: boxGeo(ln, 0.09, 0.12), m: mm.multiply(rot) });
    }
    P.metal.push({ geo: boxGeo(iw, 0.1, 0.14), m: new THREE.Matrix4().makeTranslation(0, fy, ph + 0.2) });
    for (let i = 1; i < 5; i++) P.metal.push({ geo: boxGeo(0.09, spring, 0.14), m: new THREE.Matrix4().makeTranslation(-iw / 2 + (iw / 5) * i, 0.9 + spring / 2, ph + 0.2) });
    // sign panel (the photograph shows "PRINCESS TOWER" in Latin letters above the doors; height assumed)
    const sp = G(new THREE.PlaneGeometry(6.8, 1.3));
    P.sign.push({ geo: sp, m: new THREE.Matrix4().makeTranslation(0, 3.6, ph + 0.42) });
    // steps
    box(P.conc, 12.5, 0.18, 2.4, 0, 0.18 + 0.09, ph + 1.4);
    box(P.conc, 14.5, 0.18, 2.4, 0, 0.09, ph + 2.2);
  }

  // ===== 3. CROWN ===========================================================
  const crownGroup = new THREE.Group(); crownGroup.name = 'crown';
  const crownMeshes = [];
  const addMesh = (geo, mat, name, cast = true, parent = crownGroup) => {
    const m = new THREE.Mesh(G(geo), mat); m.name = name; m.castShadow = cast; m.receiveShadow = true;
    parent.add(m); crownMeshes.push(m); return m;
  };
  const SEG = lite ? 48 : 96;

  // 3a. Drum. Profile rows and half widths read from marina.webp silhouette (MEASUREMENTS.md).
  addMesh(latheGeo([[110, 37.0], [108.6, 38.6], [106, 38.4], [103.5, 37.6], [99, 37.5], [98, 38.5], [95, 38.4]], SEG), crownCream, 'drumLower');
  // dark concave wall behind the fins (shows between the fins), meeting the smooth wall above
  addMesh(latheGeo([[95.5, 37.4], [92, 35.4], [88, 33.9], [84.4, 33.2]], SEG), recess, 'finRecess', false);
  // smooth cream wall curving inward above the fins, with two mouldings
  addMesh(latheGeo([[84.6, 34.6], [83.2, 34.0], [82, 32.8], [80.6, 31.9], [80.0, 32.3], [79.5, 31.8], [75, 31.6], [73.6, 31.6], [73.2, 32.1], [72.6, 32.1], [72.2, 31.3]], SEG), crownCream, 'drumUpper');
  // stepped ledge the fins stand on
  addMesh(latheGeo([[96.6, 38.2], [95.9, 38.45], [95.2, 38.4], [94.8, 36.6]], SEG), crownCream, 'finLedge');
  // belt cornice between drum levels
  addMesh(latheGeo([[99.2, 38.6], [98.7, 39.0], [98.2, 38.6]], SEG), crownCream, 'belt');
  // glazed band (frustum narrowing upward) with horizontal mullion rings
  addMesh(latheGeo([[72, 31.0], [68, 29.8], [65, 28.7]], SEG), bandGlass, 'glazedBand', false);
  const bandRings = [];
  for (const [row, r] of [[71.2, 30.85], [68.6, 30.0], [66.0, 29.2]]) {
    const geo = new THREE.TorusGeometry(R(r) + 0.03, 0.07, 4, SEG);
    geo.rotateX(Math.PI / 2); geo.translate(0, H(row), 0);
    bandRings.push({ geo, m: null });
  }
  // window ring above the band
  addMesh(latheGeo([[65, 28.4], [64, 28.0], [62.5, 27.4], [61.6, 27.6]], SEG), crownCream, 'windowRing');

  // 3b. Dome: 24 gores, alternating dark metallic and cream, with ribs. Gore count by eye from crown.webp.
  {
    const ctrl = [[61.5, 26.4], [58, 23.8], [54, 20.2], [50, 16.4], [47, 12.0], [45, 8.2], [44, 5.4], [43.3, 3.4]].map(([y, r]) => new THREE.Vector2(R(r), H(y)));
    const prof = smoothProfile(ctrl, lite ? 10 : 18);
    const N = 24, dark = [], light = [], ribs = [];
    for (let i = 0; i < N; i++) {
      const phi0 = (i / N) * Math.PI * 2;
      const g = latheMetric(prof, lite ? 2 : 3, phi0, (Math.PI * 2) / N);
      (i % 2 ? light : dark).push({ geo: g, m: null });
    }
    if (!lite) {
      const ribPts = prof.map((p) => new THREE.Vector2(p.x * 1.012 + 0.12, p.y + 0.02));
      for (let i = 0; i < N; i++) {
        const phi0 = (i / N) * Math.PI * 2 - 0.018;
        ribs.push({ geo: latheMetric(ribPts, 2, phi0, 0.036), m: null });
      }
    }
    addMesh(mergeParts(dark), goreDark, 'domeDark');
    addMesh(mergeParts(light), goreLight, 'domeLight');
    if (ribs.length) addMesh(mergeParts(ribs), metal, 'domeRibs', false);
  }

  // 3c. Spire: trumpet flare, ring collar, rod, knob and tip. Metres from marina.webp rows.
  {
    const sp = [
      [R(7.0), H(43.6)], [R(5.2), H(41.6)], [R(3.6), H(39.2)], [R(2.4), H(37.2)], [R(1.6), H(35.4)], [R(1.1), H(33.4)], [0.6, H(31.8)],
      [0.5, H(30.6)], [0.5, H(28)], [0.47, H(18)], [0.43, H(9)], [0.3, H(5.4)], [0.0, TOTAL_HEIGHT],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    addMesh(latheMetric(sp, 16), metal, 'spire');
    const ycol = H(30.2);
    const parts = [
      { geo: new THREE.TorusGeometry(1.05, 0.2, 8, 24).rotateX(Math.PI / 2).translate(0, ycol, 0), m: null },
      { geo: new THREE.TorusGeometry(0.7, 0.13, 6, 20).rotateX(Math.PI / 2).translate(0, ycol + 0.9, 0), m: null },
      { geo: new THREE.SphereGeometry(0.55, 12, 8).translate(0, H(24), 0), m: null },
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      parts.push({ geo: boxGeo(0.14, 0.14, 1.6), m: new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * 1.4, ycol, Math.cos(a) * 1.4) });
    }
    addMesh(mergeParts(parts), metal, 'spireDetails', false);
  }

  // Lancet fins. Unit-size shape scaled per instance.
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.5, 0); finShape.lineTo(-0.5, 0.52);
  finShape.bezierCurveTo(-0.5, 0.80, -0.2, 0.93, 0, 1);
  finShape.bezierCurveTo(0.2, 0.93, 0.5, 0.80, 0.5, 0.52);
  finShape.lineTo(0.5, 0); finShape.closePath();
  const finGeo = G(new THREE.ExtrudeGeometry(finShape, { depth: 1, bevelEnabled: false, curveSegments: lite ? 3 : 6 }));
  const finUV = finGeo.attributes.uv;
  for (let i = 0; i < finUV.count; i++) finUV.setXY(i, finUV.getX(i) * 3.5, finUV.getY(i) * 6);
  const dummy = new THREE.Object3D();
  const ringMatrices = (n, radius, y, tiltDeg, sx, sy, sz, phase = 0) => {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2 + phase;
      dummy.position.set(Math.sin(th) * radius, y, Math.cos(th) * radius);
      dummy.rotation.set(0, 0, 0);
      dummy.rotateY(th);
      dummy.rotateX(THREE.MathUtils.degToRad(tiltDeg));
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      arr.push(dummy.matrix.clone());
    }
    return arr;
  };
  const addInstanced = (name, geo, mat, matrices, aWin, cast = false) => {
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true;
    if (aWin) geo.setAttribute('aWin', new THREE.InstancedBufferAttribute(new Float32Array(aWin), 2));
    return mesh;
  };
  const nBig = lite ? 24 : 30, nSmall = lite ? 24 : 36;
  // Big arch fins on the drum ledge (30 by eye from crown.webp, plus or minus 4)
  group.add(addInstanced('drumFins', finGeo, crownCream, ringMatrices(nBig, R(35.5), H(95.0), -11, R(5.6), R(12.2), R(3.4)), null, true));
  // Fringe fins at the dome base (36 by eye), leaning outward like petals
  group.add(addInstanced('fringeFins', finGeo, crownCream, ringMatrices(nSmall, R(23.6), H(63.2), 3, R(3.8), R(7.4), R(2.4), 0.05), null, true));

  // Drum windows (two rings of 48 and 48) and window ring above the glazed band, as panel instances
  const winM = [], winA = [];
  const pushWin = (m, yFrac) => { winM.push(m); winA.push(yFrac, rand()); };
  const ringWin = (n, radius, y, sx, sy, sz, yFrac) => {
    for (let i = 0; i < n; i++) {
      const th = ((i + 0.5) / n) * Math.PI * 2;
      dummy.position.set(Math.sin(th) * radius, y, Math.cos(th) * radius);
      dummy.rotation.set(0, th, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
      pushWin(dummy.matrix.clone(), yFrac);
    }
  };
  ringWin(48, R(37.7), H(101.2), 1.0, 2.1, 0.5, 0.97);
  ringWin(48, R(27.9), H(63.6), 0.8, 1.2, 0.5, 1.0);

  // ===== 4. FACADE INSTANCES (curtain wall, balconies) =======================
  const ph1 = pitch - 0.9 - 0.1;                // clear glazing height per floor
  const panelCount = 4;
  const panelPitch = (bayW - 0.6) / panelCount;
  const bowW = bayW - 0.5;
  const bowApex = -0.15;                          // apex of balcony bow, relative to pier face plane (lz = hw)
  const bowEnds = -1.55;
  const bowPath = [];
  const BS = lite ? 8 : 14;
  for (let i = 0; i <= BS; i++) {
    const u = (i / BS) * 2 - 1;
    bowPath.push([u * bowW / 2, hw + bowEnds + (bowApex - bowEnds) * (1 - u * u)]);
  }
  // bow slab, 0.45 thick, solid cream
  const slabShape = new THREE.Shape();
  slabShape.moveTo(-bowW / 2, wallZ - 0.02);
  for (const [x, z] of bowPath) slabShape.lineTo(x, z);
  slabShape.lineTo(bowW / 2, wallZ - 0.02); slabShape.closePath();
  const slabGeo = G(new THREE.ExtrudeGeometry(slabShape, { depth: 0.9, bevelEnabled: false }));
  slabGeo.rotateX(Math.PI / 2);                    // shape y becomes +z (outward), extrusion goes down
  slabGeo.translate(0, 0.9, 0);                    // slab spans y 0..0.9
  const balGeo = G(ribbonGeo(bowPath.map(([x, z]) => [x, z - 0.04]), 0.9, 1.95));
  const railGeo = G(ribbonGeo(bowPath.map(([x, z]) => [x, z - 0.02]), 1.91, 1.99));

  const slabM = [], balM = [], mullM = [], cornerM = [], cornerBalM = [];
  const unitBox = G(new THREE.BoxGeometry(1, 1, 1));
  const pierX = hw - cornerZone - pierW / 2;
  const pierWinW = 1.7, pierWinH = 2.0;
  const m4 = new THREE.Matrix4(), qR = new THREE.Quaternion(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), axY = new THREE.Vector3(0, 1, 0);
  const mat = (phi, lx, y, lz, sx, sy, sz) => {
    const c = Math.cos(phi), s = Math.sin(phi);
    vP.set(lx * c + lz * s, y, -lx * s + lz * c);
    qR.setFromAxisAngle(axY, phi);
    vS.set(sx, sy, sz);
    return m4.compose(vP, qR, vS).clone();
  };
  const bandFloorLo = (bandB - yS0) / pitch;      // floors whose slab y is above this belong to band/upper
  for (let k = 0; k < NF; k++) {
    const y0 = yS0 + k * pitch + 0.02;
    const yFrac = k / (NF - 1);
    const inBand = y0 >= bandB - 0.3 && y0 < bandT - 0.2;
    if (inBand) continue;
    for (let f = 0; f < 4; f++) {
      const phi = faces[f];
      // pier windows (small squares) on both piers
      for (const sgn of [-1, 1]) {
        const x = sgn * pierX;
        pushWin(mat(phi, x, y0 + 0.65 + pierWinH / 2, hw + 0.02, pierWinW, pierWinH, 0.14), yFrac);
      }
      {
        // centre bay: bowed balcony stack with glass wall behind
        slabM.push(mat(phi, 0, y0, 0, 1, 1, 1));
        if (!lite) {
          balM.push(mat(phi, 0, y0, 0, 1, 1, 1));
        }
        for (let p = 0; p < panelCount; p++) {
          const x = -bayW / 2 + 0.3 + panelPitch * (p + 0.5);
          pushWin(mat(phi, x, y0 + 0.95 + ph1 / 2, wallZ + 0.06, panelPitch - 0.14, ph1, 0.12), yFrac);
        }
        if (!lite) for (let p = 0; p <= panelCount; p++) {
          const x = -bayW / 2 + 0.3 + panelPitch * p;
          mullM.push(mat(phi, x, y0 + 0.95 + ph1 / 2, wallZ + 0.12, 0.12, ph1 + 0.05, 0.2));
        }
      }
      // corner rounded balconies (cylinders), one per corner per row, built once per corner (f and f+1 share corners)
    }
    // corner balconies: four corners
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      dummy.position.set(sx * (hw - 2.5), y0, sz * (hw - 2.5));
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      cornerM.push(dummy.matrix.clone());
      if (!lite) cornerBalM.push(dummy.matrix.clone());
    }
  }

  const slabs = addInstanced('balconySlabs', slabGeo, cream, slabM, null, !lite);
  group.add(slabs);
  if (balM.length) {
    group.add(addInstanced('balconyGlass', balGeo, railGlass, balM));
    group.add(addInstanced('balconyRails', railGeo, metal, balM));
  }
  if (mullM.length) group.add(addInstanced('mullions', unitBox, metal, mullM));
  {
    const cg = G(new THREE.CylinderGeometry(2.45, 2.45, 0.9, lite ? 12 : 20, 1));
    const cuv = cg.attributes.uv;
    for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i) * 15, cuv.getY(i) * 1.4);
    cg.translate(0, 0.45, 0);
    group.add(addInstanced('cornerBalconies', cg, cream, cornerM, null, !lite));
    if (cornerBalM.length) {
      const bg = G(new THREE.CylinderGeometry(2.4, 2.4, 1.05, 20, 1, true));
      bg.translate(0, 0.9 + 0.525, 0);
      group.add(addInstanced('cornerGlass', bg, railGlass, cornerBalM));
      const rg = G(new THREE.CylinderGeometry(2.41, 2.41, 0.08, 20, 1, true)); rg.translate(0, 1.95, 0);
      group.add(addInstanced('cornerRails', rg, metal, cornerBalM));
    }
  }
  const windows = addInstanced('windowPanels', G(new THREE.BoxGeometry(1, 1, 1)), winMat, winM, winA, false);
  group.add(windows);

  // ===== 5. MERGE STATIC MESHES ===============================================
  const addMerged = (parts, material, name, cast = true, recv = true) => {
    if (!parts.length) return null;
    const m = new THREE.Mesh(G(mergeParts(parts)), material);
    m.name = name; m.castShadow = cast; m.receiveShadow = recv;
    group.add(m); return m;
  };
  addMerged(P.cream, cream, 'cream');
  addMerged(P.spand, spandrel, 'core');
  addMerged(P.metal, metal, 'metal', false);
  addMerged(P.conc, concrete, 'concrete');
  addMerged(P.pod, podGlass, 'podiumGlass');
  addMerged(P.green, greenery, 'planting');
  addMerged(P.slot, slotGlass, 'slot', false);
  addMerged(P.sign, signMat, 'sign', false);
  // glazed band mullion rings merge
  {
    const bm = new THREE.Mesh(G(mergeParts(bandRings)), metal);
    bm.name = 'bandRings'; crownGroup.add(bm);
    // 72 vertical mullions on the band
    const vm = [];
    for (let i = 0; i < 72; i++) {
      const th = (i / 72) * Math.PI * 2;
      const rr = R(29.9) + 0.03;
      const g = boxGeo(0.07, H(65.2) - H(72), 0.07);
      vm.push({ geo: g, m: new THREE.Matrix4().makeRotationY(th).setPosition(Math.sin(th) * rr, (H(65.2) + H(72)) / 2, Math.cos(th) * rr) });
    }
    if (!lite) crownGroup.add(new THREE.Mesh(G(mergeParts(vm)), darkMetal));
  }
  group.add(crownGroup);

  // ---- API -----------------------------------------------------------------
  const setLit = (v) => {
    const t = Math.min(1, Math.max(0, v));
    U.uLit.value = t;
    bandGlass.emissiveIntensity = 0.55 * Math.min(1, t * 1.2);
    crownCream.emissiveIntensity = 0.06 * t;
    goreLight.emissiveIntensity = 0.12 * t;
  };
  setLit(0);

  let triangles = 0, drawCalls = 0, instances = 0, meshes = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++; drawCalls++;
    const g = o.geometry;
    const per = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    const n = o.isInstancedMesh ? o.count : 1;
    if (o.isInstancedMesh) instances += n;
    triangles += per * n;
  });
  const stats = { triangles: Math.round(triangles), drawCalls, instances, tier };

  const dispose = () => {
    tracked.geo.forEach((g) => g.dispose());
    group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    tracked.mat.forEach((m) => m.dispose());
    tracked.tex.forEach((t) => t.dispose());
  };

  return { group, setLit, dims: DIMS, stats, uniforms: U, dispose, materials: { cream, glass, winMat, bandGlass, crownCream, goreLight } };
}
