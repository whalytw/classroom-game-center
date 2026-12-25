/* 賓果連線 — 3D 開獎動畫（十六）：母雞下蛋的第 2、3 種演出（第 1 種「農場母雞」仍用 bg-3d-a1.js 的 hen）
   1 巨大金蛋：母雞憋氣，金蛋「波、波、波」越脹越大把牠頂上天 → 農婦掄起大木槌敲碎 → 金幣噴發、號碼球蹦出來 → 最後憋了半天，只下了一顆超小的蛋
   2 蛋蛋逃跑記：蛋長出腳逃跑，母雞在後面追；鴨子撞水桶、企鵝從木板滑下來、三角龍用角頂破蛋殼，三種出場方式
   模型沒載到時，改用原本的母雞下蛋。 */
import { THREE } from './bg-3d.js?v=bg23';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, rbox, sphere, cyl, capsule, mesh, group, ball, faceNumber, halo, Particles, Confetti, Debris, shockRing, cutFx } from './bg-3d-kit.js?v=bg23';
import { makeActor, hasModel } from './bg-3d-models.js?v=bg23';
import { hayBale, nest as makeNest, boulder } from './bg-3d-parts.js?v=bg23';
import { cast, hold, cam0, shot, rigOf, shadowAll, peak, settleSpin, planks, crown, TAU, V3 } from './bg-3d-cast.js?v=bg23';
import { SCENES as OLD, farmStage, makeHen } from './bg-3d-a1.js?v=bg23';
import { makeEgg } from './bg-3d-b7.js?v=bg23';
import { say } from './bg-3d-b2.js?v=bg23';

const PI = Math.PI;
/* 大木槌：握把為原點，往 +Y 0.75 是槌頭 */
function mallet() {
  const g = new THREE.Group(), wood = mat('#b87a3c', { r: 0.7 }), dark = mat('#8a5526', { r: 0.75 }), iron = metal('#c8ccd4', 0.3); mesh(cyl(0.024, 0.028, 1.0, 14), wood, 0, 0.32, 0, g); const h = group(g, 0, 0.75, 0); h.rotation.x = PI / 2;
  mesh(cyl(0.17, 0.17, 0.42, 30), dark, 0, 0, 0, h); for (const s of [-1, 1]) { mesh(cyl(0.178, 0.178, 0.05, 30), iron, 0, s * 0.15, 0, h); mesh(cyl(0.15, 0.17, 0.02, 30), wood, 0, s * 0.215, 0, h); } return shadowAll(g);
}
const grumpy = (Hn, t, o = {}) => { if (!Hn.A) return; const A = Hn.A; if (o.strain) A.pose('No', t * 2.2); else if (o.fly) A.pose('Jump', t * 2.4); else if (o.run) A.pose('Jump', t * 1.7); else if (o.dance) A.pose('Dance', t); else A.pose('Idle', t); };

/* ======================================================================
   1. 巨大金蛋
   ====================================================================== */
function giantEgg(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'gold'), last = times[k - 1], S = farmStage(R), NZ = -0.7, NY = 0.12, RAT = 0.37;
  makeNest(S, 0, 0.22, NZ, 1.0, 0.3, [1, 1, 1], { n: 300 }); mesh(cyl(1.0, 1.0, 0.1, 40), mat('#8a6a3a', { r: 1 }), 0, 0.05, NZ, S);
  const Hn = makeHen(), hg = group(S); hg.add(Hn.h); Hn.h.rotation.y = -PI / 2 + 0.25;
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffc43a', metalness: 1, roughness: 0.16, clearcoat: 1, side: THREE.DoubleSide, emissive: new THREE.Color('#ff9a1a'), emissiveIntensity: 0.12 });
  const size = i => lerp(1.3, 2.1, k > 1 ? i / (k - 1) : 1), eggs = nums.map((n, i) => { const h = size(i), e = makeEgg(R, '#fff', h, h * RAT, gold), g = group(S, 0, NY, NZ); e.cap.position.y = e.capY; g.add(e.low, e.cap, e.crack); const b = faceNumber(ball(n, 0.27)), hl = halo('#ffd98a', 1.5, 1.3); S.add(b, hl); return { ...e, g, b, hl, h, T0: times[i], x: (i - (k - 1) / 2) * 0.78 }; });
  const radAt = (h, y) => { const c = Math.max(-1, Math.min(1, 2 * y / h - 1)), s = Math.sqrt(1 - c * c); return s * h * RAT * (1 - 0.18 * c); }, HITY = 1.42, stand = i => -(0.98 + 0.12 + radAt(size(i), Math.min(size(i) * 0.97, HITY - NY)));
  const F = cast('farmerw', { height: 1.72 }, { suit: '#c8506a', pants: '#8a5a3a' }); S.add(F.root); const ml = mallet(); hold(F, 'R', ml);
  // 蛋殼碎片（有弧度的金片）與金幣
  const shardG = new THREE.SphereGeometry(0.42, 5, 4, 0, 0.62, 1.2, 0.55); shardG.center(); const goldM = metal('#ffcf4a', 0.18); goldM.side = THREE.DoubleSide;
  const shards = new Debris(shardG, goldM, eggs.flatMap(e => Array.from({ length: 26 }, () => { const a = R() * TAU, y = R.range(0.1, 0.95) * e.h, r = radAt(e.h, y); return { p: [Math.cos(a) * r, NY + y, NZ + Math.sin(a) * r], v: [Math.cos(a) * R.range(1.2, 3.4), R.range(1, 4.2), Math.sin(a) * R.range(0.8, 2.6) + 0.5], t0: e.T0, s: R.range(0.55, 1.05) * e.h / 1.7, spin: [R.range(-9, 9), R.range(-9, 9), R.range(-9, 9)], floor: 0.03, bounce: 0.25 }; })));
  const coinG = cyl(0.075, 0.075, 0.018, 20), coins = new Debris(coinG, metal('#ffc93a', 0.22), eggs.flatMap(e => Array.from({ length: 46 }, () => { const a = R() * TAU; return { p: [R.range(-0.2, 0.2), NY + e.h * R.range(0.2, 0.6), NZ + R.range(-0.2, 0.2)], v: [Math.cos(a) * R.range(0.4, 2.6), R.range(3, 6.6), Math.sin(a) * R.range(0.3, 1.9) + 0.9], t0: e.T0 + R() * 0.12, s: R.range(0.8, 1.2), spin: [R.range(-12, 12), R.range(-12, 12), R.range(-12, 12)], floor: 0.02, bounce: 0.35 }; }))); S.add(shards.mesh, coins.mesh);
  const sp = new Particles(1700, { shape: 'star', gravity: [0, -3, 0], drag: 1.2 }), fe = new Particles(420, { shape: 'smoke', add: false, gravity: [0, -0.6, 0], drag: 1.6, opacity: 0.9 }), puff = new Particles(260, { shape: 'smoke', add: false, drag: 2, grow: 2.4, opacity: 0.5 });
  const PUMP = [-1.95, -1.6, -1.25]; eggs.forEach((e, i) => { sp.burst({ t: e.T0, n: 230, at: [0, NY + e.h * 0.55, NZ], r: 0.5, speed: [2, 6], life: [0.6, 1.4], size: [0.05, 0.13], colors: ['#ffe27a', '#fff6c8', '#ffb000'], k: 3, R }); PUMP.forEach((p, j) => { const h = e.h * [0.36, 0.68, 1][j]; fe.burst({ t: e.T0 + p + 0.04, n: 14, at: [0, NY + h + 0.3, NZ], r: 0.35, speed: [0.5, 1.8], life: [0.9, 1.6], size: [0.06, 0.12], colors: ['#ffffff'], k: 1.1, R }); sp.burst({ t: e.T0 + p + 0.05, n: 26, at: [0, NY + h * 0.5, NZ], r: h * RAT, speed: [0.5, 1.4], life: [0.3, 0.7], size: [0.03, 0.08], colors: ['#fff6c8', '#ffe27a'], k: 3, R }); }); fe.burst({ t: e.T0 + 0.02, n: 34, at: [0, NY + e.h + 0.6, NZ], r: 0.4, speed: [1, 3], life: [1, 1.8], size: [0.07, 0.13], colors: ['#ffffff'], k: 1.1, R }); });
  const Z0 = last + 1.0, PLOP = last + 2.1; puff.burst({ t: PLOP, n: 50, at: [0, 0.35, NZ + 0.75], r: 0.12, dir: [0, 0.3, 1], cone: 0.9, speed: [0.5, 1.6], life: [0.4, 0.8], size: [0.12, 0.26], colors: ['#ffffff', '#fff1d0'], k: 1, R }); sp.done(); fe.done(); puff.done(); S.add(sp.points, fe.points, puff.points);
  // 結尾的超小金蛋
  const mini = group(S), me = makeEgg(R, '#fff', 0.2, 0.074, gold); me.cap.position.y = me.capY; mini.add(me.low, me.cap); const mh = halo('#ffe27a', 0.7, 1.2); S.add(mh);
  const gu = say(S, '咕？', '#ff8a3a', '#8a3a08', 0.72), dots = say(S, '就這樣？', '#c8506a', '#7a1a34', 0.9), umm = say(S, '嗯～～！', '#ff6a5a', '#a01a14', 0.85), ring = shockRing('#ffe9a8', 0.8); S.add(ring);
  const cam = cam0(), keys = []; shot(keys, 0, times[0] - 2.35, [-2.6, 2.6, 7.6], [0, 1.0, -0.6], [-0.9, 1.5, 5.2], [-0.3, 0.95, NZ], 40, 38, 'out');
  eggs.forEach((e, i) => {
    const T0 = e.T0, s = i % 2 ? 1 : -1, H1 = e.h, nx = i < k - 1 ? times[i + 1] - 2.32 : Z0 - 0.05;
    if (i) shot(keys, T0 - 2.3, T0 - 2.0, [s * 0.9, 1.35, 3.9], [0, 0.95, NZ], [s * 0.9, 1.35, 4.0], [0, 1.0, NZ], 38, 38, 'lin'); else keys.push({ t: T0 - 2.0, p: [s * 0.8, 1.35, 4.1], l: [0, 1.0, NZ], fov: 38, e: 'inOut' });
    keys.push({ t: T0 - 1.0, p: [0.5 * s - 0.3, 1.0, 4.9 + H1 * 0.9], l: [-0.35, 0.55 + H1 * 0.62, NZ], fov: 40, e: 'inOut' }, { t: T0 - 0.04, p: [0.1, 1.05, 4.5 + H1 * 0.85], l: [-0.4, 0.55 + H1 * 0.55, NZ], fov: 38, e: 'inOut' }, { t: T0 + 0.35, p: [0.15, 1.2, 4.9 + H1 * 0.8], l: [0, 1.25, NZ + 0.4], fov: 41, e: 'out' }, { t: Math.min(T0 + 0.88, nx), p: [e.x * 0.6 + 0.1, 1.35, 5.2], l: [e.x * 0.7, 0.62, 0.7], fov: 38, e: 'inOut' });
  });
  shot(keys, Z0 - 0.05, PLOP - 0.02, [-1.3, 1.45, 4.6], [-0.25, 1.0, NZ], [-0.7, 1.15, 3.6], [-0.1, 0.95, NZ], 40, 37, 'inOut'); keys.push({ t: PLOP + 0.5, p: [0.25, 0.62, 4.0], l: [0, 0.32, 1.6], fov: 34, e: 'inOut' }, { t: PLOP + 0.95, p: [0.2, 0.55, 3.75], l: [0, 0.3, 1.7], fov: 33, e: 'lin' }, { t: dur - 0.1, p: [-0.2, 1.3, 6.1], l: [-0.2, 0.78, 0], fov: 40, e: 'inOut' });
  const { rig, cuts } = rigOf(keys), plan = [[-1, 'Hold']]; eggs.forEach(e => plan.push([e.T0 - 0.92, 'Mallet', false], [e.T0 + 0.85, 'Hold'])); plan.push([PLOP + 0.7, 'Kneel']);
  return {
    scene: S, camera: cam,
    update(t, H) {
      let i = 0; while (i < k - 1 && t > times[i + 1] - 2.32) i++; const e = eggs[i], a = t - e.T0, fin = t > Z0 - 0.05;
      rig(cam, t, { shake: H.shake + 0.1 * peak(t, times, -0.02, 0.4) + 0.02 * Math.max(...PUMP.map(p => bell(seg(a, p, p + 0.2)))) + (fin ? 0.02 * smooth(seg(t, Z0 + 0.2, PLOP - 0.1)) * (t < PLOP ? 1 : 0) : 0), hand: 0.025 });
      F.at(fin ? -1.75 : stand(i), 0, NZ + (fin ? 0.5 : -0.25), PI / 2 - (fin ? 0.15 : 0)); F.act(t, plan, 0.16); ml.visible = t < PLOP + 0.75;
      // 目前這顆蛋：三下脹大，每一下都把母雞往上頂
      const g = PUMP.reduce((s, p, j) => s + ([0.36, 0.32, 0.32][j]) * ease.outBack(seg(a, p, p + 0.26), 2.4), 0), wob = a > -1.0 && a < 0 ? 0.035 * Math.sin(t * 5) : 0, live = a > PUMP[0] && a < 0;
      eggs.forEach((q, j) => { q.g.visible = j === i && live; q.b.visible = q.hl.visible = t >= q.T0; }); e.g.scale.set(g * (1 - 0.1 * Math.max(...PUMP.map(p => bell(seg(a, p + 0.02, p + 0.3))))), g, g); e.g.rotation.z = wob; e.glowM.opacity = 0;
      const top = NY + e.h * g; let y = 0.16, hz = NZ, rz = 0, st = 0;
      if (live) { y = Math.max(0.16, top - 0.07); rz = wob * 1.5 + 0.1 * Math.sin(t * 9) * seg(a, -1, -0.6); hg.position.x = -Math.sin(wob) * top; } else hg.position.x = 0;
      const strain = a < 0 ? Math.max(...PUMP.map(p => bell(seg(a, p - 0.34, p + 0.02)))) : fin && t < PLOP ? smooth(seg(t, Z0 + 0.15, Z0 + 0.4)) : 0;
      if (a >= 0 && a < 1.0) { const u = seg(a, 0, 0.95), y0 = NY + e.h; y = lerp(y0, 0.16, u ** 1.7) + 1.15 * bell(u) * (1 - 0.35 * u); rz = Math.sin(a * 13) * 0.35 * (1 - u); st = u < 1 ? 1 : 0; }
      hg.position.y = y; hg.position.z = hz; hg.rotation.z = rz; const shk = strain * Math.sin(t * 46) * 0.03; Hn.h.position.x = shk; const pop = fin ? bell(seg(t, PLOP, PLOP + 0.25)) : 0; Hn.h.scale.set(1 + 0.1 * strain, 1 - 0.14 * strain + 0.16 * pop, 1 + 0.1 * strain);
      Hn.h.rotation.y = -PI / 2 + 0.25 + (fin ? 0.25 * smooth(seg(t, PLOP + 0.3, PLOP + 0.6)) : 0); grumpy(Hn, t, { strain: strain > 0.2 || (live && a > -1.0), fly: st }); if (!Hn.A) Hn.wings.forEach((w, j) => { w.rotation.x = (j ? -1 : 1) * (0.2 + (st ? 0.9 * Math.abs(Math.sin(t * 25)) : 0)); });
      eggs.forEach(q => { const b = t - q.T0; if (b < 0) return; const up = ease.outBack(seg(b, 0, 0.45), 1.6), dn = ease.inOut(seg(b, 0.5, 0.95)), sc = lerp(0.3, 1.75, up), y0 = NY + q.h * 0.5; q.b.position.set(lerp(0, q.x, dn), lerp(lerp(y0, 1.55, up), 0.27, dn) + 0.35 * bell(dn) * (dn < 1 ? 1 : 0) + 0.1 * Math.abs(Math.sin(seg(b, 0.95, 1.4) * PI * 2)) * (1 - seg(b, 0.95, 1.4)), lerp(lerp(NZ, 0.35, up), 1.25, dn)); q.b.scale.setScalar(lerp(sc, 1, dn)); q.b.rotation.y = settleSpin(t, q.T0, 1.5); q.hl.position.copy(q.b.position); q.hl.position.z -= 0.16; q.hl.material.opacity = 0.2 + 0.7 * (1 - seg(b, 0, 0.7)); });
      mini.visible = mh.visible = t > PLOP; if (mini.visible) { const b = t - PLOP, u = seg(b, 0, 0.52), q = seg(b, 0.52, 0.76); mini.position.set(0, lerp(0.42, 0.0, u) + 0.85 * bell(u) * (u < 1 ? 1 : 0) + 0.12 * bell(q) * (q < 1 ? 1 : 0), lerp(NZ + 0.75, 1.9, u) + 0.08 * q); mini.rotation.z = 0.35 * Math.sin(b * 11) * Math.exp(-2.2 * b); mh.position.set(0, mini.position.y + 0.1, mini.position.z - 0.05); mh.material.opacity = 0.35 + 0.2 * Math.sin(t * 6); }
      umm(fin && t < PLOP ? t : -1, Z0 + 0.3, 0.95, 1.75, NZ + 0.4, cam); gu(t, PLOP + 1.0, 0.85, 1.7, NZ + 0.4, cam); dots(t, PLOP + 1.15, -1.75, 1.75, NZ + 0.6, cam);
      ring.position.set(0, NY + e.h * 0.5, NZ); ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, e.T0, 5.5, 0.5); shards.update(t); coins.update(t); sp.update(t); fe.update(t); puff.update(t);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.45 * peak(t, times, -0.02, 0.22)), zoom: cf.zoom + 0.03 * peak(t, times, -0.02, 0.35), bloom: 0.8, exposure: 1.02, vignette: 0.45, sat: 1.12, ca: 0.004 * peak(t, times, -0.02, 0.4) };
    }
  };
}

/* ======================================================================
   2. 蛋蛋逃跑記
   ====================================================================== */
function runaway(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'run'), last = times[k - 1], S = farmStage(R), NX = -1.6, NZ = -1.1, wood = mat('#ffffff', { map: planks(['#b98a52', '#a87a44', '#c49660'], 3), r: 0.8 });
  makeNest(S, NX, 0.2, NZ, 0.85, 0.27, [1, 1, 1], { n: 260 }); mesh(cyl(0.85, 0.85, 0.1, 36), mat('#8a6a3a', { r: 1 }), NX, 0.05, NZ, S);
  // 乾草堆與木板溜滑梯
  const TX = 2.75, TY = 1.18, BX = 0.55, SZ = -0.35; hayBale(S, TX + 0.45, SZ, 0.85, 1.25, 0.05); { const g = hayBale(S, TX + 0.4, SZ - 0.02, 0.6, 1.0, -0.12); if (g?.position) g.position.y = 0.72; } { const L = Math.hypot(TX - BX, TY - 0.05), p = mesh(rbox(L, 0.05, 0.62, 0.015), wood, (TX + BX) / 2, (TY + 0.05) / 2, SZ, S); p.rotation.z = Math.atan2(TY - 0.05, TX - BX); p.castShadow = p.receiveShadow = true; for (const s of [-1, 1]) { const r = mesh(rbox(L, 0.1, 0.035, 0.01), mat('#8a5a2c', { r: 0.8 }), (TX + BX) / 2, (TY + 0.05) / 2 + 0.04, SZ + s * 0.31, S); r.rotation.z = p.rotation.z; } }
  // 水桶
  const bucket = (x, z) => { const g = group(S, x, 0, z), m = metal('#9fb4c4', 0.35); mesh(cyl(0.27, 0.21, 0.42, 30), m, 0, 0.21, 0, g); for (const y of [0.08, 0.36]) mesh(new THREE.TorusGeometry(0.222 + y * 0.13, 0.014, 8, 34), metal('#6f8494', 0.4), 0, y, 0, g).rotation.x = PI / 2; mesh(cyl(0.245, 0.245, 0.01, 28), mat('#6ac4f0', { r: 0.1, cc: 1 }), 0, 0.385, 0, g); const h = mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 26, PI), m, 0, 0.42, 0, g); h.rotation.x = 1.2; return shadowAll(g); };
  const BUX = 1.35, bks = nums.some((_, i) => i % 3 === 0) ? [bucket(BUX, 0.75)] : []; boulder(S, BX - 0.42, 0.05, SZ, 0.17, '#9a9288', 4);
  const EH = 0.8, ER = 0.3, KIND = ['duck', 'penguin', 'trice'], TH = [0.68, 0.8, 0.62], CZ = 0.5, shellC = ['#c88a4a', '#5a8ac8', '#7ab05a'];
  const eggs = nums.map((n, i) => {
    const ty = i % 3, e = makeEgg(R, shellC[ty], EH, ER), g = group(S), w = group(g); e.cap.position.y = e.capY; w.add(e.low, e.crack); const capG = group(S), cp = e.cap.clone(); cp.position.y = 0; capG.add(cp); w.add(e.cap); const lowG = group(S), lp = e.low.clone(); lowG.add(lp);
    const om = mat('#ff9a2a', { r: 0.5 }), legs = [-1, 1].map(s => { const l = group(g, s * 0.1, 0.05, 0); mesh(capsule(0.02, 0.16, 4, 10), om, 0, -0.08, 0, l); const f = mesh(sphere(0.055, 14, 10), om, 0, -0.18, 0.035, l); f.scale.set(1, 0.45, 1.5); return l; }); shadowAll(g);
    // 頂破蛋殼的角（三角龍）
    const horns = ty === 2 ? [[-0.12, 0.56], [0.12, 0.56], [0, 0.37]].map(([x, y], j) => { const h = mesh(new THREE.ConeGeometry(j < 2 ? 0.035 : 0.028, j < 2 ? 0.24 : 0.14, 14), mat('#fff1d0', { r: 0.35, cc: 0.5 }), x, y, ER * 0.86, w); h.rotation.x = 1.15; return h; }) : null;
    const A = makeActor(KIND[ty], { height: TH[ty], pet: true }), p = group(S), pi = group(p); if (A) pi.add(A.root); const b = faceNumber(ball(n, 0.22)), hl = halo('#ffe9a8', 1.2, 1.1); S.add(b, hl); return { ...e, i, ty, g, w, capG, lowG, legs, horns, A, p, pi, b, hl, T0: times[i], sx: (i - (k - 1) / 2) * 0.92, c: A ? crown(A) : V3(0, 0.5, 0), n0: [NX + (i - (k - 1) / 2) * 0.24, NZ + (i % 2 ? 0.2 : -0.12)] };
  });
  const SZ1 = 1.35, Hn = makeHen(), hg = group(S); hg.add(Hn.h); Hn.h.rotation.y = -PI / 2; hg.scale.setScalar(0.66);   // hg 的 +z 就是母雞的正面
  const F = cast('farmerw', { height: 1.72 }, { suit: '#c8506a', pants: '#8a5a3a' }); S.add(F.root); F.at(-3.35, 0, -1.7, 0.7);
  const sp = new Particles(1200, { shape: 'star', gravity: [0, -3, 0], drag: 1.2 }), dust = new Particles(900, { shape: 'smoke', add: false, drag: 2.2, grow: 2.4, opacity: 0.45 }), fe = new Particles(260, { shape: 'smoke', add: false, gravity: [0, -0.6, 0], drag: 1.6, opacity: 0.9 }), heart = new Particles(120, { shape: 'heart', gravity: [0, 0.5, 0], drag: 1.2 }), drops = new Particles(260, { shape: 'glow', add: false, gravity: [0, -7, 0], drag: 0.4 });
  const bits = new Debris(new THREE.TetrahedronGeometry(0.06), mat('#f4ecd6', { r: 0.5 }), eggs.filter(e => e.ty === 2).flatMap(e => Array.from({ length: 26 }, () => ({ p: [e.sx + R.range(-0.18, 0.18), 0.7, CZ + R.range(-0.18, 0.18)], v: [R.range(-2, 2), R.range(1.5, 4), R.range(-1, 2)], t0: e.T0, spin: [R.range(-9, 9), R.range(-9, 9), R.range(-9, 9)], floor: 0.02, bounce: 0.3 })))); S.add(bits.mesh);
  const RUN = 3.0, exitAt = e => (e.ty === 0 ? [BUX - 0.52, 0.32, 0.75] : e.ty === 1 ? [BX - 0.05, 0.32, SZ] : [e.sx, 0.4, CZ]);
  eggs.forEach(e => {
    const T0 = e.T0, at = exitAt(e); sp.burst({ t: T0, n: 130, at: [at[0], 0.6, at[2]], r: 0.2, speed: [1.4, 4.2], life: [0.5, 1.2], size: [0.04, 0.1], colors: ['#fff6c8', '#ffd34d', '#ffffff'], k: 3, R });
    if (e.ty === 0) { for (let q = 0; q < 10; q++) dust.burst({ t: T0 - 1.6 + q * 0.16, n: 6, at: [at[0] - RUN * (1.6 - q * 0.16), 0.04, 0.75], r: 0.08, dir: [-0.8, 0.6, 0], cone: 0.7, speed: [0.3, 1], life: [0.4, 0.7], size: [0.1, 0.22], colors: ['#d8cfa8'], k: 1, R }); drops.burst({ t: T0 + 0.02, n: 90, at: [BUX, 0.42, 0.75], r: 0.16, dir: [0.1, 1, 0.2], cone: 0.6, speed: [1.5, 3.4], life: [0.5, 0.9], size: [0.03, 0.07], colors: ['#8ad8ff', '#d8f4ff'], k: 1.2, R }); }
    if (e.ty === 1) for (let q = 0; q < 8; q++) dust.burst({ t: T0 + 0.06 + q * 0.06, n: 6, at: [lerp(BX - 0.1, e.sx, q / 8), 0.04, lerp(SZ, SZ1, q / 8)], r: 0.08, dir: [0, 0.7, -0.4], cone: 0.8, speed: [0.3, 1.1], life: [0.4, 0.8], size: [0.1, 0.24], colors: ['#8ac86a', '#d8cfa8'], k: 1, R });
    if (e.ty === 2) for (let q = 0; q < 5; q++) dust.burst({ t: T0 - 1.72 + q * 0.34, n: 14, at: [e.sx, 0.04, CZ], r: 0.16, flatY: 0.1, dir: [0, 0.4, 0.3], cone: 1.5, speed: [0.5, 1.3], life: [0.4, 0.7], size: [0.12, 0.26], colors: ['#d8cfa8'], k: 1, R });
    fe.burst({ t: T0 - 1.2, n: 16, at: [at[0] - (e.ty === 0 ? 3.4 : 1.2), 0.7, 0.2], r: 0.3, speed: [0.5, 1.6], life: [0.8, 1.5], size: [0.06, 0.11], colors: ['#ffffff'], k: 1.1, R });
  });
  const HUG = last + 1.05; for (let q = 0; q < 26; q++) heart.add([R.range(-0.9, 0.9), R.range(0.9, 1.4), 0.5 + R.range(-0.3, 0.3)], [R.range(-0.2, 0.2), R.range(0.5, 1.0), 0], HUG + 0.75 + q * 0.06, R.range(0.9, 1.4), R.range(0.09, 0.2), ['#ff6a9a', '#ff9ac0', '#ff4a6a'][q % 3], 1.6);
  for (const P of [sp, dust, fe, heart, drops]) { P.done(); S.add(P.points); }
  const yells = [say(S, '咕！？', '#ff8a3a', '#8a3a08', 0.75), say(S, '回來呀～', '#ff8a3a', '#8a3a08', 0.9), say(S, '咕咕咕！', '#ff8a3a', '#8a3a08', 0.9)], mama = say(S, '媽媽～！', '#ff6a9a', '#a01a4a', 0.95), gulp = say(S, '咕…咕？', '#ff8a3a', '#8a3a08', 0.8);
  const cam = cam0(), keys = [], W0 = times[0] - 2.2; shot(keys, 0, W0, [-0.4, 2.0, 5.6], [NX + 0.4, 0.7, NZ], [-1.0, 1.15, 2.6], [NX + 0.05, 0.6, NZ], 40, 38, 'inOut');
  eggs.forEach((e, i) => {
    const T0 = e.T0, at = exitAt(e), nx = i < k - 1 ? times[i + 1] - 2.2 : HUG - 0.08, st = T0 - 2.2;
    if (e.ty === 0) shot(keys, st, T0 - 0.12, [-3.0, 0.75, 4.3], [-3.6, 0.55, 0.7], [at[0] - 0.4, 0.75, 4.0], [at[0] - 0.5, 0.55, 0.7], 40, 38, 'inQuad');
    else if (e.ty === 1) shot(keys, st, T0 - 0.12, [1.5, 1.75, 4.4], [2.2, 1.15, SZ], [0.3, 1.0, 4.0], [0.9, 0.6, SZ], 40, 39, 'inOut');
    else shot(keys, st, T0 - 0.12, [at[0] - 0.8, 1.5, 4.4], [at[0] - 0.3, 0.6, CZ], [at[0] - 0.1, 1.4, 3.7], [at[0] - 0.12, 0.6, CZ], 38, 36, 'inOut');
    keys.push({ t: T0 + 0.3, p: [at[0] * 0.8, 1.0, 4.4], l: [at[0] * 0.9, 0.95, 0.7], fov: 39, e: 'out' }, { t: Math.min(T0 + 0.92, nx - 0.02), p: [e.sx * 0.6, 1.4, 4.9], l: [e.sx * 0.75, 0.45, 1.0], fov: 38, e: 'inOut' });
  });
  shot(keys, HUG - 0.05, HUG + 0.9, [2.2, 1.3, 5.2], [0, 0.68, 0.6], [1.0, 1.35, 4.7], [0, 0.66, 0.6], 41, 40, 'inOut'); keys.push({ t: dur + 0.3, p: [-0.3, 1.35, 6.0], l: [0, 0.8, 0.4], fov: 41, e: 'inOut' });
  const { rig, cuts } = rigOf(keys), plan = [[-1, 'Idle'], [W0 - 0.7, 'Scared'], [last + 0.6, 'Clap'], [HUG + 0.9, 'Cheer']];
  const pose = (A, n, t, loop) => A?.pose(A.clips.includes(n) ? n : 'Idle', t, loop);
  return {
    scene: S, camera: cam,
    update(t, H) {
      let i = 0; while (i < k - 1 && t > times[i + 1] - 2.2) i++; const cur = eggs[i], a = t - cur.T0, end = t > HUG - 0.05;
      rig(cam, t, { shake: H.shake + 0.06 * peak(t, times, -0.02, 0.35), hand: 0.03 }); F.act(t, plan, 0.25);
      eggs.forEach(e => {
        const b = t - e.T0, act = e.i === i && t > W0, at = exitAt(e); let x = e.n0[0], y = 0.12, z = e.n0[1], ry = 0, rz = 0, rx = 0, leg = 0, sy = 1, hop = 0;
        if (t < W0 || (b < -2.2)) { const jit = smooth(seg(t, W0 - 1.5 + 0.12 * e.i, W0 - 1.2 + 0.12 * e.i)), up = ease.outBack(seg(t, W0 - 0.85 + 0.1 * e.i, W0 - 0.6 + 0.1 * e.i)); rz = 0.12 * jit * Math.sin(t * 34 + e.i) * (1 - 0.5 * up); y += 0.16 * up + 0.12 * up * Math.abs(Math.sin(t * 9 + e.i)); leg = up; }   // 還在巢裡：先抖，再長出腳
        else if (b < 0) {
          leg = 1;
          if (e.ty === 0) { x = at[0] + RUN * Math.min(0, b); z = 0.75; ry = PI / 2; hop = Math.abs(Math.sin(b * 11)); y = 0.19 + 0.13 * hop; rz = -0.12; sy = 1 + 0.07 * (hop - 0.5); }
          else if (e.ty === 1) {   // 先在草堆頂上搖搖欲墜，然後滾下木板
            const go = seg(b, -1.05, 0), v = go ** 1.7; x = lerp(TX + 0.12, at[0], v); y = lerp(TY + 0.18, 0.02, v); z = SZ; leg = 1 - seg(b, -1.25, -1.05); if (go <= 0) { rz = 0.22 * Math.sin((b + 2.2) * 6) * (0.4 + seg(b, -2.2, -1.1)); ry = -0.5; y = TY + 0.2; } else { rz = v * (TX - BX) / ER * 0.8; y += ER * 0.35 + 0.05 * Math.abs(Math.sin(v * 12)); }
          } else { const q = (b + 2.2) / 0.34, f = q - Math.floor(q), amp = lerp(0.1, 0.42, seg(b, -2.2, -0.4)); x = at[0]; z = CZ; y = 0.19 + amp * 4 * f * (1 - f) * (b < -0.3 ? 1 : 0.1); sy = 1 - 0.16 * Math.max(0, 1 - 7 * Math.min(f, 1 - f)); rz = 0.14 * Math.sin(b * 17); ry = 0.2 * Math.sin(b * 5); }
        }
        e.g.visible = b < 0; e.g.position.set(x, y, z); e.g.rotation.set(rx, ry, 0, 'YXZ'); e.w.rotation.z = rz; e.g.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); if (e.ty === 1 && b > -1.05) { e.w.position.y = ER; e.low.position.y = -EH / 2 + 0.05; e.cap.position.y = e.capY - EH / 2 + 0.05; e.crack.position.y = -EH / 2 + 0.05; } else { e.w.position.y = 0; e.low.position.y = e.crack.position.y = 0; e.cap.position.y = e.capY; }
        e.legs.forEach((l, j) => { l.scale.setScalar(Math.max(0.001, leg)); l.rotation.x = e.ty === 0 && act ? 1.0 * Math.sin(b * 22 + j * PI) : 0.25 * Math.sin(t * 20 + j * PI) * leg; }); e.glowM.opacity = 0.9 * smooth(seg(b, -0.35, -0.08)); if (e.horns) e.horns.forEach((h, j) => { const s = ease.outBack(seg(b, [-1.0, -0.72, -0.42][j], [-0.86, -0.58, -0.28][j]), 2.5); h.visible = s > 0.01; h.scale.set(s, s, s); });
        // --- 打開之後 ---
        const on = b >= 0; e.capG.visible = on && b < 3; e.lowG.visible = on && b < 3; e.p.visible = on; e.b.visible = e.hl.visible = on; if (!on) return;
        const sl = e.ty === 1 ? seg(b, 0.02, 0.8) : seg(b, 0.42, 0.88), u = e.ty === 1 ? ease.out(sl) : ease.inOut(sl), px = lerp(at[0], e.sx, u), pz = lerp(at[2], SZ1 - 0.5, u);
        { const q = Math.min(b, 0.7), d = e.ty === 0 ? 1 : e.ty === 1 ? -1 : 0.5; e.capG.position.set(at[0] + d * 1.3 * q, Math.max(0.09, at[1] + 0.15 + 3.6 * q - 5.6 * q * q), at[2] - 0.6 * q); e.capG.rotation.set(b < 0.7 ? 0 : 0, 0, -d * (5 * q + 0.2 * Math.sin(b * 12) * Math.exp(-3 * b)) - PI * 0.0); e.capG.visible = e.ty !== 2 && b < 2.6; }
        { const q = seg(b, 0, 0.5), away = seg(b, 0.35, 0.9); e.lowG.position.set(at[0] + (e.ty === 1 ? 0.5 * q : 0), 0.02, at[2] - 0.3 * away); e.lowG.rotation.z = (e.ty === 1 ? -1.5 : e.ty === 0 ? 0.5 : 0.25) * ease.out(q); e.lowG.scale.setScalar(1 - 0.999 * seg(b, 1.6, 2.0)); }
        const jump = bell(seg(b, 0, 0.42)); let py = 0, tilt = 0;
        if (e.ty === 0) { py = lerp(0.16, 0, u) + 0.28 * jump + 0.3 * bell(u) * (u < 1 ? 1 : 0); }                                                          // 鴨子：從殼裡蹦出來，搖搖擺擺走到前面
        else if (e.ty === 1) { const s = 1 - smooth(seg(b, 0.78, 1.0)); tilt = 1.45 * s; py = 0.13 * s + 0.1 * jump; }                                        // 企鵝：趴著一路滑到前面，再站起來
        else { py = lerp(0.12, 0, u) + 0.15 * jump + 0.35 * bell(u) * (u < 1 ? 1 : 0); tilt = -0.7 * bell(seg(b, 0, 0.35)); }                                  // 三角龍：用角往上一頂
        const hd = Math.atan2(e.sx - at[0], SZ1 - 0.42 - at[2]), face = u < 1 && e.ty !== 2 ? hd * (1 - smooth(seg(u, 0.75, 1))) : 0; e.p.position.set(px, py, pz); e.p.rotation.y = face; e.pi.rotation.x = tilt; const g = ease.outBack(seg(b, 0, 0.25), 1.6); e.p.scale.setScalar(Math.max(0.05, g));
        if (end && t > HUG + 0.55 && e.ty !== 2) pose(e.A, 'Jump', t * 1.1 + e.i * 0.21); else if (e.ty === 1 && b < 0.85) pose(e.A, 'Jump_Idle', b); else if (u > 0 && u < 1) pose(e.A, e.ty === 0 ? 'Walk' : 'Jump_Idle', b * 1.6); else if (b < 2) pose(e.A, 'Yes', b); else pose(e.A, 'Idle', t + e.i);
        // 號碼球：彈到空中 → 落在牠前面
        const up = ease.outBack(seg(b, 0, 0.4), 1.8), dn = ease.inOut(seg(b, 0.45, 0.95)); e.b.position.set(lerp(at[0], e.sx, dn), lerp(lerp(0.4, 1.35, up), 0.22, dn) + 0.25 * bell(dn) * (dn < 1 ? 1 : 0) + 0.08 * Math.abs(Math.sin(seg(b, 0.95, 1.4) * PI * 2)) * (1 - seg(b, 0.95, 1.4)), lerp(at[2] + 0.1, SZ1 + 0.12, dn)); if (e.ty === 2) { e.b.position.y += dn * (e.c.y + 0.17 - 0.22); e.b.position.z = lerp(at[2] + 0.1, SZ1 - 0.5 + e.c.z, dn); } e.b.scale.setScalar(Math.max(0.01, seg(b, 0, 0.2)) * lerp(1.35, 1, dn)); e.b.rotation.y = settleSpin(t, e.T0, 1.4); e.hl.position.copy(e.b.position); e.hl.position.z -= 0.14; e.hl.material.opacity = 0.18 + 0.65 * (1 - seg(b, 0, 0.7));
      });
      // --- 母雞：追著蛋跑、撲空、煞車 ---
      bks.forEach(b => { b.visible = t > W0 && !end && cur.ty === 0; }); let hx = NX, hy = 0.16, hz = NZ, hr = 0.35, hrz = 0, st = {}; const bob = Math.abs(Math.sin(t * 13));
      if (t < W0) { const up = ease.outBack(seg(t, W0 - 0.8, W0 - 0.55)); hx = NX; hy = 0.62 + 0.4 * up + 0.05 * Math.sin(t * 30) * up; hz = NZ - 0.95 * smooth(seg(t, W0 - 0.75, W0 - 0.4)); hy -= 0.85 * smooth(seg(t, W0 - 0.55, W0 - 0.35)); hr = 0.35 + 0.3 * Math.sin(t * 3) * (1 - up); st = { strain: up > 0.1 }; }
      else if (!end) {
        const b = a, at = exitAt(cur); if (cur.ty === 0) { hx = at[0] - 1.1 + RUN * Math.min(0, b) * 0.97 + 0.35 * ease.out(seg(b, 0, 0.3)) - 1.3 * smooth(seg(b, 0.45, 0.9)); hz = 0.62 - 0.9 * smooth(seg(b, 0.3, 0.9)); hy = 0.16 * bob * (b < 0.1 ? 1 : 0); hr = PI / 2 - 1.1 * smooth(seg(b, 0.3, 0.8)); hrz = b < 0 ? 0 : 0; st = { run: b < 0.1, strain: b > 0.1 && b < 0.8 }; }
        else if (cur.ty === 1) { hx = lerp(0.9, 1.75, ease.out(seg(b, -2.2, -1.2))) - 1.45 * smooth(seg(b, -0.95, 0.1)); hz = SZ - 0.85; hy = 0.35 * Math.abs(Math.sin((b + 2.2) * 6)) * (b < -1 ? 1 : 0) + 0.12 * bob * (b > -1 && b < 0.1 ? 1 : 0); hr = lerp(0.9, -1.4, smooth(seg(b, -1.1, -0.8))) + 1.3 * smooth(seg(b, 0.1, 0.6)); st = { fly: b < -0.9, run: b < 0.1, strain: b > 0.1 && b < 0.7 }; }
        else { hx = at[0] - 1.1 - 0.3 * seg(b, -0.3, 0.1); hz = 0.1; hy = 0.1 * bob * (b < 0 ? 1 : 0) + 0.45 * bell(seg(b, 0, 0.4)); hr = 1.35 - 0.6 * smooth(seg(b, 0.4, 0.9)); hrz = 0; st = { strain: b < 0, fly: b >= 0 && b < 0.4 }; }
      } else { const q = smooth(seg(t, HUG - 0.05, HUG + 0.55)); hx = lerp(-2.2, 0, q); hz = lerp(-0.6, -0.15, q); hy = 0.12 * bob * (q < 1 ? 1 : 0); hr = lerp(1.4, 0, q); st = t < HUG + 0.55 ? { run: true } : t < HUG + 1.2 ? {} : { dance: true }; }
      hg.position.set(hx, hy, hz); hg.rotation.set(0, hr, hrz); grumpy(Hn, t, st);
      yells[0](t < W0 ? t : -1, W0 - 0.75, NX + 0.95, 1.45, NZ, cam); yells[1](t > W0 && !end && cur.ty !== 2 && a < -0.55 ? t : -1, cur.T0 - 2.0, hx + (cur.ty ? -0.75 : -0.35), 1.5, hz, cam); yells[2](t > W0 && !end && cur.ty === 2 && a < -0.3 ? t : -1, cur.T0 - 1.95, hx + 0.1, 1.5, hz, cam);
      mama(t, HUG + 0.6, 1.3, 1.5, 0.6, cam); gulp(t, HUG + 1.1, -0.85, 1.5, 0, cam); for (const P of [sp, dust, fe, heart, drops]) P.update(t); bits.update(t);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.22 * peak(t, times, -0.02, 0.2)), zoom: cf.zoom, bloom: 0.72, exposure: 1.02, vignette: 0.45, sat: 1.12 };
    }
  };
}

export const SCENES = { hen: X => (X.v === 1 && hasModel('farmerw') ? giantEgg : X.v === 2 && hasModel('duck') && hasModel('penguin') && hasModel('trice') ? runaway : OLD.hen)(X) };
