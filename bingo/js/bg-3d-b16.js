/* 賓果連線 — 3D 開獎動畫（二十四）：廟宇籤筒的第 2、3 種演出（第 1 種「夜晚廟口」仍用 bg-3d-a2.js 的 stick）
   1 擲筊開籤櫃：老爺爺合掌默念、擲出一對筊杯 → 一正一反「聖筊」→ 六十甲子籤詩櫃彈開一個抽屜，籤詩捲軸飛出來攤開 → 最後擲出「立筊」，整櫃抽屜一起打開
   2 天燈許願：老街鐵道上三個人輪流放天燈 → 天燈升到夜空，轉到正面亮出號碼 → 滿天天燈一起升空
   模型沒載到時，改用原本的籤筒。 */
import { THREE } from './bg-3d.js?v=bg24';
import { lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label, halo, ground, lights, sky, stars, spot, beamCone, Particles, Confetti, shockRing, cutFx, restHeight, ZH_FONT, NUM_FONT } from './bg-3d-kit.js?v=bg24';
import { hasModel } from './bg-3d-models.js?v=bg24';
import { merge, piece, lantern, leafMat, moonDisc } from './bg-3d-parts.js?v=bg24';
import { cast, cam0, shot, rigOf, shadowAll, peak, TAU, V3 } from './bg-3d-cast.js?v=bg24';
import { SCENES as OLD } from './bg-3d-a2.js?v=bg24';
import { say } from './bg-3d-b2.js?v=bg24';

const PI = Math.PI;

/* ======================================================================
   1. 擲筊開籤櫃
   ====================================================================== */
/* 筊杯：新月形木塊，一面平（木色）、一面圓（紅漆）。平面朝下躺在 y＝0 */
const L_BWEI = 0.25;
function bweiGeo() {
  const N = 28, M = 10, pos = [], col = [], idx = [], red = new THREE.Color('#c2160f'), wood = new THREE.Color('#e9b878'), A = 1.25, Rr = 0.2;
  const add = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); };
  for (let i = 0; i <= N; i++) {
    const a = (i / N * 2 - 1) * A, w = 0.075 * Math.pow(Math.max(0.0001, Math.cos(a / A * PI / 2)), 0.62), h = w * 1.05;
    for (let j = 0; j <= M; j++) { const b = j / M * PI, r = Rr - 0.02 + w * Math.cos(b); add(Math.sin(a) * r * 1.28, h * Math.sin(b), Math.cos(a) * r - Rr * 0.72, red); }
    for (const s of [1, -1]) { const r = Rr - 0.02 + w * s; add(Math.sin(a) * r * 1.28, 0, Math.cos(a) * r - Rr * 0.72, wood); }
  }
  const W = M + 3;
  for (let i = 0; i < N; i++) { const p = i * W, q = p + W; for (let j = 0; j < M; j++) idx.push(p + j, q + j, p + j + 1, p + j + 1, q + j, q + j + 1); idx.push(p + M + 1, p + M + 2, q + M + 1, q + M + 1, p + M + 2, q + M + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const STEM = '甲乙丙丁戊己庚辛壬癸', BRANCH = '子丑寅卯辰巳午未申酉戌亥';
const NC = 10, NR = 6, DW = 0.62, DH = 0.47, CY0 = 0.62, CZ = -2.2;   // 籤詩櫃：10 欄 6 列；抽屜正面在 z＝CZ
const drawerAt = i => [(i % NC - (NC - 1) / 2) * DW, CY0 + (NR - 0.5 - Math.floor(i / NC)) * DH];

function jiaobei(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'jiao'), last = times[k - 1];
  const S = new THREE.Scene(); S.background = new THREE.Color('#1c0c07'); S.fog = new THREE.Fog('#2a120a', 10, 26);
  const brick = canvasTex(1024, 1024, (g, w) => { g.fillStyle = '#4e1c12'; g.fillRect(0, 0, w, w); const n = 8, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = R.range(-12, 12); g.fillStyle = `rgb(${146 + v},${66 + v * 0.7},${42 + v * 0.5})`; g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,10,0' : '255,190,150'},.05)`; g.beginPath(); g.arc(x * s + R() * s, y * s + R() * s, 2 + R() * 14, 0, 7); g.fill(); } } });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(12, 12);
  ground(S, '#fff', { mat: mat('#ffffff', { map: brick, r: 0.42, cc: 0.35 }), r: 16 });
  lights(S, { key: '#ffdcae', keyI: 2.3, keyPos: [-5, 6.5, 5.5], rim: '#ff9a4a', rimI: 0.9, hemiSky: '#ffd8b0', hemiGround: '#4a1a10', hemiI: 0.75, size: 5 }); S.userData.envI = 0.42;
  const red = mat('#9e1712', { r: 0.38, cc: 0.7 }), dark = mat('#2a0d07', { r: 0.8 }), gold = metal('#dca544', 0.28), wood = mat('#6b2412', { r: 0.42, cc: 0.55 });
  /* 後牆、紅柱與對聯、橫樑 */
  mesh(new THREE.PlaneGeometry(26, 9), mat('#6a1d13', { r: 0.85 }), 0, 4.5, CZ - 0.95, S);
  for (const s of [-1, 1]) {
    mesh(cyl(0.3, 0.34, 7, 32), red, s * 4.15, 3.5, -1.35, S); mesh(cyl(0.44, 0.48, 0.34, 32), mat('#8f877c', { r: 0.9 }), s * 4.15, 0.17, -1.35, S);
    const c = label('', { w: 160, h: 1024, bg: '#7a0e0c', border: '#e6b550', bw: 12, radius: 18, width: 0.44, lit: true });
    const tx = [...(s < 0 ? '誠心擲筊問吉數' : '開櫃得籤中賓果')]; c.material.map = canvasTex(160, 1024, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#5a0a08'); q.addColorStop(0.5, '#a01812'); q.addColorStop(1, '#5a0a08'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6b550'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffd977'; g.font = `900 104px ${ZH_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; tx.forEach((ch, i) => g.fillText(ch, w / 2, 92 + i * 140)); });
    c.position.set(s * 4.12, 2.75, -0.99); S.add(c);
    for (const [x, z] of [[s * 6.6, -2.2], [s * 7.4, 1.4]]) mesh(cyl(0.3, 0.34, 7, 24), red, x, 3.5, z, S);
  }
  for (const [y, z, h] of [[4.55, -1.35, 0.42], [5.3, 0.6, 0.5]]) mesh(rbox(17, h, 0.4, 0.04), mat('#1d5a48', { r: 0.5, cc: 0.4 }), 0, y, z, S);
  /* 斜斜灑進來的陽光 */
  const beams = [[-5.2, -0.6], [-3.6, 0.9], [-6.6, 1.8]].map(([x, z], i) => { const b = beamCone('#ffd9a0', 0.32, 1.05, 8.5, 0.2); b.position.set(x + 1.9, 3.2, z); b.rotation.z = -0.62; S.add(b); return b; });
  const motes = new Particles(260, { shape: 'glow', fadeIn: 0.2, fadeOut: 0.8, drag: 0 }); for (let i = 0; i < 260; i++) motes.add([R.range(-5, 4), R.range(0.3, 4), R.range(-1.6, 2.8)], [R.range(-0.04, 0.06), R.range(-0.03, 0.05), 0], -8 + R() * (dur + 8), R.range(6, 9), R.range(0.012, 0.03), '#ffdca0', 1.3); motes.done(); S.add(motes.points);

  /* 籤詩櫃：外框、頂冠、底座、格線；60 個抽屜都能拉出來 */
  const cab = group(S, 0, 0, 0), W = NC * DW, H = NR * DH, yc = CY0 + H / 2;
  mesh(rbox(W + 0.34, 0.6, 0.98, 0.04), wood, 0, 0.3, CZ - 0.42, cab); mesh(rbox(W + 0.44, 0.09, 1.08, 0.03), gold, 0, 0.6, CZ - 0.42, cab);
  mesh(new THREE.PlaneGeometry(W, H), dark, 0, yc, CZ - 0.78, cab);
  for (const s of [-1, 1]) mesh(rbox(0.16, H + 0.1, 0.94, 0.03), wood, s * (W / 2 + 0.085), yc, CZ - 0.42, cab);
  const slats = []; for (let i = 0; i <= NC; i++) slats.push(piece(rbox(0.035, H, 0.72, 0.006), '#4a170b', [(i - NC / 2) * DW, yc, CZ - 0.37])); for (let j = 0; j <= NR; j++) slats.push(piece(rbox(W, 0.035, 0.72, 0.006), '#4a170b', [0, CY0 + j * DH, CZ - 0.37]));
  mesh(merge(slats), leafMat(), 0, 0, 0, cab);
  mesh(rbox(W + 0.5, 0.16, 1.06, 0.04), wood, 0, CY0 + H + 0.1, CZ - 0.42, cab); mesh(rbox(W + 0.62, 0.05, 1.16, 0.02), gold, 0, CY0 + H + 0.2, CZ - 0.42, cab);
  const plq = label('六十甲子籤', { w: 1024, h: 230, bg: ['#5a0c08', '#8f1a10'], border: '#e6b550', bw: 16, radius: 26, fg: '#ffd977', font: ZH_FONT, size: 138, width: 2.5, lit: true }); plq.position.set(0, CY0 + H + 0.53, CZ - 0.1); cab.add(plq); mesh(rbox(2.6, 0.64, 0.1, 0.03), gold, 0, CY0 + H + 0.53, CZ - 0.17, cab);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.2 - i * 0.055, 0.03, 8, 28, PI * 1.45), gold, s * (1.62 + i * 0.36), CY0 + H + 0.42 - i * 0.04, CZ - 0.14, cab).rotation.z = s > 0 ? 0.4 : PI - 0.4 - PI * 1.45 + PI;
  const N = NC * NR, tw = DW - 0.055, th = DH - 0.055;
  const box = new THREE.InstancedMesh(merge([piece(rbox(tw, th, 0.045, 0.012), '#a5371c', [0, 0, -0.022]), piece(rbox(tw - 0.05, 0.02, 0.56, 0.004), '#c98a4a', [0, -th / 2 + 0.03, -0.32]), ...[-1, 1].map(s => piece(rbox(0.02, th - 0.09, 0.56, 0.004), '#b97a3e', [s * (tw / 2 - 0.03), -0.02, -0.32])), piece(rbox(tw - 0.05, th - 0.09, 0.02, 0.004), '#a86c34', [0, -0.02, -0.59])]), leafMat(), N);
  const atlas = canvasTex(1280, 576, (g, w, h) => { const cw = w / NC, ch = h / NR; for (let i = 0; i < N; i++) { const x = (i % NC) * cw, y = Math.floor(i / NC) * ch; g.fillStyle = '#f6e6bd'; g.fillRect(x, y, cw, ch); g.strokeStyle = '#a8201a'; g.lineWidth = 5; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10); g.fillStyle = '#7a120e'; g.font = `900 54px ${ZH_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(STEM[i % 10] + BRANCH[i % 12], x + cw / 2, y + ch / 2 + 3); } });
  const tag = new THREE.PlaneGeometry(0.34, 0.2), tagM = mat('#ffffff', { map: atlas, r: 0.7 }), off = new Float32Array(N * 2); for (let i = 0; i < N; i++) off.set([(i % NC) / NC, 1 - (Math.floor(i / NC) + 1) / NR], i * 2);
  tag.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2)); tagM.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 aOff;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${(1 / NC).toFixed(5)}, ${(1 / NR).toFixed(5)}) + aOff;`); };
  const tags = new THREE.InstancedMesh(tag, tagM, N), knob = new THREE.InstancedMesh(merge([piece(sphere(0.03, 12, 8), '#f2c456', [0, 0, 0.045]), piece(cyl(0.034, 0.04, 0.012, 16), '#c08a2a', [0, 0, 0.012], [PI / 2, 0, 0])]), metal('#ffffff', 0.25), N); knob.material.vertexColors = true;
  for (const m of [box, tags, knob]) { m.castShadow = m === box; m.receiveShadow = true; m.frustumCulled = false; cab.add(m); }
  const Dm = new THREE.Matrix4(), setDrawer = (i, out) => { const [x, y] = drawerAt(i); box.setMatrixAt(i, Dm.makeTranslation(x, y, CZ + out)); tags.setMatrixAt(i, Dm.makeTranslation(x, y + 0.055, CZ + out + 0.003)); knob.setMatrixAt(i, Dm.makeTranslation(x, y - 0.115, CZ + out)); };
  /* 兩側供桌：紅燭、鮮花、供果；紅燈籠 */
  const flames = [];
  for (const s of [-1, 1]) {
    const T = group(S, s * 4.05, 0, 0.15); mesh(rbox(1.3, 0.09, 0.8, 0.02), wood, 0, 0.86, 0, T); mesh(rbox(1.2, 0.8, 0.7, 0.03), mat('#8a1712', { r: 0.6 }), 0, 0.42, 0, T);
    for (const q of [-0.4, 0.4]) { mesh(lathe([[0.01, 0], [0.1, 0], [0.1, 0.03], [0.03, 0.06], [0.03, 0.14], [0.08, 0.17], [0.01, 0.18]], 20), gold, q, 0.905, 0, T); mesh(cyl(0.045, 0.05, 0.42, 16), mat('#d01a18', { r: 0.35, cc: 0.7 }), q, 1.29, 0, T); const f = group(T, q, 1.5, 0); mesh(lathe([[0.001, 0], [0.018, 0.02], [0.021, 0.04], [0.011, 0.085], [0.001, 0.125]], 12), glow('#ffc05a', 4.2), 0, 0, 0, f, false); const h = halo('#ff9a3a', 0.7, 0.8); h.position.y = 0.05; f.add(h); flames.push(f); }
    const om = mat('#ff8a1a', { r: 0.45, cc: 0.4 }); mesh(lathe([[0.01, 0], [0.1, 0], [0.08, 0.04], [0.22, 0.08], [0.24, 0.11], [0.01, 0.08]], 24), mat('#f2f4f8', { r: 0.2, cc: 1 }), 0, 0.905, 0.05, T); [[0.09, 0], [-0.05, 0.08], [-0.05, -0.08]].forEach(([x, z]) => mesh(sphere(0.085, 18, 12), om, x, 1.07, 0.05 + z, T)); mesh(sphere(0.085, 18, 12), om, 0, 1.2, 0.05, T);
  }
  const lans = []; for (const [x, z, r] of [[-3.0, 0.2, 0.34], [3.0, 0.2, 0.34], [-5.4, 0.4, 0.38], [5.4, 0.4, 0.38], [-1.15, -1.2, 0.24], [1.15, -1.2, 0.24]]) lans.push({ ...lantern(S, x, 4.35 - (r < 0.3 ? 0.12 : 0), z, r, '#ff3a22', 1.0, 1.6, 0.5), ph: R() * 6 });
  /* 紅色跪墊 */
  { const c = group(S, -2.05, 0, 0.35); mesh(rbox(0.95, 0.2, 0.62, 0.09), mat('#c81f1f', { r: 0.8, sheen: '#ff9a8a' }), 0, 0.1, 0, c); for (const s of [-1, 1]) mesh(rbox(0.97, 0.03, 0.03, 0.01), gold, 0, 0.1, s * 0.31, c); }
  /* 老爺爺：站在左前方擲筊 */
  const G = cast('grandpa', { height: 1.7 }), GX = -1.95, GZ = 1.1, GY = 0.86; S.add(G.root);
  const SP = 1.25, toss = times.map(t => t - 2.55), PRE = k === 1 ? last - 5.2 : null, FIN = last + 1.1;
  const plan = [[-1, 'Pray']]; if (PRE !== null) plan.push([PRE, 'Jiao', false, SP], [PRE + 2.0, 'Pray']); toss.forEach((a, i) => { plan.push([a, 'Jiao', false, SP]); plan.push([a + 1.72, i === k - 1 ? 'Clap' : 'Idle']); }); plan.push([FIN, 'Jiao', false, SP], [FIN + 2.05, 'Cheer']);
  /* 每一次擲筊：放手時刻、兩個筊杯的落點與最後朝向（0＝圓面朝上，PI＝平面朝上，'立'＝立起來） */
  const throws = [...(PRE !== null ? [[PRE, [PI, PI], '笑筊～再一次！', '#ff8a2a']] : []), ...toss.map(a => [a, [0, PI], '聖筊！', '#d8201a']), [FIN, [0, PI / 2], '立筊！！', '#c8860a']].map(([a, fin, tx, col], i) => ({ a, r: a + 0.7 / SP, fin, y: [R.range(-0.5, 0.5), R.range(-0.5, 0.5)], z: [1.72 + R.range(-0.06, 0.06), 1.9 + R.range(-0.06, 0.06)], x: [-0.5 + R.range(-0.04, 0.04), 0.02 + R.range(-0.04, 0.04)], tag: label(tx, { w: 1024, h: 300, fg: '#ffffff', stroke: col, sw: 40, font: ZH_FONT, size: tx.length > 4 ? 150 : 210, width: tx.length > 4 ? 1.7 : 1.35, emit: 1.1 }) }));
  throws.forEach(q => { q.tag.visible = false; S.add(q.tag); });
  const bg = bweiGeo(), bm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15, side: THREE.DoubleSide }), bw = [0, 1].map(() => mesh(bg, bm, 0, 0, 0, S)), bv = []; { const p = bg.attributes.position; for (let i = 0; i < p.count; i += 3) bv.push(V3(p.getX(i), p.getY(i), p.getZ(i))); }
  const thud = new Particles(500, { shape: 'smoke', add: false, drag: 2.6, grow: 2.2, opacity: 0.3 }); throws.forEach(q => [0, 1].forEach(j => { for (const d of [0.55, 0.85]) thud.burst({ t: q.r + d, n: d > 0.6 ? 6 : 14, at: [q.x[j], 0.03, q.z[j]], r: 0.05, flatY: 0.1, dir: [0, 0.35, 0], cone: 1.5, speed: [0.3, 0.9], life: [0.4, 0.8], size: [0.05, 0.12], colors: ['#d8a890'], k: 1, R }); })); thud.done(); S.add(thud.points);
  /* 抽屜與籤詩捲軸 */
  const pick = []; nums.forEach((_, i) => { let d; do { const c = Math.round(lerp(1.4, NC - 2.4, k === 1 ? 0.55 : i / (k - 1)) + R.range(-0.7, 0.7)), r = R.int ? 1 + Math.floor(R() * 3) : 2; d = r * NC + Math.max(0, Math.min(NC - 1, c)); } while (pick.includes(d)); pick.push(d); });
  const gap = Math.min(1.22, 5.0 / Math.max(k, 2)), SF = Math.min(1, gap / 1.22), SY = 2.42, SZ = 0.55, rolls = nums.map((n, i) => {
    const g = group(S); g.scale.setScalar(SF);
    const tex = canvasTex(512, 720, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff8e2'); q.addColorStop(1, '#f3dfae'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8241c'; c.lineWidth = 14; c.strokeRect(22, 22, w - 44, h - 44); c.lineWidth = 4; c.strokeRect(40, 40, w - 80, h - 80); c.fillStyle = '#a8140e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 60px ${ZH_FONT}`; c.fillText('上上大吉', w / 2, 108); c.font = `900 ${n > 99 ? 210 : 300}px ${NUM_FONT}`; const s = String(n), tw2 = c.measureText(s).width, kk = Math.min(1, 400 / tw2); c.save(); c.translate(w / 2, 372); c.scale(kk, 1); c.fillText(s, 0, 0); c.restore(); if (/^(6|9|66|99|68|86|89|98)$/.test(s)) c.fillRect(w / 2 - 80, 510, 160, 14); c.fillStyle = '#5a2a0a'; c.font = `900 58px ${ZH_FONT}`; c.fillText(`第 ${n} 籤`, w / 2, 608); });
    const paper = mesh(new THREE.PlaneGeometry(0.92, 1.3), mat('#ffffff', { map: tex, r: 0.75, side: THREE.DoubleSide }), 0, 0, 0, g), blank = mesh(new THREE.PlaneGeometry(0.92, 1.3), mat('#f3dfae', { r: 0.8 }), 0, 0, -0.004, g); blank.rotation.y = PI;
    const rod = merge([piece(cyl(0.035, 0.035, 0.98, 16), '#8a1712', [0, 0, 0], [0, 0, PI / 2]), ...[-1, 1].map(s => piece(cyl(0.048, 0.048, 0.07, 16), '#e6b550', [s * 0.52, 0, 0], [0, 0, PI / 2]))]), rm = mat('#ffffff', { r: 0.35, cc: 0.7 }); rm.vertexColors = true; const top = mesh(rod, rm, 0, 0.65, 0, g), bot = mesh(rod, rm, 0, -0.65, 0, g), roll = mesh(cyl(0.062, 0.062, 0.9, 20), mat('#f6e6bd', { r: 0.8 }), 0, 0, 0, g); roll.rotation.z = PI / 2;
    const cord = mesh(cyl(0.006, 0.006, 0.4, 4), mat('#c81f1f'), 0, 0.85, 0, g), tas = mesh(cyl(0.012, 0.03, 0.2, 10), mat('#d8201a', { r: 0.8 }), 0.52, -0.78, 0, g); const hl = halo('#ffd98a', 2.6, 0.8); hl.position.z = -0.1; g.add(hl);
    return { g, tex, paper, blank, top, bot, roll, cord, tas, hl, T0: times[i], x: (i - (k - 1) / 2) * gap, d: pick[i], from: V3(drawerAt(pick[i])[0], drawerAt(pick[i])[1] + 0.05, CZ + 0.28) };
  });
  const drawL = new THREE.PointLight('#ffd27a', 0, 5, 1.4); S.add(drawL); const dh = halo('#ffd27a', 1.6, 1.4); dh.visible = false; S.add(dh);
  const gold2 = new Particles(1400, { shape: 'star', gravity: [0, -0.9, 0], drag: 1.3 });
  const pathOf = (o, u) => V3(lerp(o.from.x, o.x, smooth(u)), lerp(o.from.y, SY, smooth(u)) + 0.55 * bell(u), lerp(o.from.z, SZ, ease.out(u)));
  rolls.forEach(o => { for (let j = 0; j < 70; j++) { const u = j / 70, p = pathOf(o, u); gold2.add(p.toArray(), [R.range(-0.3, 0.3), R.range(-0.2, 0.4), R.range(-0.2, 0.3)], lerp(o.T0 - 0.42, o.T0 - 0.02, u), R.range(0.4, 0.9), R.range(0.03, 0.075), R.pick(['#ffe9a8', '#ffc24a']), 2.6); } gold2.burst({ t: o.T0, n: 90, at: [o.x, SY, SZ], r: 0.4, speed: [1.0, 3.2], life: [0.5, 1.1], size: [0.035, 0.085], colors: ['#ffe9a8', '#ffb347', '#ffffff'], k: 2.8, R }); });
  const OPEN = FIN + 2.3; for (let i = 0; i < 300; i++) { const d = Math.floor(R() * N), [x, y] = drawerAt(d); gold2.add([x, y, CZ + 0.4], [R.range(-0.7, 0.7), R.range(0.2, 2.4), R.range(1.2, 4.2)], OPEN + R() * 0.9, R.range(0.8, 1.6), R.range(0.04, 0.1), R.pick(['#ffe9a8', '#ffc24a', '#fff6d8']), 2.8); } gold2.done(); S.add(gold2.points);
  const conf = new Confetti(420, { fall: 0.7 }); for (let q = 0; q < 6; q++) conf.burst({ t: OPEN + 0.1 + q * 0.14, n: 70, at: [(q % 2 ? 1 : -1) * R.range(0.5, 2.6), R.range(1.4, 3), CZ + 0.4], dir: [0, 0.75, 1], cone: 0.6, speed: [3, 7], colors: ['#fff6dc', '#f3dfae', '#ff4a3a', '#ffd34d'], R }); conf.done(); S.add(conf.mesh);
  const ring = shockRing('#ffd98a', 2.4); ring.rotation.x = -PI / 2; S.add(ring);
  /* 運鏡 */
  const cam = cam0(), keys = [], t0 = PRE ?? toss[0];
  shot(keys, 0, Math.min(1.75, t0 - 0.5), [3.9, 3.3, 6.6], [0.2, 2.35, -1.8], [2.1, 2.35, 5.7], [-0.3, 1.9, -1.2], 44, 42, 'out');
  shot(keys, Math.min(1.75, t0 - 0.5), t0 + 0.2, [-0.15, 1.55, 3.5], [-1.6, 1.32, 1.0], [-0.45, 1.5, 3.2], [-1.65, 1.35, 1.0], 38, 36);
  const throwShot = (a, end) => { shot(keys, a - 0.05, a + 0.98, [0.9, 1.75, 5.1], [-1.05, 1.15, 1.2], [0.55, 1.35, 4.8], [-0.75, 0.72, 1.5], 42, 40, 'in'); shot(keys, a + 0.98, end, [-0.15, 1.12, 3.75], [-0.2, 0.1, 1.8], [-0.18, 1.0, 3.45], [-0.2, 0.12, 1.8], 38, 36, 'out'); };
  if (PRE !== null) { throwShot(PRE, PRE + 2.1); shot(keys, PRE + 2.1, toss[0] - 0.05, [-0.35, 1.55, 3.3], [-1.6, 1.4, 1.0], [-0.55, 1.5, 3.1], [-1.65, 1.4, 1.0], 38, 36); }
  rolls.forEach((o, i) => {
    throwShot(toss[i], o.T0 - 0.62); const nx = i < k - 1 ? toss[i + 1] - 0.05 : last + 0.95, dx = o.from.x;
    shot(keys, o.T0 - 0.62, o.T0 - 0.3, [dx * 0.8 + 0.5, o.from.y + 0.35, 0.95], [dx, o.from.y, CZ], [dx * 0.8 + 0.45, o.from.y + 0.32, 1.05], [dx, o.from.y + 0.05, CZ + 0.2], 38, 40);
    keys.push({ t: o.T0 - 0.02, p: [o.x * 0.92 + 0.12, SY - 0.05, SZ + 3.5], l: [o.x, SY - 0.13, SZ], fov: 36, e: 'inOut' }); keys.push({ t: nx, p: [o.x * 0.85, SY, SZ + 3.3], l: [o.x, SY - 0.14, SZ], fov: 35, e: 'inOut' });
  });
  shot(keys, last + 0.95, FIN + 1.0, [0.95, 1.8, 5.2], [-1.05, 1.15, 1.2], [0.6, 1.4, 4.7], [-0.75, 0.7, 1.5], 42, 40, 'in'); shot(keys, FIN + 1.0, OPEN - 0.12, [-0.2, 0.95, 3.9], [-0.22, 0.14, 1.8], [-0.12, 0.62, 3.35], [-0.12, 0.17, 1.84], 37, 34, 'out');
  shot(keys, OPEN - 0.12, dur + 0.5, [0.5, 1.95, 6.0], [0, 1.95, -1.2], [0.15, 2.15, 7.1], [0, 1.85, -1.0], 46, 48, 'out');
  const { rig, cuts } = rigOf(keys), E = new THREE.Euler(), Q = new THREE.Quaternion(), hold = V3(), hb = ['HandL', 'HandR'].map(n => G.A?.model.getObjectByName(n) || G.A?.model.getObjectByName(n[0] + 'and.' + n[4]) || G.A?.model.getObjectByName('Hand.' + n[4])), h1 = V3();
  /* 一個筊杯在 t 秒的樣子；放手前跟著老爺爺的手 */
  const setBwei = (m, j, t) => {
    let q = null; for (const w of throws) if (t >= w.r - 0.001) q = w; const nx = throws.find(w => w.r > t);
    const back = q ? q.r + 1.72 : -1;
    if (!q || (nx && t > back)) {   // 拿在手上：兩個疊在一起、平面相對
      m.visible = true; m.position.copy(hold).add(V3(0.01, 0.05 + (j ? 0.012 : 0), 0.03)); m.quaternion.setFromEuler(E.set(j ? 0 : PI, G.root.rotation.y, 0)); return;
    }
    const a = t - q.r, F = 0.55, to = V3(q.x[j], 0, q.z[j]), fly = seg(a, 0, F), from = q.h ||= { p: hold.clone().add(V3(0.02, 0.06, 0.05)) }, stand = q.fin[j] === PI / 2, D = stand ? 1.45 : 1.12;
    const u = seg(a, 0, stand ? 1.05 : 0.92), spin = (1 - ease.out(u)) * TAU * (j ? 2 : -2), tumble = (1 - ease.out(seg(a, 0, F + 0.18))) * (j ? 2.6 : -2.2), wob = a > 0.85 ? Math.sin((a - 0.85) * 24) * 0.16 * Math.exp(-(a - 0.85) * 5) : 0;
    const x = lerp(from.p.x, to.x, fly) + (a > F ? (0.12 * (j ? 1 : -0.6)) * ease.out(seg(a, F, D)) : 0), z = lerp(from.p.z, to.z, fly) + 0.06 * ease.out(seg(a, F, D));
    const yaw = q.y[j] + (stand ? TAU * 1.5 * (1 - ease.out(seg(a, 0.5, 1.4))) : (1 - ease.out(seg(a, 0, 1.1))) * 3);
    if (stand) Q.setFromEuler(E.set(spin + wob - PI / 2 * seg(a, 0, 0.9), 0, tumble)); else Q.setFromEuler(E.set(q.fin[j] + spin + wob, 0, tumble));
    m.quaternion.setFromAxisAngle(V3(0, 1, 0), yaw).multiply(Q);
    const base = restHeight(bv, m.quaternion), hop = 0.24 * bell(seg(a, F, F + 0.3)) + 0.07 * bell(seg(a, F + 0.3, F + 0.47)), y = a < F ? Math.max(lerp(from.p.y, base, fly * fly * 0.35 + fly * 0.65) + 1.0 * bell(fly) * 0.85, base) : base + hop;
    m.visible = true; m.position.set(x, y, z);
  };
  return {
    scene: S, camera: cam,
    update(t, H2) {
      G.root.position.set(GX, 0, GZ); G.root.rotation.y = GY + 0.05 * Math.sin(t * 0.7); G.act(t, plan, 0.25); G.root.updateMatrixWorld(true);
      if (hb[0] && hb[1]) { hold.setFromMatrixPosition(hb[0].matrixWorld).add(h1.setFromMatrixPosition(hb[1].matrixWorld)).multiplyScalar(0.5); hold.x += Math.sin(GY) * 0.07; hold.z += Math.cos(GY) * 0.07; } else hold.set(GX + 0.45, 1.1, GZ + 0.35);
      /* 放手點固定記成第一次算到的位置：每次都用同一個姿勢重算，跳著播放也一樣 */
      for (const q of throws) if (!q.h) q.h = { p: V3(GX + 0.42, 1.28, GZ + 0.42) };
      setBwei(bw[0], 0, t); setBwei(bw[1], 1, t);
      throws.forEach((q, i) => { const a = q.r + (i === throws.length - 1 ? 1.12 : 0.88), end = q.r + (i === throws.length - 1 ? 1.72 : 1.5), v = t > a && t < end; q.tag.visible = v; if (v) { q.tag.position.set(-0.2, 0.47 + 0.02 * Math.sin(t * 6), 1.6); q.tag.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, a, a + 0.24), 2.6))); q.tag.quaternion.copy(cam.quaternion); } });
      /* 抽屜：選中的先抖兩下，再彈出來；最後整櫃從中央往外一起打開 */
      dh.visible = false; drawL.intensity = 0;
      for (let i = 0; i < N; i++) { const [x, y] = drawerAt(i), dl = Math.hypot(x, (y - yc) * 1.3) * 0.17, o = ease.outBack(seg(t, OPEN + dl, OPEN + dl + 0.3), 1.8); setDrawer(i, 0.36 * o + (t > FIN + 1.9 && t < OPEN + dl ? 0.012 * Math.sin(t * 46 + i) * seg(t, FIN + 1.9, OPEN) : 0)); }
      rolls.forEach((o, i) => {
        const T0 = o.T0, u = ease.outBack(seg(t, T0 - 0.52, T0 - 0.32), 1.7), shake = t > T0 - 0.95 && t < T0 - 0.52 ? 0.012 * Math.sin(t * 60) : 0;
        if (t > T0 - 0.95) setDrawer(o.d, Math.max(0.4 * u, 0.36 * seg(t, OPEN, OPEN + 0.3)) + shake);
        const gl = bell(seg(t, T0 - 0.55, T0 + 0.35)); if (gl > 0) { dh.visible = true; dh.position.copy(o.from).add(V3(0, 0.1, 0.05)); dh.material.opacity = gl; drawL.position.copy(o.from).add(V3(0, 0.2, 0.5)); drawL.intensity = 9 * gl; }
        const on = t > T0 - 0.44; o.g.visible = on; if (!on) return;
        const f = seg(t, T0 - 0.42, T0 - 0.04), un = ease.outBack(seg(t, T0 - 0.05, T0 + 0.3), 1.15), op = Math.max(0.015, Math.min(1.04, un)); o.g.position.copy(pathOf(o, f)); o.g.position.y += 0.02 * Math.sin(t * 1.7 + i) * seg(t, T0, T0 + 0.6); o.g.rotation.set(0.04 * Math.sin(t * 1.3 + i * 2), (1 - ease.out(f)) * 5 + 0.05 * Math.sin(t * 0.9 + i), (1 - f) * 0.9);
        const hh = 1.3 * op, open = t >= T0 - 0.05; o.paper.visible = o.blank.visible = open; o.paper.scale.y = o.blank.scale.y = op; o.tex.repeat.y = op; o.tex.offset.y = 1 - op; const y0 = 0.65 - hh / 2; o.paper.position.y = o.blank.position.y = y0; o.top.position.y = 0.65; o.bot.position.y = open ? 0.65 - hh : 0.6; o.roll.visible = op < 0.97; o.roll.position.y = open ? 0.65 - hh + 0.01 : 0.62; o.roll.scale.set(1.0 - 0.45 * op, 1, 1.0 - 0.45 * op); o.tas.position.y = o.bot.position.y - 0.13; o.cord.visible = open; o.hl.material.opacity = 0.15 + 0.6 * bell(seg(t, T0 - 0.1, T0 + 0.7)); o.hl.position.y = y0;
      });
      for (const m of [box, tags, knob]) m.instanceMatrix.needsUpdate = true;
      const fin = smooth(seg(t, OPEN, OPEN + 0.5)); if (fin > 0) { drawL.position.set(0, 2.2, CZ + 1.1); drawL.intensity = 16 * fin * (0.9 + 0.1 * Math.sin(t * 11)); drawL.distance = 9; } else drawL.distance = 5;
      ring.position.set(0.15, 0.03, 1.9); ring.userData.anim(t, FIN + 2.0, 3.2, 0.7);
      flames.forEach((f, i) => { f.rotation.z = 0.12 * noise1(t * 2.3 + i * 7); f.scale.set(1, 1 + 0.18 * noise1(t * 6 + i * 3), 1); }); lans.forEach(l => { l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.05; }); beams.forEach((b, i) => { b.material.uniforms.o.value = 0.75 + 0.25 * Math.sin(t * 0.5 + i); });
      motes.update(t); thud.update(t); gold2.update(t); conf.update(t);
      rig(cam, t, { shake: H2.shake + 0.12 * bell(seg(t, OPEN, OPEN + 0.5)), hand: 0.028 });
      const cf = cutFx(t, cuts); return { flash: cf.flash + 0.22 * bell(seg(t, OPEN, OPEN + 0.3)), zoom: cf.zoom, bloom: 0.75 + 0.25 * peak(t, times, -0.1, 0.8), exposure: 1.04, vignette: 0.6, sat: 1.12, tint: [1.03, 0.99, 0.93] };
    }
  };
}

/* ======================================================================
   2. 天燈許願
   ====================================================================== */
const TL = 1.5;   // 天燈高
const tlR = y => { const u = y / TL; return u < 0.82 ? lerp(0.36, 0.6, Math.pow(u / 0.82, 0.8)) : 0.6 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.82) / 0.18, 2) * 0.98)); };
const tlProfile = (a, b, n, o = 0) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(a, b, i / n); return [Math.max(0.002, tlR(y) + o), y]; });
function skyLantern(n, col, wish) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const pc = new THREE.Color(col), tex = canvasTex(512, 512, (c, w, h) => { const q = c.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#fff3c0'); q.addColorStop(0.28, '#ffd98a'); q.addColorStop(0.7, '#d89a5a'); q.addColorStop(1, '#8a5a38'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#' + pc.getHexString(); c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 240; i++) { c.strokeStyle = `rgba(255,240,210,${0.03 + Math.random() * 0.05})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); const x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60); c.stroke(); } c.strokeStyle = 'rgba(90,30,10,.35)'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo((i + 0.5) * w / 4, 0); c.lineTo((i + 0.5) * w / 4, h); c.stroke(); } });
  const skin = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: new THREE.Color(1, 1, 1) }); mesh(lathe(tlProfile(0, TL * 0.999, 22), 40), skin, 0, 0, 0, body, false);
  const rim = mesh(new THREE.TorusGeometry(0.36, 0.014, 8, 40), mat('#c89a5a', { r: 0.6 }), 0, 0, 0, body); rim.rotation.x = PI / 2; for (const a of [0, PI / 2]) { const w = mesh(cyl(0.005, 0.005, 0.72, 5), mat('#5a4a3a'), 0, 0.01, 0, body); w.rotation.set(0, a, PI / 2, 'YXZ'); }
  mesh(rbox(0.13, 0.05, 0.13, 0.02), mat('#e8c070', { r: 0.9 }), 0, 0.035, 0, body); const fl = mesh(lathe([[0.001, 0], [0.07, 0.05], [0.085, 0.12], [0.05, 0.26], [0.001, 0.42]], 16), glow('#ffb84a', 3.4), 0, 0.06, 0, body, false);
  const patch = (text, phi, num) => { const W = 640, Hh = 640, t2 = canvasTex(W, Hh, (c, w, h) => { c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = num ? '#6a0c06' : '#7a1208'; c.strokeStyle = num ? 'rgba(255,246,214,.95)' : 'rgba(255,240,200,.35)'; c.lineJoin = 'round'; c.lineWidth = num ? 34 : 14; if (num) { c.font = `900 ${text.length > 2 ? 270 : 400}px ${NUM_FONT}`; const kk = Math.min(1, 560 / c.measureText(text).width); c.translate(w / 2, h / 2 + 10); c.scale(kk, 1); c.strokeText(text, 0, 0); c.fillText(text, 0, 0); if (/^(6|9|66|99|68|86|89|98)$/.test(text)) { c.fillRect(-150, 178, 300, 20); } } else { c.font = `900 210px ${ZH_FONT}`; [...text].forEach((ch, i) => { c.strokeText(ch, w / 2, 150 + i * 240 + (text.length === 2 ? 60 : 0)); c.fillText(ch, w / 2, 150 + i * 240 + (text.length === 2 ? 60 : 0)); }); } }); const geo = new THREE.LatheGeometry(tlProfile(TL * 0.2, TL * 0.82, 14, 0.008).map(p => new THREE.Vector2(p[0], p[1])), 24, phi - 0.86, 1.72); return mesh(geo, new THREE.MeshBasicMaterial({ map: t2, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, body, false); };
  const back = patch(wish, PI, false), num = n === null ? null : patch(String(n), 0, true); if (num) num.renderOrder = 3; back.renderOrder = 3;
  const hl = halo(col, 4.2, 0.5); hl.position.y = TL * 0.45; g.add(hl);
  /* lit＝火點起來多亮、puff＝鼓起來多少 */
  return { g, body, num, set(lit, puff, t, ph = 0) { const f = 0.94 + 0.06 * Math.sin(t * 9 + ph) + 0.04 * Math.sin(t * 23 + ph); skin.color.setScalar((0.16 + 1.25 * lit) * f); fl.visible = lit > 0.03; fl.scale.set(1, (0.5 + 0.5 * lit) * f, 1); hl.material.opacity = 0.42 * lit * f; body.scale.set(lerp(0.62, 1, puff), lerp(0.72, 1, puff), lerp(0.62, 1, puff)); } };
}
/* 老街房子：紅磚牆、木窗透光、鐵皮屋簷、招牌、騎樓燈籠 */
function oldStreet(S, R) {
  const wall = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5a3a2e'; g.fillRect(0, 0, w, h); for (let y = 0; y < 26; y++) for (let x = -1; x < 14; x++) { const v = Math.random() * 26 - 13; g.fillStyle = `rgb(${116 + v},${70 + v * 0.7},${54 + v * 0.6})`; g.fillRect(x * 40 + (y % 2) * 20 + 2, y * 20 + 2, 36, 16); } });
  const lit = canvasTex(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffcf7a'); q.addColorStop(1, '#e8903a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#4a2410'; for (const x of [0, 80, 164, 244]) g.fillRect(x, 0, 12, h); for (const y of [0, 116, 244]) g.fillRect(0, y, w, 12); });
  const lans = [], wm = new THREE.MeshStandardMaterial({ map: wall, roughness: 0.9 }), lm = new THREE.MeshBasicMaterial({ map: lit, color: new THREE.Color(1.15, 1.05, 0.95) }), dk = mat('#33221c', { r: 0.8 }), tin = mat('#3c4a50', { r: 0.5, m: 0.4 });
  const signs = ['茶館', '天燈', '小吃', '雜貨', '冰店', '花生捲', '老街', '香腸'];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const g = group(S, s * 4.7, 0, 1.6 - i * 3.5), h = R.range(3.4, 4.6), w = 3.4; g.rotation.y = -s * PI / 2;
    mesh(new THREE.BoxGeometry(w, h, 2.6), [wm, wm, dk, dk, wm, wm], 0, h / 2, -1.3, g);
    mesh(new THREE.PlaneGeometry(1.7, 1.75), lm, -0.55, 1.05, 0.012, g, false); mesh(new THREE.PlaneGeometry(0.8, 0.95), lm, 1.05, 1.45, 0.012, g, false); for (const x of [-0.85, 0.85]) mesh(new THREE.PlaneGeometry(0.85, 0.95), lm, x, 2.95, 0.012, g, false);
    const ro = mesh(rbox(w + 0.25, 0.07, 1.25, 0.02), tin, 0, 2.28, 0.5, g); ro.rotation.x = 0.2; mesh(rbox(w + 0.3, 0.09, 3.1, 0.02), tin, 0, h + 0.04, -1.2, g).rotation.x = 0.1;
    for (const x of [-1.6, 1.6]) mesh(cyl(0.045, 0.055, 2.15, 10), dk, x, 1.07, 0.98, g);
    const t = signs[(i * 2 + (s > 0 ? 1 : 0)) % signs.length], sg = label(t, { w: 200, h: 512, bg: i % 2 ? '#a01812' : '#1d5a48', border: '#ffd977', bw: 12, radius: 20, fg: '#ffe9a8', font: ZH_FONT, size: 10, width: 0.42, emit: 1.15 }); sg.material.map = canvasTex(200, 512, (c, a, b) => { c.fillStyle = i % 2 ? '#a01812' : '#1d5a48'; c.fillRect(0, 0, a, b); c.strokeStyle = '#ffd977'; c.lineWidth = 12; c.strokeRect(8, 8, a - 16, b - 16); c.fillStyle = '#ffe9a8'; c.font = `900 ${t.length > 2 ? 130 : 160}px ${ZH_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...t].forEach((ch, j) => c.fillText(ch, a / 2, b / 2 + (j - (t.length - 1) / 2) * (t.length > 2 ? 150 : 205))); }); sg.material.side = THREE.DoubleSide; sg.position.set(-1.35, 3.0, 0.62); sg.rotation.y = s * PI / 2; g.add(sg); mesh(cyl(0.02, 0.02, 0.62, 6), dk, -1.35, 3.6, 0.36, g).rotation.x = PI / 2;
    for (const x of [-1.05, 0.0, 1.05]) lans.push({ ...lantern(g, x, 1.98, 0.98, 0.15, '#ff4a2a', 1.25, 0.16, 0.42), ph: R() * 6 });
  }
  return lans;
}
function tiandeng(X) {
  const { nums, times, k, dur, mobile } = X, R = rng(X.seed + 'tiandeng'), last = times[k - 1];
  const S = new THREE.Scene(); sky(S, { top: '#040818', mid: '#0f1c44', bot: '#3a3a66', sun: [0, -0.3, -1], sunCol: '#000000' }); stars(S, 1500, R, { minY: 0.12 }); S.fog = new THREE.Fog('#141a3a', 14, 70);
  ground(S, '#2c2a30', { rough: 0.95, r: 60 }); lights(S, { key: '#a8b8ff', keyI: 0.75, keyPos: [-6, 10, 5], rim: '#7a90ff', rimI: 1.0, hemiSky: '#4a5aa0', hemiGround: '#3a2418', hemiI: 0.65, size: 6 }); S.userData.envI = 0.24;
  moonDisc(S, 13, 27, -46, 2.6);
  /* 山谷：一層一層的山，山腳有點點燈火 */
  const ridge = (z, h, c, sd) => { const sh = new THREE.Shape(); sh.moveTo(-70, -6); for (let x = -70; x <= 70; x += 2.5) sh.lineTo(x, h * (0.55 + 0.45 * noise1(x * 0.06 + sd)) + h * 0.16 * noise1(x * 0.23 + sd * 3)); sh.lineTo(70, -6); mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: c, fog: false }), 0, 0, z, S, false); }; ridge(-56, 13, '#141c44', 1); ridge(-44, 9.5, '#0e1534', 5); ridge(-34, 6.4, '#0a1026', 9);
  const town = new Particles(170, { shape: 'glow', fadeIn: 0, fadeOut: 1 }); for (let i = 0; i < 170; i++) town.add([R.range(-34, 34), R.range(0.6, 4.6), -33.6], [0, 0, 0], -1, 99, R.range(0.12, 0.3), R.pick(['#ffcf7a', '#ffb04a', '#ffe9c0']), 1.4); town.done(); S.add(town.points);
  /* 鐵道：碎石、枕木、兩條鐵軌 */
  { const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.09), mat('#6a645e', { r: 1, flat: true }), 620), m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < 620; i++) im.setMatrixAt(i, m.compose(V3(R.range(-1.25, 1.25), R.range(-0.02, 0.05), R.range(-17, 7.5)), q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, 0)), V3(1, 1, 1).multiplyScalar(R.range(0.6, 1.3)))); im.receiveShadow = true; S.add(im);
    const sl = new THREE.InstancedMesh(rbox(1.9, 0.12, 0.24, 0.02), mat('#4a3628', { r: 0.95 }), 40); for (let i = 0; i < 40; i++) sl.setMatrixAt(i, m.makeTranslation(0, 0.06, 7.2 - i * 0.62)); sl.receiveShadow = sl.castShadow = true; S.add(sl); for (const s of [-1, 1]) { mesh(rbox(0.055, 0.1, 25, 0.01), metal('#b8bcc8', 0.22), s * 0.56, 0.17, -5, S); mesh(rbox(0.13, 0.03, 25, 0.005), metal('#6a6460', 0.5), s * 0.56, 0.13, -5, S); } }
  const lans = oldStreet(S, R), warm = new THREE.PointLight('#ffb060', 8, 11, 1.3); warm.position.set(0, 2.6, 2.8); S.add(warm);
  for (let i = 0; i < 4; i++) { const z = 0.5 - i * 3.4; for (let j = 0; j < 9; j++) { const u = j / 8, l = lantern(S, lerp(-3.7, 3.7, u), 3.75 - 0.42 * Math.sin(u * PI), z, 0.13, ['#ff4a2a', '#ffb02a'][j % 2], 1.2, 0.12, 0.35); lans.push({ ...l, ph: R() * 6 }); } }
  /* 三個放天燈的人：媽媽、小朋友、爺爺（背對鏡頭的側面，看得到臉） */
  const WHO = [['lady', 1.68, 0.5, 2.05, -0.35], ['child', 1.2, -1.25, 2.35, 0.5], ['grandpa', 1.7, 1.75, 1.7, -0.55]].map(([n, h, x, z, ry]) => { const C = cast(n, { height: h }); C.root.position.set(x, 0.14, z); S.add(C.root); return { C, n, h, x, z, ry }; });
  const COL = ['#ffd27a', '#ff9a7a', '#ffc0d0', '#ffe07a', '#ffae5a'], WISH = ['平安', '發財', '健康', '好運', '快樂'];
  const gap = Math.min(2.15, 8.8 / Math.max(k, 2)), UY = 17.2, UZ = -1.5, LG = nums.map((n, i) => { const L = skyLantern(n, COL[i % 5], WISH[i % 5]); S.add(L.g); const who = WHO[i % 3]; return { ...L, T0: times[i], who, x: (i - (k - 1) / 2) * gap, y: UY + (i % 2 ? 0.42 : 0) * (k > 1 ? 1 : 0), col: COL[i % 5] }; });
  /* 滿天天燈：大量複製的簡化版 */
  const MN = mobile ? 150 : 300, mg = lathe(tlProfile(0, TL * 0.999, 8), 14), mm = new THREE.MeshBasicMaterial({ color: '#ffffff', map: canvasTex(16, 128, (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#fff6d0'); q.addColorStop(0.3, '#ffc45a'); q.addColorStop(1, '#a04a1c'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }), many = new THREE.InstancedMesh(mg, mm, MN); many.frustumCulled = false; S.add(many);
  const FIN = last + 1.2, md = Array.from({ length: MN }, (_, i) => { const early = i < MN * 0.45, a = R() * TAU, r = early ? R.range(7, 42) : R.range(4.4, 26); return { early, x: Math.cos(a) * r * 1.25, z: early ? -Math.abs(Math.sin(a) * r) - 6 : -Math.abs(Math.sin(a) * r) * 1.05 + (R() < 0.18 ? 6 : -1.5), y: early ? R.range(5, 36) : 0, v: early ? R.range(0.25, 0.5) : R.range(4.2, 9.5), d: R() * 1.5, s: R.range(0.7, 1.1), ph: R() * 6 }; }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  for (let i = 0; i < MN; i++) many.setColorAt(i, new THREE.Color(R.pick(['#ffffff', '#ffd8a0', '#ffb890', '#ffe8b0'])).multiplyScalar(R.range(0.85, 1.25)));
  const emb = new Particles(1100, { shape: 'glow', gravity: [0, 0.25, 0], drag: 1.2 }); LG.forEach(o => { emb.burst({ t: o.T0, n: 90, at: [o.x, o.y + 0.7, UZ + 0.4], r: 0.6, speed: [0.8, 2.6], life: [0.7, 1.5], size: [0.04, 0.1], colors: ['#ffe9a8', '#ffb347', '#ffffff'], k: 2.4, R }); for (let j = 0; j < 40; j++) emb.add([o.x + R.range(-0.2, 0.2), lerp(UY - 3.6, o.y, j / 40), UZ + R.range(-0.2, 0.2)], [R.range(-0.2, 0.2), R.range(-0.6, -0.1), R.range(-0.2, 0.2)], o.T0 - 1.1 + j / 40, R.range(0.5, 1.1), R.range(0.03, 0.07), '#ffc46a', 2.2); }); for (let i = 0; i < 300; i++) emb.add([R.range(-7, 7), R.range(0.3, 3), R.range(-5, 4)], [R.range(-0.3, 0.3), R.range(1.5, 4.5), R.range(-0.3, 0.3)], FIN + R() * 2.4, R.range(1.2, 2.4), R.range(0.03, 0.09), '#ffc46a', 2.0); emb.done(); S.add(emb.points);
  const cry = say(S, '許個願！', '#ffb02a', '#c8301a', 0.95);
  /* 運鏡：街上放天燈 → 切到高空 → 下一個 */
  const cam = cam0(), keys = [], CUT = 1.0; shot(keys, 0, times[0] - 2.75, [2.4, 4.4, 9.4], [0, 4.3, -5], [1.2, 1.7, 7.0], [0, 1.45, 0.5], 46, 42, 'out');
  LG.forEach((o, i) => {
    const w = o.who, T0 = o.T0, sx = w.x < 0 ? 1 : -1, nx = i < k - 1 ? times[i + 1] - 2.32 : FIN - 0.1, a0 = i ? T0 - 2.32 : times[0] - 2.75;
    shot(keys, a0, T0 - CUT, [w.x + sx * 1.35, 1.35, w.z + 3.7], [w.x + sx * 0.1, w.h * 0.86, w.z + 0.2], [w.x + sx * 1.0, 0.85, w.z + 3.3], [w.x + sx * 0.05, w.h * 1.55, w.z + 0.15], 42, 44, 'in');
    shot(keys, T0 - CUT, T0 - 0.05, [o.x * 0.7 + 0.9, UY - 1.9, UZ + 6.2], [o.x, o.y - 1.0, UZ], [o.x * 0.9 + 0.25, o.y + 0.25, UZ + 4.3], [o.x, o.y + 0.5, UZ], 44, 38, 'out'); keys.push({ t: nx, p: [o.x * 0.88, o.y + 0.35, UZ + 4.0], l: [o.x, o.y + 0.5, UZ], fov: 37, e: 'inOut' });
  });
  shot(keys, FIN - 0.1, FIN + 0.95, [0.6, 1.15, 7.1], [0, 2.0, 1.0], [0.4, 1.2, 7.3], [0, 3.8, 0.2], 48, 50, 'in'); keys.push({ t: FIN + 2.6, p: [0, UY - 0.5, UZ + 7.6 + k * 0.55], l: [0, UY + 0.2, UZ], fov: 46, e: 'inOut' }); keys.push({ t: dur + 0.5, p: [0, UY + 0.1, UZ + 7.2 + k * 0.55], l: [0, UY + 0.45, UZ], fov: 45, e: 'out' });
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      WHO.forEach((w, j) => {
        const mine = LG.filter(o => o.who === w).map(o => o.T0 - 2.3), plan = [[-1, j === 1 ? 'Wave' : j === 2 ? 'Clap' : 'LookUp']]; mine.forEach(a => { plan.push([a - 0.35, 'LetGo', false, 1]); plan.push([a + 2.45, 'LookUp']); }); plan.push([FIN - 0.2, 'LetGo', false], [FIN + 1.9, 'Cheer']); w.plan ||= plan;
        w.C.root.rotation.y = w.ry + 0.05 * Math.sin(t * 0.8 + j * 2); w.C.act(t, w.plan, 0.3);
      });
      LG.forEach((o, i) => {
        const T0 = o.T0, w = o.who, a = T0 - 2.65, up = T0 - 1.42, sky2 = t >= T0 - CUT; o.g.visible = t > T0 - 2.9; if (!o.g.visible) return;
        const lit = smooth(seg(t, a, a + 0.8)), puff = smooth(seg(t, a + 0.1, a + 1.0)), fx = w.x + Math.sin(w.ry) * w.h * 0.4, fz = w.z + Math.cos(w.ry) * w.h * 0.4; const sc = w.h > 1.5 ? 0.92 : 0.8;
        if (!sky2) { const lift = seg(t, a + 0.25, a + 1.12), hy = 0.14 + lerp(w.h * 0.55, w.h * 0.98, smooth(lift)), fly = Math.max(0, t - up); o.g.position.set(fx, hy + 1.5 * fly * fly + 0.35 * fly, fz); o.g.rotation.set(0, PI + 0.3, 0.03 * Math.sin(t * 2)); o.g.scale.setScalar(sc); o.set(lit, puff, t, i); if (o.num) o.num.visible = false; return; }
        const u = ease.out(seg(t, T0 - CUT, T0 + 0.1)), turn = ease.inOut(seg(t, T0 - 0.44, T0 + 0.36)); o.g.scale.setScalar(1); o.g.position.set(o.x + 0.25 * Math.sin(t * 0.6 + i) * seg(t, T0, T0 + 1), lerp(UY - 4.4, o.y, u) + 0.09 * Math.sin(t * 1.1 + i * 1.7), UZ); o.g.rotation.set(0.03 * Math.sin(t + i), PI * (1 - turn) + 0.14 * Math.sin(t * 0.7 + i * 2) * seg(t, T0, T0 + 1.5), 0.05 * Math.sin(t * 0.9 + i)); o.set(1 + 0.3 * bell(seg(t, T0 - 0.1, T0 + 0.7)), 1, t, i); o.num.visible = t >= T0 - 0.05;
      });
      for (let i = 0; i < MN; i++) { const m = md[i], q = t - FIN - m.d * 0.8, y = m.early ? m.y + m.v * t : q > 0 ? 0.4 + m.v * Math.min(q, 9) * (0.35 + 0.65 * smooth(Math.min(1, q / 1.4))) : -20; many.setMatrixAt(i, M.compose(V3(m.x + 0.4 * Math.sin(t * 0.4 + m.ph), y, m.z), Q.setFromEuler(E.set(0.06 * Math.sin(t * 0.8 + m.ph), t * 0.2 + m.ph, 0.06 * Math.cos(t * 0.7 + m.ph))), V3(m.s, m.s, m.s))); } many.instanceMatrix.needsUpdate = true;
      lans.forEach(l => { l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.07; }); warm.intensity = 8 + Math.sin(t * 7) * 0.5 + 10 * bell(seg(t, FIN, FIN + 2)); town.update(t); emb.update(t); cry(t, FIN + 0.15, -1.0, 2.35, 3.0, cam);
      rig(cam, t, { shake: H.shake * 0.5, hand: 0.035 }); const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 1.05, exposure: 1.05, vignette: 0.55, sat: 1.12, dof: 0 };
    }
  };
}

export const SCENES = {
  stick(X) { return X.v === 1 && hasModel('grandpa') ? jiaobei(X) : X.v === 2 && hasModel('lady') && hasModel('child') ? tiandeng(X) : OLD.stick(X); }
};
