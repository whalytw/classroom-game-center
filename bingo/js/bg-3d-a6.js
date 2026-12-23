/* 賓果連線 — 3D 開獎動畫（六）：聖誕老人送禮
   演出變化：0 精靈工坊（拆禮物開出號碼）、1 雪夜村莊（馴鹿雪橇把禮物投進煙囪）、2 聖誕樹廣場（號碼吊飾逐一點亮） */
import { THREE } from './bg-3d.js?v=bg18';
import {
  lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, capsule, cyl, lathe, mesh, group, canvasTex, label, halo,
  Particles, Confetti, sky, stars, ground, lights, rays, shockRing, cutFx, ZH_FONT
} from './bg-3d-kit.js?v=bg18';
import { makeActor, plant } from './bg-3d-models.js?v=bg18';
import { bearGeo, plushMat } from './bg-3d-parts.js?v=bg18';
import { TAU, V3, cam0, shot, rigOf, shadowAll, lead, peak, cast, hold, secretBall, popUp, settleSpin, planks, stones } from './bg-3d-cast.js?v=bg18';

const GIFT = [['#d8202a', '#ffe27a'], ['#1f8a4c', '#ff5a5a'], ['#2a5ad8', '#ffffff'], ['#8a3ac8', '#ffd34d'], ['#f0a01e', '#d8202a']];
/* 禮物盒：底在 y=0，lid 是蓋子（含蝴蝶結） */
function gift(w, i = 0, h = w * 0.8) {
  const g = new THREE.Group(), [c, r] = GIFT[i % GIFT.length];
  const tex = canvasTex(256, 256, (q, W) => { q.fillStyle = c; q.fillRect(0, 0, W, W); q.fillStyle = 'rgba(255,255,255,.28)'; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const x = (a + (b % 2) * 0.5) * W / 4.5, y = (b + 0.5) * W / 5; if (i % 2) { q.beginPath(); q.arc(x, y, 9, 0, 7); q.fill(); } else { q.save(); q.translate(x, y); for (let j = 0; j < 3; j++) { q.rotate(Math.PI / 3); q.fillRect(-12, -2, 24, 4); } q.restore(); } } });
  const pm = mat('#ffffff', { map: tex, r: 0.45, cc: 0.4 }), rm = mat(r, { r: 0.35, cc: 0.5 });
  mesh(rbox(w, h * 0.84, w, w * 0.03), pm, 0, h * 0.42, 0, g); mesh(rbox(w * 0.17, h * 0.845, w * 1.012, 0.004), rm, 0, h * 0.42, 0, g); mesh(rbox(w * 1.012, h * 0.845, w * 0.17, 0.004), rm, 0, h * 0.42, 0, g);
  const glowTop = mesh(rbox(w * 0.88, 0.01, w * 0.88, 0.004), glow('#fff0b0', 2.2), 0, h * 0.842, 0, g, false);
  const lid = group(g, 0, h * 0.84, 0);
  mesh(rbox(w * 1.08, h * 0.2, w * 1.08, w * 0.03), pm, 0, h * 0.1, 0, lid); mesh(rbox(w * 0.17, h * 0.205, w * 1.09, 0.004), rm, 0, h * 0.1, 0, lid); mesh(rbox(w * 1.09, h * 0.205, w * 0.17, 0.004), rm, 0, h * 0.1, 0, lid);
  for (const s of [-1, 1]) { const b = mesh(new THREE.TorusGeometry(w * 0.14, w * 0.045, 10, 22), rm, s * w * 0.15, h * 0.29, 0, lid); b.scale.set(1.15, 0.72, 1.3); b.rotation.z = s * 0.45; }
  mesh(sphere(w * 0.065, 14, 10), rm, 0, h * 0.25, 0, lid);
  shadowAll(g); glowTop.castShadow = false;
  return { g, lid, glowTop, h };
}
/* 彩色燈串：沿點列掛的小燈泡，回傳 update(t, 全亮程度) */
function fairy(parent, pts, r = 0.05, cols = ['#ff4a4a', '#ffd34d', '#4ae07a', '#4aa8ff', '#ff7ad8']) {
  const m = new THREE.InstancedMesh(sphere(r, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), pts.length), M = new THREE.Matrix4(), C = cols.map(c => new THREE.Color(c)), c = new THREE.Color();
  pts.forEach((p, i) => { m.setMatrixAt(i, M.makeTranslation(...p)); m.setColorAt(i, C[i % C.length]); }); m.frustumCulled = false; parent.add(m);
  return (t, all = 0) => { for (let i = 0; i < pts.length; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 3.2 + i * 2.1); m.setColorAt(i, c.copy(C[i % C.length]).multiplyScalar(lerp(0.5 + 1.6 * tw * tw, 3, all))); } m.instanceColor.needsUpdate = true; };
}
const swag = (x0, x1, y, z, n, drop) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), v = (u * 4) % 1; return [lerp(x0, x1, u), y - drop * 4 * v * (1 - v), z]; });
/* 下雪 */
function snowfall(S, R, dur, n, box) {
  const p = new Particles(n, { shape: 'glow', add: false, fadeIn: 0.08, fadeOut: 0.12, drag: 0, opacity: 0.95 });
  for (let i = 0; i < n; i++) p.add([R.range(-box[0], box[0]), R.range(2, box[1]), R.range(box[2], box[3])], [R.range(-0.25, 0.25), R.range(-1.1, -0.6), R.range(-0.1, 0.1)], -12 + R() * (dur + 12), 12, R.range(0.05, 0.12), '#ffffff', 1.1);
  p.done(); S.add(p.points); return p;
}
function snowman(parent, x, z, s = 1, ry = 0) {
  const g = group(parent, x, 0, z), w = mat('#f6faff', { r: 0.9, sheen: '#ffffff' }), k = mat('#1a1c22', { r: 0.4, cc: 0.6 }), rd = mat('#d8202a', { r: 0.8 }); g.scale.setScalar(s); g.rotation.y = ry;
  mesh(sphere(0.5, 30, 20), w, 0, 0.42, 0, g); mesh(sphere(0.36, 28, 18), w, 0, 1.05, 0, g); mesh(sphere(0.26, 28, 18), w, 0, 1.55, 0, g);
  for (const e of [-1, 1]) { mesh(sphere(0.032, 10, 8), k, e * 0.09, 1.62, 0.235, g); const a = mesh(cyl(0.014, 0.02, 0.55, 6), mat('#5a3a20', { r: 0.9 }), e * 0.56, 1.2, 0, g); a.rotation.z = -e * 1.05; }
  for (let i = 0; i < 3; i++) mesh(sphere(0.033, 10, 8), k, 0, 0.92 + i * 0.13, 0.335 - i * 0.012, g);
  const n = mesh(new THREE.ConeGeometry(0.035, 0.24, 12), mat('#ff8a2a', { r: 0.6 }), 0, 1.55, 0.36, g); n.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.23, 0.055, 10, 28), rd, 0, 1.33, 0, g).rotation.x = Math.PI / 2; mesh(rbox(0.1, 0.32, 0.04, 0.02), rd, 0.13, 1.17, 0.27, g).rotation.x = -0.2;
  mesh(cyl(0.27, 0.27, 0.03, 26), k, 0, 1.76, 0, g); mesh(cyl(0.18, 0.18, 0.26, 26), k, 0, 1.9, 0, g); mesh(cyl(0.184, 0.184, 0.05, 26), rd, 0, 1.81, 0, g);
  return shadowAll(g);
}
function pine(parent, x, z, h) {
  const A = makeActor('cedar', { height: h }); if (A) { A.root.position.set(x, 0, z); A.root.rotation.y = x * 2.3 + z; parent.add(A.root); return A.root; }
  const g = group(parent, x, 0, z), gm = mat('#1f5a38', { r: 0.9 }), sm = mat('#f4f8ff', { r: 0.9 });
  for (let i = 0; i < 5; i++) { const y = h * (0.22 + i * 0.16), r = h * 0.23 * (1 - i * 0.17); mesh(new THREE.ConeGeometry(r, h * 0.26, 20), gm, 0, y, 0, g); mesh(new THREE.ConeGeometry(r * 0.86, h * 0.19, 20), sm, 0, y + h * 0.038, 0, g); }
  mesh(cyl(h * 0.03, h * 0.04, h * 0.14, 10), mat('#5a3a20', { r: 0.9 }), 0, h * 0.06, 0, g); return shadowAll(g);
}
/* 街屋的窗戶晚上亮燈：窗格是頂點色裡偏藍的那些面（屋頂也偏藍，但都在 5 公尺以上） */
let litGeo = null;
function lightUp(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.color) return;
    if (!litGeo) {
      litGeo = o.geometry.clone(); litGeo.userData.keepRes = true; const p = litGeo.attributes.position, c = o.geometry.attributes.color, n = p.count, out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const r = c.getX(i), g = c.getY(i), b = c.getZ(i), win = p.getY(i) < 5.1 && b > r * 1.15; out.set(win ? [3.2, 1.9, 0.75] : [r, g, b], i * 3); }
      litGeo.setAttribute('color', new THREE.BufferAttribute(out, 3));
    }
    o.geometry = litGeo;
  });
}
const HSC = 0.45;
/* 街屋：煙囪口落在 (x, 3.4, z)，窗戶晚上亮燈 */
function house(parent, x, z, ry = 0) {
  const A = makeActor('townhouse', { scale: HSC, origin: true }), g = group(parent, x, 0, z), h = group(g); g.rotation.y = ry; h.position.set(-1.3 * HSC, 0, 1.25 * HSC);
  if (A) { lightUp(A.root); h.add(A.root); } else { mesh(rbox(2.0, 2.0, 2.4, 0.04), mat('#d8c8a8', { r: 0.9 }), 0, 1.0, 0, h); const r = mesh(cyl(0.02, 1.75, 1.3, 4), mat('#5a7a98', { r: 0.8 }), 0, 2.6, 0, h); r.rotation.y = Math.PI / 4; mesh(rbox(0.3, 1.2, 0.3, 0.02), mat('#8a6a5a', { r: 0.9 }), 1.3 * HSC, 2.85, -1.25 * HSC, h); shadowAll(h); }
  // 屋頂積雪：順著兩側斜屋頂各鋪一片
  const sn = mat('#f4f8ff', { r: 0.95, sheen: '#ffffff' }); if (A) for (const s of [-1, 1]) { const p = mesh(rbox(1.28, 0.07, 2.36, 0.03), sn, s * 0.6, 2.93, 0, h); p.rotation.z = -s * 0.745; }
  const gl = mesh(cyl(0.12, 0.12, 0.02, 20), glow('#ffcf6a', 1.4), 0, 3.42, 0, g, false);
  return { g, h, gl };
}
/* 雪橇：面向 +x，座椅在原點附近 */
function sleigh() {
  const g = new THREE.Group(), red = mat('#c4161f', { r: 0.3, cc: 0.9 }), gold = metal('#f0c050', 0.25), sh = new THREE.Shape();
  sh.moveTo(-0.85, 0.12); sh.lineTo(0.62, 0.12); sh.quadraticCurveTo(1.05, 0.2, 1.0, 0.72); sh.quadraticCurveTo(0.8, 0.42, 0.45, 0.42); sh.lineTo(-0.2, 0.4); sh.quadraticCurveTo(-0.55, 0.5, -0.75, 1.02); sh.quadraticCurveTo(-1.12, 0.95, -0.85, 0.12);
  for (const s of [-1, 1]) { const b = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, curveSegments: 18 }), red, 0, 0, s * 0.42 - 0.025, g); const c = new THREE.CatmullRomCurve3([V3(-1.0, -0.14, 0), V3(-0.4, -0.16, 0), V3(0.7, -0.16, 0), V3(1.15, 0.0, 0), V3(1.28, 0.34, 0), V3(1.1, 0.5, 0)]); mesh(new THREE.TubeGeometry(c, 40, 0.028, 8), gold, 0, 0, s * 0.42, g); for (const x of [-0.55, 0.45]) mesh(cyl(0.02, 0.02, 0.3, 8), gold, x, -0.01, s * 0.42, g); mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 26, Math.PI * 1.5), gold, 0.1, 0.27, s * 0.47, g); }
  mesh(rbox(1.5, 0.06, 0.84, 0.02), red, -0.1, 0.12, 0, g); mesh(rbox(0.5, 0.22, 0.8, 0.05), mat('#7a1018', { r: 0.7 }), -0.28, 0.27, 0, g); const bk = mesh(rbox(0.08, 0.66, 0.8, 0.03), mat('#7a1018', { r: 0.7 }), -0.62, 0.6, 0, g); bk.rotation.z = 0.28; mesh(rbox(0.06, 0.36, 0.82, 0.02), red, 0.92, 0.5, 0, g).rotation.z = 0.12;
  const sack = mesh(sphere(0.44, 26, 18), mat('#a8702e', { r: 0.95 }), -1.0, 0.72, 0, g); sack.scale.set(0.85, 1.1, 0.95); mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 22), gold, -1.0, 1.16, 0, g).rotation.x = Math.PI / 2;
  [[-1.06, 1.26, 0.1, 1], [-0.86, 1.2, -0.12, 2], [-1.12, 1.18, -0.16, 0]].forEach(([x, y, z, i]) => { const b = gift(0.24, i); b.g.position.set(x, y, z); b.g.rotation.set(0.3, i, 0.2); g.add(b.g); });
  return shadowAll(g);
}

/* ---------- 0 精靈工坊 ---------- */
function workshop(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'workshop'), last = times[k - 1], S = new THREE.Scene();
  S.background = new THREE.Color('#1a0f0a'); S.fog = new THREE.Fog('#1a0f0a', 12, 28);
  lights(S, { key: '#ffe0b4', keyI: 1.9, keyPos: [2.5, 6, 5], rim: '#ff9a50', rimI: 0.8, hemiSky: '#ffe0c0', hemiGround: '#4a2a18', hemiI: 0.6, size: 6 }); S.userData.envI = 0.4;
  const fl = mesh(new THREE.PlaneGeometry(16, 12), mat('#ffffff', { map: planks(['#8a5a34', '#7d5030', '#94623a'], 8, { rep: [4, 3] }), r: 0.55, cc: 0.3 }), 0, 0, 1, S); fl.rotation.x = -Math.PI / 2;
  const wallT = planks(['#6a4024', '#5e3820', '#74482a'], 6, { rep: [3, 1.5] }), wallM = mat('#ffffff', { map: wallT, r: 0.85 }); mesh(new THREE.PlaneGeometry(16, 6.5), wallM, 0, 3.2, -3.2, S, false);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(12, 6.5), wallM, s * 5.6, 3.2, 1, S, false); w.rotation.y = -s * Math.PI / 2; } for (const x of [-5.4, -1.85, 1.85, 5.4]) mesh(rbox(0.28, 6.4, 0.2, 0.03), mat('#4a2a16', { r: 0.85 }), x, 3.2, -3.12, S);
  mesh(rbox(11.2, 0.3, 0.3, 0.04), mat('#4a2a16', { r: 0.85 }), 0, 4.3, -3.0, S);
  // 窗外的雪夜
  const winT = canvasTex(512, 512, (g, w) => { const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, '#0c1a44'); q.addColorStop(1, '#3a5a98'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 1.5 + Math.random() * 3.5, 0, 7); g.fill(); } g.fillStyle = '#e8f0ff'; g.beginPath(); g.ellipse(w / 2, w + 20, w * 0.7, 110, 0, 0, 7); g.fill(); g.fillStyle = '#173a34'; for (const x of [90, 400]) { g.beginPath(); g.moveTo(x, 210); g.lineTo(x + 60, 440); g.lineTo(x - 60, 440); g.fill(); } });
  const win = group(S, 0, 2.75, -3.08); mesh(new THREE.PlaneGeometry(1.9, 1.7), new THREE.MeshBasicMaterial({ map: winT }), 0, 0, 0.02, win, false); const fr = mat('#e8dcc4', { r: 0.7 });
  for (const [x, y, w, h] of [[0, 0.88, 2.1, 0.12], [0, -0.88, 2.3, 0.16], [-1.0, 0, 0.12, 1.8], [1.0, 0, 0.12, 1.8], [0, 0, 0.06, 1.7], [0, 0, 1.9, 0.06]]) mesh(rbox(w, h, 0.1, 0.02), fr, x, y, 0.06, win);
  // 壁爐：石砌、襪子、火焰
  const fp = group(S, 3.65, 0, -2.75), stM = mat('#ffffff', { map: stones([136, 118, 108]), r: 0.9 }); for (const s of [-1, 1]) mesh(rbox(0.45, 1.6, 0.7, 0.05), stM, s * 0.78, 0.8, 0, fp); mesh(rbox(2.02, 0.5, 0.72, 0.05), stM, 0, 1.8, 0, fp); mesh(rbox(1.5, 2.2, 0.55, 0.05), stM, 0, 3.1, -0.05, fp); mesh(rbox(2.3, 0.13, 0.9, 0.03), mat('#5a341c', { r: 0.7 }), 0, 2.1, 0.04, fp); mesh(rbox(1.15, 1.55, 0.05, 0.01), mat('#120a08', { r: 1 }), 0, 0.78, -0.25, fp);
  for (const [a, y] of [[0.3, 0.14], [-0.3, 0.14], [0.05, 0.27]]) mesh(cyl(0.08, 0.08, 0.8, 12), mat('#5a3620', { r: 0.9 }), 0, y, 0.02, fp).rotation.set(0, a, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const s = group(fp, -0.6 + i * 0.6, 2.02, 0.5), sm = mat(['#c4161f', '#1f7a44', '#c4161f'][i], { r: 0.95 }); mesh(capsule(0.085, 0.26, 6, 14), sm, 0, -0.24, 0, s); const t2 = mesh(capsule(0.075, 0.14, 6, 14), sm, 0.08, -0.43, 0, s); t2.rotation.z = Math.PI / 2 - 0.2; mesh(cyl(0.105, 0.105, 0.1, 18), mat('#f6f2ea', { r: 1 }), 0, -0.06, 0, s); }
  const fireL = new THREE.PointLight('#ff8a3a', 9, 9, 1.5); fireL.position.set(3.65, 0.9, -1.7); S.add(fireL);
  const fire = new Particles(500, { shape: 'glow', gravity: [0, 1.1, 0], drag: 0.8, fadeOut: 0.4 }); for (let i = 0; i < 500; i++) fire.add([3.65 + R.range(-0.32, 0.32), 0.3, -2.7 + R.range(-0.1, 0.15)], [R.range(-0.08, 0.08), R.range(0.4, 0.95), 0], -1 + i * (dur + 1) / 500, R.range(0.5, 0.95), R.range(0.1, 0.2), R.pick(['#ff6a1a', '#ffb03a', '#ffe07a']), 2.1); fire.done(); S.add(fire.points);
  // 玩具架
  const rk = group(S, -3.7, 0, -2.85), wd = mat('#a8703c', { r: 0.7 }); for (const y of [0.9, 1.75, 2.6]) mesh(rbox(2.5, 0.07, 0.5, 0.02), wd, 0, y, 0, rk); for (const s of [-1, 1]) mesh(rbox(0.08, 3.1, 0.5, 0.02), wd, s * 1.24, 1.55, 0, rk);
  const bear = bearGeo(), bm = plushMat(); [[-0.85, 0.94, '#b8783a'], [0.75, 1.79, '#e8d8c0'], [-0.1, 2.64, '#8a5a34']].forEach(([x, y, c]) => { const m = bm.clone(); m.color.set(c); const b = mesh(bear, m, x, y, 0.02, rk); bear.computeBoundingBox(); const bb = bear.boundingBox, s = 0.52 / (bb.max.y - bb.min.y); b.scale.setScalar(s); b.position.y = y - bb.min.y * s; });
  [[0.05, 1.12, '#ff4a4a'], [-0.8, 1.97, '#3aa8ff'], [0.85, 2.8, '#ffd34d']].forEach(([x, y, c]) => mesh(sphere(0.18, 24, 16), mat(c, { r: 0.25, cc: 1 }), x, y, 0, rk)); for (let i = 0; i < 6; i++) mesh(rbox(0.2, 0.2, 0.2, 0.03), mat(['#ff7a3a', '#4ac87a', '#ffd34d', '#5a8aff', '#ff6ab0', '#a07aff'][i], { r: 0.5 }), 0.55 + (i % 3) * 0.22, 1.04 + Math.floor(i / 3) * 0.205, 0, rk).rotation.y = i * 0.35; for (let i = 0; i < 3; i++) { const b = gift(0.3, i); b.g.position.set(-0.55 + i * 0.36, i === 1 ? 1.79 : 1.79, 0); if (i < 2) rk.add(b.g); } for (let i = 0; i < 2; i++) { const b = gift(0.34, i + 3); b.g.position.set(-0.85 + i * 0.42, 2.64, 0); if (i === 0) rk.add(b.g); }
  // 牆上的常綠花圈與燈串
  for (const x of [-1.85, 1.85]) { const w = group(S, x, 3.0, -2.95), gm = mat('#1f6a3c', { r: 0.95 }); for (let j = 0; j < 14; j++) { const a = j / 14 * TAU; mesh(new THREE.IcosahedronGeometry(0.12, 0), gm, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0, w).rotation.set(j, j * 2, 0); if (j % 3 === 0) mesh(sphere(0.045, 12, 8), mat('#d8202a', { r: 0.2, cc: 1 }), Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.12, w); } for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 18), mat('#d8202a', { r: 0.5 }), s * 0.09, -0.36, 0.1, w).scale.set(1.2, 0.7, 1); }
  const lampA = fairy(S, swag(-5.3, 5.3, 4.05, -2.8, 64, 0.4), 0.05);
  // 工坊聖誕樹、聖誕紅
  plant(S, 'xmastree', 2.45, -1.72, 0, -2.25, 0.3);
  for (const [x, y, z, h] of [[-3.0, 0.86, 0.72, 0.5], [3.0, 0.86, 0.72, 0.5], [2.35, 0, -2.45, 0.7], [-4.95, 0, 1.2, 0.75]]) plant(S, 'poinsettia', h, x, y, z, x);
  // 工作桌與禮物
  const TY = 0.86, TZ = 0.75; mesh(rbox(6.6, 0.12, 1.15, 0.03), mat('#ffffff', { map: planks(['#b98250', '#ad7746', '#c48c58'], 4), r: 0.5, cc: 0.3 }), 0, TY - 0.06, TZ, S); mesh(rbox(6.2, 0.16, 0.95, 0.02), mat('#7a4a28', { r: 0.7 }), 0, TY - 0.2, TZ, S); for (const x of [-3, 3]) for (const z of [-0.4, 0.4]) mesh(rbox(0.16, TY - 0.1, 0.16, 0.03), mat('#7a4a28', { r: 0.7 }), x, (TY - 0.1) / 2, TZ + z, S);
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.25, 5.2 / k), GW = 0.62;
  const items = nums.map((n, i) => { const b = gift(GW, i); b.g.position.set(slotX(i), TY, TZ); b.g.rotation.y = 0.12 * (i % 2 ? 1 : -1); S.add(b.g); const q = secretBall(n, 0.27, '#ffe7a0'); q.position.set(slotX(i), TY, TZ); S.add(q); return { ...b, q, x: slotX(i), T0: times[i] }; });
  for (const [x, z, w, i, y] of [[-4.5, 0.2, 0.7, 2, 0], [-4.4, 0.25, 0.45, 4, 0.56], [4.5, 0.0, 0.8, 0, 0], [4.9, 1.1, 0.5, 3, 0], [4.5, 0.0, 0.42, 1, 0.64]]) { const b = gift(w, i); b.g.position.set(x, y, z); b.g.rotation.y = x; S.add(b.g); }
  // 聖誕老人與精靈（精靈站在木箱上，才看得到桌子後面的他們）
  const crate = (x, z) => mesh(rbox(0.72, 0.34, 0.6, 0.03), mat('#ffffff', { map: planks(['#b0743c', '#a2682f'], 3), r: 0.8 }), x, 0.17, z, S);
  const SA = cast('santa', { height: 1.98 }, { suit: '#c4161f', pants: '#c4161f', hair: '#ffffff' }).at(0, 0, -0.55), TM = cast('toymaker', { height: 1.4 }, { suit: '#2a7a3a' }).at(-2.35, 0.34, -0.4, 0.35), E1 = cast('elf', { height: 1.3 }, { suit: '#1f8a4c' }).at(1.75, 0.34, -0.45, -0.25), E2 = cast('elfgirl', { height: 1.3 }, { suit: '#d8202a' }).at(2.75, 0.34, -0.35, -0.45);
  [[-2.35, -0.4], [1.75, -0.45], [2.75, -0.35]].forEach(([x, z]) => crate(x, z)); [SA, TM, E1, E2].forEach(c => S.add(c.root));
  const ham = new THREE.Group(); mesh(cyl(0.018, 0.02, 0.34, 10), mat('#9a6a3a', { r: 0.7 }), 0, 0.08, 0, ham); mesh(rbox(0.2, 0.09, 0.09, 0.02), metal('#8a929c', 0.35), 0, 0.27, 0, ham); hold(TM, 'R', ham);
  const toy = group(S, -2.25, TY, 0.45); mesh(rbox(0.36, 0.16, 0.2, 0.03), mat('#d8202a', { r: 0.4, cc: 0.6 }), 0, 0.15, 0, toy); mesh(rbox(0.16, 0.14, 0.18, 0.03), mat('#2a5ad8', { r: 0.4, cc: 0.6 }), -0.08, 0.29, 0, toy); for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) mesh(cyl(0.065, 0.065, 0.04, 18), mat('#222', { r: 0.6 }), x, 0.065, z, toy).rotation.x = Math.PI / 2;
  const sp = new Particles(2200, { shape: 'star', gravity: [0, -2.2, 0], drag: 1.2 }), conf = new Confetti(460);
  items.forEach(o => { sp.burst({ t: o.T0, n: 130, at: [o.x, TY + 0.6, TZ], r: 0.2, dir: [0, 1, 0.15], cone: 1.0, speed: [1.6, 4.2], life: [0.6, 1.3], size: [0.04, 0.1], colors: ['#fff6c8', '#ffd34d', '#ff7a7a', '#7affa8'], k: 3, R }); conf.burst({ t: o.T0, n: 40, at: [o.x, TY + 0.5, TZ], dir: [0, 1, 0.1], cone: 0.7, speed: [2, 4.5], R }); for (let j = 0; j < 26; j++) { const u = j / 26, a = u * 11; sp.add([o.x + Math.cos(a) * 0.55 * (1 - u * 0.4), TY + u * 0.75, TZ + Math.sin(a) * 0.45], [0, 0.15, 0], o.T0 - 0.9 + u * 0.8, 0.5, 0.06, '#ffe9a0', 3); } });
  for (const x of [-3.4, 3.4]) conf.burst({ t: last + 0.6, n: 130, at: [x, 3.8, 0], dir: [-x * 0.2, 0.4, 0.3], cone: 0.9, speed: [2, 5], R }); sp.done(); conf.done(); S.add(sp.points, conf.mesh);
  const ho = label('Ho Ho Ho！', { w: 1024, h: 300, bg: '#ffffff', border: '#c4161f', bw: 18, radius: 140, fg: '#c4161f', size: 150, width: 1.9, emit: 1.05 }); S.add(ho);
  const cam = cam0(), keys = [], L = lead(times, k, 1.25), f0 = times[0] - L;
  shot(keys, 0, 2.0, [-3.6, 2.7, 6.6], [0.6, 1.5, -0.8], [-1.4, 2.2, 5.5], [0.1, 1.45, -0.4], 42, 40, 'out');
  if (f0 - 2.0 > 0.6) shot(keys, 2.0, f0, [-1.2, 1.75, 2.6], [-2.35, 1.35, -0.3], [-0.6, 1.9, 3.2], [0, 1.6, -0.5], 40, 38);
  items.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.65; shot(keys, T0 - L, T0 - 0.06, [o.x + 1.0, 1.75, 3.3], [o.x * 0.9, 1.3, 0.2], [o.x + 0.45, 1.6, 2.7], [o.x, 1.25, 0.4], 40, 38); shot(keys, T0 - 0.06, nx, [o.x - 0.3, 1.75, 3.1], [o.x * 0.95, 1.55, 0.2], [o.x * 0.7, 1.95, 4.3], [o.x * 0.6, 1.5, 0], 38, 40, 'out'); });
  shot(keys, last + 0.65, dur + 0.5, [0.5, 1.9, 4.6], [0, 1.65, -0.4], [-0.3, 2.2, 6.0], [0, 1.7, -0.6], 40, 42);
  const { rig, cuts } = rigOf(keys), f = last + 0.6;
  const plan = (idle, pre, joy, hi) => [[0, hi], [1.9, idle], ...times.flatMap(T0 => [[T0 - 1.1, pre[0], pre[1]], [T0 + 0.05, joy], [T0 + 1.45, idle]]), [f, 'Cheer']];
  const pS = [[0, 'Wave'], [1.9, 'Idle'], ...times.flatMap(T0 => [[T0 - 1.0, 'Present', false], [T0 + 0.35, 'Laugh'], [T0 + 1.6, 'Idle']]).filter(q => q[0] < f), [f, 'Laugh'], [f + 1.3, 'Wave']], pT = plan('Hammer', ['Hammer', true], 'Cheer', 'Hammer'), pE = plan('Idle', ['Clap', true], 'Cheer', 'Wave'), pG = plan('Dance', ['Clap', true], 'Cheer', 'Dance');
  [pT, pE, pG].forEach(p => { p[p.length - 1][1] = p === pT ? 'Laugh' : 'Dance'; while (p.length > 2 && p[p.length - 2][0] >= f) p.splice(p.length - 2, 1); });
  return { scene: S, camera: cam, update(t, H) {
    rig(cam, t, { shake: H.shake * 0.6, hand: 0.025 });
    SA.act(t, pS); TM.act(t, pT); E1.act(t + 0.05, pE); E2.act(t, pG); SA.root.rotation.y = 0.25 * Math.sin(t * 0.4);
    items.forEach((o, i) => {
      const T0 = o.T0, sh = bell(seg(t, T0 - 1.0, T0 + 0.02)), op = seg(t, T0 - 0.04, T0 + 0.75), up = popUp(t, T0, 0.5), fl2 = smooth(seg(t, T0 + 0.7, T0 + 1.3));
      o.g.position.y = TY + 0.09 * Math.abs(Math.sin(t * 22)) * sh; o.g.rotation.z = 0.07 * Math.sin(t * 34) * sh; o.g.scale.set(1 + 0.05 * sh * Math.sin(t * 28), 1 - 0.05 * sh * Math.sin(t * 28), 1);
      o.lid.position.set(-0.75 * op, o.h * 0.84 + 0.05 * sh + 2.3 * op - 3.2 * op * op, -0.55 * op); o.lid.rotation.set(-1.4 * op, 0, 2.4 * op); o.lid.visible = op < 0.98; if (op === 0) o.lid.position.y = o.h * 0.84 + 0.035 * sh;
      o.glowTop.visible = t > T0 - 0.95; o.glowTop.material.color.setRGB(1, 0.92, 0.66).multiplyScalar(1 + 2.4 * smooth(seg(t, T0 - 0.9, T0)) * (1 - 0.7 * seg(t, T0 + 0.5, T0 + 1.2)));
      o.q.visible = t >= T0 - 0.02; o.q.userData.show(t >= T0 - 0.02, 0.1 + 0.35 * bell(seg(t, T0, T0 + 0.9)), settleSpin(t, T0)); o.q.scale.setScalar(Math.max(0.01, 0.55 + 0.45 * up)); o.q.position.y = TY + 0.3 + 0.68 * up + 0.03 * Math.sin(t * 2.2 + i);
    });
    const hu = popUp(t, f + 0.1, 0.35, 2.4); ho.visible = t > f + 0.1; ho.position.set(1.35, 2.55, -0.2); ho.scale.setScalar(Math.max(0.01, hu)); ho.quaternion.copy(cam.quaternion);
    lampA(t, smooth(seg(t, f, f + 0.4))); fireL.intensity = 8 + 2.5 * Math.sin(t * 12) + 1.5 * Math.sin(t * 7.1); fire.update(t); sp.update(t); conf.update(t);
    const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 0.9, exposure: 1.05, vignette: 0.55, sat: 1.12, tint: [1.04, 1.0, 0.95] };
  } };
}

/* ---------- 1 雪夜村莊 ---------- */
function village(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'village'), last = times[k - 1], S = new THREE.Scene();
  sky(S, { top: '#04082a', mid: '#13225a', bot: '#4a5a98', sun: [0, -0.3, -1], sunCol: '#000000' }); stars(S, 1500, R, { minY: 0.08 }); S.fog = new THREE.Fog('#26346e', 26, 90);
  lights(S, { key: '#c4d4ff', keyI: 1.25, keyPos: [-6, 11, 8], rim: '#8aa8ff', rimI: 1.0, hemiSky: '#6a80d0', hemiGround: '#c8d4f0', hemiI: 0.62, size: 11 }); S.userData.envI = 0.35;
  ground(S, '#e6eeff', { rough: 0.95, r: 120 });
  const MX = -1.5, MY = 17, moon = mesh(sphere(3.6, 40, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d0').multiplyScalar(1.25), fog: false }), MX, MY, -34, S, false), mh = halo('#cfdcff', 22, 0.7); mh.position.set(MX, MY, -34.5); mh.material.fog = false; S.add(mh);
  const gap = Math.min(3.6, 15 / k), slotX = i => (i - (k - 1) / 2) * gap, CH = 3.4;
  const homes = nums.map((n, i) => { const h = house(S, slotX(i), 0), q = secretBall(n, 0.42, '#ffe7a0'), g = gift(0.42, i), L = new THREE.PointLight('#ffc070', 1.4, 5, 1.6); S.add(q, g.g); L.position.set(slotX(i) - 0.55, 1.1, 3.1); S.add(L); return { ...h, q, box: g.g, L, x: slotX(i), T0: times[i] }; });
  for (const s of [-1, 1]) { house(S, s * (slotX(k - 1) + 3.7), -1.4, -s * 0.25); house(S, s * (slotX(k - 1) + 7.2), -4, -s * 0.35); } for (let i = 0; i < 5; i++) house(S, -8 + i * 4.2, -8.5 - (i % 2) * 2);
  for (const [x, z, h] of [[-9, 2.2, 3.6], [9.2, 1.8, 3.9], [-6.2, -4.4, 4.4], [6.8, -5.2, 4.8], [-12, -3, 5], [12.5, -4, 5.4], [0.4, -5.4, 4.2], [-3.2, -6.2, 5.0]]) pine(S, x + (Math.abs(x) > 5 ? Math.sign(x) * Math.max(0, (k - 3) * 1.2) : 0), z, h);
  const drift = mat('#f2f7ff', { r: 0.95, sheen: '#ffffff' }); for (let i = 0; i < 16; i++) mesh(sphere(1, 22, 14), drift, R.range(-13, 13), -0.45, R.range(3.4, 6.4), S).scale.set(R.range(1.2, 2.6), R.range(0.55, 0.8), R.range(0.7, 1.3));
  // 村口：雪人與穿雪衣的小孩
  const fx = 1.9; snowman(S, fx + 1.35, 5.0, 0.85, -0.35); const KID = cast('snowkid', { height: 1.15 }, { suit: '#2a7ad8' }).at(fx, 0.12, 5.3, 2.6); S.add(KID.root);
  // 雪橇隊
  const T = group(S), sl = sleigh(); T.add(sl); const SA = cast('santa', { height: 1.12, rest: 'Sit' }, { suit: '#c4161f', pants: '#c4161f', hair: '#ffffff' }); SA.at(-0.28, 0.36, 0, Math.PI / 2); T.add(SA.root);
  const deer = []; for (let i = 0; i < 4; i++) { const g = group(T, 2.15 + Math.floor(i / 2) * 1.35, -0.05, i % 2 ? 0.36 : -0.36), A = makeActor('reindeer', { length: 1.35, yaw: Math.PI / 2 }); if (A) g.add(A.root); else { const b = mat('#8a5a34', { r: 0.9 }); mesh(capsule(0.17, 0.5, 6, 14), b, 0, 0.62, 0, g).rotation.z = Math.PI / 2; mesh(sphere(0.13, 16, 12), b, 0.48, 0.95, 0, g); for (const x of [-0.28, 0.28]) for (const z of [-0.09, 0.09]) mesh(cyl(0.03, 0.025, 0.5, 8), b, x, 0.28, z, g); shadowAll(g); } if (i === 2) mesh(sphere(0.05, 14, 10), glow('#ff3a2a', 3), 0.72, 0.98, 0, g, false); deer.push({ A, g, i }); }
  const reinM = mat('#6a3a1a', { r: 0.7 }); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V3(0.95, 0.6, s * 0.2), V3(1.7, 0.62, s * 0.3), V3(2.6, 0.72, s * 0.24), V3(3.6, 0.74, s * 0.24)]); mesh(new THREE.TubeGeometry(c, 24, 0.012, 6), reinM, 0, 0, 0, T); }
  const FY = CH + 2.15, f = last + 0.62, spd = 3.0;
  const path = t => {   // 飛過每個煙囪上方（T0-0.95 正好到位），最後從月亮前面橫越
    if (t >= f) { const u = (t - f) / (dur + 0.4 - f); return [lerp(-10, 6.5, u), 8.3 + 1.3 * Math.sin(u * Math.PI), -9, 0.16 * Math.cos(u * Math.PI), 1.25]; }
    const pts = homes.map(h => [h.T0 - 0.95, h.x]); let x;
    if (t < pts[0][0]) x = pts[0][1] - (pts[0][0] - t) * spd * 1.5; else { const j = pts.findIndex((p, i) => i < pts.length - 1 && t < pts[i + 1][0]); if (j >= 0) x = lerp(pts[j][1], pts[j + 1][1], ease.inOut(seg(t, pts[j][0] + 0.15, pts[j + 1][0] - 0.1))); else x = pts[pts.length - 1][1] + ease.in(seg(t, pts[pts.length - 1][0] + 0.2, f)) * 9; }
    return [x + 0.95, FY + 0.12 * Math.sin(t * 2.2), 0, 0.03 * Math.sin(t * 1.7), 1];
  };
  const dust = new Particles(3200, { shape: 'star', gravity: [0, -0.5, 0], drag: 1.0, fadeOut: 0.7 }); for (let j = 0; j < 1500; j++) { const tt = R() * (dur + 0.3), [x, y, z, , sc] = path(tt); dust.add([x + R.range(-1.6, 2.6) * sc, y + R.range(-0.2, 0.3), z + R.range(-0.4, 0.4)], [-0.6, R.range(-0.5, 0.1), 0], tt, R.range(0.7, 1.5), R.range(0.05, 0.11), R.pick(['#fff1b0', '#ffd34d', '#ffffff', '#bfe0ff']), 2.6); }
  homes.forEach(o => { dust.burst({ t: o.T0, n: 150, at: [o.x, CH + 0.1, 0], r: 0.12, dir: [0, 1, 0.1], cone: 0.7, speed: [2, 5.5], life: [0.6, 1.3], size: [0.05, 0.12], colors: ['#fff6c8', '#ffd34d', '#ff8a8a', '#8affb0'], k: 3, R }); }); dust.done(); S.add(dust.points);
  const puff = new Particles(260, { shape: 'smoke', add: false, drag: 1.2, grow: 3, opacity: 0.55, gravity: [0, 0.3, 0] }); homes.forEach(o => puff.burst({ t: o.T0 - 0.3, n: 34, at: [o.x, CH + 0.05, 0], r: 0.12, dir: [0, 1, 0], cone: 0.8, speed: [0.6, 1.8], life: [0.8, 1.4], size: [0.2, 0.4], colors: ['#eef4ff'], k: 1, R })); puff.done(); S.add(puff.points);
  const snow = snowfall(S, R, dur, 900, [15, 12, -12, 8]);
  const mx = label('Merry Christmas！', { w: 1400, h: 260, fg: '#fff6d8', stroke: '#b3121c', sw: 24, glow: '#ffcf6a', size: 150, width: 7.5, emit: 1.35 }); S.add(mx);
  const cam = cam0(), keys = [], L = lead(times, k, 1.5), f0 = times[0] - L, x0 = homes[0].x;
  shot(keys, 0, 2.1, [x0 - 6.5, 1.5, 11.5], [x0 - 3.5, 5.0, 0], [x0 - 3.4, 2.6, 10.5], [x0 - 1.8, 4.7, 0], 44, 44, 'out');
  if (f0 - 2.1 > 0.6) shot(keys, 2.1, f0, [fx - 0.6, 1.5, 8.4], [fx - 0.6, 2.4, 0], [fx - 1.2, 1.8, 9.2], [x0, 4.4, 0], 42, 42);
  homes.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : f; shot(keys, T0 - L, T0 - 0.12, [o.x - 2.4, 4.6, 7.4], [o.x - 0.2, 4.9, 0], [o.x + 0.6, 4.6, 6.2], [o.x + 0.1, 3.85, 0], 44, 42); shot(keys, T0 - 0.12, nx, [o.x + 0.35, 4.55, 4.7], [o.x, 3.8, 0], [o.x - 0.5, 4.75, 5.8], [o.x, 3.9, 0], 42, 42, 'out'); });
  shot(keys, f, dur + 0.5, [-0.4, 2.2, 13.2], [-0.8, 8.2, -20], [0.4, 1.9, 14.2], [-0.6, 8.0, -20], 48, 48, 'lin');
  const { rig, cuts } = rigOf(keys);
  const pK = [[0, 'Wave'], [2.0, 'LookUp'], ...times.flatMap(T0 => [[T0 - 0.1, 'Cheer'], [T0 + 1.2, 'LookUp']]).filter(q => q[0] < f), [f, 'Wave']], pS = [[0, 'SitWave'], [2.4, 'Sit'], [f, 'SitWave']];
  return { scene: S, camera: cam, update(t, H) {
    rig(cam, t, { shake: H.shake * 0.5, hand: 0.03 });
    const [x, y, z, rz, sc] = path(t); T.position.set(x, y, z); T.rotation.set(0.04 * Math.sin(t * 1.3), 0, rz); T.scale.setScalar(sc);
    deer.forEach(d => { d.A?.pose('Gallop', t * 1.05 + (d.i % 2) * 0.36 + Math.floor(d.i / 2) * 0.17); d.g.position.y = -0.05 + 0.09 * Math.sin(t * 8 + d.i * 1.7); }); SA.act(t, pS); KID.act(t, pK); KID.root.rotation.y = t > f ? 0.35 : 2.6;
    homes.forEach((o, i) => {
      const T0 = o.T0, d = seg(t, T0 - 0.95, T0 - 0.32), glowK = smooth(seg(t, T0 - 0.35, T0)), up = popUp(t, T0, 0.55, 1.7);
      o.box.visible = t > T0 - 0.97 && t < T0 - 0.33; o.box.position.set(lerp(o.x - 0.1, o.x, d), lerp(FY + 0.35, CH - 0.35, ease.in(d)), 0); o.box.rotation.set(d * 4, d * 5, d * 2); o.box.scale.setScalar(lerp(1, 0.62, seg(d, 0.6, 1)));
      const wob = bell(seg(t, T0 - 0.34, T0 + 0.12)); o.h.scale.set(1 + 0.045 * wob * Math.sin(t * 40), 1 + 0.05 * wob, 1); o.h.rotation.z = 0.018 * wob * Math.sin(t * 36); o.gl.material.color.setRGB(1, 0.8, 0.4).multiplyScalar(1.2 + 4 * glowK * (1 - 0.7 * seg(t, T0 + 0.6, T0 + 1.6)));
      o.L.intensity = 1.4 + 9 * glowK * (1 - 0.6 * seg(t, T0 + 0.6, T0 + 1.6));
      o.q.visible = t >= T0 - 0.02; o.q.userData.show(t >= T0 - 0.02, 0.12 + 0.35 * bell(seg(t, T0, T0 + 0.9)), settleSpin(t, T0)); o.q.position.set(o.x, CH + lerp(-0.2, 0.82, up) + 0.05 * Math.sin(t * 1.9 + i), 0); o.q.scale.setScalar(Math.max(0.01, 0.4 + 0.6 * up));
    });
    const mu = popUp(t, f + 0.45, 0.5, 1.8); mx.visible = t > f + 0.45; mx.position.set(0, 5.9, -3); mx.scale.setScalar(Math.max(0.01, mu)); mx.quaternion.copy(cam.quaternion);
    dust.update(t); puff.update(t); snow.update(t); const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 1.15, exposure: 1.05, vignette: 0.55, sat: 1.1, tint: [0.97, 1.0, 1.05] };
  } };
}

/* ---------- 2 聖誕樹廣場 ---------- */
function plaza(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'plaza'), last = times[k - 1], S = new THREE.Scene();
  sky(S, { top: '#0a0a2c', mid: '#2a2458', bot: '#7a5a8a', sun: [0, -0.3, -1], sunCol: '#000000' }); stars(S, 1300, R, { minY: 0.12 }); S.fog = new THREE.Fog('#3a3260', 24, 70);
  lights(S, { key: '#ffe2c0', keyI: 1.5, keyPos: [5, 10, 8], rim: '#8ab0ff', rimI: 1.1, hemiSky: '#8a8ad8', hemiGround: '#d8d0e8', hemiI: 0.6, size: 9 }); S.userData.envI = 0.4;
  ground(S, '#e8ecfa', { rough: 0.95, r: 90 }); const pv = mesh(new THREE.CircleGeometry(6.2, 64), mat('#ffffff', { map: stones([176, 172, 190], { rep: [5, 5] }), r: 0.85 }), 0, 0.015, 0.4, S); pv.rotation.x = -Math.PI / 2; pv.castShadow = false;
  for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.317; house(S, Math.sin(a) * 11.5, 2 - Math.cos(a) * 11.5, -a); } for (const [x, z, h] of [[-7.6, -4.4, 4.2], [7.8, -4.2, 4.6], [-9.5, 0.4, 3.6], [9.6, 0.2, 3.8]]) pine(S, x, z, h);
  // 大聖誕樹：H＝7.4 公尺；樹形半徑 rAt(y)
  const TH = 7.4, TZ = -0.9, kS = TH / 6.95, tree = group(S, 0, 0, TZ), tr = pine(tree, 0, 0, TH); tr.rotation.y = 0.4; const rAt = y => (1.74 - 0.262 * (y / kS - 1)) * kS;
  mesh(cyl(1.15, 1.3, 0.34, 40), mat('#c4161f', { r: 0.6, cc: 0.3 }), 0, 0.17, 0, tree); mesh(new THREE.TorusGeometry(1.16, 0.05, 10, 50), metal('#f0c050', 0.25), 0, 0.34, 0, tree).rotation.x = Math.PI / 2;
  const spiral = Array.from({ length: 170 }, (_, i) => { const u = i / 169, y = 1.55 + u * 5.2, a = u * TAU * 7.5; return [Math.cos(a) * rAt(y) * 0.99, y, Math.sin(a) * rAt(y) * 0.99]; }), lamps = fairy(tree, spiral, 0.052);
  const deco = ['#d8202a', '#f0c050', '#2a6ad8', '#e8e8f4']; for (let i = 0; i < 44; i++) { const y = R.range(1.6, 6.2), a = R() * TAU; if (Math.cos(a - Math.PI / 2) > 0.45 && y > 2.0 && y < 4.7) continue; mesh(sphere(0.12, 20, 14), mat(deco[i % 4], { r: 0.15, cc: 1, m: 0.4 }), Math.cos(a) * rAt(y), y - 0.1, Math.sin(a) * rAt(y), tree); }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.48; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const starM = glow('#ffd45a', 1), star = mesh(new THREE.ExtrudeGeometry(st, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04 }), starM, 0, TH + 0.3, -0.05, tree, false), sr = rays('#ffe7a0', 7, 16, 0.9), sh = halo('#ffdf8a', 4.5, 1.2); sr.position.set(0, TH + 0.3, TZ - 0.1); sh.position.copy(sr.position); S.add(sr, sh);
  const orn = nums.map((n, i) => { const a = (i - (k - 1) / 2) * Math.min(0.62, 1.9 / k), y = k === 1 ? 3.0 : 2.45 + (i % 2) * 1.25, r = rAt(y) + 0.2, q = secretBall(n, 0.32, '#ffe7a0', { plain: deco[i % 3] }); S.add(q); const cap = group(q, 0, 0.32, 0); mesh(cyl(0.06, 0.07, 0.07, 14), metal('#f0c050', 0.25), 0, 0.02, 0, cap); mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 16), metal('#f0c050', 0.25), 0, 0.09, 0, cap); const ring = shockRing('#ffe7a0', 2); S.add(ring); return { q, a, y, r, ring, T0: times[i], p: V3(Math.sin(a) * r, y, TZ + Math.cos(a) * r), o: V3(Math.sin(a) * (r + 0.75), y, TZ + Math.cos(a) * (r + 0.75)) }; });
  // 樹下禮物、雪人、跳舞的精靈與小孩
  [[-1.5, 0.75, 0.6, 0], [-0.95, 1.15, 0.42, 1], [1.35, 0.95, 0.66, 2], [0.75, 1.3, 0.4, 3], [1.95, 0.55, 0.46, 4], [-2.05, 0.3, 0.46, 3]].forEach(([x, z, w, i]) => { const b = gift(w, i); b.g.position.set(x, 0.02, z); b.g.rotation.y = x * 0.7; S.add(b.g); }); snowman(S, -5.0, 0.3, 1.0, 0.5);
  const SA = cast('santa', { height: 1.98 }, { suit: '#c4161f', pants: '#c4161f', hair: '#ffffff' }).at(-2.75, 0.02, 1.7, 0.5), E1 = cast('elf', { height: 1.3 }, { suit: '#1f8a4c' }).at(2.55, 0.02, 1.8, -0.4), E2 = cast('elfgirl', { height: 1.3 }, { suit: '#d8202a' }).at(3.55, 0.02, 1.25, -0.6), KID = cast('snowkid', { height: 1.12 }, { suit: '#2a7ad8' }).at(4.35, 0.02, 2.2, -0.9); [SA, E1, E2, KID].forEach(c => S.add(c.root));
  const spk = new Particles(3000, { shape: 'star', gravity: [0, -0.9, 0], drag: 1.1 }), conf = new Confetti(420), HAND = V3(-2.35, 1.7, 2.2);
  orn.forEach(o => { for (let j = 0; j < 130; j++) { const u = j / 130, a = u * 20, v = V3(0, 0, 0).lerpVectors(HAND, o.p, u); v.y += Math.sin(u * Math.PI) * 0.7; spk.add([v.x + Math.cos(a) * 0.12, v.y + Math.sin(a) * 0.12, v.z + 0.1], [R.range(-0.2, 0.2), R.range(-0.2, 0.2), 0.1], o.T0 - 0.62 + u * 0.58, R.range(0.35, 0.8), R.range(0.05, 0.11), R.pick(['#fff1b0', '#ffd34d', '#ffffff']), 3); } spk.burst({ t: o.T0, n: 150, at: o.p.toArray(), r: 0.2, speed: [1.4, 4], life: [0.6, 1.3], size: [0.05, 0.12], colors: ['#fff6c8', '#ffd34d', '#ff8a8a', '#8ad8ff'], k: 3, R }); });
  const f = last + 0.6; spk.burst({ t: f + 0.15, n: 420, at: [0, TH + 0.3, TZ], r: 0.3, speed: [2, 7], life: [0.9, 1.9], size: [0.07, 0.16], colors: ['#fff6c8', '#ffd34d', '#ffffff'], k: 3, R }); for (const x of [-4, 4]) conf.burst({ t: f + 0.1, n: 200, at: [x, 0.6, 2], dir: [-x * 0.08, 1, 0], cone: 0.45, speed: [6, 10], R }); spk.done(); conf.done(); S.add(spk.points, conf.mesh);
  const snow = snowfall(S, R, dur, 800, [11, 11, -9, 7]), mx = label('聖誕快樂！', { w: 1024, h: 280, fg: '#fff6d8', stroke: '#b3121c', sw: 26, glow: '#ffcf6a', font: ZH_FONT, size: 190, width: 4.4, emit: 1.35 }); S.add(mx);
  const cam = cam0(), keys = [], L = lead(times, k, 1.35), f0 = times[0] - L;
  shot(keys, 0, 2.1, [5.8, 1.1, 10.5], [0, 4.6, -1], [2.6, 1.6, 9.8], [0, 3.6, -1], 46, 44, 'out'); if (f0 - 2.1 > 0.6) shot(keys, 2.1, f0, [2.0, 1.4, 5.6], [3.2, 1.0, 1.6], [0.2, 1.7, 7.2], [0.4, 2.2, 0], 42, 42);
  orn.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : f; shot(keys, T0 - L, T0 - 0.5, [-0.6, 1.7, 5.9], [-2.0, 1.75, 1.2], [0.2, 2.2, 6.6], [o.p.x * 0.5 - 0.6, 2.4, 0], 42, 42); keys.push({ t: T0 - 0.02, p: [o.p.x * 0.8, o.y - 0.1, 5.2], l: [o.p.x, o.y, 0.6], fov: 40, e: 'inOut' }); keys.push({ t: Math.max(T0 + 0.3, nx), p: [o.o.x * 0.8, o.y + 0.15, 4.9], l: [o.o.x * 0.85, o.y, 0.6], fov: 40, e: 'out' }); });
  shot(keys, f, dur + 0.5, [0, 1.5, 9.6], [0, 3.7, -1], [0, 1.9, 11.4], [0, 4.1, -1], 48, 50, 'out');
  const { rig, cuts } = rigOf(keys), jo = (i, a) => [[0, a], [2.0, i], ...times.flatMap(T0 => [[T0, 'Cheer'], [T0 + 1.5, i]]).filter(q => q[0] < f), [f, 'Cheer']], pS = [[0, 'Wave'], [2.0, 'Idle'], ...times.flatMap(T0 => [[T0 - 1.15, 'Present', false], [T0 + 0.6, 'Laugh'], [T0 + 1.7, 'Idle']]).filter(q => q[0] < f), [f, 'Laugh'], [f + 1.0, 'Wave']], p1 = jo('Dance', 'Wave'), p2 = jo('Clap', 'Dance'), p3 = jo('LookUp', 'Wave');
  return { scene: S, camera: cam, update(t, H) {
    rig(cam, t, { shake: H.shake * 0.5, hand: 0.028 }); const all = smooth(seg(t, f, f + 0.5));
    SA.act(t, pS); E1.act(t, p1); E2.act(t + 0.1, p2); KID.act(t, p3); SA.root.rotation.y = 0.5 + 0.5 * peak(t, times, -1.2, 0.3); lamps(t, Math.max(all, 0.6 * peak(t, times, -0.05, 0.6)));
    orn.forEach((o, i) => { const T0 = o.T0, on = t >= T0, u = ease.outBack(seg(t, T0, T0 + 0.6), 1.6); o.q.userData.show(on, on ? 0.14 + 0.4 * bell(seg(t, T0, T0 + 0.9)) : 0, o.a * 0.7 + settleSpin(t, T0, 1)); o.q.position.lerpVectors(o.p, o.o, u); o.q.position.y += on ? 0.03 * Math.sin(t * 1.9 + i) : 0; o.q.rotation.z = on ? 0 : 0.09 * Math.sin(t * 2.2 + i) + 0.2 * Math.sin(t * 30) * bell(seg(t, T0 - 0.4, T0)); o.q.scale.setScalar(1 + 0.32 * u); o.ring.position.copy(o.o); o.ring.quaternion.copy(cam.quaternion); o.ring.userData.anim(t, T0, 3.2, 0.6); });
    starM.color.setRGB(1, 0.83, 0.36).multiplyScalar(0.8 + 2.6 * all); star.scale.setScalar(1 + 0.35 * bell(seg(t, f, f + 0.6))); star.rotation.y = 0.5 * Math.sin(t * 0.8); sr.visible = all > 0; sr.quaternion.copy(cam.quaternion); sr.rotateZ(t * 0.5); sr.material.opacity = 0.5 * all; sh.material.opacity = 0.12 + 0.4 * all;
    const mu = popUp(t, f + 0.5, 0.45, 2); mx.visible = t > f + 0.5; mx.position.set(0, 5.6, 1.4); mx.scale.setScalar(Math.max(0.01, mu)); mx.quaternion.copy(cam.quaternion);
    spk.update(t); conf.update(t); snow.update(t); const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 1.1, exposure: 1.05, vignette: 0.5, sat: 1.14 };
  } };
}
export const SCENES = { santa: X => [workshop, village, plaza][X.v](X) };
