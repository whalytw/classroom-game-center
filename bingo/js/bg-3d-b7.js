/* 賓果連線 — 3D 開獎動畫（十五）：恐龍蛋孵化的第 2、3 種演出（第 1 種「恐龍寶寶」仍用 bg-3d-a3.js 的 dinoegg）
   1 蛋蛋躲貓貓：七顆蛋像打地鼠一樣輪流冒頭（蛋殼當帽子戴）→ 越來越快 → 對的那隻抱著號碼跳出來 → 暴龍媽媽來了，全部縮回蛋裡
   2 迅猛龍偷蛋：迅猛龍抱著蛋在山脊上狂奔、暴龍媽媽在後面追 → 一咬，蛋飛出去 → 滾下山坡撞上石頭裂開 → 最後一顆蛋跳出小暴龍，一吼嚇跑小偷
   模型沒載到時，改用原本的恐龍蛋。 */
import { THREE } from './bg-3d.js?v=bg22';
import { lerp, seg, ease, smooth, bell, rng, mat, mesh, group, cyl, canvasTex, ball, faceNumber, halo, Particles, Confetti, shockRing, cutFx } from './bg-3d-kit.js?v=bg22';
import { makeActor, hasModel } from './bg-3d-models.js?v=bg22';
import { fernGeo, leafMat, nest as makeNest, boulder } from './bg-3d-parts.js?v=bg22';
import { cam0, shot, rigOf, peak, settleSpin, crown, bend, TAU, V3 } from './bg-3d-cast.js?v=bg22';
import { SCENES as OLD, HATCH, jungleStage, crackLine, eggShell, crackGlow } from './bg-3d-a3.js?v=bg22';
import { say } from './bg-3d-b2.js?v=bg22';

const PI = Math.PI, XAX = V3(1, 0, 0), YAX = V3(0, 1, 0);
const SHELL = ['#3a8a5a', '#a0523a', '#5a6aa0', '#8a5aa0', '#a08a3a', '#2a8a98', '#b05a7a'];
const spots = c => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = c; g.globalAlpha = 0.65; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 18, 6 + Math.random() * 12, Math.random() * 3, 0, 7); g.fill(); } });
/* 一顆蛋：上下兩半沿鋸齒裂線咬合。hgt＝高、rad＝半徑；capY＝蓋子的旋轉中心高度 */
export function makeEgg(R, color, hgt = 0.95, rad = 0.32, M0 = null) {
  const eggR = a => { const y = -Math.cos(a * PI); return [Math.sin(a * PI) * rad * (1 - 0.18 * y) + 0.0005, (y + 1) / 2 * hgt]; }, cl = crackLine(R), M = M0 || mat('#ffffff', { map: spots(color), r: 0.45, cc: 0.5, side: THREE.DoubleSide });
  const low = mesh(eggShell(cl, 'low', eggR), M), capY = hgt * 0.6, cap = new THREE.Group(); mesh(eggShell(cl, 'cap', eggR), M, 0, -capY, 0, cap); low.castShadow = true;
  const cg = crackGlow(cl, eggR, R), glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.05, 0.28), transparent: true, depthWrite: false, opacity: 0 }), crack = new THREE.Group(); for (const s of [cg.main, ...cg.spurs]) mesh(s, glowM, 0, 0, 0, crack, false);
  return { low, cap, crack, glowM, capY, hgt, rad };
}

/* ======================================================================
   1. 蛋蛋躲貓貓（打地鼠）
   ====================================================================== */
function peekaboo(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'peek'), last = times[k - 1], { S, palms, vSmoke } = jungleStage(R, dur, { clear: (x, z) => Math.abs(x) < 3.4 && z > -3 });
  makeNest(S, 0, 0.2, 0, 2.0, 0.36, [1, 0.6, 0.62], { n: 380 }); mesh(cyl(2.0, 2.0, 0.1, 48), mat('#8a6a3a', { r: 1 }), 0, 0.06, 0, S).scale.z = 0.62; { const back = mesh(cyl(1.75, 1.9, 0.3, 48), mat('#94733e', { r: 1 }), 0, 0.2, -0.52, S); back.scale.z = 0.36; }
  // 後排四顆、前排三顆，錯開才都看得到
  const spotsXZ = [[-1.35, 0.34, -0.5], [-0.45, 0.36, -0.55], [0.45, 0.36, -0.55], [1.35, 0.34, -0.5], [-0.9, 0.1, 0.38], [0, 0.1, 0.45], [0.9, 0.1, 0.38]];
  const kinds = ['duck', 'penguin', 'tabby', 'panda', 'redpanda', 'puppy', 'hamster', 'kitten'].sort(() => R() - 0.5), order = [0, 1, 2, 3, 4, 5, 6].sort(() => R() - 0.5);
  const TALL = 0.72, eggs = spotsXZ.map(([x, y, z], j) => {
    const e = makeEgg(R, SHELL[j]), g = group(S, x, y, z); g.add(e.low, e.crack); g.rotation.y = R() * TAU; const P = group(S), lift = group(P), kind = kinds[j], A = HATCH[kind]?.(), dino = kind === 'trice' || kind === 'stego'; P.add(e.cap);
    let cx = 0, cz = 0; if (A) { if (dino) { const w = group(lift, 0, TALL * 0.62, 0); w.add(A.root); A.root.scale.setScalar(0.8); A.root.position.y = -A.size.y * 0.36; e.tilt = w; } else { const s = Math.min(TALL / A.size.y, 0.62 / A.size.x); A.root.scale.setScalar(s); A.root.position.y = TALL - A.size.y * s; const c = crown(A).multiplyScalar(s); cx = c.x; cz = c.z; e.drop = A.root.position.y; lift.add(A.root); } }
    return { ...e, g, P, lift, A, x, y, z, j, cx, cz, i: -1, T0: 1e9 };
  });
  const heroes = nums.map((n, i) => { const e = eggs[order[i]], b = faceNumber(ball(n, 0.21)), h = halo('#ffe9a8', 1.1, 1.1); e.i = i; e.T0 = times[i]; S.add(b, h); return { e, b, h, T0: times[i], sx: (i - (k - 1) / 2) * 0.92, sz: 1.62 - 0.12 * Math.abs(i - (k - 1) / 2) }; });
  // 冒頭的時間表：每個號碼前面冒頭好幾次，越來越快；[蛋, 開始, 多久]
  const peeks = []; heroes.forEach((h, i) => {
    const from = i ? times[i - 1] + 0.75 : 1.0, to = h.T0 - 0.62, N = i ? 5 : 6; let prev = -1; for (let q = 0; q < N; q++) { const a = from + (to - from) * (1 - (1 - q / N) ** 1.0) ** 0.86, b = from + (to - from) * ((q + 1) / N) ** 0.86; let c, tries = 0; do { c = Math.floor(R() * 7); tries++; } while (tries < 40 && (c === prev || eggs[c].T0 < h.T0 || (q === N - 1 && eggs[c] === h.e))); prev = c; peeks.push([c, a, Math.max(0.24, (b - a) * 0.95)]); }
  });
  const E1 = last + 0.8, E2 = last + 1.18, IN = last + 1.3, SHUT = IN + 0.42, SN = last + 2.0, OUT = last + 2.95;   // 腳步、腳步、跳回蛋裡、關上、低頭聞、最後一隻偷看
  const spy = eggs[heroes[k - 1].e.j], rise = (e, t) => {
    let r = 0; for (const [c, a, d] of peeks) if (c === e.j) r = Math.max(r, ease.outBack(seg(t, a, a + Math.min(0.16, d * 0.4)), 1.6) * (1 - ease.in(seg(t, a + d * 0.72, a + d))));
    if (t < e.T0) r = Math.max(r, 0.22 * smooth(seg(t, e.T0 - 0.5, e.T0 - 0.35)) * (0.6 + 0.4 * Math.sin(t * 40)));   // 對的那顆：先抖、開一條縫
    if (t > OUT && e === spy) r = Math.max(r, 0.62 * smooth(seg(t, OUT, OUT + 0.25)));
    return r;
  };
  const sp = new Particles(1100, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 }), straw = new Particles(700, { shape: 'glow', add: false, gravity: [0, -5, 0], drag: 1.0, opacity: 0.95 }), dust = new Particles(420, { shape: 'smoke', add: false, drag: 2, grow: 3, opacity: 0.5 });
  heroes.forEach(h => sp.burst({ t: h.T0, n: 130, at: [h.e.x, h.e.y + 0.9, h.e.z], r: 0.3, speed: [1.2, 3.8], life: [0.5, 1.2], size: [0.03, 0.08], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R }));
  for (const [c, a] of peeks) straw.burst({ t: a, n: 12, at: [eggs[c].x, eggs[c].y + 0.6, eggs[c].z], r: 0.25, dir: [0, 1, 0.3], cone: 0.9, speed: [0.8, 2.2], life: [0.4, 0.8], size: [0.02, 0.05], colors: ['#ffe9a0', '#f4ecd6', '#d8b45a'], k: 1, R });
  [E1, E2, last + 1.6].forEach(s => dust.burst({ t: s, n: 110, at: [0.3, 0.1, -3.6], r: 1.2, flatY: 0.1, dir: [0, 0.3, 1], cone: 1.5, speed: [1, 3], life: [0.8, 1.6], size: [0.4, 0.8], colors: ['#c8b08a'], k: 1, R }));
  sp.done(); straw.done(); dust.done(); S.add(sp.points, straw.points, dust.points);
  const mom = makeActor('grex', { height: 3.5 }), neck = mom?.model.getObjectByName('neck'), head = mom?.model.getObjectByName('head'); if (mom) S.add(mom.root);
  const boo = heroes.map((h, i) => say(S, ['在這裡！', '哇！', '嘿嘿！', '是我啦！', '抓到了？'][i % 5], '#ffb347', '#7a3a08', 0.56)), hm = say(S, '嗯？', '#c8142a', '#7a0a18', 0.9), hush = say(S, '噓…', '#5a9a5a', '#1f4a2a', 0.5);
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.0, [0, 4.2, 10], [0, 2.2, -8], [0, 1.95, 5.4], [0, 0.72, 0], 42, 40, 'out');
  heroes.forEach((h, i) => {
    const T0 = h.T0, e = h.e, st = i ? times[i - 1] + 0.75 : 1.0, s = i % 2 ? 1 : -1;
    keys.push({ t: st + 0.25, p: [s * -0.8, 1.55, 4.0], l: [0, 0.72, 0], fov: 40, e: 'inOut' }, { t: T0 - 0.62, p: [s * 0.6, 1.45, 3.8], l: [e.x * 0.25, 0.75, 0], fov: 39, e: 'inOut' });
    shot(keys, T0 - 0.62, T0 - 0.08, [e.x * 0.75 + s * 0.45, e.y + 0.95, e.z + 2.35], [e.x, e.y + 0.62, e.z], [e.x * 0.8 + s * 0.25, e.y + 0.95, e.z + 2.15], [e.x, e.y + 0.7, e.z], 36, 34, 'lin');
    keys.push({ t: T0 + 0.2, p: [e.x * 0.6 + s * 0.2, e.y + 1.25, e.z + 4.3], l: [e.x * 0.85, e.y + 1.2, e.z + 0.2], fov: 42, e: 'out' }, { t: T0 + 0.72, p: [h.sx * 0.5, 1.3, 5.0], l: [h.sx * 0.75, 0.3, 1.4], fov: 40, e: 'inOut' });
  });
  keys.push({ t: E1 - 0.05, p: [0.3, 1.3, 5.0], l: [0, 0.75, 0.3], fov: 41, e: 'inOut' });
  shot(keys, E2 - 0.05, dur + 0.3, [-1.0, 0.95, 5.9], [0, 1.05, -0.4], [0.35, 1.15, 5.5], [0, 0.88, 0], 46, 44, 'inOut');
  const { rig, cuts } = rigOf(keys), mo = V3();
  return {
    scene: S, camera: cam,
    update(t, H) {
      const quake = Math.max(...[E1, E2, last + 1.6].map(s => bell(seg(t, s, s + 0.3))));
      rig(cam, t, { shake: H.shake + 0.07 * quake, hand: 0.02 });
      eggs.forEach(e => {
        const r = rise(e, t), h = heroes[e.i], out = h ? t - e.T0 : -1, back = seg(t, IN + (e.i > 0 ? e.i * 0.03 : 0), SHUT);
        const shake = (t < e.T0 ? smooth(seg(t, e.T0 - 0.55, e.T0 - 0.4)) * (t < e.T0 ? 1 : 0) : 0) + 0.35 * quake; e.g.rotation.z = 0.09 * shake * Math.sin(t * 47); e.crack.visible = false; e.glowM.opacity = 0;
        const inY = e.y + 0.05 + 0.5 * r, hat = Math.min(1, out > 0 ? 1 - (back >= 1 ? 1 - r : 0) : r * 2.5); let x = e.x, y = inY, z = e.z, f = 0, spin = 0;
        if (out > 0) {   // 跳出來落到前排；最後再跳回蛋裡
          const q = seg(out, 0, 0.62), u = ease.inOut(q), v = ease.inOut(back); f = u * (1 - v); x = lerp(e.x, h.sx, f); z = lerp(e.z, h.sz, f); y = lerp(e.y + 0.05, 0, f) + 0.7 * bell(q) * (q < 1 ? 1 : 0) + 0.95 * bell(back) * (back < 1 ? 1 : 0); spin = TAU * (1 - ease.out(q)) * (q > 0 ? 1 : 0); if (back >= 1) y = inY;
        }
        const on = out > 0 ? true : r > 0.02 || t < 0; e.lift.visible = on && !(out > 0 && back >= 1 && r < 0.02);
        e.P.position.set(x, y, z); e.P.rotation.y = spin + 0.35 * Math.sin(t * 9 + e.j) * r * (1 - f); const sq = out > 0 ? bell(seg(out, 0.62, 0.84)) : 0; e.P.scale.set(1 + 0.1 * sq, 1 - 0.16 * sq, 1 + 0.1 * sq);
        // 蛋殼帽：平常跟著頭頂走；跳出來時先飛高再落回頭上
        const fly = out > 0 ? 0.85 * bell(seg(out, 0.02, 0.85)) : 0; e.cap.position.set(e.cx * f, e.capY - 0.05 + fly + 0.17 * hat, e.cz * f); e.cap.scale.setScalar(1 - 0.24 * hat); e.cap.rotation.set(0.1 * r + TAU * (out > 0 ? ease.inOut(seg(out, 0.05, 0.8)) : 0), out > 0 ? 0 : e.g.rotation.y, 0.16 * f + 0.1 * r * Math.sin(t * 9)); if (t < e.T0) e.cap.rotation.z += 0.09 * shake * Math.sin(t * 47);
        e.lift.position.set(-e.cx * (1 - f), 0, -e.cz * (1 - f)); e.lift.scale.setScalar(1);
        if (e.tilt) { e.tilt.rotation.x = -lerp(1.05, 0.12, f); e.tilt.position.y = lerp(TALL * 0.62, 0.17, f); } else if (e.A) e.A.root.position.y = e.drop * (1 - f);
        if (e.A) { const A = e.A, c = n => A.clips.includes(n); if (out > 0 && out < 0.62) A.pose(c('Jump_Idle') ? 'Jump_Idle' : 'Jump', out); else if (out > 0 && t < E1) A.pose(out < 1.6 && c('Yes') ? 'Yes' : c('Wave') ? 'Wave' : 'Idle', out); else if (t > E1 && t < IN) A.pose(c('Duck') ? 'Duck' : c('No') ? 'No' : 'Idle', (t - E1) * 0.9, false); else A.pose('Idle', t * 1.6 + e.j); }
      });
      heroes.forEach((h, i) => {
        const a = t - h.T0; h.b.visible = h.h.visible = a >= 0; if (a < 0) { boo[i](-1, 0, 0, 0, 0, cam); return; }
        const q = seg(a, 0, 0.62), P = h.e.P.position, dn = ease.inOut(seg(a, 0.5, 0.85)), pop = ease.outBack(seg(a, 0, 0.3), 2.2), top = P.y + 1.0 + 0.1 * bell(q);
        if (t < IN) h.b.position.set(lerp(P.x, h.sx, dn), lerp(top, 0.21 + 0.16 * bell(seg(a, 0.85, 1.05)), dn), lerp(P.z + 0.1, h.sz + 0.42, dn)); else h.b.position.set(h.sx, 0.21, h.sz + 0.42);
        const ro = 0.05 * Math.sin((t - E1) * 26) * quake; h.b.position.x += ro; h.b.scale.setScalar(Math.max(0.01, pop)); h.b.rotation.y = settleSpin(t, h.T0, 1.2); h.h.position.copy(h.b.position); h.h.position.z -= 0.12; h.h.material.opacity = 0.18 + 0.6 * (1 - seg(a, 0, 0.7));
        boo[i](a > 0.68 && a < 1.45 && t < E1 ? t : -1, h.T0 + 0.7, h.sx + (h.sx > 0.9 ? -0.55 : 0.55), 1.12, h.sz, cam);
      });
      // 媽媽從後面走過來，低頭聞一圈
      if (mom) {
        const w = seg(t, E1 - 0.55, SN - 0.1); mom.root.visible = t > E1 - 0.6; mom.root.position.set(lerp(1.6, 0.35, ease.out(w)), 0, lerp(-9.5, -4.15, ease.out(w))); mom.root.rotation.y = lerp(-0.22, -0.05, w);
        if (w < 1) mom.pose('TRex_Walk', (t - E1) * 1.6 + 0.3); else mom.pose('TRex_Idle', (t - SN) * 0.8);
        const lo = smooth(seg(t, SN - 0.35, SN + 0.15)), sw = Math.sin((t - SN) * 2.6) * seg(t, SN, SN + 0.3); bend(neck, XAX, 0.42 * lo + 0.03 * Math.sin(t * 17) * lo); bend(neck, YAX, 0.24 * sw); bend(head, XAX, 0.12 * lo); bend(head, YAX, 0.12 * sw);
        head?.getWorldPosition(mo);
      }
      hm(t > OUT + 0.35 ? -1 : t, SN + 0.2, mo.x + 1.35, Math.max(2.0, mo.y + 0.5), mo.z + 0.8, cam); hush(t, OUT + 0.2, spy.x + (spy.x > 0.9 ? -0.6 : 0.6), spy.y + 1.25, spy.z + 0.3, cam);
      palms.forEach((c, i) => { c.rotation.z = 0.05 * Math.sin(t * 0.9 + i) + 0.1 * quake; }); sp.update(t); straw.update(t); dust.update(t); vSmoke.update(t);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.18 * peak(t, times, -0.02, 0.18)), zoom: cf.zoom, bloom: 0.75, exposure: 1.0, vignette: 0.5, sat: 1.15 };
    }
  };
}

/* ======================================================================
   2. 迅猛龍偷蛋
   ====================================================================== */
function heist(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'heist'), last = times[k - 1], { S, palms, vSmoke } = jungleStage(R, dur, { clear: (x, z) => z > -8 && Math.abs(x) < 17 });
  // 山脊：上面平的給恐龍跑，前面是下坡
  const TOP = 1.4, RZ = -2.25, MZ = -3.1, hill = (x, z) => { const f = smooth(seg(z, 1.05, -1.6)), b = smooth(seg(z, -8.6, -4.6)), e = smooth(seg(Math.abs(x), 19, 12)); return TOP * f * b * e + (0.05 * Math.sin(x * 1.7) * Math.sin(z * 2.3 + x) + 0.03 * Math.sin(x * 4.1 + z)) * Math.min(1, f * 3) * smooth(seg(Math.abs(x), 0.4, 1.4)); };
  { const g = new THREE.PlaneGeometry(40, 10.2, 120, 60).rotateX(-PI / 2).translate(0, 0, -3.9), p = g.attributes.position, c = new Float32Array(p.count * 3), uv = g.attributes.uv, map = S.userData.grass.clone(); map.repeat.set(1, 1); map.needsUpdate = true;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = hill(x, z); p.setY(i, y - 0.03 * (y < 0.02 ? 1 : 0)); uv.setXY(i, x / 3.2, z / 3.2); const path = smooth(seg(Math.abs(x + 0.15 * Math.sin(z * 2)), 0.75, 0.25)) * smooth(seg(z, -2, -1.2)), run = smooth(seg(Math.abs(z + 2.6), 1.0, 0.5)) * 0.75, d = Math.max(path, run) * (0.75 + 0.25 * Math.sin(x * 9 + z * 13)); c[i * 3] = lerp(1, 5.2, d); c[i * 3 + 1] = lerp(1, 1.1, d); c[i * 3 + 2] = lerp(1, 3.2, d); }   // 草地貼圖是綠的，乘成泥土色
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const M = mat('#ffffff', { map, r: 0.96 }); M.vertexColors = true; const m = mesh(g, M, 0, 0, 0, S); m.receiveShadow = true; m.castShadow = true;
    const N = 46, fern = new THREE.InstancedMesh(fernGeo(), leafMat(), N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); fern.castShadow = fern.receiveShadow = true; for (let i = 0; i < N; i++) { let x, z; do { x = R.range(-13, 13); z = R() < 0.55 ? R.range(-6.4, -4.4) : R.range(-1.3, 0.7); } while (z > -2 && Math.abs(x) < 1.5); const s = R.range(0.55, 1.05); fern.setMatrixAt(i, m4.compose(V3(x, hill(x, z) - 0.03, z), q.setFromAxisAngle(YAX, R() * TAU), V3(s, s, s))); } S.add(fern); }
  for (const [x, z, s, y] of [[-2.9, 0.2, 0.42, 0.45], [3.2, -0.1, 0.5, 0.5], [-5.8, -0.8, 0.6, 1.0], [6.4, -0.6, 0.55, 0.95], [4.6, 1.4, 0.3, 0.1], [-4.4, 1.6, 0.26, 0.1]]) boulder(S, x, y, z, s, '#8a8478', x * 7 + 50);
  boulder(S, 0, 0.1, 1.5, 0.3, '#9a9288', 3);   // 蛋會撞上的石頭
  const slot = i => [[-1.32, 1.32, -2.1, 2.1, -2.85][i], 2.15 - 0.12 * Math.floor(i / 2)], EH = 0.62, ER = 0.21, HX = 1.15;
  nums.forEach((_, i) => boulder(S, slot(i)[0], 0.02, slot(i)[1], 0.24, '#a09a90', i + 20));
  // 巢：偷走一顆少一顆
  const NX = -4.3, NZ = -3.35; makeNest(S, NX, TOP + 0.1, NZ, 0.75, 0.2, [1, 0.6, 0.8], { n: 200 }); const inNest = nums.map((_, i) => { const e = makeEgg(R, SHELL[i], EH, ER), g = group(S, NX + (i - (k - 1) / 2) * 0.27, TOP + 0.06, NZ + (i % 2 ? 0.16 : -0.1)); g.add(e.low); e.cap.position.y = e.capY; g.add(e.cap); g.rotation.set(0.12, i, 0.1 * (i % 2 ? 1 : -1)); return g; });
  const eggs = nums.map((n, i) => { const e = makeEgg(R, SHELL[i], EH, ER), g = group(S), w = group(g, 0, -EH / 2, 0), lowP = group(S), capP = group(S); w.add(e.low, e.crack); e.cap.position.y = e.capY; w.add(e.cap); const l2 = e.low.clone(), c2 = e.cap.clone(); l2.position.y = -EH * 0.3; c2.position.y = 0; lowP.add(l2); capP.add(c2); const b = faceNumber(ball(n, 0.24)), h = halo('#ffe9a8', 1.3, 1.2); S.add(b, h); return { ...e, g, lowP, capP, b, h, T0: times[i], d: i % 2 ? -1 : 1 }; });
  const A1 = makeActor('raptorrig', { height: HX }), A2 = makeActor('raptorrig', { height: HX * 0.9 }); A2.model.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set('#8ab0ff'); } });
  const mom = makeActor('grex', { height: 2.75 }), baby = makeActor('grex', { height: 0.78 }), r1 = group(S), r2 = group(S), mg = group(S), bg = group(S); r1.add(A1.root); r2.add(A2.root); if (mom) mg.add(mom.root); if (baby) bg.add(baby.root);
  const wl = A1.model.getObjectByName('WingL') || A1.model.getObjectByName('Wing.L'), wr = A1.model.getObjectByName('WingR') || A1.model.getObjectByName('Wing.R'), pa = V3(), pb = V3(), hv = V3(), ep = V3();
  const VR = 4.4, REL = -1.22, LAND = -0.8, XL = d => -0.75 * d, RUNR = 1 / 0.53 / (2.17 * HX / 1.07 / 1) * VR;   // 蛋脫手、落在坡頂的時間
  const E0 = last + 0.95, ROAR = last + 1.65, MR = last + 2.15, FLEE = last + 2.55;
  const sp = new Particles(1200, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 }), dust = new Particles(1500, { shape: 'smoke', add: false, drag: 2.2, grow: 2.6, opacity: 0.42 }), bits = new Particles(500, { shape: 'glow', add: false, gravity: [0, -7, 0], drag: 0.5, opacity: 1 }), conf = new Confetti(260);
  eggs.forEach((e, i) => {
    const T0 = e.T0, d = e.d; sp.burst({ t: T0, n: 150, at: [0, 0.5, 1.2], r: 0.25, speed: [1.4, 4], life: [0.5, 1.2], size: [0.03, 0.09], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R }); bits.burst({ t: T0, n: 70, at: [0, 0.35, 1.15], r: 0.15, dir: [0, 1, 0.4], cone: 1.1, speed: [1.5, 4], life: [0.5, 1], size: [0.03, 0.07], colors: ['#f4ecd6', '#fff8e4', SHELL[i]], k: 1, R });
    for (let q = 0; q < 22; q++) { const tt = T0 - 2.4 + q * 0.055, x = XL(d) + d * VR * (tt - (T0 + REL)); dust.burst({ t: tt, n: 4, at: [x - d * (q % 2 ? 0.2 : 3.4), TOP + 0.05, q % 2 ? RZ : MZ], r: 0.18, dir: [-d * 0.4, 0.7, 0.2], cone: 0.8, speed: [0.4, 1.4], life: [0.5, 0.9], size: [0.2, 0.42], colors: ['#d8bc90', '#c8a878'], k: 1, R }); }
    for (let q = 0; q < 9; q++) { const u = q / 8, z = lerp(-1.25, 0.95, u ** 1.35); dust.burst({ t: T0 + LAND * (1 - u), n: 5, at: [0, hill(0, z) + 0.05, z], r: 0.12, dir: [0, 0.8, -0.3], cone: 0.9, speed: [0.3, 1.1], life: [0.4, 0.8], size: [0.12, 0.28], colors: ['#d8bc90'], k: 1, R }); }
  });
  for (const s of [-1, 1]) conf.burst({ t: MR, n: 130, at: [s * 4, 5, 1.5], dir: [-s * 0.6, -0.3, 0], cone: 0.7, speed: [2, 6], R }); sp.done(); dust.done(); bits.done(); conf.done(); S.add(sp.points, dust.points, bits.points, conf.mesh);
  const alert = say(S, '！？', '#c8142a', '#c8142a', 0.75), hehe = say(S, '嘿嘿…', '#5a9a5a', '#1f4a2a', 0.62), tiny = say(S, '吼～', '#5ac85a', '#1f6a2a', 0.5), eek = say(S, '媽呀！', '#4a7ad0', '#1a2f6a', 0.75), ring = shockRing('#ffe0a8', 0.5), ring2 = shockRing('#fff1c0', 0.7); S.add(ring, ring2);
  const cam = cam0(), keys = [], G0 = times[0] - 2.35;
  shot(keys, 0, G0 - 0.75, [-1.2, 2.3, 1.2], [NX + 0.3, TOP + 0.7, NZ], [-2.0, 2.15, 0.35], [NX + 0.25, TOP + 0.55, NZ], 42, 40, 'inOut'); keys.push({ t: G0, p: [-2.2, 2.2, 1.6], l: [NX - 0.6, TOP + 1.2, NZ], fov: 46, e: 'inOut' });
  eggs.forEach((e, i) => {
    const T0 = e.T0, d = e.d, st = i ? T0 - 2.3 : G0, x = t => XL(d) + d * VR * (t - (T0 + REL)) - d * 1.5;
    shot(keys, st, T0 + REL - 0.12, [x(st) + d * 2.6, 1.75, 2.6], [x(st), TOP + 0.95, MZ], [x(T0 + REL) + d * 1.6, 1.95, 2.35], [x(T0 + REL) + d * 0.5, TOP + 1.0, MZ], 44, 42, 'lin');
    keys.push({ t: T0 + REL + 0.28, p: [d * 0.6, 1.85, 2.9], l: [-d * 0.2, TOP + 0.95, -2.2], fov: 43, e: 'inOut' });
    shot(keys, T0 + LAND - 0.02, T0 - 0.05, [d * 0.95, 0.62, 4.15], [0, 1.1, -1.0], [d * 0.6, 0.72, 3.95], [0, 0.55, 0.7], 40, 38, 'in');
    keys.push({ t: T0 + 0.35, p: [d * 0.35, 0.98, 4.1], l: [0, 0.98, 1.1], fov: 38, e: 'out' }, { t: Math.min(T0 + 0.88, i < k - 1 ? times[i + 1] - 2.32 : 99), p: [d * 0.12, 1.0, 4.4], l: [0, 0.95, 1.1], fov: 39, e: 'inOut' });
  });
  shot(keys, E0 - 0.05, ROAR + 0.2, [2.0, 1.55, 3.9], [-0.05, 0.72, 0.1], [1.7, 1.35, 3.6], [-0.05, 0.75, 0], 40, 39, 'inOut'); keys.push({ t: MR + 0.15, p: [1.5, 1.2, 4.7], l: [-0.1, 1.55, -1.2], fov: 47, e: 'out' }, { t: FLEE + 0.2, p: [1.6, 1.1, 5.4], l: [0, 1.6, -0.8], fov: 46, e: 'inOut' }, { t: dur + 0.3, p: [0, 1.4, 6.5], l: [0, 1.45, 0], fov: 44, e: 'inOut' });
  const { rig, cuts } = rigOf(keys);
  const place = (g, x, z, ry) => { g.position.set(x, hill(x, z), z); g.rotation.y = ry; };
  /* 蛋在空中與坡上的位置（純粹由時間決定） */
  const eggAt = (e, t, o) => {
    const a = t - e.T0, d = e.d, x0 = XL(d) + d * 0.5, y0 = TOP + HX * 0.55, z1 = -1.25;
    if (a < LAND) { const u = seg(a, REL, LAND); o.set(lerp(x0, 0, u), lerp(y0, hill(0, z1) + ER, u) + 0.95 * bell(u) * (1 - 0.2 * u), lerp(RZ + 0.1, z1, u)); return [u * 5 * d, 1.1 * u]; }
    const u = seg(a, LAND, 0), v = u ** 1.35, z = lerp(z1, 1.05, v), hop = u < 1 ? Math.abs(Math.sin(PI * (v * 3.2))) * lerp(0.3, 0.08, v) * Math.min(1, u * 6) : 0; o.set(0.1 * Math.sin(v * 7) * (1 - v), hill(0, z) + ER + hop, z); return [v * 2.6 / ER * 0.9 + 5 * d, 1.1 + 0.4 * Math.sin(v * 9)];
  };
  return {
    scene: S, camera: cam,
    update(t, H) {
      let i = 0; while (i < k - 1 && t > times[i + 1] - 2.36) i++;
      const e = eggs[i], T0 = e.T0, a = t - T0, d = e.d, hit = peak(t, times, -0.02, 0.35);
      rig(cam, t, { shake: H.shake + 0.09 * hit + 0.05 * bell(seg(t, MR, MR + 0.7)) + 0.012 * (a > -2.3 && a < REL ? 1 : 0), hand: 0.03 });
      // --- 迅猛龍與媽媽 ---
      if (t < G0) {   // 開場：躡手躡腳偷蛋
        const g1 = G0 - 0.95, sn = seg(t, 0, g1), grab = smooth(seg(t, g1 - 0.1, g1 + 0.12)), turn = smooth(seg(t, g1 + 0.22, g1 + 0.5));
        place(r1, lerp(-2.5, -3.32, sn), lerp(-2.4, -2.62, sn), lerp(-2.0, 1.35, turn)); if (t < g1) A1.pose('Sneak', sn * 1.33 * 1.15); else A1.blend([['Sneak', 1.53, 1 - grab, true], ['RunCarry', (t - g1) * 0.12, grab, true]]);
        place(r2, -1.35, -2.1, lerp(-1.4, 1.2, smooth(seg(t, g1 + 0.3, g1 + 0.6)))); A2.pose('Idle', t * 1.3);
        place(mg, -8.1, MZ - 0.3, lerp(-1.9, 1.45, smooth(seg(t, g1 + 0.1, g1 + 0.7)))); mom?.pose(t < g1 + 0.7 ? 'TRex_Idle' : 'TRex_Attack', t < g1 + 0.7 ? t : (t - g1 - 0.7) * 1.4, t < g1 + 0.7);
        hehe(t < g1 + 0.2 ? t : -1, 0.55, -2.55, TOP + 1.55, -2.2, cam); alert(t, g1 + 0.35, -5.35, TOP + 2.75, MZ + 0.4, cam);
      } else if (t < E0) {
        hehe(-1, 0, 0, 0, 0, cam); alert(-1, 0, 0, 0, 0, cam); const xr = XL(d) + d * VR * (Math.min(a, REL) - REL), fl = Math.max(0, a - 0.05), xf = d * VR * 1.1 * fl;
        place(r1, xr + xf, RZ, d * PI / 2); if (a < REL) A1.pose('RunCarry', (a - REL) / 0.53 * 0.53 * (VR / 4.4)); else if (a < 0.05) A1.pose('Startle', a - REL, false); else A1.pose('Run', fl * 1.1);
        const x2 = XL(d) + d * VR * (a - REL) * (a < REL ? 1 : 1.05) + d * 1.9; place(r2, x2, RZ - 0.35, d * PI / 2); A2.pose('Run', t * 1.05 + 0.2);
        const lun = smooth(seg(a, REL - 0.28, REL - 0.02)), xm = xr - d * lerp(3.7, 3.15, lun) + d * 4.6 * Math.max(0, a - 0.1); place(mg, xm, MZ, d * PI / 2 - d * 0.1); if (mom) { if (a < REL - 0.4) mom.pose('TRex_Run', t * 0.62); else if (a < 0.1) mom.blend([['TRex_Run', t * 0.62, 1 - smooth(seg(a, REL - 0.4, REL - 0.25)), true], ['TRex_Attack', Math.max(0, a - REL + 0.42) * 1.5, smooth(seg(a, REL - 0.4, REL - 0.25)), false]]); else mom.pose('TRex_Run', t * 0.62); }
      } else {   // 結尾：小偷回頭想撿便宜，小暴龍一吼、媽媽一吼
        const fl = seg(t, FLEE, FLEE + 1.3), in1 = ease.out(seg(t, E0 - 0.1, E0 + 0.5)); place(r1, lerp(-0.8, -9, fl), lerp(-2.3, -0.35, in1) - 2.0 * fl, lerp(0.25, -1.4, seg(fl, 0, 0.1))); place(r2, lerp(0.75, 9, fl), lerp(-2.6, -0.75, in1) - 1.8 * fl, lerp(-0.2, 1.4, seg(fl, 0, 0.1)));
        for (const [A, o] of [[A1, 0], [A2, 0.13]]) { if (t < ROAR + 0.12 + o) A.pose(in1 < 1 ? 'Sneak' : 'Idle', t * 1.2 + o); else if (t < MR + 0.1) A.pose('Startle', (t - ROAR - 0.12 - o) * 1.1, false); else if (t < FLEE) A.pose('Cower', t); else A.pose('Run', t * 1.3 + o); }
        const mi = ease.out(seg(t, ROAR + 0.1, MR)); place(mg, lerp(-3.2, -0.6, mi), lerp(-6.6, -3.9, mi), lerp(0.7, 0.18, mi)); mom?.pose(t < MR ? 'TRex_Walk' : 'TRex_Attack', t < MR ? t * 1.5 : (t - MR) * 0.9, t < MR);
        eek(t, MR + 0.25, 1.35, 2.0, -0.5, cam);
      }
      mg.visible = !(t > E0 && t < ROAR + 0.1);
      // --- 蛋 ---
      inNest.forEach((g, j) => { const T = eggs[j].T0; g.visible = j === 0 ? t < G0 - 0.88 : t < T - 2.4; });
      eggs.forEach((q, j) => {
        const b = t - q.T0, held = j === i && b < REL && (j > 0 || t > G0 - 0.9); q.g.visible = (held || (b >= REL && b < 0)); q.lowP.visible = q.capP.visible = b >= 0; q.b.visible = q.h.visible = b >= 0;
        if (held || b < REL + 0.1) { r1.updateMatrixWorld(true); if (wl && wr) { wl.getWorldPosition(pa); wr.getWorldPosition(pb); hv.addVectors(pa, pb).multiplyScalar(0.5); } else hv.set(r1.position.x, r1.position.y + 0.6, r1.position.z); }
        if (q.g.visible) { let rx = 0, rz = 0.35; if (held) ep.copy(hv); else { [rx, rz] = eggAt(q, t, ep); if (b < REL + 0.1) ep.lerp(hv, 1 - seg(b, REL, REL + 0.1)); } q.g.position.copy(ep); q.g.rotation.set(rx, held ? r1.rotation.y : 0, rz, 'YXZ'); q.glowM.opacity = 0.95 * smooth(seg(b, -0.42, -0.1)); }
        if (b >= 0) {
          // 蛋殼往兩邊飛、落地晃兩下
          for (const [g, s, y0] of [[q.lowP, -1, 0.12], [q.capP, 1, 0.1]]) { const u = Math.min(b, 0.62); g.position.set(s * (0.12 + 1.15 * u), Math.max(y0, 0.35 + 2.4 * u - 5.2 * u * u), 1.12 + 0.35 * u * (s + 0.4)); g.rotation.set(s * 1.2 * seg(b, 0, 0.62), 0, -s * (5.4 * seg(b, 0, 0.62) + 0.25 * Math.sin((b - 0.62) * 14) * Math.exp(-4 * Math.max(0, b - 0.62)) * (b > 0.62 ? 1 : 0))); g.visible = j === i || b < 1; }
          const [sx, sz] = slot(j), pk = ease.inOut(seg(b, 0.82, 1.25)), pop = ease.outBack(seg(b, 0, 0.42), 2); q.b.position.set(lerp(0, sx, pk), lerp(lerp(0.4, 1.0, pop) + 0.03 * Math.sin(b * 3), 0.43, pk) + 0.45 * bell(pk) * (pk < 1 ? 1 : 0), lerp(1.2, sz, pk)); q.b.scale.setScalar(Math.max(0.01, pop) * lerp(1.12, 0.95, pk)); q.b.rotation.y = settleSpin(t, q.T0, 1.5); q.h.position.copy(q.b.position); q.h.position.z -= 0.14; q.h.material.opacity = 0.18 + 0.65 * (1 - seg(b, 0, 0.7));
        }
      });
      // 小暴龍：最後一顆蛋裡跳出來的
      const c = t - last; bg.visible = !!baby && c > 0; if (bg.visible) { const j = ease.outBack(seg(c, 0.05, 0.4), 1.6); bg.position.set(0.02, 0.02 + 0.35 * bell(seg(c, 0.05, 0.5)), 0.98); bg.scale.setScalar(Math.max(0.02, j)); bg.rotation.y = lerp(0.2, 2.75, smooth(seg(t, E0 - 0.15, E0 + 0.15))) + (t > FLEE ? -2.5 * smooth(seg(t, FLEE + 0.1, FLEE + 0.45)) : 0); baby.pose(t > ROAR - 0.05 && t < ROAR + 1.1 ? 'TRex_Attack' : 'TRex_Idle', t > ROAR - 0.05 && t < ROAR + 1.1 ? (t - ROAR + 0.05) * 1.3 : t * 1.4, !(t > ROAR - 0.05 && t < ROAR + 1.1)); }
      tiny(t < MR ? t : -1, ROAR, 0.55, 1.12, 1.1, cam); if (t < E0) eek(-1, 0, 0, 0, 0, cam);
      ring.position.set(0, 0.5, 1.2); ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, T0, 2.4, 0.45); ring2.position.set(-0.4, TOP + 2.0, -1.6); ring2.quaternion.copy(cam.quaternion); ring2.userData.anim(t, MR + 0.15, 5.5, 0.6);
      palms.forEach((q, j) => { q.rotation.z = 0.05 * Math.sin(t * 0.9 + j) + 0.08 * bell(seg(t, MR, MR + 0.9)); }); sp.update(t); dust.update(t); bits.update(t); conf.update(t); vSmoke.update(t);
      const cf = cutFx(t, cuts), run = a > -2.3 && a < REL && t > G0 ? 1 : 0; return { flash: Math.max(cf.flash, 0.3 * peak(t, times, -0.02, 0.18)), zoom: cf.zoom + 0.05 * bell(seg(t, MR, MR + 0.4)), bloom: 0.8, exposure: 1.0, vignette: 0.5 + 0.15 * run, sat: 1.15, ca: 0.004 * hit + 0.002 * run };
    }
  };
}

export const SCENES = { dinoegg: X => (X.v === 1 && hasModel('grex') ? peekaboo : X.v === 2 && hasModel('grex') && hasModel('raptorrig') ? heist : OLD.dinoegg)(X) };
