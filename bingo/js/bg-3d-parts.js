/* 賓果連線 — 3D 開獎動畫的精細零件（全部用程式產生，不是素材庫的模型）
   人物（有五官、頭髮、手指、鞋子）、看台觀眾、棕櫚樹、蕨類與草叢、平滑的觸手、燈籠、穀倉、絨毛小熊。
   大量複製的東西（觀眾、蕨類、小熊）都合併成一個網格再用 InstancedMesh 畫，數量多也只有一兩次繪製。 */
import { THREE } from './bg-3d.js?v=bg22';
import { mergeGeometries } from '../../railway/vendor/BufferGeometryUtils.js';
import { lerp, rng, mat, metal, glow, halo, rbox, sphere, capsule, cyl, lathe, mesh, group, canvasTex, eyes } from './bg-3d-kit.js?v=bg22';

const TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

/* 幾何搬移＋上頂點色，準備合併：piece(幾何, 顏色, [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
export function piece(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  geo.applyMatrix4(_m.compose(V3(...p), _q.setFromEuler(_e.set(...r)), V3(...s)));
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo.index ? geo.toNonIndexed() : geo;
}
export const merge = parts => { const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); return g; };
const tinted = (o = {}) => { const m = mat('#ffffff', o); m.vertexColors = true; return m; };

/* 沿路徑的管子：at(u) 回傳中心點、rad(u) 回傳半徑。update 可以每格重算（觸手） */
export class Tube {
  constructor(n = 24, sides = 12) {
    this.n = n; this.sides = sides;
    const g = this.geometry = new THREE.BufferGeometry(), count = (n + 1) * (sides + 1), idx = [], uv = new Float32Array(count * 2);
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) { uv.set([j / sides, i / n], (i * (sides + 1) + j) * 2); if (i < n && j < sides) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.c = Array.from({ length: n + 1 }, () => V3(0, 0, 0)); this.up = this.c.map(() => V3(0, 0, 0));   // 每一圈的中心、朝「底側」的方向（貼吸盤用）
  }
  update(at, rad, down = V3(0, -1, 0)) {
    const { n, sides, c, up } = this, T = V3(0, 0, 0), N = down.clone(), B = V3(0, 0, 0), v = V3(0, 0, 0);
    for (let i = 0; i <= n; i++) at(i / n, c[i]);
    for (let i = 0; i <= n; i++) {
      T.subVectors(c[Math.min(n, i + 1)], c[Math.max(0, i - 1)]).normalize();
      N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-6) N.set(T.y, -T.x, 0.01); N.normalize(); B.crossVectors(T, N); up[i].copy(N);
      const r = rad(i / n);
      for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, k = i * (sides + 1) + j; v.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); this.nor.setXYZ(k, v.x, v.y, v.z); this.pos.setXYZ(k, c[i].x + v.x * r, c[i].y + v.y * r, c[i].z + v.z * r); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    return this;
  }
}

/* ---------- 看台觀眾：舉著雙手的小人（腳底 y=0、高約 1.0、面向 +z） ---------- */
const SKINS = ['#f6d2b0', '#eebf95', '#d99e72', '#a8714a', '#7a4c30'];
export function crowd(parent, n, R, o = {}) {
  const shirt = merge([
    piece(lathe([[0.001, 0], [0.15, 0.01], [0.17, 0.2], [0.2, 0.44], [0.16, 0.54], [0.06, 0.58], [0.001, 0.58]], 10), '#ffffff', [0, 0, 0], [0, 0, 0], [1, 1, 0.75]),
    ...[-1, 1].map(s => piece(cyl(0.045, 0.06, 0.3, 6), '#e6e6e6', [s * 0.26, 0.6, 0.03], [0, 0, -s * 0.55]))
  ]);
  const skin = merge([
    piece(cyl(0.055, 0.06, 0.1, 7), '#e8e8e8', [0, 0.6, 0]),
    piece(sphere(0.15, 10, 8), '#ffffff', [0, 0.77, 0]),
    piece(new THREE.SphereGeometry(0.163, 10, 5, 0, TAU, 0, Math.PI * 0.52), '#3a2418', [0, 0.79, -0.015], [-0.32, 0, 0]),
    ...[-1, 1].map(s => piece(sphere(0.055, 6, 5), '#ffffff', [s * 0.345, 0.76, 0.03])),
    ...[-1, 1].map(s => piece(sphere(0.02, 5, 4), '#1a1210', [s * 0.055, 0.79, 0.138]))
  ]);
  const m = o.dark ? mat(o.dark, { r: 1, cc: 0 }) : null;
  const body = new THREE.InstancedMesh(shirt, m || tinted({ r: 0.75, cc: 0 }), n), head = new THREE.InstancedMesh(skin, m || tinted({ r: 0.6, cc: 0 }), n);
  if (!m) for (let i = 0; i < n; i++) { body.setColorAt(i, new THREE.Color().setHSL(R(), 0.62, 0.55)); head.setColorAt(i, new THREE.Color(SKINS[Math.floor(R() * SKINS.length)])); }
  body.frustumCulled = head.frustumCulled = false; parent.add(body, head);
  const s = V3(1, 1, 1), p = V3(0, 0, 0);
  return {
    set(i, x, y, z, yaw = 0, k = 1) { _m.compose(p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), s.set(k, k, k)); body.setMatrixAt(i, _m); head.setMatrixAt(i, _m); },
    done() { body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; }
  };
}

/* ---------- 卡通人物：原點在腳底、面向 +z、高約 1.9 ----------
   o：skin 膚色、suit 上衣、pants 褲子（同膚色就是光腳光腿）、shoe 鞋色或 null（赤腳）、hair 髮色或 null、mouth false＝不畫嘴、sleeve 'short' 短袖
   回傳的 legs／arms 樞紐在髖部與肩膀，手掌在手臂樞紐下方 0.55 */
export function human(o = {}) {
  const g = new THREE.Group(), sk = o.skin || '#f3c9a2';
  const skin = mat(sk, { r: 0.55, cc: 0.15 }), dark = mat(new THREE.Color(sk).multiplyScalar(0.82), { r: 0.6, cc: 0.1 }), suit = mat(o.suit || '#ffffff', { r: 0.55, cc: 0.15 }), pants = mat(o.pants || o.suit || '#30343c', { r: 0.65, cc: 0.1 });
  const bare = o.shoe === null, legM = bare ? skin : pants;
  const legs = [-1, 1].map(s => {
    const l = group(g, s * 0.115, 0.62, 0);
    mesh(lathe([[0.001, 0.06], [0.115, 0.04], [0.122, -0.04], [0.1, -0.2], [0.078, -0.3], [0.084, -0.38], [0.066, -0.5], [0.06, -0.55]], 18), legM, 0, 0, 0, l);
    if (bare) { mesh(sphere(0.075, 16, 10), skin, 0, -0.57, 0.04, l).scale.set(0.85, 0.6, 1.5); for (let j = 0; j < 4; j++) mesh(sphere(0.022, 8, 6), skin, -0.04 + j * 0.027, -0.585, 0.145 - Math.abs(j - 1) * 0.008, l); }
    else {
      const shoe = mat(o.shoe || '#22252c', { r: 0.3, cc: 0.7 });
      mesh(cyl(0.075, 0.08, 0.05, 18), pants, 0, -0.525, 0, l);
      mesh(sphere(0.09, 18, 12), shoe, 0, -0.565, 0.045, l).scale.set(0.9, 0.55, 1.55); mesh(sphere(0.07, 14, 10), shoe, 0, -0.54, -0.02, l).scale.set(1, 0.9, 1);
      mesh(rbox(0.155, 0.03, 0.29, 0.014), mat('#f2f0ea', { r: 0.7 }), 0, -0.605, 0.04, l);
    }
    return l;
  });
  const torso = group(g, 0, 0.62, 0);
  mesh(lathe([[0.001, -0.07], [0.17, -0.06], [0.215, 0.02], [0.2, 0.18], [0.212, 0.3], [0.25, 0.5], [0.262, 0.62], [0.24, 0.72], [0.16, 0.79], [0.085, 0.82], [0.001, 0.82]], 32), suit, 0, 0, 0, torso).scale.set(1.04, 1, 0.8);
  mesh(cyl(0.072, 0.085, 0.16, 18), skin, 0, 0.83, 0, torso);
  const head = group(torso, 0, 1.02, 0);
  mesh(sphere(0.23, 32, 24), skin, 0, 0, 0, head).scale.set(0.97, 1.03, 0.96);
  mesh(sphere(0.15, 24, 16), skin, 0, -0.105, 0.05, head).scale.set(1.05, 0.8, 0.98);
  mesh(sphere(0.034, 14, 10), dark, 0, -0.025, 0.228, head).scale.set(0.95, 0.9, 1.1);
  for (const s of [-1, 1]) {
    mesh(sphere(0.055, 14, 10), skin, s * 0.222, -0.005, 0, head).scale.set(0.45, 1.1, 0.8); mesh(sphere(0.03, 10, 8), dark, s * 0.24, -0.005, 0.012, head).scale.set(0.35, 1, 0.7);
    mesh(sphere(0.04, 12, 8), mat('#ff9a8a', { r: 0.8, t: 0.35 }), s * 0.128, -0.07, 0.172, head, false).scale.set(1, 0.6, 0.4);
  }
  const hair = o.hair === undefined ? '#3a2418' : o.hair, hm = mat(hair || '#3a2418', { r: 0.7, sheen: '#8a6a5a' });
  const brows = [-1, 1].map(s => { const b = mesh(capsule(0.011, 0.055, 4, 8), hm, s * 0.088, 0.128, 0.198, head, false); b.rotation.set(0, 0, Math.PI / 2 - s * 0.12); return b; });
  if (hair) {
    const cap = mesh(new THREE.SphereGeometry(0.243, 30, 14, 0, TAU, 0, Math.PI * 0.5), hm, 0, 0.02, -0.018, head); cap.rotation.x = -0.42;
    for (let i = 0; i < 6; i++) { const a = -0.75 + i * 0.3, f = mesh(sphere(0.062, 12, 8), hm, Math.sin(a) * 0.185, 0.178 - Math.abs(a) * 0.02, Math.cos(a) * 0.165, head); f.scale.set(1, 0.62, 0.72); f.rotation.y = a; }
  }
  if (o.mouth !== false) { const mo = mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 16, Math.PI * 0.8), mat('#8a3a30', { r: 0.5 }), 0, -0.088, 0.196, head, false); mo.rotation.set(-0.12, 0, Math.PI * 1.1); }
  const ey = eyes(head, { r: 0.046, gap: 0.085, y: 0.052, z: 0.19 });
  const arms = [-1, 1].map(s => {
    const a = group(torso, s * 0.285, 0.7, 0), short = o.sleeve === 'short';
    mesh(sphere(0.092, 18, 12), suit, 0, 0, 0, a);
    mesh(lathe([[0.088, 0], [0.076, -0.12], [0.064, -0.24], [0.066, -0.3], [0.058, -0.4], [0.05, -0.46]].reverse(), 16), short ? skin : suit, 0, 0, 0, a);
    if (short) mesh(cyl(0.092, 0.1, 0.15, 18), suit, 0, -0.07, 0, a); else mesh(new THREE.TorusGeometry(0.05, 0.013, 8, 18), suit, 0, -0.455, 0, a).rotation.x = Math.PI / 2;
    mesh(cyl(0.04, 0.036, 0.06, 12), skin, 0, -0.475, 0, a);
    mesh(sphere(0.055, 14, 10), skin, 0, -0.53, 0, a).scale.set(0.62, 1, 0.95);
    for (let j = 0; j < 4; j++) { const f = mesh(capsule(0.0145, 0.05, 4, 8), skin, -s * 0.012, -0.59 + Math.abs(j - 1.4) * 0.007, -0.034 + j * 0.0235, a); f.rotation.z = -s * 0.32; }
    const th = mesh(capsule(0.016, 0.04, 4, 8), skin, -s * 0.012, -0.53, 0.062, a); th.rotation.x = -0.55;
    a.rotation.z = s * 0.12; return a;
  });
  return { g, torso, head, arms, legs, ey, brows, skin, suit };
}

/* ---------- 植物 ---------- */
/* 羽狀葉：一條往外伸、尾端下垂的葉脈，兩側鋸齒狀小葉 */
function frond(len, width, rise, droop, yaw, tip = 0, N = 12) {
  const P = [], I = [], at = u => [len * (u - 0.1 * u * u), rise * u * 1.6 - droop * u * u];
  for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = at(u), w = width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.65) * (i % 2 ? 0.5 : 1), b = i % 2 ? 0 : 0.06 * len; P.push(x, y, 0, x + b, y - w * 0.45, w, x + b, y - w * 0.45, -w); }
  for (let i = 0; i < N; i++) { const a = i * 3, b = a + 3; I.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 2, b, b + 2, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.rotateZ(tip); g.rotateY(yaw); g.computeVertexNormals();
  return g;
}
const leaves = (n, f, cols) => merge(Array.from({ length: n }, (_, i) => piece(f(i), cols[i % cols.length])));
let _crown = null, _trunkT = null;
/* 棕櫚樹：彎曲、有節的樹幹＋兩層葉子＋椰子；回傳樹冠（可以搖） */
export function palm(parent, x, z, o = {}) {
  const h = o.h || 5.3, bend = o.bend ?? 0.9, s = o.s || 1, g = group(parent, x, o.y || 0, z); g.rotation.y = o.yaw || 0; g.scale.setScalar(s);
  if (!_trunkT) { _trunkT = canvasTex(64, 512, (c, w, H) => { for (let i = 0; i < 20; i++) { const gr = c.createLinearGradient(0, i * H / 20, 0, (i + 1) * H / 20); gr.addColorStop(0, '#a5784a'); gr.addColorStop(0.75, '#7d5530'); gr.addColorStop(1, '#4e321a'); c.fillStyle = gr; c.fillRect(0, i * H / 20, w, H / 20 + 1); } }); }
  const T = new Tube(40, 12).update((u, v) => v.set(bend * u * u, h * u, 0), u => (0.25 - 0.12 * u + 0.12 * Math.pow(1 - u, 8)) * (1 + 0.09 * ((u * 20) % 1)), V3(0, 0, 1));
  mesh(T.geometry, mat('#ffffff', { map: _trunkT, r: 0.9, cc: 0 }), 0, 0, 0, g);
  if (!_crown) { _crown = merge([
    leaves(9, i => frond(2.7, 0.42, 0.5, 1.75, i / 9 * TAU), ['#2f8a3a', '#3b9a40', '#287a36']),
    leaves(7, i => frond(2.1, 0.34, 1.0, 1.2, i / 7 * TAU + 0.3), ['#4aac48', '#58b850'])]); _crown.userData.keepRes = true; }
  const crown = group(g, bend, h, 0), lm = tinted({ r: 0.6, cc: 0.2, side: THREE.DoubleSide });
  mesh(_crown, lm, 0, 0, 0, crown);
  for (let i = 0; i < 4; i++) mesh(sphere(0.15, 14, 10), mat(i % 2 ? '#7a4a26' : '#8f5a30', { r: 0.75 }), Math.cos(i * 1.7) * 0.2, -0.2, Math.sin(i * 1.7) * 0.2, crown);
  return crown;
}
/* 蕨類叢、草叢（給 InstancedMesh 用）：高約 1、底部在 y=0 */
export const fernGeo = () => merge([leaves(8, i => frond(1.05, 0.17, 1.0, 1.0, i / 8 * TAU + (i % 2) * 0.2, 0, 8), ['#3f9a3a', '#4fae44', '#358a38']), leaves(5, i => frond(0.6, 0.12, 1.35, 0.7, i / 5 * TAU + 0.5, 0.35, 8), ['#6cc458'])]);
export const grassGeo = (cols = ['#3f7a34', '#4f8f3c', '#2f6a2c']) => merge(Array.from({ length: 6 }, (_, i) => { const a = i * 2.4, g = new THREE.BufferGeometry(), l = 0.75 + (i % 3) * 0.14, b = 0.22 + (i % 2) * 0.16;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, -0.035 + b * 0.3, l * 0.55, 0, 0.035 + b * 0.3, l * 0.55, 0, b, l, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(10), 2)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); g.translate(0.04, 0, 0); g.rotateY(a); g.computeVertexNormals(); return piece(g, cols[i % cols.length]); }));
export const leafMat = () => tinted({ r: 0.75, cc: 0.1, side: THREE.DoubleSide });

/* ---------- 燈籠：竹骨、上下金蓋、提繩、流蘇；半徑 r ---------- */
export function lantern(parent, x, y, z, r, color, k, cord = 2, h = 1) {
  const g = group(parent, x, y, z), gold = metal('#d9a441', 0.3);
  mesh(sphere(r, 28, 18), glow(color, k), 0, 0, 0, g, false).scale.set(1, 0.85, 1);
  const rib = mat(new THREE.Color(color).multiplyScalar(0.35), { r: 0.6 }), rg = new THREE.TorusGeometry(r * 1.004, r * 0.017, 5, 40), ribs = new THREE.InstancedMesh(rg, rib, 6);
  for (let i = 0; i < 6; i++) ribs.setMatrixAt(i, _m.compose(V3(0, 0, 0), _q.setFromEuler(_e.set(0, i * Math.PI / 6, 0)), V3(1, 0.85, 1))); g.add(ribs);
  for (const s of [-1, 1]) { mesh(cyl(r * 0.44, r * 0.5, r * 0.12, 20), gold, 0, s * r * 0.8, 0, g); mesh(cyl(r * 0.5, r * 0.44, r * 0.09, 20), gold, 0, s * r * 0.9, 0, g); }
  mesh(cyl(0.008, 0.008, cord, 4), mat('#2a1a10'), 0, r * 0.95 + cord / 2, 0, g);
  const red = mat('#d8201a', { r: 0.7 });
  mesh(sphere(r * 0.12, 12, 8), gold, 0, -r * 1.05, 0, g); mesh(cyl(r * 0.07, r * 0.16, r * 0.75, 12), red, 0, -r * 1.5, 0, g);
  const hl = halo(color, r * 5.8, h); g.add(hl);
  return { g, h: hl };
}

/* ---------- 穀倉：木板牆、斜屋瓦、白色包邊、對開大門、閣樓窗（正面朝 +z，底部 y=0，寬 w 高 3＋屋頂） ---------- */
export function barn(parent, x, z, o = {}) {
  const w = o.w || 4, d = o.d || 3.5, H = 3, g = group(parent, x, 0, z);
  const planks = canvasTex(512, 256, (c, W, Hh) => { for (let i = 0; i < 16; i++) { c.fillStyle = `hsl(${3 + (i * 7) % 4}, 62%, ${32 + (i * 13) % 9}%)`; c.fillRect(i * W / 16, 0, W / 16, Hh); c.fillStyle = 'rgba(40,0,0,.45)'; c.fillRect(i * W / 16, 0, 3, Hh); } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 200 : 0},${i % 2 ? 180 : 0},.06)`; c.fillRect((i * 97) % W, (i * 57) % Hh, 2, 20 + (i * 31) % 60); } });
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  const tiles = canvasTex(256, 256, (c, W) => { c.fillStyle = '#4a2c20'; c.fillRect(0, 0, W, W); for (let r = 0; r < 8; r++) for (let i = -1; i < 8; i++) { c.fillStyle = `hsl(${16 + (r * 5 + i * 3) % 6}, 38%, ${21 + ((r * 7 + i * 11 + 20) % 9)}%)`; c.fillRect(i * 32 + (r % 2) * 16 + 1, r * 32 + 1, 30, 29); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(4, 2);
  const wall = mat('#ffffff', { map: planks, r: 0.8, cc: 0 }), white = mat('#f4efe4', { r: 0.65 });
  // 牆身＋折線山牆
  const RP = [[-w / 2, H], [-w * 0.36, H + 1.05], [0, H + 1.75], [w * 0.36, H + 1.05], [w / 2, H]], s = new THREE.Shape(); s.moveTo(-w / 2, 0); RP.forEach(p => s.lineTo(...p)); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
  const wg = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); mesh(wg, wall, 0, 0, -d / 2, g);
  // 屋頂板：比牆多伸出一點，正面加白邊
  const roofM = mat('#ffffff', { map: tiles, r: 0.85, cc: 0 }), EX = [[-w / 2 - 0.22, H - 0.28], ...RP.slice(1, 4), [w / 2 + 0.22, H - 0.28]];
  for (let i = 0; i < 4; i++) { const [ax, ay] = EX[i], [bx, by] = EX[i + 1], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    const r = mesh(new THREE.BoxGeometry(L + 0.06, 0.09, d + 0.5), roofM, (ax + bx) / 2 - Math.sin(a) * 0.05, (ay + by) / 2 + Math.cos(a) * 0.05, 0, g); r.rotation.z = a;
    const t = mesh(rbox(L + 0.05, 0.16, 0.07, 0.02), white, (ax + bx) / 2, (ay + by) / 2, d / 2 + 0.27, g); t.rotation.z = a; }
  const F = d / 2 + 0.03;
  for (const sx of [-1, 1]) mesh(rbox(0.16, H, 0.1, 0.02), white, sx * (w / 2 - 0.06), H / 2, F, g);
  mesh(rbox(w, 0.12, 0.08, 0.02), white, 0, H, F, g);
  // 對開大門：外框＋X 形木條＋門把
  const inner = mat('#8e1f1a', { r: 0.8 }), D = 0.92, dh = 2.0;
  for (const sx of [-1, 1]) { const dr = group(g, sx * D / 2, dh / 2, F + 0.02); mesh(rbox(D - 0.03, dh, 0.06, 0.01), inner, 0, 0, 0, dr);
    for (const [px, py, pw, ph] of [[0, dh / 2 - 0.06, D - 0.03, 0.12], [0, 0, D - 0.03, 0.1], [0, -dh / 2 + 0.06, D - 0.03, 0.12], [-D / 2 + 0.07, 0, 0.11, dh], [D / 2 - 0.07, 0, 0.11, dh]]) mesh(rbox(pw, ph, 0.05, 0.012), white, px, py, 0.05, dr);
    for (const q of [-1, 1]) for (const r of [-1, 1]) { const b = mesh(rbox(0.08, 1.16, 0.035, 0.01), white, 0, q * 0.48, 0.045, dr); b.rotation.z = r * 0.72; }
    mesh(cyl(0.018, 0.018, 0.22, 8), metal('#3a3a40', 0.4), -sx * 0.33, -0.05, 0.11, dr); }
  // 閣樓窗與吊桿
  mesh(rbox(0.86, 0.86, 0.08, 0.02), white, 0, H + 0.62, F, g);
  mesh(new THREE.PlaneGeometry(0.68, 0.68), o.lit ? glow('#ffc870', 1.8) : mat('#2a1a16', { r: 0.5 }), 0, H + 0.62, F + 0.045, g, false);
  for (const v of [0, 1]) mesh(rbox(v ? 0.05 : 0.7, v ? 0.7 : 0.05, 0.03, 0.008), white, 0, H + 0.62, F + 0.06, g);
  mesh(rbox(0.12, 0.12, 0.7, 0.02), mat('#5a3a26', { r: 0.8 }), 0, H + 1.42, F + 0.3, g); mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 16), metal('#4a4a50', 0.4), 0, H + 1.27, F + 0.55, g);
  return g;
}

/* ---------- 絨毛小熊（給 InstancedMesh）：頭半徑約 0.17，含耳朵、口鼻、眼睛、小身體 ---------- */
export const bearGeo = () => merge([
  piece(sphere(0.15, 14, 10), '#ffffff', [0, 0.03, 0], [0, 0, 0], [1.06, 0.95, 0.95]),
  piece(sphere(0.12, 12, 8), '#f4f4f4', [0, -0.13, 0], [0, 0, 0], [1, 1, 0.9]),
  ...[-1, 1].flatMap(s => [piece(sphere(0.055, 8, 6), '#ffffff', [s * 0.115, 0.145, 0]), piece(sphere(0.035, 6, 5), '#ffd8dc', [s * 0.115, 0.145, 0.032]),
    piece(sphere(0.048, 8, 6), '#ffffff', [s * 0.12, -0.09, 0.05], [0, 0, s * 0.5], [0.8, 1.4, 0.8]), piece(sphere(0.018, 6, 5), '#120c0c', [s * 0.056, 0.055, 0.133])]),
  piece(sphere(0.065, 10, 8), '#fff6ea', [0, 0, 0.115], [0, 0, 0], [1.1, 0.8, 0.8]), piece(sphere(0.02, 8, 6), '#2a1614', [0, 0.02, 0.168], [0, 0, 0], [1.2, 0.8, 0.8])
]);
export const plushMat = () => { const m = tinted({ r: 0.95, cc: 0, sheen: '#ffffff' }); return m; };
/* 乾草捲：側面一圈圈的紋路 */
let _hay = null;
export function hayBale(parent, x, z, r = 0.6, len = 1.0, yaw = 0) {
  if (!_hay) { const side = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#d8b04a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.strokeStyle = `hsla(${40 + i % 9}, 65%, ${38 + (i * 7) % 34}%, .6)`; const px = (i * 53) % w, py = (i * 29) % h; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 16, py + (i % 5) - 2); c.stroke(); } c.fillStyle = 'rgba(110,70,20,.55)'; c.fillRect(0, h * 0.22, w, 3); c.fillRect(0, h * 0.76, w, 3); }),
    end = canvasTex(256, 256, (c, w) => { c.fillStyle = '#cfa540'; c.fillRect(0, 0, w, w); for (let a = 0; a < 90; a += 0.05) { const q = a * 1.45; c.strokeStyle = `hsl(${40 + (a * 20) % 8}, 60%, ${40 + ((a * 60) % 24)}%)`; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, q, a, a + 0.12); c.stroke(); } });
    const sm = mat('#ffffff', { map: side, r: 1, cc: 0 }), em = mat('#ffffff', { map: end, r: 1, cc: 0 }); _hay = () => [sm, em, em].map(m => m.clone()); }
  const b = mesh(cyl(r, r, len, 36), _hay(), x, r * 0.97, z, parent); b.rotation.set(Math.PI / 2, 0, yaw + Math.PI / 2, 'XYZ');
  return b;
}
/* ---------- 鳥巢：凹凸的編織外圈＋往外戳的稻草；R 半徑、r 粗細、s 三軸縮放 ---------- */
let _straw = null;
export function nest(parent, x, y, z, R, r, s, o = {}) {
  if (!_straw) _straw = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#9a7434'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.strokeStyle = `hsl(${36 + i % 10}, ${50 + i % 20}%, ${34 + (i * 17) % 36}%)`; c.lineWidth = 1.5 + i % 3; const px = (i * 71) % w, py = (i * 43) % h; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 30 + i % 25, py + ((i * 7) % 26) - 13); c.stroke(); } });
  _straw.wrapS = _straw.wrapT = THREE.RepeatWrapping;
  const g = group(parent, x, y, z); g.scale.set(...s);
  const map = _straw.clone(); map.repeat.set(Math.round(R * 6), 2); map.needsUpdate = true;
  const geo = new THREE.TorusGeometry(R, r, 14, 90), p = geo.attributes.position, v = V3(0, 0, 0), c0 = V3(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.y, v.x); c0.set(Math.cos(a) * R, Math.sin(a) * R, 0); const k = 1 + 0.07 * Math.sin(a * 13 + v.z * 9) + 0.05 * Math.sin(a * 29 - v.z * 14); v.sub(c0).multiplyScalar(k).add(c0); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); const ring = mesh(geo, mat(o.color || '#ffffff', { map, r: 1, cc: 0 }), 0, 0, 0, g); ring.rotation.x = Math.PI / 2;
  const n = o.n || 240, st = new THREE.InstancedMesh(cyl(0.008, 0.013, 1, 5), tinted({ r: 0.95, cc: 0 }), n), rnd = i => { const q = Math.sin(i * 127.1) * 43758.5453; return q - Math.floor(q); }, d = V3(0, 0, 0), up = V3(0, 1, 0);
  st.geometry = piece(st.geometry, '#ffffff'); st.castShadow = true;
  for (let i = 0; i < n; i++) {
    // 大致順著圓周方向、貼在外圈表面，少數往外翹
    const a = rnd(i) * TAU, b = rnd(i + 0.3) * TAU, out = 0.18 + 0.35 * rnd(i + 0.7), rr = R + Math.cos(b) * r * 1.02;
    d.set(-Math.sin(a) + Math.cos(a) * Math.cos(b) * out, Math.sin(b) * out + (rnd(i + 0.5) - 0.5) * 0.4, Math.cos(a) + Math.sin(a) * Math.cos(b) * out).normalize();
    st.setMatrixAt(i, _m.compose(V3(Math.cos(a) * rr, Math.sin(b) * r * 1.02, Math.sin(a) * rr), _q.setFromUnitVectors(up, d), V3(1.3, r * (1.1 + rnd(i + 0.9)), 1.3)));
    st.setColorAt(i, new THREE.Color().setHSL(0.105 + rnd(i + 0.2) * 0.03, 0.6, 0.38 + rnd(i + 0.4) * 0.26));
  }
  g.add(st);
  return g;
}
/* ---------- 火山：有山脊與溝紋、火山口、往下流的熔岩；底半徑 r、高 h、火山口半徑 c ---------- */
export function volcanoCone(parent, r, h, c) {
  const NA = 96, NH = 26, geo = new THREE.CylinderGeometry(c, r, h, NA, NH, true), p = geo.attributes.position, col = new Float32Array(p.count * 3), C = new THREE.Color(), lo = new THREE.Color('#6b4a38'), hi = new THREE.Color('#38262a');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), u = Math.min(1, Math.max(0, (y + h / 2) / h)), R0 = lerp(r, c, Math.pow(u, 0.62));
    const ridge = 0.075 * Math.sin(a * 9 + Math.sin(u * 5) * 0.8) + 0.045 * Math.sin(a * 21 + u * 4) + 0.02 * Math.sin(a * 43 - u * 17), f = R0 * (1 + ridge * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.08))));
    p.setXYZ(i, Math.cos(a) * f, y + (u > 0.97 ? 0.5 * Math.sin(a * 7) : 0), Math.sin(a) * f);
    C.copy(lo).lerp(hi, u).multiplyScalar(0.92 + ridge * 2.6); col.set([C.r, C.g, C.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = mesh(geo, tinted({ r: 1, cc: 0 }), 0, h / 2, 0, parent);
  [1.25, 1.75, 2.15].forEach((a, j) => { const T = new Tube(22, 8).update((u, v) => { const w = Math.max(0, 1 - u * (0.42 + j * 0.12)), R0 = lerp(r, c, Math.pow(w, 0.62)); const q = a + 0.09 * Math.sin(u * 7 + j * 2); v.set(Math.cos(q) * R0 * 1.0, w * h, Math.sin(q) * R0 * 1.0); }, u => lerp(0.55, 0.18, u) * r / 17, V3(0, 0, 1)); mesh(T.geometry, glow('#ff5a1a', 2.2), 0, 0, 0, parent, false); });
  return m;
}

/* 遊樂場背景：兩排會發光的電玩機台、霓虹燈管與地板倒影（在鏡頭散景裡，模型簡單、每種零件只畫一次） */
export function arcade(S, cols, main, o = {}) {
  const pos = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.7 + (r ? 0.85 : 0), z = (o.z ?? -3.6) - r * 2.6; if (r || Math.abs(x) > 1.2) pos.push([x, z]); }
  const im = (g, m, f) => { const q = new THREE.InstancedMesh(g, m, pos.length), M = new THREE.Matrix4(); pos.forEach((p, i) => { q.setMatrixAt(i, M.makeTranslation(p[0], 0, p[1])); if (f) q.setColorAt(i, new THREE.Color(cols[(i * 3 + 1) % cols.length]).multiplyScalar(f)); }); S.add(q); return q; };
  im(rbox(1.15, 2.1, 0.9, 0.08).translate(0, 1.05, 0), mat('#ffffff', { r: 0.35, cc: 0.8 }), 0.55); im(rbox(1.2, 0.4, 0.5, 0.1).translate(0, 2.3, 0.15), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 1.5); im(rbox(1.1, 0.12, 0.4, 0.04).translate(0, 1.0, 0.55), mat('#20222c', { r: 0.4 }));
  const scr = canvasTex(256, 256, (g, w) => { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#1a2a8a'); q.addColorStop(1, '#c83a9a'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect((i * 67) % 256, (i * 97) % 256, 4, 4); g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(80, 150, 34, 0.6, 5.7); g.lineTo(80, 150); g.fill(); g.fillStyle = '#7af0ff'; for (let i = 0; i < 4; i++) g.fillRect(130 + i * 30, 142, 14, 14); g.fillStyle = '#5aff9a'; g.fillRect(20, 210, 216, 14); });
  im(new THREE.PlaneGeometry(0.95, 0.85).translate(0, 1.58, 0.47), new THREE.MeshBasicMaterial({ map: scr }), 1.7);
  for (let i = 0; i < 3; i++) { const c = [main, cols[1 % cols.length], cols[2 % cols.length]][i], y = 3.3 + i * 0.32, t = mesh(cyl(0.035, 0.035, 15, 8), glow(c, 2.2), 0, y, (o.z ?? -3.6) - 3.6, S, false); t.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 16; i++) { const h = halo(cols[i % cols.length], 0.7 + (i % 4) * 0.25, 0.9); h.position.set(((i * 5) % 16 - 7.5) * 0.9, 2.9 + (i * 7 % 5) * 0.5, (o.z ?? -3.6) - 1 - i % 3); S.add(h); }
}

/* ---------- 月亮：有月海與隕石坑的圓盤，外面一圈柔光 ---------- */
export function moonDisc(S, x, y, z, r, o = {}) {
  const t = canvasTex(512, 512, (g, w) => {
    const c = w / 2, q = g.createRadialGradient(c * 0.82, c * 0.8, c * 0.1, c, c, c); q.addColorStop(0, '#ffffff'); q.addColorStop(0.75, '#f0ead8'); q.addColorStop(1, '#c8c0b0'); g.clearRect(0, 0, w, w); g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.clip(); g.fillStyle = q; g.fillRect(0, 0, w, w);
    for (const [px, py, pr] of [[180, 170, 74], [250, 130, 52], [330, 190, 62], [160, 280, 56], [230, 250, 40], [350, 300, 34], [110, 210, 34]]) { const m = g.createRadialGradient(px, py, 0, px, py, pr); m.addColorStop(0, 'rgba(120,124,140,.55)'); m.addColorStop(0.7, 'rgba(130,132,146,.38)'); m.addColorStop(1, 'rgba(130,132,146,0)'); g.fillStyle = m; g.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
    for (let i = 0; i < 34; i++) { const a = i * 2.4, d = c * 0.9 * Math.sqrt((i + 0.5) / 34), px = c + Math.cos(a) * d, py = c + Math.sin(a) * d, pr = 5 + (i * 7) % 15; g.fillStyle = 'rgba(110,112,126,.28)'; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, pr, 2.4, 5.2); g.stroke(); }
  });
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(o.color || '#fff6e0').multiplyScalar(o.k ?? 1.25), fog: false, depthWrite: false })); m.scale.setScalar(r * 2); m.position.set(x, y, z); m.renderOrder = -7; S.add(m);
  const h = halo(o.halo || '#bcd0ff', r * (o.hs || 6), o.hk ?? 0.42); h.position.set(x, y, z - 0.5); h.material.fog = false; h.renderOrder = -8; S.add(h); return { m, h };
}
/* ---------- 串燈：兩點之間垂下來的電線＋燈泡 ---------- */
export function bulbString(S, a, b, sag, n, cols, k = 2.4) {
  const at = u => V3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u), T = new Tube(24, 5).update((u, v) => v.copy(at(u)), () => 0.009); mesh(T.geometry, mat('#1c1a18', { r: 0.8 }), 0, 0, 0, S, false);
  return Array.from({ length: n }, (_, i) => { const p = at((i + 0.5) / n); mesh(cyl(0.018, 0.018, 0.05, 8), mat('#2a2622', { r: 0.6 }), p.x, p.y - 0.03, p.z, S, false); const m = mesh(sphere(0.042, 14, 10), glow(cols[i % cols.length], k), p.x, p.y - 0.085, p.z, S, false); m.scale.y = 1.2; return m; });
}

/* 天然岩石：把球面用幾個隨機平面削平＋細微起伏，上亮下暗；s＝大約半徑，seed 不同形狀就不同 */
export function boulder(parent, x, y, z, s, color = '#8a8478', seed = 1) {
  const R = rng('rock' + seed), g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new THREE.Vector3(), cut = Array.from({ length: 13 }, () => { const n = new THREE.Vector3(R.range(-1, 1), R.range(-0.6, 1), R.range(-1, 1)).normalize(); return [n, R.range(0.62, 0.86)]; }), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const q = v.dot(n); if (q > d) v.addScaledVector(n, d - q); } v.multiplyScalar(1 + 0.018 * Math.sin(v.x * 17 + seed) * Math.sin(v.y * 19) + 0.014 * Math.sin(v.z * 31 + v.x * 11)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = 0.62 + 0.3 * Math.max(0, N.getY(i)) + 0.12 * p.getY(i) + 0.05 * Math.sin(p.getX(i) * 23 + p.getZ(i) * 17); c[i * 3] = k * 1.04; c[i * 3 + 1] = k; c[i * 3 + 2] = k * 0.95; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const M = mat(color, { r: 0.95 }); M.vertexColors = true;
  const m = mesh(g, M, x, y, z, parent); m.scale.set(s * R.range(1.05, 1.35), s * R.range(0.7, 0.95), s * R.range(0.95, 1.2)); m.rotation.y = R.range(0, 6.28); return m;
}
