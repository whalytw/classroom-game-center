/* 礦車競速 — 遠景：地圖外圍一整圈立體的山野，取代引擎原本三圈灰色剪影
   哪個方向是什麼樣子，看那一側的地圖邊緣是什麼地景：
   雪地＝雪峰（夜晚有極光）、火山＝會冒煙和噴發的火山、沙漠＝平頂山、岩柱、天然石拱、森林＝林線與大瀑布、
   丘陵＝風力發電機、田園＝拼布田和大風車、鄉村＝山城與教堂（夜晚亮燈）、湖畔＝藍色山巒與燈塔。
   高低起伏是一片真的地形，近的矮、遠的高，車子移動時前後山會互相錯開；山腳沒入和場景同色的霧裡。
   受光、霧色都跟著天色（rr-weather.js 的 apply 每畫一格就呼叫 light）。全部由程式產生，沒有使用外部素材。 */
import * as THREE from 'three';
import { weld } from './rr-tune.js?v=rr42';
import { clamp, lerp, smoothstep, randomGenerator, TAU } from '../engine/core.js?v=13.0.0';

const COLS = 480, SECTORS = 8;
const RHO = [0, 40, 90, 150, 215, 285, 355, 425, 495, 565, 635, 705, 775, 845, 915, 985, 1055, 1130, 1210, 1300, 1400, 1510, 1640, 1800, 2000, 2250, 2600, 3000];
const C = hex => new THREE.Color(hex);

/* ---------- 雜訊 ---------- */
function noiseMaker(seed) {
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const s = t => t * t * (3 - 2 * t);
  const at = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), v = s(y - Y); return lerp(lerp(hash(X, Y), hash(X + 1, Y), u), lerp(hash(X, Y + 1), hash(X + 1, Y + 1), u), v); };
  const fbm = (x, y, n = 3) => { let a = .5, v = 0, w = 0; for (let i = 0; i < n; i++) { v += at(x, y) * a; w += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return v / w; };
  const ridge = (x, y, n = 4) => { let a = .5, v = 0, w = 0; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(2 * at(x, y) - 1); v += r * r * a; w += a; a *= .5; x = x * 2.1 + 11.3; y = y * 2.1 + 5.9; } return v / w; };
  return { hash, at, fbm, ridge };
}

/* ---------- 各地景的山形與顏色 ----------
   high(u, x, z, N)：u 是離地圖邊緣多遠（0～1）；paint(out, h, steep, x, z, N)：h 高度（公尺）、steep 坡度；trees：林木感 */
const PAL = { snow: C('#dfe9f6'), ice: C('#a9c4e4'), rock: C('#4f6078'), rock2: C('#6d7d94'), pine: C('#2f5a45'), pine2: C('#4d7f44'), leaf: C('#6b9a4c'), cliff: C('#8b8f82'), hill: C('#9cbd5e'), hill2: C('#78a24c'),
  sand: C('#e6bd7d'), sand2: C('#cf935a'), red: C('#b06a44'), ash: C('#4c4246'), ash2: C('#2f282b'), rust: C('#7a4434'), blue: C('#5b8fa6'), blue2: C('#6fa890') };
const FIELDS = ['#c3cb6d', '#dcc66c', '#8fb355', '#a9bf5f', '#cdb45c', '#7fa650', '#b98f56'].map(C), FARM = ['#b9b368', '#9caf5c', '#cfb267', '#8c9f55', '#a87f52'].map(C);
const mixTo = (o, c, k) => o.lerp(c, clamp(k, 0, 1));
const patch = (o, list, x, z, N) => { const a = x / 150 + N.at(x / 240, z / 240) * .9, b = z / 120 + N.at(z / 260, x / 260) * .9; o.copy(list[Math.floor(N.hash(Math.floor(a), Math.floor(b)) * list.length)]); };
/* 地圖邊上先是矮矮的緩坡，走遠了才拔高：a、b 是離邊緣幾公尺開始、到頂 */
const rise = (u, a, b) => smoothstep(a / 2300, b / 2300, u);
const LAND = {
  Snow: { high: (u, x, z, N) => 16 + 34 * N.fbm(x / 300, z / 300, 2) + (470 + 330 * u) * rise(u, 130, 1150) * Math.pow(N.ridge(x / 900, z / 900, 3), 1.15) * 1.2, trees: h => .5 * (1 - smoothstep(60, 170, h)),
    paint(o, h, steep, x, z, N) { const line = 70 + 90 * N.at(x / 190, z / 190); o.copy(PAL.rock); mixTo(o, PAL.rock2, N.at(x / 90, z / 90)); mixTo(o, PAL.ice, smoothstep(line - 60, line, h)); mixTo(o, PAL.snow, smoothstep(line, line + 60, h)); mixTo(o, PAL.rock, .9 * smoothstep(.5, .95, steep + (N.at(x / 70, z / 70) - .5) * .6)); if (h < 60) mixTo(o, PAL.snow, .55); } },
  Volcano: { high: (u, x, z, N) => 14 + 30 * N.fbm(x / 260, z / 260, 2) + (250 + 200 * u) * rise(u, 160, 1200) * Math.pow(N.ridge(x / 700, z / 700, 3), 1.1), trees: () => 0,
    paint(o, h, steep, x, z, N) { o.copy(PAL.ash); mixTo(o, PAL.ash2, N.at(x / 120, z / 120)); mixTo(o, PAL.rust, .55 * smoothstep(.45, .8, N.at(x / 210 + 5, z / 210))); } },
  Desert: { high: (u, x, z, N) => 14 + 40 * N.fbm(x / 420, z / 260, 2) + 190 * rise(u, 300, 1700) * smoothstep(.45, .62, N.fbm(x / 640, z / 640, 3)), trees: () => 0,
    paint(o, h, steep, x, z, N) { o.copy(PAL.sand); mixTo(o, PAL.sand2, N.at(x / 160, z / 160) * .7); mixTo(o, PAL.red, smoothstep(.3, .75, steep) * .9 + .3 * smoothstep(90, 200, h)); if (Math.sin(h * .16 + N.at(x / 300, z / 300) * 3) > .35 && h > 85) mixTo(o, PAL.sand, .45); } },
  Forest: { high: (u, x, z, N) => 18 + 30 * N.fbm(x / 240, z / 240, 2) + (120 + 330 * u) * rise(u, 60, 1100) * (.3 + .95 * N.fbm(x / 560, z / 560, 4)), trees: () => 1,
    paint(o, h, steep, x, z, N) { o.copy(PAL.pine2); mixTo(o, PAL.pine, N.at(x / 130, z / 130) * .9); mixTo(o, PAL.leaf, smoothstep(.55, .85, N.at(x / 310, z / 310)) * .8); mixTo(o, PAL.cliff, smoothstep(.75, 1.1, steep)); } },
  Hills: { high: (u, x, z, N) => 16 + 26 * N.fbm(x / 300, z / 300, 2) + (90 + 290 * u) * rise(u, 40, 1100) * (.25 + 1.05 * smoothstep(.2, .85, N.fbm(x / 520, z / 520, 2))), trees: () => .22,
    paint(o, h, steep, x, z, N) { o.copy(PAL.hill); mixTo(o, PAL.hill2, smoothstep(.35, .7, N.at(x / 230, z / 230))); mixTo(o, PAL.pine2, .7 * smoothstep(.68, .8, N.at(x / 110 + 3, z / 110))); } },
  Pastoral: { high: (u, x, z, N) => 14 + 20 * N.fbm(x / 300, z / 300, 2) + (40 + 210 * u) * rise(u, 40, 900) * (.35 + .95 * N.fbm(x / 640, z / 640, 2)), trees: () => .12,
    paint(o, h, steep, x, z, N) { patch(o, FIELDS, x, z, N); mixTo(o, PAL.pine2, .85 * smoothstep(.72, .8, N.at(x / 120, z / 120))); } },
  Rural: { high: (u, x, z, N) => 14 + 20 * N.fbm(x / 300, z / 300, 2) + (40 + 230 * u) * rise(u, 40, 900) * (.35 + .95 * N.fbm(x / 600, z / 600, 3)), trees: () => .2,
    paint(o, h, steep, x, z, N) { patch(o, FARM, x, z, N); mixTo(o, PAL.pine2, .8 * smoothstep(.62, .74, N.at(x / 140, z / 140))); } },
  Lakeside: { high: (u, x, z, N) => (24 + 420 * u * u + 60 * u) * (.4 + .85 * N.fbm(x / 620, z / 620, 3)), trees: h => .7 * (1 - smoothstep(120, 260, h)),
    paint(o, h, steep, x, z, N) { o.copy(PAL.blue2); mixTo(o, PAL.pine2, N.at(x / 150, z / 150) * .7); mixTo(o, PAL.blue, smoothstep(70, 220, h)); mixTo(o, PAL.cliff, smoothstep(.9, 1.4, steep) * .7); } }
};

/* ---------- 把許多小零件併成一個幾何 ---------- */
class Parts {
  constructor() { this.kind = 0; this.p = []; this.c = []; this.m = []; }
  tri(a, b, d, colour, trees = 0, glow = 0) { let i = 0; for (const v of [a, b, d]) { this.p.push(v[0], v[1], v[2]); this.c.push(colour.r, colour.g, colour.b); this.m.push(trees || this.kind, glow.length ? glow[i++] : glow); } }
  quad(a, b, d, e, colour, trees, glow) { const g = glow?.length ? glow : null; this.tri(a, b, d, colour, trees, g ? [g[0], g[1], g[2]] : glow); this.tri(a, d, e, colour, trees, g ? [g[0], g[2], g[3]] : glow); }
  /* 方塊：中心 (x, z)、底 y；glow：晚上亮燈 */
  box(x, y, z, w, h, d, yaw, colour, glow = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (i, j, k) => { const a = i * w / 2, b = k * d / 2; return [x + a * c + b * s, y + j * h, z - a * s + b * c]; };
    for (const [a, b, e, f] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]].map(q => [P(q[0][0], 0, q[0][1]), P(q[1][0], 0, q[1][1]), P(q[1][0], 1, q[1][1]), P(q[0][0], 1, q[0][1])])) this.quad(a, b, e, f, colour, 0, glow);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), colour, 0, 0);
  }
  /* 斜屋頂 */
  roof(x, y, z, w, h, d, yaw, colour) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (i, j, k) => { const a = i * w / 2, b = k * d / 2; return [x + a * c + b * s, y + j * h, z - a * s + b * c]; };
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 0), P(-1, 1, 0), colour); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, 0), P(1, 1, 0), colour); this.tri(P(1, 0, 1), P(1, 0, -1), P(1, 1, 0), colour); this.tri(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 0), colour);
  }
  /* 旋轉體：rows = [[半徑, 高度, 顏色, 發光]…]，wobble(角度序號, 列) 讓岩石不要太圓 */
  lathe(x, y, z, rows, n = 14, wobble = () => 1) {
    const P = (r, i) => { const a = i / n * TAU, k = rows[r][0] * wobble(i % n, r); return [x + Math.sin(a) * k, y + rows[r][1], z + Math.cos(a) * k]; };
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) { const G = (q, k) => { const g = rows[q][3] || 0; return typeof g === 'function' ? g(k % n) : g; }; this.quad(P(r, i), P(r, i + 1), P(r + 1, i + 1), P(r + 1, i), rows[r][2], 0, typeof rows[r][3] === 'function' ? [G(r, i), G(r, i + 1), G(r + 1, i + 1), G(r + 1, i)] : G(r, i)); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('extra', new THREE.Float32BufferAttribute(this.m, 2)); g.computeBoundingSphere(); return g;
  }
}

/* ---------- 著色 ---------- */
const HAZE = `
  uniform vec3 uHaze; uniform float uFoot, uClear;
  vec3 misty(vec3 c, vec3 w) { float far = distance(w, cameraPosition), low = 1. - smoothstep(uFoot, uFoot + 95., w.y); float k = 1. - (1. - low * low) * exp(-far * uClear); return mix(c, uHaze, clamp(k, 0., 1.)); }`;
const FRAGMENT = `
  varying vec3 vW, vC; varying vec2 vX; uniform vec3 uSunDir, uSun, uSky, uGround; uniform float uTime, uLamp; uniform sampler2D uNoise; ${HAZE}
  void main() {
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float grain = texture2D(uNoise, vW.xz * .0051 + vW.y * .0037).r, fine = texture2D(uNoise, vec2(vW.x + vW.z, vW.y * 1.7 + vW.x * .4) * .021).r;
    vec3 c = vC * (.72 + .56 * grain); c *= mix(1., .5 + .95 * smoothstep(.3, .7, fine), max(0., vX.x) * .75);
    if (vX.x < -.01) { float s = vW.y / 11.5 + grain * 1.5, a = fract(s * .37) + .45 * fract(s * .83); c = mix(c, vec3(.5, .16, .07) * (.8 + .5 * fine), smoothstep(.62, .72, a) * .8); c = mix(c, vec3(.95, .68, .4), (1. - smoothstep(.16, .26, a)) * .6); c *= .8 + .45 * fine; }
    vec3 light = mix(uGround, uSky, n.y * .5 + .5) + uSun * max(0., dot(n, uSunDir));
    c *= light * .3183;
    c = misty(c, vW);
    if (vX.y > .01) c += vec3(1., .72, .34) * vX.y * uLamp * (.75 + .25 * sin(vW.x * 3.1 + vW.z * 1.7));
    if (vX.y < -.01) { float flow = texture2D(uNoise, vec2(vW.x * .006 + vW.z * .006, vW.y * .0045 + uTime * .035)).r; c = mix(c, vec3(3.1, .62, .07) * (.35 + 1.5 * smoothstep(.35, .7, flow)), clamp(-vX.y, 0., 1.) * smoothstep(.12, .5, -vX.y * (.55 + flow))); }
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const VERTEX = 'attribute vec2 extra; varying vec3 vW, vC; varying vec2 vX; void main() { vW = position; vC = color; vX = extra; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
/* 轉動的葉片：pivot 軸心、spin = [轉速, 朝向, 起始角] */
const ROTOR = 'attribute vec2 extra; attribute vec3 pivot, spin; uniform float uTime; varying vec3 vW, vC; varying vec2 vX; void main() { float a = uTime * spin.x + spin.z, c = cos(a), s = sin(a); vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c); vW = pivot + vec3(q.x * cos(spin.y) + position.z * sin(spin.y), q.y, -q.x * sin(spin.y) + position.z * cos(spin.y)); vC = color; vX = extra; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }';
const PINE = 'attribute vec4 at; attribute vec2 extra; varying vec3 vW, vC; varying vec2 vX; void main() { vW = at.xyz + position * at.w; vC = color * (.8 + .4 * fract(at.x * .37)); vX = extra; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }';
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const END = `if (gl_FragColor.a > .001) { float k = gl_FragColor.a; gl_FragColor.rgb /= k;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb *= k; }`;

export class Horizon {
  constructor(world, noise) {
    const t0 = performance.now(), R = world.route, d = R.squareSize, hd = R.halfDepth ?? d / 2, seed = String(world.config.seed), random = this.random = randomGenerator(seed + ':horizon');
    this.world = world; this.level = 1; const N = this.N = noiseMaker(random() * 1e9 | 0), own = x => { (x.isMaterial ? world.ownedMaterials : world.ownedGeometry).push(x); return x; }; this.own = own;
    const group = this.group = new THREE.Group(); group.name = 'Horizon';
    this.S = clamp(.82 + d / 4200, 1, 1.45); this.y0 = R.elevation.range * .45 - 60;
    this.uniforms = { uHaze: { value: C('#c7d5c2') }, uFoot: { value: this.y0 + 34 }, uClear: { value: .00022 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: C('#fff') }, uSky: { value: C('#fff') }, uGround: { value: C('#777') }, uTime: { value: 0 }, uLamp: { value: 0 }, uNoise: { value: noise } };
    this.material = own(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, vertexColors: true, side: THREE.DoubleSide }));
    /* 外圍的底線：兩頭是半圓的長條，剛好包住地圖；每一格記住位置和往外的方向 */
    const flat = d - hd, bend = Math.PI * (hd + 900), total = 2 * bend + 4 * flat;
    this.line = Array.from({ length: COLS }, (_, i) => {
      let s = i / COLS * total;
      for (const [len, f] of [[2 * flat, t => [-flat + 2 * flat * t, hd, 0, 1]], [bend, t => { const a = Math.PI / 2 - t * Math.PI; return [flat + Math.cos(a) * hd, Math.sin(a) * hd, Math.cos(a), Math.sin(a)]; }], [2 * flat, t => [flat - 2 * flat * t, -hd, 0, -1]], [bend, t => { const a = -Math.PI / 2 - t * Math.PI; return [-flat + Math.cos(a) * hd, Math.sin(a) * hd, Math.cos(a), Math.sin(a)]; }]]) { if (s <= len || len === bend && s <= len + 1e-6) { const [x, z, nx, nz] = f(clamp(s / len, 0, 1)); return { x, z, nx, nz }; } s -= len; }
      return { x: -flat, z: hd, nx: 0, nz: 1 };
    });
    /* 每一格是什麼地景：看地圖邊緣，左右平均後才不會有一刀切開的界線 */
    const ids = this.ids = world.activeBiomes.filter(id => LAND[id]), raw = this.line.map(p => { const w = world.weightsAt(p.x * .97, p.z * .97); return ids.map(id => w[id] || 0); });
    this.weights = raw.map((_, i) => ids.map((_, b) => { let v = 0; for (let k = -7; k <= 7; k++) v += raw[(i + k + COLS) % COLS][b]; return v / 15; }));
    this.bumps = []; this.sites = {}; const top = id => Math.max(...this.weights.map(w => w[ids.indexOf(id)])); for (const id of [...ids].sort((a, b) => top(a) - top(b))) this.sites[id] = this.findSites(id);
    const parts = new Parts(), rotors = [], pines = [];
    for (const id of ids) this[id]?.(parts, rotors, this.sites[id]);
    this.buildLand(pines);
    const solid = parts.p.length ? this.add(parts.geometry(), this.material, 'HorizonLandmarks') : null; if (solid) solid.renderOrder = 4;
    if (rotors.length) this.buildRotors(rotors);
    if (pines.length) this.buildPines(pines);
    for (const m of world.group.children.filter(o => o.isMesh && !o.isInstancedMesh && o.renderOrder <= -3 && o.renderOrder >= -5 && o.material?.fog === false)) world.group.remove(m);   // 引擎原本的三圈剪影（資源仍由引擎在換賽道時釋放）
    world.group.add(group); group.updateMatrixWorld(true);
    this.info = { ms: Math.round(performance.now() - t0), ids, tris: group.children.reduce((a, o) => a + (o.geometry.index?.count || o.geometry.attributes.position.count) / 3 * (o.geometry.instanceCount && Number.isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 1), 0) };
  }
  add(geometry, material, name) { const m = new THREE.Mesh(this.own(geometry), material); m.name = name; m.renderOrder = 5; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; this.group.add(m); return m; }

  /* 某種地景的地標要放在哪一格：挑那種地景最濃的方向；地圖邊緣沒有它，就挑離它最近的一側 */
  findSites(id) {
    const b = this.ids.indexOf(id), W = this.weights, sum = W.reduce((a, w) => a + w[b], 0), used = Object.values(this.sites).map(q => q.best);
    const apart = i => { let g = COLS; for (const u of used) g = Math.min(g, Math.abs(((i - u) % COLS + COLS * 1.5) % COLS - COLS / 2)); return smoothstep(44, 84, g); };   // 兩個地標至少隔開一段
    let best = 0, top = 0;
    for (let i = 0; i < COLS; i++) { let v = 0; for (let k = -26; k <= 26; k += 2) v += W[(i + k + COLS) % COLS][b] * (1 - Math.abs(k) / 40); v *= apart(i); if (v > top) { top = v; best = i; } }
    if (top < 5) {   // 那種地景在地圖中間、邊緣看不到：挑離它最近的一側，把那一段遠景換成它的樣子
      const r = this.world.biomeReport?.regions?.find(q => q.biome === id) || {}; let near = Infinity;
      this.line.forEach((p, i) => { const k = Math.hypot(p.x - (r.x ?? 0), p.z - (r.z ?? 0)) + 9000 * (1 - apart(i)); if (k < near) { near = k; best = i; } });
      for (let k = -34; k <= 34; k++) { const w = W[(best + k + COLS) % COLS], f = smoothstep(34, 14, Math.abs(k)); w.forEach((v, j) => { w[j] = lerp(v, j === b ? 1 : 0, f); }); }
    }
    let left = 0, right = 0; while (left < COLS / 2 && W[(best - left - 1 + COLS) % COLS][b] > .5) left++; while (right < COLS / 2 && W[(best + right + 1) % COLS][b] > .5) right++;
    left = Math.max(left, 12); right = Math.max(right, 12);
    return { best, left, right, span: left + right, share: sum / COLS };
  }
  /* 地標用：col 可以是小數；rho 離地圖邊緣幾公尺 */
  spot(col, rho) {
    const i = Math.floor(col), f = col - i, a = this.line[(i % COLS + COLS) % COLS], b = this.line[((i + 1) % COLS + COLS) % COLS], nx = lerp(a.nx, b.nx, f), nz = lerp(a.nz, b.nz, f);
    return { x: lerp(a.x, b.x, f) + nx * rho, z: lerp(a.z, b.z, f) + nz * rho, nx, nz, yaw: Math.atan2(-nx, -nz), col, rho };
  }
  heightAt(col, rho, x, z) {
    const i = Math.floor(col), f = col - i, A = this.weights[(i % COLS + COLS) % COLS], B = this.weights[((i + 1) % COLS + COLS) % COLS], u = clamp(rho / 2300, 0, 1); let h = 0;
    this.ids.forEach((id, b) => { const w = lerp(A[b], B[b], f); if (w > .004) h += LAND[id].high(u, x, z, this.N) * w; });
    h *= this.S * smoothstep(-60, 190, rho) * (1 - .55 * smoothstep(2450, 3000, rho));
    for (const q of this.bumps) { const k = Math.hypot(x - q.x, z - q.z) / q.r; if (k < 2.4) h = lerp(h, q.h, Math.exp(-k * k * q.sharp)); }
    return h;
  }
  /* 把某處墊成一座小山，讓地標站得高一點；回傳山頂 */
  hill(s, h, r, sharp = 1) { this.bumps.push({ x: s.x, z: s.z, h, r, sharp }); return this.y0 + h; }

  buildLand(pines) {
    const { N, y0, ids } = this, rows = RHO.length, pos = new Float32Array(COLS * rows * 3), col = new Float32Array(COLS * rows * 3), ext = new Float32Array(COLS * rows * 2), H = new Float32Array(COLS * rows), out = C('#fff'), part = C('#fff');
    for (let i = 0; i < COLS; i++) for (let r = 0; r < rows; r++) {
      const jitter = r && r < rows - 1 ? (N.hash(i, r) - .5) * (RHO[r + 1] - RHO[r]) * .5 : 0, side = r ? (N.hash(r, i + 999) - .5) * .5 : 0, s = this.spot(i + side, RHO[r] + jitter), h = H[i * rows + r] = this.heightAt(i + side, s.rho, s.x, s.z);
      pos.set([s.x, y0 + h, s.z], (i * rows + r) * 3);
    }
    for (let i = 0; i < COLS; i++) for (let r = 0; r < rows; r++) {
      const k = i * rows + r, x = pos[k * 3], z = pos[k * 3 + 2], h = H[k], a = ((i + 1) % COLS) * rows + r, b = i * rows + Math.min(rows - 1, r + 1), g = q => Math.abs(H[q] - h) / Math.max(12, Math.hypot(pos[q * 3] - x, pos[q * 3 + 2] - z)), steep = Math.hypot(g(a), g(b)); let trees = 0; out.setRGB(0, 0, 0);
      ids.forEach((id, j) => { const w = this.weights[i][j]; if (w < .004) return; LAND[id].paint(part, h / this.S, steep, x, z, N); out.r += part.r * w; out.g += part.g * w; out.b += part.b * w; trees += LAND[id].trees(h / this.S) * w; });
      col.set([out.r, out.g, out.b], k * 3); ext[k * 2] = trees;
      // 林線：近處的山坡插一些小松樹，山的輪廓才有細節
      if (r > 3 && r < 15) for (let q = 0; q < 3; q++) if (N.hash(k * 3 + q, 77) < trees * .42) { const f = this.spot(i + N.hash(k + q, 5) - .5, RHO[r] + (N.hash(k + q, 6) - .5) * 70); if (this.bumps.some(o => Math.hypot(o.x - f.x, o.z - f.z) < o.r * .9)) continue; pines.push(f.x, y0 + this.heightAt(f.col, f.rho, f.x, f.z) - 5, f.z, 17 + 15 * N.hash(k + q, 8)); }
    }
    const P = this.own(new THREE.BufferGeometry()), attrs = { position: new THREE.BufferAttribute(pos, 3), color: new THREE.BufferAttribute(col, 3), extra: new THREE.BufferAttribute(ext, 2) }; for (const n in attrs) P.setAttribute(n, attrs[n]);
    for (let s = 0; s < SECTORS; s++) {   // 分八塊，看不到的方向不必畫
      const index = [], box = new THREE.Box3(), v = new THREE.Vector3(), from = s * COLS / SECTORS;
      for (let i = from; i < from + COLS / SECTORS; i++) for (let r = 0; r + 1 < rows; r++) { const a = i * rows + r, b = ((i + 1) % COLS) * rows + r; index.push(a, b, a + 1, b, b + 1, a + 1); }
      for (const k of index) box.expandByPoint(v.fromArray(pos, k * 3));
      const g = new THREE.BufferGeometry(); for (const n in attrs) g.setAttribute(n, attrs[n]); g.setIndex(index); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); this.add(g, this.material, 'HorizonLand');
    }
  }
  buildPines(list) {
    const src = new Parts(), dark = C('#2c5540'), light = C('#3f7350'); src.lathe(0, 0, 0, [[.34, 0, dark], [0, 1, light]], 5);
    const base = src.geometry(), material = this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: PINE, fragmentShader: FRAGMENT, vertexColors: true, side: THREE.DoubleSide })), n = list.length / 4, each = Math.ceil(n / 4), v = new THREE.Vector3(); weld(base);
    this.pines = [];
    for (let from = 0; from < n; from += each) {   // 樹是繞著地圖一路種的：照順序切成幾塊，背後的不必畫
      const at = new Float32Array(list.slice(from * 4, (from + each) * 4)), g = new THREE.InstancedBufferGeometry(), box = new THREE.Box3(); for (const k of ['position', 'color', 'extra']) g.setAttribute(k, base.attributes[k]);
      g.setIndex(base.index); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = at.length / 4;
      for (let i = 0; i < at.length; i += 4) { box.expandByPoint(v.set(at[i] - at[i + 3], at[i + 1], at[i + 2] - at[i + 3])); box.expandByPoint(v.set(at[i] + at[i + 3], at[i + 1] + at[i + 3], at[i + 2] + at[i + 3])); }
      g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); this.pines.push(this.add(g, material, 'HorizonPines'));
    }
  }
  /* list：[{ x, y, z, yaw, blades, length, wide, speed, colour, sail }] */
  buildRotors(list) {
    const src = new Parts(), pivot = [], spin = [];
    for (const q of list) {
      const from = src.p.length / 3, phase = this.random() * TAU;
      for (let b = 0; b < q.blades; b++) {
        const a = b / q.blades * TAU, c = Math.cos(a), s = Math.sin(a), P = (r, w, z = 0) => [r * c - w * s, r * s + w * c, z];
        if (q.sail) { src.quad(P(0, -1.2, 1), P(q.length, -1.2, 1), P(q.length, 1.2, 1), P(0, 1.2, 1), C('#6b4a30')); src.quad(P(q.length * .16, 1.2, .6), P(q.length, 1.2, .6), P(q.length, q.wide, .6), P(q.length * .16, q.wide, .6), q.colour); }
        else { src.quad(P(0, -q.wide * .5), P(q.length * .22, -q.wide), P(q.length, -q.wide * .12), P(q.length, q.wide * .12), q.colour); src.quad(P(0, -q.wide * .5), P(q.length, q.wide * .12), P(q.length * .22, q.wide * .55), P(0, q.wide * .5), q.colour); }
      }
      for (let k = from; k < src.p.length / 3; k++) { pivot.push(q.x, q.y, q.z); spin.push(q.speed, q.yaw, phase); }
    }
    const g = src.geometry(); g.setAttribute('pivot', new THREE.Float32BufferAttribute(pivot, 3)); g.setAttribute('spin', new THREE.Float32BufferAttribute(spin, 3));
    this.rotors = this.add(g, this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: ROTOR, fragmentShader: FRAGMENT, vertexColors: true, side: THREE.DoubleSide })), 'HorizonRotors'); this.rotors.frustumCulled = false;
  }

  /* ---------- 各地景的地標 ---------- */
  Volcano(parts, rotors, q) {
    const { N, S, random } = this, cones = [[q.best, 820, 640 * S, 640 * S, true]], side = q.right >= q.left ? 1 : -1; if (q.span > 40) cones.push([q.best + side * Math.min(30, q.span * .4), 1500, 470 * S, 520 * S, false], [q.best - side * Math.min(26, q.span * .3), 1750, 540 * S, 560 * S, false]);
    this.craters = [];
    for (const [col, rho, h, r, main] of cones) {
      const s = this.spot(col, rho), n = 72, y = this.y0 - 20, seed = random() * 99, crater = r * .115, front = Math.atan2(-s.nx, -s.nz) / TAU * n, streaks = Array.from({ length: main ? 6 : 3 }, (_, k) => ({ at: front + (k - (main ? 2.5 : 1)) * 7.2 + random() * 4, to: .12 + .6 * random(), wide: 1.1 + 1.3 * random() })), rows = [], steps = 26;
      for (let k = 0; k <= steps; k++) { const t = k / steps, rr = lerp(r, crater, Math.pow(t, .62)); rows.push([rr, h * t, C(t > .8 ? '#3a2a29' : t > .5 ? '#4b3a3a' : '#54474a').lerp(C('#6e3a2b'), .35 * N.at(k * .9, seed)), i => { let g = t > .93 ? .5 : 0; for (const e of streaks) { const a = Math.abs(((i - e.at + (N.at(t * 7, e.at) - .5) * 7) % n + n * 1.5) % n - n / 2); g = Math.max(g, (1 - smoothstep(e.wide * .3, e.wide * (1.5 - .5 * t), a)) * (.55 + .45 * t) * smoothstep(e.to, e.to + .12, t)); } return g ? -g : 0; }]); }
      rows.push([crater * .82, h - 4, C('#5b2a1d'), -1], [crater * .3, h - r * .07, C('#ff7a2a'), -1], [0, h - r * .07, C('#ff7a2a'), -1]);
      parts.lathe(s.x, y, s.z, rows, n, (i, k) => k > steps ? 1 : 1 + (N.at(i * .43 + seed, k * .13) - .5) * .34 * (1 - k / steps * .5) + ((i * 7 % 5) / 5 - .4) * .04);
      this.craters.push({ x: s.x, y: y + h, z: s.z, r: crater, main });
    }
    const add = (mesh, name, order) => { mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order; this.group.add(mesh); return mesh; };
    /* 濃煙：一團團往上翻滾、隨風飄散 */
    const puff = new THREE.InstancedBufferGeometry(), each = 20, at = [], info = [];
    puff.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); puff.setIndex([0, 1, 2, 0, 2, 3]);
    for (const c of this.craters) for (let i = 0; i < (c.main ? each : 9); i++) { at.push(c.x, c.y, c.z, c.r); info.push(i / (c.main ? each : 9), random(), c.main ? 1 : .6); }
    puff.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); puff.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 3)); puff.instanceCount = info.length / 3; this.own(puff);
    this.smoke = add(new THREE.Mesh(puff, this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, ...ADD, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 at; attribute vec3 info; uniform float uTime; varying vec2 vAt; varying vec3 vW; varying vec3 vI;
        void main() { float a = fract(uTime / 34. + info.x), k = info.z, b = info.y; vAt = position.xy; vI = vec3(a, b, k);
          vec3 p = at.xyz + vec3(pow(a, 1.6) * 520. * k + sin(b * 40. + a * 5.) * 34. * a, (pow(a, .72) * 620. - 14.) * k, pow(a, 1.5) * 160. * k + cos(b * 50. + a * 4.) * 34. * a);
          vec4 m = viewMatrix * vec4(p, 1.); float s = at.w * (.75 + 3.3 * a) * (.8 + .5 * b), t = b * 6. + a * 1.6 * (b - .5) * 4.; m.xy += mat2(cos(t), sin(t), -sin(t), cos(t)) * position.xy * s; vW = p; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform vec3 uSky, uSun; uniform sampler2D uNoise; uniform float uTime; varying vec2 vAt; varying vec3 vW, vI; ${HAZE}
        void main() { float d = length(vAt), n = texture2D(uNoise, vAt * .22 + vI.y * 7. + uTime * .004).r; float a = smoothstep(1., .25, d + (n - .5) * .9) * smoothstep(0., .06, vI.x) * (1. - smoothstep(.45, 1., vI.x)) * .8; if (a < .01) discard;
          vec3 c = mix(vec3(.12, .1, .1), vec3(.42, .38, .37), n * .8 + .25 * vAt.y) * (uSky * .3 + uSun * .12); float erupt = smoothstep(.0, .03, fract(uTime / 17.)) * (1. - smoothstep(.2, .42, fract(uTime / 17.)));
          c = misty(c, vW); c += vec3(2.2, .5, .08) * (1. - smoothstep(.0, .2, vI.x)) * (.3 + .9 * erupt) * (.6 - .4 * vAt.y);
          gl_FragColor = vec4(c * a, a); ${END} }` }))), 'VolcanoSmoke', 6);
    /* 噴發：每 17 秒一次，岩漿塊拋物線飛出來；火山口的紅光跟著變亮 */
    const K = 240, main = this.craters[0], seedOf = new Float32Array(K * 4); for (let i = 0; i < K * 4; i++) seedOf[i] = random();
    const pts = this.own(new THREE.BufferGeometry()); pts.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 3), 3)); pts.setAttribute('seed', new THREE.BufferAttribute(seedOf, 4));
    this.lava = add(new THREE.Points(pts, this.own(new THREE.ShaderMaterial({ uniforms: Object.assign(this.uniforms, { uVent: { value: new THREE.Vector4(main.x, main.y, main.z, main.r) }, uPx: { value: 800 } }), ...ADD,
      vertexShader: `attribute vec4 seed; uniform float uTime, uPx; uniform vec4 uVent; varying float vHot;
        void main() { float born = seed.x * 6.2, t = fract(uTime / 17.) * 17. - born, fall = 5.2; vHot = step(0., t) * (1. - smoothstep(fall * .55, fall, t)); float a = seed.y * 6.283, power = (.55 + .6 * seed.z) * (1. - born * .07);
          vec3 p = uVent.xyz + vec3(cos(a) * (6. + 34. * seed.w) * t, 118. * power * t - 24. * t * t, sin(a) * (6. + 34. * seed.w) * t) * (uVent.w / 74.);
          vec4 m = viewMatrix * vec4(p, 1.); gl_Position = vHot > .01 ? projectionMatrix * m : vec4(2., 2., 2., 1.); gl_PointSize = clamp((7. + 9. * seed.w) * uPx / -m.z, 1.5, 26.); }`,
      fragmentShader: 'varying float vHot; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .2, d) * vHot; gl_FragColor = vec4(mix(vec3(.95, .2, .02), vec3(1., .82, .35), a * vHot) * a, 0.); }' }))), 'VolcanoLava', 7);
    const halo = this.own(new THREE.PlaneGeometry(2, 2)); this.halo = add(new THREE.Mesh(halo, this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, ...ADD, side: THREE.DoubleSide,
      vertexShader: 'uniform vec4 uVent; varying vec2 vAt; void main() { vAt = position.xy; vec4 m = viewMatrix * vec4(uVent.xyz + vec3(0., uVent.w * .5, 0.), 1.); m.xy += position.xy * uVent.w * 5.; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float uTime; varying vec2 vAt; void main() { float f = fract(uTime / 17.), e = smoothstep(0., .03, f) * (1. - smoothstep(.2, .45, f)), d = max(0., 1. - length(vAt)); gl_FragColor = vec4(vec3(1., .3, .06) * d * d * (.2 + .75 * e), 0.); }' }))), 'VolcanoHalo', 6);
  }
  Desert(parts, rotors, q) {
    parts.kind = -1;
    const { N, S, random } = this, band = ['#cf8a55', '#d2905a', '#c98350', '#d5955f', '#cb8652', '#d08c57'].map(C);
    const rock = (s, r, h, cap) => { const rows = [], steps = Math.max(6, Math.round(h / 17)), seed = random() * 99, y = this.y0 - 10; rows.push([r * 1.75, 0, band[1]], [r * 1.25, h * .2, band[3]]); for (let k = 1; k <= steps; k++) { const t = k / steps; rows.push([r * (cap ? lerp(1.12, .93, t) + (N.at(k * 1.7, seed) - .5) * .13 : lerp(.8, .62, t) + .3 * smoothstep(.72, .9, t) * (1 - smoothstep(.95, 1, t)) + (N.at(k * .8, seed) - .5) * .35), h * (.2 + .8 * t), band[k % band.length]]); } rows.push([r * .5, h * 1.015, band[1]], [0, h * 1.02, band[1]]); parts.lathe(s.x, y + this.heightAt(s.col, s.rho, s.x, s.z) * .6, s.z, rows, cap ? 26 : 11, (i, k) => k >= rows.length - 1 ? 1 : 1 + (N.at(i * .8 + seed, k * .07) - .5) * (cap ? .62 : .34) - (cap && N.at(i * 2.3 + seed, 4) > .68 ? .09 : 0)); };
    const room = Math.min(q.span, 150), from = q.best - Math.min(q.left, room / 2), count = clamp(Math.round(room / 7), 5, 16);
    for (let i = 0; i < count; i++) { const s = this.spot(from + (i + .2 + .6 * random()) / count * room, 420 + 1300 * random()); rock(s, (70 + 90 * random()) * S, (130 + 110 * random() + s.rho * .06) * S, true); }
    for (let i = 0; i < 7; i++) { const s = this.spot(q.best - 8 + i * 1.5 + random(), 300 + 130 * random()); if (Math.abs(i - 3) > .5) rock(s, 17 + 10 * random(), (95 + 75 * random()) * S, false); }
    /* 天然石拱：路過時從拱裡看得到後面的山 */
    const s = this.spot(q.best + 11, 400), y = this.y0 + this.heightAt(s.col, s.rho, s.x, s.z) - 30, tx = -s.nz, tz = s.nx, W = 118 * S, HH = 150 * S, seg = 30, ring = 11, P = [];
    for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg, foot = Math.abs(Math.cos(a)), cx = -Math.cos(a) * W * (1 + .1 * N.at(i * .4, 9)), cy = Math.pow(Math.max(0, Math.sin(a)), .62) * HH * (1 + .16 * Math.cos(a) + .1 * N.at(i * .5, 5)), thick = (17 + (i < seg / 2 ? 34 : 20) * Math.pow(foot, 4) + 13 * N.at(i * .5, 3)) * S, row = []; for (let k = 0; k < ring; k++) { const b = k / ring * TAU, w = thick * (.8 + .42 * N.at(i * .3 + 7, (k % ring) * 1.3)), ox = Math.cos(b) * w * -Math.cos(a), oy = Math.cos(b) * w * Math.sin(a) * (1 + .25 * foot), oz = Math.sin(b) * w * .85; row.push([s.x + tx * (cx + ox) + s.nx * oz, y + cy + oy, s.z + tz * (cx + ox) + s.nz * oz]); } P.push(row); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < ring; k++) parts.quad(P[i][k], P[i][(k + 1) % ring], P[i + 1][(k + 1) % ring], P[i + 1][k], band[(i + k) % band.length]);
    parts.kind = 0;
  }
  Forest(parts, rotors, q) {
    /* 大瀑布：一面高崖，水從崖頂落下，底下有水霧 */
    const { S, N } = this, s = this.spot(q.best, 640), h = 235 * S, w = 210 * S, tx = -s.nz, tz = s.nx, y = this.y0 - 20, cliff = ['#8d9184', '#79806f', '#9ba08f', '#6d7568'].map(C), top = C('#4d7f44'), cols = 22, rows = 9, P = [];
    for (let r = 0; r <= rows; r++) { const row = []; for (let i = 0; i <= cols; i++) { const u = i / cols * 2 - 1, notch = Math.exp(-(u * u) * 60), rise = h * (1 - .42 * Math.pow(Math.abs(u), 2.2)) * (r / rows) - (r === rows ? notch * 16 : 0), out = (N.at(i * .55, r * .5) - .5) * 58 - r / rows * 26 + notch * 24; row.push([s.x + tx * u * w - s.nx * (40 - out), y + rise, s.z + tz * u * w - s.nz * (40 - out)]); } P.push(row); }
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) parts.quad(P[r][i], P[r][i + 1], P[r + 1][i + 1], P[r + 1][i], cliff[Math.floor(N.hash(i, r) * 4)]);
    for (let i = 0; i < cols; i++) { const a = P[rows][i], b = P[rows][i + 1], back = 330; parts.quad(a, b, [b[0] + s.nx * back, b[1] + 26, b[2] + s.nz * back], [a[0] + s.nx * back, a[1] + 26, a[2] + s.nz * back], top, 1); }
    this.bumps.push({ x: s.x + s.nx * 190, z: s.z + s.nz * 190, h: h * .93, r: 215 * S, sharp: 1.5 });
    const strip = (wide, lean) => { const g = new THREE.PlaneGeometry(wide, h * .97, 6, 10), a = g.attributes.position; for (let k = 0; k < a.count; k++) { const px = a.getX(k), py = a.getY(k) + h * .485, f = 1 - py / h; a.setXYZ(k, s.x + tx * px * (1 + f * .7) - s.nx * (lean + 26 * Math.pow(f, .6) + 16), y + py, s.z + tz * px * (1 + f * .7) - s.nz * (lean + 26 * Math.pow(f, .6) + 16)); } g.computeBoundingSphere(); return this.own(g); };
    this.falls = new THREE.Mesh(strip(34 * S, 44), this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, ...ADD, side: THREE.DoubleSide, vertexShader: 'varying vec2 vAt; varying vec3 vW; void main() { vAt = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime; uniform vec3 uSky, uSun; uniform sampler2D uNoise; varying vec2 vAt; varying vec3 vW; ${HAZE} void main() { float n = texture2D(uNoise, vec2(vAt.x * .42, vAt.y * .5 + uTime * .16)).r, m = texture2D(uNoise, vec2(vAt.x * 1.3 + .4, vAt.y * 1.1 + uTime * .3)).r, e = abs(vAt.x - .5) * 2.; float a = smoothstep(1., .55, e + (n - .5) * .7) * .95; if (a < .01) discard;
        vec3 c = mix(vec3(.55, .78, .9), vec3(1.05), smoothstep(.32, .62, n * .6 + m * .45)) * (uSky * .33 + uSun * .12); gl_FragColor = vec4(misty(c, vW) * a, a); ${END} }` })));
    const mist = this.own(new THREE.PlaneGeometry(2, 2)); this.mist = new THREE.Mesh(mist, this.own(new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, uAt: { value: new THREE.Vector3(s.x - s.nx * 96, this.y0 + 62, s.z - s.nz * 96) } }, ...ADD, side: THREE.DoubleSide, vertexShader: 'uniform vec3 uAt; varying vec2 vAt; void main() { vAt = position.xy; vec4 m = viewMatrix * vec4(uAt, 1.); m.xy += position.xy * vec2(120., 58.); gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform float uTime; uniform vec3 uSky, uSun; uniform sampler2D uNoise; varying vec2 vAt; void main() { float n = texture2D(uNoise, vAt * .3 + vec2(0., -uTime * .03)).r, a = smoothstep(1., .1, length(vAt) + (n - .5) * .8) * .6; if (a < .01) discard; gl_FragColor = vec4((uSky * .36 + uSun * .1) * a, a); ${END} }` })));
    for (const [m, name] of [[this.falls, 'HorizonFalls'], [this.mist, 'HorizonMist']]) { m.name = name; m.renderOrder = 6; m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); }
  }
  Hills(parts, rotors, q) {
    const { random, S } = this, room = clamp(q.span * .8, 26, 90), count = clamp(Math.round(room / 7), 5, 11), white = C('#f2f5f7');
    for (let i = 0; i < count; i++) {
      const s = this.spot(q.best + ((i + .5) / count - .5) * room + (random() - .5) * 2, 380 + 620 * random()), top = this.hill(s, (96 + s.rho * .09) * S, 120, 1.1), h = (118 + 26 * random()) * S, yaw = s.yaw + (random() - .5) * .5, f = 7;
      parts.lathe(s.x, top - 14, s.z, [[4.6, 0, white], [2.5, h, white], [0, h + 2, white]], 7); parts.box(s.x, top - 14 + h - 3, s.z, 6, 6.5, 14, yaw, white);
      rotors.push({ x: s.x + Math.sin(yaw) * f, y: top - 14 + h, z: s.z + Math.cos(yaw) * f, yaw, blades: 3, length: 58 * S, wide: 5.4, speed: .75 + .35 * random(), colour: white });
    }
  }
  Pastoral(parts, rotors, q) {
    const { random, S } = this, wall = C('#efe6d2'), brick = C('#b5654a'), cap = C('#7a3f2f'), step = clamp(q.span * .24, 8, 16);
    for (let i = -1; i <= 1; i++) {
      const s = this.spot(q.best + i * step + random() * 2, 330 + 90 * Math.abs(i) + 80 * random()), top = this.hill(s, (84 + 18 * random()) * S, 110, 1.2) - 10, h = 62 * S, yaw = s.yaw + (random() - .5) * .3;
      parts.lathe(s.x, top, s.z, [[25, 0, brick], [22, h * .22, wall], [14.5, h, cap], [15.5, h + 3, cap], [11, h + 11, cap], [0, h + 17, cap]], 10);
      parts.box(s.x + Math.sin(yaw) * 20, top, s.z + Math.cos(yaw) * 20, 7, 14, 4, yaw, cap); for (const k of [.36, .62]) parts.box(s.x + Math.sin(yaw) * (22 - k * 7.5), top + h * k, s.z + Math.cos(yaw) * (22 - k * 7.5), 5, 7, 3, yaw, C('#4a4038'), 1.2);
      rotors.push({ x: s.x + Math.sin(yaw) * 20, y: top + h + 4, z: s.z + Math.cos(yaw) * 20, yaw, blades: 4, length: 50 * S, wide: 10, speed: .55, colour: C('#f6efdf'), sail: true });
    }
    for (let i = 0; i < 9; i++) { const s = this.spot(q.best + (random() - .5) * Math.min(70, q.span), 240 + 420 * random()), y = this.y0 + this.heightAt(s.col, s.rho, s.x, s.z) - 7, yaw = random() * 3; parts.box(s.x, y, s.z, 32, 20, 20, yaw, C(i % 3 ? '#a8452f' : '#e9dfc8'), .5); parts.roof(s.x, y + 20, s.z, 36, 13, 24, yaw, C('#6f6a68')); }
  }
  Rural(parts, rotors, q) {
    /* 山城：房子沿著小丘一層層往上，山頂是教堂和鐘樓 */
    const { random, S } = this, s = this.spot(q.best, 430), top = this.hill(s, 128 * S, 190, .8), walls = ['#f3e6cb', '#e8cfa6', '#f7f0e2', '#dcb893', '#e9d6d0'].map(C), roofs = ['#b4523a', '#9f4634', '#c4664a', '#7f4a3f', '#5f6f7e'].map(C);
    const house = (x, z, y, w, h, d, yaw) => { const r = roofs[random() * roofs.length | 0]; parts.box(x, y - 16, z, w, h + 16, d, yaw, walls[random() * walls.length | 0]); parts.roof(x, y + h, z, w * 1.12, h * .62, d * 1.14, yaw, r); for (const k of [-.24, .24]) { const f = d / 2 + .35; parts.box(x + Math.cos(yaw) * k * w + Math.sin(yaw) * f, y + h * .4, z - Math.sin(yaw) * k * w + Math.cos(yaw) * f, w * .16, h * .3, .8, yaw, C('#5b5148'), 1.5); } };
    const ground = (x, z) => { const dx = x - s.x, dz = z - s.z, rho = s.rho + dx * s.nx + dz * s.nz; return this.y0 + this.heightAt(s.col, rho, x, z); };
    for (let ring = 0; ring < 5; ring++) { const n = 6 + ring * 5, r = 42 + ring * 33; for (let i = 0; i < n; i++) { const a = (i + random() * .5) / n * TAU, x = s.x + Math.cos(a) * r * 1.35 * -s.nz + Math.sin(a) * r * s.nx, z = s.z + Math.cos(a) * r * 1.35 * s.nx + Math.sin(a) * r * s.nz; if ((x - s.x) * s.nx + (z - s.z) * s.nz > 70) continue; const k = .85 + .4 * random(); house(x, z, ground(x, z), 21 * k, 15 * k, 17 * k, s.yaw + (random() - .5) * .8); } }
    const yaw = s.yaw, stone = C('#eadfc6'), slate = C('#4f6478'), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    parts.box(s.x, top - 14, s.z, 30, 44, 56, yaw, stone); parts.roof(s.x, top + 30, s.z, 60, 20, 32, yaw + Math.PI / 2, slate);
    const bx = s.x + fx * 32, bz = s.z + fz * 32; parts.box(bx, top - 14, bz, 17, 86, 17, yaw, stone); parts.lathe(bx, top + 72, bz, [[13.5, 0, slate], [7, 22, slate], [0, 52, slate]], 4, () => 1); parts.box(bx + fx * 8.8, top + 48, bz + fz * 8.8, 9, 9, .8, yaw, C('#fff6dc'), 1.8); for (const k of [-1, 1]) parts.box(s.x + rx * 15.4 * k, top + 8, s.z + rz * 15.4 * k, .8, 13, 30, yaw, C('#6d5a48'), 1.1);
  }
  Lakeside(parts, rotors, q) {
    /* 燈塔：站在岬角上，天暗時光束繞著轉 */
    const { S } = this, s = this.spot(q.best, 300), top = this.hill(s, 104 * S, 120, 1.4) - 8, h = 92 * S, white = C('#f6f3ea'), red = C('#cf3f39'), rows = [];
    for (let k = 0; k < 6; k++) { const t = k / 6; rows.push([lerp(15, 9, t), h * t, k % 2 ? red : white], [lerp(15, 9, t + 1 / 6), h * (t + 1 / 6) - .01, k % 2 ? red : white]); } rows.push([12.5, h, C('#5d6670')], [12.5, h + 2.5, C('#5d6670')], [6.5, h + 2.6, C('#fff1c4'), 2.6], [6.5, h + 13, red], [8.5, h + 13.1, red], [0, h + 22, red]);
    parts.lathe(s.x, top, s.z, rows, 12); parts.box(s.x + 24, top - 6, s.z + 8, 30, 20, 20, s.yaw, white, .3); parts.roof(s.x + 24, top + 14, s.z + 8, 34, 13, 24, s.yaw, red);
    const g = this.own(new THREE.BufferGeometry()), L = 760, p = [], uv = []; for (const k of [1, -1]) for (const [a, b] of [[0, 1], [1, 0]]) { p.push(0, 0, 0, k * L, b * 78, a * 78, k * L, -b * 78, -a * 78); uv.push(0, .5, 1, 0, 1, 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.beam = new THREE.Mesh(g, this.own(new THREE.ShaderMaterial({ uniforms: { uLamp: this.uniforms.uLamp }, ...ADD, side: THREE.DoubleSide, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vAt; uniform float uLamp; void main() { float e = 1. - abs(vAt.y - .5) * 2. / max(vAt.x, .02); gl_FragColor = vec4(vec3(1., .93, .7) * pow(1. - vAt.x, 1.5) * smoothstep(0., 1., e) * .5 * uLamp, 0.); }' })));
    this.beam.position.set(s.x, top + h + 8, s.z); this.beam.name = 'LighthouseBeam'; this.beam.renderOrder = 6; this.beam.frustumCulled = false; this.group.add(this.beam);
  }
  Snow(parts, rotors, q) {
    /* 極光：夜晚才出現的光幕，掛在雪峰上空 */
    const p = [], uv = [], index = [], n = 60;
    for (let ribbon = 0; ribbon < 3; ribbon++) { const base = p.length / 3; for (let i = 0; i <= n; i++) { const s = this.spot(q.best + (i / n - .5) * 118 + ribbon * 6, 2500 + ribbon * 420 + Math.sin(i * .21 + ribbon * 2) * 330); for (const k of [0, 1]) { p.push(s.x, this.y0 + (560 + ribbon * 120 + k * (820 + 180 * Math.sin(i * .33 + ribbon))) * this.S, s.z); uv.push(i / n + ribbon * 1.7, k); } if (i < n) { const a = base + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
    const g = this.own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    this.aurora = new THREE.Mesh(g, this.own(new THREE.ShaderMaterial({ uniforms: this.uniforms, ...ADD, side: THREE.DoubleSide, vertexShader: 'uniform float uTime; varying vec2 vAt; void main() { vAt = uv; vec3 p = position; p.y += sin(uv.x * 22. + uTime * .5) * 40.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform float uTime; uniform sampler2D uNoise; varying vec2 vAt; void main() { float u = fract(vAt.x / 1.7) * 1.7, n = texture2D(uNoise, vec2(vAt.x * .9 + uTime * .006, uTime * .004)).r, ray = texture2D(uNoise, vec2(vAt.x * 5.5 - uTime * .012, .3)).r, edge = smoothstep(0., .16, u) * smoothstep(1., .84, u); float up = smoothstep(0., .1, vAt.y) * pow(1. - vAt.y, 1.5), a = up * edge * smoothstep(.36, .68, n) * (.35 + 1.1 * ray); vec3 c = mix(vec3(.12, .95, .5), vec3(.5, .25, .95), smoothstep(.15, .8, vAt.y)); gl_FragColor = vec4(c * a * .62, 0.); }' })));
    this.aurora.name = 'Aurora'; this.aurora.renderOrder = 3; this.aurora.frustumCulled = false; this.aurora.visible = false; this.group.add(this.aurora);
  }

  /* 天色換了：燈亮多少、有沒有極光 */
  setSky(name, P) { this.uniforms.uLamp.value = P.lamp; this.uniforms.uClear.value = { day: .00016, dawn: .0004, dusk: .00026, night: .0002, rain: .00075 }[name] ?? .00025; if (this.aurora) this.aurora.visible = name === 'night'; if (this.beam) this.beam.visible = P.lamp > .3; }
  setLevel(k) { this.level = k; for (const m of this.pines || []) m.visible = k > .5; if (this.smoke) this.smoke.geometry.instanceCount = k > .5 ? Infinity : 12; }
  update(clock, level = this.level) { if (level !== this.level) this.setLevel(level); this.uniforms.uTime.value = clock % 3400; if (this.beam) this.beam.rotation.y = clock * .5; }
  /* 每畫一格之前：太陽、天光、霧色和近處的地面用同一組 */
  light(A, fog, dir, height) {
    const U = this.uniforms; U.uSunDir.value.copy(dir); U.uSun.value.copy(A.sun.color).multiplyScalar(A.sun.intensity); U.uSky.value.copy(A.hemi.color).multiplyScalar(A.hemi.intensity * 1.35); U.uGround.value.copy(A.hemi.groundColor).multiplyScalar(A.hemi.intensity * 1.1); U.uHaze.value.copy(fog); if (U.uPx) U.uPx.value = height;
  }
}
