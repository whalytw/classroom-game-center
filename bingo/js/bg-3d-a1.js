/* 賓果連線 — 3D 開獎動畫（一）：拉霸老虎機、樂透彩球、鬥牛場、母雞下蛋、扭蛋機
   每支只由時間 t 決定畫面；開獎時間 X.times 來自 bg-anim-meta.js。 */
import { THREE } from './bg-3d.js?v=bg18';
import {
  clamp, lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, rrectGeo, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, textTex, label, ball, ballTex, ballColor, halo, Particles, Confetti, Debris, sky, ground, lights, spot, beamCone, rays,
  shockRing, track, cutFx, Showcase, eyes, NUM_FONT, ZH_FONT
} from './bg-3d-kit.js?v=bg18';
import { makeActor, plant, clipOf } from './bg-3d-models.js?v=bg18';
import { crowd as makeCrowd, barn as makeBarn, hayBale, grassGeo, leafMat, piece, merge, nest as makeNest } from './bg-3d-parts.js?v=bg18';

const TAU = Math.PI * 2;
const cam0 = () => { const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 900); c.userData.fov = 40; return c; };
/* 依速度曲線積分出「轉了多少」：加速 → 等速 → 減速停下（0～1） */
function spinCurve(acc = 0.08, dec = 0.72) {
  const N = 400, tab = [0];
  const v = u => (u < acc ? smooth(u / acc) : 1) * (u > dec ? Math.pow((1 - u) / (1 - dec), 1.6) : 1);
  for (let i = 1; i <= N; i++) tab.push(tab[i - 1] + v((i - 0.5) / N));
  const tot = tab[N];
  return u => { u = clamp(u); const x = u * N, i = Math.floor(x); return i >= N ? 1 : lerp(tab[i], tab[i + 1], x - i) / tot; };
}
/* 鏡頭鍵：加一段「切鏡頭後慢慢推」 */
function shot(keys, t0, t1, p0, l0, p1, l1, fov0 = 40, fov1 = fov0, e = 'inOut') {
  const lt = keys.length ? keys[keys.length - 1].t : -1e9;
  t0 = Math.max(t0, lt); if (t1 <= t0 + 0.05) return;
  keys.push({ t: t0, p: p0, l: l0, fov: fov0, cut: keys.length > 0 });
  keys.push({ t: t1, p: p1, l: l1, fov: fov1, e });
}
/* 一排燈泡（兩組交錯閃） */
function bulbs(parent, pts, cA = '#ffd76a', cB = '#ff5fa8') {
  const g = sphere(0.055, 12, 8), mA = glow(cA, 3), mB = glow(cB, 3);
  const A = new THREE.InstancedMesh(g, mA, Math.ceil(pts.length / 2)), B = new THREE.InstancedMesh(g, mB, Math.floor(pts.length / 2)), m4 = new THREE.Matrix4();
  pts.forEach((p, i) => (i % 2 ? B : A).setMatrixAt(Math.floor(i / 2), m4.makeTranslation(p[0], p[1], p[2])));
  parent.add(A, B);
  return (t, fast = 1) => { const on = Math.floor(t * 4 * fast) % 2; mA.color.set(cA).multiplyScalar(on ? 2.2 : 0.35); mB.color.set(cB).multiplyScalar(on ? 0.35 : 2.2); };
}
function rectPts(w, h, step, z, cx = 0, cy = 0) {
  const out = [], nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / step));
  for (let i = 0; i < nx; i++) { out.push([cx - w / 2 + w * i / nx, cy + h / 2, z]); out.push([cx + w / 2 - w * i / nx, cy - h / 2, z]); }
  for (let i = 0; i < ny; i++) { out.push([cx + w / 2, cy + h / 2 - h * i / ny, z]); out.push([cx - w / 2, cy - h / 2 + h * i / ny, z]); }
  return out;
}
function bokeh(S, R, n, cols, zr = [-14, -24], yr = [0.5, 9], xr = 18, k = 1.2) {
  for (let i = 0; i < n; i++) { const h = halo(R.pick(cols), R.range(0.6, 1.8), k * R.range(0.5, 1)); h.position.set(R.range(-xr, xr), R.range(...yr), R.range(...zr)); S.add(h); }
}

/* ======================================================================
   1. 拉霸老虎機：拉桿 → 滾輪狂轉 → 一輪一輪特寫停下 → JACKPOT 硬幣噴發
   ====================================================================== */
/* 演出變化：0 經典賭城（紅色機台）、1 霓虹夜店（黑色機台＋霓虹燈條、NEON 777）、2 黃金寶庫（金色機台、寶石與金幣、TREASURE） */
function slot(X) {
  const { nums, times, k, max, dur } = X, R = rng(X.seed + 'slot'), last = times[k - 1], V = X.v;
  const P = [
    { bg: '#06020d', floor: '#1b0b26', body: () => mat('#d6102c', { r: 0.3, cc: 1, ccr: 0.08 }), trim: '#ffc451', marq: '#3a0a6a', sign: 'JACKPOT', signFg: '#fff3b0', signSt: '#b3003c', signGl: '#ff3d7f', b1: ['#ffd76a', '#ff5fa8'], b2: ['#fff1b0', '#ff9a3c'], rim: '#b07cff', hemi: '#6a4a9a', bok: ['#ffcf5a', '#ff5fa8', '#43e0ff', '#a970ff'], coin: '#ffcd3c' },
    { bg: '#010108', floor: '#05050f', body: () => mat('#14141e', { r: 0.25, cc: 1, ccr: 0.05 }), trim: '#2af0ff', marq: '#0a0a18', sign: 'NEON 777', signFg: '#e8fbff', signSt: '#ff2ad0', signGl: '#2af0ff', b1: ['#2af0ff', '#ff2ad0'], b2: ['#b06aff', '#2aff9a'], rim: '#ff2ad0', hemi: '#2a3a8a', bok: ['#2af0ff', '#ff2ad0', '#b06aff', '#2aff9a'], coin: '#c8f4ff' },
    { bg: '#0c0602', floor: '#2a1a08', body: () => metal('#e8b03a', 0.28), trim: '#fff0b0', marq: '#5a2a04', sign: 'TREASURE', signFg: '#fff8d0', signSt: '#8a4a00', signGl: '#ffcf4a', b1: ['#fff0a0', '#ffffff'], b2: ['#ffd04a', '#ff8a2a'], rim: '#ffb84a', hemi: '#8a6a2a', bok: ['#ffd04a', '#ffe8a0', '#ff9a3a', '#ffffff'], coin: '#ffd23c' }][V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(P.bg); S.fog = new THREE.Fog(P.bg, 16, 42);
  ground(S, P.floor, { rough: 0.22, cc: 1 });
  const L = lights(S, { key: '#ffe6c8', keyI: 2.0, keyPos: [4, 9, 8], rim: P.rim, rimI: 2.6, hemiSky: P.hemi, hemiGround: '#14061c', hemiI: 0.55, size: 7 });
  bokeh(S, R, 46, P.bok);
  const RW = 0.92, GAP = 0.14, ww = k * (RW + GAP) + 0.12, wh = 1.6, W = ww + 1.0, D = 1.5, y0 = 2.05, Rr = 0.74;
  const red = P.body(), gold = V === 1 ? glow(P.trim, 2.2) : metal(P.trim, 0.22), dark = mat('#1a0610', { r: 0.6 });
  const M = group(S);
  mesh(rbox(W + 0.4, 0.55, D + 0.4, 0.12), dark, 0, 0.275, 0, M);
  const yb = y0 - wh / 2, yt = y0 + wh / 2, top = 4.05;
  mesh(rbox(W, yb - 0.55, D, 0.12), red, 0, (0.55 + yb) / 2, 0, M);
  mesh(rbox(W, top - yt, D, 0.14), red, 0, (yt + top) / 2, 0, M);
  const pw = (W - ww) / 2;
  for (const sx of [-1, 1]) mesh(rbox(pw, wh + 0.02, D, 0.06), red, sx * (ww / 2 + pw / 2), y0, 0, M);
  mesh(new THREE.PlaneGeometry(ww, wh), mat('#0c0308', { r: 0.9 }), 0, y0, -0.35, M);
  for (const y of [0.6, yb, yt, top]) mesh(rbox(W + 0.08, 0.1, D + 0.08, 0.04), gold, 0, y, 0, M);
  // 窗框、玻璃、中線
  const fz = D / 2 + 0.03;
  for (const [x, y, w, h] of [[0, yb, ww + 0.16, 0.08], [0, yt, ww + 0.16, 0.08], [-ww / 2, y0, 0.08, wh], [ww / 2, y0, 0.08, wh]]) mesh(rbox(w, h, 0.1, 0.03), gold, x, y, fz, M);
  const glass = mesh(new THREE.PlaneGeometry(ww, wh), mat('#ffffff', { r: 0.02, cc: 1, t: 0.08, env: 2 }), 0, y0, fz + 0.04, M, false);
  glass.renderOrder = 3;
  const payline = mesh(new THREE.PlaneGeometry(ww, 0.025), glow('#ff2a4a', 3, { t: 0.85 }), 0, y0, fz + 0.03, M, false);
  // 招牌
  const marq = mesh(rbox(W * 0.96, 1.0, D * 0.8, 0.35), mat(P.marq, { r: 0.25, cc: 1 }), 0, top + 0.55, 0, M);
  const jp = label(P.sign, { w: 1024, h: 256, fg: P.signFg, stroke: P.signSt, sw: 22, glow: P.signGl, width: W * 0.82, emit: 1.6 });
  jp.position.set(0, top + 0.55, D * 0.4 + 0.02); M.add(jp);
  const blink1 = bulbs(M, rectPts(W * 0.92, 0.86, 0.22, D * 0.4 + 0.015, 0, top + 0.55), ...P.b1);
  const blink2 = bulbs(M, rectPts(ww + 0.3, wh + 0.3, 0.2, fz + 0.06, 0, y0), ...P.b2);
  // 霓虹夜店：機台側邊與底座加霓虹燈條；黃金寶庫：機台前散落寶石
  if (V === 1) for (const sx of [-1, 1]) { mesh(rbox(0.05, top - 0.6, 0.05, 0.02), glow(sx < 0 ? '#ff2ad0' : '#2af0ff', 2.6), sx * (W / 2 + 0.03), (top + 0.6) / 2, D / 2 + 0.03, M, false); mesh(rbox(W + 0.4, 0.05, 0.05, 0.02), glow('#b06aff', 2.4), 0, 0.03, sx * (D / 2 + 0.22), M, false); }
  if (V === 2) for (let i = 0; i < 26; i++) { const gm = mesh(new THREE.OctahedronGeometry(R.range(0.08, 0.16)), mat(R.pick(['#ff2a5a', '#2ad0ff', '#4aff8a', '#c84aff']), { r: 0.05, cc: 1, t: 0.85, e: '#222222' }), R.range(-W / 2 - 1.5, W / 2 + 1.5), 0.1, R.range(D / 2 + 0.6, D / 2 + 2.4), S); gm.rotation.set(R() * 3, R() * 3, 0); }
  // 投幣口、出幣盤
  mesh(rbox(W * 0.6, 0.32, 0.5, 0.1), metal('#c9a24a', 0.3), 0, 0.95, D / 2 + 0.12, M);
  mesh(rbox(W * 0.5, 0.12, 0.42, 0.05), mat('#090204', { r: 0.8 }), 0, 1.02, D / 2 + 0.2, M);
  // 拉桿
  const lever = group(M, W / 2 + 0.22, 1.85, 0.15);
  mesh(cyl(0.16, 0.16, 0.35, 24), gold, 0, 0, 0, lever).rotation.z = Math.PI / 2;
  const arm = group(lever, 0.18, 0, 0);
  mesh(cyl(0.045, 0.045, 1.5, 16), metal('#e8e8ee', 0.18), 0, 0.75, 0, arm);
  mesh(sphere(0.2, 32, 20), mat('#ff1f3a', { r: 0.15, cc: 1 }), 0, 1.55, 0, arm);
  // 滾輪
  const faceGeo = new THREE.PlaneGeometry(RW, 2 * Rr * Math.sin(Math.PI / 10) + 0.004);
  const reels = nums.map((n, i) => {
    // 其他面的號碼：不重複，也避開本輪所有號碼（免得還沒停就先看到答案）
    const fakes = [], pick = () => { let v; do v = 1 + Math.floor(R() * max); while (nums.includes(v) || fakes.includes(v)); fakes.push(v); return v; };
    const x = (i - (k - 1) / 2) * (RW + GAP), g = group(M, x, y0, D / 2 - Rr + 0.04);
    const spin = group(g);
    mesh(cyl(Rr * 0.96, Rr * 0.96, RW * 0.98, 40), mat('#f3ead6', { r: 0.5 }), 0, 0, 0, spin, false).rotation.z = Math.PI / 2;
    const faces = [];
    for (let j = 0; j < 10; j++) {
      const v = j === 0 ? n : pick(), a = j * TAU / 10;
      const tex = textTex(String(v), { w: 512, h: 256, bg: ['#f4ecd8', '#ddd0ae'], radius: 0, fg: j === 0 ? '#c4002b' : '#1d1d28', size: 190 });
      const em = j === 0 ? textTex(String(v), { w: 512, h: 256, bg: '#000000', radius: 0, fg: '#ff1a3a', size: 190 }) : null;
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: new THREE.Color('#ffffff'), emissiveMap: em, emissiveIntensity: 0, transparent: true });
      const f = mesh(faceGeo, m, 0, Rr * Math.sin(a), Rr * Math.cos(a), spin, false);
      f.rotation.x = -a; faces.push(f);
    }
    const streak = mesh(cyl(Rr * 1.01, Rr * 1.01, RW * 0.97, 40, true), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { for (let y = 0; y < h; y += 4) { c.fillStyle = `hsl(${(y * 7) % 360},40%,${60 + (y % 24)}%)`; c.fillRect(0, y, w, 4); } }), transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, spin, false);
    streak.rotation.z = Math.PI / 2;
    // 多轉半圈：起始時正面是第 5 面；真正的號碼面先貼假號碼，最後半圈轉到背面時才換上（見 update）
    const t0 = 1.5 + i * 0.07, ts = times[i], laps = Math.round((ts - t0) * 2.6) + 2.5;
    const real = faces[0].material.map, decoy = textTex(String(pick()), { w: 512, h: 256, bg: ['#f4ecd8', '#ddd0ae'], radius: 0, fg: '#1d1d28', size: 190 });
    return { g, spin, real, decoy, faces, streak, t0, ts, laps, curve: spinCurve(0.06, Math.max(0.55, 1 - 0.9 / (ts - t0))), x, n };
  });
  S.userData.tex = reels.flatMap(r => [r.real, r.decoy]);   // 會輪流換上的貼圖（預熱與釋放用）
  const winLight = new THREE.PointLight('#ffe3b0', 3, 5, 1.5); winLight.position.set(0, y0, D / 2 + 1.3); M.add(winLight);
  // 燈光秀：四道彩色光柱
  const beams = ['#ff3d9a', '#43d8ff', '#ffd24a', '#a26bff'].map((c, i) => { const b = beamCone(c, 0.05, 1.6, 12, 1.2); b.position.set((i - 1.5) * 3.2, 11, -6); b.geometry.translate(0, -6, 0); S.add(b); return b; });
  // 硬幣、彩帶、火花
  const coinGeo = cyl(0.13, 0.13, 0.03, 24), coinMat = V === 1 ? glow(P.coin, 1.6) : metal(P.coin, 0.18);
  const coins = new Debris(coinGeo, coinMat, Array.from({ length: 90 }, (_, i) => ({ p: [R.range(-0.4, 0.4), 1.05, D / 2 + 0.35], v: [R.range(-2.2, 2.2), R.range(2.5, 5.5), R.range(1.2, 3.4)], t0: last + 0.45 + i * 0.011, spin: [R.range(-12, 12), R.range(-8, 8), R.range(-12, 12)], floor: 0.02, bounce: 0.4, flat: [Math.PI / 2, 0, 0], restT: 1.5 })));
  S.add(coins.mesh);
  const conf = new Confetti(500); conf.burst({ t: last + 0.55, n: 250, at: [-W / 2 - 1, 0.5, 1], dir: [0.4, 1, 0.2], cone: 0.35, speed: [6, 11], R }); conf.burst({ t: last + 0.6, n: 250, at: [W / 2 + 1, 0.5, 1], dir: [-0.4, 1, 0.2], cone: 0.35, speed: [6, 11], R }); conf.done(); S.add(conf.mesh);
  const sp = new Particles(600, { shape: 'star', gravity: [0, -3, 0], drag: 1.2 });
  reels.forEach((r, i) => sp.burst({ t: r.ts, n: 60, at: [r.x, y0, D / 2 + 0.15], r: 0.3, speed: [1.5, 4.5], life: [0.4, 1.0], size: [0.025, 0.06], colors: ['#fff3b0', '#ffd34d', '#ffffff', '#ff8ac4'], k: 3, R }));
  sp.burst({ t: last + 0.5, n: 160, at: [0, top + 0.55, D / 2], r: 1.2, speed: [2, 6], life: [0.8, 1.6], size: [0.06, 0.16], colors: ['#ffe36a', '#ff5fa8', '#ffffff'], k: 3, R });
  sp.done(); S.add(sp.points);
  // 運鏡
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.0, [1.2, 0.9, 11.5], [0, 2.4, 0], [0.2, 2.0, 7.8], [0, 2.4, 0], 30, 36, 'out');
  shot(keys, 1.0, 1.9, [W / 2 + 2.3, 2.6, 2.8], [W / 2 + 0.3, 2.3, 0.1], [W / 2 + 1.8, 2.2, 2.3], [W / 2 + 0.25, 2.1, 0.1], 38, 34);
  const firstCU = times[0] - 0.55;
  if (firstCU - 1.9 > 3.2) {
    const m1 = 1.9 + (firstCU - 1.9) * 0.38, m2 = 1.9 + (firstCU - 1.9) * 0.7;
    shot(keys, 1.9, m1, [0, 2.0, 6.2 + k * 0.3], [0, y0, 0], [0, 2.0, 5.3 + k * 0.3], [0, y0, 0], 40, 38);
    shot(keys, m1, m2, [-W / 2 - 2.6, 0.7, 3.6], [0, 2.4, 0], [-W / 2 - 1.6, 0.9, 4.4], [0, 2.3, 0], 42, 40);
    shot(keys, m2, firstCU, [0, 4.6, 3.2], [0, y0, 0.3], [0, 3.8, 3.4], [0, y0, 0.3], 44, 40);
  } else shot(keys, 1.9, firstCU, [0, 2.0, 6.2 + k * 0.3], [0, y0, 0], [0, 2.0, 5.0 + k * 0.3], [0, y0, 0], 40, 38);
  reels.forEach((r, i) => {
    const a = r.ts - 0.55, b = r.ts + 0.6, nx = i < k - 1 ? times[i + 1] - 0.55 : last + 0.75;
    shot(keys, a, b, [r.x * 0.6 + 0.2, y0 + 0.35, D / 2 + 3.4], [r.x, y0, D / 2 - 0.1], [r.x * 0.8, y0 + 0.15, D / 2 + 2.7], [r.x, y0, D / 2 - 0.1], 30, 28, 'out');
    if (nx - b > 0.25) shot(keys, b, nx, [0, 2.1, 5.0 + k * 0.35], [0, y0, 0], [0, 2.05, 4.6 + k * 0.35], [0, y0, 0], 40, 39);
  });
  shot(keys, last + 0.75, dur + 0.5, [-W / 2 - 3.4, 0.6, 6.4], [0, 2.6, 0], [W / 2 + 3.2, 1.6, 7.6], [0, 2.4, 0], 42, 44, 'lin');
  const rig = track(keys), cuts = keys.filter(q => q.cut).map(q => q.t);
  return {
    scene: S, camera: cam,
    update(t, H) {
      // 拉桿：往前拉 → 彈回
      arm.rotation.x = 1.5 * ease.in(seg(t, 1.0, 1.32)) * (1 - ease.outElastic(seg(t, 1.38, 2.3)));
      reels.forEach(r => {
        const u = seg(t, r.t0, r.ts), done = t >= r.ts;
        const left = r.laps * (1 - r.curve(u)), fm = r.faces[0].material, want = done || left < 0.5 ? r.real : r.decoy;
        if (fm.map !== want) fm.map = want;
        let phi = -TAU * left;
        if (done) { const d = t - r.ts; phi = 0.14 * Math.exp(-7 * d) * Math.sin(26 * d); }
        r.spin.rotation.x = phi;
        const speed = t > r.t0 && !done ? clamp(Math.min(seg(t, r.t0, r.t0 + 0.35), (r.ts - t) / 0.5)) : 0;
        r.streak.material.opacity = speed * 0.85;
        r.faces.forEach((f, j) => { f.material.opacity = 1 - speed * 0.85; f.material.emissiveIntensity = j === 0 && done ? 0.35 + 0.9 * bell(seg(t, r.ts, r.ts + 0.9)) + 0.3 * (t > last + 0.4 ? (Math.sin(t * 12) * 0.5 + 0.5) : 0) : 0; });
      });
      const fin = t > last + 0.4;
      blink1(t, fin ? 3 : 1); blink2(t + 0.12, fin ? 3 : t > 1.5 ? 1.6 : 0.6);
      jp.material.color.setScalar(fin ? 1.3 + 1.3 * (Math.sin(t * 16) * 0.5 + 0.5) : 1.3);
      payline.material.opacity = 0.5 + 0.4 * Math.sin(t * 9);
      winLight.intensity = 0.6 + 1.4 * Math.max(0, ...reels.map(r => bell(seg(t, r.ts, r.ts + 0.6))));
      beams.forEach((b, i) => { b.rotation.z = Math.sin(t * (0.7 + i * 0.13) + i * 2) * 0.55; b.rotation.x = Math.cos(t * 0.5 + i) * 0.25; b.material.uniforms.o.value = 0.45 + (fin ? 0.9 : 0) * (0.6 + 0.4 * Math.sin(t * 8 + i)); });
      coins.update(t); conf.update(t); sp.update(t);
      const c = rig(cam, t, { shake: H.shake + 0.05 * bell(seg(t, 1.25, 1.55)), hand: 0.03 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom + (fin ? 0 : 0), bloom: 1.0, exposure: 1.05, vignette: 0.6 };
    }
  };
}

/* ======================================================================
   2. 樂透彩球：玻璃球裡彩球翻滾 → 一顆顆被吹上管子 → 落在展示台亮相 → 排到前面軌道
   ====================================================================== */
/* 演出變化：0 電視直播（藍色攝影棚）、1 彩虹糖果（粉彩攝影棚、糖果色底座）、2 太空實驗室（星空、綠色螢光、金屬實驗台） */
function balls(X) {
  const { nums, times, k, max, dur } = X, R = rng(X.seed + 'balls'), last = times[k - 1], V = X.v;
  const PAL = [
    { bg: '#020611', floor: '#0b1630', rim: '#3fb8ff', hemi: '#4a6aa8', glow: '#38c8ff', ring: '#ffd34d', base: '#c9d3e6', led: [1.4, 1.4, 1.4], dome: '#cfe6ff' },
    { bg: '#2a0a2a', floor: '#d88ab8', rim: '#ff8ad8', hemi: '#ffc8ec', glow: '#ff7ad0', ring: '#7affd8', base: '#ffb8dc', led: [1.8, 1.0, 1.5], dome: '#ffe0f4' },
    { bg: '#000208', floor: '#0a1410', rim: '#4aff9a', hemi: '#2a6a5a', glow: '#4aff9a', ring: '#4ae8ff', base: '#8a96a8', led: [0.5, 1.6, 1.0], dome: '#d8fff0' }][V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(PAL.bg); S.fog = new THREE.Fog(PAL.bg, 14, 40);
  ground(S, PAL.floor, { rough: 0.18, cc: 1 });
  lights(S, { key: '#fff4e6', keyI: 2.2, keyPos: [3, 10, 6], rim: PAL.rim, rimI: 2.4, hemiSky: PAL.hemi, hemiGround: '#050a18', size: 6 });
  if (V === 2) { const st = new Particles(900, { shape: 'glow', fadeIn: 0, fadeOut: 0 }); for (let i = 0; i < 900; i++) { const a = R() * TAU, e = R.range(0.05, 1.3); st.add([Math.cos(a) * 30 * Math.cos(e), 30 * Math.sin(e), Math.sin(a) * 30 * Math.cos(e) - 5], [0, 0, 0], -1, 999, R.range(0.05, 0.14), R.pick(['#ffffff', '#cfe0ff', '#ffe8c8']), 2); } st.done(); S.add(st.points); S.userData.stars = st; }
  if (V === 1) for (let i = 0; i < 24; i++) { const c = R.pick(['#ff8ac0', '#8ad8ff', '#ffe27a', '#b48aff', '#8af0b0']), x = R.range(-9, 9), z = R.range(-10, -4); const lp = group(S, x, 0, z); mesh(cyl(0.05, 0.05, 2.2, 8), mat('#ffffff', { r: 0.4 }), 0, 1.1, 0, lp); const cd = mesh(cyl(0.55, 0.55, 0.14, 32), mat(c, { r: 0.3, cc: 1 }), 0, 2.3, 0, lp); cd.rotation.x = Math.PI / 2; }
  // LED 背牆
  const ledTex = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = `hsl(${200 + Math.sin(x * 0.02) * 60 + y * 0.3},90%,${30 + 30 * Math.sin(x * 0.05 + y * 0.08) ** 2}%)`; g.beginPath(); g.arc(x + 8, y + 8, 5, 0, 7); g.fill(); } });
  ledTex.wrapS = THREE.RepeatWrapping; ledTex.repeat.set(3, 1);
  const led = mesh(new THREE.CylinderGeometry(14, 14, 7, 64, 1, true, Math.PI * 0.75, Math.PI * 0.5), new THREE.MeshBasicMaterial({ map: ledTex, side: THREE.BackSide, color: new THREE.Color(...PAL.led) }), 0, 3.5, 2, S, false);
  const C = new THREE.Vector3(0, 2.7, 0), Rg = 1.55;
  // 支架與底座
  mesh(cyl(1.3, 1.6, 0.5, 48), V === 1 ? mat(PAL.base, { r: 0.3, cc: 1 }) : metal(PAL.base, 0.2), 0, 0.25, 0, S);
  mesh(cyl(1.05, 1.05, 0.06, 48), glow(PAL.glow, 3), 0, 0.52, 0, S, false);
  mesh(cyl(0.35, 0.5, 0.75, 32), metal('#aab6cc', 0.25), 0, 0.85, 0, S);
  const ringM = metal('#e9eef8', 0.15);
  mesh(new THREE.TorusGeometry(Rg * 1.02, 0.05, 12, 80), ringM, C.x, C.y, C.z, S).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(Rg * 1.02, 0.04, 12, 80), ringM, C.x, C.y, C.z, S);
  const dome = mesh(sphere(Rg, 64, 40), mat(PAL.dome, { r: 0.03, cc: 1, ccr: 0.02, t: 0.13, env: 2.2 }), C.x, C.y, C.z, S, false);
  dome.renderOrder = 4; dome.material.depthWrite = false;
  // 出口管：從頂部繞到前方展示台
  const P = new THREE.Vector3(0, 1.55, 2.6);
  const tubeCurve = new THREE.CatmullRomCurve3([V3(0, C.y + Rg * 0.9, 0), V3(0, C.y + Rg + 0.55, 0.2), V3(0.6, C.y + Rg + 0.6, 1.2), V3(0.7, 2.6, 2.3), V3(0.15, P.y + 0.55, P.z)]);
  const tube = mesh(new THREE.TubeGeometry(tubeCurve, 80, 0.2, 20), mat('#dff1ff', { r: 0.02, cc: 1, t: 0.16, env: 2 }), 0, 0, 0, S, false);
  tube.renderOrder = 4; tube.material.depthWrite = false;
  // 展示台與軌道
  mesh(cyl(0.42, 0.55, 0.9, 40), metal('#d7dde9', 0.2), P.x, P.y - 0.95, P.z, S);
  mesh(new THREE.TorusGeometry(0.34, 0.04, 12, 48), glow(PAL.ring, 3), P.x, P.y - 0.48, P.z, S, false).rotation.x = Math.PI / 2;
  const railY = 0.62, railZ = 3.6, gapR = 0.62;
  mesh(rbox(k * gapR + 0.6, 0.12, 0.5, 0.05), metal('#c5cedd', 0.2), 0, railY - 0.33, railZ, S);
  const slots = nums.map((n, i) => V3((i - (k - 1) / 2) * gapR, railY, railZ));
  // 翻滾的彩球
  const others = [], used = new Set(nums);
  while (others.length < 24) { const v = 1 + Math.floor(R() * max); if (!nums.includes(v) && (!used.has(v) || used.size >= max - 2)) others.push(v); used.add(v); }
  const mixer = [...nums.map((n, i) => ({ n, i })), ...others.map(n => ({ n, i: -1 }))].map((b, j) => {
    // 本輪號碼的球：在球缸裡先貼別的號碼、和其他球一樣大，吸進管子時才換成真正的號碼
    const m = ball(b.n, b.i >= 0 ? 0.25 : 0.2, { tex: b.i >= 0 ? 1024 : 256 }); S.add(m);
    if (b.i >= 0) { b.real = m.material.map; b.decoy = ballTex(others[(b.i * 5 + 3) % others.length], undefined, 256); m.material.map = b.decoy; }
    const a = R() * TAU, rr = Math.sqrt(R()) * (Rg - 0.3);
    return Object.assign(b, { m, ph: [R() * 50, R() * 50, R() * 50], rest: V3(Math.cos(a) * rr * 0.9, C.y - Rg + 0.25 + R() * 0.4 * (1 - rr / Rg) + (j % 3) * 0.12, Math.sin(a) * rr * 0.9), spin: [R.range(-6, 6), R.range(-6, 6)] });
  });
  S.userData.tex = mixer.filter(b => b.i >= 0).flatMap(b => [b.real, b.decoy]);
  const blow = t => smooth(seg(t, 0.8, 1.6));
  const sp = new Particles(900, { shape: 'star', gravity: [0, -3, 0], drag: 1.3 });
  nums.forEach((n, i) => sp.burst({ t: times[i], n: 90, at: [P.x, P.y, P.z], r: 0.2, speed: [1.5, 5], life: [0.5, 1.3], size: [0.05, 0.12], colors: ['#ffffff', '#ffe27a', ballColor(n)], k: 3, R }));
  const air = new Particles(500, { shape: 'glow', drag: 0.5 });
  for (let i = 0; i < 500; i++) { const a = R() * TAU, r = R() * 1.2; air.add([C.x + Math.cos(a) * r, C.y - Rg + 0.1, C.z + Math.sin(a) * r], [Math.cos(a) * 0.3, R.range(1.5, 3.2), Math.sin(a) * 0.3], 0.9 + R() * (dur - 1), R.range(0.5, 1.0), R.range(0.03, 0.08), '#9fdcff', 0.8); }
  sp.done(); air.done(); S.add(sp.points, air.points);
  const conf = new Confetti(400); conf.burst({ t: last + 0.6, n: 400, at: [0, 7, 1.5], dir: [0, -1, 0], cone: 1.2, speed: [1, 3], R, r: 6 }); conf.done(); S.add(conf.mesh);
  const showc = new Showcase(S, { size: 2.6 }); showc.g.position.copy(P).add(V3(0, 0, -0.35));
  const spots = [-1, 1].map(s => spot(S, '#ffffff', 40, [s * 4, 8, 6], [0, 1.5, 2.6], 0.32, { pen: 0.6 }));
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.6, [-5.5, 1.4, 7.5], C.toArray(), [-3.2, 2.2, 6.4], C.toArray(), 36, 38, 'out');
  const f0 = times[0] - 1.1;
  if (f0 - 1.6 > 2.5) {
    const m = 1.6 + (f0 - 1.6) * 0.5;
    shot(keys, 1.6, m, [1.4, 3.3, 2.5], C.toArray(), [0.9, 3.0, 2.2], C.toArray(), 44, 40);
    shot(keys, m, f0, [0, 0.9, 4.8], [0, 2.4, 0], [0, 1.1, 4.0], [0, 2.4, 0], 40, 38);
  } else shot(keys, 1.6, f0, [1.4, 3.3, 2.5], C.toArray(), [0.9, 3.0, 2.2], C.toArray(), 44, 40);
  nums.forEach((n, i) => {
    const T0 = times[i], nx = i < k - 1 ? times[i + 1] - 1.1 : last + 0.9;
    shot(keys, T0 - 1.1, T0 - 0.25, [2.6, 4.4, 3.2], [0.3, 3.6, 0.8], [2.0, 2.9, 4.6], [0.15, 2.0, 2.4], 42, 38);
    shot(keys, T0 - 0.25, T0 + 0.8, [0.15, P.y + 0.15, P.z + 1.7], [P.x, P.y, P.z], [0.05, P.y + 0.1, P.z + 1.35], [P.x, P.y, P.z], 34, 32, 'out');
    if (nx - (T0 + 0.8) > 0.2) shot(keys, T0 + 0.8, nx, [0, 2.4, 8.2], [0, 1.8, 1.5], [0.6, 2.2, 7.6], [0, 1.8, 1.5], 38, 38);
  });
  shot(keys, last + 0.9, dur + 0.5, [0, 1.2, railZ + 2.2], [0, railY, railZ], [0, 4.5, 9.5], [0, 1.8, 1.5], 38, 40, 'inOut');
  const rig = track(keys), cuts = keys.filter(q => q.cut).map(q => q.t);
  const tmp = V3(), RB = 0.2, lim = Rg - RB - 0.03;
  /* 球缸裡的球互相推開（每格由當下位置重新算，結果只和時間有關），球和球、球和玻璃都不會穿過去 */
  const separate = list => {
    for (let it = 0; it < 6; it++) {
      for (let a = 0; a < list.length; a++) for (let c = a + 1; c < list.length; c++) {
        const p = list[a].m.position, q = list[c].m.position, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= 4 * RB * RB) continue;
        const d = Math.sqrt(d2) || 1e-3, s = (2 * RB - d) / d / 2;
        p.x -= dx * s; p.y -= dy * s; p.z -= dz * s; q.x += dx * s; q.y += dy * s; q.z += dz * s;
      }
      for (const o of list) { tmp.copy(o.m.position).sub(C); if (tmp.length() > lim) o.m.position.copy(C).add(tmp.setLength(lim)); }
    }
  };
  return {
    scene: S, camera: cam,
    update(t, H) {
      const b = blow(t);
      mixer.forEach((o, j) => {
        const ph = o.ph, f = 1.6 + (j % 5) * 0.15;
        tmp.set(noise1(t * f + ph[0]), noise1(t * f * 1.1 + ph[1]) * 0.9 - 0.1, noise1(t * f * 0.9 + ph[2])).multiplyScalar(Rg - 0.32);
        if (tmp.length() > Rg - 0.3) tmp.setLength(Rg - 0.3);
        tmp.add(C);
        const p = o.m.position.lerpVectors(o.rest, tmp, b);
        o.m.rotation.set(t * o.spin[0] * b, t * o.spin[1] * b, 0);
        if (o.i >= 0) {
          const T0 = times[o.i], a = T0 - 1.0, want = t >= a ? o.real : o.decoy;
          if (o.m.material.map !== want) o.m.material.map = want;
          o.m.scale.setScalar(0.8);
          if (t >= a) {
            const u = seg(t, a, T0 - 0.15);
            if (u < 1) { p.copy(tubeCurve.getPoint(ease.inOut(u))); }
            else if (t < T0 + 1.0) { p.copy(P).add(V3(0, 0.12 * ease.outBounce(seg(t, T0 - 0.15, T0 + 0.2)) - 0.12 + 0.05 * Math.sin(t * 3), 0)); }
            else { const v = ease.inOut(seg(t, T0 + 1.0, T0 + 1.6)), s = slots[o.i]; p.set(lerp(P.x, s.x, v), lerp(P.y, s.y, v) + bell(v) * 0.8, lerp(P.z, s.z, v)); }
            const face = seg(t, T0 - 0.3, T0 + 0.05);
            o.m.rotation.set(lerp(t * 9, 0, face), lerp(t * 7, 0.25 * Math.sin(t * 1.5), face), 0);
            // 管子內半徑 0.2：在管子裡縮成 0.17，落到展示台才放大
            o.m.scale.setScalar(t < T0 - 0.15 ? 0.68 : t < T0 + 1.1 ? lerp(0.68, 1, seg(t, T0 - 0.15, T0)) + 0.5 * ease.outBack(seg(t, T0 - 0.15, T0 + 0.25)) * (1 - seg(t, T0 + 0.8, T0 + 1.1)) : 1);
          }
        }
      });
      separate(mixer.filter(o => o.i < 0 || t < times[o.i] - 1.0));
      ledTex.offset.x = t * 0.05;
      led.material.color.setScalar(1.2 + 0.8 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.5)))) + (t > last + 0.5 ? 0.6 * (Math.sin(t * 10) * 0.5 + 0.5) : 0));
      spots.forEach((s, i) => { s.intensity = 30 + 120 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.1, h + 0.7)))); });
      const si = times.findIndex(h => t >= h - 0.1 && t < h + 1.0);
      showc.update(t, si >= 0 ? times[si] : -9, si >= 0 ? times[si] + 0.8 : -8, cam);
      sp.update(t); air.update(t); conf.update(t);
      rig(cam, t, { shake: H.shake + 0.02 * b, hand: 0.03 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 1.0, exposure: 1.0, vignette: 0.62 };
    }
  };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ======================================================================
   3. 鬥牛場：公牛刨地衝刺 → 慢動作穿過紅布 → 紅布翻面露出號碼「Olé!」→ 最後一頭撞上圍欄
   ====================================================================== */
function makeBull(kind = 'bull') {
  // 有 CC0 模型就用模型（面向 +x），沒有就用下面程式產生的公牛；kind = 'trex' 換成暴龍（Grab3D 寫實暴龍＋自製骨架，沒載到用 Quaternius 暴龍）
  const A = kind === 'trex' ? (makeActor('grex', { length: 3.6, yaw: Math.PI / 2 }) || makeActor('trex', { length: 2.9, yaw: Math.PI / 2 })) : makeActor('blackbull', { length: 2.5, yaw: Math.PI / 2 });
  if (A) {
    const b = new THREE.Group(); b.add(A.root);
    const head = group(b, 1.1, 1.25, 0), tail = group(b, -1.1, 1.2, 0), legs = [0, 1, 2, 3].map(() => group(b));
    return { b, head, legs, tail, A, skull: kind === 'trex' ? null : A.model.getObjectByName('Head') };   // skull：公牛撞暈會趴下，星星跟著真正的頭
  }
  const b = new THREE.Group(), hide = mat('#3a2216', { r: 0.6, cc: 0.1, sheen: '#7a5a40' }), dark = mat('#1c100a', { r: 0.7 });
  const body = mesh(capsule(0.55, 1.1, 8, 20), hide, 0, 1.05, 0, b); body.rotation.z = Math.PI / 2;
  mesh(sphere(0.62, 28, 20), hide, 0.55, 1.2, 0, b).scale.set(1, 1.05, 1.1);
  const head = group(b, 1.15, 1.15, 0);
  mesh(sphere(0.42, 28, 20), hide, 0, 0, 0, head).scale.set(1.15, 1, 0.95);
  mesh(sphere(0.3, 24, 16), mat('#c9a08a', { r: 0.5 }), 0.38, -0.12, 0, head).scale.set(0.8, 0.75, 1.05);
  mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 20), metal('#ffd34d', 0.2), 0.58, -0.2, 0, head).rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) {
    const horn = new THREE.CatmullRomCurve3([V3(0, 0.2, s * 0.3), V3(0.05, 0.35, s * 0.6), V3(0.25, 0.55, s * 0.72)]);
    mesh(new THREE.TubeGeometry(horn, 12, 0.07, 10), mat('#f2e6c8', { r: 0.3 }), -0.05, 0, 0, head);
    mesh(sphere(0.07, 12, 8), mat('#f2e6c8', { r: 0.3 }), 0.2, 0.55, s * 0.72, head);
  }
  const ey = eyes(head, { r: 0.075, gap: 0.2, y: 0.12, z: 0.36 });
  ey.forEach(e => { e.e.rotation.y = Math.PI / 2; e.e.position.set(0.32, 0.12, e.e.position.x); });
  const legs = [[0.6, 0.32], [0.6, -0.32], [-0.6, 0.32], [-0.6, -0.32]].map(([x, z]) => {
    const g = group(b, x, 0.85, z);
    mesh(cyl(0.12, 0.09, 0.8, 12), hide, 0, -0.4, 0, g);
    mesh(cyl(0.1, 0.11, 0.12, 12), dark, 0, -0.82, 0, g);
    return g;
  });
  const tail = group(b, -1.05, 1.3, 0);
  mesh(cyl(0.03, 0.03, 0.7, 8), hide, 0, -0.35, 0, tail);
  mesh(sphere(0.08, 10, 8), dark, 0, -0.72, 0, tail);
  b.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { b, head, legs, tail };
}
function makePerson(o) {
  const g = new THREE.Group();
  const skin = mat(o.skin || '#f1c7a0', { r: 0.55 }), suit = mat(o.suit || '#1b2a6b', { r: 0.45, cc: 0.3 }), trim = metal(o.trim || '#ffcf4a', 0.25);
  mesh(capsule(0.22, 0.55), suit, 0, 1.1, 0, g);
  mesh(cyl(0.24, 0.26, 0.12, 20), trim, 0, 1.3, 0, g);
  for (const s of [-1, 1]) { mesh(capsule(0.09, 0.6), suit, 0, 0.42, s * 0.12, g); mesh(sphere(0.1, 12, 8), mat('#111', { r: 0.4 }), 0.05, 0.08, s * 0.12, g); }
  const head = group(g, 0, 1.68, 0);
  mesh(sphere(0.22, 24, 18), skin, 0, 0, 0, head);
  if (o.hat === 'cowboy') { const hm = mat('#7a4a22', { r: 0.7 }); mesh(cyl(0.36, 0.36, 0.03, 28), hm, 0, 0.14, 0, head); mesh(cyl(0.15, 0.19, 0.2, 20), hm, 0, 0.25, 0, head); mesh(cyl(0.195, 0.195, 0.04, 20), mat('#2a1a10'), 0, 0.17, 0, head); }
  if (o.hat === 'montera') { mesh(sphere(0.2, 20, 12), mat('#111', { r: 0.5 }), 0, 0.14, 0.08, head).scale.set(1, 0.6, 1); mesh(sphere(0.2, 20, 12), mat('#111', { r: 0.5 }), 0, 0.14, -0.08, head).scale.set(1, 0.6, 1); }
  const ey = eyes(head, { r: 0.045, gap: 0.08, y: 0.03, z: 0.18 });
  const arm = group(g, 0, 1.35, 0.25);
  mesh(capsule(0.07, 0.5), suit, 0, -0.25, 0, arm);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, head, arm, ey };
}
/* 鬥牛士＋布幔（素材庫 Human_Matador_Rigged_001、Prop_Bullfight_Muleta_Rigged_001）：布幔每格跟著左手走，背面有一片貼著布面的號碼片。
   沒載到模型回傳 null，改用下面 makePerson 與平面紅布 */
function makeMatador(texs, cowboy) {
  const A = makeActor('matador', { height: 1.9, origin: true }), M = A && makeActor('muleta', { scale: 0.8, origin: true });
  if (!M) return null;
  const g = new THREE.Group(), hold = group(g), bone = n => A.model.getObjectByName('mixamorig' + n);
  g.add(A.root); hold.add(M.root);
  texs.forEach(t => { t.flipY = false; });   // glTF 的貼圖座標上下相反
  let panel = null; M.model.traverse(o => { if (o.isMesh && o.material.name === 'MAT_NumberPanel') panel = o; });
  panel.material = mat('#ffffff', { map: texs[0], r: 0.6, cc: 0 }); panel.visible = false;
  const hand = bone('LeftHandMiddle1'), elbow = bone('LeftForeArm'), h = V3(), e = V3(), grip = V3();
  if (cowboy) {
    // 牛仔牧場：戴牛仔帽（帽簷兩側上翹、中間有折痕），綁在頭骨上
    const hat = group(g), hm = mat('#7a4a22', { r: 0.75, side: THREE.DoubleSide }), brim = new THREE.RingGeometry(0.1, 0.3, 40, 6), p = brim.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); p.setXYZ(i, x, (x / 0.3) ** 2 * 0.09 * (r / 0.3) - 0.02 * (y / 0.3) ** 2, y * 1.12); }
    brim.computeVertexNormals(); mesh(brim, hm, 0, 0, 0, hat);
    mesh(lathe([[0.135, -0.01], [0.13, 0.06], [0.118, 0.13], [0.09, 0.165], [0.045, 0.15], [0.001, 0.14]], 32), hm, 0, 0, 0, hat).scale.set(0.92, 1, 1.14);
    mesh(cyl(0.134, 0.137, 0.03, 32, true), mat('#2a1a10', { r: 0.6 }), 0, 0.018, 0, hat).scale.set(0.93, 1, 1.15);
    A.pose('Idle', 0); g.updateMatrixWorld(true); bone('Head').getWorldPosition(h); hat.position.set(h.x, h.y + 0.135, h.z + 0.012); hat.rotation.x = -0.06; g.updateMatrixWorld(true); bone('Head').attach(hat);
    hat.traverse(o => { o.castShadow = true; });
  }
  return { g, A, panel,
    /* body、cloth：A.blend 的動作清單；num：要顯示的號碼（null＝不顯示） */
    update(body, cloth, num) {
      A.blend(body); M.blend(cloth); g.updateMatrixWorld(true);
      g.worldToLocal(hand.getWorldPosition(h)); g.worldToLocal(elbow.getWorldPosition(e));
      hold.rotation.set(0, -0.15, Math.atan2(h.y - e.y, h.x - e.x) * 0.55);
      hold.position.copy(h).sub(grip.set(-0.44, 0, 0).applyEuler(hold.rotation)); hold.position.y -= 0.03;
      panel.visible = num !== null; if (num !== null && panel.material.map !== texs[num]) panel.material.map = texs[num];
    } };
}
/* 演出變化：0 西班牙鬥牛、1 暴龍衝刺（衝的是暴龍）、2 牛仔牧場（木頭圍欄、牛仔、黃昏、Yee-haw!） */
function bull(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'bull'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  sky(S, V === 2 ? { top: '#3a5aa8', mid: '#ffb07a', bot: '#ffe0a0', sun: [-0.5, 0.12, -0.7], sunCol: '#ffcf8a' } : { top: '#2a6fd6', mid: '#8cc4ff', bot: '#ffe0b0', sun: [-0.5, 0.45, -0.7], sunCol: '#fff1c8' });
  S.fog = new THREE.Fog('#e9d6b6', 30, 90);
  const sandTex = canvasTex(512, 512, (g, w) => { g.fillStyle = '#d8b27a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${120 + Math.random() * 80},${80 + Math.random() * 60},40,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping; sandTex.repeat.set(8, 8);
  ground(S, '#ffffff', { mat: mat('#ffffff', { map: sandTex, r: 0.95, cc: 0 }), r: 40 });
  lights(S, { key: '#fff0d6', keyI: 3.0, keyPos: [-6, 12, 5], rim: '#ffd9a0', rimI: 1.2, hemiSky: '#a8ccff', hemiGround: '#a07850', hemiI: 0.8, size: 11 });
  // 圍欄（紅白相間）與看台
  const wallTex = canvasTex(1024, 64, (g, w, h) => { for (let i = 0; i < 32; i++) { g.fillStyle = V === 2 ? `hsl(28, 45%, ${30 + (i % 3) * 5}%)` : i % 2 ? '#b8102a' : '#f6efe2'; g.fillRect(i * w / 32, 0, w / 32, h); } g.fillStyle = '#5a3a1a'; g.fillRect(0, 0, w, 6); if (V === 2) for (let i = 0; i < 32; i++) g.fillRect(i * w / 32, 0, 3, h); });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(3, 1);
  mesh(new THREE.CylinderGeometry(9, 9, 1.3, 96, 1, true), mat('#ffffff', { map: wallTex, r: 0.6, side: THREE.DoubleSide }), 0, 0.65, 0, S);
  const railM = mat(V === 2 ? '#6a4426' : '#7a1020', { r: 0.6, cc: 0.3 });
  mesh(new THREE.TorusGeometry(9, 0.07, 8, 96), railM, 0, 1.33, 0, S).rotation.x = Math.PI / 2;
  const post = new THREE.InstancedMesh(rbox(0.16, 1.45, 0.16, 0.03), railM, 36), pm = new THREE.Matrix4(); post.castShadow = true;
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; pm.makeRotationY(-a).setPosition(Math.cos(a) * 9.07, 0.72, Math.sin(a) * 9.07); post.setMatrixAt(i, pm); }
  S.add(post);
  // 看台：每一階有立面與可以站的踏面
  for (let r = 0; r < 6; r++) {
    mesh(new THREE.CylinderGeometry(10 + r * 1.2, 10 + r * 1.2, 0.72, 96, 1, true), mat(r % 2 ? '#8a5a3a' : '#a26a44', { r: 0.9, side: THREE.DoubleSide }), 0, 1.24 + r * 0.7, 0, S, false);
    const step = mesh(new THREE.RingGeometry(10 + r * 1.2, 11.24 + r * 1.2, 96, 1), mat(r % 2 ? '#a87850' : '#bc8458', { r: 0.9 }), 0, 1.6 + r * 0.7, 0, S, false); step.rotation.x = -Math.PI / 2; step.receiveShadow = true;
  }
  // 牛仔牧場：沿著圍欄長的仙人掌
  if (V === 2) for (const [a, h, ry] of [[-2.35, 2.5, 0.3], [-2.05, 1.7, 1.9], [-1.25, 2.0, 2.6], [-0.85, 2.7, 1.1], [-2.95, 1.9, 0.8], [-0.2, 2.1, 2.0]]) plant(S, 'cactus', h, Math.cos(a) * 8.1, -0.03, Math.sin(a) * 8.1, ry);
  // 觀眾
  const crowdN = 400, crowd = makeCrowd(S, crowdN, R), cdat = [];
  for (let i = 0; i < crowdN; i++) { const row = i % 6, a = (Math.floor(i / 6) + 0.5 * (row % 2) + R.range(-0.2, 0.2)) / Math.ceil(crowdN / 6) * TAU, rr = 10.5 + row * 1.2, x = Math.cos(a) * rr, z = Math.sin(a) * rr; cdat.push({ x, z, y: 1.6 + row * 0.7, ph: R() * TAU, yaw: Math.atan2(-x, -z) + R.range(-0.3, 0.3), s: R.range(0.92, 1.12) }); }
  // 鬥牛士與紅布：公牛的跑道在 z＝LZ，鬥牛士站在後面；亮號碼時整個人往後方轉半圈，布幔掃過身後，不會切進跑道
  const LZ = 0.5, MX = 0.45, MZ = -1.0;
  const backTex = nums.map(n => textTex(String(n), { w: 512, h: 456, bg: ['#ffd34d', '#ffae1a'], radius: 0, fg: '#7a0b0b', stroke: '#fff4c2', sw: 14, size: 300 }));
  S.userData.tex = backTex;
  const MT = makeMatador(backTex, V === 2);
  let mt = null, cape = null, capeGeo = null, capeBase = null, back = null;
  if (MT) { S.add(MT.g); MT.g.position.set(MX, 0, MZ); }
  else {
    mt = makePerson(V === 2 ? { suit: '#8a5a3a', trim: '#c8c8d0', hat: 'cowboy' } : { suit: '#14215a', trim: '#ffd34d', hat: 'montera' }); S.add(mt.g); mt.g.position.set(0, 0, MZ);
    cape = group(S, 0, 1.35, MZ + 0.3);
    capeGeo = new THREE.PlaneGeometry(1.6, 1.15, 18, 12); capeGeo.translate(0.8, -0.5, 0);
    capeBase = capeGeo.attributes.position.array.slice();
    mesh(capeGeo, mat('#d0081f', { r: 0.6, sheen: '#ff6070', side: THREE.FrontSide }), 0, 0, 0, cape);
    back = mesh(capeGeo, mat('#ffffff', { map: backTex[0], r: 0.6, side: THREE.BackSide }), 0, 0, 0, cape);
    mesh(cyl(0.025, 0.025, 1.8, 8), metal('#c8b48a', 0.3), 0.8, 0.02, 0, cape).rotation.z = Math.PI / 2;
  }
  const B = makeBull(V === 1 ? 'trex' : 'bull'); S.add(B.b);
  const TR = B.A && B.A.clips.includes('TRex_Run');   // 暴龍模型
  // 每一趟：方向交替，x 從遠端衝到另一端；越過紅布那一刻慢動作
  const passX = (i, t) => {
    const dir = i % 2 ? -1 : 1, d = t - times[i], h = 0.28, vs = 2.4, vf = 9;
    const g = Math.abs(d) < h ? d * vs : Math.sign(d) * (h * vs + (Math.abs(d) - h) * vf);
    return { dir, x: clamp(g, -7.2, i === k - 1 ? 7.4 : 7.2) * dir };
  };
  const dust = new Particles(1400, { shape: 'smoke', add: false, drag: 1.2, grow: 2.5, gravity: [0, 0.2, 0], opacity: 0.55, fadeOut: 0.3 });
  const steam = new Particles(200, { shape: 'smoke', add: false, drag: 2, grow: 3, opacity: 0.4 });
  times.forEach((T0, i) => {
    const dir = i % 2 ? -1 : 1, x0 = -7.2 * dir;
    for (let j = 0; j < 4; j++) dust.burst({ t: T0 - 1.9 + j * 0.15, n: 25, at: [x0 + dir * 0.9, 0.1, LZ], r: 0.2, dir: [-dir, 0.6, 0], cone: 0.6, speed: [0.8, 2.2], life: [0.8, 1.4], size: [0.4, 0.8], colors: ['#c9a06a', '#b38a58'], k: 1, R });
    for (let j = 0; j < 14; j++) { const tt = T0 - 1.4 + j * 0.13, p = passX(i, tt); dust.burst({ t: tt, n: 14, at: [p.x, 0.1, LZ], r: 0.3, dir: [-dir, 0.5, 0], cone: 0.8, speed: [0.5, 2], life: [0.7, 1.3], size: [0.5, 1.0], colors: ['#c9a06a', '#d8b27a'], k: 1, R }); }
    steam.burst({ t: T0 - 1.7, n: 20, at: [x0 + dir * 1.6, 1.0, LZ], dir: [dir, -0.2, 0], cone: 0.3, speed: [1, 2], life: [0.5, 0.9], size: [0.15, 0.3], colors: ['#ffffff'], k: 1, R });
  });
  const lastDir = (k - 1) % 2 ? -1 : 1, crashT = last + 1.15;
  dust.burst({ t: crashT, n: 120, at: [lastDir * 8.9, 0.6, LZ], r: 0.5, speed: [1, 4], life: [0.9, 1.8], size: [0.6, 1.3], colors: ['#c9a06a', '#e2c08c'], k: 1, R });
  dust.done(); steam.done(); S.add(dust.points, steam.points);
  const planks = new Debris(rbox(0.5, 0.12, 0.06, 0.02), mat('#b8102a', { r: 0.6 }), Array.from({ length: 16 }, (_, i) => ({ p: [lastDir * 8.9, 0.6 + R() * 0.6, LZ + R.range(-0.5, 0.5)], v: [-lastDir * R.range(1, 3), R.range(2, 5), R.range(-2, 2)], t0: crashT, spin: [R.range(-9, 9), R.range(-9, 9), R.range(-9, 9)], floor: 0.05, bounce: 0.3, color: i % 2 ? '#f6efe2' : '#b8102a' })));
  S.add(planks.mesh);
  const stars = [0, 1, 2].map(i => { const s = label('★', { w: 128, h: 128, fg: '#ffe14d', size: 110, width: 0.35, emit: 2 }); S.add(s); return s; });
  const ole = label(['Olé!', 'ROAR!', 'Yee-haw!'][V], { w: 1024, h: 384, fg: '#ffd34d', stroke: '#8a0a1a', sw: 26, glow: '#ff8a2a', font: '"Georgia", serif', size: 250, width: 2.6, emit: 1.4 });
  S.add(ole);
  const conf = new Confetti(500); conf.burst({ t: last + 0.2, n: 500, at: [0, 6, 0], dir: [0, -1, 0], cone: 1.3, speed: [1, 2], r: 12, R, colors: ['#ff2a4a', '#ffd34d', '#ffffff'] }); conf.done(); S.add(conf.mesh);
  // 運鏡
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.8, [0, 9, 13], [0, 0.5, 0], [3, 3.2, 8], [0, 1, 0], 40, 38, 'out');
  const f0 = times[0] - 1.9;
  if (f0 > 2.0) shot(keys, 1.8, f0, [1.5, 1.6, 2.6], [0.75, 1.45, -1], [1.1, 1.7, 2.2], [0.7, 1.55, -1], 34, 32);
  times.forEach((T0, i) => {
    const dir = i % 2 ? -1 : 1, x0 = -7.2 * dir, nx = i < k - 1 ? times[i + 1] - 1.9 : last + 0.7;
    shot(keys, T0 - 1.9, T0 - 1.1, [x0 + dir * 3.4, 0.6, 3.0], [x0 + dir * 0.6, 1.0, LZ], [x0 + dir * 3.1, 0.7, 2.7], [x0 + dir * 0.6, 1.0, LZ], 38, 36);
    shot(keys, T0 - 1.1, T0 - 0.35, [-dir * 1.5, 0.45, 4.2], [x0 * 0.5, 1.0, LZ], [-dir * 0.8, 0.55, 4.6], [x0 * 0.15, 1.0, LZ], 40, 38, 'lin');
    shot(keys, T0 - 0.35, T0 + 0.45, [-dir * 2.6, 1.3, 6.6], [0, 1.1, -0.2], [dir * 0.6, 1.25, 6.2], [0, 1.1, -0.2], 34, 34, 'lin');
    shot(keys, T0 + 0.45, nx, [-0.4, 1.2, 2.8], [-0.62, 1.0, -1.1], [-0.55, 1.1, 2.3], [-0.68, 0.97, -1.1], 36, 34, 'out');
  });
  shot(keys, last + 0.7, last + 1.7, [lastDir * 3.6, 1.6, 4.6], [lastDir * 7.6, 1.0, LZ], [lastDir * 4.4, 1.3, 4.0], [lastDir * 7.8, 1.0, LZ], 42, 38);
  shot(keys, last + 1.7, dur + 0.5, [lastDir * 5.0, 1.1, 3.6], [lastDir * 7.9, 1.1, LZ], [lastDir * 5.3, 1.0, 3.3], [lastDir * 7.9, 1.1, LZ], 36, 34);
  const rig = track(keys), cuts = keys.filter(q => q.cut).map(q => q.t);
  const pa = capeGeo?.attributes.position;
  return {
    scene: S, camera: cam,
    update(t, H) {
      // 公牛：決定現在是哪一趟
      let i = 0; while (i < k - 1 && t > times[i] + 0.9) i++;
      const P = passX(i, t), T0 = times[i], dir = P.dir;
      const charging = t > T0 - 1.45, crashed = i === k - 1 && t > crashT;
      let bx = charging ? P.x : -7.2 * dir;
      if (crashed) bx = dir * 7.4;
      B.b.position.set(bx, 0, LZ);
      const turn = i > 0 ? ease.inOut(seg(t, times[i - 1] + 0.9, times[i - 1] + 1.5)) : 1;
      B.b.rotation.y = dir > 0 ? (i > 0 ? Math.PI * (1 - turn) : 0) : Math.PI * turn;
      const gallop = charging && !crashed ? t * 14 : 0, paw = !charging && t > T0 - 1.95 ? Math.sin(t * 18) : 0;
      if (B.A) {
        // 模型動作：刨地（踢腿）→ 奔馳（步伐跟著實際跑的距離，慢動作時腳也變慢）→ 撞牆倒地
        const run = Math.abs(P.x + 7.2 * dir);
        if (TR) {
          // 暴龍：吼叫準備 → 狂奔 → 撞牆倒地
          if (crashed) B.A.blend([['TRex_Death', (t - crashT) * 1.2, 1, false]]);
          else if (charging) B.A.pose('TRex_Run', run / 3.6 * B.A.dur('TRex_Run'));
          else if (t > T0 - 1.95) B.A.pose('TRex_Attack', (t - (T0 - 1.95)) * 1.2);
          else B.A.pose('TRex_Idle', t);
        }
        else if (crashed) B.A.blend([['Death', (t - crashT) * 1.2, 1, false]]);
        else if (charging) B.A.pose('Gallop', run / 3.2 * B.A.dur('Gallop'));
        else if (t > T0 - 1.95) B.A.pose('Attack_Kick', (t - (T0 - 1.95)) * 1.6);
        else B.A.pose('Idle_Headlow', t);
      }
      B.legs.forEach((l, j) => { l.rotation.z = (j % 2 ? 1 : -1) * Math.sin(gallop + (j > 1 ? 1.6 : 0)) * (charging ? 0.7 : 0) + (j === 0 ? paw * 0.6 : 0); });
      B.b.position.y = !B.A && charging && !crashed ? Math.abs(Math.sin(gallop)) * 0.12 : 0;
      B.head.rotation.z = charging ? -0.35 : -0.15 + 0.1 * Math.sin(t * 3);
      B.tail.rotation.z = Math.sin(t * 9) * 0.5;
      if (crashed) { const u = seg(t, crashT, crashT + 0.5); B.b.rotation.x = 0; B.b.scale.set(1 - 0.25 * bell(seg(t, crashT, crashT + 0.25)), 1 + 0.15 * bell(seg(t, crashT, crashT + 0.25)), 1); B.head.rotation.x = Math.sin(t * 5) * 0.2 * u; }
      else B.b.scale.set(1, 1, 1);
      stars.forEach((s, j) => { const on = crashed && t > crashT + 0.2; s.visible = on; const a = t * 4 + j * TAU / 3, hp = (B.skull || B.head).getWorldPosition(V3()); s.position.set(hp.x + Math.cos(a) * 0.55, hp.y + (B.skull ? 0.5 : 0.6) + Math.sin(t * 6 + j) * 0.05, hp.z + Math.sin(a) * 0.55); s.quaternion.copy(cam.quaternion); });
      // 紅布：平常輕飄，衝過時甩一圈露出背面號碼
      const sw = ease.inOut(seg(t, T0 - 0.12, T0 + 0.4)) * (1 - ease.inOut(seg(t, T0 + 1.2, T0 + 1.6)));
      const showN = clamp(times.findIndex(h => t < h + 1.4), 0, k - 1);
      if (MT) {
        // 挑釁抖布 → 公牛掠過時轉身引布 → 布幔背面亮號碼 → 轉回來；最後慶祝、鞠躬
        const cite = smooth(seg(t, T0 - 2.0, T0 - 1.7)) * (1 - smooth(seg(t, T0 - 0.45, T0 - 0.2))), pass = smooth(seg(t, T0 - 0.4, T0 - 0.15)) * (1 - smooth(seg(t, T0 + 0.75, T0 + 1.05)));
        const cel = smooth(seg(t, last + 1.7, last + 2.0)), rest = 1 - Math.max(cite, pass, cel);
        MT.g.rotation.y = Math.PI * sw;
        MT.update([['Idle', t, rest], ['Cite', t, cite], ['Pase', t - (T0 - 0.3), pass * (1 - cel), false], ['Celebrate', t, cel]],
          [['Idle', t, Math.max(rest, cel)], ['Shake', t, cite], ['Swing', t - (T0 - 0.25), pass * (1 - cel), false]], sw > 0.45 ? showN : null);
      } else {
        cape.rotation.y = Math.PI * sw + 0.12 * Math.sin(t * 1.3);
        if (back.material.map !== backTex[showN]) back.material.map = backTex[showN];
        const amp = 0.06 + 0.25 * bell(seg(t, T0 - 0.2, T0 + 0.6));
        for (let v = 0; v < pa.count; v++) { const x = capeBase[v * 3], y = capeBase[v * 3 + 1]; pa.setZ(v, Math.sin(x * 4 - t * 7) * amp * (x / 1.6) + Math.sin(y * 3 + t * 5) * 0.03 * (x / 1.6)); pa.setY(v, y - 0.08 * (x / 1.6) * bell(seg(t, T0 - 0.2, T0 + 0.6))); }
        pa.needsUpdate = true; capeGeo.computeVertexNormals();
        mt.g.rotation.y = 0.35 * sw; mt.arm.rotation.x = -0.2 - 0.4 * sw;
      }
      // 觀眾跳動（Olé 時更起勁）
      const hype = Math.max(0.15, ...times.map(h => bell(seg(t, h, h + 1.0))), t > last + 0.2 ? 0.8 : 0);
      cdat.forEach((c, j) => crowd.set(j, c.x, c.y + Math.max(0, Math.sin(t * 9 + c.ph)) * 0.25 * hype, c.z, c.yaw, c.s)); crowd.done();
      const oi = times.findIndex(h => t > h + 0.05 && t < h + 1.2);
      ole.visible = oi >= 0;
      if (oi >= 0) { const u = seg(t, times[oi] + 0.05, times[oi] + 0.4); ole.position.set(0, 3.1 + 0.2 * u, -0.7); ole.scale.setScalar(ease.outBack(u, 3) * (1 - seg(t, times[oi] + 1.0, times[oi] + 1.2))); ole.quaternion.copy(cam.quaternion); }
      dust.update(t); steam.update(t); planks.update(t); conf.update(t);
      const crashShake = 0.25 * bell(seg(t, crashT, crashT + 0.5));
      rig(cam, t, { shake: H.shake + crashShake + (charging && !crashed ? 0.02 : 0), hand: 0.035 });
      const cf = cutFx(t, cuts);
      const slow = bell(seg(t, T0 - 0.3, T0 + 0.3));
      return { flash: cf.flash, zoom: cf.zoom + slow * 0.05, zoomC: [0.5, 0.5], bloom: 0.7, exposure: 1.0, vignette: 0.5, sat: 1.15, ca: 0.002 + slow * 0.006 };
    }
  };
}

/* ======================================================================
   4. 母雞下蛋：用力 → 噗！蛋滾出來 → 裂縫透光 → 蛋殼彈開、號碼球升起 → 最後母雞累到昏倒
   ====================================================================== */
function makeHen() {
  // 主角母雞：自製的 Meshy 母雞（綁好骨架，動作名稱同 Quaternius 小雞）；沒載到就用小雞模型，再不行用程式產生的
  const A = makeActor('hen', { height: 1.6, yaw: Math.PI / 2 }) || makeActor('chicken', { height: 1.55, yaw: Math.PI / 2 });
  if (A) {
    const h = new THREE.Group(), body = group(h); body.add(A.root);
    const head = group(body, 0.5, 1.2, 0), wings = [group(body), group(body)], legs = [group(h), group(h)], beak = group(head);
    return { h, body, head, wings, legs, beak, A };
  }
  const h = new THREE.Group(), white = mat('#fbf7ef', { r: 0.7, sheen: '#ffffff' }), red = mat('#e8262f', { r: 0.4, cc: 0.4 }), orange = mat('#ffa21f', { r: 0.4 });
  const body = group(h);
  mesh(sphere(0.75, 32, 24), white, 0, 0.75, 0, body).scale.set(1.15, 0.9, 1);
  for (let i = 0; i < 4; i++) { const f = mesh(sphere(0.32, 16, 12), white, -0.85 - i * 0.04, 1.05 + i * 0.13, (i - 1.5) * 0.12, body); f.scale.set(0.5, 1.1, 0.35); f.rotation.z = 0.5 - i * 0.1; }
  const wings = [-1, 1].map(s => { const w = group(body, -0.05, 0.85, s * 0.68); mesh(sphere(0.42, 20, 14), white, -0.1, 0, 0, w).scale.set(1.2, 0.75, 0.3); return w; });
  const head = group(body, 0.72, 1.32, 0);
  mesh(sphere(0.36, 28, 20), white, 0, 0, 0, head);
  for (let i = 0; i < 3; i++) mesh(sphere(0.11, 14, 10), red, -0.08 + i * 0.1, 0.33 + (i === 1 ? 0.05 : 0), 0, head);
  mesh(sphere(0.08, 12, 8), red, 0.3, -0.2, 0, head).scale.set(0.7, 1.3, 0.7);
  const beak = mesh(new THREE.ConeGeometry(0.1, 0.26, 16), orange, 0.38, -0.02, 0, head); beak.rotation.z = -Math.PI / 2;
  const ey = eyes(head, { r: 0.08, gap: 0.2, y: 0.08, z: 0.22 });
  ey.forEach(e => { e.e.rotation.y = Math.PI / 2 * 0.65; e.e.position.set(0.2, 0.08, e.e.position.x * 1.2); });
  const legs = [-1, 1].map(s => { const l = group(h, 0.1, 0.25, s * 0.25); mesh(cyl(0.04, 0.04, 0.4, 8), orange, 0, -0.1, 0, l); mesh(sphere(0.1, 10, 8), orange, 0.08, -0.3, 0, l).scale.set(1.4, 0.3, 1); return l; });
  h.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { h, body, head, wings, legs, beak };
}
function eggGeo(top) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const v = i / 24, y = -Math.cos(v * Math.PI), r = Math.sin(v * Math.PI) * (0.82 + 0.18 * (1 - (y + 1) / 2)); pts.push([Math.max(0.0001, r * 0.3), y * 0.4]); }
  const cut = 0.06, sel = pts.filter(p => (top ? p[1] >= cut - 1e-6 : p[1] <= cut + 1e-6));
  if (top) sel.unshift([interpR(pts, cut), cut]); else sel.push([interpR(pts, cut), cut]);
  return lathe(sel, 40);
}
// 蛋殼切口的一圈邊（外殼到內殼之間的厚度），讓打開的蛋看得出是一整個殼
function eggRim() {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const v = i / 24, y = -Math.cos(v * Math.PI), r = Math.sin(v * Math.PI) * (0.82 + 0.18 * (1 - (y + 1) / 2)); pts.push([Math.max(0.0001, r * 0.3), y * 0.4]); }
  const r0 = interpR(pts, 0.06), g = new THREE.RingGeometry(r0 * 0.93, r0 * 1.002, 40);
  g.rotateX(-Math.PI / 2);
  return g;
}
function interpR(pts, y) { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y) { const a = pts[i - 1], b = pts[i]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); } return 0.3; }
/* 演出變化：0 農場母雞、1 金蛋母雞（下的是金蛋，裂開噴金光）、2 雞媽媽與小雞（每顆蛋裡除了號碼球還蹦出一隻小雞，最後小雞一起跳舞） */
function hen(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'hen'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  sky(S, { top: '#5aa8ff', mid: '#bfe3ff', bot: '#fff1d0', sun: [0.6, 0.35, -0.6], sunCol: '#fff4d0' });
  S.fog = new THREE.Fog('#cfe6f5', 18, 60);
  const grassTex = canvasTex(512, 512, (g, w) => { g.fillStyle = '#6cbf4a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 6000; i++) { g.strokeStyle = `hsla(${90 + Math.random() * 30},60%,${30 + Math.random() * 25}%,.6)`; const x = Math.random() * w, y = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 3 - 1.5, y - 6); g.stroke(); } });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(10, 10);
  ground(S, '#fff', { mat: mat('#ffffff', { map: grassTex, r: 0.95, cc: 0 }) });
  lights(S, { key: '#fff3dc', keyI: 3.0, keyPos: [5, 10, 7], rim: '#ffe8c0', rimI: 1.4, hemiSky: '#bfe0ff', hemiGround: '#5a8a3a', hemiI: 0.9, size: 6 });
  // 穀倉、圍欄、稻草堆
  makeBarn(S, -4.5, -7, { d: 3 });
  for (let i = 0; i < 14; i++) { const x = -7 + i * 1.1; mesh(rbox(0.12, 1.0, 0.12, 0.03), mat('#e8d9b8', { r: 0.8 }), x, 0.5, -3.2, S); }
  for (const y of [0.4, 0.8]) mesh(rbox(15.4, 0.1, 0.06, 0.02), mat('#e8d9b8', { r: 0.8 }), 0.15, y, -3.2, S);
  const hay = mat('#e9c35a', { r: 0.95 });
  // 圍欄後面的蘋果樹與向日葵、菜園的南瓜
  for (const [x, z, h, ry] of [[1.6, -7.4, 4.0, 0.4], [8.2, -6.6, 4.4, 2.1], [-9.2, -5.6, 4.2, 4.0]]) plant(S, 'appletree', h, x, 0, z, ry);
  for (let i = 0; i < 9; i++) plant(S, 'sunflower', 1.75 + 0.18 * (i % 3), [-2.2, -1.5, -0.7, 0.1, 0.9, 1.7, 2.5, 7.0, 7.8][i], 0, -3.75 - 0.25 * (i % 2), 0.25 * Math.sin(i * 2.4));
  for (const [x, z, h, ry] of [[3.6, -2.3, 0.6, 0.5], [-4.6, -2.2, 0.66, 2.4]]) plant(S, 'pumpkins', h, x, -0.03, z, ry);
  hayBale(S, 3.9, -4.6, 0.85, 1.2, 0.35); hayBale(S, 5.7, -5.2, 0.85, 1.2, -0.2);
  const tuft = new THREE.InstancedMesh(grassGeo(['#5fae42', '#7cc654', '#4c9a38']), leafMat(), 260), tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(); tuft.receiveShadow = true;
  for (let i = 0; i < 260; i++) { let x = R.range(-9, 9), z = R.range(-6, 2.6); if (Math.hypot(x, z + 0.6) < 1.9 || (z > 0.2 && Math.abs(x) < 3.4)) { x += Math.sign(x || 1) * 4; } const s = R.range(0.22, 0.42); tuft.setMatrixAt(i, tm.compose(V3(x, 0, z), tq.setFromEuler(te.set(0, R() * TAU, 0)), V3(s, s, s))); }
  S.add(tuft);
  // 巢
  const nest = group(S, 0, 0, -0.6);
  makeNest(nest, 0, 0.25, 0, 0.95, 0.32, [1, 1, 1]);
  const straw = new THREE.InstancedMesh(cyl(0.015, 0.015, 0.7, 4), hay, 160), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 160; i++) { const a = R() * TAU, r = 0.7 + R() * 0.55; e.set(R() * 3, R() * 3, R() * 3); straw.setMatrixAt(i, m4.compose(V3(Math.cos(a) * r, 0.2 + R() * 0.35, Math.sin(a) * r), q.setFromEuler(e), V3(1, 1, 1))); }
  nest.add(straw);
  const Hn = makeHen(); nest.add(Hn.h); Hn.h.position.set(0, 0.15, 0); Hn.h.rotation.y = -Math.PI / 2 + 0.25;
  // 農婦：在旁邊陪產、蛋一裂開就拍手；腳邊放著裝蛋的籃子
  const FW = makeActor('farmerw', { height: 1.72 });
  if (FW) {
    FW.root.position.set(-2.15, 0, -1.0); FW.root.rotation.y = 1.15; S.add(FW.root);
    const bk = group(S, -1.75, 0, 0.15), wv = mat('#b9803e', { r: 0.9 });
    for (let j = 0; j < 6; j++) mesh(new THREE.TorusGeometry(0.2 + j * 0.014, 0.026, 8, 30), j % 2 ? wv : mat('#a06a30', { r: 0.9 }), 0, 0.03 + j * 0.044, 0, bk).rotation.x = Math.PI / 2;
    mesh(cyl(0.2, 0.19, 0.03, 26), wv, 0, 0.015, 0, bk); mesh(new THREE.TorusGeometry(0.25, 0.02, 8, 26, Math.PI), wv, 0, 0.26, 0, bk).rotation.y = 0.5;
    for (const [x, z, y] of [[-0.09, 0.05, 0.2], [0.09, 0.06, 0.2], [0, -0.09, 0.2], [0.01, 0.02, 0.29]]) mesh(sphere(0.085, 18, 14), mat(V === 1 ? '#ffc43a' : '#fff3e0', { r: 0.35, cc: 0.6, m: V === 1 ? 0.8 : 0 }), x, y, z, bk).scale.set(1, 1.25, 1);
  }
  // 蛋
  const spots = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fff8ea'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(200,150,100,${0.2 + Math.random() * 0.3})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 0, 7); g.fill(); } });
  const crackTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.47 + (x / 32 % 2 ? -18 : 18)); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 6; i++) { const x = 40 + i * 80; g.beginPath(); g.moveTo(x, h * 0.47); g.lineTo(x + 20, h * 0.3); g.lineTo(x + 8, h * 0.18); g.stroke(); } }, false);
  const eggTop = eggGeo(true), eggBot = eggGeo(false), rimG = eggRim();
  // 蛋殼內側（外殼只畫正面，打開後從開口看進去會變透明，看起來只剩半個殼）：內殼用背面材質、稍微縮小，加上切口邊
  const inM = mat(V === 1 ? '#ffe08a' : '#fff3dc', { r: 0.6, side: THREE.BackSide, e: V === 1 ? '#ffcf4a' : '#ffe9c4', ei: 0.25 }), rimM = mat(V === 1 ? '#ffd45a' : '#fffaf0', { r: 0.5, side: THREE.DoubleSide });
  const eggs = nums.map((n, i) => {
    const g = group(S), em = V === 1 ? new THREE.MeshPhysicalMaterial({ color: '#ffc43a', metalness: 1, roughness: 0.18, clearcoat: 1, emissive: new THREE.Color('#fff0a0'), emissiveIntensity: 0 }) : mat('#ffffff', { map: spots, r: 0.35, cc: 0.6, e: '#ffcf6a', ei: 0 }); em.emissiveMap = crackTex;
    const bot = mesh(eggBot, em, 0, 0, 0, g), topG = group(g, 0, 0.06, 0), top = mesh(eggTop, em, 0, -0.06, 0, topG);
    mesh(eggBot, inM, 0, 0, 0, g, false).scale.set(0.93, 0.97, 0.93); mesh(rimG, rimM, 0, 0.06, 0, g, false);
    mesh(eggTop, inM, 0, -0.06, 0, topG, false).scale.set(0.93, 0.97, 0.93); mesh(rimG, rimM, 0, 0, 0, topG, false);
    const b = ball(n, 0.24); g.add(b);
    const glw = halo('#ffd27a', 1.6, 2); g.add(glw);
    const chick = V === 2 ? makeActor('chicken', { height: 0.34 }) : null;
    if (chick) { chick.root.visible = false; g.add(chick.root); }
    return { g, em, topG, b, glw, chick, x: (i - (k - 1) / 2) * 0.95, T0: times[i] };
  });
  const sp = new Particles(V === 1 ? 1600 : 900, { shape: 'star', gravity: [0, -3.5, 0], drag: 1.2 });
  const feathers = new Particles(300, { shape: 'smoke', add: false, gravity: [0, -0.6, 0], drag: 1.5, opacity: 0.9 });
  eggs.forEach((o, i) => { sp.burst({ t: o.T0, n: 90, at: [o.x, 0.5, 1.1], r: 0.15, speed: [1.5, 4.5], life: [0.5, 1.2], size: [0.04, 0.11], colors: ['#fff6c8', '#ffd34d', ballColor(nums[i])], k: 3, R }); feathers.burst({ t: o.T0 - 0.55, n: 20, at: [0.2, 0.9, -0.4], r: 0.4, speed: [0.5, 1.6], life: [1, 1.8], size: [0.06, 0.12], colors: ['#ffffff'], k: 1.1, R }); });
  if (V === 1) eggs.forEach(o => sp.burst({ t: o.T0 + 0.02, n: 120, at: [o.x, 0.5, 1.1], r: 0.1, speed: [2, 5.5], life: [0.6, 1.4], size: [0.05, 0.12], colors: ['#ffe27a', '#fff6c8', '#ffb000'], k: 3, R }));
  feathers.burst({ t: last + 1.0, n: 60, at: [0, 1.0, -0.6], r: 0.5, speed: [1, 3], life: [1.2, 2], size: [0.08, 0.14], colors: ['#ffffff'], k: 1.1, R });
  sp.done(); feathers.done(); S.add(sp.points, feathers.points);
  const sweat = label('💦', { w: 128, h: 128, size: 110, width: 0.4, emit: 1 }); S.add(sweat);
  const stars = [0, 1, 2].map(() => { const s = label('★', { w: 128, h: 128, fg: '#ffe14d', size: 110, width: 0.3, emit: 2 }); S.add(s); return s; });
  const show = new Showcase(S, { size: 1.8 });
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.6, [-3.5, 3.2, 7.5], [0, 0.8, -0.4], [-1.6, 1.8, 5.2], [0, 0.9, -0.4], 38, 36, 'out');
  const f0 = times[0] - 1.35;
  if (f0 - 1.6 > 1.5) shot(keys, 1.6, f0, [2.4, 1.6, 1.4], [0.2, 1.3, -0.5], [2.0, 1.5, 1.2], [0.2, 1.3, -0.5], 34, 32);
  times.forEach((T0, i) => {
    const o = eggs[i], nx = i < k - 1 ? times[i + 1] - 1.35 : last + 0.8;
    shot(keys, T0 - 1.35, T0 - 0.6, [2.6, 1.35, 1.0], [0, 1.05, -0.55], [2.2, 1.3, 0.8], [0, 1.1, -0.55], 36, 32);
    shot(keys, T0 - 0.6, T0 + 0.9, [o.x * 0.7 + 0.4, 0.9, 3.4], [o.x, 0.5, 1.1], [o.x * 0.8 + 0.2, 1.05, 3.1], [o.x, 0.75, 1.1], 38, 36, 'out');
    if (nx - (T0 + 0.9) > 0.25) shot(keys, T0 + 0.9, nx, [0, 1.6, 4.6], [0, 0.7, 0.3], [0.3, 1.5, 4.2], [0, 0.7, 0.3], 40, 40);
  });
  shot(keys, last + 0.8, dur + 0.5, [2.4, 1.3, 3.3], [0, 0.8, -0.3], [3.2, 2.0, 4.6], [0, 0.8, -0.1], 38, 40);
  const rig = track(keys), cuts = keys.filter(q => q.cut).map(q => q.t);
  return {
    scene: S, camera: cam,
    update(t, H) {
      let strain = 0, plop = 0;
      times.forEach(T0 => { strain = Math.max(strain, bell(seg(t, T0 - 1.35, T0 - 0.55))); plop = Math.max(plop, bell(seg(t, T0 - 0.6, T0 - 0.4))); });
      const faint = ease.outBounce(seg(t, last + 1.0, last + 1.6));
      Hn.body.scale.set(1 + 0.12 * strain * Math.sin(t * 30) - 0.1 * plop, 1 - 0.15 * strain + 0.2 * plop, 1 + 0.1 * strain);
      Hn.h.rotation.z = faint * 1.9; Hn.h.position.y = 0.15 + faint * 0.45;
      Hn.head.rotation.z = 0.15 * Math.sin(t * 4) + strain * 0.3;
      Hn.wings.forEach((w, j) => { w.rotation.x = (j ? -1 : 1) * (0.2 + 0.9 * Math.max(plop, faint > 0 ? 0 : bell(seg(t, last + 0.2, last + 0.9))) * Math.abs(Math.sin(t * 25))); });
      Hn.legs.forEach((l, j) => { l.rotation.z = faint * (j ? 0.5 : 0.8) * Math.sin(t * 8 + j); });
      if (FW) {
        const kn = Math.max(0, ...times.map(h => smooth(seg(t, h - 1.5, h - 1.1)) * (1 - smooth(seg(t, h - 0.15, h + 0.15))))), cl = Math.max(0, ...times.map(h => smooth(seg(t, h - 0.05, h + 0.2)) * (1 - smooth(seg(t, h + 1.0, h + 1.3))))), end = smooth(seg(t, last + 0.7, last + 0.95)), hi = 1 - smooth(seg(t, 1.5, 1.9));
        FW.blend([['Idle', t, Math.max(0, (1 - kn - cl) * (1 - end) * (1 - hi))], ['Wave', t, hi], ['Kneel', t, kn * (1 - hi)], ['Clap', t, cl * (1 - end)], ['Cheer', t, end]]);
      }
      if (Hn.A) {
        // 模型動作：用力時搖頭（No）、蛋噗出來那下跳一下、最後跳舞慶祝 → 昏倒
        const plopI = times.findIndex(T0 => t > T0 - 0.62 && t < T0 - 0.2);
        if (faint > 0) Hn.A.pose('Death', (t - (last + 1.0)) * 1.2, false);
        else if (plopI >= 0) Hn.A.pose('Jump', (t - (times[plopI] - 0.62)) * 1.0, false);
        else if (strain > 0.15) Hn.A.pose('No', t * 1.6);
        else if (t > last + 0.2) Hn.A.pose('Dance', t);
        else Hn.A.pose('Idle', t);
      }
      sweat.visible = strain > 0.2; sweat.position.set(-0.4, 2.2 + 0.1 * Math.sin(t * 6), -0.2); sweat.quaternion.copy(cam.quaternion);
      stars.forEach((s, j) => { const on = t > last + 1.4; s.visible = on; const a = t * 4 + j * TAU / 3; s.position.set(0.15 + Math.cos(a) * 0.5, 2.25, -0.3 + Math.sin(a) * 0.5); s.quaternion.copy(cam.quaternion); });
      eggs.forEach(o => {
        const T0 = o.T0, born = t >= T0 - 0.55;
        o.g.visible = born;
        if (!born) return;
        const u = seg(t, T0 - 0.55, T0 - 0.35), roll = seg(t, T0 - 0.35, T0 - 0.15);
        const x = lerp(0.3, o.x, ease.out(Math.max(u, roll))), z = lerp(-0.2, 1.1, ease.out(Math.max(u, roll)));
        o.g.position.set(x, 0.4 + bell(u) * 0.35 + (u >= 1 ? 0.05 * bell(roll) : 0), z);
        const wob = bell(seg(t, T0 - 0.35, T0)) * Math.sin(t * 40) * 0.2;
        o.g.rotation.set(0, 0, wob + (1 - ease.out(roll)) * 1.4 * (u < 1 ? 1 : 0));
        o.em.emissiveIntensity = 6 * ease.in(seg(t, T0 - 0.3, T0)) * (1 - seg(t, T0, T0 + 0.2));
        const pop = seg(t, T0, T0 + 0.6);
        o.topG.position.set(-0.3 * pop, 0.06 + 1.6 * ease.out(pop) - 2.2 * pop * pop, 0.2 * pop); o.topG.rotation.z = pop * 4; o.topG.visible = pop < 0.98;
        const rise = ease.outBack(seg(t, T0, T0 + 0.5), 2);
        o.b.visible = t >= T0; o.b.position.set(0, 0.05 + 0.55 * rise + 0.03 * Math.sin(t * 3), 0); o.b.scale.setScalar(Math.max(0.01, rise)); o.b.rotation.set(0, (1 - rise) * 6 + 0.25 * Math.sin(t * 1.4), 0);
        o.glw.position.copy(o.b.position); o.glw.material.opacity = t >= T0 ? (V === 1 ? 0.2 : 0.08) + bell(seg(t, T0, T0 + 0.8)) * (V === 1 ? 0.6 : 0.3) : 0;
        if (o.chick) {
          // 小雞：蛋殼彈開後從蛋裡探出頭、跳出來站在蛋旁邊，最後跟著跳舞
          const C = o.chick, cu = seg(t, T0 + 0.25, T0 + 0.75);
          C.root.visible = t > T0 + 0.25;
          C.root.position.set(0.3 * ease.out(cu), lerp(-0.1, -0.38, ease.in(cu)) + 0.35 * bell(cu), 0.12 * cu);
          C.root.rotation.set(0, -o.g.rotation.y + 0.4 * Math.sin(t * 1.3 + o.x), -o.g.rotation.z);
          if (cu < 1) C.pose('Jump', cu * C.dur('Jump'), false);
          else if (t > last + 0.2) C.pose('Dance', t + o.x);
          else C.pose(clipOf(C, 'Yes', 'Idle'), t - T0);
        }
      });
      const si = times.findIndex(h => t >= h && t < h + 1.1);
      if (si >= 0) { show.g.position.set(eggs[si].x, 0.95, 0.7); show.update(t, times[si], times[si] + 0.8, cam); } else show.update(t, -9, -8);
      sp.update(t); feathers.update(t);
      rig(cam, t, { shake: H.shake + strain * 0.015 + 0.15 * bell(seg(t, last + 1.0, last + 1.3)), hand: 0.03 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.75, exposure: 1.02, vignette: 0.45, sat: 1.12 };
    }
  };
}

/* ======================================================================
   5. 扭蛋機：轉把手 → 扭蛋掉出滾到桌前 → 打開發光 → 號碼球浮起
   ====================================================================== */
/* 演出變化：0 粉紅扭蛋、1 星空扭蛋（深藍夜空店面、藍色機台、滿天星）、2 糖果扭蛋（薄荷綠機台、架上換成棒棒糖與糖果罐） */
function gacha(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'gacha'), last = times[k - 1], V = X.v;
  const PAL = [{ bg: '#ffd6e4', wall: '#ffb8d2', body: '#ff3b5c', rim: '#ff9ad0', hemi: '#ffe6f2', sign: 'GACHA', st: '#c4002b' },
    { bg: '#0a1030', wall: '#141c4a', body: '#2a5aff', rim: '#7ab0ff', hemi: '#6a7ac8', sign: 'STAR GACHA', st: '#1a2a8a' },
    { bg: '#d8fff0', wall: '#bff4e0', body: '#2ad0a0', rim: '#ffb0d8', hemi: '#e8fff4', sign: 'CANDY', st: '#d0307a' }][V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(PAL.bg); S.fog = new THREE.Fog(PAL.bg, 12, 30);
  const wood = canvasTex(512, 512, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d9a46c' : '#cf9860'; g.fillRect(0, i * w / 8, w, w / 8); } g.strokeStyle = 'rgba(90,50,20,.3)'; for (let i = 0; i < 80; i++) { g.beginPath(); const y = Math.random() * w; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 6, w * 2 / 3, y - 6, w, y); g.stroke(); } });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(4, 4);
  ground(S, '#fff', { mat: mat('#ffffff', { map: wood, r: 0.45, cc: 0.6 }) });
  lights(S, { key: '#fff1e0', keyI: V === 1 ? 1.8 : 2.6, keyPos: [3, 8, 6], rim: PAL.rim, rimI: 1.8, hemiSky: PAL.hemi, hemiGround: '#c48a5a', hemiI: V === 1 ? 0.6 : 0.9, size: 5 });
  // 背牆與架上小盒子
  mesh(new THREE.PlaneGeometry(30, 12), mat(PAL.wall, { r: 0.9 }), 0, 6, -5, S);
  if (V === 1) { const st = new Particles(400, { shape: 'glow', fadeIn: 0, fadeOut: 0 }); for (let i = 0; i < 400; i++) st.add([R.range(-14, 14), R.range(0.5, 11), -4.95], [0, 0, 0], -1, 999, R.range(0.04, 0.12), R.pick(['#ffffff', '#ffe8a0', '#a0c8ff']), 2.5); st.done(); S.add(st.points); }
  const boxes = new THREE.InstancedMesh(merge([piece(rbox(0.48, 0.42, 0.4, 0.04), '#ffffff', [0, -0.09, 0]), piece(rbox(0.53, 0.13, 0.45, 0.03), '#e4e4e4', [0, 0.17, 0]), piece(rbox(0.09, 0.56, 0.46, 0.01), '#fffaf0', [0, -0.03, 0.003]), piece(new THREE.TorusGeometry(0.075, 0.022, 6, 14), '#fffaf0', [-0.075, 0.285, 0], [0, 0, 0.5], [1.2, 0.8, 1]), piece(new THREE.TorusGeometry(0.075, 0.022, 6, 14), '#fffaf0', [0.075, 0.285, 0], [0, 0, -0.5], [1.2, 0.8, 1])]), leafMat(), 60), m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const row = Math.floor(i / 15), col = i % 15; boxes.setMatrixAt(i, m4.makeTranslation(-7 + col, 1.6 + row * 1.2, -4.6)); boxes.setColorAt(i, new THREE.Color().setHSL(R(), 0.7, 0.62)); }
  if (V !== 2) S.add(boxes);
  else for (let i = 0; i < 48; i++) {
    // 糖果店：棒棒糖與糖果罐
    const row = Math.floor(i / 12), col = i % 12, x = -6.6 + col * 1.2, y = 1.3 + row * 1.2, c = new THREE.Color().setHSL(R(), 0.75, 0.65);
    if (i % 2) { const lp = group(S, x, y, -4.6); mesh(cyl(0.025, 0.025, 0.5, 6), mat('#ffffff'), 0, 0.25, 0, lp); const d = mesh(cyl(0.26, 0.26, 0.08, 24), mat(c, { r: 0.2, cc: 1 }), 0, 0.68, 0, lp); d.rotation.x = Math.PI / 2; }
    else { mesh(cyl(0.22, 0.22, 0.5, 20), mat('#ffffff', { r: 0.05, cc: 1, t: 0.35 }), x, y + 0.25, -4.6, S, false); for (let j = 0; j < 5; j++) mesh(sphere(0.07, 10, 8), mat(new THREE.Color().setHSL(R(), 0.8, 0.6), { r: 0.3, cc: 1 }), x + R.range(-0.12, 0.12), y + 0.08 + j * 0.07, -4.6 + R.range(-0.1, 0.1), S); }
  }
  for (let r = 0; r < 4; r++) mesh(rbox(16, 0.08, 0.6, 0.03), mat('#ffffff', { r: 0.4 }), 0, 1.25 + r * 1.2, -4.6, S);
  // 扭蛋機
  const Mc = group(S, 0, 0, -0.6), body = mat(PAL.body, { r: 0.25, cc: 1, ccr: 0.05 });
  mesh(rbox(1.7, 1.5, 1.5, 0.18), body, 0, 0.75, 0, Mc);
  mesh(rbox(1.78, 0.14, 1.58, 0.05), metal('#ffe08a', 0.2), 0, 1.52, 0, Mc);
  mesh(cyl(0.75, 0.82, 0.2, 48), body, 0, 1.6, 0, Mc);
  const globe = mesh(sphere(0.95, 48, 32), mat('#ffffff', { r: 0.02, cc: 1, t: 0.12, env: 2 }), 0, 2.45, 0, Mc, false);
  globe.renderOrder = 4; globe.material.depthWrite = false;
  mesh(cyl(0.2, 0.32, 0.25, 24), body, 0, 3.45, 0, Mc);
  const lbl = label(PAL.sign, { w: 1024, h: 300, fg: '#fff', stroke: PAL.st, sw: 20, width: 1.2, lit: true }); lbl.position.set(0, 1.15, 0.76); Mc.add(lbl);
  const crank = group(Mc, 0, 0.62, 0.77);
  mesh(cyl(0.32, 0.32, 0.08, 40), metal('#e6e9f0', 0.2), 0, 0, 0, crank).rotation.x = Math.PI / 2;
  mesh(rbox(0.56, 0.14, 0.14, 0.05), mat('#ffd34d', { r: 0.3, cc: 1 }), 0, 0, 0.08, crank);
  mesh(rbox(0.5, 0.3, 0.2, 0.08), mat('#2a0a12', { r: 0.6 }), 0, 0.25, 0.7, Mc);
  // 球內小扭蛋（兩種半球疊成雙色）
  const half = new THREE.SphereGeometry(0.16, 16, 10, 0, TAU, 0, Math.PI / 2), clearM = mat('#ffffff', { r: 0.1, cc: 1, t: 0.65 }), colM = mat('#ffffff', { r: 0.25, cc: 1 });
  const nIn = 46, topI = new THREE.InstancedMesh(half, clearM, nIn), botI = new THREE.InstancedMesh(half, colM, nIn), insides = [];
  for (let i = 0; i < nIn; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.68, y = 1.72 + R() * 0.75 * (1 - r * 0.4); insides.push({ p: V3(Math.cos(a) * r, y, Math.sin(a) * r), e: new THREE.Euler(R() * 6, R() * 6, R() * 6), ph: R() * 6 }); botI.setColorAt(i, new THREE.Color().setHSL(R(), 0.8, 0.58)); }
  Mc.add(topI, botI);
  // 掉出來的大扭蛋
  const bigHalf = new THREE.SphereGeometry(0.27, 32, 16, 0, TAU, 0, Math.PI / 2);
  const caps = nums.map((n, i) => {
    const g = group(S), lid = group(g, 0, 0, -0.27);
    const cc = ['#ff5f8a', '#4db8ff', '#ffc93c', '#7bdc5a', '#b98cff'][i % 5];
    const bot = mesh(bigHalf, mat(cc, { r: 0.2, cc: 1 }), 0, 0, 0, g); bot.rotation.x = Math.PI;
    const top = mesh(bigHalf, mat('#ffffff', { r: 0.05, cc: 1, t: 0.55 }), 0, 0, 0.27, lid);
    const b = ball(n, 0.2); g.add(b);
    const gl = halo('#fff0a8', 1.5, 2.2); g.add(gl);
    return { g, lid, b, gl, x: (i - (k - 1) / 2) * 0.82, T0: times[i] };
  });
  const sp = new Particles(900, { shape: 'star', gravity: [0, -3, 0], drag: 1.3 });
  caps.forEach((c, i) => sp.burst({ t: c.T0, n: 90, at: [c.x, 0.5, 1.6], r: 0.15, speed: [1.5, 4.5], life: [0.5, 1.2], size: [0.04, 0.1], colors: ['#ffffff', '#fff0a8', '#ff9ad0', ballColor(nums[i])], k: 3, R }));
  sp.done(); S.add(sp.points);
  const hearts = new Confetti(400, { w: 0.09, h: 0.09 }); hearts.burst({ t: last + 0.6, n: 400, at: [0, 5, 1], dir: [0, -1, 0], cone: 1.3, speed: [0.5, 1.5], r: 7, R, colors: ['#ff5f8a', '#ffd34d', '#4db8ff', '#ffffff', '#b98cff'] }); hearts.done(); S.add(hearts.mesh);
  const show = new Showcase(S, { size: 1.6, color: '#ffe0f0' });
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.7, [3.5, 1.2, 7], [0, 1.6, -0.6], [1.8, 1.9, 5.0], [0, 1.7, -0.6], 34, 38, 'out');
  const f0 = times[0] - 1.45;
  if (f0 - 1.7 > 1.6) shot(keys, 1.7, f0, [0.8, 2.6, 1.8], [0, 2.3, -0.6], [0.5, 2.5, 1.6], [0, 2.3, -0.6], 40, 36);
  times.forEach((T0, i) => {
    const c = caps[i], nx = i < k - 1 ? times[i + 1] - 1.45 : last + 0.8;
    shot(keys, T0 - 1.45, T0 - 0.95, [0.9, 0.85, 1.6], [0, 0.62, 0.2], [0.7, 0.8, 1.4], [0, 0.62, 0.2], 34, 32);
    shot(keys, T0 - 0.95, T0 - 0.2, [c.x + 1.8, 0.5, 2.9], [0, 0.3, 0.6], [c.x + 0.9, 0.55, 2.9], [c.x, 0.3, 1.6], 40, 36, 'lin');
    shot(keys, T0 - 0.2, T0 + 0.85, [c.x + 0.2, 0.85, 2.85], [c.x, 0.5, 1.6], [c.x + 0.1, 0.95, 2.6], [c.x, 0.65, 1.6], 36, 34, 'out');
    if (nx - (T0 + 0.85) > 0.25) shot(keys, T0 + 0.85, nx, [0, 1.6, 5], [0, 1.0, 0.4], [0.3, 1.5, 4.6], [0, 1.0, 0.4], 40, 40);
  });
  shot(keys, last + 0.8, dur + 0.5, [-2.5, 0.6, 4.2], [0, 0.7, 1.2], [2.5, 1.4, 4.6], [0, 0.8, 0.8], 40, 42, 'lin');
  const rig = track(keys), cuts = keys.filter(q => q.cut).map(q => q.t);
  const q = new THREE.Quaternion(), sc = V3(1, 1, 1), tp = V3();
  return {
    scene: S, camera: cam,
    update(t, H) {
      let turn = 0, jig = 0;
      times.forEach((T0, i) => { turn += ease.inOut(seg(t, T0 - 1.4, T0 - 0.95)); jig = Math.max(jig, bell(seg(t, T0 - 1.4, T0 - 0.9))); });
      crank.rotation.z = -turn * TAU;
      insides.forEach((o, i) => { tp.copy(o.p); tp.y += jig * 0.05 * Math.sin(t * 30 + o.ph); m4.compose(tp, q.setFromEuler(o.e), sc); topI.setMatrixAt(i, m4); botI.setMatrixAt(i, m4.compose(tp, q.setFromEuler(new THREE.Euler(o.e.x + Math.PI, o.e.y, o.e.z)), sc)); });
      topI.instanceMatrix.needsUpdate = true; botI.instanceMatrix.needsUpdate = true;
      caps.forEach(c => {
        const T0 = c.T0, out = t >= T0 - 0.95;
        c.g.visible = out;
        if (!out) return;
        const fall = seg(t, T0 - 0.95, T0 - 0.75), roll = seg(t, T0 - 0.75, T0 - 0.2);
        const x = lerp(0, c.x, ease.out(roll)), z = lerp(0.25, 1.6, ease.out(roll));
        const y = fall < 1 ? lerp(0.35, 0.27, fall) + bell(fall) * 0.12 : 0.27 + 0.12 * bell(seg(t, T0 - 0.75, T0 - 0.55));
        c.g.position.set(x, y, z);
        c.g.rotation.set(-(1 - ease.out(roll)) * 7 + Math.PI / 2 * ease.out(seg(t, T0 - 0.3, T0 - 0.15)), 0, bell(seg(t, T0 - 0.2, T0)) * Math.sin(t * 40) * 0.15);
        // 打開：上蓋往後翻
        const op = ease.outBack(seg(t, T0, T0 + 0.35), 2.5);
        c.lid.rotation.x = -op * 1.9;
        const rise = ease.outBack(seg(t, T0 + 0.05, T0 + 0.55), 1.8);
        c.b.visible = t >= T0; c.b.position.set(0, 0.0 + 0.7 * rise, 0); c.b.scale.setScalar(Math.max(0.01, 0.4 + 0.75 * rise));
        c.b.quaternion.setFromEuler(new THREE.Euler(-c.g.rotation.x, (1 - rise) * 8 + Math.sin(t * 1.5) * 0.25, 0));
        c.gl.position.copy(c.b.position); c.gl.material.opacity = t >= T0 ? 0.06 + bell(seg(t, T0, T0 + 0.7)) * 0.3 : 0;
      });
      const si = times.findIndex(h => t >= h && t < h + 1.0);
      if (si >= 0) { show.g.position.set(caps[si].x, 0.95, 1.2); show.update(t, times[si], times[si] + 0.75, cam); } else show.update(t, -9, -8);
      sp.update(t); hearts.update(t);
      rig(cam, t, { shake: H.shake, hand: 0.025 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.7, exposure: 1.0, vignette: 0.4, sat: 1.1, contrast: 1.02 };
    }
  };
}

export const SCENES = { slot, balls, bull, hen, gacha };
