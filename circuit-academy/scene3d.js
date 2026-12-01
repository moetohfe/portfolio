/* ================= Circuit Sandbox · 3D scene =================
   Renders the circuit data model (px coordinates, 20 px = 1 grid unit) as a physical board.
   Everything that moves or glows is driven by the simulation values passed into update().      */
const S3D = (() => {
const T = THREE;
const U = 20, CX = 600, CY = 380;                 // px per grid unit, px at board center
const BW = 64, BD = 44, BT = 1.0;                  // board size (grid units) and thickness
const W = (x, y, h = 0) => new T.Vector3((x - CX) / U, h, (y - CY) / U);
const PX = v => ({ x: v.x * U + CX, y: v.z * U + CY });
const LED_HEX = ENG.LED_HEX;
const BAND = ['#151515', '#6e3d1d', '#cf2a1d', '#ee7a18', '#f2c014', '#2e9246', '#2b62c9', '#7f47cf', '#8a8f98', '#f2f2f2'];

let renderer, scene, camera, canvas, envTex, keyLight, floorMesh, boardGroup;
let compRoot, padRoot, fxRoot, ghostRoot, particles, snapRing, halo, handles = [], probeMarks = [];
const objs = new Map(), pads = new Map();
const settings = { particles: true, glow: true, shadows: true, reflections: true, quality: 'high', reduced: false };
let ledLights = 0;
const MAX_P = 2400;

/* ---------- materials ---------- */
const M = {};
function mats() {
  M.metal = new T.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 1, roughness: 0.25 });
  M.tin = new T.MeshStandardMaterial({ color: 0xc8ced6, metalness: 1, roughness: 0.38 });
  M.gold = new T.MeshStandardMaterial({ color: 0xd8a94b, metalness: 1, roughness: 0.32 });
  M.hole = new T.MeshStandardMaterial({ color: 0x07090c, roughness: 0.9 });
  M.black = new T.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.6, metalness: 0.05 });
  M.blackGloss = new T.MeshStandardMaterial({ color: 0x14171d, roughness: 0.3 });
  M.resBody = new T.MeshStandardMaterial({ color: 0xe2c896, roughness: 0.62 });
  M.copper = new T.MeshStandardMaterial({ color: 0xc8743a, metalness: 1, roughness: 0.3 });
  M.ferrite = new T.MeshStandardMaterial({ color: 0x33373e, roughness: 0.75 });
  M.alu = new T.MeshStandardMaterial({ color: 0xd3d8de, metalness: 1, roughness: 0.22 });
  M.edge = new T.MeshStandardMaterial({ color: 0xE4DCC8, roughness: 0.85 });
  M.particle = new T.MeshBasicMaterial({ color: 0xF0A020, toneMapped: false });
  M.handle = new T.MeshStandardMaterial({ color: 0x2865B8, emissive: 0x2865B8, emissiveIntensity: 0.35, roughness: 0.3 });
}

/* ---------- ink outlines: an inverted hull pushed out along view-space normals, so the line keeps a
   constant on-screen width at any zoom (the hand-drawn engineering look of the reference) ---------- */
const INK = 0x26261f;
function inkMaterial(hex = INK, w = 1) {
  return new T.ShaderMaterial({
    uniforms: { uColor: { value: new T.Color(hex) }, uW: { value: 0.0021 * w } },
    vertexShader: 'uniform float uW; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * uW * max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); \n#include <colorspace_fragment>\n }',
    side: T.BackSide,
  });
}
function inkify(root, mat) {
  const list = []; root.traverse(n => { if (n.isMesh && !n.userData.noInk && n.material && !n.material.transparent && n.geometry && n.geometry.attributes.normal) list.push(n); });
  list.forEach(n => { const h = new T.Mesh(n.geometry, mat); h.userData.noInk = true; h.userData.ink = true; h.castShadow = false; h.receiveShadow = false; h.raycast = () => {}; n.add(h); });
  return mat;
}

/* ---------- textures drawn on canvas ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function boardTex(under) {
  return canvasTex(2048, 1408, (g, w, h) => {
    const px = w / BW;
    g.fillStyle = under ? '#E8E1CF' : '#F3EFE3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(110,96,64,${Math.random() * 0.03})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    if (!under) {
      g.lineWidth = 1; g.strokeStyle = 'rgba(40,101,184,0.10)';
      for (let x = 0; x <= BW; x++) { g.beginPath(); g.moveTo(x * px, 0); g.lineTo(x * px, h); g.stroke(); }
      for (let y = 0; y <= BD; y++) { g.beginPath(); g.moveTo(0, y * px); g.lineTo(w, y * px); g.stroke(); }
      g.strokeStyle = 'rgba(40,101,184,0.2)'; g.lineWidth = 1.6;
      for (let x = 0; x <= BW; x += 5) { g.beginPath(); g.moveTo(x * px, 0); g.lineTo(x * px, h); g.stroke(); }
      for (let y = 0; y <= BD; y += 5) { g.beginPath(); g.moveTo(0, y * px); g.lineTo(w, y * px); g.stroke(); }
      g.fillStyle = 'rgba(70,62,44,0.26)';
      for (let x = 1; x < BW; x++) for (let y = 1; y < BD; y++) { g.beginPath(); g.arc(x * px, y * px, 2.4, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(36,36,36,0.55)'; g.lineWidth = 3; g.strokeRect(px * 1.2, px * 1.2, w - px * 2.4, h - px * 2.4);
      // rail markings like a breadboard: + / − stripes along the long edges
      [[0.55, '#C8483A'], [0.85, '#2865B8']].forEach(([f, c]) => { g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = 3; g.beginPath(); g.moveTo(px * 3, px * f); g.lineTo(w - px * 3, px * f); g.stroke(); g.beginPath(); g.moveTo(px * 3, h - px * f); g.lineTo(w - px * 3, h - px * f); g.stroke(); g.globalAlpha = 1; });
      g.fillStyle = 'rgba(36,36,36,0.78)'; g.font = `700 ${px * 0.85}px RobotoV, Roboto, Arial`; g.fillText('CIRCUIT ACADEMY', px * 2, h - px * 1.9);
      g.font = `500 ${px * 0.5}px Consolas, monospace`; g.fillStyle = 'rgba(36,36,36,0.55)'; g.fillText('REV 3.0 · 1 GRID = 2.54 mm · M. TOHFE', px * 2, h - px * 1.25);
    } else {
      g.strokeStyle = 'rgba(200,120,58,0.85)'; g.lineWidth = px * 0.28; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (k % 2) x += (Math.random() - .5) * w * .4; else y += (Math.random() - .5) * h * .4; g.lineTo(x, y); } g.stroke(); }
      g.save(); g.translate(w, 0); g.scale(-1, 1);   // drawn mirrored so it reads correctly when viewed from below
      g.fillStyle = 'rgba(36,36,36,0.7)'; g.font = `700 ${px * 1.1}px RobotoV, Roboto, Arial`; g.textAlign = 'center';
      g.fillText('UNDERSIDE · BOTTOM COPPER', w / 2, h / 2 - px * 0.6); g.font = `500 ${px * 0.6}px Consolas, monospace`; g.fillText('Designed by Mohammad Tohfe · University of Michigan–Dearborn', w / 2, h / 2 + px * 0.6); g.restore();
    }
    g.fillStyle = '#C9A44E';
    [[2.5, 2.5], [BW - 2.5, 2.5], [2.5, BD - 2.5], [BW - 2.5, BD - 2.5]].forEach(([x, y]) => { g.beginPath(); g.arc(x * px, y * px, px * 0.9, 0, 7); g.fill(); g.fillStyle = '#3a3428'; g.beginPath(); g.arc(x * px, y * px, px * 0.5, 0, 7); g.fill(); g.fillStyle = '#C9A44E'; });
  });
}
function batteryTex(v) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#132b4f'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(.5, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#14b8a6'; g.fillRect(0, h * 0.62, w, h * 0.38);
    g.save(); g.translate(w * 0.5, h * 0.33); g.fillStyle = '#fff'; g.font = '700 64px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ENG_fmt(v, 'V'), 0, 0); g.restore();
    g.fillStyle = '#0b1f3a'; g.font = '800 46px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+  POWER CELL', w / 2, h * 0.81);
  });
}
function capTex(v) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#1d3f77'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c7d2e0'; g.fillRect(w * 0.82, 0, w * 0.18, h);
    g.fillStyle = '#1d3f77'; g.font = '800 40px Arial'; g.textAlign = 'center'; for (let i = 0; i < 4; i++) g.fillText('−', w * 0.91, 50 + i * 60);
    g.fillStyle = '#e8eef6'; g.font = '700 46px Segoe UI, Arial'; g.fillText(ENG_fmt(v, 'F'), w * 0.4, h * 0.42); g.font = '600 30px Segoe UI, Arial'; g.fillStyle = '#9fb3cf'; g.fillText('105°C  25V', w * 0.4, h * 0.68);
  });
}
function haloTex() {
  return canvasTex(256, 128, (g, w, h) => { const r = 40; g.strokeStyle = 'rgba(40,101,184,1)'; g.lineWidth = 6; g.fillStyle = 'rgba(40,101,184,0.12)'; g.setLineDash([18, 12]); g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill(); g.stroke(); });
}
function ENG_fmt(x, u) { const a = Math.abs(x); const ps = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']]; for (const [p, s] of ps) if (a >= p * 0.9995) { let n = x / p; let str = (Math.abs(n) >= 100 ? n.toFixed(0) : n.toPrecision(3)); if (str.includes('.')) str = str.replace(/\.?0+$/, ''); return str + s + u; } return x + u; }

/* ---------- environment: studio reflections + lights ---------- */
function environment() {
  const pm = new T.PMREMGenerator(renderer);
  const env = new T.Scene();
  env.add(new T.Mesh(new T.BoxGeometry(60, 30, 60), new T.MeshBasicMaterial({ color: 0xd9d3c4, side: T.BackSide })));
  const panel = (w, h, x, y, z, ry, rx, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); env.add(m); };
  panel(34, 8, 0, 14.5, 0, 0, Math.PI / 2, 0xffffff);        // big overhead softbox
  panel(16, 12, -29, 6, 0, Math.PI / 2, 0, 0xf4f7ff);         // cool side card
  panel(12, 10, 29, 4, 8, -Math.PI / 2, 0, 0xfff1dc);         // warm side card
  envTex = pm.fromScene(env, 0.04).texture; pm.dispose();
  scene.environment = settings.reflections ? envTex : null;

  scene.add(new T.HemisphereLight(0xfffbf2, 0xcfc6b0, 1.25));
  keyLight = new T.DirectionalLight(0xfff6e8, 2.1); keyLight.position.set(18, 36, 22);
  keyLight.castShadow = true; keyLight.shadow.mapSize.set(2048, 2048);
  Object.assign(keyLight.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 120 });
  keyLight.shadow.bias = -0.0004; keyLight.shadow.normalBias = 0.03; keyLight.shadow.radius = 6;
  scene.add(keyLight);
  const fill = new T.DirectionalLight(0xe6eeff, 0.6); fill.position.set(-26, 18, -10); scene.add(fill);
  const under = new T.DirectionalLight(0xfff4e2, 1.4); under.position.set(-8, -30, 14); scene.add(under);   // lights the underside when the board is flipped
  floorMesh = new T.Mesh(new T.PlaneGeometry(500, 500), new T.ShadowMaterial({ opacity: 0.13, color: 0x5a4a2a }));
  floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.y = -7; floorMesh.receiveShadow = true; scene.add(floorMesh);
}

/* ---------- the board ---------- */
function roundedRect(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function board() {
  boardGroup = new T.Group(); scene.add(boardGroup);
  const shape = roundedRect(BW, BD, 1.4);
  const body = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: BT - 0.24, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 12 }), M.edge);
  body.rotation.x = -Math.PI / 2; body.position.y = -(BT - 0.12);
  body.castShadow = true; body.receiveShadow = true; boardGroup.add(body);
  inkify(body, inkMaterial(INK, 1.2));
  const topT = boardTex(false); topT.repeat.set(1 / BW, 1 / BD); topT.offset.set(0.5, 0.5);
  const top = new T.Mesh(new T.ShapeGeometry(shape, 12), new T.MeshStandardMaterial({ map: topT, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.4 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.004; top.receiveShadow = true; top.userData.noInk = true; boardGroup.add(top); top.name = 'boardTop';
  const botT = boardTex(true); botT.wrapS = T.RepeatWrapping; botT.repeat.set(-1 / BW, 1 / BD); botT.offset.set(0.5, 0.5);
  const bot = new T.Mesh(new T.ShapeGeometry(shape, 12), new T.MeshStandardMaterial({ map: botT, roughness: 0.8 }));
  bot.rotation.x = Math.PI / 2; bot.position.y = -BT - 0.006; bot.userData.noInk = true; boardGroup.add(bot);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const st = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 3.2, 6), M.gold); st.position.set(sx * (BW / 2 - 2.5), -BT - 1.6, sz * (BD / 2 - 2.5)); st.castShadow = true; boardGroup.add(st); inkify(st, inkMaterial());
  });
}

/* ---------- geometry helpers ---------- */
function tube(points, radius, mat, seg = 40) {
  const path = new T.CurvePath(); for (let i = 0; i < points.length - 1; i++) path.add(new T.LineCurve3(points[i], points[i + 1]));
  const m = new T.Mesh(new T.TubeGeometry(path, Math.max(seg, points.length * 8), radius, 10, false), mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function bentLead(a, b, mat, r = 0.045) {   // vertical leg from the pad then a rounded bend into the part
  const c = new T.CatmullRomCurve3([a, new T.Vector3(a.x, a.y + (b.y - a.y) * 0.7, a.z), new T.Vector3(a.x + (b.x - a.x) * 0.25, b.y, a.z + (b.z - a.z) * 0.25), b], false, 'centripetal');
  const m = new T.Mesh(new T.TubeGeometry(c, 24, r, 8, false), mat); m.castShadow = true; return m;
}
function polyPath(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, len: cum[cum.length - 1] }; }
function along(p, s, out) {
  if (p.len <= 0) return out.copy(p.pts[0]);
  s = ((s % p.len) + p.len) % p.len;
  let i = 1; while (i < p.cum.length - 1 && p.cum[i] < s) i++;
  const k = (s - p.cum[i - 1]) / Math.max(1e-9, p.cum[i] - p.cum[i - 1]); return out.lerpVectors(p.pts[i - 1], p.pts[i], k);
}
function setShadow(o) { o.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } }); }

/* ---------- component models (built in a local frame: x along the part, y up) ---------- */
function resistorBody(v) {
  const g = new T.Group();
  const prof = [[0, -1.05], [0.17, -1.05], [0.3, -0.98], [0.34, -0.8], [0.33, -0.6], [0.28, -0.45], [0.27, 0], [0.28, 0.45], [0.33, 0.6], [0.34, 0.8], [0.3, 0.98], [0.17, 1.05], [0, 1.05]].map(([r, y]) => new T.Vector2(r, y));
  const body = new T.Mesh(new T.LatheGeometry(prof, 40), M.resBody.clone()); body.rotation.z = Math.PI / 2; g.add(body); g.userData.body = body;
  const [a, b, m] = bandsOf(v);
  const ring = (x, col, r, metal) => { const mm = new T.Mesh(new T.CylinderGeometry(r, r, 0.15, 40, 1, true), new T.MeshStandardMaterial({ color: col, roughness: metal ? 0.3 : 0.5, metalness: metal ? 1 : 0, side: T.DoubleSide })); mm.rotation.z = Math.PI / 2; mm.position.x = x; g.add(mm); };
  ring(-0.68, BAND[a], 0.345); ring(-0.32, BAND[b], 0.283); ring(-0.02, m === -1 ? '#c9a227' : m === -2 ? '#b8bec6' : BAND[m], 0.283); ring(0.68, '#c9a227', 0.345, true);
  return g;
}
function bandsOf(o) { if (!(o > 0)) return [0, 0, 0]; let e = Math.floor(Math.log10(o)) - 1, s = Math.round(o / Math.pow(10, e)); if (s >= 100) { s = Math.round(s / 10); e++; } return [Math.floor(s / 10), s % 10, e]; }
function batteryBody(v) {
  const g = new T.Group();
  const holder = new T.Mesh(new T.BoxGeometry(3.3, 0.55, 1.35), M.black); holder.position.y = -0.62; g.add(holder);
  const lip = new T.Mesh(new T.BoxGeometry(3.3, 0.5, 0.12), M.black); [-0.62, 0.62].forEach(z => { const l = lip.clone(); l.position.set(0, -0.2, z); g.add(l); });
  const cyl = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 2.7, 48), new T.MeshStandardMaterial({ map: batteryTex(v), roughness: 0.35, metalness: 0.2 })); cyl.rotation.z = -Math.PI / 2; cyl.rotation.y = 0; g.add(cyl);
  const capP = new T.Mesh(new T.CylinderGeometry(0.5, 0.56, 0.12, 40), M.alu); capP.rotation.z = -Math.PI / 2; capP.position.x = 1.41; g.add(capP);
  const nub = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.16, 32), M.alu); nub.rotation.z = -Math.PI / 2; nub.position.x = 1.52; g.add(nub);
  const capN = new T.Mesh(new T.CylinderGeometry(0.54, 0.56, 0.08, 40), M.alu); capN.rotation.z = -Math.PI / 2; capN.position.x = -1.39; g.add(capN);
  [[-1.62, M.tin], [1.62, M.tin]].forEach(([x, mm]) => { const t = new T.Mesh(new T.BoxGeometry(0.08, 0.95, 0.7), mm); t.position.set(x, -0.25, 0); g.add(t); });
  return g;
}
function ledBody(color) {
  const g = new T.Group(), hex = new T.Color(LED_HEX[color || 'red']);
  const housingMat = new T.MeshPhysicalMaterial({ color: hex, roughness: 0.12, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.08, emissive: hex, emissiveIntensity: 0.05, depthWrite: false });
  const flange = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.1, 40), housingMat); flange.position.y = 0.05; g.add(flange);
  const cyl = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.7, 40, 1, true), housingMat); cyl.position.y = 0.45; g.add(cyl);
  const dome = new T.Mesh(new T.SphereGeometry(0.36, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), housingMat); dome.position.y = 0.8; g.add(dome);
  const die = new T.Mesh(new T.BoxGeometry(0.16, 0.08, 0.16), new T.MeshStandardMaterial({ color: 0x444444, emissive: hex, emissiveIntensity: 0, toneMapped: false })); die.position.y = 0.55; g.add(die);
  const anvil = new T.Mesh(new T.BoxGeometry(0.06, 0.45, 0.24), M.tin); anvil.position.set(-0.1, 0.3, 0); g.add(anvil);
  const post = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.06), M.tin); post.position.set(0.12, 0.3, 0); g.add(post);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: hex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); glow.scale.set(3.4, 3.4, 1); glow.position.y = 0.65; g.add(glow);
  g.userData = { housingMat, die, glow, hex };
  return g;
}
let _glow; function glowTex() { if (_glow) return _glow; _glow = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); return _glow; }
function capBody(v) {
  const g = new T.Group();
  const can = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1.5, 48), [new T.MeshStandardMaterial({ map: capTex(v), roughness: 0.32, metalness: 0.15 }), M.alu, M.black]); can.position.y = 0.85; g.add(can);
  const top = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.02, 48), M.alu); top.position.y = 1.605; g.add(top);
  const score = new T.Mesh(new T.TorusGeometry(0.2, 0.012, 6, 3), M.tin); score.rotation.x = Math.PI / 2; score.position.y = 1.62; g.add(score);
  const ringMat = new T.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0, toneMapped: false });
  const ring = new T.Mesh(new T.TorusGeometry(0.5, 0.035, 8, 64), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = 1.6; g.add(ring);
  const base = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 0.12, 40), M.black); base.position.y = 0.06; g.add(base);
  g.userData = { ringMat };
  return g;
}
function inductorBody() {
  const g = new T.Group();
  const core = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 2.3, 32), M.ferrite); core.rotation.z = Math.PI / 2; g.add(core);
  [-1.1, 1.1].forEach(x => { const f = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 0.14, 40), M.ferrite); f.rotation.z = Math.PI / 2; f.position.x = x; g.add(f); });
  const cu = M.copper.clone();
  for (let i = 0; i < 11; i++) { const t = new T.Mesh(new T.TorusGeometry(0.42, 0.09, 10, 40), cu); t.rotation.y = Math.PI / 2; t.position.x = -0.9 + i * 0.18; g.add(t); }
  const fieldMat = new T.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const field = new T.Group();
  for (let k = 0; k < 3; k++) { const loop = new T.Mesh(new T.TorusGeometry(1.0, 0.02, 6, 80), fieldMat); loop.scale.set(1.55, 0.95, 1); loop.rotation.x = k * Math.PI / 3; field.add(loop); }
  g.add(field); g.userData = { fieldMat, field, cu };
  return g;
}
function switchBody() {
  const g = new T.Group();
  const base = new T.Mesh(new T.BoxGeometry(2.2, 0.55, 1.1), M.blackGloss); base.position.y = -0.3; g.add(base);
  const bez = new T.Mesh(new T.CylinderGeometry(0.32, 0.36, 0.18, 32), M.alu); bez.position.y = 0.06; g.add(bez);
  [-0.85, 0.85].forEach(x => { const s = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.1, 6), M.tin); s.position.set(x, 0.0, 0); g.add(s); });
  const lever = new T.Group(); const rod = new T.Mesh(new T.CylinderGeometry(0.08, 0.11, 1.0, 20), M.metal); rod.position.y = 0.5; lever.add(rod);
  const tip = new T.Mesh(new T.SphereGeometry(0.14, 20, 12), new T.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.35 })); tip.position.y = 1.02; lever.add(tip);
  lever.position.y = 0.1; g.add(lever); g.userData = { lever, tipMat: tip.material };
  return g;
}
function groundBody() {
  const g = new T.Group();
  const post = new T.Mesh(new T.CylinderGeometry(0.22, 0.26, 0.9, 6), M.tin); post.position.y = 0.45; g.add(post);
  const cap = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.16, 6), M.black); cap.position.y = 0.95; g.add(cap);
  const sym = canvasTex(128, 128, (c) => { c.strokeStyle = 'rgba(235,242,246,.85)'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 14); c.lineTo(64, 58); c.moveTo(24, 58); c.lineTo(104, 58); c.moveTo(38, 80); c.lineTo(90, 80); c.moveTo(52, 102); c.lineTo(76, 102); c.stroke(); });
  const decal = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: sym, transparent: true, depthWrite: false })); decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.012, 0.95); g.add(decal);
  return g;
}

/* ---------- build one element ---------- */
const H = { R: 0.62, V: 0.95, C: 0, D: 0, L: 0.8, S: 0.62 };
function buildElement(c, ghost) {
  const grp = new T.Group(); grp.userData.id = c.id;
  if (c.t === 'G') { const b = groundBody(); grp.add(b); grp.position.copy(W(c.x1, c.y1)); setShadow(grp); if (ghost) ghostify(grp); else grp.userData.ink = inkify(grp, inkMaterial()); return { grp, path: polyPath([W(c.x1, c.y1, 0.1)]) }; }
  const A = W(c.x1, c.y1), B = W(c.x2, c.y2), L = A.distanceTo(B); if (L < 1e-6) return null;
  const dir = B.clone().sub(A).normalize(), ang = Math.atan2(-dir.z, dir.x);
  const local = new T.Group(); local.position.copy(A); local.rotation.y = ang; grp.add(local);
  const P = (x, y) => new T.Vector3(x, y, 0);
  let pathLocal;
  if (c.t === 'W') {
    const h = 0.18, wm = new T.MeshStandardMaterial({ color: 0xb9b3a5, roughness: 0.5, metalness: 0.0 });
    const pts = [P(0, 0.02), P(0, h), P(L, h), P(L, 0.02)];
    local.add(tube(pts, 0.12, wm, 30));
    [0, L].forEach(x => { const cap = new T.Mesh(new T.SphereGeometry(0.12, 16, 10), wm); cap.position.set(x, h, 0); local.add(cap); });
    grp.userData.wireMat = wm; pathLocal = [P(0, 0.05), P(0, 0.31), P(L, 0.31), P(L, 0.05)];
  } else {
    const mid = L / 2;
    let body, half, bodyY;
    if (c.t === 'R') { body = resistorBody(c.v); half = 1.05; bodyY = H.R; }
    else if (c.t === 'V') { body = batteryBody(c.v); half = 1.62; bodyY = H.V; }
    else if (c.t === 'L') { body = inductorBody(); half = 1.17; bodyY = H.L; }
    else if (c.t === 'S') { body = switchBody(); half = 0.85; bodyY = H.S; }
    else if (c.t === 'D') { body = ledBody(c.color); half = 0.12; bodyY = 0.55; }
    else if (c.t === 'C') { body = capBody(c.v); half = 0.2; bodyY = 0.55; }
    body.position.set(mid, c.t === 'D' || c.t === 'C' ? 0.5 : bodyY, 0); local.add(body); grp.userData.body = body;
    const ly = c.t === 'D' || c.t === 'C' ? 0.56 : bodyY, legMat = c.t === 'V' || c.t === 'S' ? M.tin : M.metal;
    if (half < mid) { local.add(bentLead(P(0, 0.02), P(mid - half, ly), legMat)); local.add(bentLead(P(L, 0.02), P(mid + half, ly), legMat)); }
    pathLocal = [P(0, 0.06), P(0, ly * 0.7), P(mid - half, ly), P(mid + half, ly), P(L, ly * 0.7), P(L, 0.06)];
  }
  setShadow(grp);
  if (ghost) ghostify(grp); else grp.userData.ink = inkify(grp, inkMaterial());
  local.updateMatrixWorld(true);
  const path = polyPath(pathLocal.map(p => p.clone().applyMatrix4(local.matrixWorld)));
  return { grp, path, local };
}
function ghostify(g) { const inks = []; g.traverse(n => { if (n.userData && n.userData.ink) inks.push(n); }); inks.forEach(n => n.parent.remove(n)); g.traverse(n => { if (n.isMesh || n.isSprite) { const mm = Array.isArray(n.material) ? n.material.map(x => x.clone()) : n.material.clone(); (Array.isArray(mm) ? mm : [mm]).forEach(x => { x.transparent = true; x.opacity = 0.5; x.depthWrite = false; }); n.material = mm; n.castShadow = false; } }); }

function pad(key, n) {
  const [x, y] = key.split(',').map(Number), p = W(x, y);
  const g = new T.Group(); g.position.copy(p);
  const ringMat = M.gold.clone();
  const ring = new T.Mesh(new T.CylinderGeometry(n >= 3 ? 0.36 : 0.3, n >= 3 ? 0.36 : 0.3, 0.06, 28), ringMat); ring.position.y = 0.03; ring.receiveShadow = true; g.add(ring);
  const solder = new T.Mesh(new T.SphereGeometry(n >= 3 ? 0.27 : 0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.tin); solder.scale.y = 0.55; solder.position.y = 0.05; solder.castShadow = true; g.add(solder);
  if (n === 1) { const hole = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.07, 16), M.hole); hole.position.y = 0.04; g.add(hole); solder.visible = false; }
  g.userData = { key, ringMat }; inkify(g, PAD_INK);
  return g;
}

let PAD_INK;
/* ---------- public: build scene from circuit ---------- */
const lifts = new Map();   // id -> { lift, goal, delay } carried across rebuilds
let exploded = false, guideRoot;
const explodeGoal = c => exploded ? (c.t === 'W' ? 0 : c.t === 'G' ? 2.5 : 4.6 + (c.id % 3) * 1.3) : 0;
function setCircuit(comps) {
  objs.forEach((o, id) => lifts.set(id, { lift: o.lift, goal: o.goal, delay: o.delay }));
  compRoot.clear(); padRoot.clear(); objs.clear(); pads.clear();
  scene.children.filter(o => o.userData && o.userData.ledLight).forEach(o => scene.remove(o)); ledLights = 0;
  const ends = new Map();
  comps.forEach(c => { const ks = c.t === 'G' ? [c.x1 + ',' + c.y1] : [c.x1 + ',' + c.y1, c.x2 + ',' + c.y2]; ks.forEach(k => ends.set(k, (ends.get(k) || 0) + 1)); });
  for (const c of comps) {
    const o = buildElement(c); if (!o) continue;
    compRoot.add(o.grp); o.off = 0; o.lever = 0;
    const ls = lifts.get(c.id); o.lift = ls ? ls.lift : 0; o.delay = ls ? ls.delay : 0; o.goal = explodeGoal(c); o.c = c; o.grp.position.y = o.lift + (c.t === 'G' ? 0 : 0);
    if (c.t === 'D' && ledLights < 6) { const L = new T.PointLight(LED_HEX[c.color || 'red'], 0, 9, 2); const mpos = W((c.x1 + c.x2) / 2, (c.y1 + c.y2) / 2, 1.3); L.position.copy(mpos); L.userData.ledLight = true; scene.add(L); o.light = L; ledLights++; }
    if (c.t === 'S') { o.lever = c.on ? 1 : 0; }
    objs.set(c.id, o);
  }
  ends.forEach((n, k) => { const p = pad(k, n); padRoot.add(p); pads.set(k, p); });
  [...lifts.keys()].forEach(id => { if (!objs.has(id)) lifts.delete(id); });
  hoverId = null;
}

/* ---------- public: per-frame visuals from simulation values ---------- */
const tmp = new T.Vector3(), mtx = new T.Matrix4(), q0 = new T.Quaternion(), sc = new T.Vector3();
function vColor(v, vmax, out) {
  const t = Math.max(-1, Math.min(1, v / vmax));
  const z = new T.Color(0xb9b3a5), hi = new T.Color(0x2865B8), lo = new T.Color(0xD98B45);
  return out.copy(z).lerp(t >= 0 ? hi : lo, Math.sqrt(Math.abs(t)));
}
const _c = new T.Color();
let _liftT = 0;
function animLifts() {
  const now = performance.now(), dt = _liftT ? Math.min(0.25, (now - _liftT) / 1000) : 0.016; _liftT = now;   // wall-clock: same speed at any frame rate
  let guides = [];
  objs.forEach(o => {
    if (o.delay > 0) { o.delay -= dt; return; }
    const d = o.goal - o.lift;
    if (Math.abs(d) > 1e-3) { o.lift += d * (settings.reduced ? 1 : 1 - Math.exp(-dt * (d < 0 ? 7 : 5))); } else o.lift = o.goal;
    o.grp.position.y = o.lift;
    if (o.lift > 0.25 && o.c && o.c.t !== 'W') guides.push(o);
  });
  // exploded view: dashed guides from each lifted part down to the pads it plugs into
  if (!guideRoot) { guideRoot = new T.Group(); scene.add(guideRoot); }
  guideRoot.clear();
  if (guides.length) {
    const pts = [];
    guides.forEach(o => { const c = o.c; const ends = c.t === 'G' ? [[c.x1, c.y1]] : [[c.x1, c.y1], [c.x2, c.y2]]; ends.forEach(([x, y]) => { const a = W(x, y, 0.05), b = W(x, y, o.lift + 0.05); pts.push(a, b); }); });
    const geo = new T.BufferGeometry().setFromPoints(pts), ln = new T.LineSegments(geo, GUIDE_MAT); ln.computeLineDistances(); guideRoot.add(ln);
  }
}
let GUIDE_MAT;
function setExploded(on) {
  exploded = !!on; let i = 0;
  const list = [...objs.values()].sort((a, b) => ((a.c.x1 + (a.c.x2 ?? a.c.x1)) - (b.c.x1 + (b.c.x2 ?? b.c.x1))));
  list.forEach(o => { o.goal = explodeGoal(o.c); o.delay = settings.reduced ? 0 : (i++) * 0.035; });
  return exploded;
}
function assemble() {   // parts drop onto the board one after another (used when a lesson opens)
  const list = [...objs.values()].sort((a, b) => ((a.c.x1 + (a.c.x2 ?? a.c.x1)) - (b.c.x1 + (b.c.x2 ?? b.c.x1))));
  list.forEach((o, i) => { o.lift = settings.reduced ? o.goal : 10 + (i % 4) * 1.5; o.delay = settings.reduced ? 0 : 0.15 + i * 0.055; o.goal = explodeGoal(o.c); o.grp.position.y = o.lift; });
}
let hoverId = null;
function setHover(id) {
  if (id === hoverId) return; const prev = objs.get(hoverId); hoverId = id;
  if (prev && prev.grp.userData.ink && prev.c && prev.c.id !== selId) { prev.grp.userData.ink.uniforms.uColor.value.setHex(INK); prev.grp.userData.ink.uniforms.uW.value = 0.0021; }
  const o = objs.get(id); if (o && o.grp.userData.ink && id !== selId) { o.grp.userData.ink.uniforms.uColor.value.setHex(0x4F86CF); o.grp.userData.ink.uniforms.uW.value = 0.0034; }
}
let selId = null;
function focus(c, close) {   // glide the camera toward a part
  if (!c) return; const x = c.t === 'G' ? c.x1 : (c.x1 + c.x2) / 2, y = c.t === 'G' ? c.y1 : (c.y1 + c.y2) / 2, p = W(x, y);
  CAM.goal.tx = p.x; CAM.goal.tz = p.z; CAM.goal.ty = 0; CAM.goal.r = Math.max(12, Math.min(CAM.goal.r, close ? 20 : 30));
}
function update(dt, comps, vmax, running) {
  let n = 0;
  const realDt = Math.min(dt, 0.05);
  animLifts();
  for (const c of comps) {
    const o = objs.get(c.id); if (!o) continue;
    const I = c.I || 0, a = Math.abs(I);
    if (c.t === 'W' && o.grp.userData.wireMat) o.grp.userData.wireMat.color.copy(vColor(((c.va || 0) + (c.vb || 0)) / 2, vmax, _c));
    if (c.t === 'D') {
      const ud = o.grp.userData.body.userData, lvl = c.burnt ? 0 : Math.max(0, Math.min(1, I / 0.015));
      ud.die.material.emissiveIntensity = settings.glow ? lvl * 6 : lvl * 2;
      ud.housingMat.emissiveIntensity = 0.05 + lvl * 1.1;
      ud.housingMat.color.copy(c.burnt ? new T.Color(0x3a3f47) : ud.hex);
      ud.glow.material.opacity = settings.glow ? lvl * 0.85 : 0;
      if (o.light) { o.light.intensity = settings.glow ? lvl * 14 : 0; o.light.position.y = 1.3 + (o.lift || 0); }
    }
    if (c.t === 'C') { const f = Math.min(1, Math.abs(c.V || 0) / Math.max(vmax, 1e-9)); o.grp.userData.body.userData.ringMat.opacity = f * 0.95; }
    if (c.t === 'L') { const ud = o.grp.userData.body.userData, f = Math.min(1, Math.log10(1 + a / 1e-4) / 3); ud.fieldMat.opacity = f * 0.7; ud.field.rotation.x += (running ? Math.sign(I) * f * realDt * 1.6 : 0); ud.cu.emissive = ud.cu.emissive || new T.Color(); ud.cu.emissive.setHex(0xff7a1a); ud.cu.emissiveIntensity = f * 0.25; }
    if (c.t === 'R') { const Pw = Math.abs((c.V || 0) * I), heat = Math.max(0, Math.min(1, (Pw - 0.25) / 0.75)); const b = o.grp.userData.body.userData.body; b.material.emissive.setHex(0xff4d1a); b.material.emissiveIntensity = heat * 1.4; }
    if (c.t === 'S') { const target = c.on ? 1 : 0; o.lever += (target - o.lever) * (settings.reduced ? 1 : Math.min(1, realDt * 10)); const ud = o.grp.userData.body.userData; ud.lever.rotation.z = (0.5 - o.lever) * 0.9; ud.tipMat.color.setHex(c.on ? 0x14b8a6 : 0x64748b); }
    // current particles: speed and direction come from the simulated current
    if (settings.particles && o.path.len > 0 && a > 2e-6) {
      const speed = Math.min(9, Math.log10(1 + a / 1e-5) * 1.6);
      if (running) o.off += Math.sign(I) * speed * realDt;
      const gap = 0.85, cnt = Math.floor(o.path.len / gap);
      for (let i = 0; i < cnt && n < MAX_P; i++) {
        along(o.path, i * gap + o.off, tmp); tmp.y += o.lift || 0; const s = 0.75 + 0.25 * Math.min(1, Math.log10(1 + a / 1e-4) / 2);
        sc.set(s, s, s); mtx.compose(tmp, q0, sc); particles.setMatrixAt(n++, mtx);
      }
    }
  }
  particles.count = n; particles.instanceMatrix.needsUpdate = true;
}

/* ---------- selection, hover, ghost, handles, probes ---------- */
function setSelection(id, keys) {
  selId = id;
  objs.forEach((o, k) => { const ink = o.grp.userData.ink; if (!ink) return; const on = k === id; ink.uniforms.uColor.value.setHex(on ? 0x2865B8 : INK); ink.uniforms.uW.value = on ? 0.0042 : 0.0021; });
  objs.forEach((o, k) => o.grp.traverse(nd => { if (nd.isMesh && nd.material && nd.material.emissive && !nd.userData.keep && nd.material !== M.particle) { if (!nd.userData.emi0) nd.userData.emi0 = nd.material.emissive.getHex(); } }));
  pads.forEach(p => { p.userData.ringMat.emissive.setHex(0x000000); p.userData.ringMat.emissiveIntensity = 0; });
  (keys || []).forEach(k => { const p = pads.get(k); if (p) { p.userData.ringMat.emissive.setHex(0x2865B8); p.userData.ringMat.emissiveIntensity = 0.9; } });
  halo.visible = false;
  const o = id != null ? objs.get(id) : null;
  if (o) {
    const box = new T.Box3().setFromObject(o.grp), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
    halo.visible = true; halo.position.set(c.x, 0.03, c.z); halo.scale.set(Math.max(s.x, 1.2) + 0.9, Math.max(s.z, 1.2) + 0.9, 1);
  }
}
function setGhost(c) { ghostRoot.clear(); if (!c) return; const o = buildElement(c, true); if (o) ghostRoot.add(o.grp); }
function setSnap(p, connected) { if (!p) { snapRing.visible = false; return; } snapRing.visible = true; snapRing.position.copy(W(p.x, p.y, 0.07)); snapRing.material.color.setHex(connected ? 0x2865B8 : 0x77766F); snapRing.scale.setScalar(connected ? 1.25 : 1); }
function setHandles(c) {
  handles.forEach(h => fxRoot.remove(h)); handles = [];
  if (!c || c.t === 'G') return;
  [[c.x1, c.y1, '1'], [c.x2, c.y2, '2']].forEach(([x, y, w]) => { const h = new T.Mesh(new T.SphereGeometry(0.3, 24, 14), M.handle); h.position.copy(W(x, y, 0.35)); h.userData.handle = w; fxRoot.add(h); handles.push(h); });
}
function setProbes(a, b) {
  probeMarks.forEach(m => fxRoot.remove(m)); probeMarks = [];
  [[a, 0xef4444], [b, 0x1f2933]].forEach(([p, col]) => { if (!p) return; const g = new T.Group(); const cone = new T.Mesh(new T.ConeGeometry(0.22, 0.9, 20), new T.MeshStandardMaterial({ color: col, roughness: 0.35 })); cone.rotation.x = Math.PI; cone.position.y = 0.6; g.add(cone); const rod = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1.4, 16), new T.MeshStandardMaterial({ color: col, roughness: 0.4 })); rod.position.y = 1.7; g.add(rod); g.position.copy(W(p.x, p.y)); setShadow(g); fxRoot.add(g); probeMarks.push(g); });
}

/* ---------- camera rig: target + spherical coords, smoothed ---------- */
const CAM = { cur: { tx: 0, ty: 0, tz: 0, r: 66, th: 0.6, ph: 0.95 }, goal: { tx: 0, ty: 0, tz: 0, r: 66, th: 0.6, ph: 0.95 } };
const PRESETS = { top: { th: 0, ph: 0.0001 }, iso: { th: 0.7, ph: 0.96 }, front: { th: 0, ph: 1.32 }, side: { th: Math.PI / 2, ph: 1.32 }, under: { th: 0.35, ph: Math.PI - 0.6 } };
function camApply() {
  const c = CAM.cur, sp = Math.sin(c.ph), cp = Math.cos(c.ph), st = Math.sin(c.th), ct = Math.cos(c.th);
  camera.position.set(c.tx + c.r * sp * st, c.ty + c.r * cp, c.tz + c.r * sp * ct);
  camera.up.set(-cp * st, sp, -cp * ct);
  if (Math.abs(sp) < 1e-4) camera.up.set(-st * Math.sign(cp), 0, -ct * Math.sign(cp));
  camera.lookAt(c.tx, c.ty, c.tz);
}
function camStep(dt) {
  const k = settings.reduced ? 1 : 1 - Math.exp(-dt * 7.5), c = CAM.cur, g = CAM.goal;
  let moved = false;
  for (const key of ['tx', 'ty', 'tz', 'r', 'th', 'ph']) { const d = g[key] - c[key]; if (Math.abs(d) > 1e-5) { c[key] += d * k; moved = true; } else c[key] = g[key]; }
  camApply(); return moved;
}
function preset(name) {
  const p = PRESETS[name]; if (!p) return;
  let th = p.th; const cur = CAM.goal.th; th += Math.round((cur - th) / (2 * Math.PI)) * 2 * Math.PI;  // shortest turn
  CAM.goal.th = th; CAM.goal.ph = p.ph;
}
function orbit(dx, dy) { CAM.goal.th -= dx * 0.006; CAM.goal.ph -= dy * 0.006; }
function pan(dx, dy) {
  const r = CAM.goal.r, s = r * 0.0016 * (canvas.clientHeight ? 900 / canvas.clientHeight : 1);
  const right = new T.Vector3().setFromMatrixColumn(camera.matrix, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrix, 1);
  if (Math.abs(Math.cos(CAM.goal.ph)) > 0.5) { up.y = 0; if (up.lengthSq() < 1e-6) up.set(0, 0, -1); up.normalize(); }  // keep panning on the board plane when looking down
  CAM.goal.tx += -right.x * dx * s + up.x * dy * s; CAM.goal.tz += -right.z * dx * s + up.z * dy * s; CAM.goal.ty = 0;
}
function zoom(f, toward) {
  const nr = Math.min(200, Math.max(8, CAM.goal.r * f));
  if (toward) { const k = 1 - nr / CAM.goal.r; CAM.goal.tx += (toward.x - CAM.goal.tx) * k; CAM.goal.tz += (toward.z - CAM.goal.tz) * k; }
  CAM.goal.r = nr;
}
function fit(comps, keepAngle) {
  const pts = []; comps.forEach(c => { pts.push(W(c.x1, c.y1)); if (c.t !== 'G') pts.push(W(c.x2, c.y2)); });
  let cx = 0, cz = 0, span = 30;
  if (pts.length) { const b = new T.Box3().setFromPoints(pts); const ctr = b.getCenter(new T.Vector3()); cx = ctr.x; cz = ctr.z; const sz = b.getSize(new T.Vector3()); span = Math.max(sz.x, sz.z * (canvas.clientWidth / Math.max(1, canvas.clientHeight))) + 8; }
  CAM.goal.tx = cx; CAM.goal.tz = cz; CAM.goal.ty = 0;
  CAM.goal.r = Math.max(18, Math.min(180, span / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) * 1.12));
}
function isTop() { return Math.abs(Math.sin(CAM.goal.ph)) < 0.08 && Math.cos(CAM.goal.ph) > 0; }
function fromBelow() { return Math.cos(CAM.cur.ph) < 0.05; }

/* ---------- picking ---------- */
const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
function setRay(cx, cy) { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pick(cx, cy) {
  setRay(cx, cy);
  if (handles.length) { const h = ray.intersectObjects(handles, false)[0]; if (h) return { handle: h.object.userData.handle }; }
  const hit = ray.intersectObjects(compRoot.children, true)[0];
  if (hit) { let o = hit.object; while (o && o.userData.id === undefined) o = o.parent; if (o) return { id: o.userData.id }; }
  return null;
}
function boardPoint(cx, cy) {
  setRay(cx, cy); if (ray.ray.direction.y >= -1e-4) return null;
  const p = new T.Vector3(); if (!ray.ray.intersectPlane(plane, p)) return null;
  return { ...PX(p), world: p };
}
function project(x, y, h = 0) { const v = W(x, y, h).project(camera), r = canvas.getBoundingClientRect(); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, vis: v.z < 1 && v.z > -1 }; }

/* ---------- render loop helpers ---------- */
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function render() { renderer.render(scene, camera); }
function sizeTo(w, h) {   // render at an explicit size (the home page's full-screen scene) without touching the lab layout
  w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); const pr = renderer.getPixelRatio();
  if (canvas.width === Math.round(w * pr) && canvas.height === Math.round(h * pr)) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function shift(fx, fy) {   // slide the picture across the frame (fractions of width/height) without moving the camera
  const sz = renderer.getSize(new T.Vector2()), w = sz.x, h = sz.y;
  if (Math.abs(fx) < 1e-4 && Math.abs(fy) < 1e-4) { if (camera.view && camera.view.enabled) camera.clearViewOffset(); return; }
  camera.setViewOffset(w, h, -fx * w, -fy * h, w, h);
}
function projectN(x, y, h = 0) { const v = W(x, y, h).project(camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, vis: v.z < 1 && v.z > -1 }; }
function world(x, y) { const v = W(x, y); return { x: v.x, z: v.z }; }
function apply(opts) {
  Object.assign(settings, opts);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality === 'high' ? 2 : 1));
  if (renderer.shadowMap.enabled !== settings.shadows) { renderer.shadowMap.enabled = settings.shadows; scene.traverse(n => { if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => m.needsUpdate = true); }); }
  scene.environment = settings.reflections ? envTex : null;
  particles.visible = settings.particles;
  resize();
}
function screenshot() { render(); return renderer.domElement.toDataURL('image/png'); }

/* ---------- part previews for the library ---------- */
function thumbnails(types) {
  const out = {}, w = 220, h = 140;
  const rr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  rr.setSize(w, h); rr.setPixelRatio(1); rr.outputColorSpace = T.SRGBColorSpace; rr.toneMapping = T.ACESFilmicToneMapping; rr.toneMappingExposure = 1.12;
  const sc2 = new T.Scene(); sc2.environment = envTex;
  sc2.add(new T.HemisphereLight(0xfffbf2, 0xcfc6b0, 1.3)); const kl = new T.DirectionalLight(0xfff6e8, 2.4); kl.position.set(5, 9, 6); sc2.add(kl);
  const cam = new T.PerspectiveCamera(30, w / h, 0.1, 100);
  for (const t of types) {
    const lenPx = { V: 140, R: 80, L: 100, S: 80, W: 80, D: 60, C: 60 }[t] || 60;
    const c = { t, id: 0, x1: 600 - lenPx / 2, y1: 380, x2: 600 + lenPx / 2, y2: 380, v: { R: 4700, V: 9, C: 470e-6, L: 0.01 }[t], color: 'red', on: true };
    const o = buildElement(c); if (!o) continue;
    const g = o.grp; sc2.add(g);
    const box = new T.Box3().setFromObject(g), ctr = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
    cam.position.set(ctr.x + size * 0.42, ctr.y + size * 0.5, ctr.z + size * 0.78); cam.lookAt(ctr);
    rr.render(sc2, cam); out[t] = rr.domElement.toDataURL('image/png'); sc2.remove(g);
  }
  rr.dispose(); rr.forceContextLoss();
  return out;
}

/* ---------- init ---------- */
function init(cv) {
  canvas = cv;
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene(); camera = new T.PerspectiveCamera(26, 1, 0.1, 900);
  mats(); PAD_INK = inkMaterial(INK, 0.8); GUIDE_MAT = new T.LineDashedMaterial({ color: 0x77766F, dashSize: 0.28, gapSize: 0.2 }); environment(); board();
  compRoot = new T.Group(); padRoot = new T.Group(); fxRoot = new T.Group(); ghostRoot = new T.Group(); scene.add(compRoot, padRoot, fxRoot, ghostRoot);
  particles = new T.InstancedMesh(new T.SphereGeometry(0.085, 10, 8), M.particle, MAX_P); particles.count = 0; particles.frustumCulled = false; scene.add(particles);
  snapRing = new T.Mesh(new T.TorusGeometry(0.42, 0.05, 8, 40), new T.MeshBasicMaterial({ color: 0x77766F, toneMapped: false })); snapRing.rotation.x = Math.PI / 2; snapRing.visible = false; fxRoot.add(snapRing);
  halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: haloTex(), transparent: true, depthWrite: false, toneMapped: false })); halo.rotation.x = -Math.PI / 2; halo.visible = false; fxRoot.add(halo);
  apply({}); camApply();
  return true;
}

return { sizeTo, shift, projectN, world, liftOf: id => (objs.get(id) || {}).lift || 0, init, setExploded, assemble, isExploded: () => exploded, setHover, focus, setCircuit, update, render, resize, apply, settings, pick, boardPoint, project, setSelection, setGhost, setSnap, setHandles, setProbes,
  CAM, preset, orbit, pan, zoom, fit, camStep, isTop, fromBelow, screenshot, thumbnails, W, BW, BD, U, CX, CY };
})();
