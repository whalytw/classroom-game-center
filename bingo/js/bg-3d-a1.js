/* 賓果連線 — 3D 開獎動畫（一）：拉霸老虎機、樂透彩球、鬥牛場、母雞下蛋、扭蛋機
   每支只由時間 t 決定畫面；開獎時間 X.times 來自 bg-anim-meta.js。 */
import { THREE } from './bg-3d.js?v=bg26';
import {
  clamp, lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, rrectGeo, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, textTex, label, ball, faceNumber, ballTex, ballColor, halo, Particles, Confetti, Debris, sky, ground, lights, spot, beamCone, rays,
  shockRing, track, cutFx, Showcase, eyes, NUM_FONT, ZH_FONT, clouds, yawTo
} from './bg-3d-kit.js?v=bg26';
import { makeActor, plant, clipOf } from './bg-3d-models.js?v=bg26';
import { crowd as makeCrowd, barn as makeBarn, hayBale, grassGeo, leafMat, piece, merge, nest as makeNest } from './bg-3d-parts.js?v=bg26';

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
/* 棒棒糖的漩渦貼圖（同色共用一張） */
const swirlTex = () => { const all = {}; return c => all[c] || (all[c] = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fffaf4'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = c; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); for (let r = 0; r <= 128; r += 4) g.lineTo(Math.cos(r * 0.032) * r, Math.sin(r * 0.032) * r); for (let r = 128; r >= 0; r -= 4) g.lineTo(Math.cos(r * 0.032 + 0.52) * r, Math.sin(r * 0.032 + 0.52) * r); g.fill(); } })); };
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
    { bg: '#010108', floor: '#05050f', body: () => mat('#14141e', { r: 0.25, cc: 1, ccr: 0.05 }), trim: '#2af0ff', marq: '#0a0a18', sign: 'NEON 777', signFg: '#e8fbff', signSt: '#ff2ad0', signGl: '#2af0ff', b1: ['#2af0ff', '#ff2ad0'], b2: ['#b06aff', '#2aff9a'], rim: '#ff2ad0', hemi: '#2a3a8a', bok: ['#2af0ff', '#ff2ad0', '#b06aff', '#2aff9a'], coin: '#5ad8f0' },
    { bg: '#0c0602', floor: '#2a1a08', body: () => metal('#e8b03a', 0.28), trim: '#fff0b0', marq: '#5a2a04', sign: 'TREASURE', signFg: '#fff8d0', signSt: '#8a4a00', signGl: '#ffcf4a', b1: ['#fff0a0', '#ffffff'], b2: ['#ffd04a', '#ff8a2a'], rim: '#ffb84a', hemi: '#8a6a2a', bok: ['#ffd04a', '#ffe8a0', '#ff9a3a', '#ffffff'], coin: '#ffd23c' }][V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(P.bg); S.fog = new THREE.Fog(P.bg, 16, 42);
  { // 賭場地毯：深色底、同色系花紋，邊緣反光
    const ct = canvasTex(512, 512, (g, w) => { g.fillStyle = P.floor; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); for (let q = 0; q < 2; q++) for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.strokeStyle = P.bok[(i + q) % P.bok.length] + '66'; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 120 + q * 60, 26 + q * 14, 78, 0, 0, 7); g.stroke(); g.fillStyle = P.bok[i % P.bok.length] + '55'; g.beginPath(); g.arc(0, 222, 14, 0, 7); g.fill(); } });
    ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(26, 26); ground(S, '#fff', { mat: mat('#ffffff', { map: ct, r: 0.4, cc: 0.6 }) }); }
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
  { // 上半部的燈箱海報
    const hh = top - yt - 0.3, art = canvasTex(2048, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P.marq); gr.addColorStop(0.5, P.signGl); gr.addColorStop(1, P.marq); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.save(); g.translate(w / 2, h / 2); for (let i = 0; i < 32; i++) { g.rotate(TAU / 32); g.fillStyle = i % 2 ? 'rgba(255,240,190,.28)' : 'rgba(0,0,0,.16)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1300, -128); g.lineTo(1300, 128); g.fill(); } g.restore();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '210px serif'; const em = [['🍒', '🔔', '🍋', '⭐'], ['🎵', '⚡', '🎧', '💿'], ['💎', '👑', '🪙', '🏆']][V]; em.forEach((s, i) => g.fillText(s, w * [0.09, 0.22, 0.78, 0.91][i], h * 0.54));
      g.font = `900 250px ${NUM_FONT}`; g.lineJoin = 'round'; g.lineWidth = 40; g.strokeStyle = P.signSt; g.strokeText('BINGO', w / 2, h * 0.55); const q = g.createLinearGradient(0, h * 0.3, 0, h * 0.8); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.5, '#ffd34d'); q.addColorStop(0.52, '#ff9a1a'); q.addColorStop(1, '#ffe98a'); g.fillStyle = q; g.fillText('BINGO', w / 2, h * 0.55);
    });
    mesh(rbox(W * 0.9, hh + 0.1, 0.08, 0.03), gold, 0, (yt + top) / 2, D / 2, M); const am = new THREE.MeshBasicMaterial({ map: art, color: new THREE.Color(1.05, 1.05, 1.05) }); mesh(new THREE.PlaneGeometry(W * 0.86, hh), am, 0, (yt + top) / 2, D / 2 + 0.045, M, false); }
  // 機台細節：鍍鉻立柱與燈管、按鍵台、會發光的下腹圖案、頂端皇冠
  const chrome = metal('#c8ccd6', 0.34);
  for (const sx of [-1, 1]) { mesh(cyl(0.09, 0.09, wh + 0.5, 24), chrome, sx * (ww / 2 + pw * 0.72), y0, D / 2 + 0.05, M); mesh(cyl(0.05, 0.05, wh + 0.1, 16), glow(P.b2[sx < 0 ? 0 : 1], 1.8), sx * (ww / 2 + pw * 0.36), y0, D / 2 + 0.05, M, false); for (const sy of [-1, 1]) mesh(sphere(0.13, 20, 14), gold, sx * (ww / 2 + pw * 0.72), y0 + sy * (wh / 2 + 0.25), D / 2 + 0.05, M); }
  const belly = canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P.signGl); gr.addColorStop(1, P.marq); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -118); g.lineTo(900, 118); g.fill(); } g.restore();
    g.font = '150px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['🍒', '⭐', '🔔', '🍋', '💎'], ['🎵', '💿', '⚡', '🎧', '💜'], ['💎', '👑', '🪙', '🏆', '🔱']][V].forEach((s, i) => g.fillText(s, w * (0.12 + i * 0.19), h / 2 + 10));
  });
  const bh = yb - 0.55 - 0.55; if (bh > 0.2) { mesh(rbox(W * 0.86, bh + 0.08, 0.06, 0.02), gold, 0, 1.02 + 0.0 + (yb - 1.3) / 2 - 0.02, D / 2, M); }
  { const bm = new THREE.MeshBasicMaterial({ map: belly, color: new THREE.Color(1.1, 1.1, 1.1) }); mesh(new THREE.PlaneGeometry(W * 0.82, 0.3), bm, 0, 0.74, D / 2 + 0.03 + 0.0, M, false); }
  // 按鍵台：五顆會輪流亮的按鈕
  const desk = group(M, 0, yb - 0.05, D / 2 + 0.16); mesh(rbox(W * 0.82, 0.1, 0.42, 0.04), chrome, 0, 0, 0, desk).rotation.x = 0.28;
  const keysM = Array.from({ length: 5 }, (_, i) => { const m = glow(P.bok[i % P.bok.length], 1); mesh(cyl(0.085, 0.1, 0.05, 24), gold, (i - 2) * W * 0.14, 0.055, 0.02, desk).rotation.x = 0.28; mesh(sphere(0.075, 20, 12), m, (i - 2) * W * 0.14, 0.075, 0.03, desk, false).scale.y = 0.6; return { m, c: P.bok[i % P.bok.length] }; });
  // 皇冠
  { const cr = group(M, 0, top + 1.05, 0), n = 9; mesh(cyl(0.42, 0.38, 0.16, 36, true), new THREE.MeshPhysicalMaterial({ color: P.trim, metalness: 1, roughness: 0.2, side: THREE.DoubleSide }), 0, 0.08, 0, cr); for (let i = 0; i < n; i++) { const a = i / n * TAU; mesh(new THREE.ConeGeometry(0.1, 0.34, 4), metal(P.trim, 0.2), Math.sin(a) * 0.4, 0.3, Math.cos(a) * 0.4, cr); mesh(sphere(0.05, 14, 10), glow(P.b1[i % 2], 1.6), Math.sin(a) * 0.42, 0.5, Math.cos(a) * 0.42, cr, false); } }
  // 後方兩排機台：鏡頭散景裡的賭場縱深
  { const scr = P.bok.map((c, j) => new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w) => { g.fillStyle = '#0a0612'; g.fillRect(0, 0, w, w); g.fillStyle = c; for (let a = 0; a < 3; a++) { g.fillRect(8 + a * 40, 30, 34, 62); g.fillStyle = a % 2 ? c : '#fff'; } g.fillStyle = c; g.fillRect(8, 8, 112, 14); g.fillRect(8, 102, 112, 14); }), color: new THREE.Color(1.6, 1.6, 1.6) })), bd = [P.body(), dark];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = (i - 4) * 2.2 + (r ? 1.1 : 0), z = -5.4 - r * 3.4; if (Math.abs(x) < 0.1 && !r) continue; const q = group(S, x, 0, z); mesh(rbox(1.5, 2.6, 1.0, 0.1), bd[(i + r) % 2], 0, 1.3, 0, q); mesh(new THREE.PlaneGeometry(1.2, 1.2), scr[(i * 3 + r) % scr.length], 0, 1.75, 0.51, q, false); mesh(rbox(1.3, 0.5, 0.5, 0.15), glow(P.bok[(i + r * 2) % P.bok.length], 1.3), 0, 2.9, 0, q, false); } }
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
  const winLight = new THREE.PointLight('#ffe3b0', 2.2, 5, 1.5); winLight.position.set(0, y0, D / 2 + 1.3); M.add(winLight);
  // 燈光秀：四道彩色光柱
  const beams = ['#ff3d9a', '#43d8ff', '#ffd24a', '#a26bff'].map((c, i) => { const b = beamCone(c, 0.05, 1.6, 12, 1.2); b.position.set((i - 1.5) * 3.2, 11, -6); b.geometry.translate(0, -6, 0); S.add(b); return b; });
  // 硬幣、彩帶、火花
  const coinGeo = cyl(0.13, 0.13, 0.03, 24), coinMat = metal(P.coin, V === 1 ? 0.3 : 0.18);
  const coins = new Debris(coinGeo, coinMat, Array.from({ length: 90 }, (_, i) => ({ p: [R.range(-0.4, 0.4), 1.05, D / 2 + 0.35], v: [R.range(-2.2, 2.2), R.range(2.5, 5.5), R.range(1.2, 3.4)], t0: last + 0.45 + i * 0.011, spin: [R.range(-12, 12), R.range(-8, 8), R.range(-12, 12)], floor: 0.02, bounce: 0.4, flat: [Math.PI / 2, 0, 0], restT: 1.5 })));
  S.add(coins.mesh);
  const conf = new Confetti(500); conf.burst({ t: last + 0.55, n: 250, at: [-W / 2 - 1, 0.5, 1], dir: [0.4, 1, 0.2], cone: 0.35, speed: [6, 11], R }); conf.burst({ t: last + 0.6, n: 250, at: [W / 2 + 1, 0.5, 1], dir: [-0.4, 1, 0.2], cone: 0.35, speed: [6, 11], R }); conf.done(); S.add(conf.mesh);
  const sp = new Particles(600, { shape: 'star', gravity: [0, -3, 0], drag: 1.2 });
  reels.forEach((r, i) => sp.burst({ t: r.ts, n: 60, at: [r.x, y0, D / 2 + 0.15], r: 0.3, speed: [1.5, 4.5], life: [0.4, 1.0], size: [0.025, 0.06], colors: ['#fff3b0', '#ffd34d', '#ffffff', '#ff8ac4'], k: 3, R }));
  sp.burst({ t: last + 0.5, n: 160, at: [0, top + 0.55, D / 2], r: 1.2, speed: [2, 6], life: [0.8, 1.6], size: [0.06, 0.16], colors: ['#ffe36a', '#ff5fa8', '#ffffff'], k: 3, R });
  sp.done(); S.add(sp.points);
  // 運鏡
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.0, [1.8, 1.0, 13.5], [0, 2.7, 0], [0.4, 2.0, 9.6], [0, 2.75, 0], 32, 37, 'out');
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
  shot(keys, last + 0.75, dur + 0.5, [-W / 2 - 3.4, 0.8, 8.0], [0, 2.75, 0], [W / 2 + 2.6, 1.6, 8.8], [0, 2.6, 0], 42, 43, 'lin');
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
      keysM.forEach((q, i) => q.m.color.set(q.c).multiplyScalar((Math.floor(t * (fin ? 12 : 5)) % 5) === i || fin && i % 2 === Math.floor(t * 8) % 2 ? 2.2 : 0.45));
      jp.material.color.setScalar(fin ? 1.1 + 0.6 * (Math.sin(t * 16) * 0.5 + 0.5) : 1.3);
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
    { bg: '#020611', floor: '#0b1630', rim: '#3fb8ff', hemi: '#4a6aa8', glow: '#38c8ff', ring: '#ffd34d', base: '#c9d3e6', led: [1, 1, 1], dome: '#cfe6ff' },
    { bg: '#2a0a2a', floor: '#d88ab8', rim: '#ff8ad8', hemi: '#ffc8ec', glow: '#ff7ad0', ring: '#7affd8', base: '#ffb8dc', led: [1, 1, 1], dome: '#ffe0f4' },
    { bg: '#000208', floor: '#0a1410', rim: '#4aff9a', hemi: '#2a6a5a', glow: '#4aff9a', ring: '#4ae8ff', base: '#8a96a8', led: [1, 1, 1], dome: '#d8fff0' }][V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(PAL.bg); S.fog = new THREE.Fog(PAL.bg, 14, 40);
  ground(S, PAL.floor, { rough: 0.18, cc: 1 });
  lights(S, { key: '#fff4e6', keyI: V === 1 ? 1.7 : 2.0, keyPos: [3, 10, 6], rim: PAL.rim, rimI: 2.4, hemiSky: PAL.hemi, hemiGround: '#050a18', size: 6 });
  if (V === 2) { const st = new Particles(900, { shape: 'glow', fadeIn: 0, fadeOut: 0 }); for (let i = 0; i < 900; i++) { const a = R() * TAU, e = R.range(0.05, 1.3); st.add([Math.cos(a) * 30 * Math.cos(e), 30 * Math.sin(e), Math.sin(a) * 30 * Math.cos(e) - 5], [0, 0, 0], -1, 999, R.range(0.05, 0.14), R.pick(['#ffffff', '#cfe0ff', '#ffe8c8']), 2); } st.done(); S.add(st.points); S.userData.stars = st; }
  const swirl = swirlTex();
  if (V === 1) for (let i = 0; i < 24; i++) { const c = R.pick(['#ff8ac0', '#8ad8ff', '#ffe27a', '#b48aff', '#8af0b0']), x = R.range(-9, 9), z = R.range(-10, -4); const lp = group(S, x, 0, z); mesh(cyl(0.05, 0.05, 2.2, 8), mat('#ffffff', { r: 0.4 }), 0, 1.1, 0, lp); const cd = mesh(cyl(0.55, 0.55, 0.16, 40), [mat(c, { r: 0.25, cc: 1 }), mat('#ffffff', { map: swirl(c), r: 0.2, cc: 1 }), mat('#ffffff', { map: swirl(c), r: 0.2, cc: 1 })], 0, 2.3, 0, lp); cd.rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(0.53, 0.085, 14, 44), mat(c, { r: 0.2, cc: 1 }), 0, 2.3, 0, lp); for (const s of [-1, 1]) { const bw = mesh(new THREE.ConeGeometry(0.13, 0.26, 16), mat('#ffffff', { r: 0.3, cc: 0.6 }), s * 0.13, 1.68, 0.03, lp); bw.rotation.z = s * Math.PI / 2; } }
  if (V === 1) for (let i = 0; i < 16; i++) { const c = R.pick(['#ff5a8a', '#4ac8ff', '#ffc83a', '#9a6aff', '#4ae08a']), a = R.range(-0.2, Math.PI + 0.2), r = R.range(3.4, 6.5), q = R.range(0.25, 0.45); mesh(lathe([[0.001, 0], [q, 0], [q * 1.02, q * 0.2], [q * 0.92, q * 0.7], [q * 0.6, q * 1.1], [0.001, q * 1.25]], 24), mat(c, { r: 0.35, cc: 0.6, t: 0.92 }), Math.cos(a) * r * 1.2, 0, -Math.sin(a) * r + 1, S); }   // 軟糖
  // LED 背牆
  const ledTex = canvasTex(1024, 512, (g, w, h) => {
    // 舞台大螢幕：漸層底、放射光、霓虹線框與 BINGO 字樣，最後壓上 LED 格點
    const hue = [205, 312, 150][V], gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `hsl(${hue + 30},80%,10%)`); gr.addColorStop(0.6, `hsl(${hue},85%,26%)`); gr.addColorStop(1, `hsl(${hue - 20},90%,40%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 1.02); for (let i = 0; i < 26; i++) { g.rotate(TAU / 26); g.fillStyle = `hsla(${hue + (i % 2) * 40},95%,65%,.16)`; g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -900); g.lineTo(60, -900); g.fill(); } g.restore();
    for (let i = 0; i < 46; i++) { const bh = 30 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 190; g.fillStyle = `hsla(${hue + i * 2},95%,62%,.75)`; for (let y = 0; y < bh; y += 13) g.fillRect(i * w / 46 + 3, h - 10 - y, w / 46 - 7, 9); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 150px ${NUM_FONT}`; g.lineWidth = 12; g.shadowBlur = 36; g.shadowColor = `hsl(${hue},100%,60%)`; g.strokeStyle = `hsl(${hue + 20},100%,72%)`; g.strokeText('BINGO', w / 2, h * 0.32); g.fillStyle = '#ffffff'; g.fillText('BINGO', w / 2, h * 0.32); g.shadowBlur = 0;
    g.fillStyle = 'rgba(0,0,0,.42)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2);
  });
  ledTex.wrapS = THREE.RepeatWrapping; ledTex.repeat.set(-2, 1);
  const led = mesh(new THREE.CylinderGeometry(14, 14, 7, 64, 1, true, Math.PI * 0.75, Math.PI * 0.5), new THREE.MeshBasicMaterial({ map: ledTex, side: THREE.BackSide, color: new THREE.Color(...PAL.led) }), 0, 3.5, 2, S, false);
  // 燈架與搖頭燈
  const trs = metal('#3a4458', 0.4); for (const y of [7.6, 7.95]) for (const z of [-2.6, -2.95]) { const b = mesh(cyl(0.035, 0.035, 16, 8), trs, 0, y, z, S); b.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 32; i++) { const b = mesh(cyl(0.02, 0.02, 0.5, 6), trs, -7.8 + i * 0.5, 7.775, -2.6, S); b.rotation.z = i % 2 ? 0.75 : -0.75; }
  const rigB = Array.from({ length: 8 }, (_, i) => { const x = (i - 3.5) * 1.9; mesh(rbox(0.34, 0.4, 0.34, 0.08), mat('#14181f', { r: 0.4 }), x, 7.35, -2.75, S); mesh(sphere(0.12, 14, 10), glow(i % 2 ? PAL.rim : PAL.ring, 2.4), x, 7.12, -2.7, S, false); const b = beamCone(i % 2 ? PAL.rim : PAL.ring, 0.08, 1.0, 8, 0.55); b.geometry.translate(0, -4, 0); b.position.set(x, 7.15, -2.7); S.add(b); return b; });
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
  const showc = new Showcase(S, { size: 2.6, k: 0.5 }); showc.g.position.copy(P).add(V3(0, 0, -0.35));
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
    shot(keys, T0 - 0.25, T0 + 0.8, [0.3, P.y + 0.22, P.z + 2.3], [P.x, P.y + 0.02, P.z], [0.1, P.y + 0.14, P.z + 1.95], [P.x, P.y + 0.02, P.z], 34, 32, 'out');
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
      ledTex.offset.x = 0.5 + 0.06 * Math.sin(t * 0.4);
      rigB.forEach((b, i) => { b.rotation.z = (i - 3.5) * 0.09 + 0.3 * Math.sin(t * (0.6 + (i % 3) * 0.17) + i * 1.9); b.rotation.x = 0.18 + 0.12 * Math.cos(t * 0.7 + i); b.material.uniforms.o.value = 0.35 + 0.65 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.2, h + 0.9)))) + (t > last + 0.5 ? 0.4 : 0); });
      led.material.color.setScalar(0.85 + 0.5 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.5)))) + (t > last + 0.5 ? 0.35 * (Math.sin(t * 10) * 0.5 + 0.5) : 0));
      spots.forEach((s, i) => { s.intensity = 5 + 6 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.1, h + 0.7)))); });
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
export function makeBull(kind = 'bull') {
  // 有 CC0 模型就用模型（面向 +x），沒有就用下面程式產生的公牛；kind = 'trex' 換成暴龍（Grab3D 寫實暴龍＋自製骨架）
  const A = kind === 'trex' ? makeActor('grex', { length: 3.6, yaw: Math.PI / 2 }) : makeActor('blackbull', { length: 2.5, yaw: Math.PI / 2 });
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
/* 甩布時手臂水平方向的曲線（度；0＝朝鏡頭、90＝身體左側），第 0 秒＝號碼時間前 1.75 秒。和模型裡的 PaseSweep 動作同一份，布的甩動由它算出來 */
const PASE_AZ = [[0,-50],[0.15,-44],[0.35,-56],[0.55,-44],[0.75,-56],[0.95,-50],[1.2,-62],[1.28,-55],[1.45,8],[1.75,42],[1.92,64],[2.1,92],[2.3,100],[2.6,90],[3.4,88]], PASE_T0 = 1.75;
function curveAt(ks, t) {   // 經過每個點、速度也連續
  const n = ks.length - 1; if (t <= ks[0][0]) return ks[0][1]; if (t >= ks[n][0]) return ks[n][1];
  let i = 0; while (t > ks[i + 1][0]) i++;
  const sl = j => (j <= 0 || j >= n || (ks[j][1] - ks[j - 1][1]) * (ks[j + 1][1] - ks[j][1]) <= 0 ? 0 : (ks[j + 1][1] - ks[j - 1][1]) / (ks[j + 1][0] - ks[j - 1][0]));
  const [a, p] = ks[i], [b, q] = ks[i + 1], h = b - a, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * sl(i) + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * sl(i + 1);
}
/* 布被手帶著走，下襬慢半拍、停下來後再晃幾下（阻尼擺盪）。t＝甩布動作的時間，回傳上、中、下三節各多轉幾度 */
const clothLag = t => [0, 1, 2].map(k => { let s = 0; for (let j = 0; j < 22; j++) { const d = j * 0.045 + 0.02, x = t - k * 0.05 - d; s += (curveAt(PASE_AZ, x + 0.0225) - curveAt(PASE_AZ, x - 0.0225)) * Math.exp(-3.4 * d) * Math.cos(6.5 * d); } return 34 * Math.tanh(s * 0.62 * (0.7 + 0.3 * k) / 34); });
/* 鬥牛士＋布幔（素材庫 Human_Matador_Rigged_001、Prop_Bullfight_Muleta_Rigged_001）：布幔每格跟著左手走，正面、背面各有一片貼著布面的號碼片。
   整組可以左右鏡像（g.scale.x＝-1），牛從另一邊衝來時就換手、換方向甩。
   沒載到模型回傳 null，改用下面 makePerson 與平面紅布 */
export function makeMatador(texs, cowboy) {
  const A = makeActor('matador', { height: 1.9, origin: true }), M = A && makeActor('muleta', { scale: 0.8, origin: true });
  if (!M) return null;
  const g = new THREE.Group(), hold = group(g), bone = n => A.model.getObjectByName('mixamorig' + n);
  g.add(A.root); hold.add(M.root);
  texs.forEach(t => { t.flipY = false; });   // glTF 的貼圖座標上下相反
  let panel = null; M.model.traverse(o => { if (o.isMesh && o.material.name === 'MAT_NumberPanel') o.visible = false; if (o.isMesh && o.material.name === 'MAT_NumberFront') panel = o; });
  panel.material = mat('#ffffff', { map: texs[0], r: 0.38, cc: 0, m: 0.15, t: 1 }); Object.assign(panel.material, { alphaTest: 0.35, emissive: new THREE.Color('#ffd27a'), emissiveMap: texs[0], emissiveIntensity: 0.18 }); panel.visible = false;
  const hand = bone('LeftHandMiddle1'), elbow = bone('LeftForeArm'), h = V3(), e = V3(), grip = V3(), cols = ['L', 'C', 'R'].map(c => [1, 2, 3].map(j => M.model.getObjectByName('Cloth' + c + j))), qp = new THREE.Quaternion(), qi = new THREE.Quaternion(), qr = new THREE.Quaternion(), qx = new THREE.Quaternion(), XX = V3(1, 0, 0);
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
    /* body、cloth：A.blend 的動作清單；num：要顯示的號碼（null＝不顯示）；show：金線繡到幾分（0～1）；lag：布的三節各多甩幾度 */
    update(body, cloth, num, show = 1, lag = null) {
      A.blend(body); M.blend(cloth);
      if (lag) for (const col of cols) {
        const chain = []; for (let o = col[0].parent; o && o !== M.root; o = o.parent) chain.unshift(o);
        qp.identity(); for (const o of chain) qp.multiply(o.quaternion);
        col.forEach((b, j) => { qx.setFromAxisAngle(XX, -lag[j] * Math.PI / 180); qr.copy(qi.copy(qp).invert()).multiply(qx).multiply(qp); b.quaternion.premultiply(qr); qp.multiply(b.quaternion); });
      }
      g.updateMatrixWorld(true);
      g.worldToLocal(hand.getWorldPosition(h)); g.worldToLocal(elbow.getWorldPosition(e));
      hold.rotation.set(0, Math.atan2(e.z - h.z, h.x - e.x) - 0.08, Math.atan2(h.y - e.y, Math.hypot(h.x - e.x, h.z - e.z)) * 0.7);   // 木桿順著前臂的方向
      hold.position.copy(h).sub(grip.set(-0.44, 0, 0).applyEuler(hold.rotation)); hold.position.y -= 0.03;
      panel.visible = num !== null && show > 0; panel.material.opacity = show; panel.material.alphaTest = 0.35 * show; panel.material.emissiveIntensity = 0.18 + 2.2 * bell(show); if (num !== null && panel.material.map !== texs[num]) panel.material.map = panel.material.emissiveMap = texs[num];
    } };
}
/* 布景：鬥牛場（三種演出共用）。場地半徑 9；V＝2 是牛仔牧場。回傳 { S, tick(t, 觀眾多起勁) } */
export function bullring(V, R) {
  const S = new THREE.Scene();
  sky(S, V === 2 ? { top: '#3a5aa8', mid: '#ffb07a', bot: '#ffe0a0', sun: [-0.5, 0.12, -0.7], sunCol: '#ffcf8a' } : { top: '#2a6fd6', mid: '#8cc4ff', bot: '#ffe0b0', sun: [-0.5, 0.45, -0.7], sunCol: '#fff1c8' });
  S.fog = new THREE.Fog('#e9d6b6', 30, 90);
  const sandTex = canvasTex(1024, 1024, (g, w) => { g.fillStyle = V === 2 ? '#b98a56' : '#c99a58'; g.fillRect(0, 0, w, w); for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * w, r = 60 + Math.random() * 180, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(236,196,130,.35)' : 'rgba(140,92,44,.28)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.setTransform(1, 0, 0, 1, 0, 0); } for (let i = 0; i < 42000; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(90,55,20,${Math.random() * 0.22})` : `rgba(255,232,180,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } g.lineCap = 'round'; for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(100,62,26,${0.08 + Math.random() * 0.14})`; g.lineWidth = 3 + Math.random() * 5; const x = Math.random() * w, y = Math.random() * w, a = Math.random() * 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); g.stroke(); } });
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping; sandTex.repeat.set(9, 9); sandTex.anisotropy = 8;
  ground(S, '#ffffff', { mat: mat('#ffffff', { map: sandTex, r: 0.95, cc: 0 }), r: 40 });
  lights(S, { key: '#fff0d6', keyI: 2.7, keyPos: [-6, 12, 5], rim: '#ffd9a0', rimI: 1.2, hemiSky: '#a8ccff', hemiGround: '#a07850', hemiI: 0.62, size: 11 });
  clouds(S, [[-34, 24, -70, 40], [30, 30, -76, 48], [2, 36, -80, 36], [62, 22, -60, 34]], V === 2 ? { color: '#ffe0b8', shade: '#c88a7a' } : {});
  // 場中的兩道白線圓圈
  for (const r of [6.2, 7.6]) { const q = mesh(new THREE.RingGeometry(r, r + 0.12, 96), mat('#fff6e4', { r: 0.9, t: 0.75 }), 0, 0.008, 0, S, false); q.rotation.x = -Math.PI / 2; q.receiveShadow = true; }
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
  return { S, tick(t, hype) {
      cdat.forEach((c, j) => crowd.set(j, c.x, c.y + Math.max(0, Math.sin(t * 9 + c.ph)) * 0.25 * hype, c.z, c.yaw, c.s)); crowd.done();
  } };
}
/* 演出變化：0 西班牙鬥牛、1 暴龍衝刺（衝的是暴龍）、2 牛仔牧場（木頭圍欄、牛仔、黃昏、Yee-haw!） */
function bull(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'bull'), last = times[k - 1], V = X.v;
  const ring = bullring(V, R), S = ring.S;
  // 鬥牛士與紅布：公牛的跑道在 z＝LZ，鬥牛士站在後面；布幔一直跑在牛角前面，把牛從這一側引到另一側。牛換邊衝，鬥牛士就整組左右鏡像
  const LZ = 0.5, MX = 0.45, MZ = -1.0;
  // 號碼直接繡在紅布上：透明底，金線數字＋麥穗花環（不再是一塊黃色方片）
  const backTex = nums.map(n => canvasTex(1024, 912, (g, w, h) => {
    const cx = w / 2, cy = h / 2, gold = (y0, y1) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#fff3b8'); q.addColorStop(0.45, '#f7c244'); q.addColorStop(0.6, '#d98d14'); q.addColorStop(1, '#ffe08a'); return q; };
    g.fillStyle = g.strokeStyle = gold(60, h - 60); g.lineWidth = 9; g.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const a = Math.PI / 2 + s * (0.22 + i * 0.172), r = 385, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; for (const o of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + s * Math.PI / 2 + o * 0.62); g.beginPath(); g.ellipse(34, 0, 36, 13, 0, 0, 7); g.fill(); g.restore(); } }
    for (const s of [-1, 1]) { g.beginPath(); g.arc(cx, cy, 385, Math.PI / 2 + s * 0.12, Math.PI / 2 + s * 2.72, s < 0); g.stroke(); }
    const str = String(n); g.font = `900 ${str.length > 2 ? 330 : 500}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 46; g.strokeStyle = '#5a0410'; g.strokeText(str, cx, cy + 22); g.lineWidth = 22; g.strokeStyle = '#fff6d8'; g.strokeText(str, cx, cy + 22); g.fillStyle = gold(cy - 170, cy + 190); g.fillText(str, cx, cy + 22);
    // 繡線的斜紋
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(120,60,0,.16)'; g.lineWidth = 3; for (let x = -h; x < w; x += 9) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.globalCompositeOperation = 'source-over';
  }));
  S.userData.tex = backTex;
  const MT = makeMatador(backTex, V === 2);
  let mt = null, cape = null, capeGeo = null, capeBase = null, back = null;
  if (MT) { S.add(MT.g); MT.g.position.set(MX, 0, MZ); backTex.forEach((x, i) => { if (i % 2) { x.repeat.x = -1; x.offset.x = 1; } }); }   // 鏡像的那幾趟，號碼貼圖先反過來，看起來才是正的
  else {
    mt = makePerson(V === 2 ? { suit: '#8a5a3a', trim: '#c8c8d0', hat: 'cowboy' } : { suit: '#14215a', trim: '#ffd34d', hat: 'montera' }); S.add(mt.g); mt.g.position.set(0, 0, MZ);
    cape = group(S, 0, 1.35, MZ + 0.3);
    capeGeo = new THREE.PlaneGeometry(1.6, 1.15, 18, 12); capeGeo.translate(0.8, -0.5, 0);
    capeBase = capeGeo.attributes.position.array.slice();
    mesh(capeGeo, mat('#d0081f', { r: 0.6, sheen: '#ff6070', side: THREE.FrontSide }), 0, 0, 0, cape);
    mesh(capeGeo, mat('#b00a1c', { r: 0.6, side: THREE.BackSide }), 0, 0, 0, cape); const bg = capeGeo.clone(), buv = bg.attributes.uv; bg.setAttribute('position', capeGeo.attributes.position); for (let q = 0; q < buv.count; q++) buv.setX(q, 1 - buv.getX(q));   // 從背面看，貼圖要左右翻回來才不會變鏡像字
    back = mesh(bg, mat('#ffffff', { map: backTex[0], r: 0.5, side: THREE.BackSide, t: 1 }), 0, 0, -0.004, cape); back.material.alphaTest = 0.35;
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
  const dust = new Particles(1400, { shape: 'smoke', add: false, drag: 1.2, grow: 2.5, gravity: [0, 0.12, 0], opacity: 0.34, fadeOut: 0.25 });
  const steam = new Particles(200, { shape: 'smoke', add: false, drag: 2, grow: 3, opacity: 0.4 });
  times.forEach((T0, i) => {
    const dir = i % 2 ? -1 : 1, x0 = -7.2 * dir;
    for (let j = 0; j < 4; j++) dust.burst({ t: T0 - 1.9 + j * 0.15, n: 25, at: [x0 + dir * 0.9, 0.1, LZ], r: 0.2, dir: [-dir, 0.6, 0], cone: 0.6, speed: [0.8, 2.2], life: [0.8, 1.4], size: [0.4, 0.8], colors: ['#c9a06a', '#b38a58'], k: 1, R });
    for (let j = 0; j < 14; j++) { const tt = T0 - 1.4 + j * 0.13, p = passX(i, tt); dust.burst({ t: tt, n: 14, at: [p.x, 0.1, LZ], r: 0.3, dir: [-dir, 0.35, 0], cone: 0.7, speed: [0.5, 1.8], life: [0.5, 0.95], size: [0.26, 0.55], colors: ['#c9a06a', '#d8b27a'], k: 1, R }); }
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
    if (MT) shot(keys, T0 + 0.45, nx, [dir * 0.7, 1.25, 3.3], [dir * 1.05, 0.98, -1.0], [dir * 1.05, 1.15, 2.7], [dir * 1.2, 0.9, -1.0], 37, 35, 'out');
    else shot(keys, T0 + 0.45, nx, [-0.4, 1.2, 2.8], [-0.62, 1.0, -1.1], [-0.55, 1.1, 2.3], [-0.68, 0.97, -1.1], 36, 34, 'out');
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
      const sw = Math.max(...times.map(h => ease.inOut(seg(t, h - 0.12, h + 0.4)) * (1 - ease.inOut(seg(t, h + 1.2, h + 1.6)))));
      const showN = clamp(times.findIndex(h => t < h + 1.4), 0, k - 1);
      if (MT) {
        // 側身抖布叫陣 → 壓低布、屈膝 → 跨步扭腰，布帶著牛從一側掃到另一側 → 往上揚起、金線繡出號碼 → 挺胸亮布；最後慶祝。換邊藏在換鏡頭的那一刻
        let mi = 0; while (mi < k - 1 && t >= times[mi + 1] - 1.9) mi++;
        const md = mi % 2 ? -1 : 1, d = t - times[mi], tp = d + PASE_T0, on = mi ? 1 : smooth(seg(t, times[0] - 2.15, times[0] - 1.8)), cel = smooth(seg(t, last + 1.7, last + 2.0)), shake = on * (1 - smooth(seg(tp, 0.95, 1.15)));
        MT.g.position.x = md * MX; MT.g.scale.x = md;
        MT.update([['Idle', t, 1 - on], ['PaseSweep', tp, on * (1 - cel), false], ['Celebrate', t, cel]], [['Idle', t, 1 - shake], ['Shake', t, shake]], d > 0.3 ? mi : null, smooth(seg(d, 0.3, 0.55)), clothLag(tp).map(x => x * on));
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
      ring.tick(t, hype);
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
export function makeHen() {
  // 主角母雞：自製的 Meshy 母雞（綁好骨架）；沒載到用程式產生的
  const A = makeActor('hen', { height: 1.6, yaw: Math.PI / 2 }) ;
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
/* 白天的農場：穀倉、圍欄、蘋果樹、向日葵、南瓜、乾草捲、草叢。三種演出共用（bg-3d-b8.js） */
export function farmStage(R) {
  const S = new THREE.Scene();
  sky(S, { top: '#5aa8ff', mid: '#bfe3ff', bot: '#fff1d0', sun: [0.6, 0.35, -0.6], sunCol: '#fff4d0' });
  S.fog = new THREE.Fog('#cfe6f5', 18, 60);
  const grassTex = canvasTex(512, 512, (g, w) => { g.fillStyle = '#4f9a36'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.strokeStyle = `hsla(${84 + Math.random() * 36},58%,${22 + Math.random() * 24}%,.6)`; const x = Math.random() * w, y = Math.random() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 3 - 1.5, y - 6); g.stroke(); } });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(10, 10);
  ground(S, '#fff', { mat: mat('#ffffff', { map: grassTex, r: 0.95, cc: 0 }) });
  lights(S, { key: '#fff3dc', keyI: 2.5, keyPos: [5, 10, 7], rim: '#ffe8c0', rimI: 1.4, hemiSky: '#bfe0ff', hemiGround: '#5a8a3a', hemiI: 0.6, size: 6 });
  clouds(S, [[-26, 13, -48, 26], [6, 17, -56, 32], [30, 12, -46, 24], [-8, 21, -60, 22]]);
  // 穀倉、圍欄、稻草堆
  makeBarn(S, -4.5, -7, { d: 3 });
  for (let i = 0; i < 14; i++) { const x = -7 + i * 1.1; mesh(rbox(0.12, 1.0, 0.12, 0.03), mat('#e8d9b8', { r: 0.8 }), x, 0.5, -3.2, S); }
  for (const y of [0.4, 0.8]) mesh(rbox(15.4, 0.1, 0.06, 0.02), mat('#e8d9b8', { r: 0.8 }), 0.15, y, -3.2, S);
  // 圍欄後面的蘋果樹與向日葵、菜園的南瓜
  for (const [x, z, h, ry] of [[1.6, -7.4, 4.0, 0.4], [8.2, -6.6, 4.4, 2.1], [-9.2, -5.6, 4.2, 4.0]]) plant(S, 'appletree', h, x, 0, z, ry);
  for (let i = 0; i < 9; i++) plant(S, 'sunflower', 1.75 + 0.18 * (i % 3), [-2.2, -1.5, -0.7, 0.1, 0.9, 1.7, 2.5, 7.0, 7.8][i], 0, -3.75 - 0.25 * (i % 2), 0.25 * Math.sin(i * 2.4));
  for (const [x, z, h, ry] of [[3.6, -2.3, 0.6, 0.5], [-4.6, -2.2, 0.66, 2.4]]) plant(S, 'pumpkins', h, x, -0.03, z, ry);
  hayBale(S, 3.9, -4.6, 0.85, 1.2, 0.35); hayBale(S, 5.7, -5.2, 0.85, 1.2, -0.2);
  const tuft = new THREE.InstancedMesh(grassGeo(['#5fae42', '#7cc654', '#4c9a38']), leafMat(), 260), tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(); tuft.receiveShadow = true;
  for (let i = 0; i < 260; i++) { let x = R.range(-9, 9), z = R.range(-6, 2.6); if (Math.hypot(x, z + 0.6) < 1.9 || (z > 0.2 && Math.abs(x) < 3.4)) { x += Math.sign(x || 1) * 4; } const s = R.range(0.22, 0.42); tuft.setMatrixAt(i, tm.compose(V3(x, 0, z), tq.setFromEuler(te.set(0, R() * TAU, 0)), V3(s, s, s))); }
  S.add(tuft);
  return S;
}
/* 演出變化：0 農場母雞、1 金蛋母雞（下的是金蛋，裂開噴金光）、2 驚喜動物蛋（每顆蛋裡除了號碼球還蹦出不一樣的動物：小鴨、小企鵝、小三角龍，最後把母雞嚇昏） */
function hen(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'hen'), last = times[k - 1], V = X.v;
  const S = farmStage(R), hay = mat('#e9c35a', { r: 0.95 }), m4 = new THREE.Matrix4();
  // 巢
  const nest = group(S, 0, 0, -0.6);
  makeNest(nest, 0, 0.25, 0, 0.95, 0.32, [1, 1, 1]);
  const straw = new THREE.InstancedMesh(cyl(0.015, 0.015, 0.7, 4), hay, 160), q = new THREE.Quaternion(), e = new THREE.Euler();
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
    const b = faceNumber(ball(n, 0.24)); g.add(b);
    const glw = halo('#ffd27a', 1.5, V === 1 ? 1.6 : 0.8); g.add(glw);
    const chick = V === 2 ? makeActor(['duck', 'penguin', 'trice'][i % 3], { height: [0.4, 0.44, 0.36][i % 3], pet: true }) : null;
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
  const show = new Showcase(S, { size: 1.8, k: 0.3, hk: 0.3 });
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.6, [-3.5, 3.2, 7.5], [0, 0.8, -0.4], [-1.6, 1.8, 5.2], [0, 0.9, -0.4], 38, 36, 'out');
  const f0 = times[0] - 1.35;
  if (f0 - 1.6 > 1.5) shot(keys, 1.6, f0, [2.4, 1.6, 1.4], [0.2, 1.3, -0.5], [2.0, 1.5, 1.2], [0.2, 1.3, -0.5], 34, 32);
  times.forEach((T0, i) => {
    const o = eggs[i], nx = i < k - 1 ? times[i + 1] - 1.35 : last + 0.8;
    shot(keys, T0 - 1.35, T0 - 0.6, [2.6, 1.35, 1.0], [0, 1.05, -0.55], [2.2, 1.3, 0.8], [0, 1.1, -0.55], 36, 32);
    shot(keys, T0 - 0.6, T0 + 0.9, [o.x * 0.9 + 0.35, 0.95, 3.9], [o.x + 0.06, 0.55, 1.1], [o.x * 0.95 + 0.15, 1.1, 3.6], [o.x + 0.06, 0.68, 1.1], 36, 34, 'out');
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
        o.b.visible = t >= T0; o.b.position.set(0, 0.05 + 0.55 * rise + 0.03 * Math.sin(t * 3), 0); o.b.scale.setScalar(Math.max(0.01, rise)); o.b.rotation.set(0, (1 - rise) * 6 + 0.12 * Math.sin(t * 1.4), 0);
        o.glw.position.copy(o.b.position); o.glw.material.opacity = t >= T0 ? (V === 1 ? 0.2 : 0.08) + bell(seg(t, T0, T0 + 0.8)) * (V === 1 ? 0.6 : 0.3) : 0;
        if (o.chick) {
          // 小動物：蛋殼彈開後從蛋裡跳出來，站到蛋的右前方（不擋號碼球），最後一起蹦蹦跳跳
          const C = o.chick, cu = seg(t, T0 + 0.25, T0 + 0.75);
          C.root.visible = t > T0 + 0.25;
          C.root.position.set(0.44 * ease.out(cu), lerp(-0.1, -0.4, ease.in(cu)) + 0.4 * bell(cu) - (o.g.position.y - 0.4), -0.22 * cu); C.root.scale.setScalar(0.45 + 0.55 * ease.outBack(cu));
          C.root.rotation.set(0, -o.g.rotation.y + 0.4 * Math.sin(t * 1.3 + o.x), -o.g.rotation.z);
          if (cu < 1) C.pose('Jump', cu * C.dur('Jump'), false);
          else if (t > last + 0.2) C.pose(clipOf(C, 'Jump'), t + o.x);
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
  ground(S, '#fff', { mat: mat('#e8c8a4', { map: wood, r: 0.4, cc: 0.6, env: 0.45 }) });
  lights(S, { key: '#fff1e0', keyI: V === 1 ? 1.7 : 2.1, keyPos: [3, 8, 6], rim: PAL.rim, rimI: 1.8, hemiSky: PAL.hemi, hemiGround: '#c48a5a', hemiI: V === 1 ? 0.6 : 0.65, size: 5 });
  // 背牆與架上小盒子
  mesh(new THREE.PlaneGeometry(30, 12), mat(PAL.wall, { r: 0.9 }), 0, 6, -5, S);
  if (V === 1) { const st = new Particles(400, { shape: 'glow', fadeIn: 0, fadeOut: 0 }); for (let i = 0; i < 400; i++) st.add([R.range(-14, 14), R.range(0.5, 11), -4.95], [0, 0, 0], -1, 999, R.range(0.04, 0.12), R.pick(['#ffffff', '#ffe8a0', '#a0c8ff']), 2.5); st.done(); S.add(st.points); }
  const boxes = new THREE.InstancedMesh(merge([piece(rbox(0.48, 0.42, 0.4, 0.04), '#ffffff', [0, -0.09, 0]), piece(rbox(0.53, 0.13, 0.45, 0.03), '#e4e4e4', [0, 0.17, 0]), piece(rbox(0.09, 0.56, 0.46, 0.01), '#fffaf0', [0, -0.03, 0.003]), piece(new THREE.TorusGeometry(0.075, 0.022, 6, 14), '#fffaf0', [-0.075, 0.285, 0], [0, 0, 0.5], [1.2, 0.8, 1]), piece(new THREE.TorusGeometry(0.075, 0.022, 6, 14), '#fffaf0', [0.075, 0.285, 0], [0, 0, -0.5], [1.2, 0.8, 1])]), leafMat(), 60), m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const row = Math.floor(i / 15), col = i % 15; boxes.setMatrixAt(i, m4.makeTranslation(-7 + col, 1.6 + row * 1.2, -4.6)); boxes.setColorAt(i, new THREE.Color().setHSL(R(), 0.7, 0.62)); }
  const sw2 = swirlTex();
  if (V !== 2) S.add(boxes);
  else for (let i = 0; i < 48; i++) {
    // 糖果店：棒棒糖與糖果罐
    const row = Math.floor(i / 12), col = i % 12, x = -6.6 + col * 1.2, y = 1.3 + row * 1.2, c = new THREE.Color().setHSL(R(), 0.75, 0.65);
    if (i % 2) { const lp = group(S, x, y, -4.6); mesh(cyl(0.025, 0.025, 0.5, 6), mat('#ffffff'), 0, 0.25, 0, lp); const cs = '#' + c.getHexString(), d = mesh(cyl(0.26, 0.26, 0.08, 32), mat('#ffffff', { map: sw2(cs), r: 0.2, cc: 1 }), 0, 0.68, 0, lp); d.rotation.x = Math.PI / 2; }
    else { mesh(cyl(0.22, 0.22, 0.5, 20), mat('#ffffff', { r: 0.05, cc: 1, t: 0.35 }), x, y + 0.25, -4.6, S, false); for (let j = 0; j < 5; j++) mesh(sphere(0.07, 10, 8), mat(new THREE.Color().setHSL(R(), 0.8, 0.6), { r: 0.3, cc: 1 }), x + R.range(-0.12, 0.12), y + 0.08 + j * 0.07, -4.6 + R.range(-0.1, 0.1), S); }
  }
  for (let r = 0; r < 4; r++) mesh(rbox(16, 0.08, 0.6, 0.03), mat('#ffffff', { r: 0.4 }), 0, 1.25 + r * 1.2, -4.6, S);
  // 店裡後排的扭蛋機（球缸裡裝滿扭蛋）
  {
    const n = 14, cols = V === 1 ? ['#3a5aff', '#8a4aff', '#2ab0ff', '#ff5ab0'] : V === 2 ? ['#ff8ac0', '#5ad8b0', '#ffc84a', '#7ab8ff'] : ['#ff5f7a', '#ffc93c', '#4db8ff', '#7bdc5a'], pos = Array.from({ length: n }, (_, i) => [(i % 7 - 3) * 1.55 + (i > 6 ? 0.4 : 0), i > 6 ? 0.5 : 0, i > 6 ? -3.9 : -2.9]).filter(p => p[1] || Math.abs(p[0]) > 0.9), im = (g, m, f) => { const q = new THREE.InstancedMesh(g, m, pos.length); pos.forEach((p, i) => { q.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p[0], p[1], p[2])); if (f) q.setColorAt(i, new THREE.Color(cols[i % cols.length])); }); q.castShadow = q.receiveShadow = true; S.add(q); return q; };
    im(rbox(1.0, 1.0, 0.9, 0.1).translate(0, 0.5, 0), mat('#ffffff', { r: 0.3, cc: 1 }), true); im(rbox(1.04, 0.08, 0.94, 0.03).translate(0, 1.02, 0), metal('#f4e2b0', 0.25)); im(cyl(0.2, 0.2, 0.06, 24).rotateX(Math.PI / 2).translate(0, 0.45, 0.47), metal('#e6e9f0', 0.2)); im(rbox(0.32, 0.07, 0.07, 0.02).translate(0, 0.45, 0.52), mat('#ffd34d', { r: 0.3, cc: 1 })); im(rbox(0.62, 0.3, 0.03, 0.01).translate(0, 0.8, 0.455), mat('#ffffff', { r: 0.5 })); im(rbox(0.9, 0.12, 0.8, 0.05).translate(0, 1.98, 0), mat('#ffffff', { r: 0.3, cc: 1 }), true);
    const gl = im(rbox(0.9, 0.86, 0.8, 0.08).translate(0, 1.5, 0), mat('#ffffff', { r: 0.03, cc: 1, t: 0.16 })); gl.material.depthWrite = false; gl.renderOrder = 3; gl.castShadow = false;
    const cp = new THREE.InstancedMesh(sphere(0.12, 14, 10), mat('#ffffff', { r: 0.2, cc: 1 }), pos.length * 26), q4 = new THREE.Matrix4(); let c = 0; for (const p of pos) for (let i = 0; i < 26; i++) { const l = Math.floor(i / 9); cp.setColorAt(c, new THREE.Color().setHSL(R(), 0.8, 0.62)); cp.setMatrixAt(c++, q4.makeTranslation(p[0] + (i % 3 - 1) * 0.25 + R.range(-0.03, 0.03), p[1] + 1.2 + l * 0.2, p[2] + (Math.floor(i / 3) % 3 - 1) * 0.23 + R.range(-0.03, 0.03))); } S.add(cp);
    mesh(rbox(12.5, 0.5, 1.1, 0.04), mat(V === 1 ? '#26306a' : '#f6e6d4', { r: 0.7 }), 0.4, 0.25, -3.95, S);
    const neon = label(['ガチャ  扭蛋樂園', '★  星空扭蛋  ★', '糖果扭蛋屋'][V], { w: 1400, h: 260, fg: '#ffffff', stroke: ['#ff3d7f', '#4a8aff', '#ff5ab0'][V], sw: 18, glow: ['#ff5f9a', '#6ab0ff', '#ff8ad0'][V], font: ZH_FONT, size: 170, width: 6.4, emit: 1.35 }); neon.position.set(0, 4.15, -4.5); S.add(neon);
    const flag = new THREE.Shape(); flag.moveTo(-0.17, 0); flag.lineTo(0.17, 0); flag.lineTo(0, -0.4); const fg = new THREE.ShapeGeometry(flag); for (let i = 0; i < 26; i++) { const x = (i - 12.5) * 0.5, f = mesh(fg, mat(cols[i % 4], { r: 0.7, side: THREE.DoubleSide }), x, 3.55 - 0.35 * Math.cos((i % 13 - 6) / 6 * 1.4), -2.4, S, false); f.rotation.z = (i % 13 - 6) * 0.03; }
  }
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
  // 掉出來的大扭蛋：上下兩個有厚度的半球殼（外面、裡面、切口都有面），接縫有卡榫圈；打開後上殼整個彈開，落在旁邊
  const Rc = 0.27, shell = up => { const pts = [], s = up ? 1 : -1, N = 18, lip = up ? 0.268 : 0.284; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push([Math.max(1e-4, Math.sin(a) * Rc), s * Math.cos(a) * Rc]); } pts.push([lip, 0], [lip, up ? 0.012 : 0.022], [0.262, up ? 0.012 : 0.022], [0.25, 0]); for (let i = N; i >= 0; i--) { const a = i / N * Math.PI / 2; pts.push([Math.max(1e-4, Math.sin(a) * 0.25), s * Math.cos(a) * 0.25]); } return lathe(up ? pts.reverse() : pts, 48); };
  const topShell = shell(true), botShell = shell(false);
  const caps = nums.map((n, i) => {
    const g = group(S), lid = group(g);
    const cc = ['#ff5f8a', '#4db8ff', '#ffc93c', '#7bdc5a', '#b98cff'][i % 5];
    mesh(botShell, mat(cc, { r: 0.22, cc: 1, side: THREE.DoubleSide }), 0, 0, 0, g);
    const topM = mat('#f4fbff', { r: 0.04, cc: 1, t: 0.42, side: THREE.DoubleSide }); topM.depthWrite = false; mesh(topShell, topM, 0, 0, 0, lid).renderOrder = 3; mesh(new THREE.TorusGeometry(0.272, 0.011, 10, 56), mat('#ffffff', { r: 0.2, cc: 1 }), 0, 0.012, 0, lid).rotation.x = Math.PI / 2;
    const b = faceNumber(ball(n, 0.2)); g.add(b);
    const gl = halo('#ffd878', 1.3, 1.2); g.add(gl);
    return { g, lid, b, gl, x: (i - (k - 1) / 2) * 0.82, T0: times[i] };
  });
  const sp = new Particles(900, { shape: 'star', gravity: [0, -3, 0], drag: 1.3 });
  caps.forEach((c, i) => sp.burst({ t: c.T0, n: 90, at: [c.x, 0.5, 1.6], r: 0.15, speed: [1.5, 4.5], life: [0.5, 1.2], size: [0.04, 0.1], colors: ['#ffffff', '#fff0a8', '#ff9ad0', ballColor(nums[i])], k: 3, R }));
  sp.done(); S.add(sp.points);
  const hearts = new Confetti(400, { w: 0.09, h: 0.09 }); hearts.burst({ t: last + 0.6, n: 400, at: [0, 5, 1], dir: [0, -1, 0], cone: 1.3, speed: [0.5, 1.5], r: 7, R, colors: ['#ff5f8a', '#ffd34d', '#4db8ff', '#ffffff', '#b98cff'] }); hearts.done(); S.add(hearts.mesh);
  const show = new Showcase(S, { size: 1.5, color: '#ffc85a', k: V === 1 ? 0.6 : 0.3, hk: V === 1 ? 0.7 : 0.25 });
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.7, [4.2, 1.3, 9.5], [0, 2.1, -0.6], [1.9, 1.9, 7.0], [0, 2.05, -0.6], 34, 38, 'out');
  const f0 = times[0] - 1.45;
  if (f0 - 1.7 > 1.6) shot(keys, 1.7, f0, [0.8, 2.6, 1.8], [0, 2.3, -0.6], [0.5, 2.5, 1.6], [0, 2.3, -0.6], 40, 36);
  times.forEach((T0, i) => {
    const c = caps[i], nx = i < k - 1 ? times[i + 1] - 1.45 : last + 0.8;
    shot(keys, T0 - 1.45, T0 - 0.95, [0.9, 0.85, 1.6], [0, 0.62, 0.2], [0.7, 0.8, 1.4], [0, 0.62, 0.2], 34, 32);
    shot(keys, T0 - 0.95, T0 - 0.2, [c.x + 1.8, 0.5, 2.9], [0, 0.3, 0.6], [c.x + 0.9, 0.55, 2.9], [c.x, 0.3, 1.6], 40, 36, 'lin');
    shot(keys, T0 - 0.2, T0 + 0.85, [c.x - 0.4, 0.95, 4.0], [c.x + 0.08, 0.5, 1.5], [c.x - 0.12, 1.15, 3.7], [c.x + 0.08, 0.6, 1.5], 36, 34, 'out');
    if (nx - (T0 + 0.85) > 0.25) shot(keys, T0 + 0.85, nx, [0, 1.6, 5], [0, 1.0, 0.4], [0.3, 1.5, 4.6], [0, 1.0, 0.4], 40, 40);
  });
  shot(keys, last + 0.8, dur + 0.5, [-2.0, 1.0, 5.4], [0, 0.62, 0.9], [2.0, 1.6, 5.8], [0, 0.72, 0.7], 40, 42, 'lin');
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
        c.g.rotation.set(-(1 - ease.out(roll)) * 7, 0, bell(seg(t, T0 - 0.2, T0)) * Math.sin(t * 40) * 0.15);
        // 打開：上殼往上彈、翻一圈，落在右後方的桌面上（圓頂朝上，看得到完整的半球）
        const op = seg(t, T0, T0 + 0.62), oh = ease.out(op), hop = seg(t, T0 + 0.62, T0 + 0.86);
        c.lid.position.set(0.36 * oh, 0.95 * 4 * op * (1 - op) * (1 - op * 0.25) - 0.27 * op * op + 0.06 * bell(hop), -0.62 * oh); c.lid.rotation.set(-TAU * ease.inOut(op) + 0.12 * bell(hop), 0, 0);
        const rise = ease.outBack(seg(t, T0 + 0.05, T0 + 0.55), 1.8);
        c.b.visible = t >= T0; c.b.position.set(0, 0.56 * rise + 0.02 * Math.sin(t * 2.4 + c.x * 3) * rise, 0); c.b.scale.setScalar(Math.max(0.01, 0.55 + 0.6 * rise));
        c.b.quaternion.setFromEuler(new THREE.Euler(0, (1 - rise) * 8 + Math.sin(t * 1.5) * 0.12, 0));
        c.gl.position.copy(c.b.position); c.gl.material.opacity = t >= T0 ? 0.06 + bell(seg(t, T0, T0 + 0.7)) * 0.3 : 0;
      });
      const si = times.findIndex(h => t >= h && t < h + 1.0);
      if (si >= 0) { show.g.position.set(caps[si].x, 0.89, 1.2); show.update(t, times[si], times[si] + 0.75, cam); } else show.update(t, -9, -8);
      sp.update(t); hearts.update(t);
      rig(cam, t, { shake: H.shake, hand: 0.025 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.7, exposure: 1.0, vignette: 0.4, sat: 1.1, contrast: 1.02 };
    }
  };
}

export const SCENES = { slot, balls, bull, hen, gacha };
