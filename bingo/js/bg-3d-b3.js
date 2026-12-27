/* 賓果連線 — 3D 開獎動畫（十一）：鬥牛場的兩種新演出（0 西班牙鬥牛維持 bg-3d-a1.js 原本的演法）
   1 暴龍追逐：鬥牛士被暴龍追著繞場跑，暴龍收不住腳，一面一面撞穿木板牆，寫著號碼的木板飛到鏡頭前
   2 牛仔套牛：牛仔甩繩圈套住蠻牛，被拖著滑行，牛撞進木桶堆，號碼球彈出來；最後牛仔被自己的繩子捆成一圈
   模型沒載到時，改用 bg-3d-a1.js 原本的鬥牛。 */
import { THREE } from './bg-3d.js?v=bg26';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, rbox, cyl, lathe, mesh, group, canvasTex, label, ball, faceNumber, halo, shockRing, Particles, Debris, Confetti, cutFx, NUM_FONT, ZH_FONT } from './bg-3d-kit.js?v=bg26';
import { hasModel } from './bg-3d-models.js?v=bg26';
import { Tube } from './bg-3d-parts.js?v=bg26';
import { cast, cam0, shot, rigOf, shadowAll, settleSpin, planks, TAU, V3 } from './bg-3d-cast.js?v=bg26';
import { SCENES as OLD, bullring } from './bg-3d-a1.js?v=bg26';

const PI = Math.PI;
const say = (S, text, bd, fg, w, size = 120) => { const s = label(text, { w: 512, h: 256, bg: '#ffffff', border: bd, bw: 14, radius: 120, fg, font: ZH_FONT, size, width: w, emit: 1.05 }); S.add(s); return (t, t0, x, y, z, cam) => { s.visible = t > t0; if (!s.visible) return; s.position.set(x, y, z); s.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, t0, t0 + 0.3), 2.5))); s.quaternion.copy(cam.quaternion); }; };
const dizzy = S => { const st = [0, 1, 2, 3].map(() => { const s = label('★', { w: 128, h: 128, fg: '#ffe14d', size: 110, width: 0.32, emit: 2 }); S.add(s); return s; }); return (on, t, x, y, z, r, cam) => st.forEach((s, j) => { s.visible = on; const a = t * 4 + j * TAU / 4; s.position.set(x + Math.cos(a) * r, y + 0.05 * Math.sin(t * 5 + j), z + Math.sin(a) * r); s.quaternion.copy(cam.quaternion); }); };
/* 速率由 0 平滑升到 1 的積分：a～b 之間加速，之後等速 */
const ramp = (d, a, b) => { if (d <= a) return 0; const L = b - a; if (d >= b) return L / 2 + d - b; const x = (d - a) / L; return L * (x ** 3 - x ** 4 / 2); };

/* ======================================================================
   1. 暴龍追逐
   ====================================================================== */
function chase(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'chase'), last = times[k - 1], ring = bullring(1, R), S = ring.S;
  const W = 1.447, WS = 0.7, LEAD = 0.92, RR = 4.2, RW = 5.8, t0 = 1.75, stop = last + 1.35;
  // 慢動作的時間量：每一面牆 T0-0.28～T0+1.05
  const slowT = t => times.reduce((a, h) => a + ramp(t - h, -0.26, 0.02) - ramp(t - h, 0.78, 1.05), 0), tw = t => t - 0.7 * slowT(t);
  const go = t => W * (ramp(t, t0, t0 + 0.4) - ramp(t, stop, stop + 0.5)) - (W - WS) * slowT(t), TH0 = -go(times[0]) + LEAD - 0.3;
  const thM = t => TH0 + go(t), gapT = t => LEAD + 0.75 * (1 - smooth(seg(t, 1.2, 3.2))) - 0.18 * Math.sin(Math.max(0, t - 3) * 1.7) * seg(t, 3, 4), thT = t => thM(t) - gapT(t) - 0.12 * smooth(seg(t, stop, stop + 0.6));
  const near = (t, a, b, c, d) => Math.max(0, ...times.map(h => smooth(seg(t, h + a, h + b)) * (1 - smooth(seg(t, h + c, h + d)))));
  const rT = t => RR + (RW - RR) * near(t, -1.0, -0.2, 0.9, 1.7), rM = t => RR - 0.1 - 0.75 * near(t, -1.35, -0.75, -0.35, 0.4) + 0.12 * Math.sin(t * 2.3);
  // 木板牆：中央五片木板，兩側粗柱；前面畫靶心與問號（號碼只在撞飛之後才出現）
  const plankM = mat('#ffffff', { map: planks(['#b0793f', '#a06a34', '#bb8548', '#96612e'], 5), r: 0.75 }), postM = mat('#8a1a24', { r: 0.6, cc: 0.3 }), capM = metal('#e0b04a', 0.3);
  const target = canvasTex(512, 512, (g, w) => { const c = w / 2; for (const [r, col] of [[250, '#f8f0e0'], [205, '#c8142a'], [150, '#f8f0e0'], [98, '#c8142a']]) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); } g.fillStyle = '#ffffff'; g.font = `900 150px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', c, c + 8); });
  const signTex = n => canvasTex(1024, 768, (g, w, h) => {
    const cols = ['#c08a4c', '#b07a3e', '#c8945a', '#a87238']; for (let i = 0; i < 4; i++) { const y = i * h / 4; g.fillStyle = cols[i]; g.fillRect(0, y, w, h / 4); g.fillStyle = 'rgba(50,20,0,.45)'; g.fillRect(0, y + h / 4 - 6, w, 6); for (let j = 0; j < 16; j++) { g.strokeStyle = `rgba(70,35,5,${0.08 + R() * 0.16})`; g.lineWidth = 2 + R() * 3; const q = y + R() * h / 4; g.beginPath(); g.moveTo(0, q); g.bezierCurveTo(w * 0.3, q + R.range(-12, 12), w * 0.6, q + R.range(-12, 12), w, q); g.stroke(); } }
    // 破掉的鋸齒邊
    g.globalCompositeOperation = 'destination-out'; for (const s of [0, 1]) { g.beginPath(); g.moveTo(s * w, 0); for (let i = 0; i <= 16; i++) g.lineTo(s ? w - 10 - R() * 74 : 10 + R() * 74, i * h / 16); g.lineTo(s * w, h); g.fill(); } g.globalCompositeOperation = 'source-over';
    const str = String(n); g.font = `900 ${str.length > 2 ? 430 : 600}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 60; g.strokeStyle = '#5a0410'; g.strokeText(str, w / 2, h / 2 + 24); g.lineWidth = 26; g.strokeStyle = '#ffe9a8'; g.strokeText(str, w / 2, h / 2 + 24); g.fillStyle = '#e0142e'; g.fillText(str, w / 2, h / 2 + 24);
  });
  const walls = times.map((T, i) => {
    const a = thT(T) + 0.31, g = group(S, Math.cos(a) * RW, 0, Math.sin(a) * RW); g.rotation.y = -a;
    for (const s of [-1, 1]) { mesh(rbox(0.16, 2.0, 0.18, 0.03), postM, s * 0.98, 1.0, 0, g); mesh(rbox(0.22, 0.07, 0.24, 0.02), capM, s * 0.98, 2.02, 0, g); mesh(rbox(0.09, 1.1, 0.09, 0.02), postM, s * 0.98, 0.5, -0.34, g).rotation.x = 0.6; }
    const mid = group(g); for (let j = 0; j < 6; j++) mesh(rbox(0.29, 1.78, 0.07, 0.015), plankM, (j - 2.5) * 0.302, 0.92, 0, mid); for (const y of [0.35, 1.5]) mesh(rbox(1.86, 0.12, 0.05, 0.01), plankM, 0, y, -0.06, mid);
    const tg = mesh(new THREE.CircleGeometry(0.56, 48), mat('#ffffff', { map: target, r: 0.6 }), 0, 1.0, 0.041, mid, false); tg.receiveShadow = true; shadowAll(g);
    const sign = mesh(new THREE.PlaneGeometry(1, 0.75), new THREE.MeshStandardMaterial({ map: signTex(nums[i]), roughness: 0.6, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0.12, depthTest: false }), 0, 0, 0, S); sign.renderOrder = 9;   // 號碼木板永遠畫在最前面，不會被跑過鏡頭前的人擋住
    const n = [-Math.sin(a), Math.cos(a)], at = (x, y, z) => [Math.cos(a) * (RW + x) + n[0] * z, y, Math.sin(a) * (RW + x) + n[1] * z];
    return { a, g, mid, sign, n, at, T };
  });
  const items = [], big = [];
  walls.forEach(w => { const u = tw(w.T - 0.08); for (let j = 0; j < 46; j++) { const x = R.range(-0.85, 0.85), y = R.range(0.15, 1.8), f = R.range(2, 7.5), sd = x * R.range(1.5, 4); (j < 14 ? big : items).push({ p: w.at(x, y, 0), v: [w.n[0] * f + Math.cos(w.a) * sd, R.range(1, 5), w.n[1] * f + Math.sin(w.a) * sd], t0: u, spin: [R.range(-9, 9), R.range(-9, 9), R.range(-9, 9)], floor: 0.04, bounce: 0.35, s: R.range(0.6, 1.3), color: R.pick(['#c08a4c', '#a87238', '#8a5a2a', '#d8a868']) }); } });
  const chips = new Debris(rbox(0.05, 0.28, 0.04, 0.008), mat('#ffffff', { r: 0.8 }), items), slats = new Debris(rbox(0.2, 0.78, 0.055, 0.012), mat('#ffffff', { r: 0.8 }), big); S.add(chips.mesh, slats.mesh);
  const dust = new Particles(1600, { shape: 'smoke', add: false, drag: 1.5, grow: 2.4, gravity: [0, 0.25, 0], opacity: 0.42 }), sp = new Particles(700, { shape: 'spark', gravity: [0, -4, 0], drag: 1.2 });
  walls.forEach(w => { const u = tw(w.T - 0.08); dust.burst({ t: u, n: 16, at: w.at(0, 0.4, 0), r: 0.7, dir: [w.n[0], 0.4, w.n[1]], cone: 0.9, speed: [0.8, 4], life: [0.6, 1.3], size: [0.3, 0.7], colors: ['#f0d8b0', '#d8b888', '#c8a070'], k: 1, R }); sp.burst({ t: u, n: 90, at: w.at(0, 1.1, 0.1), r: 0.4, dir: [w.n[0], 0.3, w.n[1]], cone: 1, speed: [3, 9], life: [0.3, 0.7], size: [0.04, 0.08], colors: ['#ffffff', '#ffe28a', '#ff9a4a'], k: 3, R }); });
  const steps = Math.floor((stop + 0.4 - t0) / 0.11); for (let j = 0; j < steps; j++) { const q = t0 + j * 0.11; if (times.some(h => q > h - 0.1 && q < h + 0.95) && j % 3) continue; const a = thT(q), r = rT(q), b = thM(q); dust.burst({ t: tw(q), n: 6, at: [Math.cos(a) * r, 0.08, Math.sin(a) * r], r: 0.45, flatY: 0.05, dir: [Math.sin(a), 0.6, -Math.cos(a)], cone: 0.8, speed: [0.4, 1.8], life: [0.5, 1.0], size: [0.25, 0.55], colors: ['#f0d8b0', '#d8b888'], k: 1, R }); dust.burst({ t: tw(q), n: 2, at: [Math.cos(b) * rM(q), 0.05, Math.sin(b) * rM(q)], r: 0.15, flatY: 0.05, dir: [0, 1, 0], cone: 1.2, speed: [0.2, 0.8], life: [0.4, 0.7], size: [0.14, 0.3], colors: ['#f0d8b0'], k: 1, R }); }
  const aE = thT(dur), xE = Math.cos(aE) * rT(dur), zE = Math.sin(aE) * rT(dur), tFall = stop + 0.75; dust.burst({ t: tw(tFall + 0.5), n: 70, at: [xE, 0.1, zE], r: 1.1, flatY: 0.05, dir: [0, 0.5, 0], cone: 1.4, speed: [0.6, 2.4], life: [0.7, 1.4], size: [0.35, 0.8], colors: ['#f0d8b0', '#d8b888'], k: 1, R });
  dust.done(); sp.done(); S.add(dust.points, sp.points);
  const M = cast('matador', { height: 1.9 }), D = cast('grex', { length: 3.6 }); S.add(M.root, D.root);
  const oh = say(S, '救命啊！', '#e0503a', '#c02a1a', 1.0, 100), ole = say(S, 'Olé!', '#e0a020', '#c02a1a', 1.05, 150), stars = dizzy(S), conf = new Confetti(220, { t0: last + 1.9, seed: 5, center: [Math.cos(aE) * 3, 3.6, Math.sin(aE) * 3] }); S.add(conf.mesh);
  // 鏡頭：開場正面 → 每一面牆前方迎著看 → 兩面牆之間在場中央跟著轉
  const cam = cam0(), keys = Object.assign([], { soft: 0.22 }), P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const a0 = thM(0); shot(keys, 0, 1.75, P(a0 + 0.72, 4.5, 1.25), P(a0 - 0.18, 4.4, 1.25), P(a0 + 0.95, 4.9, 1.15), P(a0 - 0.2, 4.4, 1.2), 44, 42, 'inOut');
  const follow = (a, b) => { if (b - a < 0.3) return; for (let q = a, f = 1; ; q += 0.12) { const e = Math.min(q, b), m = (thM(e) + thT(e)) / 2 + 0.12; keys.push({ t: e, p: P(m + 0.55, 0.9, 1.35), l: P(m, 4.4, 0.95), fov: 48, e: 'lin', cut: !!f && keys.length > 0 }); f = 0; if (e >= b) break; } };
  walls.forEach((w, i) => {
    const T = w.T, A = i ? times[i - 1] + 1.0 : 1.75; follow(A, T - 1.15);
    shot(keys, T - 1.15, T + 1.0, P(w.a + 0.86, 6.3, 1.25), P(w.a + 0.02, 5.0, 1.1), P(w.a + 0.8, 6.05, 1.05), P(w.a + 0.08, 4.55, 1.12), 45, 43, 'lin');
  });
  follow(last + 1.0, stop + 0.3);
  const aM = thM(dur), eM = (aM + aE) / 2 + 0.03, eL = P(eM, 4.2, 1.0); shot(keys, stop + 0.3, dur + 0.4, P(eM + 0.25, -1.5, 1.7), eL, P(eM + 0.1, -0.9, 1.4), eL, 46, 44, 'out');
  // 兩個角色各自跑過的實際路程（每 1/60 秒累加），腳步照路程走就不會滑
  const walked = (th, r) => { const L = [0]; let x = Math.cos(th(0)) * r(0), z = Math.sin(th(0)) * r(0); for (let i = 1; i <= (dur + 1) * 60; i++) { const a = th(i / 60), q = r(i / 60), x1 = Math.cos(a) * q, z1 = Math.sin(a) * q; L.push(L[i - 1] + Math.hypot(x1 - x, z1 - z)); x = x1; z = z1; } return L; }, far = (L, t) => { const i = Math.min(L.length - 2, Math.max(0, Math.floor(t * 60))); return lerp(L[i], L[i + 1], Math.min(1, Math.max(0, t * 60 - i))); }, pT = walked(thT, rT), pM = walked(thM, rM);
  const { rig, cuts } = rigOf(keys), v = V3(), f = V3(), up = V3(0, 1, 0), rt = V3();
  return {
    scene: S, camera: cam,
    update(t, H) {
      const boom = Math.max(0, ...times.map(h => bell(seg(t, h - 0.1, h + 0.3)))), run = smooth(seg(t, t0, t0 + 0.3)) * (1 - smooth(seg(t, stop + 0.1, stop + 0.45)));
      rig(cam, t, { shake: H.shake + 0.14 * boom + 0.018 * run, hand: 0.03 });
      ring.tick(t, 0.35 + 0.65 * Math.max(boom, seg(t, stop, stop + 1)));
      const w1 = tw(t), aT = thT(t), aB = thM(t), rt2 = rT(t), rm = rM(t);
      // 動作的快慢跟著實際跑的距離走，慢動作時腳步也跟著慢
      const turnEnd = smooth(seg(t, stop + 0.35, stop + 0.8));
      M.at(Math.cos(aB) * rm, 0, Math.sin(aB) * rm, lerp(-aB + (t < t0 ? lerp(-0.1, 0, seg(t, 1.3, t0)) : 0), -aB - 1.35, turnEnd));
      const dM = far(pM, t) / 7.4;   // 動作本身每秒跑 7.4 公尺
      if (t < t0 + 0.2) M.act(t, [[-1, 'Celebrate', true, 0.8], [1.15, 'Idle'], [t0, 'Running', true, 1]], 0.18); else if (t < stop + 0.35) M.pose('Running', dM + 0.2); else M.act(t, [[0, 'Running', true, 0.2], [stop + 0.35, 'Idle', true, 1.4], [stop + 1.05, 'Celebrate', true, 0.9]], 0.25);
      D.at(Math.cos(aT) * rt2, 0, Math.sin(aT) * rt2, -aT - 0.25 * near(t, -0.9, -0.5, -0.4, -0.1) + 0.25 * near(t, 0.9, 1.2, 1.3, 1.7));
      const dT = far(pT, t) / (0.8 * 3.6);   // 奔跑一圈（兩步）前進身長的 0.8 倍
      if (t < t0) D.act(t, [[-1, 'TRex_Idle', true], [0.55, 'TRex_Attack', false, 1.5], [t0 - 0.05, 'TRex_Sprint', true, 1]], 0.2); else if (t < stop + 0.35) D.pose('TRex_Sprint', dT * D.dur('TRex_Sprint')); else D.act(t, [[0, 'TRex_Sprint', true, 0.2], [stop + 0.35, 'TRex_Idle', true, 2.2], [tFall, 'TRex_Death', false, 1.5]], 0.25);
      walls.forEach((w, i) => {
        const T = w.T, a = t - T, br = t >= T - 0.08, tr = seg(t, T - 0.75, T - 0.1); w.mid.visible = !br; w.g.rotation.z = br ? 0.05 * Math.sin((t - T) * 30) * Math.exp(-Math.max(0, a) * 5) : 0.012 * tr * Math.sin(t * 55);
        w.sign.visible = a >= -0.02 && a < 1.0; if (!w.sign.visible) return;
        // 號碼木板：翻一圈飛到鏡頭前停住，最後往下掉
        cam.getWorldDirection(f); rt.crossVectors(f, up).normalize(); const u = ease.out(seg(a, -0.02, 0.3)), s0 = w.at(0, 1.05, 0.1), dn = ease.in(seg(a, 0.82, 1.0)), wob = Math.sin(a * 3) * 0.05;
        v.copy(cam.position).addScaledVector(f, 1.75).addScaledVector(rt, -0.62).addScaledVector(up, 0.17 - dn * 1.4);
        w.sign.position.set(lerp(s0[0], v.x, u), lerp(s0[1], v.y, u), lerp(s0[2], v.z, u)); w.sign.quaternion.copy(cam.quaternion); w.sign.rotateY((1 - u) * -TAU + wob * 2); w.sign.rotateZ(-0.09 + (1 - u) * 1.2 + wob + dn * 0.6); w.sign.scale.setScalar(lerp(1.0, 0.86, u));
      });
      chips.update(w1); slats.update(w1); dust.update(w1); sp.update(w1); conf.update(t);
      const hx = Math.cos(aB) * rm, hz = Math.sin(aB) * rm; oh(t < stop + 0.2 && t > times[0] - 1.5 && t < times[0] - 1.1 ? t : t > t0 + 0.15 && t < times[0] - 1.2 ? t : -9, t0 + 0.15, hx, 2.35, hz, cam);
      ole(t, stop + 1.05, hx * 0.97 + Math.sin(aB) * 1.0, 2.0, hz * 0.97 - Math.cos(aB) * 1.0, cam);
      const hd = D.A.model.getObjectByName('head'); D.root.updateMatrixWorld(true); hd.getWorldPosition(v); stars(t > tFall + 0.7, t, v.x, v.y + 0.55, v.z, 0.42, cam);
      const slow = near(t, -0.2, 0, 0.75, 1.0), cf = cutFx(t, cuts);
      return { flash: Math.max(cf.flash, 0.3 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.1, h + 0.1))))), zoom: Math.max(cf.zoom, 0.16 * boom), bloom: 0.55, exposure: 1.0, vignette: 0.45 + 0.35 * slow, sat: 1.06 + 0.1 * slow, ca: 0.006 * slow };
    }
  };
}

/* ======================================================================
   2. 牛仔套牛
   ====================================================================== */
function barrel(woodM, hoop) {
  const g = new THREE.Group(); mesh(lathe([[0.001, 0], [0.27, 0], [0.32, 0.18], [0.345, 0.42], [0.32, 0.66], [0.27, 0.84], [0.25, 0.84], [0.25, 0.8], [0.001, 0.8]], 28), woodM, 0, -0.42, 0, g);
  for (const [y, r] of [[0.08, 0.3], [0.26, 0.334], [0.58, 0.334], [0.76, 0.3]]) { const h = mesh(new THREE.TorusGeometry(r, 0.018, 8, 32), hoop, 0, y - 0.42, 0, g); h.rotation.x = PI / 2; h.scale.z = 1.8; }
  return shadowAll(g);
}
function lasso(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'lasso'), last = times[k - 1], ring = bullring(2, R), S = ring.S, LZ = 0.7, CZ = -0.95;
  const C = cast('farmer', { height: 1.9 }), B = cast('blackbull', { length: 2.6 }); S.add(C.root, B.root);
  // 木桶堆：左右各一堆，輪流被撞開
  const woodM = mat('#ffffff', { map: planks(['#8a5426', '#7a4720', '#96602e'], 10), r: 0.7 }), hoop = metal('#8a8e98', 0.35), SPOT = [[0, 0.42, -0.72], [0, 0.42, 0], [0, 0.42, 0.72], [0, 1.26, -0.36], [0, 1.26, 0.36], [0.72, 0.42, -0.36], [0.72, 0.42, 0.36]], BX = 4.75;
  woodM.map.rotation = PI / 2;
  const rounds = nums.map((n, i) => {
    const dir = i % 2 ? -1 : 1, T = times[i], g = group(S), b = faceNumber(ball(n, 0.42)), h = halo('#ffe9a8', 2.6, 1.3), rg = shockRing('#fff0c0', 2.6); S.add(b, h, rg); rg.position.set(dir * BX, 1.2, LZ + 0.5);
    const bs = SPOT.map(([x, y, z], j) => { const q = barrel(woodM, hoop); g.add(q); return { q, p: [dir * (BX + x), y, LZ + z], v: [dir * R.range(1.5, 5.5), R.range(2.5, 6), z * 5 + R.range(-1.5, 1.5)], s: [R.range(-6, 6), R.range(-6, 6), R.range(-6, 6)] }; });
    return { n, i, dir, T, g, b, h, rg, bs, from: i ? times[i - 1] + 1.0 : -1, to: i + 2 < k ? times[i + 1] + 1.0 : 1e9 };
  });
  const dust = new Particles(2200, { shape: 'smoke', add: false, drag: 1.5, grow: 2.3, gravity: [0, 0.25, 0], opacity: 0.42 }), sp = new Particles(900, { shape: 'star', gravity: [0, -3, 0], drag: 1.2 });
  const COL = ['#f0d0a0', '#d8b080', '#c89a68'];
  // 牛的跑法：T0-2.2 起跑、T0-1.45 掠過牛仔、T0-0.1 撞上木桶
  const herm = (p0, v0, p1, v1, T, u) => { const a = u * u * u, b = u * u; return p0 * (2 * a - 3 * b + 1) + v0 * T * (a - 2 * b + u) + p1 * (3 * b - 2 * a) + v1 * T * (a - b); };
  const bx = d => d < -1.45 ? herm(-5.2, 0, -2.0, 5.2, 0.75, seg(d, -2.2, -1.45)) : d < -0.1 ? herm(-2.0, 5.2, 3.35, 3.6, 1.35, seg(d, -1.45, -0.1)) : 3.35 + 0.5 * ease.out(seg(d, -0.1, 0.25)) - 0.75 * smooth(seg(d, 0.45, 1.0)), cx = d => d < -0.98 ? -2.0 : lerp(-2.0, bx(Math.min(d, 0.25)) - 2.75, smooth(seg(d, -0.98, -0.72)));
  rounds.forEach(({ dir, T }) => {
    for (let j = 0; j < 3; j++) dust.burst({ t: T - 3.0 + j * 0.27, n: 14, at: [dir * -4.4, 0.08, LZ + 0.2], r: 0.15, dir: [-dir, 0.6, 0.2], cone: 0.5, speed: [1, 2.6], life: [0.5, 0.9], size: [0.2, 0.45], colors: COL, k: 1, R });
    for (let d = -2.15; d < -0.1; d += 0.09) dust.burst({ t: T + d, n: 8, at: [dir * (bx(d) - 0.7), 0.08, LZ], r: 0.35, flatY: 0.05, dir: [-dir, 0.6, 0], cone: 0.7, speed: [0.5, 2], life: [0.5, 1.0], size: [0.24, 0.5], colors: COL, k: 1, R });
    for (let d = -0.85; d < -0.05; d += 0.05) dust.burst({ t: T + d, n: 9, at: [dir * (cx(d) + 0.35), 0.06, LZ + 0.05], r: 0.18, flatY: 0.05, dir: [-dir * 0.4, 0.8, 0.5], cone: 0.8, speed: [0.6, 2.4], life: [0.5, 1.0], size: [0.2, 0.46], colors: COL, k: 1, R });
    dust.burst({ t: T - 0.1, n: 90, at: [dir * BX, 0.7, LZ], r: 0.7, dir: [dir * 0.5, 0.6, 0.3], cone: 1.2, speed: [1, 4], life: [0.6, 1.3], size: [0.3, 0.7], colors: COL, k: 1, R });
    sp.burst({ t: T, n: 110, at: [dir * BX, 1.6, LZ + 0.5], r: 0.3, speed: [2, 5], life: [0.6, 1.2], size: [0.06, 0.15], colors: ['#fff1a8', '#ffffff', '#ffb050'], k: 3, R });
  }); dust.done(); sp.done(); S.add(dust.points, sp.points);
  const slats = new Debris(rbox(0.09, 0.62, 0.03, 0.008), mat('#ffffff', { r: 0.8 }), rounds.flatMap(({ dir, T }) => Array.from({ length: 26 }, () => ({ p: [dir * (BX + R.range(-0.3, 0.5)), R.range(0.3, 1.5), LZ + R.range(-0.8, 0.8)], v: [dir * R.range(-1, 5), R.range(1.5, 6), R.range(-3, 4)], t0: T - 0.1, spin: [R.range(-10, 10), R.range(-10, 10), R.range(-10, 10)], floor: 0.03, bounce: 0.35, flat: [PI / 2, 0, R.range(-1, 1)], s: R.range(0.7, 1.2), color: R.pick(['#a06a34', '#8a5426', '#b8844a']) })))); S.add(slats.mesh);
  // 繩子：手 → 繩圈；三種狀態（頭上甩、飛出去、套在牛脖子上）共用同一條管子
  const ropeM = mat('#ffffff', { map: (() => { const t = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#d8b070'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6030'; g.lineWidth = 7; for (let i = -2; i < 5; i++) { g.beginPath(); g.moveTo(0, i * 22); g.lineTo(w, i * 22 + 26); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 60); return t; })(), r: 0.85 }), rope = new Tube(96, 8), rm = mesh(rope.geometry, ropeM, 0, 0, 0, S); rm.frustumCulled = false; rm.castShadow = true;
  const coil = new Tube(150, 8), cm = mesh(coil.geometry, ropeM, 0, 0, 0, S); cm.frustumCulled = false; cm.castShadow = true;
  const yee = say(S, 'Yee-haw!', '#c07a2a', '#8a3a10', 1.5, 105), stars = dizzy(S), conf = new Confetti(180, { t0: last + 1.2, seed: 9, center: [0, 3.8, 1.5] }); S.add(conf.mesh);
  const cam = cam0(), keys = [], d0 = rounds[0].dir, lastD = rounds[k - 1].dir;
  shot(keys, 0, 1.55, [d0 * -2.7, 0.75, 2.6], [d0 * -2.0, 1.75, CZ], [d0 * -1.5, 0.9, 3.1], [d0 * -2.0, 1.75, CZ], 46, 44, 'inOut');
  rounds.forEach(({ dir, T, i }) => {
    const A = i ? times[i - 1] + 1.0 : 1.55; if (!i && T - 2.35 > 1.65) shot(keys, 1.55, T - 2.35, [dir * -3.4, 0.55, 3.4], [dir * -4.9, 0.85, LZ], [dir * -3.6, 0.55, 2.9], [dir * -4.7, 0.85, LZ], 40, 38, 'lin');
    shot(keys, Math.max(A, i ? A : T - 2.35), T - 1.5, [dir * -0.9, 1.3, 5.6], [dir * -3.0, 1.15, 0], [dir * -0.7, 1.35, 5.4], [dir * -2.0, 1.2, 0], 44, 43, 'inOut');
    for (const [d, x, lx, z, fv, e] of [[-1.1, -0.2, -1.1, 5.3, 43, 'lin'], [-0.7, 1.0, 0.6, 5.3, 43, 'lin'], [-0.12, 2.9, 3.1, 5.4, 43, 'lin'], [0.2, 3.5, 4.35, 5.0, 42, 'out'], [1.0, 3.6, 4.55, 4.5, 40, 'out']]) keys.push({ t: T + d, p: [dir * x, d > 0 ? 1.45 : 1.3, z], l: [dir * lx, d > 0 ? 1.45 : 1.15, LZ - 0.1], fov: fv, e });
  });
  const ex = lastD * (cx(0) + 0.1), bxE = ex + lastD * 1.75; shot(keys, last + 1.0, dur + 0.4, [ex + lastD * 1.5, 1.45, LZ + 4.6], [ex + lastD * 0.75, 1.15, LZ], [ex + lastD * 1.0, 1.35, LZ + 3.9], [ex + lastD * 0.7, 1.2, LZ], 42, 40, 'out');
  const { rig, cuts } = rigOf(keys), hand = V3(), neck = V3(), n2 = V3(), Lc = V3(), U = V3(), Q = V3(), bL = V3(), bR = V3(), chest = V3();
  const plan = [[-1, 'Lasso', true, 1]], bplan = [[-1, 'Idle_Headlow']];
  rounds.forEach(({ T }) => { plan.push([T - 2.6, 'Lasso', true, 1.1], [T - 1.63, 'LassoThrow', false, 1], [T - 0.92, 'Drag', true, 1.3], [T + 0.15, 'Idle', true]); bplan.push([T - 3.05, 'Attack_Kick', true, 1.6], [T - 2.22, 'Gallop', true, 1.5], [T - 0.02, 'Idle_Headlow', true]); });
  plan.push([last + 1.0, 'Tied', true, 1]); bplan.push([last + 1.0, 'Idle', true]);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const boom = Math.max(0, ...times.map(h => bell(seg(t, h - 0.1, h + 0.25)))), end = t >= last + 1.0;
      rig(cam, t, { shake: H.shake + 0.13 * boom, hand: 0.03 }); ring.tick(t, 0.35 + 0.65 * Math.max(boom, seg(t, last, last + 1)));
      let i = 0; while (i < k - 1 && t >= times[i] + 1.0) i++;
      const q = rounds[i], { dir, T } = q, d = t - T, x = dir * bx(d);
      // 牛：等待時刨地，衝過去，撞上木桶後搖搖晃晃
      if (end) B.at(bxE, 0, LZ - 0.35, lastD * -0.75); else B.at(x, 0, LZ, dir * PI / 2 + 0.1 * Math.sin(Math.max(0, d) * 9) * Math.exp(-Math.max(0, d) * 2));
      B.act(t, bplan, 0.16);
      const pull = smooth(seg(d, -0.98, -0.72)), sx = end ? ex : dir * cx(d), sz = end ? LZ + 0.1 : lerp(CZ, LZ + 0.02, pull), aim = Math.atan2(x - sx, LZ - sz), ry = end ? lastD * 0.25 : lerp(lerp(dir * -0.9, aim, smooth(seg(d, -1.9, -1.5))), dir * PI / 2, pull);
      C.at(sx, 0, sz, ry).act(t, plan, 0.14);
      // 繩圈
      const grip = C.A.model.getObjectByName('GripR'), gl = C.A.model.getObjectByName('GripL'); C.root.updateMatrixWorld(true); B.root.updateMatrixWorld(true); grip.getWorldPosition(hand); B.A.model.getObjectByName('Neck2').getWorldPosition(neck); B.A.model.getObjectByName('Head').getWorldPosition(n2);
      if (pull > 0 && !end) { gl.getWorldPosition(U); hand.lerp(U, 0.5); }
      const rel = seg(d, -1.3, -1.12), caught = d >= -1.12 && d < 0.9, spin = t * TAU / 0.5;
      const r = caught ? lerp(0.62, 0.36, seg(d, -1.12, -0.95)) : lerp(0.52, 0.62, rel), tilt = caught ? 1 : smooth(rel);
      Lc.set(hand.x * 0.75 + sx * 0.25, hand.y + 0.32, hand.z * 0.75 + sz * 0.25); Q.copy(neck).lerp(n2, 0.35); if (caught) Lc.copy(Q); else if (rel > 0) { Lc.lerp(Q, rel); Lc.y += 0.45 * bell(rel); }
      const fx = Math.sin(B.root.rotation.y), fz = Math.cos(B.root.rotation.y);   // 牛的朝向：套住後，繩圈所在的平面和牛的脖子垂直
      const circ = (a, o) => { const c = Math.cos(a) * r, s = Math.sin(a) * r, y0 = 0.1 * Math.sin(a * 1 + spin) * (1 - tilt); return o.set(Lc.x + lerp(c, -fz * c * 0.72, tilt) + fx * 0.12 * tilt * Math.sin(a), Lc.y + lerp(y0, s, tilt), Lc.z + lerp(s, fx * c * 0.72, tilt) + fz * 0.12 * tilt * Math.sin(a)); };
      const a0 = caught ? PI / 2 : lerp(spin, Math.round(spin / TAU) * TAU + PI / 2, rel), taut = seg(d, -1.0, -0.86) * (1 - seg(d, -0.05, 0.3)), sag = lerp(caught ? 0.5 : 0.12, 0, taut), hum = 0.03 * taut * Math.sin(t * 90);
      rm.visible = !end && d < 0.95; if (rm.visible) { circ(a0, bL); rope.update((u, o) => { if (u < 0.42) { const w = u / 0.42; o.copy(hand).lerp(bL, w); o.y -= sag * bell(w); o.y += hum * bell(w); if (o.y < 0.03) o.y = 0.03; } else circ(a0 + (u - 0.42) / 0.58 * TAU, o); }, () => 0.02); }
      // 收尾：牛仔被繩子捆了好幾圈，另一頭還套在牛脖子上
      cm.visible = end; if (end) { const cb = C.A.model.getObjectByName('Chest'), sb = C.A.model.getObjectByName('Spine'); cb.getWorldPosition(chest); sb.getWorldPosition(bR); const g = seg(t, last + 1.0, last + 1.35), yb = bR.y - 0.1, yt = chest.y + 0.12; coil.update((u, o) => { if (u < 0.7) { const w = u / 0.7, a = w * TAU * 5; o.set(lerp(bR.x, chest.x, w) + Math.cos(a) * 0.345, lerp(yb, yt, w), lerp(bR.z, chest.z, w) + Math.sin(a) * 0.3); } else if (u < 0.86) { const w = (u - 0.7) / 0.16; o.set(chest.x + 0.345, yt, chest.z); bL.set(neck.x - fz * 0.0, neck.y + 0.34, neck.z); o.lerp(bL, w); o.y -= 0.35 * bell(w); } else { const a = PI / 2 + (u - 0.86) / 0.14 * TAU, c = Math.cos(a) * 0.32, s = Math.sin(a) * 0.36; o.set(neck.x - fz * c, neck.y + s, neck.z + fx * c); } }, () => 0.021 * (0.6 + 0.4 * g)); }
      rounds.forEach(z => {
        const a = t - (z.T - 0.1); z.g.visible = t >= z.from - 0.001 && t < z.to; z.bs.forEach(o => {
          if (a <= 0) { o.q.position.set(...o.p); o.q.rotation.set(0, 0, 0); return; }
          const G = 10, fl = 0.35; let [px, y, pz] = o.p, [vx, vy, vz] = o.v; const th = (vy + Math.sqrt(vy * vy + 2 * G * (y - fl))) / G, u = Math.min(a, th), roll = Math.max(0, a - th), rr = 1.2 * (1 - Math.exp(-roll * 1.6));
          px += vx * u + vx * 0.35 * rr; pz += vz * u + vz * 0.35 * rr; y += vy * u - G * u * u / 2; if (roll > 0) y = fl + 0.25 * Math.abs(Math.sin(roll * 6)) * Math.exp(-roll * 5); const lim = 8.2, rad = Math.hypot(px, pz); if (rad > lim) { px *= lim / rad; pz *= lim / rad; }
          const lie = smooth(seg(a, th * 0.6, th)); o.q.position.set(px, y, pz); o.q.rotation.set(lerp(o.s[0] * a, PI / 2, lie), lerp(o.s[1] * a, o.s[1] * th * 0.6, lie), lerp(o.s[2] * a, o.s[2] + rr * 3, lie), 'YXZ');
        });
        const p = t - z.T, on = p >= -0.01 && t < z.T + 1.0 + (z.i === k - 1 ? 0 : 0); z.b.visible = z.h.visible = on; if (on) { const y = lerp(0.8, 1.72, ease.outBack(seg(p, 0, 0.4), 2.2)) + 0.04 * Math.sin(p * 4); z.b.position.set(z.dir * (BX - 0.05), y, LZ + lerp(0.2, 1.15, ease.out(seg(p, 0, 0.35)))); z.b.scale.setScalar(Math.min(1, 0.5 + p * 5)); z.b.rotation.y = settleSpin(t, z.T); z.h.position.set(z.b.position.x, y, z.b.position.z - 0.35); z.h.material.opacity = 0.25 + 0.6 * (1 - seg(p, 0, 0.6)); }
        z.rg.userData.anim(t, z.T - 0.08, 5, 0.6); z.rg.quaternion.copy(cam.quaternion);
      });
      slats.update(t); dust.update(t); sp.update(t); conf.update(t);
      stars(!end && d > 0.1, t, n2.x, n2.y + 0.55, n2.z, 0.4, cam); yee(t, last + 1.35, ex + lastD * 1.0, 2.05, LZ + 0.2, cam);
      const cf = cutFx(t, cuts), rush = smooth(seg(d, -1.0, -0.8)) * (1 - smooth(seg(d, -0.15, 0)));
      return { flash: Math.max(cf.flash, 0.28 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.12, h + 0.08))))), zoom: Math.max(cf.zoom, 0.14 * boom, 0.05 * rush), bloom: 0.55, exposure: 1.0, vignette: 0.45 + 0.2 * rush, sat: 1.08, ca: 0.003 * rush };
    }
  };
}

export const SCENES = { bull: X => (X.v === 1 && hasModel('grex') && hasModel('matador') ? chase : X.v === 2 && hasModel('farmer') && hasModel('blackbull') ? lasso : OLD.bull)(X) };
