/* 滾球迷宮 — 慶祝與轉場動畫的零件：主題配色、小紙片（每個主題形狀不同）、吉祥物、球。
   材質和外框線沿用場景目前的畫風（view.kit），所以同一個動畫在 12 種主題、5 種畫風下長得不一樣。模型與圖案全部用程式產生（自製）。 */
import * as THREE from 'three';
import { mergeGeometries } from '../../railway/vendor/BufferGeometryUtils.js';
import { BALL_R } from './tm-levels.js?v=tm17';
export { THREE };
export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => clamp((t - a) / (b - a)), io = k => k * k * (3 - 2 * k), out3 = k => 1 - (1 - k) ** 3, back = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, hash = (a, b = 1) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* a 主色、b 第二色、c 亮邊、d 深色、juice 噴出來的東西、bit 小紙片形狀、pal 紙片顏色、pet 吉祥物、fly 會飛的動物、love 這個主題優先出現的轉場 */
export const LOOK = {
  wood: { a: '#e0954f', b: '#5cc0b0', c: '#ffd766', d: '#7a4a2a', juice: '#ffd9a0', bit: 'gear', pal: ['#f2b26b', '#5cc0b0', '#ffd766', '#e9795d'], pet: 'nut', fly: '啄木鳥', love: ['seesaw', 'spring', 'sling', 'cannon'] },
  sky: { a: '#8fbcff', b: '#93d465', c: '#ffe28a', d: '#4d6f9e', juice: '#ffffff', bit: 'feather', pal: ['#ffffff', '#a9c9ff', '#b9e58d', '#ffe28a'], pet: 'bird', fly: '大鳥', love: ['balloon', 'bird', 'plane', 'carpet'] },
  neon: { a: '#7d6cf0', b: '#35e4e0', c: '#ff7ac4', d: '#2c2470', juice: '#7ff6ff', bit: 'bolt', pal: ['#6ff3ee', '#ff8ac4', '#ffe98a', '#b99bff'], pet: 'robot', fly: '機械鳥', love: ['ufo', 'rocket', 'crane'] },
  candy: { a: '#ff7fa8', b: '#8fe5cf', c: '#fff3d0', d: '#a8435f', juice: '#ffd9e6', bit: 'candy', pal: ['#ff6f9c', '#ffd36a', '#8fe5cf', '#b9a2f5'], pet: 'bear', fly: '糖果鳥', love: ['spring', 'bubble', 'umbrella'] },
  ice: { a: '#8fd0f5', b: '#ffffff', c: '#ffc46b', d: '#3a76ad', juice: '#eaf8ff', bit: 'flake', pal: ['#ffffff', '#cdeaff', '#9ed2f2', '#ffd9a0'], pet: 'snow', fly: '雪鴞', love: ['bat', 'geyser', 'tornado'] },
  sea: { a: '#33b0a5', b: '#ff9f86', c: '#ffd166', d: '#17646a', juice: '#8fe6f5', bit: 'fish', pal: ['#ff9f86', '#ffd166', '#c9f5f2', '#ffb3d6'], pet: 'crab', fly: '魟魚', love: ['bubble', 'bird', 'geyser'] },
  egypt: { a: '#f0b04e', b: '#4a7fd0', c: '#ffe08a', d: '#7a4822', juice: '#fde0a0', bit: 'gem', pal: ['#ffd45c', '#4a7fd0', '#5cc9b0', '#f08a5c'], pet: 'cat', fly: '獵鷹', love: ['carpet', 'sling', 'tornado'] },
  volcano: { a: '#e2614a', b: '#ffb142', c: '#ffe07a', d: '#4a2532', juice: '#ff9a3d', bit: 'flame', pal: ['#ffd069', '#ff7a4d', '#ffa042', '#fff0b0'], pet: 'imp', fly: '火鳥', love: ['geyser', 'cannon', 'rocket'] },
  forest: { a: '#6cbf58', b: '#c98f5c', c: '#ffe1ae', d: '#4c3221', juice: '#cfeef7', bit: 'leaf', pal: ['#a5d885', '#ffb84d', '#6cbf58', '#f2695c'], pet: 'fox', fly: '貓頭鷹', love: ['bird', 'sling', 'umbrella'] },
  dino: { a: '#7cc46a', b: '#f0a45c', c: '#fff7e4', d: '#6a4f36', juice: '#cfeef7', bit: 'paw', pal: ['#7cc46a', '#ff9f7a', '#7fa8e6', '#ffd766'], pet: 'dino', fly: '翼龍', love: ['bird', 'seesaw', 'bat'] },
  desk: { a: '#5b9bee', b: '#ffcb3d', c: '#ffffff', d: '#3d4270', juice: '#8fc0ff', bit: 'pencil', pal: ['#ffcb3d', '#ff8ab0', '#6fa8f0', '#7fe0c6'], pet: 'eraser', fly: '紙鶴', love: ['plane', 'crane', 'bat'] },
  sakura: { a: '#f2705c', b: '#ffc4d6', c: '#ffe3a8', d: '#6b2a36', juice: '#cdeef5', bit: 'petal', pal: ['#ffc4d6', '#ff9dbd', '#ffe3ec', '#cfe39a'], pet: 'bunny', fly: '白鶴', love: ['umbrella', 'carpet', 'balloon'] }
};

/* ---------- 小紙片：一張圖 8 格，第 1 格是主題的形狀 ---------- */
const CELLS = ['bit', 'star', 'dot', 'ribbon', 'puff', 'ring', 'spark', 'heart'], atlases = new Map();
const DRAW = {
  gear(g) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 4 < 2 ? 50 : 37; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 0, 14, 0, 7); g.stroke(); },
  feather(g) { g.beginPath(); g.moveTo(-50, 34); g.quadraticCurveTo(-30, -44, 50, -36); g.quadraticCurveTo(36, 34, -34, 34); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-50, 40); g.quadraticCurveTo(0, 6, 36, -24); g.stroke(); },
  bolt(g) { g.beginPath(); for (const p of [[8, -54], [-34, 8], [-6, 8], [-14, 54], [34, -14], [4, -14], [22, -54]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke(); },
  candy(g) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, 0); g.lineTo(s * 56, -28); g.lineTo(s * 56, 28); g.closePath(); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(-8, 0, 24, -1, 1); g.stroke(); },
  flake(g) { g.save(); for (const [w, c] of [[22, g.strokeStyle], [10, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); g.moveTo(-15, -40); g.lineTo(0, -26); g.lineTo(15, -40); g.stroke(); } } g.restore(); },
  fish(g) { g.beginPath(); g.moveTo(20, 0); g.lineTo(54, -30); g.lineTo(54, 30); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(-10, 0, 42, 28, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(-30, -6, 6, 0, 7); g.fill(); },
  gem(g) { g.beginPath(); for (const p of [[-30, -38], [30, -38], [52, -8], [0, 48], [-52, -8]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-52, -8); g.lineTo(52, -8); g.moveTo(-18, -8); g.lineTo(0, 48); g.lineTo(18, -8); g.stroke(); },
  flame(g) { g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(46, -10, 44, 50, 0, 52); g.bezierCurveTo(-44, 50, -40, 4, -16, -14); g.bezierCurveTo(-12, -4, 0, -26, 0, -56); g.fill(); g.stroke(); },
  leaf(g) { g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(-24, -52, 52, -34); g.quadraticCurveTo(38, 46, -52, 30); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-52, 30); g.quadraticCurveTo(0, 6, 30, -18); g.stroke(); },
  paw(g) { g.beginPath(); g.moveTo(-24, 50); g.lineTo(-30, 8); g.lineTo(-54, -34); g.lineTo(-22, -14); g.lineTo(0, -56); g.lineTo(22, -14); g.lineTo(54, -34); g.lineTo(30, 8); g.lineTo(24, 50); g.closePath(); g.fill(); g.stroke(); },
  pencil(g) { g.save(); g.rotate(.7); g.beginPath(); g.rect(-15, -34, 30, 76); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-15, -34); g.lineTo(0, -62); g.lineTo(15, -34); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-15, 26); g.lineTo(15, 26); g.stroke(); g.restore(); },
  petal(g) { for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * TAU / 5); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-34, -22, -20, -58, 0, -46); g.bezierCurveTo(20, -58, 34, -22, 0, 0); g.fill(); g.stroke(); g.restore(); } },
  star(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 25 : 54; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); },
  dot(g) { g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.stroke(); },
  ribbon(g) { g.beginPath(); g.rect(-20, -50, 40, 100); g.fill(); g.stroke(); },
  puff(g) { const c = k => { for (const [x, y, r] of [[-26, 8, 26], [0, -16, 32], [28, 4, 26], [4, 22, 28]]) { g.beginPath(); g.arc(x, y, r + k, 0, 7); g.fill(); } }; const f = g.fillStyle; g.fillStyle = g.strokeStyle; c(4); g.fillStyle = f; c(-3); },
  ring(g) { g.save(); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke(); g.globalAlpha = .22; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.globalAlpha = 1; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 33, 3.5, 4.6); g.stroke(); g.restore(); },
  spark(g) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, r = i % 2 ? 13 : 58; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  heart(g) { g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-74, -4, -40, -62, 0, -26); g.bezierCurveTo(40, -62, 74, -4, 0, 50); g.fill(); g.stroke(); }
};
/* 單一圖案的圖片網址（題目卡、結算用） */
const bitUrls = new Map(); export function bitImage(kind, fill, ink) { const k = kind + fill + ink; if (!bitUrls.has(k)) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.scale(.5, .5); g.translate(64, 64); g.lineJoin = g.lineCap = 'round'; g.fillStyle = fill; g.strokeStyle = ink; g.lineWidth = 8; DRAW[kind](g); bitUrls.set(k, c.toDataURL()); } return bitUrls.get(k); }
function atlas(bit, ink, line) {
  const key = bit + ink + line; if (atlases.has(key)) return atlases.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  CELLS.forEach((n, i) => { g.save(); g.translate(i * 128 + 64, 64); g.fillStyle = '#fff'; g.strokeStyle = line ? ink : 'rgba(60,40,60,.35)'; g.lineWidth = line ? 5 + 3 * line : 4; DRAW[n === 'bit' ? bit : n](g); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; atlases.set(key, t); return t;
}
/* 紙片、煙、火花、水滴：全部在一個模型裡，每格只改位置，一次畫完 */
export class Bits {
  constructor(kit, look, max = 240) {
    const n = this.max = max, g = this.g = new THREE.BufferGeometry(), idx = [], at = (k, c) => new THREE.BufferAttribute(new Float32Array(n * 4 * c), c).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(idx); g.setAttribute('position', at(0, 3)); g.setAttribute('color', at(1, 4)); g.setAttribute('uv', at(2, 2));
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: atlas(look.bit, kit.ink0, kit.outline), vertexColors: true, transparent: true, depthWrite: false })); this.m.frustumCulled = false; this.m.renderOrder = 30; this.list = []; this.cols = new Map(); this.kit = kit; this.write();
  }
  col(c) { if (!this.cols.has(c)) this.cols.set(c, new THREE.Color(this.kit.tone(c))); return this.cols.get(c); }
  /* 一片：x y z 位置、vx vy vz 速度、g 往下（遠離鏡頭）的重力、life 秒數、size、grow 每秒變大、drag 減速、vr 旋轉、flip 翻面速度、kind 形狀、col 顏色 */
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ x: 0, y: 0, z: 1, vx: 0, vy: 0, vz: 0, g: 0, life: 1, size: .1, grow: 0, drag: 0, r: Math.random() * TAU, vr: (Math.random() - .5) * 6, flip: 0, kind: 'bit', col: '#ffffff', a: 1, t: 0, ...o }); }
  update(dt) { for (const p of this.list) { p.t += dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz = p.vz * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(.08, p.z + p.vz * dt); p.r += p.vr * dt; p.size = Math.max(0, p.size + p.grow * dt); } this.list = this.list.filter(p => p.t < p.life); this.write(); }
  write() {
    const P = this.g.attributes.position, C = this.g.attributes.color, U = this.g.attributes.uv, p = P.array, c = C.array, u = U.array, n = this.list.length;
    for (let i = 0; i < n; i++) {
      const q = this.list[i], k = q.t / q.life, al = q.a * Math.min(1, (1 - k) * 3.2), s = q.size * Math.min(1, q.t * 14 + .25), ca = Math.cos(q.r) * s, sa = Math.sin(q.r) * s, f = q.flip ? Math.cos(q.t * q.flip + i) : 1, col = this.col(q.col), e = CELLS.indexOf(q.kind) / 8;
      for (let j = 0; j < 4; j++) { const X = j === 0 || j === 3 ? -1 : 1, Y = (j < 2 ? -1 : 1) * f, a = (i * 4 + j) * 3, b = (i * 4 + j) * 4, d = (i * 4 + j) * 2; p[a] = q.x + X * ca - Y * sa; p[a + 1] = q.y + X * sa + Y * ca; p[a + 2] = q.z; c[b] = col.r; c[b + 1] = col.g; c[b + 2] = col.b; c[b + 3] = al; u[d] = e + (X > 0 ? .123 : .002); u[d + 1] = j < 2 ? .02 : .98; }
    }
    this.g.setDrawRange(0, n * 6); P.needsUpdate = C.needsUpdate = U.needsUpdate = true;
  }
}

/* ---------- 模型零件 ---------- */
const cyl = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2), egg = (x, y, z, n = 16) => new THREE.SphereGeometry(1, n, Math.round(n * .7)).rotateX(Math.PI / 2).scale(x, y, z), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), torus = (r, t, arc = TAU, n = 28) => new THREE.TorusGeometry(r, t, 8, n, arc), cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n).rotateX(Math.PI / 2);
export const G3 = { cyl, egg, box, torus, cone, ball: (r, n = 16) => egg(r, r, r, n), plate: (pts, d = .03) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); } };
/* 一個動畫用到的東西都掛在 root 底下，播完一次丟掉 */
export class Stage {
  constructor(view) { this.view = view; this.kit = view.kit; this.look = LOOK[view.kit.id] || LOOK.wood; this.root = new THREE.Group(); view.scene.add(this.root); this.bits = new Bits(this.kit, this.look); this.root.add(this.bits.m); }
  /* 做一個零件：fn(put, glow)；put(形狀, 顏色, x, y, z, 外框線粗細) */
  part(fn, to = this.root) {
    const { flat, lam, ink, tone, map, outline, real } = this.kit, body = [], hull = [], lit = [], G = new THREE.Group(), uv = (X, Y, Z) => [(X + Z * .3) / 2, (Y + Z) / 2], C = c => new THREE.Color(tone(c));
    const put = (g, c, x = 0, y = 0, z = 0, line = .026) => { line *= outline; if (line) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), m = g.boundingBox.getCenter(new THREE.Vector3()), k = v => 1 + line * 2 / Math.max(.03, v); hull.push(flat(g.clone().translate(-m.x, -m.y, -m.z).scale(k(s.x), k(s.y), k(s.z)).translate(m.x + x, m.y + y, m.z + z))); } body.push(flat(g.translate(x, y, z), uv, C(c))); };
    fn(put, (g, c, x = 0, y = 0, z = 0) => lit.push(flat(g.translate(x, y, z), null, C(c)))); const add = (a, m) => { if (a.length) G.add(new THREE.Mesh(a.length > 1 ? mergeGeometries(a) : a[0], m)); };
    add(body, lam(map, real ? { roughness: .45, side: THREE.DoubleSide } : { side: THREE.DoubleSide })); add(hull, ink({ side: THREE.BackSide })); add(lit, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); to.add(G); return G;
  }
  /* 平面圖（光芒、泡泡、地毯）：draw(畫布, 大小) */
  decal(w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, o.nx || 1, o.ny || 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = o.order || 20; this.root.add(m); return m; }
  col(c) { return this.kit.tone(c); }
  /* 一群往外飛的紙片 */
  burst(x, y, z, n, o = {}) { const { speed = 2, up = 1, spread = TAU, ang = 0, col, cols = this.look.pal, ...r } = o; for (let i = 0; i < n; i++) { const a = ang + (spread >= TAU ? i / n * TAU + Math.random() * .3 : (Math.random() - .5) * spread), v = speed * (.55 + Math.random() * .6); this.bits.add({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up * (.4 + Math.random() * .8), col: col || cols[i % cols.length], drag: 1.2, life: .9 + Math.random() * .5, size: .13, ...r }); } }
  puffs(x, y, z, n, o = {}) { this.burst(x, y, z, n, { kind: 'puff', cols: ['#ffffff', this.look.juice], speed: .9, up: .5, size: .12, grow: .35, life: .6, drag: 2.5, ...o }); }
  /* 球：世界座標，z＝離地高度 */
  ball(x, y, z = 0, s = 1) { const V = this.view, b = V.ball; b.visible = s > .01; b.position.set(x, y, BALL_R + z); b.scale.setScalar(Math.max(.001, s)); V.halo.visible = false; V.shade.visible = z < 6 && s > .05; V.shade.position.set(x + BALL_R * .3 + z * .1, y - BALL_R * .36 - z * .12, .05); V.shade.scale.setScalar(1 + z * .35); V.shade.material.opacity = .9 / (1 + z * 1.1); }
  roll(dx, dy) { const d = Math.hypot(dx, dy); if (d > 1e-5) this.view.ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy / d, dx / d, 0), d / BALL_R)); }
  end() { this.view.scene.remove(this.root); this.root.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) { if (m.map?.isCanvasTexture && m !== this.bits.m.material) m.map.dispose(); m.dispose(); } }); this.view.shade.scale.setScalar(1); }
}

/* 吉祥物：臉朝上的小玩偶（俯視時看得到臉），每個主題一種 */
const PETS = {
  nut: ['#e8b272', p => { p(cyl(.27, .1), '#d9534a', 0, .2, .14); p(cyl(.17, .24, 18, .14), '#d9534a', 0, .27, .16); p(cyl(.285, .05), '#ffd766', 0, .16, .16); }],
  bird: ['#8fc4ff', p => { for (const s of [-1, 1]) p(egg(.1, .2, .07), '#6aa4ec', s * .33, -.04, .06); p(cone(.07, .14, 4), '#ffb03d', 0, -.06, .34); p(egg(.05, .12, .04), '#ffe28a', 0, .36, .1); }],
  robot: ['#a9b4ff', p => { p(box(.5, .34, .1), '#4b46a8', 0, .03, .22); for (const s of [-1, 1]) { p(cyl(.07, .08), '#35e4e0', s * .33, .02, .1); } p(cyl(.02, .02).scale(1, 1, 1), '#ffffff', 0, .34, .1); p(egg(.06, .06, .06), '#ff8ac4', 0, .4, .1); }, '#6ff3ee'],
  bear: ['#ffb3cc', p => { for (const s of [-1, 1]) { p(egg(.12, .12, .1), '#ff8fb4', s * .22, .24, .06); p(egg(.06, .06, .05), '#fff3d0', s * .22, .24, .14, .01); } p(egg(.12, .09, .07), '#fff3d0', 0, -.07, .25, .014); }],
  snow: ['#ffffff', p => { p(cone(.05, .2, 8), '#ff9a3d', 0, -.03, .38); p(torus(.27, .05), '#e2574c', 0, -.05, .04); p(cyl(.24, .05), '#3a4a6a', 0, .23, .12); p(cyl(.16, .2), '#3a4a6a', 0, .3, .14); }],
  crab: ['#ff8a72', p => { for (const s of [-1, 1]) { p(egg(.12, .1, .08), '#ff6f58', s * .38, .17, .06); p(cone(.06, .12, 6), '#ff6f58', s * .42, .29, .06); for (const k of [-1, 0, 1]) p(egg(.1, .025, .03), '#e2574c', s * .32, -.12 + k * .08, .02, .012); } }],
  cat: ['#f4c069', p => { for (const s of [-1, 1]) p(G3.plate([[s * .28, .1], [s * .25, .42], [s * .06, .24]], .08), '#f0a23c', 0, 0, .08); p(G3.plate([[-.16, .3], [.16, .3], [0, .12]], .05), '#4a7fd0', 0, 0, .24, .014); }],
  imp: ['#ff7a4d', p => { for (const [x, h] of [[-.14, .34], [0, .46], [.14, .36]]) p(G3.plate([[x - .1, .12], [x, h], [x + .1, .12]], .08), x ? '#ffb142' : '#ffe07a', 0, 0, .1); }],
  fox: ['#f29a4a', p => { for (const s of [-1, 1]) { p(G3.plate([[s * .29, .08], [s * .27, .42], [s * .06, .24]], .08), '#d9782e', 0, 0, .08); p(egg(.12, .1, .05), '#fff3dc', s * .11, -.09, .23, .008); } p(egg(.04, .035, .03), '#4c3221', 0, -.05, .33, .008); }],
  dino: ['#7cc46a', p => { for (let i = 0; i < 5; i++) { const a = .5 + i * .535; p(G3.plate([[Math.cos(a - .2) * .26, Math.sin(a - .2) * .26], [Math.cos(a) * .44, Math.sin(a) * .44], [Math.cos(a + .2) * .26, Math.sin(a + .2) * .26]], .07), '#ff9f5c', 0, 0, .06); } for (const s of [-1, 1]) p(egg(.02, .02, .02), '#3f6b35', s * .05, -.02, .31, 0); }],
  eraser: ['#ffffff', p => { p(box(.62, .3, .3), '#5b9bee', 0, -.2, .1); p(box(.64, .05, .31), '#ffffff', 0, -.16, .1, 0); }],
  bunny: ['#ffffff', p => { for (const s of [-1, 1]) { p(egg(.08, .24, .07), '#ffffff', s * .12, .38, .08); p(egg(.04, .16, .04), '#ffb3cc', s * .12, .38, .13, 0); } p(egg(.035, .03, .03), '#ff8fb4', 0, -.02, .33, .006); }]
};
export function pet(S, to, id = S.look.pet) {
  const [body, extra, eye = '#33243c'] = PETS[id];
  return S.part((p, glow) => {
    for (const s of [-1, 1]) p(egg(.09, .06, .06), body, s * .13, -.29, .02); id === 'eraser' || id === 'robot' ? p(new THREE.BoxGeometry(.58, .5, .4), body, 0, 0, .06) : p(egg(.3, .28, .28, 22), body, 0, 0, .06); extra(p, glow);
    for (const s of [-1, 1]) { glow(egg(.045, .06, .03, 10), eye, s * .11, .06, .315); glow(egg(.016, .018, .01, 6), '#ffffff', s * .11 + .014, .085, .345); glow(egg(.045, .028, .01, 8), '#ff9db0', s * .19, -.035, .26); } glow(torus(.045, .011, Math.PI, 10).rotateZ(Math.PI), eye, 0, -.05, .335);
  }, to);
}
