/* 賓果連線 — 開獎動畫的「演員」共用工具（人物模型＋沒載到時的程式畫備援）
   - cast(name, opts, look)：人物。模型在就用模型，不在就用 human(look)，兩種都有同樣的介面 pose／act／hold
   - act(t, [[開始秒數, 動作, 循環?, 速度?], …])：照時間表換動作，前後 0.22 秒交叉淡入；整支是 t 的純函式
   - hold(C, 'R', obj)：把道具放進手裡（握把骨 Grip，+Y＝握把往上的方向） */
import { THREE } from './bg-3d.js?v=bg27';
import { faceNumber, seg, smooth, bell, lerp, ease, rng, group, track, mesh, rbox, cyl, sphere, capsule, lathe, mat, metal, glow, ball, halo, canvasTex, V } from './bg-3d-kit.js?v=bg27';
import { makeActor, clipOf } from './bg-3d-models.js?v=bg27';
import { human } from './bg-3d-parts.js?v=bg27';

export const TAU = Math.PI * 2, V3 = V;
export const cam0 = () => { const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 900); c.userData.fov = 40; return c; };
export function shot(keys, t0, t1, p0, l0, p1, l1, fov0 = 40, fov1 = fov0, e = 'inOut') {
  const lt = keys.length ? keys[keys.length - 1].t : -1e9;
  t0 = Math.max(t0, lt); if (t1 <= t0 + 0.05) return;
  keys.push({ t: t0, p: p0, l: l0, fov: fov0, cut: keys.length > 0 });
  keys.push({ t: t1, p: p1, l: l1, fov: fov1, e });
}
export const rigOf = keys => ({ rig: track(keys), cuts: keys.filter(q => q.cut).map(q => q.t) });
export const shadowAll = g => { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; };
export const lead = (times, k, want) => (k > 1 ? Math.min(want, times[1] - times[0] - 0.05) : want);
export const peak = (t, times, a, b) => Math.max(0, ...times.map(h => bell(seg(t, h + a, h + b))));

/* 備援小人的簡單姿勢：[左右手前舉, 左右手外張, 蹲低] */
const EASY = {
  Wave: t => [[-0.2, -2.6], [0.15, 0.5 + 0.3 * Math.sin(t * 9)], 0], Cheer: t => [[-2.7, -2.7], [0.4, 0.4], 0.06 * Math.abs(Math.sin(t * 8))], Clap: t => [[-1.2, -1.2], [-0.3 + 0.2 * Math.sin(t * 14), -0.3 + 0.2 * Math.sin(t * 14)], 0],
  Point: () => [[-0.1, -1.6], [0.15, 0.1], 0], Present: () => [[-1.0, -1.0], [0.8, 0.8], 0], Proud: () => [[0.3, 0.3], [0.7, 0.7], 0], Scared: t => [[-2.2, -2.2], [0.2, 0.2], 0.05 * Math.sin(t * 40)], Laugh: t => [[-0.6, -0.6], [0.2, 0.2], 0.03 * Math.sin(t * 16)],
  Cast: t => [[-0.4, -1.6 - 0.8 * bell(seg(t, 0.3, 0.9))], [0.2, 0.1], 0], Slash: t => [[-0.3, lerp(-2.9, -0.6, smooth(seg(t, 0.36, 0.58)))], [0.2, 0.2], 0], Slash2: t => [[-0.3, lerp(-2.9, -0.4, smooth(seg(t, 0.38, 0.5)))], [0.2, 0.2], 0],
  Dig: t => [[-0.9 - 0.5 * Math.sin(t * 5.7), -0.9 - 0.5 * Math.sin(t * 5.7)], [0, 0], 0], Hold: () => [[-1.3, -1.3], [0, 0], 0], Stir: t => [[-1.1, -1.1 + 0.2 * Math.sin(t * 4)], [0.1, 0.2 * Math.cos(t * 4)], 0], Look: () => [[-0.1, -2.0], [0.1, -0.4], 0],
  KK_HitB: t => [[-0.6, -0.8], [0.6, 0.6], 0.05 * bell(seg(t, 0, 0.5))], KK_Raise: () => [[-0.3, -2.5], [0.2, 0.2], 0], KK_Shoot: t => [[-0.3, -1.5 * smooth(seg(t, 0, 0.2))], [0.2, 0], 0], KK_Spell: t => [[-1.1, -1.2 + 0.3 * Math.sin(t * 6)], [0.4, 0.4], 0], KK_Taunt: t => [[-1.6, -1.6], [0.5, 0.5], 0.4 * bell(seg(t, 0.2, 0.65))], KK_Throw: t => [[-0.2, lerp(-2.6, -0.8, smooth(seg(t, 0.6, 0.85)))], [0.2, 0.2], 0], KK_SkIdle: () => [[-0.3, -0.3], [0.3, 0.3], 0],
  KK_IdleB: () => [[-0.4, -0.5], [0.2, 0.2], 0], KK_Block: () => [[-0.3, -1.3], [0.2, -0.2], 0], KK_BlockHit: () => [[-0.3, -1.4], [0.2, -0.2], 0], KK_Cheer: t => [[-2.7, -2.2], [0.3, 0.4], 0.04 * Math.abs(Math.sin(t * 8))],
  KK_Diag: t => [[lerp(-2.6, -0.5, smooth(seg(t, 0.34, 0.5))), -0.3], [0.2, 0.2], 0], KK_Horiz: t => [[-1.4, -0.3], [lerp(-0.8, 1.2, smooth(seg(t, 0.2, 0.36))), 0.2], 0], KK_Leap: t => [[lerp(-2.9, -0.4, smooth(seg(t, 0.62, 0.78))), -0.3], [0.2, 0.2], 0.55 * bell(seg(t, 0.2, 0.68))]
};
const SITS = new Set(['Sit', 'SitWave', 'Rod']);
/* 走路、跑步的步幅：動作播 1 秒，身高 1 公尺的人往前走幾公尺（數字來自動作本身，踩地的腳剛好不滑）。
   pace(動作, 身高)＝動作播 1 秒前進幾公尺。播放速度＝移動速度 ÷ pace；或直接用「走過的距離 ÷ pace」當動作時間 */
const GAIT = { Walk: 0.533, Run: 1.929, NinRun: 3.133, Brush: 0.582, BrushRun: 2.41 };
export const pace = (clip, height) => GAIT[clip] * height;
/* 暴龍走進來：左腳正好在 st1 著地、右腳在 st2 著地，之後慢慢停在 to（stop 停妥），同時融入下一個動作 next（時間 nt）。
   位移完全由步數推算（TRex_Stride 一圈兩步＝身長的 0.45 倍），所以腳不會滑 */
export function rexIn(T, t, len, to, ry, st1, st2, stop, next, nt, loop = true) {
  const P2 = 2 * (st2 - st1), q = Math.min(0.42, (stop - st2) / (2 * P2)), D = 2 * q * P2, u = seg(t, st2, st2 + D);
  const ph = t < st2 ? (t - st1) / P2 : 0.5 + q * (2 * u - u * u), s = (ph - 0.5 - q) * 0.45 * len, k = smooth(seg(t, st2 + 0.08, st2 + D));
  T.root.position.set(to[0] + Math.sin(ry) * s, to[1], to[2] + Math.cos(ry) * s); T.root.rotation.y = ry;
  T.blend([['TRex_Stride', (ph + 6) * T.dur('TRex_Stride'), 1 - k], [next, nt, k, loop]]);
}
export function cast(name, opts = {}, look = {}) {
  const A = makeActor(name, opts), root = A ? A.root : new THREE.Group();
  let H = null, C;
  if (!A) { H = human(look); H.g.scale.setScalar((opts.height || 1.85) / 1.88); root.add(H.g); shadowAll(root); }
  const set = list => {
    if (A) { A.blend(list.map(([c, t, w, loop = true]) => [clipOf(A, c), t, w, loop])); return; }
    const [c, t] = list[list.length - 1], p = (EASY[c] || (() => [[0, 0], [0.12, 0.12], 0]))(t);
    H.arms.forEach((a, j) => a.rotation.set(p[0][j ? 0 : 1], 0, (j ? 1 : -1) * p[1][j ? 0 : 1]));
    H.g.position.y = p[2] - (SITS.has(c) ? 0.42 : 0); H.legs.forEach(l => { l.rotation.x = SITS.has(c) ? -1.45 : 0; });
  };
  C = {
    root, A, H, dur: c => (A ? A.dur(clipOf(A, c)) : 1.2),
    pose(c, t, loop = true) { set([[c, t, 1, loop]]); return C; },
    act(t, plan, fade = 0.22) {
      let i = 0; while (i < plan.length - 1 && t >= plan[i + 1][0]) i++;
      const it = j => { const [s, c, loop = true, sp = 1] = plan[j]; return [c, (t - s) * sp, 1, loop]; };
      const w = i ? smooth(seg(t, plan[i][0], plan[i][0] + fade)) : 1, cur = it(i);
      if (w >= 1) { set([cur]); return C; }
      const old = it(i - 1); old[2] = 1 - w; cur[2] = w; set([old, cur]); return C;
    },
    /* 擺位置：x, z, 面向（弧度，0＝朝鏡頭 +z） */
    at(x, y, z, ry = 0) { root.position.set(x, y, z); root.rotation.y = ry; return C; }
  };
  return C;
}
const _q = new THREE.Vector3();
export function hold(C, side, obj) {
  if (!C.A) { const h = group(C.H.arms[side === 'R' ? 0 : 1], 0, -0.55, 0.03); h.rotation.x = Math.PI / 2; h.add(obj); return h; }
  const b = C.A.model.getObjectByName('Grip' + side); if (!b) return null;
  C.root.updateMatrixWorld(true); const h = group(b); h.scale.setScalar(1 / (b.getWorldScale(_q).x || 1)); h.add(obj); return h;
}

/* ---------- 道具（都以握把處為原點、往 +Y 長） ---------- */
/* 刀劍：刀身是一整片（刃口斜邊、收尖都做在同一個輪廓裡，前端不會再凸出一塊）。round＝日本刀（微彎、單刃斜尖、圓鍔），否則是直的雙刃劍 */
export function sword(len = 0.95, o = {}) {
  const g = new THREE.Group(), w = (o.w || 0.06) * 0.72, y0 = 0.13, y1 = y0 + len + w * 0.4, sh = new THREE.Shape(), steel = metal(o.blade || '#eef2f8', 0.14), gold = metal(o.guard || '#d8a84a', 0.25), bend = o.round ? 0.055 * len : 0, bx = y => bend * ((y - y0) / len) ** 2;
  sh.moveTo(-w / 2, y0); for (let i = 1; i <= 10; i++) { const y = lerp(y0, o.round ? y1 : y1 - w * 1.7, i / 10); sh.lineTo(-w / 2 + bx(y), y); }
  if (o.round) sh.quadraticCurveTo(w * 0.42 + bx(y1), y1 - w * 0.75, w / 2 + bx(y1 - w * 2.0), y1 - w * 2.0); else { sh.lineTo(0, y1); sh.lineTo(w / 2, y1 - w * 1.7); }
  for (let i = 9; i >= 0; i--) { const y = lerp(y0, y1 - w * (o.round ? 2.0 : 1.7), i / 10); sh.lineTo(w / 2 + bx(y), y); }
  mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.006, bevelSize: w * 0.2, bevelOffset: -w * 0.2, bevelSegments: 1, steps: 1 }).translate(0, 0, -0.002), steel, 0, 0, 0, g);
  if (!o.round) mesh(rbox(w * 0.2, len * 0.72, 0.019, 0.004), metal('#aab4c4', 0.3), 0, y0 + len * 0.36, 0, g);   // 劍脊血槽
  if (o.round) { mesh(cyl(0.062, 0.062, 0.014, 28), gold, 0, 0.115, 0, g).scale.z = 0.86; mesh(rbox(w * 1.25, 0.05, 0.024, 0.006), gold, 0, 0.142, 0, g); }
  else { mesh(capsule(0.017, 0.2, 6, 12), gold, 0, 0.115, 0, g).rotation.z = Math.PI / 2; for (const s of [-1, 1]) mesh(sphere(0.026, 14, 10), gold, s * 0.115, 0.115, 0, g); }
  const grip = mat(o.grip || '#3a1a10', { r: 0.75 }), wrap = mat(new THREE.Color(o.grip || '#3a1a10').lerp(new THREE.Color('#ffffff'), 0.28), { r: 0.7 }); mesh(cyl(0.017, 0.018, 0.23, 14), grip, 0, 0, 0, g).scale.z = 0.8;
  for (let i = 0; i < 7; i++) { const r = mesh(new THREE.TorusGeometry(0.0175, 0.0032, 6, 18), wrap, 0, -0.09 + i * 0.03, 0, g); r.rotation.set(Math.PI / 2 + (i % 2 ? 0.35 : -0.35), 0, 0); }
  mesh(o.round ? cyl(0.021, 0.021, 0.022, 16) : sphere(0.03, 16, 12), gold, 0, -0.125, 0, g);
  return shadowAll(g);
}
export function shovel() {
  const g = new THREE.Group(), wood = mat('#9a6a3a', { r: 0.7 });
  mesh(cyl(0.02, 0.022, 1.15, 10), wood, 0, 0.1, 0, g); mesh(cyl(0.018, 0.018, 0.2, 8), wood, 0, 0.67, 0, g).rotation.z = Math.PI / 2;
  const s = mesh(rbox(0.24, 0.3, 0.02, 0.01), metal('#aab2bc', 0.35), 0, -0.6, 0.02, g); s.rotation.x = 0.16; const p = mesh(cyl(0.12, 0.001, 0.12, 4), metal('#aab2bc', 0.35), 0, -0.79, 0.05, g); p.scale.z = 0.12; p.rotation.y = 0;
  return shadowAll(g);
}
export function staff(col = '#8ad8ff', len = 1.5) {
  const g = new THREE.Group(), wood = mat('#6a4424', { r: 0.75 });
  mesh(cyl(0.02, 0.028, len, 10), wood, 0, len * 0.12, 0, g); const y = len * 0.62;
  for (const s of [-1, 1]) { const c = mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 18, Math.PI * 0.8), wood, 0, y + 0.07, 0, g); c.rotation.set(0, s > 0 ? 0 : Math.PI, -0.3); }
  const orb = mesh(sphere(0.06, 18, 12), glow(col, 2.4), 0, y + 0.08, 0, g, false); g.userData.orb = orb; g.userData.tip = V3(0, y + 0.08, 0);
  return g;
}

/* 刀光：建場景時先把刀刃走過的路徑算好，播放時沿路徑亮起、尾巴淡掉 */
export function bladeTrail(pts, col) {
  const n = pts.length, geo = new THREE.BufferGeometry(), p = [], c = new Float32Array(n * 2 * 4), idx = []; pts.forEach(([a, b], i) => { p.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 4)); geo.setIndex(idx); const C1 = new THREE.Color(col);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.frustumCulled = false; m.visible = false;
  const r = { mesh: m, show(t) { const h = (t - r.T0) / r.len, on = h > 0 && h < 1.75; m.visible = on; if (!on) return; for (let i = 0; i < n; i++) { const age = h - i / (n - 1), w = age < 0 ? 0 : Math.max(0, 1 - age / 0.7) ** 1.6; for (const s of [0, 1]) { const a = w * (s ? 0.62 : 0.0), o = (i * 2 + s) * 4; c[o] = C1.r * 1.6; c[o + 1] = C1.g * 1.6; c[o + 2] = C1.b * 1.6; c[o + 3] = a; } } geo.attributes.color.needsUpdate = true; } };
  return r;
}
/* 一次揮刀的刀光：clip 從 T1 秒開始播，a～b＝要畫刀光的動作時間；place(動作時間) 先把人物擺到當時的位置。沒有模型時回傳 null */
export function swingTrail(S, C, blade, clip, T1, a, b, place, col = '#cfe8ff', y0 = 0.42, y1 = 1.06) {
  if (!C.A) return null; const N = 30, pts = []; for (let j = 0; j <= N; j++) { const q = lerp(a, b, j / N); place(q); C.pose(clip, q, false); S.updateMatrixWorld(true); pts.push([blade.localToWorld(V3(0, y0, 0)), blade.localToWorld(V3(0, y1, 0))]); }
  const r = bladeTrail(pts, col); S.add(r.mesh); r.T0 = T1 + a; r.len = b - a; r.pts = pts; return r;
}
/* 劍氣：月牙形的光，從 from 飛到 to；roll＝月牙的傾斜 */
export function crescent(S, col = '#9ae8ff', size = 0.62) {
  const tx = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,255,255,${0.12 + i * 0.2})`; const k = 1 - i * 0.05; g.beginPath(); g.arc(118, 128, 118 * k, -1.35, 1.35); g.quadraticCurveTo(118 + (92 + i * 5) * k, 128, 118 + 118 * k * Math.cos(1.35), 128 - 118 * k * Math.sin(1.35)); g.fill(); } });
  const m = mesh(new THREE.PlaneGeometry(size * 2, size * 2), new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(col).multiplyScalar(2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, 0, 0, S, false), X = V3(0, 0, 0), Y = V3(0, 0, 0), Z = V3(0, 0, 0), M = new THREE.Matrix4(); m.visible = false;
  return { mesh: m, fly(t, t0, t1, from, to, cam, roll = 0) { const u = (t - t0) / (t1 - t0); m.visible = u > 0 && u < 1; if (!m.visible) return; m.position.lerpVectors(from, to, u); X.subVectors(to, from).normalize(); Z.subVectors(cam.position, m.position).normalize(); Y.crossVectors(Z, X).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); m.rotateX(roll); m.scale.set(1, lerp(0.7, 1.5, u), 1); m.material.opacity = Math.min(1, u * 6) * (1 - 0.35 * u); } };
}

/* ---------- 號碼球：開獎前是素色的神祕球（看不到號碼），到 T0 才換成有號碼的球 ---------- */
export { faceNumber };
export function secretBall(n, r, col = '#ffe7a0', o = {}) {
  const g = new THREE.Group(), m = mesh(sphere(r * 0.985, 28, 18), o.mat || mat(o.plain || '#f4c94a', { r: 0.25, cc: 1 }), 0, 0, 0, g), b = faceNumber(ball(n, r)), h = halo(col, r * 4.4, 1.6);
  g.add(b, h); g.userData = { b, m, h };
  /* open 之後露出號碼；glowK＝光暈多亮 */
  g.userData.show = (open, glowK = 0.2, spin = 0) => { b.visible = open; m.visible = !open; h.material.opacity = glowK; b.rotation.y = spin; };
  g.userData.show(false, 0);
  return g;
}
/* 一次「跳出來、停在空中」的動作：回傳高度倍率與左右轉（給 b.rotation.y） */
export const popUp = (t, T0, len = 0.45, over = 1.9) => ease.outBack(seg(t, T0, T0 + len), over);
export const settleSpin = (t, T0, turns = 1.5) => (1 - ease.out(seg(t, T0, T0 + 0.9))) * TAU * turns + 0.22 * Math.sin((t - T0) * 1.5);

/* 木紋／石板貼圖 */
export const planks = (cols, n = 8, o = {}) => { const t = canvasTex(512, 512, (g, w) => { const h = w / n; for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(0, i * h, w, h); g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(0, i * h + h - 4, w, 4); for (let j = 0; j < 10; j++) { g.strokeStyle = `rgba(40,20,5,${0.06 + Math.random() * 0.14})`; g.lineWidth = 1 + Math.random() * 2; const y = i * h + Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 5, w * 2 / 3, y - 5, w, y); g.stroke(); } const x = ((i * 197) % 512); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, i * h, 4, h); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.rep) t.repeat.set(...o.rep); return t; };
export const stones = (base = [120, 118, 126], o = {}) => { const t = canvasTex(512, 512, (g, w) => { g.fillStyle = `rgb(${base.map(v => v * 0.55 | 0)})`; g.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const x = c * 128 + (r % 2) * 64, k = 0.82 + Math.random() * 0.32; g.fillStyle = `rgb(${base.map(v => v * k | 0)})`; g.beginPath(); g.roundRect(x + 3, r * 64 + 3, 122, 58, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 8, r * 64 + 6, 112, 6); } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.06)`; g.fillRect(Math.random() * w, Math.random() * w, 3, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.rep) t.repeat.set(...o.rep); return t; };

/* 木箱寶箱：回傳 { g, lid（繞後緣打開）, inner 發光片 }，寬 w，正面朝 +z，底在 y=0 */
export function chest(w = 1.0, o = {}) {
  const g = new THREE.Group(), h = w * 0.42, d = w * 0.62, wood = mat('#ffffff', { map: planks(o.cols || ['#8a5226', '#7a4720', '#955b2c'], 5), r: 0.7 }), gold = metal(o.metal || '#e0b04a', 0.3), dark = mat('#2a1608', { r: 0.9 });
  for (const s of [-1, 1]) { mesh(rbox(w, h, d * 0.08, 0.01), wood, 0, h / 2, s * d * 0.46, g); mesh(rbox(w * 0.06, h, d * 0.9, 0.01), wood, s * w * 0.47, h / 2, 0, g); mesh(rbox(w * 0.075, h * 1.02, d * 1.04, 0.012), gold, s * w * 0.33, h / 2, 0, g).scale.set(1, 1, 1); }
  mesh(rbox(w * 0.96, h * 0.1, d * 0.96, 0.01), dark, 0, h * 0.05, 0, g);
  const inner = mesh(rbox(w * 0.86, h * 0.14, d * 0.82, 0.02), glow('#ffcf5a', 1.2), 0, h * 0.82, 0, g, false);
  const lid = group(g, 0, h, -d / 2), arc = (r, len, m, x) => { const c = mesh(new THREE.CylinderGeometry(r, r, len, 22, 1, false, 0, Math.PI), m, x, 0, d / 2, lid); c.rotation.set(0, 0, Math.PI / 2); return c; };
  arc(d / 2, w, wood, 0).scale.set(0.72, 1, 1); { const lin = mat('#7a1a22', { r: 0.9, side: THREE.DoubleSide }); arc(d / 2 * 0.95, w * 0.98, lin, 0).scale.set(0.7, 1, 1); for (const s of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(d / 2, 22, 0, Math.PI), mat('#7a4720', { r: 0.8, side: THREE.DoubleSide }), s * w * 0.499, 0, d / 2, lid); e.rotation.y = Math.PI / 2; e.scale.y = 0.72; } } for (const s of [-1, 1]) arc(d / 2 * 1.03, w * 0.075, gold, s * w * 0.33).scale.set(0.74, 1, 1);
  mesh(rbox(w * 0.16, h * 0.34, d * 0.07, 0.015), gold, 0, -h * 0.04, d * 1.02, lid); mesh(cyl(0.012 * w * 2, 0.012 * w * 2, 0.02, 12), dark, 0, -h * 0.06, d * 1.06, lid).rotation.x = Math.PI / 2;
  shadowAll(g); inner.castShadow = false;
  return { g, lid, inner, h, d };
}

/* ---------- 克拉肯：模型沒有骨架，觸手的擺動用頂點著色器做（越下面、越外側擺得越大），頭部會呼吸起伏 ----------
   回傳 { g, tick(t, 擺幅), H 身高 }；模型沒載到回傳 null。o：emi 自發光色、emiI 強度、color 染色 */
export function krakenRig(H, o = {}) {
  const A = makeActor('kraken', { height: H }); if (!A) return null;
  const U = { t: { value: 0 }, a: { value: 0.1 } }, g = new THREE.Group(); g.add(A.root);
  A.model.traverse(m => {
    if (!m.isMesh) return; const q = m.material = m.material.clone(); if (o.color) q.color = new THREE.Color(o.color); if (o.emi) { q.emissive = new THREE.Color(o.emi); q.emissiveIntensity = o.emiI ?? 0.25; if (o.emiMap) q.emissiveMap = q.map; } q.roughness = 0.5;
    q.onBeforeCompile = s => { s.uniforms.kT = U.t; s.uniforms.kA = U.a; s.vertexShader = 'uniform float kT, kA;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float k = smoothstep(1.5, .25, position.y) * smoothstep(.12, 1.3, length(position.xz)) * kA; vec3 p = position;
        transformed += k * vec3(sin(kT * 1.9 + p.y * 2.6 + p.z * 2.1), .7 * sin(kT * 1.5 + p.x * 2.4 + p.z * 1.7), cos(kT * 1.6 + p.y * 2.3 + p.x * 2.2));
        float h = smoothstep(1.45, 2.2, position.y); transformed += normal * h * .035 * sin(kT * 2.2); }`); };
    q.customProgramCacheKey = () => 'krakenRig';
  });
  return { g, H, tick(t, a = 0.1) { U.t.value = t; U.a.value = a; } };
}
/* 和克拉肯同色系的觸手皮膚：暗紅底、深藍斑、奶油色斑點 */
export function tentacleSkin(o = {}) {
  const R = rng(91), t = canvasTex(256, 1024, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); for (const [p, c] of [[0, '#c89a86'], [0.13, '#8a3a3a'], [0.3, '#6a1f2a'], [0.5, '#4a1620'], [0.7, '#6a1f2a'], [0.87, '#8a3a3a'], [1, '#c89a86']]) q.addColorStop(p, c); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = w * (0.18 + 0.64 * R()), y = R() * h, r = 3 + R() * 13; g.fillStyle = R() < 0.55 ? 'rgba(30,34,62,.42)' : R() < 0.6 ? 'rgba(150,50,54,.5)' : 'rgba(214,188,160,.5)'; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.8), R() * 3, 0, 7); g.fill(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, o.rep || 2); return mat(o.color || '#ffffff', { map: t, r: 0.46, cc: 0.6, e: o.e, ei: o.ei });
}

/* 腳底最低點（相對人物根節點）：動作裡腳離地多少都算得出來，用來把腳貼在跳板、台階上。人物朝 +Z、站姿腳底在 y=0 時建立 */
export function soles(A) {
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), v = new THREE.Vector3(), F = ['Foot.L', 'Foot.R'].map(n => A.model.getObjectByName(n) || A.model.getObjectByName(n.replace('.', ''))).filter(Boolean);
  const rel = b => M.copy(inv.copy(A.root.matrixWorld).invert()).multiply(b.matrixWorld);
  A.root.updateMatrixWorld(true); const pts = F.map(b => { rel(b); const p = v.setFromMatrixPosition(M).clone(), i = M.clone().invert(); return [-0.06, 0.16].map(z => new THREE.Vector3(p.x, 0, p.z + z).applyMatrix4(i)); });
  return () => { if (!F.length) return 0; A.root.updateMatrixWorld(true); let y = 9; F.forEach((b, i) => { rel(b); for (const q of pts[i]) y = Math.min(y, v.copy(q).applyMatrix4(M).y); }); return y; };
}
/* 頭頂在哪裡（相對人物／動物的根節點）：取最高 5% 的頂點平均。頭上要頂球、戴帽子時用；站姿量一次就好 */
export function crown(A) {
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), P = []; A.root.updateMatrixWorld(true); inv.copy(A.root.matrixWorld).invert();
  A.model.traverse(m => { if (!m.isMesh) return; const p = m.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 2500)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v); P.push(v.applyMatrix4(m.matrixWorld).applyMatrix4(inv).clone()); } });
  let hi = -9, lo = 9; for (const q of P) { hi = Math.max(hi, q.y); lo = Math.min(lo, q.y); } const o = new THREE.Vector3(); let n = 0; for (const q of P) if (q.y > hi - (hi - lo) * 0.05) { o.add(q); n++; } o.multiplyScalar(1 / n); o.y = hi; return o;
}
/* 把帽子之類的東西戴在沒有骨架的小動物頭上：掛在會跟著蹦跳、壓扁的那一層；dy＝往下壓多少 */
export function wear(A, obj, dy = 0, s = 1) {
  const c = crown(A), h = A.model.parent, k = new THREE.Vector3(); A.root.localToWorld(c); h.worldToLocal(c); const g = new THREE.Group(); g.position.copy(c); h.getWorldScale(k); const r = A.root.getWorldScale(new THREE.Vector3()).x; g.scale.setScalar(s * r / k.x); obj.position.y -= dy; g.add(obj); h.add(g); return g;
}
/* 在動作之後再把某根骨頭繞世界座標的軸多轉一點（低頭聞、抬頭看）：每格 pose 之後呼叫 */
const _bq = new THREE.Quaternion(), _bp = new THREE.Quaternion();
export function bend(bone, axis, ang) { if (!bone || !ang) return; bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(_bp); _bq.setFromAxisAngle(axis, ang); bone.quaternion.premultiply(_bp.clone().invert().multiply(_bq).multiply(_bp)); bone.updateMatrixWorld(true); }
/* 伸手碰東西（兩段式 IK）：每格 pose／act 之後呼叫，把手腕拉到世界座標 target；w＝0～1 混合、pole＝手肘朝向（世界座標） */
const _ik = Array.from({ length: 9 }, () => new THREE.Vector3()), _iq = new THREE.Quaternion(), _ip = new THREE.Quaternion();
const turnBone = (b, from, to) => { _iq.setFromUnitVectors(from.normalize(), to.normalize()); b.parent.getWorldQuaternion(_ip); b.quaternion.premultiply(_ip.clone().invert().multiply(_iq).multiply(_ip)); b.updateMatrixWorld(true); };
export function reach(C, side, target, w = 1, pole = [0, -1, -0.3]) {
  if (!C.A || w <= 0.001) return;
  const M = C.A.model, B = (C.arms ??= {})[side] ??= ['Arm', 'ForeArm', 'Hand'].map(n => M.getObjectByName(n + side) || M.getObjectByName(n + '.' + side)); if (!B[0] || !B[1] || !B[2]) return;
  const [S, E, W, T, d, p, E2, u, v] = _ik; C.root.updateMatrixWorld(true); S.setFromMatrixPosition(B[0].matrixWorld); E.setFromMatrixPosition(B[1].matrixWorld); W.setFromMatrixPosition(B[2].matrixWorld);
  T.copy(W).lerp(target, w); const l1 = S.distanceTo(E), l2 = E.distanceTo(W); d.subVectors(T, S); const D = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.996); d.normalize(); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  p.set(...pole); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0); p.normalize(); E2.copy(S).addScaledVector(d, x).addScaledVector(p, y); T.copy(S).addScaledVector(d, D);
  turnBone(B[0], u.subVectors(E, S), v.subVectors(E2, S)); E.setFromMatrixPosition(B[1].matrixWorld); W.setFromMatrixPosition(B[2].matrixWorld); turnBone(B[1], u.subVectors(W, E), v.subVectors(T, E));
}
/* 把東西固定在某根骨頭上：obj 先用「人物站著時」的座標擺好（腳底中心為原點、朝 +z），之後跟著那根骨頭動 */
export function pin(C, bone, obj) {
  if (!C.A) { C.root.add(obj); return obj; }
  C.pose('Idle', 0); C.root.add(obj); C.root.updateMatrixWorld(true); const b = C.A.model.getObjectByName(bone); if (b) b.attach(obj); return obj;
}
