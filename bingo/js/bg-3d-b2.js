/* 賓果連線 — 3D 開獎動畫（十）：廚房搗蛋鬼的三種演出
   同一間廚房、同一排馬克杯，三隻搗蛋鬼各有各的壞法：
   0 虎斑貓（看著你，慢慢把杯子撥下桌）、1 山羊（倒退、刨地、衝刺一頭撞飛）、2 小暴龍（咬住桌巾一扯，杯子全飛上天再接連摔破）
   模型沒載到時，改用 bg-3d-a3.js 原本的推杯子（cat）。 */
import { THREE } from './bg-3d.js?v=bg27';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label, ball, faceNumber, halo, Particles, Debris, cutFx, ZH_FONT } from './bg-3d-kit.js?v=bg27';
import { hasModel } from './bg-3d-models.js?v=bg27';
import { cast, cam0, shot, rigOf, shadowAll, settleSpin, TAU, V3 } from './bg-3d-cast.js?v=bg27';
import { SCENES as OLD, kitchenStage, makeMug } from './bg-3d-a3.js?v=bg27';

const PI = Math.PI, WHO = ['tabbycat', 'goat', 'grex'], MUG = ['#ff6a6a', '#4aa8ff', '#ffd04a', '#6ad08a', '#b48aff'];
/* 杯子、碎片、咖啡、號碼球：at＝摔破的位置 [x, y, z]（y＝地面或檯面高度）；摔破時間 T0-0.1 */
function mugs(S, X, R, xs, at) {
  const list = X.nums.map((n, i) => { const g = group(S, xs[i], 0, 0), c = MUG[i % 5], b = faceNumber(ball(n, 0.2)), h = halo('#ffe9a8', 1.3, 1.2); g.add(makeMug(c)); shadowAll(g); S.add(b, h); return { g, b, h, c, x: xs[i], T0: X.times[i], at: at(i) }; });
  const near = list.some(m => m.at[1] > 0.5) ? 0.35 : 1;   // 摔在檯面上的，碎片不要噴出檯面太遠
  const shards = new Debris(new THREE.TetrahedronGeometry(0.06), mat('#ffffff', { r: 0.25, cc: 1 }), list.flatMap(m => Array.from({ length: 22 }, () => ({ p: [m.at[0], m.at[1] + 0.06, m.at[2]], v: [R.range(-2, 2) * near, R.range(1, 3), R.range(-1.2, 2) * near], t0: m.T0 - 0.1, spin: [R.range(-14, 14), R.range(-14, 14), R.range(-14, 14)], floor: m.at[1] + 0.02, bounce: 0.3, s: R.range(0.6, 1.6), color: R() < 0.6 ? m.c : '#ffffff' })))); S.add(shards.mesh);
  const splash = new Particles(900, { shape: 'glow', add: false, gravity: [0, -8, 0], drag: 0.6, opacity: 0.9 }), sp = new Particles(1000, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  list.forEach(m => { splash.burst({ t: m.T0 - 0.1, n: 120, at: [m.at[0], m.at[1] + 0.08, m.at[2]], r: 0.1, dir: [0, 1, 0.2], cone: 1.2, speed: [1, 3], life: [0.4, 0.8], size: [0.03, 0.07], colors: ['#6a3a1a', '#8a5a2a'], k: 1, R }); sp.burst({ t: m.T0, n: 110, at: [m.at[0], m.at[1] + 0.45, m.at[2]], r: 0.2, speed: [1.2, 3.2], life: [0.5, 1.1], size: [0.03, 0.08], colors: ['#fff1a8', '#ffffff', '#ffb0c8'], k: 3, R }); });
  splash.done(); sp.done(); S.add(splash.points, sp.points);
  return { list, update(t, rest = 0.46) {
    shards.update(t); splash.update(t); sp.update(t);
    // 號碼球從碎片裡跳出來，彈一下後停在半空
    list.forEach(m => { const on = t >= m.T0 - 0.01, a = t - m.T0; m.b.visible = m.h.visible = on; if (!on) return; const y = m.at[1] + rest * ease.outBack(seg(a, 0, 0.42), 2.6) + 0.03 * Math.sin(a * 2.4) * seg(a, 0.4, 0.8); m.b.position.set(m.at[0], y, m.at[2]); m.b.rotation.y = settleSpin(t, m.T0); m.b.scale.setScalar(Math.min(1, 0.4 + a * 6)); m.h.position.set(m.at[0], y, m.at[2] - 0.12); m.h.material.opacity = 0.2 + 0.6 * (1 - seg(a, 0, 0.6)); });
  } };
}
export const say = (S, text, bd, fg, w = 0.8) => { const s = label(text, { w: 512, h: 256, bg: '#ffffff', border: bd, bw: 14, radius: 120, fg, font: ZH_FONT, size: 150, width: w, emit: 1.05 }); S.add(s); return (t, t0, x, y, z, cam) => { s.visible = t > t0; if (!s.visible) return; s.position.set(x, y, z); s.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, t0, t0 + 0.3), 2.5))); s.quaternion.copy(cam.quaternion); }; };
export const look = (cf, slow = 0) => ({ flash: cf.flash, zoom: cf.zoom, bloom: 0.6, exposure: 1.0, vignette: 0.5 + 0.35 * slow, sat: 1.05 + 0.1 * slow, ca: 0.004 * slow });

/* ======================================================================
   0. 虎斑貓：沿著檯面走到杯子後面 → 轉過來盯著你看 → 伸出前腳試探兩下，撥下去 → 探頭看它摔破
   ====================================================================== */
function tabby(X) {
  const { times, k, dur } = X, R = rng(X.seed + 'tabby'), last = times[k - 1], { S, CY, CZ } = kitchenStage();
  const gap = Math.min(1.1, 4.4 / Math.max(k, 2)), xs = times.map((_, i) => (i - (k - 1) / 2) * gap), MZ = 0.17, FZ = CZ + 0.5, H = 0.66, CX = 0.09, ZW = -0.3;
  const M = mugs(S, X, R, xs, i => [xs[i], 0, FZ]), C = cast('tabbycat', { height: H }); S.add(C.root); M.list.forEach(m => { m.g.scale.setScalar(0.78); });   // 杯子小一點，才不會把貓擋住
  const HIT = 0.85, plan = [[-1, 'Walk', true, 2.3]], WALK = 0.27 * 2.3;   // 走路：動作放快 2.3 倍，每秒約前進 0.62 公尺
  M.list.forEach((m, i) => { const t1 = m.T0 - 1.92; plan.push([i ? m.T0 - 2.3 : -0.5, 'Walk', true, 2.3], [t1, 'Paw', false], [m.T0 - 0.55, 'Peek', false]); });
  plan.push([last + 0.82, 'Proud'], [last + 1.55, 'Lick']);
  const meow = say(S, '喵～', '#f2994a', '#d06a20', 0.62), cam = cam0(), keys = [], m0 = M.list[0], x0 = m0.x + CX - WALK * (m0.T0 - 1.92 - 0.3);
  shot(keys, 0, 1.6, [xs[0] + 1.6, 1.9, 4.6], [xs[0] + 0.1, 1.25, 0], [xs[0] + 0.7, 1.6, 3.4], [xs[0] - 0.35, 1.25, 0], 40, 38, 'out');
  M.list.forEach((m, i) => {
    const T0 = m.T0, nx = i < k - 1 ? times[i + 1] - 2.2 : last + 0.8;
    shot(keys, i ? T0 - 2.2 : 1.6, T0 - HIT, [m.x - 1.4, CY + 0.52, CZ + 1.0], [m.x - 0.02, CY + 0.23, -0.05], [m.x - 1.22, CY + 0.42, CZ + 0.52], [m.x + 0.04, CY + 0.23, 0.0], 37, 35, 'inOut');
    shot(keys, T0 - HIT, T0 - 0.12, [m.x - 0.95, CY + 0.36, CZ + 1.35], [m.x + 0.02, CY + 0.12, 0.1], [m.x - 0.8, 0.42, CZ + 1.7], [m.x, 0.32, FZ], 40, 42, 'in');
    shot(keys, T0 - 0.12, nx, [m.x + 0.3, 0.5, CZ + 2.55], [m.x, 0.66, CZ + 0.25], [m.x + 0.12, 0.6, CZ + 2.35], [m.x, 0.64, CZ + 0.25], 40, 40, 'out');
  });
  const ex = xs[k - 1] + CX; shot(keys, last + 0.8, dur + 0.4, [ex + 0.3, CY + 0.45, CZ + 1.35], [ex + 0.08, CY + 0.36, ZW], [ex + 0.12, CY + 0.42, CZ + 1.1], [ex + 0.1, CY + 0.36, ZW], 38, 37, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H2) {
      rig(cam, t, { shake: H2.shake, hand: 0.02 });
      let i = 0; while (i < k - 1 && t > M.list[i].T0 + 0.9) i++;
      const m = M.list[i], T0 = m.T0, t1 = T0 - 1.92, tx = m.x + CX, x = t < t1 ? (i ? tx - WALK * (t1 - t) : lerp(x0, tx, seg(t, 0.3, t1))) : tx, turn = smooth(seg(t, t1 - 0.12, t1 + 0.18));
      // 撥的時候身體往前探，之後把頭伸出檯面往下看
      const z = ZW + 0.13 * smooth(seg(t, T0 - 1.1, T0 - HIT)) + 0.13 * smooth(seg(t, T0 - 0.6, T0 - 0.2)) - (t > last + 0.8 ? 0.12 : 0);
      C.at(x, CY, z, lerp(PI / 2, lerp(-0.72 + 0.25 * smooth(seg(t, T0 - 1.15, T0 - HIT)), 0, smooth(seg(t, T0 - 0.6, T0 - 0.2))), turn)).act(t, plan, 0.16);
      M.list.forEach(q => {
        // 第一、二下只是試探（杯子被碰得抖一下），第三下撥出去
        const a = t - (q.T0 - HIT), fall = seg(t, q.T0 - 0.62, q.T0 - 0.1), sl = ease.out(seg(a, 0, 0.23)), tap = 0.03 * bell(seg(a, -0.62, -0.42)) + 0.05 * bell(seg(a, -0.32, -0.14));
        q.g.visible = t < q.T0 - 0.1;
        if (fall <= 0) { q.g.position.set(q.x, CY, MZ + 0.012 * smooth(seg(a, -0.6, -0.5)) + 0.03 * smooth(seg(a, -0.3, -0.2)) + 0.26 * sl); q.g.rotation.set(tap * 2 + 0.18 * seg(a, 0.14, 0.23), 2.5, 0); }
        else { q.g.position.set(q.x, lerp(CY, 0.12, fall * fall), lerp(MZ + 0.302, FZ, fall)); q.g.rotation.set(0.18 + fall * 2.5, 2.5 + fall * 0.6, 0); }
      });
      M.update(t, 0.42);
      meow(t, last + 1.0, ex + 0.5, CY + 0.58, ZW + 0.2, cam);
      const slow = Math.max(0, ...M.list.map(q => bell(seg(t, q.T0 - 0.65, q.T0 - 0.08)))), stare = Math.max(0, ...M.list.map(q => (t < q.T0 - HIT ? smooth(seg(t, q.T0 - 1.8, q.T0 - 1.1)) : 0)));
      return look(cutFx(t, cuts), Math.max(slow, 0.6 * stare));
    }
  };
}

/* ======================================================================
   1. 山羊：在檯面上倒退幾步 → 刨地 → 低頭衝刺 → 一頭把杯子撞飛 → 杯子「噹」一聲撞上吊著的鍋子，掉下來摔破 → 鍋蓋掉到羊角上
   ====================================================================== */
function hangPot(S, i, x, y, z) {
  const g = group(S, x, y + 1.6, z), steel = metal('#c8ced8', 0.22), cop = metal('#d07a3a', 0.22), blk = mat('#26262c', { r: 0.4, cc: 0.5 }), col = mat(['#e0503a', '#2a9ab0', '#e8b030'][i % 3], { r: 0.25, cc: 1, side: THREE.DoubleSide });
  mesh(cyl(0.008, 0.008, 1.32, 6), blk, 0, -0.66, 0, g); mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 18), steel, 0, -1.34, 0, g);
  const p = group(g, 0, -1.36, 0);
  if (i % 3 === 0) { // 平底鍋
    mesh(rbox(0.05, 0.42, 0.022, 0.01), blk, 0, -0.2, 0, p); const d = mesh(lathe([[0.001, 0], [0.2, 0], [0.25, 0.05], [0.262, 0.05], [0.21, -0.014], [0.001, -0.014]], 40), mat('#3a3c44', { r: 0.3, m: 0.6, cc: 0.6, side: THREE.DoubleSide }), 0, -0.64, 0, p); d.rotation.x = PI / 2;
  } else if (i % 3 === 1) { // 湯鍋
    mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 24, PI), blk, 0, -0.06, 0, p); mesh(cyl(0.22, 0.22, 0.3, 36, true), col, 0, -0.3, 0, p); mesh(cyl(0.22, 0.2, 0.04, 36), col, 0, -0.46, 0, p); mesh(cyl(0.225, 0.225, 0.02, 36), steel, 0, -0.15, 0, p); mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 24, PI), blk, 0, -0.12, 0, p);
  } else { // 銅鍋
    mesh(rbox(0.045, 0.34, 0.02, 0.01), cop, 0, -0.17, 0, p); const d = mesh(lathe([[0.001, 0], [0.2, 0.005], [0.235, 0.05], [0.245, 0.16], [0.232, 0.16], [0.22, 0.05], [0.001, 0.02]], 40), cop, 0, -0.56, 0.02, p); d.rotation.x = PI / 2;
  }
  shadowAll(g); return g;
}
function goat(X) {
  const { times, k, dur } = X, R = rng(X.seed + 'goat'), last = times[k - 1], { S, CY, CZ } = kitchenStage();
  const gap = Math.min(1.0, 3.6 / k), xs = times.map((_, i) => 0.75 + (i - (k - 1) / 2) * gap), LZ = 0.16, FZ = CZ + 0.62, DX = 0.95, HIT = 0.78, BONG = 0.5, PY = CY + 1.36;
  const M = mugs(S, X, R, xs, i => [xs[i] + DX, 0, FZ]), pots = xs.map((x, i) => hangPot(S, i, x + 0.72, PY + 0.55, 0.42)), C = cast('goat', { height: 0.95 }); S.add(C.root);
  mesh(cyl(0.022, 0.022, 7.4, 12), metal('#b8923a', 0.3), 0, PY + 2.15, 0.42, S).rotation.z = PI / 2;
  // 走位（相對杯子）：-1.32 倒退到 -1.86 → 刨地 → 衝到 -0.84
  const A0 = -1.32, A1 = -1.86, A2 = -0.84, plan = [[-1, 'Idle']];
  M.list.forEach((m, i) => { const T0 = m.T0; plan.push([T0 - 2.3, 'Walk', true, -1.9], [T0 - 1.78, 'Scrape', false, 2.3], [T0 - 1.3, 'Charge', true, 1.5], [T0 - HIT - 0.2, 'Butt', false], [T0 + 0.5, 'Idle']); });
  plan.push([last + 0.72, 'Hop', true, 1.3], [last + 1.52, 'Bleat', false, 1.1]);
  const dust = new Particles(900, { shape: 'smoke', add: false, drag: 1.6, grow: 2.2, gravity: [0, 0.2, 0], opacity: 0.4 }), sp = new Particles(1200, { shape: 'spark', gravity: [0, -4, 0], drag: 1.4 });
  M.list.forEach(m => {
    for (let j = 0; j < 3; j++) dust.burst({ t: m.T0 - 1.66 + j * 0.16, n: 16, at: [m.x + A1 + 0.3, CY + 0.04, LZ + 0.05], r: 0.08, dir: [-1, 0.5, 0.2], cone: 0.5, speed: [0.8, 2], life: [0.4, 0.8], size: [0.12, 0.24], colors: ['#fff4e0', '#e8d8c0'], k: 1, R });
    for (let j = 0; j < 7; j++) dust.burst({ t: m.T0 - 1.28 + j * 0.07, n: 9, at: [m.x + lerp(A1, A2, (j / 7) ** 1.6) - 0.3, CY + 0.04, LZ], r: 0.12, dir: [-1, 0.4, 0], cone: 0.6, speed: [0.4, 1.4], life: [0.35, 0.7], size: [0.12, 0.26], colors: ['#fff4e0', '#e8d8c0'], k: 1, R });
    sp.burst({ t: m.T0 - HIT, n: 90, at: [m.x - 0.12, CY + 0.25, LZ], r: 0.08, dir: [1, 0.7, 0.2], cone: 0.9, speed: [2, 6], life: [0.25, 0.55], size: [0.03, 0.06], colors: ['#ffffff', '#ffe28a', '#ff9a4a'], k: 3, R });
    sp.burst({ t: m.T0 - BONG, n: 70, at: [m.x + 0.6, PY, 0.42], r: 0.06, speed: [1.5, 5], life: [0.2, 0.5], size: [0.03, 0.06], colors: ['#ffffff', '#ffe28a'], k: 3, R });
  });
  const tLid = last + 1.5; sp.burst({ t: tLid, n: 60, at: [xs[k - 1] + A2 + 0.35, CY + 0.95, LZ], r: 0.1, dir: [0, 1, 0], cone: 1.3, speed: [1, 3], life: [0.3, 0.6], size: [0.03, 0.06], colors: ['#ffffff', '#ffe28a'], k: 3, R });
  dust.done(); sp.done(); S.add(dust.points, sp.points);
  const lid = group(S), lm = metal('#d4dae4', 0.2); mesh(lathe([[0.001, 0.07], [0.1, 0.062], [0.19, 0.03], [0.235, 0], [0.24, -0.012], [0.225, -0.01], [0.18, 0.016], [0.001, 0.055]], 40), lm, 0, 0, 0, lid).material.side = THREE.DoubleSide; mesh(sphere(0.032, 16, 12), mat('#22222a', { r: 0.4 }), 0, 0.1, 0, lid); shadowAll(lid);
  const bah = say(S, '咩～', '#8a6a4a', '#5a3a1a', 0.75), cam = cam0(), keys = [], v = V3();
  shot(keys, 0, 1.7, [xs[0] + 1.9, 2.3, 5.2], [xs[0] - 0.2, 1.5, 0], [xs[0] + 0.9, 1.75, 4.0], [xs[0] - 0.8, 1.4, 0], 42, 40, 'out');
  M.list.forEach((m, i) => {
    const T0 = m.T0, nx = i < k - 1 ? times[i + 1] - 2.25 : last + 0.7;
    shot(keys, i ? T0 - 2.25 : 1.7, T0 - 1.32, [m.x + 0.35, CY + 0.42, CZ + 1.5], [m.x - 1.25, CY + 0.4, LZ], [m.x + 0.2, CY + 0.36, CZ + 1.25], [m.x - 1.35, CY + 0.4, LZ], 40, 38, 'lin');
    shot(keys, T0 - 1.32, T0 - HIT + 0.02, [m.x - 1.5, CY + 0.5, CZ + 2.3], [m.x - 1.7, CY + 0.42, LZ], [m.x - 0.35, CY + 0.5, CZ + 2.3], [m.x - 0.35, CY + 0.42, LZ], 40, 40, 'in');
    keys.push({ t: T0 - BONG, p: [m.x + 0.2, CY + 0.9, CZ + 2.6], l: [m.x + 0.35, CY + 1.05, 0.3], fov: 42, e: 'out' }, { t: T0 - 0.12, p: [m.x + 0.85, 0.75, CZ + 2.5], l: [m.x + DX - 0.05, 0.5, FZ], fov: 40, e: 'in' });
    keys.push({ t: nx, p: [m.x + 0.95, 0.72, CZ + 2.25], l: [m.x + DX, 0.42, FZ], fov: 39, e: 'out' });
  });
  const ex = xs[k - 1] + A2; shot(keys, last + 0.7, dur + 0.4, [ex + 0.9, CY + 0.65, CZ + 2.0], [ex + 0.22, CY + 0.58, LZ], [ex + 0.6, CY + 0.7, CZ + 1.6], [ex + 0.25, CY + 0.68, LZ], 40, 38, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const hit = Math.max(0, ...times.map(h => Math.max(bell(seg(t, h - HIT, h - HIT + 0.25)), 0.6 * bell(seg(t, h - BONG, h - BONG + 0.2))))), lidHit = bell(seg(t, tLid, tLid + 0.2));
      rig(cam, t, { shake: H.shake + 0.09 * hit + 0.05 * lidHit, hand: 0.028 });
      let i = 0; while (i < k - 1 && t > M.list[i].T0 + 0.92) i++;
      const m = M.list[i], T0 = m.T0, run = seg(t, T0 - 1.3, T0 - HIT), rx = t < T0 - 1.3 ? lerp(A0, A1, smooth(seg(t, T0 - 2.3, T0 - 1.75))) : lerp(A1, A2, run ** 1.5) - 0.1 * smooth(seg(t, T0 - 0.55, T0 - 0.1));
      C.at(m.x + rx, CY, LZ, lerp(PI / 2, 0.75, smooth(seg(t, last + 0.55, last + 0.9)))).act(t, plan, 0.12);
      M.list.forEach((q, j) => {
        const T = q.T0, a = seg(t, T - HIT, T - BONG), b = seg(t, T - BONG, T - 0.1); q.g.visible = t < T - 0.1;
        if (a <= 0) { const tr = seg(t, T - 1.3, T - HIT) * 0.02; q.g.position.set(q.x, CY + tr * 0.4 * Math.abs(Math.sin(t * 60)), LZ); q.g.rotation.set(0, 0, tr * Math.sin(t * 70)); }
        else if (b <= 0) { q.g.position.set(lerp(q.x, q.x + 0.52, a), lerp(CY, PY - 0.15, ease.out(a)), lerp(LZ, 0.42, a)); q.g.rotation.set(0, 0, -a * 5.2); }
        else { q.g.position.set(lerp(q.x + 0.52, q.x + DX, b), PY - 0.15 + 0.5 * b - (PY + 0.25) * b * b, lerp(0.42, FZ, b)); q.g.rotation.set(b * 6, 0, -5.2 + b * 7); }
        const w = t - (T - BONG); pots[j].rotation.z = w > 0 ? 0.55 * Math.sin(w * 6.2) * Math.exp(-w * 0.9) : 0.012 * Math.sin(t * 1.3 + j);
      });
      M.update(t, 0.42);
      // 鍋蓋：從上面掉下來，「咚」一聲套在羊角上
      const on = t >= tLid; lid.visible = t > tLid - 0.45; if (lid.visible) { const hd = C.A.model.getObjectByName('Head'); C.root.updateMatrixWorld(true); hd.getWorldPosition(v); const f = seg(t, tLid - 0.45, tLid); lid.position.set(v.x - 0.03, v.y + 0.15 + (on ? 0.05 * bell(seg(t, tLid, tLid + 0.22)) : 1.6 * (1 - f * f)), v.z); lid.rotation.set(0.12 + (on ? 0 : f * 2), 0, -0.2 + 0.16 * Math.sin((t - tLid) * 14) * Math.exp(-Math.max(0, t - tLid) * 3)); }
      bah(t, tLid + 0.22, ex + 0.95, CY + 0.88, LZ + 0.1, cam);
      dust.update(t); sp.update(t);
      const cf = cutFx(t, cuts), rush = Math.max(0, ...times.map(h => bell(seg(t, h - 1.25, h - HIT + 0.05))));
      const o = look(cf, 0.8 * rush); o.zoom = Math.max(o.zoom, 0.08 * rush); o.flash = Math.max(o.flash, 0.22 * Math.max(0, ...times.map(h => bell(seg(t, h - HIT - 0.01, h - HIT + 0.12))))); return o;
    }
  };
}

/* ======================================================================
   2. 小暴龍：咬住桌巾、倒退拉三下 → 猛力一扯，杯子全部飛上天 → 一個接一個摔破 → 桌巾蓋在頭上變成幽靈
   ====================================================================== */
const gingham = () => { const t = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff8f0'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(214,40,52,.55)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 32, w); g.fillRect(0, i * 64, w, 32); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
function tablecloth(X) {
  const { times, k, dur } = X, R = rng(X.seed + 'cloth'), last = times[k - 1], { S, CY, CZ } = kitchenStage();
  const gap = Math.min(1.0, 3.2 / k), xs = times.map((_, i) => -0.95 + (i - (k - 1) / 2) * gap), LZ = 0.14, Ty = times[0] - 1.35, tug = [Ty - 1.5, Ty - 1.0, Ty - 0.5];
  const M = mugs(S, X, R, xs, i => [xs[i], CY, LZ]), C = cast('grex', { height: 0.86 }); S.add(C.root);
  // 桌巾：平鋪在檯面、前緣垂下來；被咬住的一端翹起
  const NX = 64, NZ = 14, XL = Math.min(-2.3, xs[0] - 0.45), XR = 0.85, geo = new THREE.PlaneGeometry(1, 1, NX, NZ), P = geo.attributes.position, uv = geo.attributes.uv, tx = gingham(); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.4, uv.getY(i) * 1.6);
  const cm = mat('#ffffff', { map: tx, r: 0.8, sheen: '#ffffff', side: THREE.DoubleSide }), cloth = mesh(geo, cm, 0, 0, 0, S); cloth.frustumCulled = false;
  const lay = (s, mx, my, t, far = 0) => { for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v2 = j / NZ, x0 = lerp(XL, XR, u) + far * smooth(seg(u, 0.7, 1)), d = v2 * 0.86, over = Math.max(0, d - 0.53), w = smooth(seg(x0 + s, mx - 0.6, mx)), x = Math.min(x0 + s, mx + 0.02), bun = Math.max(0, x0 + s - mx), rip = s > 0.3 ? 0.07 * Math.sin(x0 * 9 - t * 30) * seg(s, 0.3, 1) : 0.006 * Math.sin(x0 * 14) * seg(s, 0.02, 0.1); let z = -0.12 + Math.min(d, 0.53) + 0.02, y = CY + 0.012 + Math.max(0, rip) - over * 0.98; if (over > 0) { z = CZ + 0.02 + 0.012 * Math.sin(x0 * 11 + 1) * over * 4; y += 0; } z = lerp(z, LZ + (v2 - 0.5) * 0.1, w); y = lerp(y, my, w * w) - bun * 0.12 * (1 + Math.sin(i * 1.7 + j)); P.setXYZ(j * (NX + 1) + i, x + 0.03 * Math.sin(bun * 22 + j), y, z + 0.05 * Math.sin(bun * 17 + i) * Math.min(1, bun * 3)); } P.needsUpdate = true; geo.computeVertexNormals(); };
  // 蓋在頭上的桌巾（幽靈）：下襬有波浪，前面兩個黑眼洞
  const gh = group(S), gg = (() => { const pts = [[0.001, 0.2], [0.09, 0.19], [0.17, 0.13], [0.215, 0.02], [0.24, -0.14], [0.27, -0.34], [0.31, -0.5]], g = lathe(pts, 72), p = g.attributes.position, q = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), h = seg(-y, -0.05, 0.5), f = 1 + 0.16 * h * Math.sin(a * 8 + 0.6); p.setXYZ(i, x * f, y + 0.03 * h * Math.sin(a * 5), z * f * (z > 0 ? 1.62 : 1.25)); q.setXY(i, q.getX(i) * 2.6, q.getY(i) * 1.4); } g.computeVertexNormals(); return g; })();
  mesh(gg, cm, 0, 0, 0, gh); for (const s of [-1, 1]) { const e = mesh(sphere(0.045, 18, 14), mat('#141018', { r: 0.5 }), s * 0.085, 0.02, 0.318, gh, false); e.scale.set(0.9, 1.35, 0.35); } const mo = mesh(sphere(0.045, 18, 14), mat('#141018', { r: 0.5 }), 0, -0.13, 0.385, gh, false); mo.scale.set(1.2, 0.9, 0.35);
  const sp = new Particles(700, { shape: 'spark', gravity: [0, -4, 0], drag: 1.4 }), puff = new Particles(400, { shape: 'smoke', add: false, drag: 2, grow: 2, opacity: 0.4 }); sp.burst({ t: Ty + 0.05, n: 120, at: [-0.6, CY + 0.1, LZ], r: 1.2, flatY: 0.05, dir: [0.6, 1, 0.2], cone: 0.6, speed: [1.5, 4], life: [0.3, 0.7], size: [0.03, 0.05], colors: ['#ffffff', '#ffd0c0'], k: 2.4, R });
  tug.concat(Ty).forEach(q => puff.burst({ t: q + 0.05, n: 22, at: [1.95, CY + 0.05, LZ], r: 0.2, flatY: 0.1, dir: [0.4, 0.5, 0.4], cone: 1.0, speed: [0.5, 1.6], life: [0.4, 0.8], size: [0.12, 0.26], colors: ['#fff4e0', '#e8d8c0'], k: 1, R })); sp.done(); puff.done(); S.add(sp.points, puff.points);
  const XT = 1.86, plan = [[-1, 'TRex_Stride', true, 0.87], [1.35, 'TRex_Attack', false, 0.9], [1.95, 'TRex_Idle', true, 1.4], [Ty - 0.02, 'TRex_Stride', true, -1.4], [Ty + 0.4, 'TRex_Idle', true, 1.6], [Ty + 1.2, 'TRex_Stride', true, 0.8], [last + 1.0, 'TRex_Attack', false, 1.1]];
  const roar = say(S, '吼～', '#4a8a3a', '#2a6a1a', 0.75), cam = cam0(), keys = [], hv = V3(), hq = new THREE.Quaternion();
  shot(keys, 0, 1.3, [0.2, 2.1, 5.2], [-0.2, 1.25, 0], [0.7, 1.75, 4.3], [0.4, 1.3, 0], 42, 40, 'out');
  shot(keys, 1.3, tug[0] - 0.05, [0.35, CY + 0.6, CZ + 1.9], [1.0, CY + 0.4, LZ], [0.5, CY + 0.52, CZ + 1.55], [1.05, CY + 0.42, LZ], 38, 35, 'lin');
  shot(keys, tug[0] - 0.05, Ty - 0.02, [-0.5, CY + 0.6, 3.9], [0.1, CY + 0.28, 0], [-0.2, CY + 0.5, 3.4], [0.25, CY + 0.3, 0], 42, 40, 'lin');
  shot(keys, Ty - 0.02, times[0] - 0.7, [-0.2, CY + 0.15, 4.6], [-0.1, CY + 0.75, 0], [-0.2, CY + 0.25, 4.7], [-0.1, CY + 1.15, 0], 46, 46, 'out');
  M.list.forEach(m => keys.push({ t: m.T0 - 0.06, p: [m.x * 0.55 + 0.1, CY + 0.52, 3.5], l: [m.x * 0.6 + 0.12, CY + 0.28, 0], fov: 41, e: 'inOut' })); keys.push({ t: last + 0.78, p: [xs[k - 1] * 0.7 + 0.15, CY + 0.55, 3.2], l: [xs[k - 1] * 0.7 + 0.2, CY + 0.28, 0], fov: 40, e: 'out' });
  shot(keys, last + 0.78, dur + 0.4, [1.0, CY + 0.6, CZ + 2.5], [1.3, CY + 0.5, LZ], [1.15, CY + 0.66, CZ + 2.05], [1.38, CY + 0.6, LZ], 40, 37, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const yank = bell(seg(t, Ty, Ty + 0.4)), pull = Math.max(0, ...tug.map(q => bell(seg(t, q, q + 0.34)))), lean = pull + smooth(seg(t, Ty - 0.16, Ty)) * (1 - seg(t, Ty + 0.1, Ty + 0.5));
      rig(cam, t, { shake: H.shake + 0.08 * yank + 0.012 * pull, hand: 0.026 });
      // 小暴龍：走過來咬住 → 三次後仰倒退 → 一扯往後彈 → 頂著桌巾原地亂走
      const step = tug.reduce((a, q) => a + 0.05 * smooth(seg(t, q, q + 0.2)), 0), blind = smooth(seg(t, Ty + 0.9, Ty + 1.4)), wob = blind * (t > last + 0.8 ? 1 - smooth(seg(t, last + 0.8, last + 1.05)) : 1);
      const x = lerp(2.75, XT, smooth(seg(t, 0.3, 1.45))) + step + 0.3 * ease.out(seg(t, Ty, Ty + 0.3)) - 0.6 * blind + 0.16 * wob * Math.sin((t - Ty) * 2.1), ry = lerp(lerp(-PI / 2, -0.35, blind) + 0.6 * wob * Math.sin((t - Ty) * 1.7), -0.12, smooth(seg(t, last + 0.8, last + 1.05)));
      C.at(x, CY, LZ - 0.02, ry); C.root.rotation.order = 'YXZ'; C.root.rotation.x = -0.12 * lean; C.act(t, plan, 0.14);
      const hd = C.A.model.getObjectByName('head'); C.root.updateMatrixWorld(true); hd.getWorldPosition(hv);
      const mx = hv.x - 0.26, my = hv.y + 0.005, s = 0.05 * pull + step + Math.max(0, x - XT - step) * 0 + 4.2 * ease.in(seg(t, Ty, Ty + 0.26)), bite = smooth(seg(t, 1.55, 1.8));
      cloth.visible = t < Ty + 0.27; if (cloth.visible) lay(s, lerp(3, Math.max(mx, 0.6), bite), lerp(CY + 0.012, my, bite), t, bite * Math.max(0, mx + 0.03 - XR - s));
      // 桌巾飛起來蓋到頭上
      const f = seg(t, Ty + 0.22, Ty + 0.85); gh.visible = f > 0; if (gh.visible) { const fl = bell(f); gh.position.set(hv.x, hv.y + 0.02 + 0.75 * fl, hv.z); gh.position.x += Math.sin(ry) * 0.1; gh.position.z += Math.cos(ry) * 0.1; gh.rotation.set(fl * 1.6 + 0.05 * Math.sin(t * 9), ry + (1 - f) * 5, 0.06 * Math.sin(t * 7)); const w = lerp(0.45, 1, ease.out(f)), fu = 1 + 0.05 * Math.sin(t * 11) * blind; gh.scale.set(w * fu * (1 + 0.3 * fl), w * (1 - 0.35 * fl) / fu, w * fu * (1 + 0.3 * fl)); }
      M.list.forEach((q, i) => {
        q.g.visible = t < q.T0 - 0.1; const a = t - Ty;
        if (a < 0.03) { const j = pull * (1 - 0.1 * i); q.g.position.set(q.x + step * 0.8, CY + 0.014 + 0.05 * Math.abs(Math.sin(t * 24 + i)) * j, LZ); q.g.rotation.set(0.1 * j * Math.sin(t * 21 + i), 0, 0.16 * j * Math.sin(t * 26 + i * 2)); return; }
        // 往上飛：第一個看得到最高點，後面的飛出畫面，輪到它才掉下來
        const td = q.T0 - (i ? 0.52 : 0.62), top = CY + (i ? 3.4 : 1.55), up = ease.out(seg(a, 0.03, i ? 0.7 : 0.72)), dn = seg(t, td, q.T0 - 0.1); q.g.position.set(q.x + step * 0.8 * (1 - dn) + 0.1 * Math.sin(i * 2 + 1) * bell(Math.min(1, up)) , lerp(lerp(CY, top, up), CY + 0.02, dn * dn), LZ + 0.18 * bell(up)); q.g.rotation.set(a * (2 + i % 3), a * 1.4, a * (i % 2 ? -3.4 : 3));
      });
      M.update(t, 0.36);
      roar(t, last + 1.15, hv.x - 0.78, CY + 0.92, LZ + 0.2, cam);
      sp.update(t); puff.update(t);
      const slow = bell(seg(t, Ty, times[0] - 0.2)), o = look(cutFx(t, cuts), slow); o.zoom = Math.max(o.zoom, 0.1 * yank); return o;
    }
  };
}

const ACTS = [tabby, goat, tablecloth];
export const SCENES = { cat: X => (hasModel(WHO[X.v]) ? ACTS[X.v] : OLD.cat)(X) };
