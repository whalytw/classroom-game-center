/* 田園地圖的立體畫面：地形、植物、房屋、遠景、燈光。只負責看得到的東西，碰撞在 ch-physics.js */
import * as THREE from 'three';
import { GLTFLoader } from '../../railway/vendor/GLTFLoader.js';
import { mergeGeometries } from '../../railway/vendor/BufferGeometryUtils.js';
import { HAY, WATER, liftAt, coins } from './ch-map.js?v=ch3';
import { topAt } from './ch-physics.js?v=ch3';
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const loader = new GLTFLoader(), cache = new Map();
export const gltf = f => { if (!cache.has(f)) cache.set(f, loader.loadAsync(`assets/${f}.glb`)); return cache.get(f); };
export const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
/* 平板用較省的材質；保留原貼圖與雙面設定 */
const soft = new Map(), toLam = m => { if (!soft.has(m)) soft.set(m, new THREE.MeshLambertMaterial({ map: m.map, color: m.color, side: m.side, vertexColors: m.vertexColors, alphaTest: m.transparent || m.alphaTest ? .4 : 0 })); return soft.get(m); };
export function prep(root, shadow = true) { root.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(toLam) : toLam(o.material); o.castShadow = shadow; o.receiveShadow = true; } }); return root; }

/* 石塊拼貼的土壁貼圖（四邊相接） */
function rockTexture(R, cols, line) {
  const S = 256, N = 5, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), pt = [], col = cols.map(h => new THREE.Color(h).convertLinearToSRGB()), L = new THREE.Color(line).convertLinearToSRGB();
  for (let i = 0; i < N * N; i++) pt.push([(i % N + .15 + R() * .7) / N, (Math.floor(i / N) + .15 + R() * .7) / N, R()]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let a = 9, b = 9, k = 0; const u = i / S, v = j / S; for (const p of pt) { let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; k = p[2]; } else if (d < b) b = d; }
    const e = Math.min(1, Math.max(0, ((b - a) * N - .06) / .14)), q = col[0].clone().lerp(col[1], k), sh = .92 + .08 * Math.min(1, (b - a) * N * 1.4), o = (j * S + i) * 4;
    for (const [n, ch] of ['r', 'g', 'b'].entries()) im.data[o + n] = 255 * (L[ch] + (q[ch] * sh - L[ch]) * e); im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.2, .2); t.anisotropy = 4; return t;
}
const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const extr = (pts, z0, z1, bevel = .06) => { const g = new THREE.ExtrudeGeometry(poly(pts), { depth: z1 - z0 - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, bevelOffset: -bevel, steps: 1, curveSegments: 4 }); g.translate(0, 0, z0 + bevel); return g; };

/* 一塊地：土石本體＋草皮＋前緣垂下的圓弧。float＝浮空平台（底部收成尖形） */
function slab([x0, x1, a, b, bot], z0, z1, R, body, cap, float) {
  const th = .3, w = x1 - x0, at = x => a + (b - a) * (x - x0) / w, g = .08; let pts;
  if (float) { pts = [[x1 - g, b - .12], [x0 + g, a - .12]]; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([x0 + g + (w - 2 * g) * t, a - th - Math.min(1.5, w * .34) * Math.sin(Math.PI * Math.min(.94, Math.max(.06, t))) ** .8 * (.72 + .28 * R())]); } }
  else { pts = [[x1 - g, b - .12], [x0 + g, a - .12]]; for (let y = a - 1; y > bot; y -= .8 + R() * .5) pts.push([x0 + g + R() * .14, y]); pts.push([x0 + g, bot], [x1 - g, bot]); const r = []; for (let y = b - 1; y > bot; y -= .8 + R() * .5) r.push([x1 - g - R() * .14, y]); pts.push(...r.reverse()); }
  body.push(extr(pts, z0, z1 - .12, .05)); cap.push(extr([[x1, b], [x0, a], [x0, a - th], [x1, b - th]], z0, z1, .08));
  const d = [[x1, b - .05], [x0, a - .05], [x0, a - th]]; let x = x0;
  while (x < x1 - .01) { let k = Math.min(.38 + R() * .4, x1 - x); if (x1 - x - k < .25) k = x1 - x; const h = (.45 + R() * .55) * .42; for (let i = 1; i < 7; i++) d.push([x + k * i / 7, at(x + k * i / 7) - th - h * Math.sin(Math.PI * i / 7) ** .7]); x += k; d.push([x, at(x) - th]); }
  cap.push(extr(d, z1 - .16, z1 + .07, .04));
}
/* 可踩的雲：上面平、下面圓滾滾，和背景的薄雲長得明顯不同 */
function cloudGeo([x0, x1, y], R) { const w = x1 - x0, o = [], n = Math.round(w / .85), deep = w > 9 ? -3.6 : -1.5; for (let i = 0; i <= n; i++) for (let z = deep; z <= 1.1; z += 1.15) { const t = i / n * 2 - 1, edge = Math.sqrt(1 - t * t * .75), r = (.62 + R() * .42) * edge + .14; o.push(new THREE.IcosahedronGeometry(r, 2).scale(1.15, 1, 1.1).translate(x0 + .35 + (w - .7) * i / n, y - r * .9 - R() * .1, z)); if (R() < .55 && Math.abs(t) < .85) o.push(new THREE.IcosahedronGeometry(r * (.8 + R() * .5), 2).translate(x0 + w * i / n, y - r * 1.5 - .35 * edge - R() * .3, z)); } const g = mergeGeometries(o), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > y - .02) p.setY(i, y - .02 + (p.getY(i) - y) * .1); return g; }
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/* 模型擺放：同一個模型每 22 單位一批，鏡頭外的整批不畫，平板才跑得順 */
const CHUNK = 22;
export async function scatter(scene, file, list, { cast = true } = {}) {
  const src = (await gltf('models/' + file)).scene; src.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), m = new THREE.Matrix4(), base = new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z);
  const parts = new Map(); for (const a of list) { const k = Math.floor(a[0] / CHUNK); (parts.get(k) ?? parts.set(k, []).get(k)).push(a); }
  for (const list of parts.values()) src.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, toLam(o.material), list.length); im.castShadow = cast; im.receiveShadow = true;
    list.forEach(([x, y, z, h, r = 0], i) => { const s = h / sz.y; m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r, 0)), new THREE.Vector3(s, s, s)).multiply(base).multiply(o.matrixWorld); im.setMatrixAt(i, m); }); im.computeBoundingSphere(); scene.add(im); });
}

/* 大風車：葉片是獨立零件，以葉片中心為軸轉動 */
async function windmill(scene, live, x, y, z, h) {
  const g = prep((await gltf('models/Building_Cozy_Windmill_001_LOD1')).scene.clone(true)); g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g), s = h / (bb.max.y - bb.min.y), sail = g.getObjectByName('Windmill_sails_LOD1');
  const hub = new THREE.Box3().setFromObject(sail).getCenter(new THREE.Vector3()), pivot = new THREE.Group(), root = new THREE.Group(); pivot.position.copy(hub); root.add(g, pivot); pivot.updateMatrixWorld(true); pivot.attach(sail); root.scale.setScalar(s); root.position.set(x, y - bb.min.y * s, z); root.rotation.y = .3; scene.add(root); live.sail = pivot;
}
function swirl() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1c9fd0'; x.fillRect(0, 0, 128, 128); for (let a = 0; a < 3; a++) { x.beginPath(); for (let i = 0; i < 90; i++) { const r = i * .72, t = i * .085 + a * 2.094; x.lineTo(64 + r * Math.cos(t), 64 + r * Math.sin(t)); } x.lineWidth = 13; x.lineCap = 'round'; x.strokeStyle = '#a9f4ff'; x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* 寶箱：木箱、金邊、會打開的蓋子 */
export function chest() { const g = new THREE.Group(), wood = lam('#a8622d'), gold = lam('#ffc83a', { emissive: '#8a5a00', emissiveIntensity: .4 }), add = (geo, m, to) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; to.add(o); return o; }, lid = new THREE.Group(); add(box(1.1, .55, .75, 0, .275, 0), wood, g); add(mergeGeometries([box(.12, .58, .8, -.45, .28, 0), box(.12, .58, .8, .45, .28, 0), box(1.14, .08, .8, 0, .53, 0), box(.2, .26, .1, 0, .46, .4)]), gold, g); add(new THREE.CylinderGeometry(.375, .375, 1.1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, .375), wood, lid); add(mergeGeometries([-.45, .45].map(x => new THREE.CylinderGeometry(.4, .4, .12, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, .375))), gold, lid); lid.position.set(0, .55, -.375); g.add(lid); g.lid = lid; return g; }
/* 水車：輪框、輪葉、支架；水輪會轉 */
export function waterwheel(r) { const g = new THREE.Group(), wheel = new THREE.Group(), wood = lam('#8d5a34'), dark = lam('#6b4327'), o = [], n = 10; for (const z of [-.45, .45]) o.push(new THREE.TorusGeometry(r, .11, 6, 30).translate(0, 0, z), new THREE.TorusGeometry(r * .55, .07, 6, 24).translate(0, 0, z)); const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push(box(r * .34, .09, 1.1, r * .92, 0, 0).rotateZ(a)); for (const z of [-.45, .45]) p.push(box(r, .1, .1, r / 2, 0, z).rotateZ(a)); } wheel.add(new THREE.Mesh(mergeGeometries(o), dark), new THREE.Mesh(mergeGeometries(p), wood)); const s = new THREE.Mesh(mergeGeometries([-.75, .75].flatMap(z => [-1, 1].map(k => box(.18, r * 1.5, .18, 0, -r * .75, 0).rotateZ(k * .32).translate(0, 0, z))).concat(new THREE.CylinderGeometry(.12, .12, 1.8, 8).rotateX(Math.PI / 2))), dark); g.add(wheel, s); g.wheel = wheel; g.traverse(o => { o.castShadow = o.receiveShadow = true; }); return g; }

/* 建一張地圖；回傳會動的東西與 dispose()。look：THEMES 的一筆（草、土石的顏色） */
export async function buildWorld(parent, m, look) {
  const scene = new THREE.Group(); parent.add(scene);
  const R = rng(Number(m.no)), body = [], cap = [], live = { root: scene, map: m, spin: [], lift: [], hay: [], flag: [], wheel: [], coin: null, cloud: null };
  for (const g of m.ground) slab(g, -7, 1.5, R, body, cap); for (const l of m.ledge) slab([l[0], l[1], l[2], l[2], 0], l[1] - l[0] > 4.8 ? -3.4 : -1.4, 1.2, R, body, cap, true);
  const rock = new THREE.MeshLambertMaterial({ map: rockTexture(R, look.rock.slice(0, 2), look.rock[2]) }), grass = lam(look.grass); const add = (g, mt, cast = true) => { const o = new THREE.Mesh(g, mt); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  add(mergeGeometries(body), rock); add(mergeGeometries(cap), grass);
  /* 水 */
  const wm = new THREE.MeshLambertMaterial({ color: '#3fb6e8', emissive: '#1c7fb5', emissiveIntensity: .35, transparent: true, opacity: .86 }); live.water = m.water.length ? add(mergeGeometries(m.water.map(([a, b]) => box(b - a + .3, 11, 8, (a + b) / 2, WATER - 5.5, -2.8))), wm, false) : null;
  /* 可踩的雲：沒有風之翼時半透明，拿到後變成實心、帶一點金色 */
  { const cm = lam('#ffffff', { emissive: '#dfeaff', emissiveIntensity: .1, transparent: true, opacity: .5 }); const o = add(mergeGeometries(m.cloud.map(c => cloudGeo(c, R))), cm); const pre = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ colorWrite: false })); pre.renderOrder = 1; o.renderOrder = 2; scene.add(pre);   // 先寫深度，半透明時才不會看到裡面一顆顆的球
    live.solid = on => { pre.visible = !on; cm.opacity = on ? 1 : .42; cm.transparent = !on; cm.depthWrite = on; cm.emissiveIntensity = on ? .34 : .1; o.castShadow = on; cm.needsUpdate = true; }; live.solid(false); }
  { const c = chest(); c.position.set(m.secret.chest[0], m.secret.chest[1], -.9); scene.add(c); live.chest = c; } for (const [x, y, z, r] of m.wheel) { const g = waterwheel(r); g.position.set(x, y, z); scene.add(g); live.wheel.push(g.wheel); }
  const wood = lam('#b9814c'), dark = lam('#7a5030'), hayM = lam('#e8bf4e'), hayD = lam('#c4932f');
  /* 升降台 */
  for (const l of m.lift) { const w = l.x1 - l.x0, g = new THREE.Group(), p = new THREE.Mesh(mergeGeometries([0, 1, 2, 3].map(i => box(w, .26, .6, 0, -.13, -1 + i * .66))), wood), q = new THREE.Mesh(mergeGeometries([box(.18, .2, 2.7, -w / 2 + .3, -.34, 0), box(.18, .2, 2.7, w / 2 - .3, -.34, 0)]), dark); p.castShadow = q.castShadow = true; p.receiveShadow = true; g.add(p, q); scene.add(g); live.lift.push([g, l]);
    if (l.dx) { const s = new THREE.Mesh(mergeGeometries([-1, 0, 1].map(k => new THREE.CylinderGeometry(.34, .34, 2.6, 10).rotateX(Math.PI / 2).translate(k * w * .33, -.62, 0))), lam('#c98a45')); s.castShadow = true; g.add(s); const c = (l.x0 + l.x1 + l.dx) / 2; add(mergeGeometries([new THREE.CylinderGeometry(.05, .05, l.dx + w, 6).rotateZ(Math.PI / 2).translate(c, l.y + 2.6, -1.3), ...[l.x0 - .1, l.x1 + l.dx + .1].map(x => box(.2, 4.2, .2, x, l.y + .6, -1.3))]), dark); const h = new THREE.Mesh(mergeGeometries([-1, 1].map(k => box(.05, 2.6, .05, k * w * .4, 1.3, -1.3))), dark); g.add(h); }
    else { const c = (l.x0 + l.x1) / 2; add(mergeGeometries([-1, 1].map(s => new THREE.CylinderGeometry(.05, .05, l.b - l.a + 7, 6).translate(c + s * (w / 2 - .12), (l.a + l.b) / 2 + 3.4, -1.2)).concat(box(w + .5, .3, .4, c, l.b + 5.2, -1.2))), dark); } }
  /* 稻草堆 */
  for (const [x, y] of m.hay) { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(HAY.h / 2, HAY.h / 2, HAY.w + .3, 18).rotateZ(Math.PI / 2), hayM), b = new THREE.Mesh(mergeGeometries([-.5, 0, .5].map(d => new THREE.CylinderGeometry(HAY.h / 2 + .03, HAY.h / 2 + .03, .08, 18, 1, true).rotateZ(Math.PI / 2).translate(d, 0, 0)).map(g => g.toNonIndexed())), hayD); a.position.y = b.position.y = HAY.h / 2; a.castShadow = true; g.add(a, b); g.position.set(x, y, 0); scene.add(g); live.hay.push({ g, x, y, k: 0 }); }
  /* 帳篷 */
  const red = lam('#e8553d', { side: 2 }), cream = lam('#fff1d6', { side: 2 }), inside = lam('#4a2b20', { side: 2 }), pole = lam('#8a5a33');
  const tri = (...p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); return g; };
  for (const [x, y] of m.tent) { const g = new THREE.Group(), w = 1.25, h = 1.65, A = [], B = []; for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const z0 = 1.3 - i * .43, z1 = z0 - .43; (i % 2 ? B : A).push(tri([s * w, 0, z0], [s * w, 0, z1], [0, h, z1]), tri([s * w, 0, z0], [0, h, z1], [0, h, z0])); } A.push(tri([s * w, 0, 1.3], [s * w * .42, 0, 1.44], [0, h, 1.3])); }
    for (const [q, mt] of [[mergeGeometries(A), red], [mergeGeometries(B), cream], [tri([-w * .92, 0, 1.05], [w * .92, 0, 1.05], [0, h * .94, 1.05]), inside]]) { const o = new THREE.Mesh(q, mt); o.castShadow = true; g.add(o); } const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, h + .8).translate(0, (h + .8) / 2, 1.34), pole), f = new THREE.Mesh(tri([0, 0, 0], [0, -.46, 0], [.66, -.23, 0]), lam('#9aa4ad', { side: 2 })); f.position.set(0, h + .78, 1.34); g.add(p, f); g.position.set(x, y, -2.6); scene.add(g); live.flag.push({ f, x, y }); }
  /* 傳送點 */
  const st = lam('#8a8ca3'), glow = new THREE.MeshBasicMaterial({ color: '#8df3ff' }), sw = new THREE.MeshBasicMaterial({ map: swirl() });
  for (const [x, y] of m.portal) { const g = new THREE.Group(), r = 1.15, t = new THREE.Mesh(new THREE.TorusGeometry(r, .2, 10, 36), st), d = new THREE.Mesh(new THREE.CircleGeometry(r - .05, 36), sw), s = new THREE.Mesh(mergeGeometries(Array.from({ length: 8 }, (_, i) => new THREE.SphereGeometry(.12, 10, 8).translate(r * Math.cos(i * .785), r * Math.sin(i * .785), .16))), glow); t.castShadow = true; g.add(t, d, s); g.position.set(x, y + r + .2, -1.9); scene.add(g); live.spin.push(d); }
  /* 金幣 */
  const cs = coins(m), cg = new THREE.CylinderGeometry(.25, .25, .09, 20).rotateX(Math.PI / 2); live.coin = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: '#ffc928', emissive: '#c98500', emissiveIntensity: .55 }), cs.length); live.coin.frustumCulled = false; scene.add(live.coin);
  /* 模型：房屋、樹、草 */
  const low = m.house.filter(h => !h.high), high = m.house.filter(h => h.high), y0 = x => { const g = m.ground.find(g => x >= g[0] && x <= g[1]); return g ? topAt(g, x) : null; };
  const some = (n, z, h, no = 0) => { const o = []; for (let i = 0; i < n * 5 && o.length < n; i++) { const x = m.x0 + 1 + R() * (m.x1 - m.x0 - 2), y = y0(x); if (y == null || m.ground.some(g => Math.abs(x - g[0]) < 1 || Math.abs(x - g[1]) < 1) || no && [...m.house.map(h => h.x), ...m.portal.map(p => p[0]), ...m.tent.map(t => t[0])].some(a => Math.abs(x - a) < no)) continue; o.push([x, y, z[0] + R() * (z[1] - z[0]), h[0] + R() * (h[1] - h[0]), R() * 6.28]); } return o; };
  const onLedge = m.ledge.filter((_, i) => i % 2 === 0).map(l => [l[0] + .5, l[2], -.7, .45 + R() * .25, R() * 6]), wheat = []; for (const [a, b] of m.wheat) for (let i = 0; i < Math.min(60, 9 * (b - a)); i++) wheat.push([a + R() * (b - a), y0((a + b) / 2), -2.4 - R() * 2.4, .85 + R() * .35, R() * 6]);
  const oaks = some(m.dry ? 7 : m.apple ? 20 : 15, [-6.4, -4.6], [3.4, 5.2], 3.6);
  if (m.apple) { const a = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 10, 8), lam('#e23b2c', { emissive: '#7a1208', emissiveIntensity: .35 }), oaks.length * 9), M = new THREE.Matrix4(); let n = 0; for (const [x, y, z, h] of oaks) for (let i = 0; i < 9; i++) { const t = (i + R()) * 2.4, r = h * .3 * Math.sqrt((i + .5) / 9); a.setMatrixAt(n++, M.makeTranslation(x + Math.cos(t) * r * 1.15, y + h * .66 + Math.sin(t) * r * .8, z + h * .36 * Math.sqrt(1 - .75 * (i + .5) / 9))); } scene.add(a); }
  await Promise.all([
    scatter(scene, 'Building_Cozy_ThatchedCottage_001_LOD1', low.map(h => [h.x, h.y, h.sky ? -3.4 : -4, 3.7, 0])), scatter(scene, 'Building_Cozy_Treehouse_001_LOD1', high.map(h => [h.x, h.y, -1.9, 6.2, .1])),
    ...m.mill.map(a => windmill(scene, live, ...a)),
    scatter(scene, 'Nature_Grab3D_OakTree_001', oaks), scatter(scene, 'Nature_Grab3D_MapleTree_001', some(m.dry ? 3 : 7, [-6.4, -5], [2.8, 3.8], 3.6)),
    scatter(scene, 'Nature_Grab3D_Bush_001', [...some(18, [-4.4, -2.2], [.6, 1], 2), ...onLedge.filter((_, i) => i % 2)]), scatter(scene, 'Nature_Grab3D_GrassClump_001', [...some(46, [-3.8, -1.2], [.3, .5]), ...onLedge.filter((_, i) => i % 2 === 0)], { cast: false }),
    scatter(scene, 'Nature_Grab3D_DaisyPatch_001', some(m.dry ? 6 : 26, [-3.6, -1.3], [.22, .32]), { cast: false }), scatter(scene, 'Nature_Grab3D_ToadstoolCluster_001', some(9, [-2.6, -1.3], [.35, .55], 2), { cast: false }),
    scatter(scene, 'Nature_Grab3D_WheatStalk_001', wheat, { cast: false }), scatter(scene, 'Nature_Grab3D_WitheredCrop_001', some(m.dry ? 40 : 12, [-2.4, -1.2], [.45, .6], 1.5), { cast: false }), scatter(scene, 'Nature_Grab3D_Sunflower_001', some(m.dry ? 3 : 12, [-3.4, -2.2], [1.3, 1.7], 2.4))
  ]);
  live.coins = cs; const keep = new Set(); for (const g of await Promise.all([...cache.values()])) g.scene.traverse(o => { if (o.isMesh) keep.add(o.geometry); });
  live.dispose = () => { parent.remove(scene); scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); }); rock.map.dispose(); }; return live;
}
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), NIL = new THREE.Matrix4().makeScale(0, 0, 0);
export function animate(live, t, now, taken, tent, open) {
  live.chest.lid.rotation.x += ((open ? -1.9 : 0) - live.chest.lid.rotation.x) * .12;
  if (live.sail) live.sail.rotation.z = -now * .45; for (const w of live.wheel) w.rotation.z = -now * .7; for (const d of live.spin) d.rotation.z = -now * 1.6; for (const [g, l] of live.lift) { const [a, b, y] = liftAt(l, t); g.position.set((a + b) / 2, y, 0); } if (live.water) live.water.position.y = Math.sin(now * 1.4) * .06;
  for (const h of live.hay) { h.k = Math.max(0, h.k - 1 / 60 / .45); const s = 1 - .42 * Math.sin(h.k * Math.PI * 3) * h.k; h.g.scale.set(2 - s, s, 2 - s); }
  for (const [i, f] of live.flag.entries()) { f.f.rotation.y = Math.sin(now * 3 + f.x) * .4; f.f.material.color.set(tent === i ? '#35c46a' : '#9aa4ad'); }
  live.coins.forEach(([x, y], i) => { if (taken.has(i)) live.coin.setMatrixAt(i, NIL); else live.coin.setMatrixAt(i, M4.compose(V.set(x, y + Math.sin(now * 2.4 + i * .5) * .07, 0), Q.setFromEuler(E.set(0, now * 2.6 + i * .35, 0)), ONE)); }); live.coin.instanceMatrix.needsUpdate = true;
}
