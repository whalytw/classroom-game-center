/* 賓果連線 — 3D 開獎動畫（七）：海盜尋寶
   演出變化：0 荒島挖寶（鸚鵡帶路，海盜挖出寶箱）、1 海怪來襲（克拉肯的觸手捲著號碼球）、2 骷髏船艙（寶箱怪吐出號碼） */
import { THREE } from './bg-3d.js?v=bg18';
import {
  lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label,
  Particles, Confetti, Debris, sky, stars, lights, spot, beamCone, shockRing, cutFx, ZH_FONT
} from './bg-3d-kit.js?v=bg18';
import { makeActor } from './bg-3d-models.js?v=bg18';
import { palm, Tube } from './bg-3d-parts.js?v=bg18';
import { ocean, waveHjs, cloud } from './bg-3d-a3.js?v=bg18';
import { TAU, V3, cam0, shot, rigOf, shadowAll, lead, peak, cast, hold, sword, shovel, secretBall, popUp, settleSpin, planks, chest } from './bg-3d-cast.js?v=bg18';

const PIR = { suit: '#7a1a22', pants: '#2a2420', hair: '#1a1210' };
/* 噴出來的金幣 */
const coinGeo = () => { const g = new THREE.CylinderGeometry(0.075, 0.075, 0.018, 20); return g; };
function coins(S, R, list) {   // list：[{ t, at, n, floor, up }]
  const d = new Debris(coinGeo(), mat('#ffc83a', { r: 0.25, m: 0.45, e: '#b87a10', ei: 0.45 }), list.flatMap(o => Array.from({ length: o.n }, () => ({ p: [o.at[0] + R.range(-0.2, 0.2), o.at[1], o.at[2] + R.range(-0.1, 0.1)], v: [R.range(-1.7, 1.7), R.range(2.4, 4.8) * (o.up || 1), R.range(-0.6, 1.9)], t0: o.t + R() * 0.12, spin: [R.range(-12, 12), R.range(-12, 12), R.range(-6, 6)], s: R.range(0.75, 1.15), floor: o.floor ?? 0, bounce: 0.35 }))));
  S.add(d.mesh); return d;
}
function barrel(parent, x, z, h = 0.9, y = 0, lie = false) {
  const t = planks(['#8a5a30', '#7a4e28', '#96653a'], 10), g = group(parent, x, y, z), r = h * 0.36, w = mesh(lathe([[r * 0.8, 0], [r * 0.95, h * 0.22], [r, h * 0.5], [r * 0.95, h * 0.78], [r * 0.8, h]], 26), mat('#ffffff', { map: t, r: 0.75 }), 0, 0, 0, g); t.rotation = Math.PI / 2; t.repeat.set(1, 3);
  mesh(cyl(r * 0.8, r * 0.8, 0.02, 26), mat('#6a4424', { r: 0.8 }), 0, h - 0.03, 0, g); for (const [u, q] of [[0.1, 0.9], [0.27, 0.985], [0.73, 0.985], [0.9, 0.9]]) mesh(cyl(r * q + 0.012, r * q + 0.012, h * 0.055, 28, true), metal('#6a6e78', 0.45), 0, h * u, 0, g);
  if (lie) { g.rotation.set(0, 0.4, Math.PI / 2); g.position.y = y + r; } return shadowAll(g);
}
/* 遠方的海盜船：船身、三根桅杆、鼓起來的帆 */
function ship(parent, x, y, z, s, ry) {
  const g = group(parent, x, y, z), hull = mat('#5a3218', { r: 0.8 }), sail = mat('#f2e8d0', { r: 0.9, side: THREE.DoubleSide }), blk = mat('#1a1a20', { r: 0.8, side: THREE.DoubleSide }); g.scale.setScalar(s); g.rotation.y = ry;
  const sh = new THREE.Shape(); sh.moveTo(-3.2, 1.5); sh.lineTo(-3.0, 0.2); sh.quadraticCurveTo(-2.4, -0.6, 0, -0.6); sh.quadraticCurveTo(2.6, -0.6, 3.6, 1.1); sh.lineTo(2.2, 0.8); sh.lineTo(-1.6, 0.8); sh.lineTo(-1.8, 1.5); sh.closePath();
  mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.35, bevelSegments: 4 }), hull, 0, 0, -0.65, g); mesh(rbox(5.4, 0.12, 2.05, 0.03), mat('#d8a84a', { r: 0.5 }), 0, 0.55, 0, g);
  [[-1.7, 3.6], [0.1, 4.6], [1.9, 3.6]].forEach(([mx, h], i) => { mesh(cyl(0.05, 0.08, h, 10), hull, mx, 0.6 + h / 2, 0, g); for (let j = 0; j < 2; j++) { const w = (1.9 - j * 0.5) * (i === 1 ? 1.15 : 1), hh = 1.35 - j * 0.25, sg = new THREE.PlaneGeometry(w, hh, 8, 6), p = sg.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, 0.35 * Math.cos(p.getX(q) / w * Math.PI) * Math.cos(p.getY(q) / hh * 2)); sg.computeVertexNormals(); const m = mesh(sg, i === 1 && j === 0 ? blk : sail, mx + 0.05, 1.55 + j * 1.55 + (i === 1 ? 0.3 : 0), 0, g); m.rotation.y = Math.PI / 2; } });
  const fl = mesh(new THREE.PlaneGeometry(0.8, 0.45), blk, 0.5, 5.35, 0, g); return shadowAll(g);
}
/* 鸚鵡：沒有骨架，用程式蹦跳；沒載到就用程式畫的 */
function parrot(h = 0.55) {
  const A = makeActor('parrot', { height: h, pet: true }), g = new THREE.Group(); if (A) { g.add(A.root); return { g, pose: (c, t) => A.pose(c, t) }; }
  const r = mat('#e8202a', { r: 0.6 }); mesh(sphere(0.14, 18, 14), r, 0, 0.24, 0, g).scale.set(0.9, 1.3, 0.9); mesh(sphere(0.1, 18, 14), r, 0, 0.45, 0.03, g); mesh(new THREE.ConeGeometry(0.04, 0.1, 10), mat('#2a2a2a'), 0, 0.43, 0.14, g).rotation.x = 2.0; for (const s of [-1, 1]) { mesh(sphere(0.1, 14, 10), mat('#2a5ad8', { r: 0.6 }), s * 0.12, 0.24, -0.02, g).scale.set(0.4, 1.1, 0.8); mesh(sphere(0.018, 8, 6), mat('#111'), s * 0.05, 0.48, 0.11, g); } g.scale.setScalar(h / 0.55); return { g: shadowAll(g), pose() {} };
}

/* ---------- 0 荒島挖寶 ---------- */
function island(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'island'), last = times[k - 1], S = new THREE.Scene();
  sky(S, { top: '#1f7ad8', mid: '#8ad0ff', bot: '#fff0d0', sun: [0.45, 0.42, -0.8], sunCol: '#fff4d0' }); S.fog = new THREE.Fog('#c8e8f8', 40, 150);
  lights(S, { key: '#fff0d4', keyI: 2.7, keyPos: [6, 11, 6], rim: '#bfe6ff', rimI: 1.0, hemiSky: '#c8e8ff', hemiGround: '#d8b880', hemiI: 0.8, size: 8 }); S.userData.envI = 0.55;
  const sea = ocean(S, '#12a0c0'); sea.w.position.y = -0.62;
  const sandT = canvasTex(512, 512, (g, w) => { g.fillStyle = '#ecd49a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const c = Math.random(); g.fillStyle = c < 0.5 ? 'rgba(160,120,60,.16)' : 'rgba(255,250,225,.3)'; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } g.strokeStyle = 'rgba(170,130,70,.16)'; g.lineWidth = 5; for (let i = 0; i < 12; i++) { g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, i * 44 + 10 * Math.sin(x / 40 + i)); g.stroke(); } }); sandT.wrapS = sandT.wrapT = THREE.RepeatWrapping; sandT.repeat.set(5, 5);
  const sandM = mat('#ffffff', { map: sandT, r: 0.98 }), beach = mesh(lathe([[14.5, -1.5], [11.2, -0.55], [9.4, -0.12], [8.4, 0], [0.01, 0.001]], 72), sandM, 0, 0, -0.6, S); { const p = beach.geometry.attributes.position, uv = beach.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); } beach.scale.z = 0.72;
  for (const [x, z, o] of [[-5.2, -3.4, { h: 4.6, bend: 1.2, s: 1.15 }], [-6.4, -2.0, { h: 3.6, bend: 1.5, s: 1 }], [5.4, -3.6, { h: 4.9, bend: -1.3, s: 1.2 }], [6.7, -1.9, { h: 3.5, bend: -0.9, s: 0.95 }], [3.4, -5.0, { h: 4.1, bend: 0.8, s: 1 }]]) palm(S, x, z, { y: 0, yaw: x, ...o });
  const rk = mat('#8a8478', { r: 0.95 }); for (const [x, z, s] of [[-7.3, 0.6, 0.8], [7.4, 0.4, 0.9], [-3.7, -4.6, 0.7], [1.2, -5.0, 0.9], [8.1, -1, 0.55]]) { const m = mesh(new THREE.DodecahedronGeometry(s, 1), rk, x, s * 0.25, z, S); m.scale.y = 0.7; m.rotation.set(s, x, 0); }
  ship(S, -17, -0.3, -34, 1.7, 0.5); const cl = [[-20, 15, -60, 3], [14, 18, -70, 3.8], [34, 12, -66, 3]].map(c => cloud(S, c[0], c[1], c[2], c[3], R));
  // 沙灘上的雜物：木桶、插著的木牌（藏寶地圖）、貝殼
  barrel(S, -4.3, -1.7, 0.95); barrel(S, -5.1, -1.2, 0.8, 0, true); const map = group(S, 4.5, 0, -1.8); mesh(cyl(0.05, 0.06, 1.5, 10), mat('#7a5230', { r: 0.9 }), 0, 0.75, 0, map); const mt = canvasTex(512, 400, (g, w, h) => { g.fillStyle = '#e8cf9a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5020'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#b8d08a'; g.beginPath(); g.ellipse(w * 0.5, h * 0.52, 170, 110, 0.1, 0, 7); g.fill(); g.setLineDash([20, 16]); g.strokeStyle = '#5a3a18'; g.beginPath(); g.moveTo(90, 330); g.bezierCurveTo(180, 180, 260, 320, 350, 170); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d01a1a'; g.lineWidth = 20; g.beginPath(); g.moveTo(330, 135); g.lineTo(385, 195); g.moveTo(385, 135); g.lineTo(330, 195); g.stroke(); }); mesh(rbox(1.25, 0.95, 0.05, 0.02), mat('#8a5c32', { r: 0.9 }), 0, 1.35, 0.02, map); mesh(new THREE.PlaneGeometry(1.12, 0.84), mat('#ffffff', { map: mt, r: 0.95 }), 0, 1.35, 0.055, map, false); map.rotation.y = -0.45;
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.85, 7.4 / k), Z = 0.6, xM = mat('#d01a1a', { r: 0.9 });
  const spots = nums.map((n, i) => { const x = slotX(i), c = chest(0.98), q = secretBall(n, 0.33, '#ffdf8a'), mk = group(S, x, 0.012, Z), mound = mesh(sphere(0.62, 28, 14), sandM, x, -0.05, Z, S); c.g.position.set(x, -0.95, Z); S.add(c.g, q); for (const s of [-1, 1]) mesh(rbox(0.62, 0.02, 0.13, 0.008), xM, 0, 0.006, 0, mk).rotation.y = s * Math.PI / 4; const ring = shockRing('#ffe7a0', 2); S.add(ring); return { ...c, q, mk, mound, ring, x, T0: times[i] }; });
  const P = cast('pirate', { height: 1.9 }, PIR), PT = parrot(0.62); S.add(P.root, PT.g); hold(P, 'R', shovel());
  const dirt = new Particles(1100, { shape: 'smoke', add: false, drag: 1.5, grow: 2.2, gravity: [0, -1.6, 0], opacity: 0.7 }), sp = new Particles(1300, { shape: 'star', gravity: [0, -2.4, 0], drag: 1.2 });
  spots.forEach(o => { for (let j = 0; j < 50; j++) dirt.add([o.x + R.range(-0.3, 0.3), 0.08, Z + R.range(-0.2, 0.2)], [R.range(-1, 1), R.range(1, 2.6), R.range(-0.4, 1)], o.T0 - 1.15 + j * 0.018, R.range(0.5, 0.95), R.range(0.08, 0.2), '#e0c080', 1); dirt.burst({ t: o.T0 - 0.36, n: 70, at: [o.x, 0.05, Z], r: 0.45, flatY: 0.05, dir: [0, 1, 0.2], cone: 1.2, speed: [1, 3], life: [0.6, 1.2], size: [0.15, 0.35], colors: ['#ecd49a', '#d8b878'], k: 1, R }); sp.burst({ t: o.T0, n: 130, at: [o.x, 0.55, Z], r: 0.25, dir: [0, 1, 0.1], cone: 0.95, speed: [1.6, 4.2], life: [0.6, 1.3], size: [0.04, 0.1], colors: ['#fff6c8', '#ffd34d', '#ffffff'], k: 3, R }); }); dirt.done(); sp.done(); S.add(dirt.points, sp.points);
  const f = last + 0.6, cn = coins(S, R, [...spots.map(o => ({ t: o.T0, at: [o.x, 0.42, Z], n: 22 })), ...spots.flatMap((o, i) => [0, 1, 2].map(j => ({ t: f + 0.1 + i * 0.08 + j * 0.3, at: [o.x, 0.42, Z], n: Math.ceil(26 / k), up: 1.25 })))]);
  const yo = label('Yo-ho-ho！', { w: 1024, h: 280, bg: '#fff6dc', border: '#5a3218', bw: 18, radius: 130, fg: '#a01a1a', size: 150, width: 1.9, emit: 1.0 }); S.add(yo);
  const cam = cam0(), keys = [], L = lead(times, k, 1.35), f0 = times[0] - L;
  shot(keys, 0, 2.1, [-7.5, 2.6, 9.5], [-0.5, 1.4, -2], [-3.6, 1.9, 7.4], [0, 1.1, -0.4], 44, 42, 'out'); if (f0 - 2.1 > 0.6) shot(keys, 2.1, f0, [spots[0].x + 2.4, 1.0, 3.6], [spots[0].x + 0.4, 0.75, 0.4], [spots[0].x + 1.6, 1.4, 3.9], [spots[0].x, 0.9, 0.3], 40, 40);
  spots.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : f; shot(keys, T0 - L, T0 - 0.1, [o.x + 1.7, 1.5, 4.0], [o.x - 0.25, 0.85, 0.2], [o.x + 0.8, 1.45, 3.4], [o.x - 0.1, 0.75, 0.4], 40, 40); shot(keys, T0 - 0.1, nx, [o.x + 0.5, 1.45, 3.4], [o.x, 0.95, 0.5], [o.x * 0.75, 1.7, 4.8], [o.x * 0.8, 1.0, 0.2], 40, 42, 'out'); });
  shot(keys, f, dur + 0.5, [1.4, 1.2, 5.2], [0, 1.25, 0], [-0.8, 1.9, 7.0], [0, 1.35, 0], 42, 44, 'out');
  const { rig, cuts } = rigOf(keys), who = t => { let i = spots.findIndex((o, j) => t < (j < k - 1 ? times[j + 1] - L : 99)); return i < 0 ? k - 1 : i; };
  const plan = [[0, 'Wave'], ...(f0 > 2.6 ? [[0.0, 'Look'], [2.1, 'Point', false]] : [[0.0, 'Look']]), ...times.flatMap(T0 => [[T0 - 1.3, 'Dig'], [T0 - 0.32, 'Look'], [T0 + 0.05, 'Cheer'], [T0 + 1.5, 'Idle']]).filter(q => q[0] < f), [f, 'Laugh'], [f + 1.1, 'Cheer']];
  return { scene: S, camera: cam, update(t, H) {
    rig(cam, t, { shake: H.shake, hand: 0.03 }); sea.U.value = t; const i = who(t), o = spots[i];
    P.at(o.x - 0.98, 0, Z - 0.42, t > f ? 0.45 : 1.0); P.act(t, plan);
    // 鸚鵡先跳到下一個叉叉旁邊等
    let px = -4.6, pz = 1.1, py = 0; spots.forEach((s, j) => { const a = j ? times[j - 1] + 1.45 : 0.5, b = j ? s.T0 - L - 0.05 : Math.max(1.9, f0 - 0.4); if (t > a) { const u = seg(t, a, b), x0 = j ? spots[j - 1].x + 0.92 : -4.6; px = lerp(x0, s.x + 0.92, ease.inOut(u)); pz = lerp(j ? 1.0 : 1.1, 1.0, u); py = u < 1 ? 0.34 * Math.abs(Math.sin(u * Math.PI * (j ? 3 : 6))) : 0; } });
    PT.g.position.set(px, py, pz); PT.g.rotation.y = py > 0.01 ? 1.2 : -0.75; const joy = peak(t, times, -0.05, 1.3) > 0 || t > f; PT.pose(joy ? 'Jump' : 'Idle', t);
    spots.forEach((s, j) => {
      const T0 = s.T0, dg = seg(t, T0 - 1.2, T0 - 0.35), rise = ease.outBack(seg(t, T0 - 0.38, T0 - 0.08), 1.6), op = ease.outBack(seg(t, T0 - 0.08, T0 + 0.3), 1.4), up = popUp(t, T0, 0.55, 1.6);
      s.mk.visible = dg < 0.25; s.mound.scale.set(1 + 0.15 * dg, 0.32 * (0.3 + dg), 0.8); s.mound.position.set(s.x + 0.15 * dg, -0.1, Z - 0.35 * dg); s.g.visible = t > T0 - 0.4; s.g.position.y = lerp(-0.95, -0.06, rise); s.g.rotation.z = 0.05 * Math.sin(t * 40) * bell(seg(t, T0 - 0.35, T0));
      s.lid.rotation.x = -1.95 * op; s.inner.visible = t > T0 - 0.08; s.q.visible = t >= T0 - 0.02; s.q.userData.show(t >= T0 - 0.02, 0.1 + 0.35 * bell(seg(t, T0, T0 + 0.9)), settleSpin(t, T0)); s.q.position.set(s.x, 0.3 + 0.95 * up + 0.04 * Math.sin(t * 2 + j), Z + 0.05); s.q.scale.setScalar(Math.max(0.01, 0.5 + 0.5 * up)); s.ring.position.set(s.x, 1.2, Z); s.ring.quaternion.copy(cam.quaternion); s.ring.userData.anim(t, T0, 3, 0.6);
    });
    const yu = popUp(t, f + 0.25, 0.4, 2.2); yo.visible = t > f + 0.25; yo.position.set(P.root.position.x + (k > 1 ? -0.4 : 0.9), 2.45, 0.2); yo.scale.setScalar(Math.max(0.01, yu)); yo.quaternion.copy(cam.quaternion);
    cl.forEach((c, j) => { c.position.x += 0; }); dirt.update(t); sp.update(t); cn.update(t); const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 0.65, exposure: 0.96, vignette: 0.45, sat: 1.14 };
  } };
}

/* ---------- 1 海怪來襲 ---------- */
function kraken(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'kraken'), last = times[k - 1], S = new THREE.Scene();
  sky(S, { top: '#060a18', mid: '#1a2c44', bot: '#4a6472', sun: [0, -0.4, -1], sunCol: '#000000' }); S.fog = new THREE.Fog('#32495a', 16, 75);
  for (const [x, y, z, s] of [[-16, 13, -34, 4.2], [2, 15, -40, 5], [18, 13, -36, 4.6], [-30, 16, -46, 5], [32, 15, -44, 5]]) { const c = cloud(S, x, y, z, s, R); c.traverse(o => { if (o.isMesh) { o.material = mat('#38465a', { r: 1 }); } }); }
  const LT = lights(S, { key: '#cfe0f0', keyI: 1.5, keyPos: [5, 10, 7], rim: '#7ad8d0', rimI: 1.6, hemiSky: '#7a9ab8', hemiGround: '#2a2420', hemiI: 0.6, size: 8 }); S.userData.envI = 0.4;
  const sea = ocean(S, '#1a4a58'); sea.w.position.y = -1.5; const D = 0;   // 甲板高度 0，海面在 -1.5
  const deck = mesh(rbox(13, 0.2, 5.6, 0.04), mat('#ffffff', { map: planks(['#8a5c34', '#7d522e', '#97683e'], 8, { rep: [3, 1.4] }), r: 0.7, cc: 0.35 }), 0, -0.1, 0.7, S), wd = mat('#5a3620', { r: 0.8 }), hullM = mat('#ffffff', { map: planks(['#5a3620', '#4e2e1a', '#644028'], 6, { rep: [4, 1] }), r: 0.85 }); mesh(rbox(13, 1.8, 0.2, 0.03), hullM, 0, -1.05, -2.1, S);
  mesh(rbox(13, 0.12, 0.24, 0.04), wd, 0, 0.82, -2.0, S); mesh(rbox(13, 0.1, 0.16, 0.03), wd, 0, 0.06, -2.0, S); for (let i = 0; i < 19; i++) mesh(lathe([[0.045, 0], [0.075, 0.12], [0.04, 0.3], [0.075, 0.5], [0.045, 0.72]], 14), wd, -6.3 + i * 0.7, 0.08, -2.0, S);
  // 主桅、帆、繩梯、木桶、火砲、船燈
  mesh(cyl(0.2, 0.26, 9, 20), wd, -4.3, 4.4, -0.9, S); mesh(cyl(0.08, 0.08, 6, 12), wd, -4.3, 5.6, -0.9, S).rotation.z = Math.PI / 2; const sg = new THREE.PlaneGeometry(5.6, 3.6, 16, 10), sp0 = sg.attributes.position; for (let i = 0; i < sp0.count; i++) sp0.setZ(i, 0.8 * Math.cos(sp0.getX(i) / 5.6 * Math.PI) * (0.6 - sp0.getY(i) / 6)); sg.computeVertexNormals(); const sail = mesh(sg, mat('#d8ccb0', { r: 0.95, side: THREE.DoubleSide }), -4.3, 7.5, -0.7, S);
  for (let i = 0; i < 9; i++) mesh(cyl(0.015, 0.015, 1.3 - i * 0.1, 6), mat('#a88a5a', { r: 1 }), -5.7 + i * 0.12, 0.9 + i * 0.5, -1.7 + i * 0.06, S).rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const r = mesh(cyl(0.02, 0.02, 5.2, 6), mat('#a88a5a', { r: 1 }), -5.2 + s * 0.38, 3.2, -1.4, S); r.rotation.z = -0.22 + s * 0.1; }
  barrel(S, 4.6, -1.2, 1.0); barrel(S, 5.4, -0.9, 0.95); barrel(S, 5.0, -0.2, 0.75); const cg = group(S, 3.6, 0, -1.2); mesh(cyl(0.16, 0.22, 1.2, 24), metal('#2a2e36', 0.5), 0, 0.5, -0.25, cg).rotation.x = -Math.PI / 2 + 0.12; mesh(rbox(0.5, 0.26, 0.8, 0.04), wd, 0, 0.24, 0.05, cg); for (const s of [-1, 1]) for (const z of [-0.2, 0.3]) mesh(cyl(0.13, 0.13, 0.07, 18), wd, s * 0.28, 0.13, z, cg).rotation.z = Math.PI / 2; shadowAll(cg);
  const lamp = group(S, -4.3, 3.0, -0.55), lampL = new THREE.PointLight('#ffb45a', 12, 9, 1.4); mesh(cyl(0.13, 0.13, 0.3, 8), glow('#ffcf7a', 2.2), 0, 0, 0, lamp, false); mesh(new THREE.ConeGeometry(0.2, 0.16, 8), metal('#3a3430', 0.5), 0, 0.23, 0, lamp); mesh(cyl(0.16, 0.16, 0.05, 8), metal('#3a3430', 0.5), 0, -0.17, 0, lamp); lampL.position.set(-3.8, 2.8, 0.5); S.add(lampL); const front = new THREE.PointLight('#ffe0b8', 9, 9, 1.4); front.position.set(1.5, 3.0, 4.2); S.add(front);
  // 克拉肯本體：從海裡升起來
  const KA = makeActor('kraken', { height: 7.4 }), KG = group(S, 0.4, -9, -8.2); if (KA) { KA.model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color('#5a1420'); o.material.emissiveIntensity = 0.25; } }); KG.add(KA.root); } else { const m = mat('#8a2a3a', { r: 0.5, cc: 0.6 }); mesh(sphere(1.9, 36, 26), m, 0, 4.6, 0, KG).scale.set(1, 1.35, 1); for (const s of [-1, 1]) { mesh(sphere(0.42, 22, 16), mat('#ffd84a', { r: 0.2, cc: 1 }), s * 0.85, 4.2, 1.5, KG); mesh(sphere(0.2, 16, 12), mat('#111', { r: 0.1, cc: 1 }), s * 0.88, 4.2, 1.8, KG); } shadowAll(KG); }
  const KL = new THREE.PointLight('#7affe0', 30, 18, 1.3); KL.position.set(0.4, 5.2, -4.6); S.add(KL);
  // 觸手：從船邊伸上來，尖端捲住號碼球（球的下半部），吸盤朝內
  const skin = mat('#8a3040', { r: 0.42, cc: 0.7 }), suck = mat('#e8b0a8', { r: 0.5, cc: 0.4 }), slotX = i => (i - (k - 1) / 2) * Math.min(1.75, 6.8 / k) + 0.35, NS = 26, BR = 0.4, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UPV = V3(0, 1, 0);
  const arms = nums.map((n, i) => { const tb = new Tube(56, 14), m = mesh(tb.geometry, skin, 0, 0, 0, S); m.frustumCulled = false; const sc = new THREE.InstancedMesh(sphere(1, 10, 8), suck, NS); sc.frustumCulled = false; S.add(sc); const q = secretBall(n, BR, '#8affe0', { plain: '#2a4a58' }); S.add(q); const ring = shockRing('#a0ffe8', 2); S.add(ring); return { tb, m, sc, q, ring, x: slotX(i), T0: times[i], h: 2.15 + (i % 2) * 0.42, ph: i * 1.7 }; });
  const shape = (o, t) => {   // 球心位置與「伸出來多少」
    const u = ease.outBack(seg(t, o.T0 - 1.25, o.T0 - 0.4), 1.15), sw = 0.09 * Math.sin(t * 1.7 + o.ph), hit = bell(seg(t, o.T0 - 0.12, o.T0 + 0.3)), y = lerp(-3.2, o.h, u) + 0.07 * Math.sin(t * 2.1 + o.ph) - 0.12 * hit, f1 = t > f ? 0.35 * Math.sin((t - f) * 5 + o.ph) * smooth(seg(t, f, f + 0.4)) : 0;
    return V3(o.x + sw, y + f1 * 0.4, lerp(-2.9, -1.0, u) + 0.05 * Math.cos(t * 1.4 + o.ph));
  };
  const f = last + 0.6, B0 = V3(0, 0, 0), B1 = V3(0, 0, 0), B2 = V3(0, 0, 0), tmp = V3(0, 0, 0);
  const coil = (o, t, C) => {
    const r0 = BR * 0.92, side = o.x >= 0.35 ? 1 : -1; B0.set(o.x * 1.12 + side * 0.5, -3.4, -3.3); B1.set(C.x + side * 1.35, C.y - 0.3 + 0.35 * Math.sin(t * 1.3 + o.ph), -2.75); B2.set(C.x + side * (r0 + 0.02), C.y - BR * 0.62, C.z - 0.12);
    o.tb.update((u, v) => { if (u < 0.62) { const w = u / 0.62, a = (1 - w) * (1 - w), b = 2 * w * (1 - w), c = w * w; v.set(B0.x * a + B1.x * b + B2.x * c, B0.y * a + B1.y * b + B2.y * c, B0.z * a + B1.z * b + B2.z * c); } else { const w = (u - 0.62) / 0.38, a = -0.3 + w * TAU * 0.98, r = r0 * lerp(1, 0.86, w); v.set(C.x + side * Math.cos(a) * r, C.y - BR * lerp(0.62, 0.5, w), C.z + Math.sin(a) * r); } }, u => lerp(0.27, 0.045, Math.pow(u, 0.75)), V3(side * -0.4, 0, 1));
    for (let j = 0; j < NS; j++) { const u = 0.3 + j / NS * 0.68, ix = Math.round(u * 56), c = o.tb.c[ix], up = o.tb.up[ix], r = lerp(0.27, 0.045, Math.pow(u, 0.75)); tmp.copy(c).addScaledVector(up, r * 0.93); Q.setFromUnitVectors(UPV, up); o.sc.setMatrixAt(j, M.compose(tmp, Q, V3(r * 0.4, r * 0.17, r * 0.4))); } o.sc.instanceMatrix.needsUpdate = true;
  };
  const P = cast('pirate', { height: 1.9 }, PIR).at(-2.55 - Math.max(0, k - 4) * 0.5, D, 0.35, 1.7), PT = parrot(0.5); PT.g.position.set(3.55, 0.88, -2.0); PT.g.rotation.y = -0.5; S.add(P.root, PT.g); hold(P, 'R', sword(0.78, { w: 0.055 }));
  // 水花、雨、閃電
  const spray = new Particles(3600, { shape: 'glow', gravity: [0, -8.5, 0], drag: 0.4, fadeOut: 0.6 }), rain = new Particles(900, { shape: 'spark', drag: 0, fadeIn: 0.02, fadeOut: 0.1, opacity: 0.35 }), mist = new Particles(160, { shape: 'smoke', add: false, drag: 0, grow: 0.6, opacity: 0.22, fadeIn: 0.25, fadeOut: 0.6 });
  arms.forEach(o => { spray.burst({ t: o.T0 - 1.2, n: 280, at: [o.x, -1.2, -2.8], r: 0.45, dir: [0, 1, 0.2], cone: 0.6, speed: [4, 9], life: [0.7, 1.4], size: [0.05, 0.13], colors: ['#ffffff', '#bfe8ee'], k: 1.0, R }); spray.burst({ t: o.T0, n: 170, at: [o.x, o.h, -0.9], r: 0.4, speed: [1.5, 4.5], life: [0.5, 1.1], size: [0.04, 0.1], colors: ['#d8fff4', '#8affe0', '#ffffff'], k: 2, R }); }); spray.burst({ t: 0.9, n: 700, at: [0.4, -1.2, -7.2], r: 2, flatY: 0.1, dir: [0, 1, 0.2], cone: 0.8, speed: [4, 11], life: [0.9, 1.8], size: [0.1, 0.25], colors: ['#ffffff', '#bfe8ee'], k: 1, R }); spray.burst({ t: f + 0.62, n: 1000, at: [0.4, -1.0, -3.0], r: 1.8, flatY: 0.1, dir: [0, 1, 0.45], cone: 0.8, speed: [5, 11], life: [0.8, 1.6], size: [0.07, 0.2], colors: ['#ffffff', '#bfe8ee'], k: 1.1, R });
  for (let i = 0; i < 900; i++) rain.add([R.range(-9, 9), R.range(6, 11), R.range(-9, 4)], [-1.4, -13, 0], -1 + R() * (dur + 1), 0.85, R.range(0.03, 0.05), '#bfd8e8', 1); for (let i = 0; i < 160; i++) mist.add([R.range(-14, 14), R.range(-1.4, 0), R.range(-16, -4)], [R.range(0.1, 0.4), 0.02, 0], -8 + R() * (dur + 8), R.range(7, 11), R.range(2, 3.6), '#a8c0c8', 1); spray.done(); rain.done(); mist.done(); S.add(spray.points, rain.points, mist.points);
  const wow = label('吼～～！', { w: 640, h: 280, fg: '#fff3d0', stroke: '#6a1020', sw: 30, font: ZH_FONT, size: 180, width: 3.2, emit: 1.3 }); S.add(wow);
  const bolts = [1.15, ...times.map(T0 => T0 - 1.2), f + 0.5];
  const cam = cam0(), keys = [], L = lead(times, k, 1.5), f0 = times[0] - L;
  shot(keys, 0, 2.2, [4.8, 1.4, 7.8], [0, 1.6, -4], [2.2, 1.7, 7.0], [0.1, 2.2, -4], 46, 46, 'out'); if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [0.4, 1.4, 3.2], [-2.4, 1.4, 0], [1.4, 1.5, 4.4], [-1.4, 1.7, -1.2], 40, 42);
  arms.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : f; shot(keys, T0 - L, T0 - 0.1, [o.x * 0.5 - 1.2, 1.3, 4.6], [o.x * 0.9, 1.2, -2], [o.x * 0.7 - 0.5, 1.6, 3.9], [o.x, o.h * 0.9, -1.5], 44, 42); shot(keys, T0 - 0.1, nx, [o.x + 0.35, o.h + 0.05, 2.0], [o.x, o.h - 0.15, -1.2], [o.x * 0.8, o.h - 0.05, 3.7], [o.x * 0.85, o.h - 0.25, -1.4], 40, 42, 'out'); });
  shot(keys, f, dur + 0.5, [-0.6, 1.5, 5.4], [0.2, 2.3, -4], [0.9, 1.3, 7.4], [0.2, 2.5, -4], 48, 52, 'out');
  const { rig, cuts } = rigOf(keys), plan = [[0, 'Look'], [1.5, 'Point', false], [2.7, 'Ready'], ...times.flatMap(T0 => [[T0 - 0.6, 'Slash', false], [T0 + 0.55, 'Ready']]).filter(q => q[0] < f), [f, 'Point', false], [f + 0.95, 'Laugh']];
  return { scene: S, camera: cam, update(t, H) {
    const roar = bell(seg(t, f + 0.1, f + 1.3)); rig(cam, t, { shake: H.shake + 0.1 * roar + 0.05 * bell(seg(t, 0.7, 1.8)), hand: 0.04 }); cam.rotateZ(0.022 * Math.sin(t * 0.9)); sea.U.value = t * 1.5;
    const up = ease.out(seg(t, 0.6, 2.3)), lean = smooth(seg(t, f, f + 0.55)); KG.position.set(0.4 + 0.25 * Math.sin(t * 0.6), lerp(-9, -2.5, up) + 0.18 * Math.sin(t * 1.2) + 0.5 * lean, lerp(-8.2, -6.6, lean)); KG.rotation.set(0.05 * Math.sin(t * 0.9) + 0.16 * roar, 0.1 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 1.1) + 0.05 * roar * Math.sin(t * 26)); const br = 1 + 0.018 * Math.sin(t * 2.4) + 0.05 * roar; KG.scale.set(br, 2 - br, br);
    arms.forEach(o => { const vis = t > o.T0 - 1.3, C = shape(o, t), on = t >= o.T0; o.m.visible = o.sc.visible = o.q.visible = vis; if (vis) coil(o, t, C); o.q.position.copy(C); o.q.userData.show(on, on ? 0.12 + 0.35 * bell(seg(t, o.T0, o.T0 + 0.9)) : 0, settleSpin(t, o.T0, 1)); o.q.scale.setScalar(1 + 0.18 * bell(seg(t, o.T0, o.T0 + 0.45))); o.ring.position.copy(C); o.ring.quaternion.copy(cam.quaternion); o.ring.userData.anim(t, o.T0, 3.2, 0.6); });
    P.act(t, plan); PT.pose(t > f || peak(t, times, -0.1, 0.9) > 0 ? 'Jump' : 'Idle', t); lamp.rotation.z = 0.16 * Math.sin(t * 1.4); lampL.intensity = 11 + 2 * Math.sin(t * 9); sail.scale.x = 1 + 0.012 * Math.sin(t * 2);
    const zap = Math.max(...bolts.map(b => Math.max(bell(seg(t, b, b + 0.1)), 0.7 * bell(seg(t, b + 0.14, b + 0.34))))); LT.hemi.intensity = 0.6 + 2.2 * zap; const wu = popUp(t, f + 0.2, 0.35, 2.4); wow.visible = t > f + 0.2; wow.position.set(2.2, 4.3, -3.6); wow.scale.setScalar(Math.max(0.01, wu) * (1 + 0.04 * Math.sin(t * 30) * roar)); wow.quaternion.copy(cam.quaternion);
    spray.update(t); rain.update(t); mist.update(t); const cf = cutFx(t, cuts); return { flash: cf.flash + 0.1 * zap, zoom: Math.max(cf.zoom, 0.1 * roar), bloom: 0.95, exposure: 1.15, vignette: 0.6, sat: 1.12, tint: [0.96, 1.02, 1.03], ca: 0.008 * roar };
  } };
}

/* ---------- 2 骷髏船艙 ---------- */
function cabin(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'cabin'), last = times[k - 1], S = new THREE.Scene();
  S.background = new THREE.Color('#0a0a10'); S.fog = new THREE.Fog('#0c1016', 9, 24);
  lights(S, { key: '#ffd9a0', keyI: 1.25, keyPos: [1.5, 6, 5.5], rim: '#5affc0', rimI: 0.9, hemiSky: '#8a94b8', hemiGround: '#3a2414', hemiI: 0.5, size: 6 }); S.userData.envI = 0.35;
  const wood = c => mat('#ffffff', { map: planks(c, 8, { rep: [3, 1.5] }), r: 0.8 }), dk = mat('#3a2212', { r: 0.85 }); const fl = mesh(new THREE.PlaneGeometry(14, 9), mat('#ffffff', { map: planks(['#6a4224', '#5e3a20', '#744a2a'], 8, { rep: [3, 2] }), r: 0.6, cc: 0.3 }), 0, 0, 0.8, S); fl.rotation.x = -Math.PI / 2; mesh(new THREE.PlaneGeometry(14, 5.5), wood(['#5a3a22', '#4e311c', '#65432a']), 0, 2.6, -2.9, S, false); for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(9, 5.5), wood(['#5a3a22', '#4e311c', '#65432a']), s * 5.4, 2.6, 0.8, S, false); w.rotation.y = -s * Math.PI / 2; }
  for (const x of [-5.1, -2.6, 2.6, 5.1]) { mesh(rbox(0.26, 4.6, 0.26, 0.04), dk, x, 2.2, -2.75, S); } for (let i = 0; i < 3; i++) mesh(rbox(11, 0.26, 0.26, 0.04), dk, 0, 4.15, -2.6 + i * 2.1, S);
  // 舷窗：月光照進來
  for (const x of [-3.85, 0, 3.85]) { const p = group(S, x, 2.75, -2.86); mesh(new THREE.CircleGeometry(0.46, 40), glow('#4a7ab8', 1.1), 0, 0, 0.01, p, false); mesh(new THREE.TorusGeometry(0.48, 0.085, 14, 44), metal('#c8963c', 0.35), 0, 0, 0.03, p); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; mesh(sphere(0.03, 10, 8), metal('#e8c070', 0.3), Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.11, p); } mesh(rbox(0.05, 0.92, 0.04, 0.01), metal('#c8963c', 0.35), 0, 0, 0.03, p); mesh(rbox(0.92, 0.05, 0.04, 0.01), metal('#c8963c', 0.35), 0, 0, 0.03, p); const b = beamCone('#7ab0ff', 0.35, 0.95, 4.4, 0.22); b.position.set(x * 0.9, 1.45, -1.1); b.rotation.x = -0.85; S.add(b); }
  // 金幣堆、寶箱、木桶、寶石
  const cM = metal('#ffc83a', 0.25), pile = (x, z, r, h) => { const base = mesh(sphere(r, 30, 16), mat('#c8921e', { m: 0.8, r: 0.4 }), x, 0, z, S); base.scale.y = h / r; const n = Math.round(r * 190), im = new THREE.InstancedMesh(coinGeo(), cM, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * 0.99, y = h * Math.sqrt(Math.max(0, 1 - q * q)); im.setMatrixAt(i, M.compose(V3(x + Math.cos(a) * r * q, y + 0.01, z + Math.sin(a) * r * q), Q.setFromEuler(E.set(R.range(-0.7, 0.7), R() * 6, R.range(-0.7, 0.7))), V3(1, 1, 1))); } im.castShadow = true; S.add(im); };
  pile(-3.6, -1.7, 1.15, 0.7); pile(3.7, -1.8, 1.3, 0.85); pile(-1.5, -2.2, 0.7, 0.35); pile(1.5, -2.2, 0.75, 0.4); for (const [x, z, y, c] of [[-3.5, -1.0, 0.55, '#ff3a5a'], [-3.0, -1.1, 0.4, '#3ae08a'], [3.3, -1.0, 0.62, '#4a9aff'], [4.1, -1.1, 0.6, '#d05aff'], [3.7, -0.75, 0.4, '#ff3a5a']]) mesh(new THREE.OctahedronGeometry(0.13, 0), mat(c, { r: 0.08, cc: 1, m: 0.1, e: c, ei: 0.45 }), x, y, z, S).rotation.set(R() * 3, R() * 3, 0); const c1 = chest(0.95); c1.g.position.set(-4.2, 0.35, -1.7); c1.g.rotation.set(0, 0.6, 0.1); c1.lid.rotation.x = -1.7; S.add(c1.g); barrel(S, 4.7, 0.2, 1.05); barrel(S, -4.75, 0.1, 1.0); barrel(S, 4.5, 1.1, 0.75);
  // 油燈
  const lampAt = [-1.9, 1.9].map(x => { const g = group(S, x, 4.05, -0.3), h = group(g, 0, -0.95, 0); mesh(cyl(0.012, 0.012, 0.9, 6), dk, 0, 0.48, 0, h); mesh(cyl(0.12, 0.12, 0.28, 8), glow('#ffcf7a', 2.3), 0, -0.05, 0, h, false); mesh(new THREE.ConeGeometry(0.19, 0.15, 8), metal('#6a5030', 0.45), 0, 0.17, 0, h); mesh(cyl(0.15, 0.15, 0.05, 8), metal('#6a5030', 0.45), 0, -0.21, 0, h); const L = new THREE.PointLight('#ffb05a', 9, 8, 1.4); L.position.set(0, -0.1, 0.2); h.add(L); return { g, L }; });
  const green = new THREE.PointLight('#5affb0', 0, 7, 1.4); green.position.set(0, 1.2, 0.9); S.add(green);
  // 寶箱怪：蓋子是會開合的嘴
  const MA = makeActor('mimic', { length: 1.75 }), MG = group(S, 0, 0.3, -0.35); let lid = null, body = null; mesh(rbox(2.2, 0.3, 1.5, 0.05), wood(['#7a4e2a', '#6c4424', '#875a34']), 0, 0.15, -0.35, S);
  if (MA) { MG.add(MA.root); lid = MA.model.getObjectByName('MimicChest_lid'); } else { const c = chest(1.7); body = c; MG.add(c.g); lid = c.lid; for (const s of [-1, 1]) { mesh(sphere(0.2, 22, 16), mat('#ffffff', { r: 0.2, cc: 1 }), s * 0.4, 0.62, 0.72, c.lid); mesh(sphere(0.09, 16, 12), mat('#111'), s * 0.4, 0.62, 0.9, c.lid); } }
  const lid0 = lid ? lid.rotation.x : 0;
  // 海盜（被嚇到）與骷髏戰士（在旁邊跳舞）
  const P = cast('pirate', { height: 1.9 }, PIR).at(-2.35, 0, 0.35, 0.75), K = cast('skeleton', { height: 1.86 }, { suit: '#e8e0cc', pants: '#e8e0cc', skin: '#f0ead8', hair: null }).at(2.35, 0, 0.3, -0.6); S.add(P.root, K.root); hold(K, 'R', sword(0.72, { blade: '#b8b0a0', guard: '#7a6a4a' }));
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.15, 4.8 / k), slotY = i => 2.5 + 0.22 * Math.cos((i - (k - 1) / 2) * 0.8) + (k > 3 ? (i % 2) * 0.18 : 0), MOUTH = V3(0, 1.05, 0.25);
  const balls = nums.map((n, i) => { const q = secretBall(n, 0.34, '#8affc0'), ring = shockRing('#8affc0', 2); S.add(q, ring); return { q, ring, T0: times[i], to: V3(slotX(i), slotY(i), 0.55) }; });
  const f = last + 0.6, soul = new Particles(2600, { shape: 'glow', gravity: [0, 0.8, 0], drag: 0.9, fadeOut: 0.6 }), sp = new Particles(1200, { shape: 'star', gravity: [0, -2, 0], drag: 1.2 }), dustP = new Particles(200, { shape: 'glow', drag: 0, fadeIn: 0.3, fadeOut: 0.5, opacity: 0.5 });
  balls.forEach(o => { for (let j = 0; j < 90; j++) soul.add([R.range(-0.5, 0.5), 0.85, R.range(-0.1, 0.4)], [R.range(-0.3, 0.3), R.range(0.3, 1.4), R.range(0, 0.5)], o.T0 - 0.75 + R() * 0.8, R.range(0.5, 1.1), R.range(0.06, 0.14), R.pick(['#5affb0', '#a0ffd8', '#2ad88a']), 0.9); for (let j = 0; j < 130; j++) { const tt = o.T0 + 0.5 + R() * (dur - o.T0 - 0.5), a = R() * TAU; soul.add([o.to.x + Math.cos(a) * 0.3, o.to.y - 0.2, o.to.z + Math.sin(a) * 0.3 - 0.1], [0, R.range(0.2, 0.5), 0], tt, R.range(0.4, 0.8), R.range(0.06, 0.13), '#5affb0', 1.0); } sp.burst({ t: o.T0, n: 120, at: [0, 1.15, 0.5], r: 0.25, dir: [0, 1, 0.6], cone: 0.9, speed: [1.6, 4.4], life: [0.5, 1.2], size: [0.04, 0.1], colors: ['#fff6c8', '#8affc0', '#ffffff'], k: 3, R }); });
  for (let i = 0; i < 200; i++) dustP.add([R.range(-5, 5), R.range(0.3, 4), R.range(-2.4, 3)], [R.range(-0.08, 0.08), R.range(-0.04, 0.06), 0], -6 + R() * (dur + 6), 7, R.range(0.015, 0.035), '#ffe0a0', 1.2); soul.done(); sp.done(); dustP.done(); S.add(soul.points, sp.points, dustP.points);
  const cn = coins(S, R, [...balls.map(o => ({ t: o.T0, at: [0, 1.1, 0.4], n: 14 })), ...[0, 1, 2, 3].map(j => ({ t: f + 0.35 + j * 0.16, at: [0, 1.15, 0.6], n: 20, up: 1.15 }))]);
  const burp = label('嗝～！', { w: 512, h: 260, bg: '#ffffff', border: '#2a7a54', bw: 16, radius: 120, fg: '#1f7a4c', font: ZH_FONT, size: 150, width: 1.35, emit: 1.05 }); S.add(burp);
  const cam = cam0(), keys = [], L = lead(times, k, 1.3), f0 = times[0] - L;
  shot(keys, 0, 2.1, [3.8, 2.6, 6.4], [-0.2, 1.4, -0.8], [1.6, 1.9, 5.6], [0, 1.35, -0.3], 44, 42, 'out'); if (f0 - 2.1 > 0.6) shot(keys, 2.1, f0, [1.2, 1.6, 3.4], [2.1, 1.35, 0.2], [0.8, 1.6, 4.2], [0, 1.3, 0], 40, 40);
  balls.forEach((o, i) => { const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : f; shot(keys, T0 - L, T0 + 0.12, [-1.3, 1.35, 3.5], [0, 1.05, 0], [-0.5, 1.4, 2.95], [0, 1.15, 0], 40, 38); shot(keys, T0 + 0.12, nx, [o.to.x * 0.5 + 0.3, 1.9, 4.2], [o.to.x * 0.6, 1.85, 0.2], [o.to.x * 0.4, 2.0, 4.9], [o.to.x * 0.4, 1.8, 0.1], 42, 42, 'out'); });
  shot(keys, f, dur + 0.5, [0.4, 1.5, 5.6], [0, 1.6, 0], [-0.3, 1.8, 6.4], [0, 1.65, -0.2], 42, 44, 'out');
  const { rig, cuts } = rigOf(keys), pP = [[0, 'Look'], [2.0, 'Ready'], ...times.flatMap(T0 => [[T0 - 0.9, 'Point', false], [T0 + 0.1, 'Cheer'], [T0 + 1.4, 'Ready']]).filter(q => q[0] < f), [f, 'Laugh'], [f + 1.0, 'Cheer']], pK = [[0, 'Dance'], ...times.flatMap(T0 => [[T0 - 0.5, 'Scared', false], [T0 + 0.5, 'Laugh'], [T0 + 1.5, 'Dance']]).filter(q => q[0] < f), [f, 'Scared', false], [f + 1.0, 'Dance']];
  return { scene: S, camera: cam, update(t, H) {
    const bite = t > f ? bell(seg(t, f + 0.2, f + 1.4)) : 0; rig(cam, t, { shake: H.shake + 0.04 * bite, hand: 0.03 }); cam.rotateZ(0.018 * Math.sin(t * 0.8)); P.act(t, pP); K.act(t, pK);
    // 嘴巴：平常慢慢開合；開獎前閉緊、憋氣發抖，T0 時大張吐球；最後連咬好幾口再打嗝
    let open = -0.1 + 0.07 * Math.sin(t * 2.2), sh = 0, hop = 0; times.forEach(T0 => { const shut = smooth(seg(t, T0 - 0.9, T0 - 0.65)) * (1 - smooth(seg(t, T0 - 0.08, T0 + 0.02))), wide = ease.outBack(seg(t, T0 - 0.06, T0 + 0.14), 2) * (1 - smooth(seg(t, T0 + 0.7, T0 + 1.1))); open = lerp(open, 0.36, shut); open = lerp(open, -0.75, wide); sh = Math.max(sh, shut); hop = Math.max(hop, bell(seg(t, T0 - 0.05, T0 + 0.3))); });
    if (t > f) { const c = seg(t, f + 0.1, f + 1.1); open = c < 1 ? lerp(open, -0.35 + 0.5 * Math.sin((t - f) * 22), smooth(seg(t, f, f + 0.15))) : lerp(0.3, -0.7, ease.outBack(seg(t, f + 1.15, f + 1.35), 2)); hop = Math.max(hop, 0.6 * Math.abs(Math.sin((t - f) * 11)) * (c < 1 ? 1 : 0)); }
    if (lid) lid.rotation.x = lid0 + (MA ? open : open - 0.45); MG.position.set(0.03 * Math.sin(t * 48) * sh, 0.3 + 0.2 * hop, -0.35); MG.rotation.set(-0.12 * hop, 0.05 * Math.sin(t * 1.4), 0.025 * Math.sin(t * 52) * sh); MG.scale.set(1 + 0.06 * sh, 1 - 0.06 * sh + 0.05 * hop, 1 + 0.06 * sh);
    green.intensity = 1.5 + 5 * peak(t, times, -0.8, 0.8); lampAt.forEach((l, i) => { l.g.rotation.z = 0.13 * Math.sin(t * 1.3 + i * 0.6); l.L.intensity = 8 + 1.2 * Math.sin(t * 11 + i * 2) + 0.8 * Math.sin(t * 17); });
    balls.forEach((o, i) => { const T0 = o.T0, u = seg(t, T0 - 0.02, T0 + 0.6), e = ease.inOut(u); o.q.visible = t >= T0 - 0.02; o.q.userData.show(t >= T0 - 0.02, 0.12 + 0.35 * bell(seg(t, T0, T0 + 0.9)), settleSpin(t, T0, 1)); o.q.position.lerpVectors(MOUTH, o.to, e); o.q.position.y += 0.35 * bell(u) + (u >= 1 ? 0.05 * Math.sin(t * 1.9 + i) : 0); o.q.position.z += 0.7 * bell(u); o.q.scale.setScalar(lerp(0.4, 1, ease.out(seg(t, T0, T0 + 0.25)))); o.ring.position.set(0, 1.2, 0.8); o.ring.quaternion.copy(cam.quaternion); o.ring.userData.anim(t, T0, 3, 0.6); });
    const bu = popUp(t, f + 1.2, 0.3, 2.6); burp.visible = t > f + 1.2; burp.position.set(1.15, 1.75, 0.9); burp.scale.setScalar(Math.max(0.01, bu)); burp.quaternion.copy(cam.quaternion); soul.update(t); sp.update(t); dustP.update(t); cn.update(t);
    const cf = cutFx(t, cuts); return { flash: cf.flash, zoom: cf.zoom, bloom: 1.05, exposure: 1.12, vignette: 0.6, sat: 1.12 };
  } };
}
export const SCENES = { pirate: X => [island, kraken, cabin][X.v](X) };
