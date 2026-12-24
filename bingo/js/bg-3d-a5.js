/* 賓果連線 — 3D 開獎動畫（五）：恐龍樂園
   恐龍模型：Grab3D CC0（棘龍、劍龍、三角龍、腕龍、迅猛龍、翼手龍、化石挖掘坑）；暴龍是以 Grab3D 暴龍自製骨架與動作的版本。
   三種演出：0 夜間博物館（展台上的恐龍一隻隻醒來送出號碼球）、1 化石挖掘（從挖掘坑刷出號碼球）、2 火山噴球（火山噴出火球落進恐龍巢、碎開變成號碼球）
   最後都是暴龍走進畫面大吼。模型還沒載好時，恐龍改用程式產生的簡單造型，暴龍改用 Quaternius 暴龍或省略。 */
import { THREE } from './bg-3d.js?v=bg21';
import {
  lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, label, ball, veil, halo, Particles, Debris, sky, ground, lights, spot, beamCone, shockRing, track, cutFx, ZH_FONT
} from './bg-3d-kit.js?v=bg21';
import { makeActor } from './bg-3d-models.js?v=bg21';
import { settleSpin, faceNumber, hold, shovel } from './bg-3d-cast.js?v=bg21';
import { palm, fernGeo, leafMat, nest as makeNest, volcanoCone, boulder } from './bg-3d-parts.js?v=bg21';

const TAU = Math.PI * 2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cam0 = () => { const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 900); c.userData.fov = 40; return c; };
function shot(keys, t0, t1, p0, l0, p1, l1, fov0 = 40, fov1 = fov0, e = 'inOut') {
  const lt = keys.length ? keys[keys.length - 1].t : -1e9;
  t0 = Math.max(t0, lt); if (t1 <= t0 + 0.05) return;
  keys.push({ t: t0, p: p0, l: l0, fov: fov0, cut: keys.length > 0 });
  keys.push({ t: t1, p: p1, l: l1, fov: fov1, e });
}
const rigOf = keys => ({ rig: track(keys), cuts: keys.filter(q => q.cut).map(q => q.t) });
const lead = (times, k, want) => (k > 1 ? Math.min(want, times[1] - times[0] - 0.05) : want);

/* ---------- 恐龍 ---------- */
const DINOS = {
  spino: { m: 'spino', len: 3.4, zh: '棘龍', col: '#8a5a2a' },
  stego: { m: 'stego', len: 3.0, zh: '劍龍', col: '#6a7a3a' },
  trice: { m: 'trice', len: 2.8, zh: '三角龍', col: '#8a6a4a' },
  brachio: { m: 'brachio', len: 3.4, zh: '腕龍', col: '#7a8a7a' },
  raptor: { m: 'raptor', len: 2.2, zh: '迅猛龍', col: '#8a5a3a' },
  ptero: { m: 'ptero', len: 2.6, zh: '翼手龍', col: '#9a6a4a' }
};
/* 靜態恐龍（面向 +z、腳踩 y=0）；len＝身長（翼手龍是翼展）的倍數 */
function dino(kind, scale = 1) {
  const d = DINOS[kind], L = d.len * scale, A = makeActor(d.m, { length: L });
  if (A) return A.root;
  const g = new THREE.Group(), m = mat(d.col, { r: 0.7 });
  if (kind === 'ptero') {
    mesh(capsule(L * 0.05, L * 0.2, 4, 8), m, 0, 0, 0, g).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(L * 0.16, L * 0.46, 3), m, s * L * 0.25, 0, 0, g); w.rotation.z = s * Math.PI / 2; w.scale.z = 0.15; }
    mesh(new THREE.ConeGeometry(L * 0.04, L * 0.22, 6), m, 0, 0.02, L * 0.2, g).rotation.x = Math.PI / 2;
    return g;
  }
  mesh(capsule(L * 0.12, L * 0.28, 6, 12), m, 0, L * 0.3, 0, g).rotation.x = Math.PI / 2;
  const tall = kind === 'brachio';
  const nk = mesh(capsule(L * 0.05, L * (tall ? 0.5 : 0.18), 4, 8), m, 0, L * (tall ? 0.6 : 0.4), L * (tall ? 0.24 : 0.24), g); nk.rotation.x = tall ? 0.35 : 0.9;
  mesh(sphere(L * 0.075, 12, 8), m, 0, L * (tall ? 0.88 : 0.48), L * (tall ? 0.34 : 0.36), g);
  const tl = mesh(new THREE.ConeGeometry(L * 0.08, L * 0.45, 8), m, 0, L * 0.3, -L * 0.38, g); tl.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) for (const zz of [0.11, -0.11]) mesh(cyl(L * 0.035, L * 0.03, L * 0.2, 8), m, s * L * 0.08, L * 0.1, zz * L, g);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/* 暴龍：自製綁骨架的 Grab3D 暴龍；沒載到回傳 null */
const makeRex = len => makeActor('grex', { length: len });
/* 暴龍出場：從 from 走到 to（兩步踩在 st1、st2），roar 時大吼；回傳頭部位置供吼叫衝擊波用 */
function rexWalk(T, t, from, to, st1, roar, pre = 0) {
  if (!T) return;
  const walkIn = seg(t, st1 - 0.9, roar - 0.15), e = ease.out(walkIn);
  T.root.position.set(lerp(from[0], to[0], e), 0, lerp(from[2], to[2], e));
  T.root.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]);
  if (t >= roar - 0.4) T.pose('TRex_Attack', (t - (roar - 0.4)) * 0.95, false);
  else if (walkIn > 0) T.pose('TRex_Walk', (t - (st1 - 0.9)) * T.dur('TRex_Walk') / 0.9);
  else T.pose('TRex_Idle', t + pre);
}
const headOf = (T, len) => { const p = T.root.position, a = T.root.rotation.y; return V3(p.x + Math.sin(a) * len * 0.42, len * 0.4, p.z + Math.cos(a) * len * 0.42); };

/* 號碼球＋光暈 */
function glowBall(n, r, col = '#ffe7a0') {
  const g = new THREE.Group(), b = faceNumber(ball(n, r)), h = halo(col, r * 4.4, 1.0);
  g.add(h, b); g.userData.b = b; g.userData.h = h; g.visible = false;
  return g;
}

export function dinopark(X) {
  return [museum, digsite, volcano][Math.min(2, Math.max(0, X.v | 0))](X);
}

/* ======================================================================
   0. 夜間博物館：昏暗展廳 → 聚光燈一盞盞打開，展台上的恐龍抖一抖「活過來」跳一下，號碼球從展台彈出
      → 最後中央的暴龍骨架展品（綁骨架暴龍）燈光閃爍、紅光亮起、大吼
   ====================================================================== */
function museum(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'museum'), last = times[k - 1];
  const S = new THREE.Scene();
  S.background = new THREE.Color('#06080f'); S.fog = new THREE.Fog('#06080f', 16, 42); S.userData.envI = 0.22;
  const tile = canvasTex(512, 512, (g, w) => { g.fillStyle = '#2a241e'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#4a4034' : '#3e362c'; g.fillRect(i * w / 4 + 2, j * w / 4 + 2, w / 4 - 4, w / 4 - 4); } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(16, 16);
  ground(S, '#fff', { mat: mat('#ffffff', { map: tile, r: 0.22, cc: 0.9 }), r: 40 });
  const wallT = canvasTex(512, 1024, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1c2536'); q.addColorStop(1, '#3a4a66'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.fillStyle = '#4a3220'; g.fillRect(0, h * 0.8, w, h * 0.2); g.fillStyle = '#c8a050'; g.fillRect(0, h * 0.795, w, 8); g.strokeStyle = '#c8a050'; g.lineWidth = 6; g.strokeRect(40, 60, w - 80, h * 0.66); g.lineWidth = 2; g.strokeRect(58, 78, w - 116, h * 0.66 - 36); g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = 8; g.strokeRect(36, h * 0.835, w - 72, h * 0.125); });
  wallT.wrapS = THREE.RepeatWrapping; wallT.repeat.set(5, 1); const wallM = mat('#ffffff', { map: wallT, r: 0.85 }), stoneM = mat('#d8cfbf', { r: 0.6 }), brass = metal('#d8a84a', 0.25);
  // 牆上的化石畫（菊石、三葉蟲、腳印）與走道兩側的紅繩
  const foss = kd => canvasTex(384, 384, (g, w) => { const c = w / 2; g.fillStyle = '#d8c49a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(120,90,50,.14)' : 'rgba(255,246,220,.16)'; g.fillRect(Math.random() * w, Math.random() * w, 5, 3); } g.strokeStyle = g.fillStyle = '#6a4a2a'; g.lineWidth = 9; g.lineCap = 'round'; if (kd === 0) { g.beginPath(); for (let i = 0; i < 260; i++) { const a = i / 260 * TAU * 3.3, r = 6 + i * 0.52; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + Math.sin(a) * r); } g.stroke(); g.lineWidth = 4; for (let i = 60; i < 260; i += 7) { const a = i / 260 * TAU * 3.3, r = 6 + i * 0.52; g.beginPath(); g.moveTo(c + Math.cos(a) * (r - 34), c + Math.sin(a) * (r - 34)); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.stroke(); } } else if (kd === 1) { g.beginPath(); g.ellipse(c, c, 92, 140, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(c - 88, c - 52); g.quadraticCurveTo(c, c - 90, c + 88, c - 52); g.stroke(); for (let i = 0; i < 9; i++) { const y = c - 40 + i * 19; g.beginPath(); g.moveTo(c - 84 + i * 5, y + 14); g.quadraticCurveTo(c, y - 14, c + 84 - i * 5, y + 14); g.stroke(); } } else { g.beginPath(); g.ellipse(c, c + 60, 50, 62, 0, 0, 7); g.fill(); for (const [x, r] of [[-78, -0.5], [0, 0], [78, 0.5]]) { g.save(); g.translate(c + x, c - 52); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 26, 70, 0, 0, 7); g.fill(); g.restore(); } } });
  const ft = [0, 1, 2].map(foss); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const f = group(S, s * 8.2, 3.7, 4 - i * 4); f.rotation.y = -s * Math.PI / 2; mesh(rbox(2.0, 2.0, 0.1, 0.03), brass, 0, 0, 0, f); mesh(new THREE.PlaneGeometry(1.76, 1.76), mat('#ffffff', { map: ft[(i + (s > 0 ? 1 : 0)) % 3], r: 0.9 }), 0, 0, 0.06, f, false); mesh(rbox(0.7, 0.07, 0.14, 0.02), brass, 0, 1.16, 0.16, f); }
  for (const s of [-1, 1]) { const zs = [5.6, 3.6, 1.6, -0.4, -2.4, -4.0]; zs.forEach(z => { mesh(cyl(0.028, 0.028, 0.95, 14), brass, s * 2.55, 0.5, z, S); mesh(cyl(0.15, 0.17, 0.04, 24), brass, s * 2.55, 0.03, z, S); mesh(sphere(0.055, 16, 12), brass, s * 2.55, 1.0, z, S); }); for (let i = 0; i < 5; i++) { const a = V3(s * 2.55, 0.9, zs[i]), b = V3(s * 2.55, 0.9, zs[i + 1]), m = V3(s * 2.55, 0.42, (zs[i] + zs[i + 1]) / 2); mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 18, 0.03, 8), mat('#a81e2a', { r: 0.8, sheen: '#ff8a8a' }), 0, 0, 0, S); } }
  mesh(new THREE.PlaneGeometry(3.6, 15), mat('#7a1a24', { r: 0.95, sheen: '#ff7a7a' }), 0, 0.012, 1.2, S, false).rotation.x = -Math.PI / 2; for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(0.12, 15), mat('#d8a84a', { r: 0.7 }), s * 1.62, 0.016, 1.2, S, false).rotation.x = -Math.PI / 2;
  // 長形展廳：兩側展台夾著中央走道，走道盡頭是暴龍展品
  mesh(new THREE.BoxGeometry(18, 13, 0.6), wallM, 0, 6.5, -12.5, S);
  for (const s of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.6, 13, 30), wallM, s * 8.6, 6.5, 1.5, S);
    for (let z = 6; z >= -10; z -= 4) { mesh(cyl(0.4, 0.5, 10, 24), stoneM, s * 7.7, 5, z, S); mesh(rbox(1.2, 0.4, 1.2, 0.05), stoneM, s * 7.7, 0.2, z, S); }
    for (let z = 4; z >= -8; z -= 4) { const w = mesh(new THREE.PlaneGeometry(2.2, 4), glow('#5a78c8', 0.8), s * 8.28, 7.6, z, S, false); w.rotation.y = -s * Math.PI / 2; w.renderOrder = 0; }
  }
  const sign = label('恐龍博物館', { w: 1024, h: 256, fg: '#ffdf9a', size: 160, font: ZH_FONT, glow: '#ffb040', width: 5.6, emit: 1.35 });
  sign.position.set(0, 9.2, -11.9); S.add(sign);
  const L0 = lights(S, { key: '#a8b8ff', keyI: 1.15, keyPos: [-4, 12, 10], rim: '#7a94ff', rimI: 1.0, hemiSky: '#7a92d0', hemiGround: '#5a4430', hemiI: 1.15, shadow: false });
  // 暴龍高台兩側的石柱上各站一隻翼手龍
  const hang = [-1, 1].map(s => {
    mesh(cyl(0.55, 0.65, 2.4, 20), stoneM, s * 3.4, 1.2, -6.2, S);
    const g = group(S, s * 3.4, 2.4, -6.2); g.add(dino('ptero', 0.75)); g.rotation.y = s * -0.5;
    return g;
  });
  // 展台：左右交替，越後面的越晚開
  const kinds = ['spino', 'stego', 'trice', 'brachio', 'raptor'].sort(() => R() - 0.5);
  const ex = nums.map((n, i) => {
    const kind = kinds[i % kinds.length], s = i % 2 ? 1 : -1, x = s * 4.3, z = 3.2 - 3.6 * Math.floor(i / 2);
    const g = group(S, x, 0, z); g.rotation.y = -s * Math.PI / 2;   // 展台正面（+z）朝走道
    mesh(rbox(3.4, 0.72, 2.2, 0.08), mat('#e6ddcc', { r: 0.55 }), 0, 0.36, 0, g);
    mesh(rbox(3.6, 0.1, 2.4, 0.04), mat('#b8944a', { r: 0.3, m: 0.7 }), 0, 0.76, 0, g);
    const plaque = label(DINOS[kind].zh, { w: 512, h: 160, bg: '#3a2a18', border: '#d8b060', bw: 12, radius: 30, fg: '#ffe6b0', size: 96, font: ZH_FONT, width: 1.3, lit: true });
    plaque.position.set(0, 0.4, 1.111); g.add(plaque);
    const face = s * 1.1;   // 側身朝向入口（鏡頭方向）
    const d = group(g, 0, 0.81, -0.15); d.add(dino(kind, kind === 'brachio' ? 1.05 : 1.1)); d.rotation.y = face;
    const sp = spot(S, '#fff0cc', 0, [x * 0.55, 10.5, z + 1.2], [x, 1.2, z], 0.36, { pen: 0.5, dist: 30, decay: 1 });
    const beam = beamCone('#ffe6b0', 0.18, 2.3, 9.4, 0.5); beam.position.set(x * 0.8, 5.75, z + 0.3); beam.rotation.z = s * 0.2; S.add(beam);
    const b = glowBall(n, 0.42); g.add(b);
    return { n, kind, g, d, face, sp, beam, b, x, z, s, T0: times[i] };
  });
  // 暴龍展品（走道盡頭的高台）
  const REX_LEN = 9, T = makeRex(REX_LEN);
  mesh(rbox(5, 1.0, 10, 0.08), mat('#3a332c', { r: 0.6 }), 0, 0.5, -9.2, S);
  const rexP = group(S, 0, 1.0, -9.6);
  if (T) { rexP.add(T.root); T.root.position.x = -0.6; T.root.rotation.y = 0.55; T.pose('TRex_Idle', 0); }
  const rexSpot = spot(S, '#ff5a3a', 0, [0, 11, -2], [0, 3, -9.6], 0.45, { pen: 0.6, dist: 30, decay: 1 });
  const fin = last + 0.75, roar = last + 1.45;
  const dust = new Particles(600, { shape: 'smoke', add: false, drag: 1.2, gravity: [0, -1.2, 0], grow: 1.5, opacity: 0.4 });
  dust.burst({ t: roar, n: 300, at: [0, 11.5, -3], r: 8, flatY: 0.05, speed: [0.1, 0.6], life: [1.5, 2.5], size: [0.15, 0.4], colors: ['#c8bca8'], k: 1, R });
  const sp = new Particles(700, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 });
  ex.forEach(e => sp.burst({ t: e.T0, n: 110, at: [e.x - e.s * 1.2, 1.4, e.z], r: 0.3, speed: [1.2, 3.4], life: [0.5, 1.2], size: [0.04, 0.09], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R }));
  dust.done(); sp.done(); S.add(dust.points, sp.points);
  const ring = shockRing('#ff9a6a', 0.7); S.add(ring);
  // 鏡頭
  const cam = cam0(), keys = [], Ld = lead(times, k, 1.3);
  shot(keys, 0, 2.2, [0, 3.6, 13], [0, 3.3, -8], [0, 2.9, 9.6], [0, 3.0, -8], 48, 46, 'out');
  const f0 = times[0] - Ld;
  if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [-2.5, 1.8, 8], [1, 2.2, -6], [2.5, 1.8, 7], [-1, 2.2, -6], 46, 46, 'lin');
  ex.forEach((e, i) => {
    const nx = i < k - 1 ? times[i + 1] - Ld : fin;
    shot(keys, e.T0 - Ld, e.T0 - 0.1, [-e.s * 0.8, 2.3, e.z + 5.0], [e.x, 1.6, e.z], [-e.s * 0.4, 2.1, e.z + 4.4], [e.x * 0.9, 1.7, e.z], 40, 38, 'lin');
    shot(keys, e.T0 - 0.1, nx, [-e.s * 0.8, 2.6, e.z + 4.2], [e.x * 0.75, 2.3, e.z], [-e.s * 1.3, 2.8, e.z + 4.9], [e.x * 0.7, 2.4, e.z], 40, 42, 'out');
  });
  shot(keys, fin, dur + 0.5, [2.0, 1.7, -0.6], [0.1, 3.9, -8.6], [1.4, 1.4, -1.6], [0.1, 4.3, -8.6], 54, 60, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const quake = 0.13 * bell(seg(t, roar, roar + 1.1));
      rig(cam, t, { shake: H.shake + quake, hand: 0.03 });
      const flick = t > fin && t < roar ? (Math.sin(t * 57) > 0.1 ? 1 : 0.15) : 1;
      ex.forEach((e, i) => {
        const on = seg(t, e.T0 - 1.0, e.T0 - 0.92), fl = t < e.T0 - 0.6 ? (Math.sin(t * 90 + i) > -0.3 ? 1 : 0.3) : 1;
        e.sp.intensity = 90 * on * fl * flick * (t > roar ? 0.55 : 1);
        e.beam.material.uniforms.o.value = on * fl * flick * (t > roar ? 0.55 : 1);
        e.beam.visible = on > 0;
        // 醒來：抖動 → 跳一下 → 轉頭看鏡頭；暴龍吼時一起嚇一跳
        const shake = bell(seg(t, e.T0 - 0.6, e.T0 - 0.05)), hop = bell(seg(t, e.T0 - 0.05, e.T0 + 0.45)), scare = bell(seg(t, roar + 0.05, roar + 0.45));
        e.d.rotation.z = 0.05 * Math.sin(t * 48) * shake;
        e.d.position.y = 0.81 + 0.45 * hop + 0.3 * scare;
        e.d.rotation.y = e.face * (1 - 0.55 * bell(seg(t, e.T0, e.T0 + 1.6))) + 0.25 * Math.sin(t * 30) * scare;
        const u = seg(t, e.T0 - 0.05, e.T0 + 0.5);
        e.b.visible = u > 0;
        e.b.position.set(0, lerp(0.8, 2.75, ease.outBack(u, 1.6)) + (u >= 1 ? 0.08 * Math.sin(t * 2.2 + i) : 0), 1.25);
        e.b.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, e.T0 - 0.05, e.T0 + 0.3), 2)));
        e.b.userData.b.rotation.y = settleSpin(t, e.T0, 1);
      });
      hang.forEach((g, i) => { g.position.y = 2.4 + 0.5 * bell(seg(t, roar + 0.05, roar + 0.5)); g.rotation.z = 0.15 * Math.sin(t * 30) * bell(seg(t, roar, roar + 0.9)); });
      rexSpot.intensity = 160 * seg(t, roar - 0.5, roar - 0.35) * (t < roar ? flick : 1);
      L0.key.intensity = 1.15 * flick;
      if (T) {
        if (t >= roar - 0.45) T.pose('TRex_Attack', (t - (roar - 0.45)) * 0.95, false);
        else T.pose('TRex_Idle', 0);
        ring.position.copy(headOf(T, REX_LEN)).add(rexP.position);
      } else ring.position.set(0, 4, -6);
      ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, roar, 7, 0.7);
      dust.update(t); sp.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: Math.max(cf.zoom, 0.12 * bell(seg(t, roar, roar + 0.5))), bloom: 1.0, exposure: 1.0, vignette: 0.75, sat: 1.1, ca: 0.012 * bell(seg(t, roar, roar + 0.6)) };
    }
  };
}

/* ======================================================================
   1. 化石挖掘：烈日荒原、Grab3D 化石挖掘坑 → 刷子在沙地上來回刷、揚起沙塵 → 號碼球從沙裡蹦出、排在坑上方
      → 三角龍、劍龍、腕龍在旁邊探頭看 → 暴龍從後方走進來大吼
   ====================================================================== */
function digsite(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'dig'), last = times[k - 1];
  const S = new THREE.Scene();
  sky(S, { top: '#3f7fc4', mid: '#b8d4ee', bot: '#f2dcae', sun: [0.45, 0.4, -1], sunCol: '#fff2c8' });
  S.fog = new THREE.Fog('#ead8b4', 30, 110);
  const sand = canvasTex(512, 512, (g, w) => { g.fillStyle = '#b98f58'; g.fillRect(0, 0, w, w); for (let i = 0; i < 7000; i++) { const c = 140 + Math.random() * 60; g.fillStyle = `rgba(${c},${c * 0.78},${c * 0.5},.35)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(24, 24);
  const gnd = mesh(new THREE.RingGeometry(3.15, 95, 64, 1), mat('#ffffff', { map: sand, r: 0.95 }), 0, -0.01, 0, S); gnd.rotation.x = -Math.PI / 2; gnd.castShadow = false;
  lights(S, { key: '#fff0d8', keyI: 2.1, keyPos: [7, 11, 5], size: 10, rim: '#ffd0a0', rimI: 0.7, hemiSky: '#cfe4ff', hemiGround: '#a07848', hemiI: 0.45 });
  S.userData.envI = 0.35;
  // 挖掘坑（4 m 地磚放大 1.6 倍；地面頂原本在 0.6 m）
  const D = makeActor('digsite', { length: 6.4 });
  if (D) { D.root.position.y = -0.96; S.add(D.root); }
  else { mesh(cyl(3.2, 3.2, 0.2, 48), mat('#c9a46e', { r: 1 }), 0, -0.1, 0, S); mesh(cyl(2.3, 2.0, 0.05, 40), mat('#a8824e', { r: 1 }), 0, 0.01, 0.2, S); }
  const FLOOR = D ? -0.7 : 0.03;
  // 遠方平頂山、岩石
  const strata = canvasTex(64, 512, (g, w, h) => { const c = ['#d88a54', '#b85a34', '#e0a070', '#a84a2c', '#cc7446', '#e8b890', '#b4583a']; let y = 0, i = 0; while (y < h) { const q = 10 + (i * 37) % 34; g.fillStyle = c[i % 7]; g.fillRect(0, y, w, q); g.fillStyle = 'rgba(90,30,10,.25)'; g.fillRect(0, y, w, 2); y += q; i++; } }), mesaM = mat('#ffffff', { map: strata, r: 0.95 });
  [[-30, -55, 9, 10], [-8, -70, 14, 14], [22, -60, 10, 12], [45, -48, 8, 9], [-50, -35, 7, 8]].forEach(([x, z, r, h], q) => { const g = lathe([[r * 1.55, -0.2], [r * 1.22, h * 0.2], [r * 1.02, h * 0.36], [r * 0.95, h * 0.4], [r * 0.92, h * 0.7], [r * 0.84, h * 0.74], [r * 0.82, h * 0.96], [r * 0.76, h], [0.01, h * 1.01]], 40), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.1 * Math.sin(a * 5 + q) + 0.07 * Math.sin(a * 11 + q * 2) + 0.035 * Math.sin(a * 23); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); uv.setXY(i, a, p.getY(i) / 14 + 0.02 * Math.sin(a * 6)); } g.computeVertexNormals(); mesh(g, mesaM, x, 0, z, S); });
  for (let i = 0; i < 22; i++) { const a = R() * TAU, r = R.range(5, 16), s = R.range(0.3, 1.1); const m = boulder(S, Math.cos(a) * r, s * 0.35, Math.sin(a) * r - 3, s, '#c08a5c', i); if (Math.sin(a) * r - 3 > 2 && Math.abs(Math.cos(a) * r) < 6) m.visible = false; }
  // 旁觀的恐龍
  const watchers = [['trice', -5.4, -1.2, 1.25, 1.1], ['stego', 5.8, -2.2, -1.3, 1.15], ['brachio', -7, -13, 0.55, 2.6], ['raptor', 4.3, 2.4, -2.1, 0.9]].map(([kind, x, z, ry, s], i) => {
    const g = group(S, x, 0, z); g.add(dino(kind, s)); g.rotation.y = ry; return { g, ry, i };
  });
  // 號碼球：埋在坑底不同位置
  const slots = nums.map((n, i) => {
    const o = i - (k - 1) / 2, x = D ? o * 0.85 + R.range(-0.15, 0.15) : o * 0.8, z = D ? 0.25 + (i % 2 ? -0.35 : 0.35) : 0.2;
    const b = glowBall(n, 0.32); S.add(b);
    const mound = mesh(sphere(0.42, 16, 10), mat('#c9a06a', { r: 1 }), x, FLOOR, z, S); mound.scale.set(1, 0.35, 1);
    return { n, b, x, z, mound, T0: times[i], rx: o * 0.9, ry: 2.3 + (i % 2) * 0.25 };
  });
  // 刷子（看不見的考古學家在刷）
  const brush = group(S);
  mesh(cyl(0.03, 0.035, 0.6, 10), mat('#a8743a', { r: 0.6 }), 0, 0.32, 0, brush).rotation.z = 0.5;
  mesh(rbox(0.3, 0.08, 0.12, 0.02), mat('#3a2a1a', { r: 0.9 }), 0.0, 0.04, 0, brush);
  brush.visible = false;
  // 叢林探險家：拿鏟子在坑裡挖，挖到就舉手歡呼；暴龍一吼就蹲下抱頭
  const EX = makeActor('explorer', { height: 1.8 });
  const shv = shovel(), held = new THREE.Group(), hp = V3(0, 0, 0), hl = V3(0, 0, 0), hs = V3(0, 0, 0), hq = new THREE.Quaternion(), dq = new THREE.Quaternion(), dn = V3(0, 0, 0), YD = V3(0, -1, 0); let gripL = null;
  if (EX) { S.add(EX.root, shv); hold({ A: EX, root: EX.root }, 'R', held); gripL = EX.model.getObjectByName('GripL'); }
  const dust = new Particles(1400, { shape: 'smoke', add: false, drag: 1.6, grow: 2.5, gravity: [0.3, 0.2, 0], opacity: 0.5 });
  slots.forEach(s => {
    for (let j = 0; j < 14; j++) dust.add([s.x + R.range(-0.3, 0.3), FLOOR + 0.1, s.z + R.range(-0.2, 0.2)], [R.range(-0.6, 0.6), R.range(0.3, 0.9), R.range(-0.3, 0.5)], s.T0 - 1.15 + j * 0.07, R.range(0.6, 1.1), R.range(0.15, 0.3), '#e0c08a', 1);
    dust.burst({ t: s.T0, n: 90, at: [s.x, FLOOR + 0.15, s.z], r: 0.25, dir: [0, 1, 0.2], cone: 1.1, speed: [1, 3], life: [0.7, 1.4], size: [0.2, 0.45], colors: ['#e6c896', '#d4b07a'], k: 1, R });
  });
  const st1 = last + 0.55, st2 = last + 0.95, roar = last + 1.45;
  [st1, st2].forEach((s2, j) => dust.burst({ t: s2, n: 120, at: [6 - j * 1.2, 0.1, -7 + j * 1.0], r: 1, flatY: 0.1, dir: [0, 0.3, 1], cone: 1.5, speed: [1, 3], life: [0.9, 1.6], size: [0.5, 0.9], colors: ['#d8bc8a'], k: 1, R }));
  const sp = new Particles(700, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 });
  slots.forEach(s => sp.burst({ t: s.T0, n: 100, at: [s.x, FLOOR + 0.3, s.z], r: 0.25, speed: [1.2, 3.5], life: [0.5, 1.2], size: [0.04, 0.09], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R }));
  const pebbles = new Debris(new THREE.DodecahedronGeometry(0.05, 0), mat('#b89060', { r: 1 }), slots.flatMap(s => Array.from({ length: 10 }, () => ({ p: [s.x, FLOOR + 0.1, s.z], v: [R.range(-1.4, 1.4), R.range(1.5, 3.2), R.range(-1, 1.4)], t0: s.T0, spin: [R.range(-9, 9), R.range(-9, 9), 0], s: R.range(0.6, 1.4), floor: FLOOR, bounce: 0.3 }))));
  dust.done(); sp.done(); S.add(dust.points, sp.points, pebbles.mesh);
  const REX_LEN = 8, T = makeRex(REX_LEN); if (T) S.add(T.root);
  const ring = shockRing('#ffe0b0', 0.55); S.add(ring);
  // 鏡頭
  const cam = cam0(), keys = [], Ld = lead(times, k, 1.3);
  shot(keys, 0, 2.2, [0, 7, 13], [0, 0, -1], [0, 5.2, 10], [0, 0.2, 0], 42, 40, 'out');
  const f0 = times[0] - Ld;
  if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [-6, 3, 6], [0, 0.5, 0], [6, 3, 6], [0, 0.5, 0], 42, 42, 'lin');
  slots.forEach((s, i) => {
    const nx = i < k - 1 ? times[i + 1] - Ld : st1 - 0.4;
    if (EX) shot(keys, s.T0 - Ld, s.T0 - 0.05, [s.x + 1.5, FLOOR + 1.9, s.z + 3.5], [s.x, FLOOR + 0.75, s.z - 0.4], [s.x + 0.9, FLOOR + 1.6, s.z + 3.0], [s.x, FLOOR + 0.75, s.z - 0.4], 40, 38, 'lin');
    else shot(keys, s.T0 - Ld, s.T0 - 0.05, [s.x + 0.9, FLOOR + 2.0, s.z + 2.6], [s.x, FLOOR + 0.1, s.z], [s.x + 0.6, FLOOR + 1.7, s.z + 2.2], [s.x, FLOOR + 0.2, s.z], 40, 38, 'lin');
    shot(keys, s.T0 - 0.05, nx, [s.x + 0.4, 1.4, s.z + 4.2], [s.x * 0.5, 1.6, 0], [0, 2.4, 6.2], [0, 1.8, 0], 40, 44, 'out');
  });
  shot(keys, st1 - 0.4, dur + 0.5, [-1.8, 1.5, 7.2], [2.2, 2.3, -2.4], [-1.2, 1.2, 6.8], [2.3, 2.6, -2.6], 52, 56, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const quake = 0.14 * (bell(seg(t, st1, st1 + 0.35)) + bell(seg(t, st2, st2 + 0.35))) + 0.12 * bell(seg(t, roar, roar + 1.0));
      rig(cam, t, { shake: H.shake + quake, hand: 0.03 });
      let brushOn = false;
      slots.forEach((s, i) => {
        const w = seg(t, s.T0 - 1.2, s.T0 - 0.12);
        if (w > 0 && w < 1) { brushOn = true; brush.position.set(s.x + 0.28 * Math.sin(t * 15), FLOOR + 0.08 + 0.05 * Math.abs(Math.cos(t * 15)), s.z + 0.12); brush.rotation.set(0, 0.3, -0.2 * Math.sin(t * 15)); }
        s.mound.scale.set(1 - 0.5 * w, 0.35 * (1 - w), 1 - 0.5 * w); s.mound.visible = w < 1;
        const up = seg(t, s.T0 - 0.05, s.T0 + 0.25), fly = seg(t, s.T0 + 0.35, s.T0 + 1.05);
        s.b.visible = t > s.T0 - 0.35;
        const y0 = lerp(FLOOR - 0.15, FLOOR + 0.12, seg(t, s.T0 - 0.35, s.T0 - 0.05)) + 0.75 * ease.outBack(up, 2);
        const e = ease.inOut(fly);
        s.b.position.set(lerp(s.x, s.rx, e), lerp(y0, s.ry, e) + 0.6 * bell(fly) + (fly >= 1 ? 0.06 * Math.sin(t * 2.4 + i) : 0), lerp(s.z, 0.4, e));
        s.b.userData.h.visible = t > s.T0 - 0.05;
        s.b.scale.setScalar(1 + 0.15 * bell(seg(t, s.T0 - 0.05, s.T0 + 0.25)));
        veil(s.b.userData.b, t >= s.T0 - 0.05); s.b.userData.b.rotation.y = settleSpin(t, s.T0, 1.5);
      });
      brush.visible = brushOn && !EX;
      if (EX) {
        // 換到下一個坑：剛好在鏡頭切換的那一刻
        let i = slots.findIndex((s, j) => t < (j < k - 1 ? times[j + 1] - Ld : 99)); if (i < 0) i = k - 1;
        const s = slots[i], dg = smooth(seg(t, s.T0 - 1.35, s.T0 - 1.2)) * (1 - smooth(seg(t, s.T0 - 0.1, s.T0 + 0.1))), ch = smooth(seg(t, s.T0 - 0.05, s.T0 + 0.15)) * (1 - smooth(seg(t, s.T0 + 1.4, s.T0 + 1.7))), dk = smooth(seg(t, roar - 0.15, roar + 0.1)), hi = i === 0 ? 1 - smooth(seg(t, 1.9, 2.3)) : 0;
        EX.root.position.set(s.x - 0.15, FLOOR, s.z - 0.95); EX.root.rotation.y = 0.15;
        EX.blend([['Idle', t, Math.max(0, 1 - dg - ch - hi) * (1 - dk)], ['Wave', t, hi], ['Dig', t, dg], ['Cheer', t, ch * (1 - dk)], ['Kneel', t, dk]]);
        held.updateWorldMatrix(true, false); held.matrixWorld.decompose(hp, hq, hs); if (gripL) { gripL.updateWorldMatrix(true, false); hl.setFromMatrixPosition(gripL.matrixWorld); dn.subVectors(hl, hp).normalize(); } dq.setFromUnitVectors(YD, dn);
        shv.quaternion.copy(hq).slerp(dq, dg); shv.position.copy(hp).addScaledVector(dn, 0.3 * dg);
      }
      watchers.forEach(w => {
        const peek = slots.reduce((a, s) => a + bell(seg(t, s.T0 - 0.2, s.T0 + 1.2)), 0), scare = bell(seg(t, roar, roar + 0.5));
        w.g.rotation.y = w.ry + 0.12 * Math.sin(t * 0.7 + w.i) - 0.4 * scare;
        w.g.rotation.x = 0.06 * Math.min(1, peek) + 0.01 * Math.sin(t * 1.3 + w.i);
        w.g.position.y = 0.25 * scare;
      });
      if (T) { T.root.visible = t > st1 - 1.0; rexWalk(T, t, [11, 0, -11], [5.0, 0, -3.6], st1, roar, 0.5); }
      ring.position.copy(T ? headOf(T, REX_LEN) : V3(3, 3, -3)); ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, roar, 6, 0.6);
      dust.update(t); sp.update(t); pebbles.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: Math.max(cf.zoom, 0.12 * bell(seg(t, roar, roar + 0.5))), bloom: 0.5, exposure: 0.88, vignette: 0.45, sat: 1.14, dof: t > st1 - 0.4 ? 0.25 : 0.85, ca: 0.01 * bell(seg(t, roar, roar + 0.6)) };
    }
  };
}

/* ======================================================================
   2. 火山噴球：黃昏的恐龍谷（湖邊腕龍、棘龍、劍龍、三角龍在吃草，翼手龍站在岩石上）→ 火山轟一聲噴出火球，
      火球劃過天空落進恐龍巢、外殼碎開變成號碼球 → 暴龍從湖邊走過來大吼，恐龍們嚇一跳
   ====================================================================== */
function volcano(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'volc'), last = times[k - 1];
  const S = new THREE.Scene();
  sky(S, { top: '#2e5aa0', mid: '#f0a878', bot: '#ffd8a0', sun: [-0.5, 0.14, -1], sunCol: '#ffcc88' });
  S.fog = new THREE.Fog('#e8b890', 35, 130);
  const grass = canvasTex(512, 512, (g, w) => { g.fillStyle = '#4f8a32'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${50 + Math.random() * 70},${100 + Math.random() * 70},${30 + Math.random() * 30},.5)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 3); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(20, 20);
  ground(S, '#fff', { mat: mat('#ffffff', { map: grass, r: 0.95 }), r: 120 });
  lights(S, { key: '#ffe0b8', keyI: 2.5, keyPos: [-8, 9, 3], size: 10, rim: '#ff9a5a', rimI: 1.3, hemiSky: '#ffd9b0', hemiGround: '#2a3a14', hemiI: 0.65 });
  // 湖
  const lake = mesh(new THREE.CircleGeometry(7, 48), mat('#1f6a9a', { r: 0.12, cc: 1, env: 0.55 }), -9, 0.02, -11, S, false); lake.rotation.x = -Math.PI / 2; lake.receiveShadow = true;
  { // 遠山兩層（越遠越淡）、近處小石塊與野花
    const ridge = (r, h, col, sd) => { const n = 150, g = new THREE.BufferGeometry(), p = [], ix = []; for (let i = 0; i <= n; i++) { const a = -Math.PI * 1.08 + i / n * Math.PI * 1.16, y = h * (0.45 + 0.3 * Math.sin(a * 7 + sd) + 0.2 * Math.sin(a * 17 + sd * 2) + 0.1 * Math.abs(Math.sin(a * 41 + sd))); p.push(Math.cos(a) * r, -1, Math.sin(a) * r, Math.cos(a) * r, Math.max(0.5, y), Math.sin(a) * r); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: false }), 0, 0, 0, S, false); return m; };
    ridge(112, 26, '#dba48e', 1); ridge(96, 15, '#b98a6c', 4); ridge(80, 7, '#7f9a56', 2);
    const pet = ['#ff8ab0', '#ffd34d', '#ffffff', '#b48aff'].map(c => mat(c, { r: 0.7 }));
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = R.range(3.6, 12), s = R.range(0.08, 0.28); if (Math.sin(a) * r > 4) continue; boulder(S, Math.cos(a) * r, s * 0.3, Math.sin(a) * r - 1, s, '#9a8a78', i + 9); }
    const pg = sphere(0.05, 8, 6); for (let i = 0; i < 40; i++) { const a = R() * TAU, r = R.range(2.6, 9), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 3) continue; const m = pet[i % 4], g = group(S, x, 0.16 + R() * 0.08, z); mesh(cyl(0.008, 0.01, 0.2, 5), mat('#3a7a2a', { r: 0.9 }), 0, -0.1, 0, g, false); for (let j = 0; j < 5; j++) mesh(pg, m, 0.055 * Math.cos(j * TAU / 5), 0, 0.055 * Math.sin(j * TAU / 5), g, false).scale.set(0.9, 0.4, 0.9); mesh(pg, mat('#ffb020', { r: 0.6 }), 0, 0.02, 0, g, false).scale.setScalar(0.6); }
  }
  // 火山（火球從這裡噴出）
  const VX = 16, VY = 21, VZ = -42;
  const volc = group(S, VX, 0, VZ);
  volcanoCone(volc, 17, 21.2, 2.8);
  const crater = mesh(cyl(2.8, 2.8, 0.4, 24), glow('#ff5a1a', 3), 0, 21.2, 0, volc, false);
  const smoke = new Particles(400, { shape: 'smoke', add: false, drag: 0.3, grow: 4, gravity: [1.2, 0.4, 0], opacity: 0.5 });
  for (let i = 0; i < 400; i++) smoke.add([VX + R.range(-1.5, 1.5), VY + 0.5, VZ], [R.range(-0.4, 0.4), R.range(1.5, 3), R.range(-0.4, 0.4)], -6 + i * (dur + 6) / 400, R.range(4, 6), R.range(1.5, 3), '#5a5058', 0.9);
  smoke.done(); S.add(smoke.points);
  // 吃草的恐龍、站在岩石上的翼手龍
  const herd = [['brachio', -14, -18, 0.6, 2.8], ['spino', -4.5, -13, -0.9, 1.5], ['stego', 7.5, -9, -1.9, 1.3], ['trice', 9.5, -2.5, -2.4, 1.15], ['raptor', -6.5, 1.5, 2.3, 0.95]].map(([kind, x, z, ry, s], i) => {
    const g = group(S, x, 0, z); g.add(dino(kind, s)); g.rotation.y = ry; return { g, ry, i, y0: 0 };
  });
  [[-4.4, -2.6, 0.75, 0.7], [4.8, -1.8, 0.65, -0.8]].forEach(([x, z, s, ry], i) => {
    const r = boulder(S, x, s * 0.5, z, s * 1.1, '#94826c', i + 3); r.scale.set(s * 1.45, s * 0.92, s * 1.2);
    const g = group(S, x, s * 1.15, z); g.add(dino('ptero', 0.62)); g.rotation.y = ry;
    herd.push({ g, ry, i: 5 + i, y0: s * 1.15 });
  });
  // 樹叢
  [[-14, -4], [13, -14], [-19, -22], [3, -22], [16, 3], [-12, 6]].forEach(([x, z], i) => palm(S, x, z, { h: 5 + (i % 3) * 0.6, bend: 0.7 + (i % 2) * 0.6, yaw: i * 2.1 }));
  const fern = new THREE.InstancedMesh(fernGeo(), leafMat(), 40), fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), fe = new THREE.Euler(); fern.castShadow = fern.receiveShadow = true;
  for (let i = 0; i < 40; i++) { const a = Math.PI * (1 + i / 39) + 0.1 * Math.sin(i * 7), r = 4.6 + (i * 37 % 11), s = 0.6 + (i * 13 % 7) * 0.1; fern.setMatrixAt(i, fm.compose(V3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.8 - 1), fq.setFromEuler(fe.set(0, i * 2.4, 0)), V3(s, s, s))); }
  S.add(fern);
  // 巢（樹枝編的）
  const NR = 0.9 + k * 0.26;
  makeNest(S, 0, 0.2, 0, NR, 0.3, [1, 0.65, 0.7], { n: 300, color: '#b89a70' });
  mesh(cyl(NR, NR, 0.12, 40), mat('#6a4e2a', { r: 1 }), 0, 0.07, 0, S).scale.set(1, 1, 0.7);
  // 火球 → 號碼球
  const crust = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 1, emissive: new THREE.Color('#ff4a10'), emissiveIntensity: 1.6 });
  const fb = nums.map((n, i) => {
    const o = i - (k - 1) / 2, sx = o * 0.5, sz = (i % 2 ? -0.1 : 0.1), T0 = times[i];
    const b = glowBall(n, 0.3); S.add(b);
    const shell = mesh(new THREE.IcosahedronGeometry(0.38, 1), crust, 0, 0, 0, b, false);
    const fire = halo('#ff7a2a', 2.2, 2.2); b.add(fire);
    const P0 = V3(VX, VY + 0.5, VZ), E = V3(sx, 0.42, sz), C = V3((VX + sx) / 2, 27 + R.range(-2, 2), (VZ + sz) / 2);
    return { n, b, shell, fire, T0, sx, sz, P0, E, C, i, launch: T0 - 2.1 };
  });
  const bez = (a, c, b, u) => V3(0, 0, 0).addScaledVector(a, (1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(b, u * u);
  const st1 = last + 0.55, st2 = last + 0.95, roar = last + 1.45;
  const trail = new Particles(2600, { shape: 'glow', drag: 0.6, gravity: [0, 1.5, 0], opacity: 0.9 });
  const lava = new Particles(900, { shape: 'glow', gravity: [0, -9, 0], drag: 0.2 });
  const sp = new Particles(700, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 });
  const dust = new Particles(700, { shape: 'smoke', add: false, drag: 2, grow: 3, opacity: 0.5 });
  fb.forEach(f => {
    for (let j = 0; j < 60; j++) { const u = j / 60, p = bez(f.P0, f.C, f.E, u); trail.add([p.x, p.y, p.z], [R.range(-0.3, 0.3), R.range(0, 0.5), R.range(-0.3, 0.3)], f.launch + u * 2.1, R.range(0.4, 0.8), R.range(0.5, 1.1), R() < 0.5 ? '#ff7a2a' : '#ffc040', 2.2); }
    lava.burst({ t: f.launch, n: 180, at: [VX, VY + 0.5, VZ], r: 1.2, dir: [0, 1, 0.1], cone: 0.5, speed: [6, 13], life: [1.2, 2.2], size: [0.4, 0.9], colors: ['#ff5a1a', '#ffb02a', '#ff2a0a'], k: 3, R });
    sp.burst({ t: f.T0, n: 100, at: [f.sx, 0.6, f.sz], r: 0.3, speed: [1.2, 3.4], life: [0.5, 1.2], size: [0.04, 0.09], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R });
    dust.burst({ t: f.T0, n: 34, at: [f.sx, 0.2, f.sz], r: 0.4, flatY: 0.1, dir: [0, 0.25, 0], cone: 1.5, speed: [1.6, 3.2], life: [0.5, 0.9], size: [0.14, 0.3], colors: ['#a08a70'], k: 1, R });
  });
  [st1, st2].forEach((s2, j) => dust.burst({ t: s2, n: 120, at: [-7 + j * 1.2, 0.1, -4 + j * 0.8], r: 1, flatY: 0.1, dir: [0, 0.3, 1], cone: 1.5, speed: [1, 3], life: [0.6, 1.1], size: [0.25, 0.5], colors: ['#a89068'], k: 1, R }));
  const chips = new Debris(new THREE.TetrahedronGeometry(0.08), crust, fb.flatMap(f => Array.from({ length: 12 }, () => ({ p: [f.sx, 0.5, f.sz], v: [R.range(-2, 2), R.range(1.5, 3.5), R.range(-1.5, 2)], t0: f.T0, spin: [R.range(-9, 9), R.range(-9, 9), 0], s: R.range(0.6, 1.4), floor: 0.05, bounce: 0.3 }))));
  trail.done(); lava.done(); sp.done(); dust.done(); S.add(trail.points, lava.points, sp.points, dust.points, chips.mesh);
  const REX_LEN = 8, T = makeRex(REX_LEN); if (T) S.add(T.root);
  const ring = shockRing('#ffe0b0', 0.55); S.add(ring);
  // 鏡頭
  const cam = cam0(), keys = [], Ld = lead(times, k, 2.2);
  shot(keys, 0, 2.2, [0, 6, 16], [4, 6, -30], [2, 4.5, 13], [6, 8, -34], 48, 46, 'out');
  const f0 = times[0] - Ld;
  if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [-5, 1.6, 8], [-2, 2.5, -8], [5, 1.6, 8], [4, 3, -10], 44, 44, 'lin');
  fb.forEach((f, i) => {
    const nx = i < k - 1 ? times[i + 1] - Ld : st1 - 0.4;
    shot(keys, f.T0 - Ld, f.T0 - 0.45, [f.sx - 2.5, 1.4, 7], [VX * 0.6, 14, VZ * 0.6], [f.sx - 2, 1.4, 6.4], [f.sx + 2, 5, -6], 50, 48, 'inOut');
    shot(keys, f.T0 - 0.45, nx, [f.sx + 0.9, 1.5, 3.4], [f.sx, 1.0, 0], [f.sx * 0.5 + 1.1, 1.7, 4.4], [0, 0.6, 0], 40, 42, 'out');
  });
  shot(keys, st1 - 0.4, dur + 0.5, [2.3, 1.5, 6.4], [-2.6, 2.0, -2.8], [1.7, 1.3, 5.9], [-2.5, 2.35, -3.0], 52, 56, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const boom = fb.reduce((a, f) => a + bell(seg(t, f.launch, f.launch + 0.5)), 0);
      const quake = 0.06 * Math.min(1, boom) + 0.14 * (bell(seg(t, st1, st1 + 0.35)) + bell(seg(t, st2, st2 + 0.35))) + 0.12 * bell(seg(t, roar, roar + 1.0));
      rig(cam, t, { shake: H.shake + quake, hand: 0.03 });
      crater.material.color.setRGB(3 + 4 * boom, 1.05 + 1.2 * boom, 0.3);
      fb.forEach(f => {
        const u = seg(t, f.launch, f.T0);
        f.b.visible = t > f.launch;
        if (t < f.T0) { f.b.position.copy(bez(f.P0, f.C, f.E, u)); f.b.rotation.set(t * 5, t * 3, 0); }
        else {
          const a = t - f.T0, bounce = 0.45 * Math.abs(Math.sin(a * 6)) * Math.exp(-a * 4.5);
          f.b.position.set(f.sx * (1.25 + 0.4 * smooth(seg(t, st1 - 0.4, st1 - 0.3))), 0.42 + 0.42 * ease.inOut(seg(a, 0.25, 0.8)) + 0.04 * Math.sin(a * 2.4) * seg(a, 0.8, 1.2) + bounce + (t > roar ? 0.25 * bell(seg(t, roar, roar + 0.5)) : 0), f.sz);
          f.b.rotation.set(0, 0, 0);
        }
        f.shell.visible = f.fire.visible = t < f.T0;
        f.b.userData.h.visible = t >= f.T0;
        f.b.userData.b.visible = t >= f.T0; f.b.userData.b.rotation.y = t < f.T0 ? 0 : settleSpin(t, f.T0, 1.5);
      });
      herd.forEach(h => {
        const scare = bell(seg(t, roar, roar + 0.5)), jump = fb.reduce((a, f) => a + bell(seg(t, f.T0, f.T0 + 0.35)), 0) * (h.i >= 5 ? 1 : 0.3);
        h.g.rotation.x = (h.i >= 5 ? 0 : 0.05 * Math.sin(t * 0.9 + h.i * 1.7) + 0.08);
        h.g.rotation.y = h.ry + 0.08 * Math.sin(t * 0.4 + h.i) + 0.5 * scare;
        h.g.position.y = h.y0 + 0.3 * scare + 0.25 * Math.min(1, jump);
      });
      if (T) { T.root.visible = t > st1 - 1.0; rexWalk(T, t, [-14, 0, -8], [-6.4, 0, -3.2], st1, roar, 1.2); }
      ring.position.copy(T ? headOf(T, REX_LEN) : V3(-4, 3, -3)); ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, roar, 6, 0.6);
      trail.update(t); lava.update(t); sp.update(t); dust.update(t); smoke.update(t); chips.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: Math.max(cf.zoom, 0.12 * bell(seg(t, roar, roar + 0.5))), bloom: 0.7, exposure: 0.95, vignette: 0.45, sat: 1.16, dof: t > st1 - 0.4 ? 0.25 : 0.85, ca: 0.01 * bell(seg(t, roar, roar + 0.6)) };
    }
  };
}

export const SCENES = { dinopark };
