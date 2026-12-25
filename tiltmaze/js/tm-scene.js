/* 滾球迷宮 — 3D 畫面：8 種主題、20 種球、中繼站與終點。
   座標與關卡相同（x 右、y 上、z 朝鏡頭），鏡頭固定在正上方。牆的影子只算一次，平板比較順。
   牆是沿著折線拉出來的帶子，直的、斜的、彎的都用同一套。
   貼圖由示意圖的 Blender 材質輸出（自製，見 README），模型全部用程式產生。 */
import * as THREE from 'three';
import { mergeGeometries } from '../../railway/vendor/BufferGeometryUtils.js';
import { BALL_R, HOLE_R, WALL, PORTAL_R, DECK } from './tm-levels.js?v=tm3';

const asset = p => new URL(`../assets/${p}?v=tm3`, import.meta.url).href;
export const THEMES = {
  wood: { name: '木工坊', deck: '#79c7f0', cap: 0, wallH: 0.5, abyssZ: -4, tint: '#a08874', rim: '#3b2012', edge: '#d9a441', sun: ['#ffdfb8', 3], hemi: ['#ffe9cf', '#6b4a30', 1.5], grain: 1 },
  sky: { name: '天空遺跡', deck: '#8fc4ff', cap: 0.15, wallH: 0.5, abyssZ: -9, tint: '#ffffff', rim: '#6d5c3c', edge: 0, sun: ['#fff0d2', 2.9], hemi: ['#dcecff', '#a89a78', 1.7] },
  neon: { name: '霓虹太空站', deck: '#c79bff', cap: 0.05, capColor: '#35e4ff', wallColor: '#18204a', bodyColor: '#141a33', wallH: 0.45, abyssZ: -8, tint: '#ffffff', rim: '#ff2f6d', edge: '#ff8a1f', glow: 1, sun: ['#c4d4ff', 1.5], hemi: ['#7488d8', '#30205a', 1.5] },
  candy: { name: '糖果王國', deck: '#8ff0e0', cap: 0, stripe: ['#ff3b6b', '#fffafa'], wallH: 0.5, abyssZ: -4, tint: '#f4e4ec', rim: '#7a3f22', edge: 0, sun: ['#fff4ea', 2.5], hemi: ['#fff0f6', '#d8a090', 1.7] },
  ice: { name: '冰雪世界', deck: '#ffd08a', cap: 0.15, capColor: '#ffffff', wallH: 0.5, abyssZ: -6, tint: '#c8d8ea', rim: '#1f5f96', edge: 0, sun: ['#fff6ec', 2.5], hemi: ['#e4f2ff', '#6fa4cc', 1.6], start: '#0a63d8', rough: 0.25 },
  sea: { name: '海底神殿', deck: '#ffb08c', cap: 0.08, wallH: 0.5, abyssZ: -6, tint: '#c8dcdc', rim: '#0d4a55', edge: 0, sun: ['#ffffff', 2.6], hemi: ['#e0fbff', '#4a8c90', 1.6] },
  egypt: { name: '古埃及', deck: '#7fdccb', cap: 0.09, capStripe: ['#1b4fa0', '#ffc83d'], wallH: 0.5, abyssZ: -4.5, tint: '#c8ac90', rim: '#5b3513', edge: 0, sun: ['#ffe2b0', 3], hemi: ['#fff0d0', '#a87a48', 1.4] },
  volcano: { name: '火山熔岩', deck: '#ffd06a', cap: 0.1, capGlow: 1, bodyGlow: 1, wallH: 0.5, abyssZ: -5, tint: '#ffe0d0', rim: '#ff5a14', edge: '#ff9d2e', glow: 1, sun: ['#ffe4d0', 2.7], hemi: ['#ffdcc8', '#7a3020', 1.7] }
};
export const THEME_IDS = Object.keys(THEMES);
/* 名稱、粗糙度、金屬、清漆、自發光 */
export const BALLS = [['鋼珠', .16, 1, 0, .1], ['黃金球', .2, 1, 0, .15], ['玻璃彈珠', .08, 0, 1, .1], ['水晶球', .08, 0, 1, .2], ['木球', .45, 0, .4, .05], ['籃球', .65, 0, 0, .05], ['足球', .4, 0, .3, .05], ['網球', .9, 0, 0, .05], ['棒球', .6, 0, 0, .05], ['黑八撞球', .08, 0, 1, .05],
  ['保齡球', .1, 0, 1, .15], ['地球', .45, 0, .3, .12], ['月球', .9, 0, 0, .1], ['太陽', .8, 0, 0, .9], ['西瓜', .35, 0, .4, .08], ['棒棒糖', .15, 0, 1, .1], ['雪球', .9, 0, 0, .15], ['熔岩球', .7, 0, 0, .7], ['微笑球', .25, 0, .7, .12], ['經緯球', .3, 0, .6, .1]];
export const thumb = id => asset(`thumbs/${typeof id === 'number' ? 'ball' + (id + 1) : id}.jpg`);

const loader = new THREE.TextureLoader(), texCache = new Map();
function texture(name) {
  if (!texCache.has(name)) texCache.set(name, loader.loadAsync(asset(name)).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 4; return t; }).catch(e => { texCache.delete(name); console.warn('貼圖載入失敗', name, e); return null; }));
  return texCache.get(name);
}
function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function stripes([a, b]) { const t = canvasTex(64, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b; g.fillRect(s / 2, 0, s / 2, s); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/* 只留 position、normal、uv、color，不用索引，才能全部合併成一個模型 */
function flat(geo, uv, tint = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, U = new Float32Array(n * 2), C = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [a, b] = uv ? uv(p.getX(i), p.getY(i), p.getZ(i)) : [0, 0]; U[i * 2] = a; U[i * 2 + 1] = b; }
  if (tint.isColor) for (let i = 0; i < n; i++) tint.toArray(C, i * 3); else C.fill(tint);
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', p); o.setAttribute('normal', g.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return o;
}

/* 沿著一條折線做出固定寬度的帶子（牆、壓條、深淵邊線）：兩端多出 ext，轉折處斜接 */
function outline(p, half, ext) {
  const L = [], R = [], n = p.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < n; i++) {
    const u = dir(p[Math.max(0, i - 1)], p[Math.max(1, i)]), v = dir(p[Math.min(n - 2, i)], p[Math.min(n - 1, i + 1)]), nx = -(u[1] + v[1]), ny = u[0] + v[0], l = Math.hypot(nx, ny) || 1, k = half / Math.max(.5, l / 2), e = i === 0 ? -ext : i === n - 1 ? ext : 0, x = p[i][0] + u[0] * e, y = p[i][1] + u[1] * e;
    L.push([x + nx / l * k, y + ny / l * k]); R.push([x - nx / l * k, y - ny / l * k]);
  }
  const s = new THREE.Shape(); [...R, ...L.reverse()].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s;
}
/* 拿掉幾乎在同一直線上的點：看起來一樣，平板少畫很多三角形 */
function thin(p, tol = .007) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = l < .01 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((p[i][0] - a[0]) * (b[1] - a[1]) - (p[i][1] - a[1]) * (b[0] - a[0])) / l; if (d > m) { m = d; k = i; } } return m <= tol ? [a, b] : [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)]; }
const ribbon = (p, width, z0, z1, b = .028, ext = WALL / 2) => new THREE.ExtrudeGeometry(outline(p, width / 2 - b, ext - b), { depth: z1 - z0 - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, z0 + b);
/* 沿著折線走了多遠：條紋和木紋才會順著彎道 */
function along(p) {
  const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return (x, y) => { let m = 1e9, r = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], l = S[i] - S[i - 1], ux = (p[i][0] - a[0]) / l, uy = (p[i][1] - a[1]) / l, t = (x - a[0]) * ux + (y - a[1]) * uy, c = Math.max(0, Math.min(l, t)), d = Math.hypot(x - a[0] - ux * c, y - a[1] - uy * c); if (d < m) { m = d; r = S[i - 1] + (i === 1 ? Math.min(t, l) : i === p.length - 1 ? Math.max(t, 0) : c); } } return r; };
}
/* 傳送點：同一對同顏色、同圖案（顏色分不清楚時也認得出來） */
export const PORTALS = [['#a855ff', '紫色'], ['#ff8a1f', '橘色']];

/* 這一點是不是在坡道旁邊（護欄要跟著坡度升高） */
const near2 = (K, x, y) => { let d = 1e9, e = 1e9; const c = (q, p) => p.reduce((m, v) => Math.min(m, Math.hypot(v[0] - x, v[1] - y)), q); K.ramps.forEach(r => { d = c(d, [r.c]); }); K.cells.forEach(r => { e = c(e, [r.c]); }); return d < e; };

export class View {
  constructor(canvas, { quality = 1.5 } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.maxRatio = quality; r.setPixelRatio(Math.min(devicePixelRatio || 1, quality));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1.6, 0.5, 60);
    this.sun = new THREE.DirectionalLight('#fff', 2.5); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.5); this.hemi.position.set(0, 0, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.top = 0; this.side = 0; this.low = 0;   // 上方工具列、旁邊（正＝右、負＝左）或下方搖桿要讓出的像素
    this.maze = null; this.ticket = 0; this.t = 0; this.slow = 0; this.fps = 60;
    this.scene.environment = this.makeEnv();
    this.scene.environmentIntensity = 0.35;
    this.makeBall();
  }
  /* 給金屬球、玻璃球反射用的簡單攝影棚 */
  makeEnv() {
    const s = new THREE.Scene(), box = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#7f8896'); box('#ffffff', 9, -4, 4, 6, 4, 4); box('#cfe0ff', 5, 5, -2, 5, 3, 3); box('#3a3f4a', 1, 0, 0, -6, 14, 14);
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
  }
  makeBall() {
    const g = new THREE.SphereGeometry(BALL_R, 40, 28).rotateX(Math.PI / 2);
    this.ball = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ envMapIntensity: 3 })); this.ball.rotation.set(-0.5, 0.35, 0.3);
    const radial = stops => canvasTex(128, (c, s) => { const q = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([a, b]) => q.addColorStop(a, b)); c.fillStyle = q; c.fillRect(0, 0, s, s); });
    const plane = (size, map) => new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    this.shade = plane(BALL_R * 3.1, radial([[0, 'rgba(0,0,0,.62)'], [.45, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]));
    this.halo = plane(BALL_R * 3.5, radial([[0, 'rgba(255,255,255,.9)'], [.56, 'rgba(255,255,255,.85)'], [.66, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']])); this.halo.material.opacity = .6;
    this.shade.renderOrder = 2; this.halo.renderOrder = 3;
    this.scene.add(this.shade, this.halo, this.ball); this.ball.visible = this.shade.visible = this.halo.visible = false;
  }
  async setBall(i) {
    const b = BALLS[i] || BALLS[0], map = await texture(`balls/${(BALLS[i] ? i : 0) + 1}.jpg`), m = this.ball.material;
    Object.assign(m, { map, roughness: b[1], metalness: b[2], clearcoat: b[3], clearcoatRoughness: .08, emissiveMap: map, emissiveIntensity: b[4] }); m.emissive.set('#fff'); m.needsUpdate = true;
  }
  /* 換關卡或主題：整個迷宮重建 */
  async setLevel(lv, id) {
    const my = ++this.ticket, th = THEMES[id] || THEMES.wood, has = k => `tex/${id}-${k}.jpg`;
    if (!THEMES[id]) id = 'wood';
    const [floor, wall, cap, body, abyss] = await Promise.all([texture(has('floor')), th.wallColor || th.stripe ? null : texture(has('wall')), th.cap && !th.capColor && !th.capStripe ? texture(has('cap')) : null, th.bodyColor ? null : texture(has('body')), texture(has('abyss'))]);
    if (my !== this.ticket) return false;
    this.clear();
    this.lv = lv; this.themeId = id; this.th = th;
    const G = this.maze = new THREE.Group(), ox = -lv.w / 2, oy = -lv.h / 2; G.position.set(ox, oy, 0);
    const add = (geos, mat, cast, receive) => { if (!geos.length) return null; const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat); m.castShadow = !!cast; m.receiveShadow = !!receive; m.matrixAutoUpdate = true; G.add(m); geos.forEach(g => geos.length > 1 && g.dispose()); return m; };
    const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .75, ...o }), glow = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
    // 地板：看起來是一整片，沒有格線；有洞的地方真的挖穿。側面只做看得到的（深淵邊、洞內、外圍）
    const tops = [], rims = [], edges = [], key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 200)).join()).sort().join('|');
    const pair = (p, f) => p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) f(a, b); });
    const ccw = P => P.reduce((m, a, i) => { const b = P[(i + 1) % P.length]; return m + a[0] * b[1] - a[1] * b[0]; }, 0) < 0 ? [...P].reverse() : P;
    const skirt = (cells, z1, z0, k) => {   // 一群格子的外側面（兩格共用的邊不做），加上洞的內壁
      const n = new Map(), v = [], put = (a, b) => v.push(a[0], a[1], z1, a[0], a[1], z0, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z0, b[0], b[1], z1); for (const c of cells) pair(c.poly, (a, b) => n.set(key(a, b), (n.get(key(a, b)) || 0) + 1));
      for (const c of cells) { pair(ccw(c.poly), (a, b) => { if (n.get(key(a, b)) < 2) put(a, b); }); for (const [x, y] of c.holes || []) pair(Array.from({ length: 30 }, (_, i) => [x + HOLE_R * Math.cos(-i * Math.PI / 15), y + HOLE_R * Math.sin(-i * Math.PI / 15)]), put); }
      if (!v.length) return []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return [flat(g, (X, Y, Z) => [(X + Y) / 4, Z / 4], k)];
    };
    const face = poly => new THREE.Shape(ccw(poly).map(p => new THREE.Vector2(...p)));
    for (const { poly, holes: hs } of lv.cells) {
      const s = face(poly);
      for (const [hx, hy] of hs) { const p = new THREE.Path(); p.absarc(hx, hy, HOLE_R, 0, Math.PI * 2, true); s.holes.push(p); rims.push(flat(new THREE.TorusGeometry(HOLE_R + .012, .018, 6, 36).translate(hx, hy, .004))); }
      tops.push(flat(new THREE.ShapeGeometry(s, 18), (X, Y) => [X / 6, Y / 6]));
    }
    const sides = skirt(lv.cells, 0, -1.5, .8);
    if (th.edge) for (const p of lv.lips) edges.push(flat(new THREE.ShapeGeometry(outline(p, .022, 0)).translate(0, 0, .012)));
    add(tops, std(floor, { roughness: th.rough || .75 }), false, true);
    add(sides, th.bodyGlow ? new THREE.MeshBasicMaterial({ map: body, vertexColors: true }) : std(body, th.bodyColor ? { color: th.bodyColor } : {}), false, true);
    add(rims, th.glow ? glow(th.rim, 1.25) : std(null, { color: th.rim, roughness: .5 }), false, true);
    add(edges, th.glow ? glow(th.edge, 1.2) : std(null, { color: th.edge, metalness: .6, roughness: .35 }), false, true);
    // 牆
    const walls = [], caps = [], cu = (X, Y) => [X / 4, Y / 4];
    lv.walls.map(k => ({ outer: k.outer, p: thin(k.p) })).forEach((k, i) => {
      const z1 = th.wallH + (k.outer ? .1 : 0) - i % 7 * .0012, s = th.stripe || th.capStripe || th.grain ? along(k.p) : null, [x, y] = k.p[0];   // 高度差一點點，牆頭交疊處才不會閃爍
      walls.push(flat(ribbon(k.p, WALL, k.outer ? -1.5 : -.02, z1), th.stripe ? (X, Y, Z) => [(s(X, Y) + Z) * 1.7, 0] : th.grain ? (X, Y, Z) => [(s(X, Y) + x + y) / 4, (Z + x) / 4] : (X, Y, Z) => [(X + Y * .3) / 4, (Y + Z) / 4], .9 + hash(x, y) * .16));
      if (th.cap) caps.push(flat(th.cap >= WALL ? ribbon(k.p, th.cap, z1 - .03, z1 + .06, .026, th.cap / 2) : new THREE.ShapeGeometry(outline(k.p, th.cap / 2, th.cap / 2)).translate(0, 0, z1 + .008), th.capStripe ? (X, Y) => [s(X, Y) * 1.8, 0] : cu));
    });
    add(walls, std(th.stripe ? stripes(th.stripe) : wall, { color: th.wallColor || '#fff', roughness: th.stripe || id === 'ice' ? .25 : .7 }), true, true);
    add(caps, th.capGlow ? new THREE.MeshBasicMaterial({ map: cap, toneMapped: false }) : th.capColor && th.glow ? glow(th.capColor, 1.1) : std(th.capStripe ? stripes(th.capStripe) : cap, { color: th.capColor || '#fff', roughness: .8 }), true, true);
    const deco = decorate(id, lv, th); add(deco.lit, std(null, { roughness: .45 }), false, true); add(deco.glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    // 深淵與外圍
    const am = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: abyss, color: th.tint, toneMapped: false })); am.position.set(-ox, -oy, th.abyssZ); this.abyss = am; G.add(am);
    // 立體路線：高架橋、坡道、護欄；球在橋下時整座橋變透明
    this.deckMats = []; this.deckA = 1;
    if (lv.deck) {
      const K = lv.deck, H = (x, y) => lv.onRamp(x, y) ? lv.rampAt(x, y)[0] : DECK, tops2 = [], sides2 = [], rail = [], railCap = [], solid = m => { m.transparent = false; this.deckMats.push(m); return m; }, lift = (g, k = 0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + lv.rampAt(p.getX(i), p.getY(i))[0] + k); g.computeVertexNormals(); return g; };
      K.cells.forEach(c => tops2.push(flat(new THREE.ShapeGeometry(face(c.poly)).translate(0, 0, DECK), (X, Y) => [X / 6, Y / 6], 1.12))); sides2.push(...skirt(K.cells, DECK, DECK - .1, .9));
      for (const { c, poly } of K.ramps) {   // 坡道切成細條，坡面才會平順
        const q = poly.length, P = [c, ...poly], pos = []; const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < q; i++) for (let k = 0; k < 3; k++) { const a = P[1 + i], b = P[1 + (i + 1) % q], a0 = at(c, a, k / 3), a1 = at(c, a, (k + 1) / 3), b0 = at(c, b, k / 3), b1 = at(c, b, (k + 1) / 3); for (const v of k ? [a0, a1, b1, a0, b1, b0] : [a0, a1, b1]) pos.push(v[0], v[1], 0); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); tops2.push(flat(lift(g, .004), (X, Y) => [X / 6, Y / 6], 1.04));
      }
      const fine = p => p.flatMap((a, i) => i ? [1, 2, 3, 4].map(k => [p[i - 1][0] + (a[0] - p[i - 1][0]) * k / 4, p[i - 1][1] + (a[1] - p[i - 1][1]) * k / 4]) : [a]);
      K.walls.forEach((k, i) => {
        const p = fine(k.p), s = th.stripe || th.capStripe || th.grain ? along(p) : null, g = ribbon(p, WALL * .92, -.1, .24 - i % 5 * .0012), q = g.attributes.position, M = p[p.length >> 1], slope = K.ramps.some(r => r.poly.some(v => Math.hypot(v[0] - M[0], v[1] - M[1]) < .72)) ;
        const hAt = (x, y) => slope && near2(K, x, y) ? lv.rampAt(x, y)[0] : DECK; for (let j = 0; j < q.count; j++) q.setZ(j, q.getZ(j) + hAt(q.getX(j), q.getY(j)));
        rail.push(flat(g, th.stripe ? (X, Y, Z) => [(s(X, Y) + Z) * 1.7, 0] : th.grain ? (X, Y, Z) => [s(X, Y) / 4, (Z + k.p[0][0]) / 4] : (X, Y, Z) => [(X + Y * .3) / 4, (Y + Z) / 4], 1.08));
        if (th.cap) { const w = Math.min(th.cap, WALL * .7), c = new THREE.ShapeGeometry(outline(p, w / 2, w / 2)), z = c.attributes.position; for (let j = 0; j < z.count; j++) z.setZ(j, hAt(z.getX(j), z.getY(j)) + .249); railCap.push(flat(c, th.capStripe ? (X, Y) => [s(X, Y) * 1.8, 0] : cu)); }
      });
      const up = m => { if (m) m.renderOrder = 5; return m; };
      up(add(tops2, solid(std(floor, { color: new THREE.Color(th.deck).multiplyScalar(th.glow ? 2.2 : 1.15), roughness: th.rough || .75, side: THREE.DoubleSide })), true, true));   // 橋面用不同顏色，一眼看得出是上層
      up(add(sides2, solid(th.bodyGlow ? new THREE.MeshBasicMaterial({ map: body, vertexColors: true }) : std(body, th.bodyColor ? { color: th.bodyColor } : {})), true, true));
      up(add(rail, solid(std(th.stripe ? stripes(th.stripe) : wall, { color: th.wallColor || '#fff', roughness: th.stripe || id === 'ice' ? .25 : .7 })), true, true));
      up(add(railCap, solid(th.capGlow ? new THREE.MeshBasicMaterial({ map: cap, toneMapped: false }) : th.capColor && th.glow ? glow(th.capColor, 1.1) : std(th.capStripe ? stripes(th.capStripe) : cap, { color: th.capColor || '#fff', roughness: .8 })), false, true));
      // 沒有護欄的橋邊：黃黑警示條；橋尾和坡道有箭頭
      up(add(K.open.map(o => flat(new THREE.ShapeGeometry(outline(o.p.map(([x, y]) => [x - o.d[0] * .07, y - o.d[1] * .07]), .05, -.08)).translate(0, 0, DECK + .012), (X, Y) => [(X * -o.d[1] + Y * o.d[0]) * 3, 0])), solid(new THREE.MeshBasicMaterial({ map: stripes(['#ffd21f', '#15171c']), vertexColors: true, toneMapped: false }))));
      const arrow = (x, y, dx, dy, z, tilt) => { const p = this.pad(x, y, .3, false); this.paint(p, c => { c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[44, 'rgba(12,16,28,.85)'], [24, '#ffd21f']]) { c.strokeStyle = s; c.lineWidth = w; for (const k of [70, 140]) { c.beginPath(); c.moveTo(k, 60); c.lineTo(k + 56, 128); c.lineTo(k, 196); c.stroke(); } } }); const m = p.mesh; m.rotation.z = Math.atan2(dy, dx); m.position.z = z; if (tilt) { m.updateMatrix(); m.geometry.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.geometry = m.geometry.toNonIndexed(); const q = m.geometry.attributes.position; for (let j = 0; j < q.count; j++) q.setZ(j, lv.rampAt(q.getX(j), q.getY(j))[0] + .02); } this.deckPads.push(m); m.renderOrder = 6; };
      this.deckPads = []; for (const r of K.ramps) { const [, dx, dy] = lv.rampAt(...r.c); arrow(...r.c, dx, dy, 0, true); }
      const o = K.open.find(q => q.main), m = o.p.length % 2 ? o.p[o.p.length >> 1] : [(o.p[o.p.length / 2 - 1][0] + o.p[o.p.length / 2][0]) / 2, (o.p[o.p.length / 2 - 1][1] + o.p[o.p.length / 2][1]) / 2]; arrow(m[0] - o.d[0] * .42, m[1] - o.d[1] * .42, ...o.d, DECK + .014);
    } else this.deckPads = [];
    // 電風扇：牆上的轉盤加上地面流動的風
    this.fans = lv.fans.map(f => {
      const x = f.at[0] - f.d[0] * .02, y = f.at[1] - f.d[1] * .02, z = th.wallH + .13, G2 = new THREE.Group(), box = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .1, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e8eef6', roughness: .35, metalness: .2 })), rim = new THREE.Mesh(new THREE.TorusGeometry(.25, .028, 8, 36).translate(0, 0, .06), new THREE.MeshStandardMaterial({ color: '#2f8cff', roughness: .3 })), blades = this.pad(0, 0, .23, false); box.castShadow = true;
      this.maze.remove(blades.mesh); blades.mesh.position.set(0, 0, .058); this.paint(blades, c => { c.fillStyle = '#18243a'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#8fd0ff'; for (let k = 0; k < 4; k++) { c.save(); c.translate(128, 128); c.rotate(k * Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(20, -60, 70, -110, 96, -58); c.bezierCurveTo(100, -20, 50, -8, 0, 0); c.fill(); c.restore(); } c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(128, 128, 24, 0, 7); c.fill(); });
      G2.add(box, rim, blades.mesh); G2.position.set(x, y, z); G.add(G2);
      const t = canvasTex(128, (c, s) => { c.lineCap = 'round'; for (const [Y, a, b] of [[20, 10, 70], [52, 50, 118], [84, 4, 56], [112, 60, 112]]) { const q = c.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.95)'); for (const [w, st] of [[15, 'rgba(20,50,90,.4)'], [9, q]]) { c.strokeStyle = st; c.lineWidth = w; c.beginPath(); c.moveTo(a, Y); c.lineTo(b, Y); c.stroke(); } } }); t.wrapS = THREE.RepeatWrapping;
      const L = f.len - .12, wind = new THREE.Mesh(new THREE.PlaneGeometry(L, .8), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); wind.position.set(f.at[0] + f.d[0] * (L / 2 + .06), f.at[1] + f.d[1] * (L / 2 + .06), .02); wind.rotation.z = Math.atan2(f.d[1], f.d[0]); wind.renderOrder = 1; G.add(wind);
      return { blades: blades.mesh, t };
    });
    // 傳送點
    this.ports = lv.portals.flatMap((pr, i) => pr.map(([x, y, l]) => this.portal(x, y, i, l))); this.bursts = [];
    // 起點、中繼站、終點
    this.pads = lv.stations.map(([x, y, l]) => { const p = this.pad(x, y, .37, true, l ? DECK : 0); p.key = ''; if (l) { p.mesh.renderOrder = 6; this.deckPads.push(p.mesh); p.base.renderOrder = 5; this.deckMats.push(p.base.material); } return p; });
    const st = this.pad(...lv.start, .36, false); this.paint(st, c => { c.strokeStyle = th.start || '#3ad7ff'; for (const [r, w] of [[116, 13], [88, 6]]) { c.lineWidth = w; c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } });
    this.goal = this.pad(...lv.goal, .44, false); this.goal.mesh.visible = false; this.goalT = -1;
    this.paint(this.goal, c => { c.fillStyle = '#28e07e'; c.fillRect(8, 8, 240, 240); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#f6f6f6' : '#14161a'; c.fillRect(28 + i * 50, 28 + j * 50, 50, 50); } });
    this.sun.color.set(th.sun[0]); this.sun.intensity = th.sun[1]; this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]); this.hemi.intensity = th.hemi[2];
    this.sun.position.set(-3.2, 4, 8.5); const c = this.sun.shadow.camera, R = Math.hypot(lv.w, lv.h) / 2 + .8; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 18 }); c.updateProjectionMatrix();
    this.scene.background = new THREE.Color('#0b1020'); this.scene.add(G); this.r.shadowMap.needsUpdate = true; this.w = 0;
    return true;
  }
  portal(x, y, i, l = 0) {
    const [col] = PORTALS[i % PORTALS.length], ring = this.pad(x, y, PORTAL_R + .1, false), spin = this.pad(x, y, PORTAL_R, false); spin.mesh.position.z = l ? DECK + .02 : .009; ring.mesh.position.z = l ? DECK + .015 : .007; if (l) ring.mesh.renderOrder = 6, spin.mesh.renderOrder = 7;
    this.paint(ring, c => { c.fillStyle = '#0c0a18'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 20; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 99, 0, 7); c.stroke(); });
    this.paint(spin, c => { const n = i % 2 ? 3 : 2; c.lineCap = 'round'; for (let k = 0; k < n; k++) for (const [w, s] of [[30, col], [9, '#fff']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (let t = 0; t <= 30; t++) { const a = k * Math.PI * 2 / n + t * .115, r = 12 + t * 3.1; c[t ? 'lineTo' : 'moveTo'](128 + r * Math.cos(a), 128 + r * Math.sin(a)); } c.stroke(); } });
    return { x, y, l, ring, spin, col };
  }
  /* 傳送點剛用過、還不能再用時變暗；at：鎖住的那一個（null＝都可以用） */
  lockPortal(at) { this.ports?.forEach(p => { p.off = !!at && p.x === at[0] && p.y === at[1] && p.l === (at[2] || 0); }); this.tintPorts(); }
  tintPorts() { this.ports?.forEach(p => { p.ring.mesh.material.opacity = p.spin.mesh.material.opacity = (p.off ? .35 : 1) * (p.l ? this.deckA : 1); }); }
  /* 進出傳送點時的光圈 */
  burst(x, y, i, l = 0) { if (!this.maze) return; const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), new THREE.MeshBasicMaterial({ color: PORTALS[i % PORTALS.length][0], transparent: true, depthWrite: false, toneMapped: false })); m.position.set(x, y, (l ? DECK : 0) + .07); m.renderOrder = 8; this.maze.add(m); this.bursts.push({ m, t: 0 }); }
  pad(x, y, r, base = true, z = 0) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); mesh.position.set(x, y, z + (base ? .034 : .006)); mesh.renderOrder = 1; this.maze.add(mesh);
    let foot = null; if (base) { const b = foot = new THREE.Mesh(new THREE.CylinderGeometry(r * .95, r, .03, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b2f3a', roughness: .5 })); b.position.set(x, y, z + .015); b.receiveShadow = true; this.maze.add(b); }
    return { mesh, c, map, base: foot };
  }
  paint(p, draw) { const g = p.c.getContext('2d'); g.clearRect(0, 0, 256, 256); draw(g); p.map.needsUpdate = true; }
  /* st：'on'｜'done'｜'wait'；left：還要等幾秒 */
  station(i, st, left = 0) {
    const p = this.pads?.[i], sec = Math.ceil(left), key = st + (st === 'wait' ? sec : ''); if (!p || p.key === key) return; p.key = key;
    this.paint(p, g => {
      const col = { on: '#ffc02e', done: '#2bd96b', wait: '#8a9099' }[st], disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
      disc(126, col); disc(104, '#22262f'); disc(90, col); g.fillStyle = g.strokeStyle = st === 'wait' ? '#2a2f36' : '#142030'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (st === 'done') { g.lineWidth = 22; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(86, 132); g.lineTo(116, 162); g.lineTo(172, 98); g.stroke(); }
      else { g.font = `900 ${st === 'wait' ? 104 : 140}px system-ui, sans-serif`; g.fillText(st === 'wait' ? sec : '?', 128, 136); }
      if (st === 'wait') { g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 116, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / 15); g.stroke(); }
    });
  }
  showGoal(on, now = false) { if (!this.goal) return; if (on && this.goalT < 0) this.goalT = now ? 9 : 0; if (!on) this.goalT = -1; this.goal.mesh.visible = on; }
  /* b：{ x, y, h 離下層的高度, l 樓層, z 往洞裡掉的深度, s 大小 }；dx, dy：這一格畫面移動的距離（用來滾動貼圖） */
  setBallAt(b, dx = 0, dy = 0) {
    if (!this.lv) return; const X = b.x - this.lv.w / 2, Y = b.y - this.lv.h / 2, z = b.z || 0, h = b.h || 0, g = b.l ? h : 0, s = b.s ?? 1, d = Math.hypot(dx, dy);
    this.ball.visible = s > .01; this.ball.position.set(X, Y, BALL_R + h - z); this.below = !b.l && h < .3 && !!this.lv.deck && [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([a, c]) => this.lv.onDeck(b.x + a, b.y + c)); this.ball.scale.setScalar(s); this.shade.visible = this.halo.visible = !z && s > .5;
    this.shade.position.set(X + .07, Y - .09, g + .05); this.halo.position.set(X, Y, g + .055);
    if (d > 1e-5) this.ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy / d, dx / d, 0), d / BALL_R));
  }
  /* 球滾到橋下時橋變透明，看得到球；離開後恢復 */
  fade(dt) {
    if (!this.deckMats.length) return; const to = this.below ? .32 : 1, was = this.deckA; if (was === to) return; this.deckA = to > was ? Math.min(to, was + dt * 4) : Math.max(to, was - dt * 4); const see = this.deckA < 1;
    this.deckMats.forEach(m => { if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.opacity = this.deckA; }); this.deckPads.forEach(m => { m.material.opacity = this.deckA; }); this.tintPorts();
  }
  fit() {
    const el = this.r.domElement, w = el.clientWidth, h = el.clientHeight; if (!w || !h || !this.lv || (w === this.w && h === this.hh && this.top === this.tt && this.side === this.ss && this.low === this.ll)) return;
    this.w = w; this.hh = h; this.tt = this.top; this.ss = this.side; this.ll = this.low; this.r.setSize(w, h, false);
    const c = this.cam, H = h - this.top - this.low, bw = this.lv.w + .85, bh = this.lv.h + .6, Z = Math.max(9, this.lv.w * 1.55), vis = Math.max(bh / (H / h), bw / ((w - Math.abs(this.side)) / h));   // 整個迷宮剛好放進工具列以下的範圍
    c.aspect = w / h; c.fov = 2 * Math.atan(vis / 2 / (Z - .5)) * 180 / Math.PI; c.position.set(0, 0, Z); c.lookAt(0, 0, 0); c.setViewOffset(w, h, this.side / 2, (this.low - this.top) / 2, w, h); c.updateProjectionMatrix();
    const k = (Z - this.th.abyssZ) / (Z - .5) * vis * 1.35, a = Math.max(1.6, w / h); this.abyss.scale.set(k * a, k * a / 1.6, 1);
  }
  render(dt) {
    if (!this.lv) return; this.fit(); this.t += dt;
    if (this.goalT >= 0) { this.goalT += dt; const k = Math.min(1, this.goalT / .6); this.goal.mesh.scale.setScalar((k < 1 ? k * (1 + Math.sin(k * Math.PI) * .5) : 1) + Math.sin(this.t * 4) * .035); }
    this.fans.forEach(f => { f.blades.rotation.z -= dt * 14; f.t.offset.x -= dt * 1.6; }); this.fade(dt);
    this.ports.forEach(p => { p.spin.mesh.rotation.z -= dt * (p.off ? .6 : 3); });
    this.bursts = this.bursts.filter(b => { b.t += dt; const k = b.t / .45; if (k >= 1) { this.maze.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; } b.m.scale.setScalar(.2 + k * .7); b.m.material.opacity = 1 - k; return true; });
    this.abyss.position.x = this.lv.w / 2 + Math.sin(this.t * .13) * .35; this.abyss.position.y = this.lv.h / 2 + Math.cos(this.t * .1) * .3;
    if (this.zoomBall) { const p = this.ball.position; this.cam.position.set(p.x, p.y, 9); this.cam.fov = 7; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.w = 0; }
    this.r.render(this.scene, this.cam);
    // 平板跑不動時自動降低解析度
    if (dt > 0 && dt < .5) { this.fps += (1 / dt - this.fps) * .04; if (this.fps < 38 && ++this.slow > 90) { this.slow = 0; const p = this.r.getPixelRatio(); if (p > .75) { this.r.setPixelRatio(Math.max(.75, p - .25)); this.w = 0; } } else if (this.fps >= 38) this.slow = 0; }
  }
  clear() { if (!this.maze) return; this.scene.remove(this.maze); this.maze.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) { if (m.map?.isCanvasTexture) m.map.dispose(); m.dispose(); } }); this.maze = null; }
}

/* 迷宮外圍的裝飾；顏色寫在頂點上，合併成一個模型 */
function decorate(id, lv, th) {
  const lit = [], glow = [], C = c => new THREE.Color(c), put = (g, c, x, y, z, to = lit) => to.push(flat(g.translate(x, y, z), null, C(c)));
  const cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2), ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), box = (x, y, z, a = 0) => new THREE.BoxGeometry(x, y, z).rotateZ(a), torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 36);
  const cz = th.wallH + .1, V = lv.walls.filter(k => k.outer).flatMap(k => k.p), corners = [[0, 0], [lv.w, 0], [0, lv.h], [lv.w, lv.h]].map(([x, y]) => V.reduce((m, p) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < m[0] ? [d, p] : m; }, [.75, null])[1]).filter(Boolean);
  const sides = [], clear = (x, y) => V.every(p => Math.hypot(p[0] - x, p[1] - y) > .62);   // 沿著迷宮左右兩側的外形擺，不碰到外牆
  for (const s of [-1, 1]) for (let i = 0; i < Math.floor(lv.h); i++) { const y = i + .5 + hash(i, s) * .4 - .2; let x = s < 0 ? -.42 : lv.w + .42; while (Math.abs(x - lv.w / 2) > 1 && clear(x - s * .1, y) && !lv.isFloor(x - s * .5, y)) x -= s * .1; sides.push([x + s * hash(s, i) * .25, y, i]); }
  const pal = ['#ff5d8f', '#ffd23f', '#55d6be', '#8f7bff', '#ff9248', '#6ec6ff'], coral = ['#ff6f61', '#ff9ecb', '#b06cff', '#ffb347'];
  const leaves = (x, y, z, s, c) => { for (let i = 0; i < 16; i++) { const a = i * 2.4, q = .085 * s * Math.sqrt(i); put(ball(.13 * s * (.8 + hash(i, x) * .5)), c[i % 2], x + Math.cos(a) * q, y + Math.sin(a) * q, z + .3 * s - .02 * i); } };
  if (id === 'wood') { corners.forEach(([x, y]) => put(cyl(.1, .05), '#d9a441', x, y, cz + .02)); sides.filter((_, i) => i % 2 === 0).forEach(([x, y, i]) => { const r = .3 + hash(i, x) * .1; put(torus(r * .78, r * .24), '#c28e34', x, y, -.9); for (let k = 0; k < 10; k++) put(box(.14, .11, .1, k * .628), '#d9a441', x + Math.cos(k * .628) * r * 1.06, y + Math.sin(k * .628) * r * 1.06, -.9); }); }
  if (id === 'sky') sides.filter((_, i) => i % 2 === 0).forEach(([x, y, i], k) => { put(cyl(.5, .2, 11), '#74b83f', x, y, -2); put(cyl(.25, .8, 9, .42), '#a8987c', x, y, -2.5); leaves(x, y, -1.8, .9, k % 2 ? ['#f07fa8', '#f7b1cb'] : ['#4f9d3a', '#74bb45']); });
  if (id === 'neon') { corners.forEach(([x, y]) => { put(box(.24, .24, .7), '#232c5c', x, y, .28); put(cyl(.07, .03), '#ff2f6d', x, y, .65, glow); }); sides.filter((_, i) => i % 2 === 0).forEach(([x, y], i) => { put(cyl(.36, .16), '#232c5c', x, y, -1.4); put(torus(.29, .025), i % 2 ? '#35e4ff' : '#ff2f6d', x, y, -1.3, glow); put(cyl(.1, .06), '#35e4ff', x, y, -1.3, glow); }); }
  if (id === 'candy') { corners.forEach(([x, y], i) => put(ball(.2, 3), pal[i], x, y, cz + .06)); sides.forEach(([x, y], i) => { if (i % 2) put(cyl(.34, .4, 28, .2), pal[i % 6], x, y, -1.3); else { put(ball(.3, 3), '#fff4f7', x, y, -1.3); put(torus(.2, .05), pal[i % 6], x, y, -1.08); } }); }
  if (id === 'ice') { corners.forEach(([x, y]) => put(ball(.19, 3), '#ffffff', x, y, cz)); sides.forEach(([x, y], i) => { for (let k = 0; k < 5; k++) { const a = k * 1.3 + i; put(new THREE.ConeGeometry(.13, .9, 6).rotateX(Math.PI / 2).rotateX(-Math.sin(a) * .7).rotateY(Math.cos(a) * .7), k % 2 ? '#a9dcf8' : '#d9f4ff', x + Math.cos(a) * .17, y + Math.sin(a) * .17, -1.4); } }); }
  if (id === 'sea') { corners.forEach(([x, y]) => put(ball(.17, 3), '#fff3ea', x, y, cz + .08)); sides.forEach(([x, y], i) => { for (let k = 0; k < 14; k++) { const a = k * 2.4, q = .085 * Math.sqrt(k); put(ball(.07 + hash(k, i) * .05, 1), coral[i % 4], x + Math.cos(a) * q, y + Math.sin(a) * q, -1.4 + .2 * Math.cos(q * 4)); } }); }
  if (id === 'egypt') { corners.forEach(([x, y]) => { put(box(.28, .28, .75), '#c48a4c', x, y, .3); put(new THREE.ConeGeometry(.2, .2, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), '#ffc83d', x, y, .78); }); sides.filter((_, i) => i % 2 === 0).forEach(([x, y]) => { put(new THREE.ConeGeometry(.52, .7, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), '#e0ad66', x, y, -1.2); put(new THREE.ConeGeometry(.14, .19, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), '#ffc83d', x, y, -.93); }); }
  if (id === 'volcano') { corners.forEach(([x, y]) => put(ball(.22, 0), '#3a3033', x, y, cz)); sides.forEach(([x, y], i) => { const s = .26 + hash(i, y) * .14; put(cyl(s, .6, 9, s * .5), '#3a2f31', x, y, -1.3); put(cyl(s * .38, .04), '#ff7a24', x, y, -.99, glow); }); }
  return { lit, glow };
}
