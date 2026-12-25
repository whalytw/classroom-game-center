/* 賓果連線 — 3D 開獎動畫的共用零件
   全部用程式產生（不載入模型檔）：材質、圓角方塊、號碼球、文字牌、GPU 粒子（火花／煙／光點）、彩帶、碎片、
   天空、星星、燈光、運鏡軌道、HUD（畫面下方的「本輪號碼」托盤）、開獎亮相特效。
   所有動態都是時間 t 的函式（粒子在頂點著色器裡算），所以每台裝置同一秒的畫面都一樣。 */
import { THREE } from './bg-3d.js?v=bg23';

/* ---------- 數學 ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = {
  lin: k => k,
  in: k => k * k * k,
  out: k => 1 - Math.pow(1 - k, 3),
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outQuint: k => 1 - Math.pow(1 - k, 5),
  inQuad: k => k * k,
  outBack: (k, s = 1.70158) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2)),
  outElastic: k => (k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
  outBounce: k => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; }
};
export const smooth = k => k * k * (3 - 2 * k);
export const bell = k => (k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k));
/* 開獎時間：k 個號碼平均分布在 a～b 秒 */
export const spread = (k, a, b) => (k === 1 ? [(a + b) / 2] : Array.from({ length: k }, (_, i) => a + (b - a) * i / (k - 1)));
export function rng(seed) {
  let s = (typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 2166136261) : seed) >>> 0 || 1;
  const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  return f;
}
/* 平滑雜訊（給手持晃動、飄動） */
const hash1 = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- 顏色、材質 ---------- */
export const BALL_COLORS = ['#ffc21a', '#2f86ff', '#ff4040', '#8f9aa6', '#22c063', '#ff7a1f', '#a55cff', '#ff4fa8', '#13c2c2', '#5b6cff'];
export const ballColor = n => BALL_COLORS[Math.floor((n - 1) / 10) % BALL_COLORS.length];
// 玩具質感：塑膠＋透明漆（粗糙的東西如草地、石頭、布不上漆，免得地上出現一條條反光）；o = { r 粗糙度, m 金屬, cc 透明漆, e 自發光色, ei 自發光強度, map, flat, t 透明度, side }
export function mat(color, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color), roughness: o.r ?? 0.42, metalness: o.m ?? 0, clearcoat: o.cc ?? ((o.r ?? 0.42) >= 0.75 ? 0 : 0.35), clearcoatRoughness: o.ccr ?? 0.25,
    emissive: new THREE.Color(o.e ?? 0x000000), emissiveIntensity: o.ei ?? 1, map: o.map || null, flatShading: !!o.flat,
    transparent: o.t !== undefined, opacity: o.t ?? 1, side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1
  });
  if (o.sheen) { m.sheen = 1; m.sheenColor = new THREE.Color(o.sheen); m.sheenRoughness = 0.5; }
  if (o.trans) { m.transmission = o.trans; m.thickness = o.thick ?? 0.5; m.ior = 1.45; }
  return m;
}
export const metal = (color, r = 0.25) => mat(color, { m: 1, r, cc: 0 });
export const glow = (color, k = 3, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: !!o.t, opacity: o.t ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.dw ?? true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: o.fog ?? true });

/* ---------- 幾何 ---------- */
// 圓角方塊（擠出圓角矩形，邊緣有倒角）
export function rbox(w, h, d, r = 0.08, seg = 3) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
  s.moveTo(x, y); s.lineTo(x + W, y); s.lineTo(x + W, y + H); s.lineTo(x, y + H); s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
}
// 圓角矩形平面（牌子、面板）
export function rrectGeo(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 8);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  return g;
}
export const sphere = (r, ws = 32, hs = 20) => new THREE.SphereGeometry(r, ws, hs);
export const capsule = (r, len, cs = 8, rs = 16) => new THREE.CapsuleGeometry(r, len, cs, rs);
export const cyl = (rt, rb, h, s = 32, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
export const lathe = (pts, s = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s);
export function mesh(geo, material, x = 0, y = 0, z = 0, parent = null, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = shadow;
  if (parent) parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }

/* ---------- 畫布貼圖 ---------- */
export const NUM_FONT = '"Arial Black", "Arial Rounded MT Bold", Impact, "Microsoft JhengHei", sans-serif';
export const ZH_FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// 文字置中、長字自動壓窄
function fitText(g, text, x, y, maxW) {
  const w = g.measureText(text).width;
  if (w > maxW) { g.save(); g.translate(x, y); g.scale(maxW / w, 1); g.fillText(text, 0, 0); if (g.lineWidth && g.strokeStyle && g._stroke) g.strokeText(text, 0, 0); g.restore(); }
  else g.fillText(text, x, y);
}
function strokeFit(g, text, x, y, maxW) {
  const w = g.measureText(text).width;
  g.save(); g.translate(x, y); if (w > maxW) g.scale(maxW / w, 1); g.strokeText(text, 0, 0); g.restore();
}
/* 號碼球貼圖（等距長方投影：正面、背面各一個白圓＋號碼） */
export function ballTex(n, color = ballColor(n), size = 1024) {
  return canvasTex(size, size / 2, (g) => {
    const w = 1024, h = 512; g.scale(size / 1024, size / 1024);
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    for (const cx of [w * 0.25, w * 0.75]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx, h / 2, 150, 150, 0, 0, 7); g.fill();
      g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.12)'; g.stroke();
      g.fillStyle = '#16181d'; g.font = `900 ${n >= 100 ? 150 : 190}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, String(n), cx, h / 2 + 8, 250);
      if (n === 6 || n === 9 || n === 66 || n === 99 || n === 68 || n === 86 || n === 89 || n === 98) { g.fillRect(cx - 50, h / 2 + 100, 100, 12); }
    }
  });
}
/* 通用文字牌貼圖。o = { w, h, bg, fg, stroke, sw, font, size, radius, border, bw, glow, sub, subColor } */
export function textTex(text, o = {}) {
  const W = o.w || 1024, Hh = o.h || 512;
  return canvasTex(W, Hh, (g, w, h) => {
    if (o.bg) {
      const r = o.radius ?? h * 0.18, x = (o.bw || 0) / 2, y = x, ww = w - x * 2, hh = h - y * 2;
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath();
      if (Array.isArray(o.bg)) { const gr = g.createLinearGradient(0, 0, 0, h); o.bg.forEach((c, i) => gr.addColorStop(i / (o.bg.length - 1), c)); g.fillStyle = gr; } else g.fillStyle = o.bg;
      g.fill();
      if (o.border) { g.lineWidth = o.bw || 16; g.strokeStyle = o.border; g.stroke(); }
    }
    const size = o.size || h * 0.62, fy = o.sub ? h * 0.42 : h / 2 + size * 0.04;
    g.font = `900 ${size}px ${o.font || NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = size * 0.25; }
    if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || size * 0.12; g.strokeStyle = o.stroke; strokeFit(g, text, w / 2, fy, w * 0.9); }
    g.fillStyle = o.fg || '#fff'; fitText(g, text, w / 2, fy, w * 0.9);
    g.shadowBlur = 0;
    if (o.sub) { g.font = `900 ${h * 0.2}px ${ZH_FONT}`; g.fillStyle = o.subColor || o.fg || '#fff'; fitText(g, o.sub, w / 2, h * 0.8, w * 0.9); }
  });
}
/* 文字牌：回傳平面網格。o 同 textTex，另有 width（世界寬）、emit（自發光倍數，>1 會發光）、double、basic */
export function label(text, o = {}) {
  const tex = textTex(text, o), W = o.width || 2, H = W * (o.h || 512) / (o.w || 1024);
  const m = o.lit
    ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.02, roughness: 0.6, side: o.double ? THREE.DoubleSide : THREE.FrontSide })
    : new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(1, 1, 1).multiplyScalar(o.emit ?? 1), side: o.double ? THREE.DoubleSide : THREE.FrontSide, depthWrite: o.dw ?? true, alphaTest: 0.02, fog: o.fog ?? false });   // 寫入深度：散景才不會把字當成遠景模糊掉
  const g = o.round ? rrectGeo(W, H, o.round) : new THREE.PlaneGeometry(W, H);
  const p = new THREE.Mesh(g, m);
  p.renderOrder = o.order ?? 2;
  return p;
}
/* 號碼球 */
export function ball(n, r = 0.5, o = {}) {
  const m = mat('#ffffff', { map: ballTex(n, o.color, o.tex || 1024), r: 0.22, cc: 1, ccr: 0.09, env: 0.62 });
  const b = new THREE.Mesh(sphere(r, 48, 32), m);
  b.castShadow = true; b.receiveShadow = true;
  b.userData.n = n;
  return b;
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q2 = new THREE.Quaternion();
/* 讓號碼永遠朝向鏡頭：繪製前才改這顆球的矩陣；b.rotation.y 當成「離正面多少」（轉場時的自轉） */
export function faceNumber(b) {
  b.onBeforeRender = (_r, _sc, cam) => { const m = b.matrixWorld; _p.setFromMatrixPosition(m); _s.setFromMatrixScale(m); const c = cam.matrixWorld.elements, dx = c[12] - _p.x, dy = c[13] - _p.y, dz = c[14] - _p.z; m.compose(_p, _q2.setFromEuler(_e.set(-0.7 * Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz) + b.rotation.y, 0)), _s); };
  return b;
}
/* 開獎前先當素面球（同色、沒有號碼），免得在空中轉動時被瞄到號碼；open＝可以露出號碼了 */
export function veil(b, open) {
  const u = b.userData; if (!u.num) { u.num = b.material; u.plain = mat(ballColor(u.n), { r: 0.22, cc: 1, ccr: 0.09, env: 0.62 }); }
  b.material = open ? u.num : u.plain;
}
/* 柔光貼圖（光暈、煙） */
let softCache = null;
export function softTex() {
  if (softCache) return softCache;
  softCache = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  softCache.userData.shared = true;
  return softCache;
}
/* 光暈精靈（永遠面向鏡頭；顏色 >1 會發光） */
export function halo(color, size = 1, k = 2) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.setScalar(size);
  return s;
}
/* 文字輪廓取樣點（煙火拼字用）：回傳 [x,y] 陣列，寬度約 w */
export function glyphPoints(text, n, w = 4, seed = 1) {
  const c = document.createElement('canvas'), W = 256, H = 128; c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.font = `900 ${text.length > 2 ? 92 : 112}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + 6);
  const d = g.getImageData(0, 0, W, H).data, pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 128) pts.push([x, y]);
  const R = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const p = pts[Math.floor(R() * pts.length)] || [W / 2, H / 2]; out.push([(p[0] - W / 2) / W * w, -(p[1] - H / 2) / W * w]); }
  return out;
}

/* ---------- GPU 粒子 ---------- */
export const PX = { value: 600 };   // 每單位距離的像素數（由播放器每格更新）
const P_VERT = `attribute vec3 aVel; attribute vec4 aD; attribute vec3 aCol;
uniform float uT, uDrag, uGrow, uFadeIn, uFadeOut; uniform vec3 uG; uniform float uPX;
varying vec3 vCol; varying float vA, vSeed;
void main(){
  float age = uT - aD.x;
  if (age < 0. || age > aD.y) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  float k = uDrag > 0. ? (1. - exp(-uDrag * age)) / uDrag : age;
  vec3 p = position + aVel * k + .5 * uG * age * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float lf = age / aD.y;
  gl_PointSize = aD.z * (1. + uGrow * lf) * uPX / max(.05, -mv.z);
  vA = smoothstep(0., uFadeIn, lf) * (1. - smoothstep(uFadeOut, 1., lf));
  vCol = aCol; vSeed = aD.w;
}`;
const P_FRAG = `uniform int uShape; uniform float uOpacity; uniform float uT;
varying vec3 vCol; varying float vA, vSeed;
void main(){
  vec2 c = gl_PointCoord * 2. - 1.; float r = length(c), a;
  if (uShape == 0) a = exp(-r * r * 4.5);
  else if (uShape == 1) a = exp(-r * r * 14.) + .3 * exp(-r * r * 3.);
  else if (uShape == 2) { a = smoothstep(1., .1, r); a *= .7 + .3 * sin(vSeed * 50. + c.x * 4. + c.y * 3. + uT * .5); a *= .55; }
  else if (uShape == 4) { vec2 h = vec2(c.x, -c.y) * 1.3; float q = dot(h, h) - 1.; a = smoothstep(.05, -.05, q * q * q - h.x * h.x * h.y * h.y * h.y); }
  else { float s = max(0., 1. - abs(c.x * c.y) * 30.) * (1. - r); a = s * 1.4 + exp(-r * r * 12.); }
  a *= vA * uOpacity;
  if (a < .004) discard;
  gl_FragColor = vec4(vCol, a);
}`;
const SHAPES = { glow: 0, spark: 1, smoke: 2, star: 3, heart: 4 };
export class Particles {
  /* o = { shape: glow|spark|smoke|star|heart, add: true, gravity:[x,y,z], drag, grow, fadeIn, fadeOut, opacity, depthTest } */
  constructor(max, o = {}) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.dat = new Float32Array(max * 4); this.col = new Float32Array(max * 3);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(this.vel, 3));
    g.setAttribute('aD', new THREE.BufferAttribute(this.dat, 4));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT, fragmentShader: P_FRAG, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true,
      blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uDrag: { value: o.drag ?? 0 }, uGrow: { value: o.grow ?? 0 }, uFadeIn: { value: o.fadeIn ?? 0.06 }, uFadeOut: { value: o.fadeOut ?? 0.55 }, uG: { value: new THREE.Vector3(...(o.gravity || [0, 0, 0])) }, uPX: o.px || PX, uShape: { value: SHAPES[o.shape || 'glow'] }, uOpacity: { value: o.opacity ?? 1 } }
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = o.order ?? 5;
  }
  add(p, v, t0, life, size, color, k = 1) {
    if (this.n >= this.max) return;
    const i = this.n++, c = color instanceof THREE.Color ? color : new THREE.Color(color);
    this.pos.set([p[0], p[1], p[2]], i * 3); this.vel.set([v[0], v[1], v[2]], i * 3);
    this.dat.set([t0, life, size, Math.random()], i * 4); this.col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  /* 爆發：o = { t, n, at, r 出生半徑, dir 方向（省略＝四面八方）, cone 角度, speed:[a,b], life:[a,b], size:[a,b], colors, k 亮度, spreadT 出生時間散布, R 亂數 } */
  burst(o) {
    const R = o.R || Math.random, cs = (o.colors || ['#fff']).map(c => new THREE.Color(c)), d = o.dir ? new THREE.Vector3(...o.dir).normalize() : null;
    const tmp = new THREE.Vector3(), q = new THREE.Quaternion();
    if (d) q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    for (let i = 0; i < o.n; i++) {
      if (d) { const a = (o.cone ?? 0.4) * Math.sqrt(R()), b = R() * Math.PI * 2; tmp.set(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)).applyQuaternion(q); }
      else { const u = R() * 2 - 1, b = R() * Math.PI * 2, s = Math.sqrt(1 - u * u); tmp.set(s * Math.cos(b), u, s * Math.sin(b)); }
      const sp = lerp(o.speed?.[0] ?? 1, o.speed?.[1] ?? 3, R()), rr = (o.r || 0) * Math.cbrt(R());
      const u2 = R() * 2 - 1, b2 = R() * Math.PI * 2, s2 = Math.sqrt(1 - u2 * u2);
      const p = [o.at[0] + s2 * Math.cos(b2) * rr, o.at[1] + u2 * rr * (o.flatY ?? 1), o.at[2] + s2 * Math.sin(b2) * rr];
      this.add(p, [tmp.x * sp + (o.vel?.[0] || 0), tmp.y * sp + (o.vel?.[1] || 0), tmp.z * sp + (o.vel?.[2] || 0)], o.t + (o.spreadT || 0) * R(), lerp(o.life?.[0] ?? 0.6, o.life?.[1] ?? 1.4, R()), lerp(o.size?.[0] ?? 0.05, o.size?.[1] ?? 0.15, R()), cs[Math.floor(R() * cs.length)], o.k ?? 2);
    }
  }
  /* 有拖尾的爆發：每顆星複製 tail 份、出生時間錯開 gap 秒，走同一條軌跡 */
  streaks(o) {
    const n0 = this.n, tail = o.tail ?? 5, gap = o.gap ?? 0.035; this.burst(o); const n1 = this.n;
    for (let j = 1; j < tail; j++) for (let i = n0; i < n1 && this.n < this.max; i++) {
      const q = this.n++, k = 1 - j / tail; this.pos.copyWithin(q * 3, i * 3, i * 3 + 3); this.vel.copyWithin(q * 3, i * 3, i * 3 + 3);
      this.dat.set([this.dat[i * 4] + j * gap, this.dat[i * 4 + 1], this.dat[i * 4 + 2] * (0.45 + 0.5 * k), this.dat[i * 4 + 3]], q * 4); this.col.set([this.col[i * 3] * k, this.col[i * 3 + 1] * k, this.col[i * 3 + 2] * k], q * 3);
    }
  }
  done() { const g = this.geo; for (const k of ['position', 'aVel', 'aD', 'aCol']) g.attributes[k].needsUpdate = true; g.setDrawRange(0, this.n); return this; }
  update(t) { this.mat.uniforms.uT.value = t; }
}

/* ---------- GPU 彩帶 ---------- */
const C_VERT = `attribute vec3 aP, aV, aCol; attribute vec4 aD;
uniform float uT, uFall;
varying vec3 vCol, vN; varying float vA;
vec3 rot(vec3 v, vec3 ax, float a){ float c = cos(a), s = sin(a); return v * c + cross(ax, v) * s + ax * dot(ax, v) * (1. - c); }
void main(){
  float age = uT - aD.x;
  if (age < 0. || age > aD.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float k = (1. - exp(-2.2 * age)) / 2.2;
  vec3 p = aP + aV * k - vec3(0., uFall * max(0., age - .25) + 1.6 * min(age, .25) * min(age, .25), 0.);
  p.x += sin(age * 3.1 + aD.w * 9.) * .22 * min(age, 1.);
  p.z += cos(age * 2.4 + aD.w * 5.) * .22 * min(age, 1.);
  vec3 ax = normalize(vec3(sin(aD.w * 13.), cos(aD.w * 7.), .6));
  float an = age * aD.z + aD.w * 6.28;
  vec3 lp = rot(position, ax, an);
  vN = normalize(normalMatrix * rot(vec3(0., 0., 1.), ax, an));
  vCol = aCol; vA = 1. - smoothstep(.85, 1., age / aD.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p + lp, 1.);
}`;
const C_FRAG = `varying vec3 vCol, vN; varying float vA;
void main(){
  float d = abs(dot(normalize(vN), normalize(vec3(.3, .7, .6))));
  vec3 c = vCol * (.35 + .75 * d) + vec3(1.) * pow(d, 24.) * .9;
  gl_FragColor = vec4(c, vA);
}`;
export class Confetti {
  constructor(max, o = {}) {
    this.max = max; this.n = 0;
    const base = new THREE.PlaneGeometry(o.w || 0.11, o.h || 0.065);
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.normal = base.attributes.normal;
    this.aP = new Float32Array(max * 3); this.aV = new Float32Array(max * 3); this.aCol = new Float32Array(max * 3); this.aD = new Float32Array(max * 4);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(this.aP, 3)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(this.aV, 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(this.aCol, 3)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(this.aD, 4));
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: C_VERT, fragmentShader: C_FRAG, side: THREE.DoubleSide, transparent: true, uniforms: { uT: { value: 0 }, uFall: { value: o.fall ?? 1.1 } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
  }
  /* o = { t, n, at, dir, cone, speed:[a,b], colors, life, spreadT, R, r } */
  burst(o) {
    const R = o.R || Math.random, cs = (o.colors || ['#ff4f9a', '#ffd34d', '#3ccf7a', '#2f86ff', '#ffffff', '#a55cff']).map(c => new THREE.Color(c));
    const d = new THREE.Vector3(...(o.dir || [0, 1, 0])).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), v = new THREE.Vector3();
    for (let i = 0; i < o.n && this.n < this.max; i++) {
      const j = this.n++, a = (o.cone ?? 0.6) * Math.sqrt(R()), b = R() * Math.PI * 2, sp = lerp(o.speed?.[0] ?? 3, o.speed?.[1] ?? 8, R());
      v.set(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)).applyQuaternion(q).multiplyScalar(sp);
      const rr = o.r || 0;
      this.aP.set([o.at[0] + (R() - 0.5) * rr, o.at[1] + (R() - 0.5) * rr * 0.3, o.at[2] + (R() - 0.5) * rr], j * 3);
      this.aV.set([v.x, v.y, v.z], j * 3);
      const c = cs[Math.floor(R() * cs.length)]; this.aCol.set([c.r, c.g, c.b], j * 3);
      this.aD.set([o.t + (o.spreadT || 0) * R(), lerp(o.life?.[0] ?? 3.5, o.life?.[1] ?? 5, R()), lerp(4, 11, R()), R()], j * 4);
    }
  }
  done() { const g = this.geo; for (const k of ['aP', 'aV', 'aCol', 'aD']) g.attributes[k].needsUpdate = true; g.instanceCount = this.n; return this; }
  update(t) { this.mat.uniforms.uT.value = t; }
}

/* ---------- 碎片／硬幣（CPU 算、InstancedMesh 畫；會在地面彈跳） ---------- */
export class Debris {
  /* items: [{ p:[x,y,z], v:[x,y,z], t0, spin:[x,y,z], s 大小, floor, bounce, color }] */
  constructor(geo, material, items, o = {}) {
    this.items = items; this.g = o.gravity ?? 9.8;
    this.mesh = new THREE.InstancedMesh(geo, material, items.length);
    this.mesh.castShadow = o.shadow ?? true; this.mesh.frustumCulled = false;
    items.forEach((it, i) => { if (it.color) this.mesh.setColorAt(i, new THREE.Color(it.color)); });
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  update(t) {
    const g = this.g;
    this.items.forEach((it, i) => {
      let age = t - it.t0;
      if (age < 0) { this.m4.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m4); return; }
      let [x, y, z] = it.p, [vx, vy, vz] = it.v, tt = age, floor = it.floor ?? -1e9, rest = false, slide = 1;
      // 逐段解拋物線：撞地就反彈、變慢
      for (let b = 0; b < 6; b++) {
        const disc = vy * vy + 2 * g * (y - floor), th = (vy + Math.sqrt(Math.max(0, disc))) / g;
        if (floor < -1e8 || tt <= th) { x += vx * tt; z += vz * tt; y += vy * tt - 0.5 * g * tt * tt; break; }
        x += vx * th; z += vz * th; y = floor; tt -= th;
        vy = Math.abs(vy - g * th) * (it.bounce ?? 0.35); vx *= 0.6; vz *= 0.6; slide *= 0.5;
        if (vy < 0.4) { rest = true; x += vx * Math.min(tt, 0.3); z += vz * Math.min(tt, 0.3); break; }
      }
      const sp = it.spin || [0, 0, 0], a = rest ? Math.min(age, (it.restT ?? 1.2)) : age;
      this.e.set(sp[0] * a + (it.r0?.[0] || 0), sp[1] * a + (it.r0?.[1] || 0), sp[2] * a + (it.r0?.[2] || 0));
      if (rest && it.flat) this.e.set(it.flat[0], this.e.y, it.flat[2]);
      this.q.setFromEuler(this.e);
      const sc = (it.s ?? 1) * (it.shrink ? clamp(1 - (age - it.shrink) / 0.6) : 1);
      this.mesh.setMatrixAt(i, this.m4.compose(this.p.set(x, y, z), this.q, this.s.set(sc, sc, sc)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- 天空、星星、地面、霧 ---------- */
export function sky(scene, o = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(o.top || '#0b1a3a') }, mid: { value: new THREE.Color(o.mid || '#3a2a6a') }, bot: { value: new THREE.Color(o.bot || '#ff8a5a') }, sun: { value: new THREE.Vector3(...(o.sun || [0, 0.1, -1])).normalize() }, sunCol: { value: new THREE.Color(o.sunCol || '#000000') }, k: { value: o.k ?? 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, mid, bot, sun, sunCol; uniform float k; varying vec3 vD;
void main(){ float y = vD.y; vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .55, y)) : mix(mid, bot, smoothstep(0., -.25, y));
c = mix(c, bot, exp(-abs(y) * 9.) * .65);
float s = max(0., dot(vD, sun)); c += sunCol * (pow(s, 700.) * 30. + pow(s, 12.) * .6);
gl_FragColor = vec4(c * k, 1.); }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m);
  s.renderOrder = -10; s.frustumCulled = false;
  const c = m.uniforms.mid.value; if ((c.r * 0.3 + c.g * 0.55 + c.b * 0.15) * m.uniforms.k.value > 0.28 && o.env !== false) scene.userData.daySky = s;   // 白天、黃昏：反射改用這片天空（見 Engine.skyEnv）
  scene.add(s);
  return s;
}
export function stars(scene, n = 1500, R = rng(7), o = {}) {
  const p = new Particles(n, { shape: 'glow', fadeIn: 0, fadeOut: 1, order: -5 });
  for (let i = 0; i < n; i++) {
    const m = o.minY ?? 0.05, r1 = R(), r2 = R(), u = m < 0 ? m + (1 - m) * r2 : r1 * m + (1 - m) * r2, b = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    p.add([s * Math.cos(b) * 300, u * 300, s * Math.sin(b) * 300], [0, 0, 0], -1, 1e6, lerp(0.6, 2.2, R() * R()), R() < 0.2 ? '#ffd9b0' : R() < 0.3 ? '#b8d4ff' : '#ffffff', lerp(0.8, 3, R() * R()));
  }
  p.done(); scene.add(p.points);
  return p;
}
export function ground(scene, color, o = {}) {
  const g = mesh(new THREE.CircleGeometry(o.r || 80, 64), o.mat || mat(color, { r: o.rough ?? 0.85, cc: o.cc ?? 0, env: o.env ?? (o.cc ? 0.3 : 1) }), 0, o.y || 0, 0, scene);
  g.rotation.x = -Math.PI / 2; g.castShadow = false;
  return g;
}
/* 燈光：半球環境光＋有陰影的主燈＋背光輪廓；o = { key, keyI, keyPos, fill, fillI, rim, rimI, rimPos, hemiSky, hemiGround, hemiI, shadow, size, target, env } */
export function lights(scene, o = {}) {
  const hemi = new THREE.HemisphereLight(o.hemiSky || '#bcd4ff', o.hemiGround || '#3a2a20', o.hemiI ?? 0.6); scene.add(hemi);
  const key = new THREE.DirectionalLight(o.key || '#fff2dc', o.keyI ?? 2.6);
  key.position.set(...(o.keyPos || [5, 9, 6]));
  key.target.position.set(...(o.target || [0, 0, 0]));
  if (o.shadow !== false) {
    key.castShadow = true; const sz = o.size || 8, sm = key.shadow;
    sm.mapSize.set(o.res || 1536, o.res || 1536); sm.camera.left = -sz; sm.camera.right = sz; sm.camera.top = sz; sm.camera.bottom = -sz; sm.camera.near = 0.5; sm.camera.far = 60; sm.bias = -0.0004; sm.normalBias = 0.02; sm.radius = 3;
  }
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(o.rim || '#9ec5ff', o.rimI ?? 1.6); rim.position.set(...(o.rimPos || [-6, 5, -8])); scene.add(rim);
  const fill = new THREE.DirectionalLight(o.fill || '#ffd0e8', o.fillI ?? 0.5); fill.position.set(-7, 3, 5); scene.add(fill);
  return { hemi, key, rim, fill };
}
export function spot(scene, color, i, pos, target, angle = 0.4, o = {}) {
  const s = new THREE.SpotLight(color, i, o.dist ?? 40, angle, o.pen ?? 0.5, o.decay ?? 1.2);
  s.position.set(...pos); s.target.position.set(...target);
  if (o.shadow) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0005; }
  scene.add(s, s.target);
  return s;
}
/* 積雲：畫布畫出上亮下暗的雲，用永遠面向鏡頭的薄片擺出來。
   list：[[x, y, z, 寬], …]；o = { color 亮面色, shade 暗面色, o 透明度 }。回傳 sprite 陣列（可自行移動） */
const cloudTexs = {};
function cloudTex(color, shade, kind) {
  const key = color + shade + kind; if (cloudTexs[key]) return cloudTexs[key];
  const r = rng(kind * 77 + 5), t = canvasTex(512, 256, (g, w, h) => {
    const puffs = Array.from({ length: 46 }, () => { const u = r() * 2 - 1, hh = Math.pow(1 - u * u, 0.7); return [w / 2 + u * w * 0.36, h * 0.7 - r() * hh * h * 0.4, lerp(18, 52, r() * hh)]; }).sort((a, b) => a[1] - b[1]);
    const put = (x, y, q, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, c + a[0]); gr.addColorStop(0.55, c + a[1]); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); };
    for (const [x, y, q] of puffs) { put(x, y + q * 0.3, q * 1.05, shade, ['cc', '88']); put(x - q * 0.12, y - q * 0.16, q * 0.9, color, ['ee', '99']); }
    const fade = g.createLinearGradient(0, h * 0.6, 0, h * 0.92); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
  t.userData.shared = true; return (cloudTexs[key] = t);
}
export function clouds(scene, list, o = {}) {
  return list.map(([x, y, z, w], i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(o.color || '#ffffff', o.shade || '#a8bcd8', i % 4), color: new THREE.Color(1, 1, 1).multiplyScalar(o.k ?? 1), transparent: true, opacity: o.o ?? 0.95, depthWrite: false, fog: o.fog ?? false })); s.position.set(x, y, z); s.scale.set(w * (i % 2 ? -1 : 1), w * 0.5, 1); s.renderOrder = o.order ?? -6; scene.add(s); return s; });
}
/* 物體要轉多少才會正對鏡頭（號碼球亮出來之後用，免得號碼轉到側面） */
export const yawTo = (cam, p) => Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
/* 把一組點往下最低的位置算出來：物體轉到 q 時，中心要離地多高才不會陷進地面 */
export const restHeight = (verts, q, v = new THREE.Vector3()) => { let m = 0; for (const p of verts) m = Math.max(m, -v.copy(p).applyQuaternion(q).y); return m; };
/* 體積光柱（加法混色的圓錐，越往下越淡） */
export function beamCone(color, rTop, rBot, h, k = 1) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { c: { value: new THREE.Color(color).multiplyScalar(k) }, o: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float o; varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(c, f * smoothstep(0., .9, vY) * .55 * o); }'
  });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 40, 1, true), m);
  b.renderOrder = 4;
  return b;
}
/* 放射光芒（亮相時背後轉動的光） */
export function rays(color = '#ffe8a0', size = 6, n = 14, k = 2) {
  const tex = canvasTex(512, 512, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < n; i++) {
      g.rotate(Math.PI * 2 / n);
      const gr = g.createLinearGradient(0, 0, 0, -w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 0.06, -w / 2); g.lineTo(w * 0.06, -w / 2); g.closePath(); g.fill();
    }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.22); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-w / 2, -w / 2, w, w);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.renderOrder = 1;
  return m;
}
/* 衝擊波環 */
export function shockRing(color = '#fff2c0', k = 3) {
  const tex = canvasTex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.75, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 6;
  m.userData.anim = (t, t0, size = 6, dur = 0.7) => { const u = seg(t, t0, t0 + dur); m.visible = u > 0 && u < 1; m.scale.setScalar(0.2 + size * ease.out(u)); m.material.opacity = (1 - u) * (1 - u); };
  return m;
}

/* ---------- 運鏡 ---------- */
/* 運鏡風格（播放器建場景前設定，track 建立時讀取）：0 經典＝照鏡頭表；1 環繞＝每個鏡頭繞主體慢慢公轉、機位壓低；
   2 手持跟拍＝鏡頭推近、左右交替的荷蘭角、手持晃動加大。同一份鏡頭表套不同風格，就有不同的運鏡 */
export const CAM = { style: 0 };
/* keys：[{ t, p:[x,y,z], l:[x,y,z], fov, roll, cut, e }]；e＝這一段的緩動（預設 inOut）；cut＝到這個鍵時直接切鏡頭 */
export function track(keys) {
  const P = new THREE.Vector3(), L = new THREE.Vector3(), style = CAM.style | 0, soft = keys.soft ?? 1;   // soft：這支動畫的公轉幅度（空間窄、人物會貼近鏡頭時調小）
  // 每個鍵屬於第幾個鏡頭（以真正的切鏡點分段），以及那個鏡頭的起點、終點；同一個鏡頭有好幾個鍵時方向不會中途改變
  const S = []; { let n = 0, s = 0; keys.forEach((q, i) => { if (i && q.cut) { n++; s = i; } S.push({ n, s, e: i }); }); for (let i = keys.length - 2; i >= 0; i--) if (S[i].n === S[i + 1].n) S[i].e = S[i + 1].e; }
  return (cam, t, o = {}) => {
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    let k = 0;
    if (b && !b.cut) k = (ease[b.e || 'inOut'] || ease.inOut)(seg(t, a.t, b.t));
    const B = b && !b.cut ? b : a;
    P.set(lerp(a.p[0], B.p[0], k), lerp(a.p[1], B.p[1], k), lerp(a.p[2], B.p[2], k));
    L.set(lerp(a.l[0], B.l[0], k), lerp(a.l[1], B.l[1], k), lerp(a.l[2], B.l[2], k));
    let sRoll = 0, sFov = 1;
    if (style) {
      // 這個鏡頭（起點、終點）裡的進度 u，鏡頭序號決定公轉方向
      const si = S[i].n, k0 = keys[S[i].s], k1 = keys[S[i].e], u = k1 === k0 ? 0 : seg(t, k0.t, k1.t), dir = si % 2 ? -1 : 1;
      let th, dist, dy;
      if (style === 1) { th = dir * soft * (0.14 + 0.26 * ease.inOut(u)); dist = 1; dy = 0.8; sFov = 0.94; }
      else { th = dir * soft * 0.1; dist = lerp(1.1, 0.88, ease.out(u)); dy = 1; sRoll = dir * 0.05; }
      const dx = P.x - L.x, dz = P.z - L.z, c = Math.cos(th), sn = Math.sin(th);
      P.set(L.x + (dx * c - dz * sn) * dist, L.y + (P.y - L.y) * dy * dist, L.z + (dx * sn + dz * c) * dist);
    }
    // 手持微晃＋震動
    const hh = (o.hand ?? 0.025) * (style === 2 ? 2.4 : 1), sh = o.shake || 0;
    P.x += noise1(t * 0.7 + 3) * hh + noise1(t * 23) * sh; P.y += noise1(t * 0.6 + 9) * hh + noise1(t * 19 + 5) * sh; P.z += noise1(t * 0.5 + 1) * hh * 0.5;
    L.x += noise1(t * 0.8 + 7) * hh * 0.6 + noise1(t * 21 + 2) * sh * 0.6; L.y += noise1(t * 0.9 + 4) * hh * 0.6;
    cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(L); cam.userData.focus = P.distanceTo(L);
    const roll = lerp(a.roll || 0, B.roll || 0, k) + sRoll;
    if (roll) cam.rotateZ(roll);
    cam.userData.fov = lerp(a.fov || 40, B.fov || 40, k) * sFov;
    return { cut: b && b.cut ? b.t : null, i };
  };
}
/* 鏡頭切換時的轉場特效：cuts＝切換時間；回傳 { flash, zoom }（切鏡瞬間白閃＋徑向模糊） */
export function cutFx(t, cuts, o = {}) {
  let flash = 0, zoom = 0;
  for (const c of cuts) {
    const d = t - c;
    if (d > -0.1 && d < 0) zoom = Math.max(zoom, (o.zoom ?? 0.07) * (1 + d / 0.1));
    if (d >= 0 && d < 0.22) { flash = Math.max(flash, (o.flash ?? 0.18) * Math.pow(1 - d / 0.22, 2)); zoom = Math.max(zoom, (o.zoom ?? 0.07) * (1 - d / 0.22)); }
  }
  return { flash, zoom };
}
/* 開獎瞬間的後製脈衝：白閃、色差、輝光加強 */
export function hitFx(t, times, o = {}) {
  let f = 0, ca = 0, bl = 0, sh = 0;
  for (const h of times) {
    const d = t - h;
    if (d >= 0 && d < 0.6) { const u = 1 - d / 0.6; f = Math.max(f, u * u * u * (o.flash ?? 0.13)); ca = Math.max(ca, u * 0.008); bl = Math.max(bl, u * 0.6); sh = Math.max(sh, u * u * (o.shake ?? 0.12)); }
  }
  return { flash: f, ca, bloomAdd: bl, shake: sh };
}

/* ---------- HUD：畫面下方「本輪號碼」托盤（另外一個場景，不受主場景燈光影響） ---------- */
export class Hud {
  constructor(nums, times, env, o = {}) {
    this.nums = nums; this.times = times; this.delay = o.delay ?? 0.55;
    const fx = this.fx = Math.min(9, Math.max(0, o.fx | 0));
    const s = this.scene = new THREE.Scene();
    s.environment = env;
    const cam = this.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 50);
    cam.userData.fov = 30; cam.userData.keepFov = true;
    s.add(new THREE.HemisphereLight('#ffffff', '#445', 1.1));
    const d = new THREE.DirectionalLight('#ffffff', 2.2); d.position.set(2, 4, 6); s.add(d);
    const k = nums.length, gap = 1.02;
    this.root = group(s, 0, 0, -10);
    // 托盤：深色玻璃底＋金框＋上緣高光
    const PW = k * gap + 0.35, trayTex = canvasTex(1024, Math.round(1024 * 1.05 / PW), (g, w, h) => {
      const r = h * 0.48, b = h * 0.035, path = q => { g.beginPath(); g.roundRect(q, q, w - q * 2, h - q * 2, r - q); };
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, 'rgba(38,48,84,.78)'); bg.addColorStop(0.5, 'rgba(12,16,34,.72)'); bg.addColorStop(1, 'rgba(24,18,40,.8)'); path(b); g.fillStyle = bg; g.fill();
      const hi = g.createLinearGradient(0, 0, 0, h * 0.5); hi.addColorStop(0, 'rgba(255,255,255,.22)'); hi.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); path(b * 2); g.clip(); g.fillStyle = hi; g.beginPath(); g.ellipse(w / 2, 0, w * 0.6, h * 0.42, 0, 0, 7); g.fill(); g.restore();
      const gold = g.createLinearGradient(0, 0, 0, h); gold.addColorStop(0, '#fff0b8'); gold.addColorStop(0.45, '#d99a2e'); gold.addColorStop(0.55, '#8a5510'); gold.addColorStop(1, '#ffd977'); path(b); g.lineWidth = b * 1.8; g.strokeStyle = gold; g.stroke();
    });
    this.panel = mesh(rrectGeo(PW, 1.05, 0.5), new THREE.MeshBasicMaterial({ map: trayTex, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0, -0.5, this.root, false);
    this.panel.renderOrder = 0;
    const socket = canvasTex(256, 256, (g, w) => { const c = w / 2, q = g.createRadialGradient(c, c * 0.8, 6, c, c, c); q.addColorStop(0, 'rgba(0,0,0,.25)'); q.addColorStop(0.72, 'rgba(0,0,0,.62)'); q.addColorStop(0.86, 'rgba(0,0,0,.75)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); const e = g.createLinearGradient(0, 0, 0, w); e.addColorStop(0, '#8a5a14'); e.addColorStop(1, '#ffe39a'); g.strokeStyle = e; g.lineWidth = 9; g.beginPath(); g.arc(c, c, c * 0.9, 0, 7); g.stroke(); });
    this.slots = nums.map((n, i) => {
      const g = group(this.root, (i - (k - 1) / 2) * gap, 0, 0);
      const ring = mesh(new THREE.PlaneGeometry(0.94, 0.94), new THREE.MeshBasicMaterial({ map: socket, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0, -0.42, g, false); ring.renderOrder = 1;
      const b = ball(n, 0.4); g.add(b); b.rotation.y = 0;
      const glowS = halo('#ffd88a', 1.7, 0.8); glowS.position.z = -0.35; g.add(glowS);
      const sr = shockRing(fx === 9 ? '#a8e4ff' : '#ffe08a', 1.6); g.add(sr);
      const sr2 = fx === 6 ? shockRing('#ffe18a', 3) : null; if (sr2) g.add(sr2);
      return { g, ring, b, glowS, sr, sr2 };
    });
    this.px = { value: 600 };
    this.sparks = new Particles(40 * k, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.5, px: this.px });
    // 火花：依特效換顏色、力道與出現時間（落地、翻面、閃電的瞬間）
    const SP = [
      { at: 0, sp: [1.2, 3.2], c: ['#fff4c0', '#ffd34d', '#ffffff'] }, { at: 0.42, sp: [1, 2.6], c: ['#ffffff', '#cfe8ff', '#ffe9a8'] },
      { at: 0.5, sp: [0.8, 2.2], c: ['#ffe2a0', '#ffffff', '#ffb35a'] }, { at: 0.45, sp: [1.5, 3.6], c: ['#ffffff', '#fff4c0', '#9fd8ff'] },
      { at: 0.3, sp: [1, 2.8], c: ['#ffffff', '#ffd34d', '#ff9ad5'] }, { at: 0, sp: [1.4, 3.4], c: ['#ff5a5a', '#ffd34d', '#5aff8a', '#5ab8ff', '#c08aff'] },
      { at: 0, sp: [2.2, 5.2], c: ['#ffffff', '#fff4c0', '#ffd34d', '#ffe9a8'] }, { at: 0.5, sp: [1, 2.6], c: ['#c9a6ff', '#ffffff', '#7ad8ff'] },
      { at: 0.1, sp: [1, 2.4], c: ['#ff9ad5', '#ffffff', '#ffd34d'] }, { at: 0.15, sp: [1.8, 4.2], c: ['#bfe8ff', '#ffffff', '#6ac8ff'] }][fx];
    nums.forEach((n, i) => this.sparks.burst({ t: times[i] + this.delay + SP.at, n: fx === 6 ? 70 : 40, at: [(i - (k - 1) / 2) * gap, 0, 0.3], speed: SP.sp, life: [0.5, 1.1], size: [0.06, 0.14], colors: SP.c.concat([ballColor(n)]), k: 3, R: rng(n * 31 + i) }));
    this.sparks.done(); this.root.add(this.sparks.points);
    this.show = o.show ?? (t => 1);
  }
  update(t) {
    // 托盤貼齊畫面下緣（依實際視角換算）
    const cam = this.camera, halfH = 10 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const vis = this.show(t), k = this.nums.length;
    this.root.position.y = -halfH + 0.72 - (1 - vis) * 1.6;
    const sc = Math.min(1, (halfH * cam.aspect * 2 - 0.4) / (k * 1.02 + 0.5));
    this.root.scale.setScalar(sc);
    // 格子和托盤在球的後面一點點：依透視補回位移，球才會正好在格子中央
    const Y = this.root.position.y, q = 0.042; this.slots.forEach((s, i) => s.ring.position.set((i - (k - 1) / 2) * 1.02 * q * sc, Y * q, -0.42)); this.panel.position.y = Y * 0.05;
    this.panel.material.opacity = 0.95 * vis;
    this.slots.forEach((s, i) => {
      const t0 = this.times[i] + this.delay;
      this.enter(s, i, t, t0, vis);
    });
    this.sparks.update(t);
  }
  /* 10 種號碼球入場特效（fx）：每種的位置、縮放、旋轉、光暈、震波都不同 */
  enter(s, i, t, t0, vis) {
    const b = s.b, fx = this.fx, idle = Math.sin(t * 2 + i * 1.3) * 0.035, sway = Math.sin(t * 1.3 + i) * 0.18;
    let u = seg(t, t0, t0 + 0.55), sc = 1, x = 0, y = 0, z = 0, rx = 0, ry = sway, rz = 0, gl = bell(seg(t, t0, t0 + 0.9)) * 0.9, ring = t0, ringSize = 2.6;
    b.visible = t > t0;
    switch (fx) {
      case 1: { // 天降彈跳：從畫面上方落下，彈兩下
        u = seg(t, t0, t0 + 0.9);
        const f = u < 0.45 ? 1 - Math.pow(u / 0.45, 2) : u < 0.75 ? 0.22 * bell((u - 0.45) / 0.3) : 0.06 * bell((u - 0.75) / 0.25);
        y = f * 3.2; ry = sway + (1 - u) * 3; ring = t0 + 0.42; break;
      }
      case 2: { // 滾輪入場：從左邊滾進格子
        u = seg(t, t0, t0 + 0.8); const e = ease.out(u);
        x = -(1 - e) * 4.5; rz = (1 - e) * 4.5 / 0.4; ring = t0 + 0.5; break;
      }
      case 3: { // 巨大縮入：先佔滿畫面再縮回格子
        u = seg(t, t0, t0 + 0.7); sc = lerp(6, 1, ease.inOut(u)); z = (1 - u) * 2.5; ry = sway + (1 - ease.out(u)) * Math.PI * 2; ring = t0 + 0.45; ringSize = 3.4; break;
      }
      case 4: { // 翻牌揭曉：沿水平軸翻兩圈
        u = seg(t, t0, t0 + 0.75); sc = ease.outBack(Math.min(1, u * 2), 2); rx = (1 - ease.out(u)) * Math.PI * 4; ring = t0 + 0.3; break;
      }
      case 5: { // 彩虹光環：環和光暈跟著彩虹變色
        sc = ease.outBack(u, 2.6); ry = (1 - ease.out(u)) * Math.PI * 4 + sway;
        s.glowS.material.color.setHSL((t * 0.6 + i * 0.15) % 1, 1, 0.6).multiplyScalar(2.2);
        s.ring.material.color.setHSL((t * 0.6 + i * 0.15 + 0.5) % 1, 1, 0.75); gl = 0.35 + 0.55 * bell(seg(t, t0, t0 + 0.9)); break;
      }
      case 6: { // 星光爆發：兩道震波＋大火花
        sc = ease.outBack(u, 3.2); ry = (1 - ease.out(u)) * Math.PI * 6 + sway; ringSize = 4; gl = bell(seg(t, t0, t0 + 1.2)) * 1.2; break;
      }
      case 7: { // 螺旋飛入：從畫面中央螺旋落進格子
        u = seg(t, t0, t0 + 0.9); const e = ease.inOut(u), a = (1 - e) * Math.PI * 3, r = (1 - e) * 2.4;
        x = Math.cos(a) * r; y = (1 - e) * 4 + Math.sin(a) * r * 0.5; z = (1 - e) * 1.5; sc = lerp(0.3, 1, e); ry = sway + (1 - e) * 8; ring = t0 + 0.5; break;
      }
      case 8: { // 果凍彈跳：壓扁、拉長幾下
        const w = seg(t, t0, t0 + 1.1), j = Math.sin(w * Math.PI * 5) * (1 - w) * 0.45;
        sc = ease.out(Math.min(1, u * 1.6)); b.scale.set(Math.max(0.001, sc * (1 + j)), Math.max(0.001, sc * (1 - j)), Math.max(0.001, sc * (1 + j)));
        ry = sway; break;
      }
      case 9: { // 電光閃現：先閃爍幾下才定住
        const w = seg(t, t0, t0 + 0.6); b.visible = t > t0 && (w >= 1 || Math.sin(w * 40) > -0.2);
        sc = w < 1 ? 1.15 : 1; ry = sway; x = (1 - w) * (Math.sin(t * 90) * 0.06); gl = (1 - w) * 1.3 + bell(seg(t, t0, t0 + 1)) * 0.5;
        s.glowS.material.color.set('#7fd4ff').multiplyScalar(2.4); ring = t0 + 0.15; break;
      }
      default: sc = ease.outBack(u, 2.6); ry = (1 - ease.out(u)) * Math.PI * 4 + sway;
    }
    if (fx !== 8) b.scale.setScalar(Math.max(0.001, sc));
    b.position.set(x, y + idle * Math.min(1, u), z);
    b.rotation.set(rx, ry, rz);
    s.ring.material.opacity = 0.95 * vis;
    s.glowS.material.opacity = gl + 0.12 * Math.min(1, u);
    s.sr.userData.anim(t, ring, ringSize, 0.6);
    if (fx === 6 && s.sr2) s.sr2.userData.anim(t, ring + 0.18, ringSize * 0.7, 0.6);
  }
}

/* ---------- 亮相：號碼放大彈出＋背後光芒＋衝擊波＋火花 ---------- */
export class Showcase {
  /* 在世界座標放一個發光亮相組；o = { color, size, rays } */
  constructor(parent, o = {}) {
    this.g = group(parent);
    this.rays = rays(o.color || '#ffe7a0', o.size || 5, 16, o.k ?? 0.9); this.g.add(this.rays);
    this.ring = shockRing(o.ring || '#fff3c4', 3); this.g.add(this.ring);
    this.halo = halo(o.color || '#ffd77a', (o.size || 5) * 0.5, 1.2); this.g.add(this.halo); this.hk = o.hk ?? 1;   // hk：光暈強度（白天、淺色場景調低，免得洗白）
  }
  update(t, t0, t1 = t0 + 1.6, cam = null) {
    const on = t >= t0 && t < t1 + 0.4, u = seg(t, t0, t0 + 0.5), out = seg(t, t1, t1 + 0.4);
    this.g.visible = on;
    if (!on) return;
    if (cam) this.g.quaternion.copy(cam.quaternion);
    this.rays.rotation.z = t * 0.6; this.rays.scale.setScalar(ease.outBack(u, 2) * (1 - out));
    this.rays.material.opacity = 0.32 * (1 - out);
    this.halo.material.opacity = (0.06 + bell(seg(t, t0, t0 + 0.6)) * 0.22) * (1 - out) * this.hk;
    this.ring.userData.anim(t, t0, 7, 0.7);
  }
}
/* 簡單卡通眼睛（白眼球＋黑瞳孔＋反光） */
export function eyes(parent, o = {}) {
  const r = o.r || 0.12, gap = o.gap || 0.16, out = [];
  for (const sx of [-1, 1]) {
    const e = group(parent, sx * gap, o.y || 0, o.z || 0);
    mesh(sphere(r, 24, 16), mat('#ffffff', { r: 0.2, cc: 1 }), 0, 0, 0, e, false);
    const p = mesh(sphere(r * 0.58, 20, 14), mat('#15161a', { r: 0.1, cc: 1 }), 0, 0, r * 0.55, e, false);
    mesh(sphere(r * 0.2, 12, 8), glow('#ffffff', 1.6), r * 0.18, r * 0.22, r * 0.95, e, false);
    out.push({ e, p });
  }
  return out;
}
