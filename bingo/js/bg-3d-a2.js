/* 賓果連線 — 3D 開獎動畫（二）：廟宇籤筒、十面骰子、刮刮樂、火箭升空、夏日煙火 */
import { THREE } from './bg-3d.js?v=bg18';
import {
  clamp, lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, textTex, label, ball, ballColor, halo, Particles, Confetti, Debris, sky, stars, ground, lights, spot, beamCone,
  shockRing, track, cutFx, Showcase, glyphPoints, PX, NUM_FONT, ZH_FONT
} from './bg-3d-kit.js?v=bg18';
import { crowd as makeCrowd, lantern, piece, merge, leafMat } from './bg-3d-parts.js?v=bg18';

import { makeActor, plant } from './bg-3d-models.js?v=bg18';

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

/* ======================================================================
   6. 廟宇籤筒：夜晚廟口燈籠、香煙裊裊 → 籤筒越搖越快 → 籤飛出落桌 → 籤詩展開寫號碼 → 「大吉」印章蓋下
   ====================================================================== */
/* 演出變化：0 夜晚廟口、1 白天廟埕（明亮日光）、2 元宵燈會（滿天彩色燈籠） */
function stick(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'stick'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  S.background = new THREE.Color(V === 1 ? '#a8d0f0' : '#0b0406'); S.fog = new THREE.Fog(V === 1 ? '#e8d8c0' : '#1a0806', 9, 26);
  const tile = canvasTex(512, 512, (g, w) => { g.fillStyle = '#3a3330'; g.fillRect(0, 0, w, w); g.strokeStyle = '#211c1a'; g.lineWidth = 6; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / 4); g.lineTo(w, i * w / 4); g.stroke(); } for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(8, 8);
  ground(S, '#fff', { mat: mat('#ffffff', { map: tile, r: 0.55, cc: 0.4 }) });
  lights(S, V === 1 ? { key: '#fff4e0', keyI: 3.0, keyPos: [4, 10, 7], rim: '#ffe0b0', rimI: 1.0, hemiSky: '#cfe4ff', hemiGround: '#6a4a3a', hemiI: 1.0, size: 5 }
    : { key: '#ffcf9a', keyI: 1.6, keyPos: [3, 8, 6], rim: '#ff6a3a', rimI: 1.4, hemiSky: '#6a3a2a', hemiGround: '#120606', hemiI: 0.5, size: 5 });
  S.userData.envI = V === 1 ? 0.7 : 0.35;
  // 紅柱、後牆、橫匾
  const red = mat('#9e1414', { r: 0.4, cc: 0.6 }), wood = mat('#3a160c', { r: 0.6 }), gold = metal('#d9a441', 0.3);
  for (const x of [-3.2, 3.2]) { mesh(cyl(0.32, 0.36, 6, 32), red, x, 3, -1.6, S); mesh(cyl(0.42, 0.42, 0.3, 32), gold, x, 0.15, -1.6, S); }
  mesh(new THREE.PlaneGeometry(9, 6), wood, 0, 3, -2.6, S);
  const plaque = label('有求必應', { w: 1024, h: 300, bg: '#1a0a04', border: '#d9a441', bw: 18, fg: '#f2c25a', font: ZH_FONT, size: 190, width: 2.6, lit: true });
  plaque.position.set(0, 4.3, -2.55); S.add(plaque);
  // 供桌
  const tableY = 0.95;
  mesh(rbox(4.6, 0.12, 1.9, 0.04), mat('#6b1a10', { r: 0.35, cc: 0.8 }), 0, tableY - 0.06, 0.2, S);
  mesh(rbox(4.4, tableY - 0.12, 1.7, 0.04), mat('#4a120a', { r: 0.6 }), 0, (tableY - 0.12) / 2, 0.2, S);
  const cloth = label('', { w: 64, h: 64, bg: '#c81f1f', radius: 0, width: 4.5, lit: true }); cloth.scale.y = 0.4 / 2.25; cloth.position.set(0, tableY - 0.32, 1.06); S.add(cloth);
  // 香爐與香
  const burner = group(S, -1.5, tableY, -0.35);
  mesh(lathe([[0.01, 0], [0.32, 0.02], [0.38, 0.22], [0.34, 0.34], [0.38, 0.38], [0.01, 0.38]]), gold, 0, 0, 0, burner);
  const incense = [];
  for (let i = 0; i < 3; i++) { const s2 = mesh(cyl(0.012, 0.012, 0.7, 6), mat('#a0522d', { r: 0.8 }), (i - 1) * 0.08, 0.7, 0, burner); s2.rotation.z = (i - 1) * 0.12; incense.push(mesh(sphere(0.02, 8, 6), glow('#ff6a2a', 4), (i - 1) * 0.08 + (i - 1) * 0.045, 1.05, 0, burner, false)); }
  const smoke = new Particles(500, { shape: 'smoke', add: false, drag: 0.4, grow: 5, gravity: [0, 0.25, 0], opacity: 0.35, fadeIn: 0.2, fadeOut: 0.4 });
  for (let i = 0; i < 500; i++) smoke.add([-1.5 + R.range(-0.08, 0.08), tableY + 1.05, -0.35], [R.range(-0.08, 0.08) + noise1(i * 0.3) * 0.1, R.range(0.25, 0.45), R.range(-0.05, 0.05)], -3 + i * (dur + 3) / 500, R.range(3, 4.5), R.range(0.12, 0.22), '#c9b8a8', 0.9);
  smoke.done(); S.add(smoke.points);
  // 燈籠
  const lanterns = [];
  const NL = V === 2 ? 30 : 8, LC = ['#ff3a22', '#ffb02a', '#ff4fa8', '#3ad0ff', '#7aff6a', '#c86aff'];
  for (let i = 0; i < NL; i++) {
    // 元宵燈會：三排彩色燈籠，高低錯落
    const x = V === 2 ? -7 + (i % 10) * 1.55 + (Math.floor(i / 10) % 2) * 0.7 : (i % 4 - 1.5) * 2.4 + (i > 3 ? 1.2 : 0);
    const z = V === 2 ? [1.8, -0.6, -2.2][Math.floor(i / 10)] : i > 3 ? -1.2 : 1.6;
    const y = V === 2 ? 3.4 + 0.5 * Math.sin(i * 1.7) + Math.floor(i / 10) * 0.35 : 3.3 + (i % 2) * 0.3;
    lanterns.push({ ...lantern(S, x, y, z, 0.38, V === 2 ? LC[i % LC.length] : '#ff3a22', V === 1 ? 0.7 : 1.1, 2, V === 1 ? 0.3 : 0.9), ph: R() * 6 });
  }
  if (V === 2) for (let i = 0; i < 22; i++) {
    // 元宵：供桌後方兩排小燈籠串（鏡頭特寫時也看得到）
    const x = -2.8 + (i % 11) * 0.56, y = i < 11 ? 2.05 + 0.12 * Math.sin(i * 1.3) : 2.75 + 0.12 * Math.cos(i * 1.1);
    lanterns.push({ ...lantern(S, x, y, -2.35, 0.16, LC[(i * 5) % LC.length], 1.3, 0.3, 0.7), ph: R() * 6 });
  }
  // 香爐：兩耳、三足；供桌：桌腳、金邊、布幔流蘇
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 18), gold, s * 0.4, 0.3, 0, burner);
  mesh(new THREE.TorusGeometry(0.37, 0.022, 8, 36), gold, 0, 0.21, 0, burner).rotation.x = Math.PI / 2;
  for (const x of [-2.18, 2.18]) mesh(rbox(0.16, tableY - 0.12, 0.16, 0.03), mat('#7a2014', { r: 0.4, cc: 0.6 }), x, (tableY - 0.12) / 2, 1.08, S);
  mesh(rbox(4.62, 0.03, 0.02, 0.008), gold, 0, tableY - 0.06, 1.155, S);
  const fringe = new THREE.InstancedMesh(cyl(0.012, 0.022, 0.09, 6), gold, 90), fm = new THREE.Matrix4(); for (let i = 0; i < 90; i++) fringe.setMatrixAt(i, fm.makeTranslation(-2.22 + i * 4.44 / 89, tableY - 0.56, 1.062)); S.add(fringe);
  const lampL = new THREE.PointLight('#ff7a3a', 2.2, 9, 1.4); lampL.position.set(0, 3.0, 1.2); S.add(lampL);
  // 籤筒
  const tubeG = group(S, 0.6, tableY, -0.35), tube = group(tubeG);
  const bamboo = canvasTex(1024, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9a6a2a'); gr.addColorStop(0.5, '#e0b060'); gr.addColorStop(1, '#8a5a20'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(60,30,0,.5)'; for (const y of [60, 300, 480]) g.fillRect(0, y, w, 10); g.fillStyle = '#a0140c'; g.font = `900 170px ${ZH_FONT}`; g.textAlign = 'center'; g.fillText('籤', w / 2, 230); });
  mesh(cyl(0.3, 0.27, 1.05, 32, true), mat('#ffffff', { map: bamboo, r: 0.55, cc: 0.35 }), 0, 0.525, 0, tube).rotation.y = Math.PI + 0.45;   // 「籤」字朝向鏡頭
  // 竹筒有厚度：內壁、筒口的邊、竹節
  const bam = mat('#b98a44', { r: 0.5, cc: 0.4 });
  mesh(cyl(0.274, 0.244, 1.03, 32, true), mat('#6a4418', { r: 0.8, side: THREE.BackSide }), 0, 0.535, 0, tube);
  const lip = mesh(new THREE.RingGeometry(0.272, 0.3, 40), mat('#e6c07a', { r: 0.6 }), 0, 1.051, 0, tube); lip.rotation.x = -Math.PI / 2;
  for (const y of [0.06, 0.43, 0.925]) { const n2 = mesh(new THREE.TorusGeometry(0.27 + 0.0286 * y + 0.002, 0.014, 8, 40), bam, 0, y, 0, tube); n2.rotation.x = Math.PI / 2; }
  mesh(cyl(0.268, 0.268, 0.03, 32), mat('#6a4010'), 0, 0.02, 0, tube);
  // 籤：底端站在筒底、往上微微散開，從筒底到筒口都算過不會碰到筒壁；籤頭塗紅
  const NS = 32, stickMat = mat('#e8c98a', { r: 0.6 });
  const bundle = new THREE.InstancedMesh(merge([piece(rbox(0.06, 1.02, 0.018, 0.007), '#e8c98a', [0, 0.51, 0]), piece(rbox(0.06, 0.18, 0.018, 0.007), '#c4201a', [0, 1.11, 0])]), leafMat(), NS), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion();
  for (let i = 0; i < NS; i++) {
    const a = i * 2.39996, r = Math.sqrt(lerp(0.13, 1, (i + 0.5) / NS)), rim = 0.225 * r, bot = 0.18 * r, d = V3(Math.cos(a) * (rim - bot), 1.0, Math.sin(a) * (rim - bot)).normalize();
    q.setFromUnitVectors(V3(0, 1, 0), d).multiply(qy.setFromAxisAngle(V3(0, 1, 0), Math.PI / 2 - a));
    bundle.setMatrixAt(i, m4.compose(V3(Math.cos(a) * bot, 0.045, Math.sin(a) * bot), q, V3(1, R.range(0.96, 1.07), 1)));
  }
  bundle.castShadow = true; tube.add(bundle);
  // 會飛出來的籤＋籤詩
  // 每一格由左到右是「籤、籤詩」，號碼多時整組縮小，相鄰兩格不重疊
  const gapX = Math.min(1.02, 3.9 / Math.max(k, 2)), SF = Math.min(1, gapX / 1.02), PZ = 0.12;
  const slots = nums.map((n, i) => (i - (k - 1) / 2) * gapX);
  const flying = nums.map((n, i) => {
    const g = group(S);
    const tex = canvasTex(64, 512, (c, w, h) => { c.fillStyle = '#efd49a'; c.fillRect(0, 0, w, h); c.fillStyle = '#b01010'; c.fillRect(0, 0, w, 50); c.fillStyle = '#4a1a08'; c.font = `900 64px ${NUM_FONT}`; c.textAlign = 'center'; String(n).split('').forEach((d, j) => c.fillText(d, w / 2, 130 + j * 80)); });
    mesh(new THREE.BoxGeometry(0.11, 1.25, 0.03), [stickMat, stickMat, stickMat, stickMat, mat('#ffffff', { map: tex, r: 0.6 }), stickMat], 0, 0, 0, g);
    const slip = label(String(n), { w: 512, h: 640, bg: ['#fff6dc', '#f1dcae'], border: '#b01010', bw: 22, radius: 30, fg: '#a00c0c', size: 300, sub: `第 ${n} 籤`, subColor: '#5a2a0a', width: 0.85, lit: true, double: false });
    S.add(slip);
    return { g, slip, x: slots[i], T0: times[i] };
  });
  // 大吉印章
  const stamp = group(S);
  mesh(rbox(0.9, 0.7, 0.9, 0.08), mat('#7a3a1a', { r: 0.5, cc: 0.4 }), 0, 0.35, 0, stamp);
  mesh(sphere(0.26, 20, 14), mat('#7a3a1a', { r: 0.5, cc: 0.4 }), 0, 0.85, 0, stamp);
  const print = label('大吉', { w: 512, h: 512, fg: '#d4101c', font: ZH_FONT, size: 300, width: 1.0, lit: true, border: '#d4101c', bw: 24, radius: 40, bg: 'rgba(0,0,0,0)' });
  print.rotation.x = -Math.PI / 2; print.position.set(0, tableY + 0.005, 0.68); S.add(print);
  const stampT = last + 0.9;
  const dust = new Particles(400, { shape: 'smoke', add: false, drag: 2.5, grow: 2, opacity: 0.6 });
  dust.burst({ t: stampT, n: 120, at: [0, tableY + 0.05, 0.7], r: 0.4, flatY: 0.1, dir: [0, 0.15, 1], cone: 1.5, speed: [1, 3], life: [0.6, 1.2], size: [0.15, 0.3], colors: ['#d8c8b0'], k: 1, R });
  const sp = new Particles(800, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.4 });
  flying.forEach((f, i) => sp.burst({ t: f.T0, n: 80, at: [f.x, tableY + 0.8, 0.3], r: 0.25, speed: [1.2, 3.5], life: [0.5, 1.2], size: [0.035, 0.09], colors: ['#ffe9a8', '#ffb347', '#ffffff'], k: 3, R }));
  sp.burst({ t: stampT, n: 140, at: [0, tableY + 0.2, 0.7], r: 0.5, speed: [1.5, 4], life: [0.6, 1.4], size: [0.04, 0.1], colors: ['#ffd34d', '#ff5a3a'], k: 3, R });
  dust.done(); sp.done(); S.add(dust.points, sp.points);
  const ring = shockRing('#ffd9a0', 2); ring.rotation.x = -Math.PI / 2; ring.position.set(0, tableY + 0.02, 0.68); S.add(ring);
  // 運鏡
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.6, [0, 3.6, 7.5], [0, 2.4, -1], [0, 2.0, 5.2], [0.3, 1.6, -0.3], 40, 38, 'out');
  const f0 = times[0] - 1.0;
  if (f0 - 1.6 > 1.2) { const m = 1.6 + (f0 - 1.6) * 0.5; shot(keys, 1.6, m, [1.9, 1.15, 1.6], [0.6, 1.5, -0.15], [1.6, 1.2, 1.4], [0.6, 1.6, -0.15], 36, 32); shot(keys, m, f0, [-1.4, 1.9, 1.6], [-1.5, 1.8, -0.35], [-1.2, 2.1, 1.3], [-1.5, 2.1, -0.35], 34, 32); }
  flying.forEach((f, i) => {
    const T0 = f.T0, nx = i < k - 1 ? times[i + 1] - 1.0 : stampT - 0.35;
    shot(keys, T0 - 1.0, T0 - 0.2, [2.2, 1.9, 2.4], [0.5, 1.7, 0.2], [1.4, 1.6, 2.6], [f.x * 0.6, 1.2, 0.6], 40, 38);
    shot(keys, T0 - 0.2, Math.min(nx, T0 + 1.2), [f.x * 0.8, tableY + 0.75, 2.35], [f.x, tableY + 0.62, 0.15], [f.x * 0.9, tableY + 0.7, 2.05], [f.x, tableY + 0.62, 0.15], 34, 32, 'out');
    if (nx - (T0 + 1.2) > 0.2) shot(keys, T0 + 1.2, nx, [0, 2.2, 4.6], [0, 1.3, 0.2], [0.2, 2.0, 4.2], [0, 1.3, 0.2], 40, 40);
  });
  shot(keys, stampT - 0.35, stampT + 0.9, [0, 2.6, 2.7], [0, tableY, 0.6], [0, 2.3, 2.45], [0, tableY, 0.6], 44, 40, 'out');
  shot(keys, stampT + 0.9, dur + 0.5, [0, 2.4, 4.6], [0, 1.2, 0.3], [0.6, 2.0, 3.8], [0, 1.2, 0.3], 40, 40);
  const { rig, cuts } = rigOf(keys);
  // 籤筒在時間 t 的姿勢；傾斜時把筒子抬高，底部邊緣剛好貼著桌面、不陷進去
  const tubePose = t => {
    const shake = t > 1.0 && t < last ? 0.06 + 0.08 * Math.max(...times.map(h => bell(seg(t, h - 1.4, h - 0.8)))) : 0;
    const rx = -0.35 * smooth(seg(t, 0.9, 1.4)) * (1 - smooth(seg(t, last - 0.6, last))), rz = Math.sin(t * 22) * shake;
    return { rx, rz, y: tableY + 0.275 * (Math.sin(Math.abs(rx)) + Math.sin(Math.abs(rz))) };
  };
  return {
    scene: S, camera: cam,
    update(t, H) {
      const tp = tubePose(t); tubeG.rotation.x = tp.rx; tubeG.position.y = tp.y; tube.rotation.z = tp.rz;
      flying.forEach(f => {
        const T0 = f.T0, a = T0 - 0.95, land = T0 - 0.3;
        // 先順著竹筒滑出筒口，整支離開後往前飛，到了筒子和香爐前方才翻滾落桌；立起時以底端為支點
        f.g.visible = t > a; f.g.scale.setScalar(SF);
        const half = 0.625 * SF, ex = a + 0.16, sx = f.x - 0.455 * SF;
        if (t < land) {
          const u = seg(t, ex, land), w = seg(u, 0.2, 1), p0 = tubePose(Math.min(t, ex)), from = V3(0, lerp(0.75, 1.75, seg(t, a, ex)), 0).applyEuler(new THREE.Euler(p0.rx, 0, p0.rz)).add(V3(tubeG.position.x, p0.y, tubeG.position.z));
          const rx = lerp(p0.rx, Math.PI * 2.5, w);
          f.g.position.set(lerp(from.x, sx, smooth(u)), Math.max(lerp(from.y, tableY + 0.03, smooth(seg(u, 0.25, 1))) + bell(u) * 0.3, tableY + 0.03 + half * Math.abs(Math.cos(rx)) * seg(u, 0.4, 0.6)), lerp(from.z, PZ + half, ease.out(seg(u, 0, 0.5))));
          f.g.rotation.set(rx, 0, p0.rz * (1 - w));
        } else {
          const up = ease.outBack(seg(t, T0 - 0.1, T0 + 0.25), 1.6), rx = lerp(Math.PI / 2, 0, up);
          f.g.position.set(sx, tableY + 0.03 + half * Math.abs(Math.cos(rx)), PZ + half * Math.abs(Math.sin(rx)));
          f.g.rotation.set(rx, 0, 0);
        }
        const op = ease.outBack(seg(t, T0, T0 + 0.4), 1.4);
        f.slip.visible = t >= T0; f.slip.position.set(f.x + 0.06 * SF, tableY + 0.03 + 0.54 * SF, PZ + 0.05); f.slip.scale.set(Math.max(0.01, op) * SF, Math.max(0.01, seg(t, T0, T0 + 0.3)) * SF, 1);
      });
      const sd = seg(t, stampT - 0.35, stampT), su = seg(t, stampT + 0.5, stampT + 1.0);
      stamp.position.set(0, tableY + lerp(3.2, 0, ease.in(sd)) + 1.4 * ease.inOut(su), 0.68);
      stamp.rotation.y = (1 - Math.min(1, sd * 1.7)) * 2;   // 落到籤詩高度前就轉正，邊角不會掃到籤詩
      stamp.visible = t > stampT - 0.36;
      print.visible = t > stampT; print.scale.setScalar(1 + 0.15 * bell(seg(t, stampT, stampT + 0.2)));
      ring.userData.anim(t, stampT, 4, 0.6);
      lanterns.forEach((l, i) => { l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.06; l.h.material.opacity = (V === 1 ? 0.3 : 0.75) + 0.2 * Math.sin(t * 3 + l.ph); });
      incense.forEach((m, i) => m.material.color.setScalar(3 + Math.sin(t * 5 + i)).multiply(new THREE.Color('#ff6a2a')));
      smoke.update(t); dust.update(t); sp.update(t);
      rig(cam, t, { shake: H.shake + 0.22 * bell(seg(t, stampT, stampT + 0.35)), hand: 0.03 });
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: V === 1 ? 0.6 : V === 2 ? 1.2 : 1.0, exposure: 1.05, vignette: V === 1 ? 0.45 : 0.7, sat: 1.12, tint: V === 1 ? [1.0, 1.0, 1.0] : [1.05, 0.97, 0.9] };
    }
  };
}

/* ======================================================================
   7. 十面骰子：紅骰（十位）＋藍骰（個位）擲上綠絨桌，翻滾彈跳停下 → 浮出「60 ＋ 1 ＝ 61」
   ====================================================================== */
function d10() {
  const sx = 0.36, sy = 0.4, h = 0.105, P = [];
  const T = [0, 1, 0], B = [0, -1, 0];
  const U = i => [Math.cos(i * TAU / 5), h, Math.sin(i * TAU / 5)], L = i => [Math.cos(i * TAU / 5 + TAU / 10), -h, Math.sin(i * TAU / 5 + TAU / 10)];
  const faces = [];
  for (let i = 0; i < 5; i++) { faces.push([T, U(i), L(i), U(i + 1)]); faces.push([B, L(i), U(i + 1), L(i + 1)]); }
  const pos = [], nor = [], info = [];
  const sc = v => V3(v[0] * sx, v[1] * sy, v[2] * sx);
  faces.forEach(f => {
    const [a, b, c, d] = f.map(sc), n = V3().subVectors(c, a).cross(V3().subVectors(d, b)).normalize();
    const cen = V3().add(a).add(b).add(d).addScaledVector(c, 2).multiplyScalar(0.2);
    if (n.dot(cen) < 0) n.negate();
    const tris = [[a, b, c], [a, c, d]];
    tris.forEach(tr => { let [p, q2, r] = tr; const nn = V3().subVectors(q2, p).cross(V3().subVectors(r, p)); if (nn.dot(n) < 0) [q2, r] = [r, q2]; [p, q2, r].forEach(v => { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); }); });
    const up = V3().subVectors(a, cen); up.addScaledVector(n, -up.dot(n)).normalize();
    info.push({ n, cen, up, d: n.dot(a) });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { g, info };
}
/* 演出變化：0 綠絨賭桌、1 冰晶骰子（藍絨桌、半透明冰晶骰）、2 黃金骰子（紅絨桌、金色＋黑曜石骰） */
function dice(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'dice'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  S.background = new THREE.Color('#050806'); S.fog = new THREE.Fog('#050806', 10, 28);
  const felt = canvasTex(512, 512, (g, w) => { g.fillStyle = ['#0e5a32', '#0e3a6a', '#6a0e1e'][V]; g.fillRect(0, 0, w, w); for (let i = 0; i < 20000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '120,200,140'},${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * w, 1.5, 1.5); } g.strokeStyle = 'rgba(255,230,160,.35)'; g.lineWidth = 6; g.strokeRect(60, 60, w - 120, w - 120); });
  felt.wrapS = felt.wrapT = THREE.RepeatWrapping; felt.repeat.set(2, 2);
  const table = mesh(new THREE.PlaneGeometry(9, 5.5), mat('#ffffff', { map: felt, r: 0.95, cc: 0, sheen: ['#3aff8a', '#6ac8ff', '#ff6a8a'][V] }), 0, 0, 0, S); table.rotation.x = -Math.PI / 2;
  const railM = mat('#4a2210', { r: 0.3, cc: 1 });
  for (const [x, z, w, d] of [[0, -2.85, 9.4, 0.4], [0, 2.85, 9.4, 0.4], [-4.7, 0, 0.4, 6.1], [4.7, 0, 0.4, 6.1]]) mesh(rbox(w, 0.35, d, 0.12), railM, x, 0.1, z, S);
  ground(S, '#120a06', { y: -0.8 });
  lights(S, { key: '#fff1d6', keyI: 0.8, keyPos: [2, 10, 4], rim: '#8ab8ff', rimI: 0.9, hemiSky: '#3a4a3a', hemiGround: '#050505', hemiI: 0.35, size: 5 });
  const lamp = group(S, 0, 4.6, 0);
  mesh(lathe([[0.05, 0.5], [0.9, -0.05], [0.92, -0.1], [0.06, 0.45]]), mat('#1a3a22', { r: 0.4, cc: 0.8, side: THREE.DoubleSide }), 0, 0, 0, lamp);
  mesh(sphere(0.16, 16, 12), glow('#fff3c8', 4), 0, -0.05, 0, lamp, false);
  mesh(cyl(0.01, 0.01, 4, 4), mat('#111'), 0, 2.4, 0, lamp);
  const sl = spot(S, '#ffe9c0', 60, [0, 4.5, 0], [0, 0, 0.2], 0.62, { pen: 0.45, shadow: true, dist: 12 });
  const beam = beamCone('#ffe2a8', 0.5, 3.2, 4.4, 0.25); beam.position.set(0, 2.3, 0); S.add(beam);
  for (let i = 0; i < 30; i++) { const hh = halo(R.pick(['#ffcf5a', '#ff5fa8', '#43e0ff']), R.range(0.8, 2), 0.8); hh.position.set(R.range(-14, 14), R.range(1, 6), R.range(-12, -18)); S.add(hh); }
  // 骰子
  const { g: dg, info } = d10();
  const digitTex = {};
  const dTex = s2 => digitTex[s2] || (digitTex[s2] = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.font = `900 ${s2.length > 1 ? 120 : 170}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s2, w / 2, w / 2 + 6); if (s2 === '6' || s2 === '9') g.fillRect(w / 2 - 40, w / 2 + 80, 80, 12); }));
  const labGeo = new THREE.PlaneGeometry(0.2, 0.2);
  const makeDie = (color, tens) => {
    const g = new THREE.Group();
    const dm = V === 1 ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.72, flatShading: true, emissive: new THREE.Color(color), emissiveIntensity: 0.25, envMapIntensity: 2 })
      : V === 2 && tens ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.2, metalness: 1, clearcoat: 1, flatShading: true })
      : mat(color, { r: 0.12, cc: 1, ccr: 0.03, flat: true });
    const body = mesh(dg, dm, 0, 0, 0, g);
    info.forEach((f, j) => {
      const s2 = tens ? (j === 0 ? '00' : j + '0') : String(j);
      const m = new THREE.Mesh(labGeo, new THREE.MeshStandardMaterial({ map: dTex(s2), transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.copy(f.cen).addScaledVector(f.n, 0.004);
      const zA = f.n.clone(), yA = f.up.clone(), xA = V3().crossVectors(yA, zA);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
      g.add(m);
    });
    S.add(g);
    return g;
  };
  // 讓指定面朝上、字頭朝後（從前方看是正的）
  const restQ = (j, yawExtra) => {
    const f = info[j], q1 = new THREE.Quaternion().setFromUnitVectors(f.n, V3(0, 1, 0));
    const up = f.up.clone().applyQuaternion(q1); const yaw = Math.atan2(up.x, -up.z);
    return new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw + yawExtra).multiply(q1);
  };
  const pairs = nums.map((n, i) => {
    const tensJ = Math.floor(n / 10) % 10, onesJ = n % 10, tensVal = n === 100 ? '00' : tensJ * 10;
    const x = (i - (k - 1) / 2) * Math.min(1.6, 7.2 / k), z = 0.35 + (i % 2) * 0.35;
    const A = makeDie(['#d8132a', '#9ae8ff', '#ffbe3a'][V], true), Bd = makeDie(['#1a5fe0', '#c8b0ff', '#16161c'][V], false);
    const f = label(`${tensVal} ＋ ${onesJ} ＝ ${n}`, { w: 1024, h: 256, bg: 'rgba(10,20,12,.75)', border: '#ffd34d', bw: 10, radius: 120, fg: '#ffffff', size: 150, width: Math.min(1.5, 7 / k) });
    S.add(f);
    const mk = (die, j, dx, sgn) => ({ die, q: restQ(j, R.range(-0.25, 0.25)), rest: V3(x + dx, info[j].d, z + R.range(-0.1, 0.1)), start: V3(4.6 + R.range(0, 0.6), 1.4 + R.range(0, 0.4), 1.6 + R.range(-0.4, 0.4)), axis: V3(R.range(-0.3, 0.3), R.range(-0.3, 0.3), 1).normalize(), spin: R.range(16, 22) * sgn });
    return { dice: [mk(A, tensJ, -0.4, 1), mk(Bd, onesJ, 0.4, -1)], f, x, z, T0: times[i] };
  });
  const bounceY = (t, T0) => {
    const b = [T0 - 1.6, T0 - 1.25, T0 - 0.95, T0 - 0.72, T0 - 0.55, T0 - 0.45], A = [0, 0.55, 0.28, 0.12, 0.04];
    if (t < b[1]) { const u = seg(t, b[0], b[1]); return 1 - u * u; }
    for (let j = 1; j < b.length - 1; j++) if (t < b[j + 1]) { const u = seg(t, b[j], b[j + 1]); return A[j] * 4 * u * (1 - u) / 1.4; }
    return 0;
  };
  const sp = new Particles(700, { shape: 'star', gravity: [0, -3, 0], drag: 1.3 });
  pairs.forEach(p => sp.burst({ t: p.T0, n: 90, at: [p.x, 0.3, p.z], r: 0.4, flatY: 0.3, speed: [1.2, 3.5], life: [0.5, 1.2], size: [0.035, 0.09], colors: ['#ffe9a8', '#ffffff', '#7affc0'], k: 3, R }));
  sp.done(); S.add(sp.points);
  const chips = new Debris(cyl(0.2, 0.2, 0.05, 24), mat('#ffffff', { r: 0.4, cc: 0.6 }), Array.from({ length: 60 }, (_, i) => ({ p: [R.range(-3, 3), 3 + R() * 2, R.range(-1.8, 1.6)], v: [R.range(-0.5, 0.5), 0, R.range(-0.5, 0.5)], t0: last + 0.6 + R() * 0.6, spin: [R.range(-6, 6), R.range(-6, 6), R.range(-6, 6)], floor: 0.025, bounce: 0.35, flat: [0, 0, 0], restT: 1.2, color: R.pick(['#e8263a', '#1a5fe0', '#ffd34d', '#111111', '#22c063']) })));
  S.add(chips.mesh);
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.6, [0, 5.5, 7.5], [0, 0, 0], [0.5, 3.6, 5.2], [0, 0.2, 0.3], 40, 38, 'out');
  const f0 = times[0] - 1.6;
  if (f0 - 1.6 > 0.8) shot(keys, 1.6, f0, [4.2, 0.6, 3.4], [2.5, 0.3, 0.5], [3.6, 0.8, 3.2], [2.0, 0.3, 0.5], 40, 38);
  pairs.forEach((p, i) => {
    const T0 = p.T0, nx = i < k - 1 ? times[i + 1] - 1.6 : last + 0.8;
    shot(keys, T0 - 1.6, T0 - 0.5, [p.x + 3.0, 1.0, 3.4], [p.x + 2.4, 0.4, 0.9], [p.x + 1.2, 0.9, 2.9], [p.x, 0.25, p.z], 38, 36, 'out');
    shot(keys, T0 - 0.5, nx, [p.x, 2.0, p.z + 2.0], [p.x, 0.45, p.z - 0.25], [p.x, 1.85, p.z + 1.8], [p.x, 0.5, p.z - 0.25], 40, 38, 'out');
  });
  shot(keys, last + 0.8, dur + 0.5, [0, 3.0, 4.6], [0, 0.2, 0.4], [0, 4.2, 5.6], [0, 0.2, 0.3], 44, 42);
  const { rig, cuts } = rigOf(keys);
  const qa = new THREE.Quaternion();
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.03 });
      pairs.forEach(p => {
        const T0 = p.T0, on = t >= T0 - 1.6;
        p.dice.forEach(d => {
          d.die.visible = on; if (!on) return;
          const u = ease.out(seg(t, T0 - 1.6, T0 - 0.45));
          d.die.position.set(lerp(d.start.x, d.rest.x, u), d.rest.y + bounceY(t, T0) * d.start.y, lerp(d.start.z, d.rest.z, u));
          const ang = d.spin * Math.pow(1 - seg(t, T0 - 1.6, T0 - 0.42), 2.2) + 0.05 * Math.sin(t * 30) * bell(seg(t, T0 - 0.55, T0 - 0.35));
          d.die.quaternion.copy(d.q).multiply(qa.setFromAxisAngle(d.axis, ang));
        });
        const fu = ease.outBack(seg(t, T0, T0 + 0.4), 2);
        p.f.visible = t >= T0; p.f.position.set(p.x, 1.2 + 0.04 * Math.sin(t * 2), p.z - 0.7); p.f.scale.setScalar(Math.max(0.01, fu)); p.f.quaternion.copy(cam.quaternion);
      });
      sl.intensity = 50 + 40 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.7))));
      sp.update(t); chips.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.9, exposure: 1.05, vignette: 0.75, sat: 1.1 };
    }
  };
}

/* ======================================================================
   8. 刮刮樂：金色彩券放在桌上 → 硬幣一格一格刮開銀漆（碎屑亂噴）→ 號碼發光 → 金幣雨
   ====================================================================== */
/* 演出變化：0 金色彩券、1 寶藏地圖（羊皮紙地圖、紅叉與虛線航路）、2 彩虹彩券（彩虹漸層、雲朵與星星） */
function scratch(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'scratch'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  S.background = new THREE.Color('#120a06'); S.fog = new THREE.Fog('#120a06', 8, 22);
  const wood = canvasTex(1024, 1024, (g, w) => { g.fillStyle = '#5a321a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${30 + Math.random() * 40},${15 + Math.random() * 20},5,.35)`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); const y = Math.random() * w; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + Math.random() * 30 - 15, w * 2 / 3, y + Math.random() * 30 - 15, w, y); g.stroke(); } });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2, 2);
  const desk = mesh(new THREE.PlaneGeometry(14, 10), mat('#ffffff', { map: wood, r: 0.35, cc: 0.8 }), 0, 0, 0, S); desk.rotation.x = -Math.PI / 2;
  lights(S, { key: '#ffe2b8', keyI: 0.9, keyPos: [-3, 7, 4], rim: '#ffb070', rimI: 0.5, hemiSky: '#ffd9b0', hemiGround: '#1a0a04', hemiI: 0.25, size: 5 });
  S.userData.envI = 0.3;
  const lampS = spot(S, '#ffd9a8', 8, [-1.5, 4.5, 2], [0, 0, 0], 0.7, { pen: 0.6, shadow: true });
  // 彩券
  const TW = 4.4, TD = 2.4, wins = nums.map((n, i) => { const w = Math.min(0.78, 3.7 / k - 0.1), gap = 3.9 / k; return { cx: (i - (k - 1) / 2) * gap, cz: 0.2, w, h: 0.82 }; });
  const ticketTex = canvasTex(2048, 1117, (g, W, Hh) => {
    const gr = g.createLinearGradient(0, 0, W, Hh);
    const stops = [['#ffe07a', '#ffb52e', '#ff8a1f'], ['#f2deb0', '#e2c48a', '#c89a5a'], ['#ff7a8a', '#ffd84a', '#6ae07a', '#5ab8ff', '#b07aff']][V];
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    if (V === 1) {
      // 寶藏地圖：島嶼輪廓、虛線航路、紅叉、羅盤
      g.fillStyle = 'rgba(120,80,30,.18)'; for (let i = 0; i < 900; i++) g.fillRect(Math.random() * W, Math.random() * Hh, 3, 3);
      g.strokeStyle = 'rgba(90,50,20,.5)'; g.lineWidth = 8; g.setLineDash([30, 22]); g.beginPath(); g.moveTo(160, Hh - 200); g.bezierCurveTo(W * 0.3, 320, W * 0.6, Hh - 160, W - 200, 330); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#b3201a'; g.lineWidth = 22; g.beginPath(); g.moveTo(W - 250, 280); g.lineTo(W - 150, 380); g.moveTo(W - 150, 280); g.lineTo(W - 250, 380); g.stroke();
      g.strokeStyle = 'rgba(90,50,20,.6)'; g.lineWidth = 6; g.beginPath(); g.arc(220, 260, 90, 0, 7); g.stroke(); g.beginPath(); g.moveTo(220, 150); g.lineTo(220, 370); g.moveTo(110, 260); g.lineTo(330, 260); g.stroke();
    }
    g.fillStyle = V === 1 ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,.25)'; for (let i = 0; i < 40; i++) { const x = Math.random() * W, y = Math.random() * Hh, r = 10 + Math.random() * 30; g.beginPath(); for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, rr = j % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    const ink = ['#a3002a', '#5a3010', '#6a1aa8'][V];
    g.strokeStyle = ink; g.lineWidth = 24; g.strokeRect(30, 30, W - 60, Hh - 60);
    g.fillStyle = ink; g.font = `900 170px ${ZH_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['★ 幸運刮刮樂 ★', '☠ 尋寶地圖 ☠', '☆ 彩虹刮刮樂 ☆'][V], W / 2, 190);
    g.font = `700 60px ${ZH_FONT}`; g.fillText(['刮開下方銀漆，看看本輪開出的號碼！', '刮開藏寶點，找出本輪的寶藏號碼！', '刮開彩虹下的雲朵，看看本輪開出的號碼！'][V], W / 2, Hh - 110);
    wins.forEach((wd, i) => {
      const cx = W / 2 + wd.cx / TW * W, cy = Hh / 2 + 70 + wd.cz / TD * Hh * 0 , w = wd.w / TW * W, h = wd.h / TD * Hh;
      g.fillStyle = '#fffdf3'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, 30); g.fill();
    });
  });
  const ticket = group(S, 0, 0.02, 0.2);
  ticket.rotation.y = 0;
  const card = mesh(new THREE.BoxGeometry(TW, 0.03, TD), mat(['#ffcf5a', '#d8b47a', '#ffd84a'][V], { r: 0.4 }), 0, 0, 0, ticket);
  const face = mesh(new THREE.PlaneGeometry(TW, TD), mat('#ffffff', { map: ticketTex, r: 0.35, cc: 0.2 }), 0, 0.017, 0, ticket); face.rotation.x = -Math.PI / 2;
  // 號碼：各自一小片，開始刮那一格才顯示（以前直接印在彩券上，深度精度低的平板會透出銀漆）
  const digits = wins.map((wd, i) => {
    const m = mesh(new THREE.PlaneGeometry(wd.w, wd.h), mat('#ffffff', { map: canvasTex(512, Math.round(512 * wd.h / wd.w), (g, w, h) => { const s = String(nums[i]); g.fillStyle = '#b3002a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.min(h * 0.72, w * (s.length > 2 ? 0.42 : 0.6))}px ${NUM_FONT}`; g.fillText(s, w / 2, h / 2 + h * 0.02); }), r: 0.4, t: 1 }), wd.cx, 0.0195, 70 / 1117 * TD, ticket, false);
    m.rotation.x = -Math.PI / 2; m.material.depthWrite = false; m.renderOrder = 1; return m;
  });
  // 銀漆層：畫布每格依時間重畫（刮過的地方挖空）
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 558;
  const cg = cv.getContext('2d'), silverTex = new THREE.CanvasTexture(cv); silverTex.colorSpace = THREE.SRGBColorSpace;
  const silver = mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshStandardMaterial({ map: silverTex, transparent: true, metalness: 0.85, roughness: 0.32 }), 0, 0.024, 0, ticket); silver.rotation.x = -Math.PI / 2; silver.renderOrder = 2;
  const toPx = (x, z) => [(x / TW + 0.5) * cv.width, (z / TD + 0.5) * cv.height];
  const winY = 70 / 1117 * TD;    // 視窗中心相對彩券中心的位移（畫布 y 往下）
  const path = wins.map(wd => { const pts = [], rows = 5; for (let r = 0; r < rows; r++) { const zz = -wd.h / 2 + (r + 0.5) * wd.h / rows + winY; pts.push([wd.cx + (r % 2 ? 1 : -1) * wd.w * 0.55, zz], [wd.cx + (r % 2 ? -1 : 1) * wd.w * 0.55, zz]); } return pts; });
  const coinAt = (i, u) => { const p = path[i], n = p.length - 1, x = u * n, j = Math.min(n - 1, Math.floor(x)), f = x - j; return [lerp(p[j][0], p[j + 1][0], f), lerp(p[j][1], p[j + 1][1], f)]; };
  let lastDrawn = -1;
  const drawSilver = t => {
    const key = Math.round(t * 30); if (key === lastDrawn) return; lastDrawn = key;
    cg.globalCompositeOperation = 'source-over'; cg.clearRect(0, 0, cv.width, cv.height);
    wins.forEach(wd => {
      const [cx, cy] = toPx(wd.cx, winY), w = wd.w / TW * cv.width, h = wd.h / TD * cv.height;
      const gr = cg.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2); gr.addColorStop(0, '#d9dde3'); gr.addColorStop(0.5, '#9aa1ab'); gr.addColorStop(1, '#cfd4db');
      cg.fillStyle = gr; cg.beginPath(); cg.roundRect(cx - w / 2 - 6, cy - h / 2 - 6, w + 12, h + 12, 18); cg.fill();
      cg.fillStyle = 'rgba(80,86,96,.5)'; cg.font = `900 ${h * 0.22}px ${ZH_FONT}`; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('刮', cx - w * 0.2, cy - h * 0.18); cg.fillText('刮', cx + w * 0.2, cy + h * 0.2);
    });
    cg.globalCompositeOperation = 'destination-out'; cg.lineCap = 'round'; cg.lineJoin = 'round';
    wins.forEach((wd, i) => {
      const T0 = times[i], u = seg(t, T0 - 1.15, T0 - 0.1);
      if (u <= 0) return;
      cg.lineWidth = wd.h / TD * cv.height / 3.2; cg.beginPath();
      for (let s2 = 0; s2 <= 60 * u; s2++) { const p = coinAt(i, s2 / 60), [px, py] = toPx(p[0], p[1]); s2 ? cg.lineTo(px, py) : cg.moveTo(px, py); }
      cg.stroke();
      const clean = seg(t, T0 - 0.12, T0 + 0.05);
      if (clean > 0) { const [cx, cy] = toPx(wd.cx, winY), w = wd.w / TW * cv.width, h = wd.h / TD * cv.height; cg.globalAlpha = clean; cg.fillRect(cx - w / 2 - 8, cy - h / 2 - 8, w + 16, h + 16); cg.globalAlpha = 1; }
    });
    silverTex.needsUpdate = true;
  };
  // 硬幣
  const coin = group(S);
  const coinTex = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff1a8'); gr.addColorStop(1, '#d9a020'); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.fillStyle = '#9a6a10'; g.font = `900 140px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', w / 2, w / 2 + 8); });
  mesh(cyl(0.3, 0.3, 0.06, 40), [metal('#e0b43a', 0.25), mat('#ffffff', { map: coinTex, m: 0.9, r: 0.25 }), mat('#ffffff', { map: coinTex, m: 0.9, r: 0.25 })], 0, 0, 0, coin);
  const flakes = new Particles(2400, { shape: 'glow', gravity: [0, -6, 0], drag: 1.6 });
  wins.forEach((wd, i) => { const T0 = times[i]; for (let s2 = 0; s2 < 40; s2++) { const u = s2 / 40, tt = lerp(T0 - 1.15, T0 - 0.1, u), p = coinAt(i, u); flakes.burst({ t: tt, n: 14, at: [p[0], 0.06, p[1] + 0.2], dir: [R.range(-1, 1), 1.4, R.range(-0.4, 0.6)], cone: 0.8, speed: [0.8, 2.2], life: [0.35, 0.8], size: [0.015, 0.035], colors: ['#d8dde5', '#aab2bc', '#ffffff'], k: 1.3, R }); } });
  flakes.done(); S.add(flakes.points);
  const sp = new Particles(700, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.4 });
  wins.forEach((wd, i) => sp.burst({ t: times[i], n: 90, at: [wd.cx, 0.15, winY + 0.2], r: 0.35, flatY: 0.2, speed: [1, 3.2], life: [0.5, 1.2], size: [0.035, 0.08], colors: ['#fff1a8', '#ffffff', '#ffb347'], k: 3, R }));
  sp.done(); S.add(sp.points);
  const glowW = wins.map(wd => { const h2 = halo('#ffd27a', wd.w * 2.2, 1); h2.position.set(wd.cx, 0.2, winY + 0.2); S.add(h2); return h2; });
  const rain = new Debris(cyl(0.16, 0.16, 0.035, 28), metal('#ffcf3a', 0.2), Array.from({ length: 140 }, () => ({ p: [R.range(-3.5, 3.5), 4 + R() * 3, R.range(-1.6, 2.4)], v: [R.range(-0.3, 0.3), R.range(-1, 0), R.range(-0.3, 0.3)], t0: last + 0.5 + R() * 1.2, spin: [R.range(-12, 12), R.range(-6, 6), R.range(-12, 12)], floor: 0.035, bounce: 0.45, flat: [0, 0, 0], restT: 1.4 })));
  S.add(rain.mesh);
  const win = label('WINNER!', { w: 1024, h: 300, fg: '#fff3b0', stroke: '#b3002a', sw: 28, glow: '#ffae2a', width: 3.4, emit: 1.3 });
  S.add(win);
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.8, [0.6, 4.2, 4.4], [0, 0, 0.2], [0.2, 3.2, 3.2], [0, 0, 0.3], 40, 40, 'out');
  const f0 = times[0] - 1.25;
  if (f0 - 1.8 > 1) shot(keys, 1.8, f0, [-2.6, 0.7, 1.8], [0, 0.1, 0.1], [-2.2, 0.9, 2.2], [0, 0.1, 0.2], 36, 36);
  wins.forEach((wd, i) => {
    const T0 = times[i], nx = i < k - 1 ? times[i + 1] - 1.25 : last + 0.6;
    shot(keys, T0 - 1.25, T0 - 0.15, [wd.cx + 0.7, 1.3, winY + 1.9], [wd.cx, 0.05, winY + 0.2], [wd.cx + 0.4, 1.5, winY + 1.6], [wd.cx, 0.05, winY + 0.2], 38, 36);
    shot(keys, T0 - 0.15, nx, [wd.cx, 2.1, winY + 1.15], [wd.cx, 0.0, winY + 0.2], [wd.cx, 2.25, winY + 1.25], [wd.cx, 0.0, winY + 0.2], 36, 36, 'out');
  });
  shot(keys, last + 0.6, dur + 0.5, [0, 2.6, 3.9], [0, 0.4, 0.2], [0, 3.6, 4.8], [0, 0.5, 0.2], 42, 44);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.025 });
      drawSilver(t);
      digits.forEach((m, j) => { m.visible = t > times[j] - 1.15; });
      // 硬幣：刮的時候貼著彩券斜著走 Z 字，刮完抬起移到下一格
      let i = times.findIndex(h => t < h - 0.1);
      if (i < 0) i = k;
      const prev = Math.max(0, i - 1), cur = Math.min(k - 1, i);
      const T0 = times[cur], u = seg(t, T0 - 1.15, T0 - 0.1);
      let p, lift;
      if (t > last - 0.1) { p = coinAt(k - 1, 1); lift = 0.3 + seg(t, last - 0.1, last + 0.4) * 0.8; }
      else if (u > 0) { p = coinAt(cur, u); lift = 0.05; }
      else { const a = cur > 0 ? times[prev] - 0.1 : 0, mv = seg(t, Math.max(a, T0 - 1.6), T0 - 1.15); const from = cur > 0 ? coinAt(prev, 1) : [-2.8, 1.2], to = coinAt(cur, 0); p = [lerp(from[0], to[0], ease.inOut(mv)), lerp(from[1], to[1], ease.inOut(mv))]; lift = 0.05 + bell(mv) * 0.5 + (cur === 0 ? (1 - mv) * 0.4 : 0); }
      coin.position.set(p[0] + 0.12, lift + 0.12, p[1] + 0.32);
      coin.rotation.set(-1.0 + 0.1 * Math.sin(t * 30) * (u > 0 && u < 1 ? 1 : 0), 0.3, 0.25);
      glowW.forEach((g, j) => { g.material.opacity = t >= times[j] ? 0.05 + bell(seg(t, times[j], times[j] + 0.9)) * 0.35 : 0; });
      const wu = ease.outBack(seg(t, last + 0.5, last + 0.9), 2.2);
      win.visible = t > last + 0.5; win.position.set(0, 1.3, 0.4); win.scale.setScalar(Math.max(0.01, wu)); win.quaternion.copy(cam.quaternion);
      lampS.intensity = 7 + 6 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.7))));
      flakes.update(t); sp.update(t); rain.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.9, exposure: 1.0, vignette: 0.65, sat: 1.1 };
    }
  };
}

/* ======================================================================
   9. 火箭升空：3、2、1 倒數 → 點火濃煙 → 升空 → 高空彈出號碼膠囊、降落傘飄下
   ====================================================================== */
/* 演出變化：0 黃昏發射、1 夜間發射（深夜星空、探照燈）、2 白天發射（藍天白雲、藍色塗裝） */
function rocket(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'rocket'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  sky(S, [{ top: '#02030c', mid: '#0c1a3a', bot: '#ff7a3a', sun: [0.4, 0.02, -1], sunCol: '#ff9a50' }, { top: '#000106', mid: '#040a1e', bot: '#0e1a38', sun: [0.4, 0.3, -1], sunCol: '#000000' }, { top: '#2a6ad8', mid: '#7ab8ff', bot: '#dff0ff', sun: [0.4, 0.5, -1], sunCol: '#fff8e0' }][V]);
  if (V !== 2) stars(S, V === 1 ? 2600 : 1600, R);
  S.fog = new THREE.Fog(['#1a2240', '#060a18', '#bcd8f4'][V], 40, 160);
  ground(S, V === 2 ? '#6a7a5a' : '#20242c', { rough: 0.8, r: 200 });
  const sea = mesh(new THREE.PlaneGeometry(400, 200), mat(V === 2 ? '#2a6aa8' : '#0a1a30', { r: 0.08, cc: 1 }), 0, 0.02, -120, S); sea.rotation.x = -Math.PI / 2;
  lights(S, [{ key: '#ffd8b0', keyI: 1.4, keyPos: [8, 6, -10], rim: '#5a8aff', rimI: 1.2, hemiSky: '#3a4a8a', hemiGround: '#1a1010', hemiI: 0.6, size: 8 },
    { key: '#a8c0ff', keyI: 0.7, keyPos: [8, 6, -10], rim: '#5a8aff', rimI: 1.4, hemiSky: '#1a2a5a', hemiGround: '#05050a', hemiI: 0.4, size: 8 },
    { key: '#fff6e8', keyI: 2.8, keyPos: [8, 12, 6], rim: '#cfe4ff', rimI: 1.0, hemiSky: '#bfe0ff', hemiGround: '#5a5a4a', hemiI: 1.0, size: 8 }][V]);
  S.userData.envI = V === 2 ? 0.8 : 0.45;
  if (V === 1) for (const x of [-6, 6]) { const b = beamCone('#cfe0ff', 0.15, 1.6, 30, 0.35); b.position.set(x, 15, -4); b.rotation.z = x > 0 ? 0.25 : -0.25; S.add(b); }
  if (V === 2) { const cm = mat('#ffffff', { r: 0.9 }); for (let i = 0; i < 14; i++) { const c = group(S, R.range(-60, 60), R.range(18, 40), R.range(-90, -40)); for (let j = 0; j < 5; j++) mesh(sphere(R.range(2, 4), 16, 12), cm, R.range(-4, 4), R.range(-0.8, 0.8), R.range(-1.5, 1.5), c, false); } }
  // 發射台、塔架
  mesh(cyl(3, 3.4, 0.6, 48), mat('#5a5f6a', { r: 0.8 }), 0, 0.3, 0, S);
  const tower = group(S, -1.6, 0, 0), beamM = mat('#c23a2a', { r: 0.5, cc: 0.3 });
  for (let i = 0; i < 4; i++) mesh(rbox(0.12, 8, 0.12, 0.02), beamM, (i % 2) * 0.8 - 0.4, 4.3, Math.floor(i / 2) * 0.8 - 0.4, tower);
  for (let y = 0.8; y < 8; y += 0.8) for (const [x, z, w, d] of [[0, -0.4, 0.8, 0.06], [0, 0.4, 0.8, 0.06], [-0.4, 0, 0.06, 0.8], [0.4, 0, 0.06, 0.8]]) mesh(rbox(w, 0.06, d, 0.01), beamM, x, y, z, tower);
  // 每一節的斜撐、檢修平台與爬梯
  const br = new THREE.InstancedMesh(cyl(0.022, 0.022, Math.hypot(0.8, 0.8), 6), beamM, 72), bmx = new THREE.Matrix4(), bq = new THREE.Quaternion(), be = new THREE.Euler(); let bi = 0;
  for (let y = 0; y < 9; y++) for (let f = 0; f < 4; f++) for (const s of [-1, 1]) { const a = f * Math.PI / 2; bq.setFromEuler(be.set(0, a, s * Math.PI / 4, 'YXZ')); br.setMatrixAt(bi++, bmx.compose(V3(Math.sin(a) * 0.4, 1.2 + y * 0.8, Math.cos(a) * 0.4), bq, V3(1, 1, 1))); }
  tower.add(br);
  for (const y of [2.4, 4.8, 7.2]) { mesh(rbox(1.25, 0.05, 1.25, 0.01), mat('#7a808c', { r: 0.6, m: 0.4 }), 0, y, 0, tower); for (const [x, z, w, d] of [[0, 0.6, 1.25, 0.03], [0, -0.6, 1.25, 0.03], [-0.6, 0, 0.03, 1.25]]) mesh(rbox(w, 0.03, d, 0.008), mat('#ffd04a', { r: 0.5 }), x, y + 0.28, z, tower); }
  const rung = new THREE.InstancedMesh(cyl(0.014, 0.014, 0.26, 5), metal('#c8ccd4', 0.3), 40); for (let i = 0; i < 40; i++) rung.setMatrixAt(i, bmx.compose(V3(0, 0.7 + i * 0.19, 0.47), bq.setFromEuler(be.set(0, 0, Math.PI / 2)), V3(1, 1, 1))); tower.add(rung);
  for (const [x, z, r] of [[4.6, -2.2, 0.8], [6.3, -2.8, 0.8]]) { const tk = group(S, x, 0, z); mesh(sphere(r, 32, 20), mat('#eef0f4', { r: 0.35, cc: 0.6 }), 0, 1.5, 0, tk); mesh(new THREE.TorusGeometry(r * 1.01, 0.03, 8, 48), metal('#9aa0ac', 0.3), 0, 1.5, 0, tk).rotation.x = Math.PI / 2; for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + 0.78; mesh(cyl(0.05, 0.06, 1.1, 8), metal('#8a909c', 0.4), Math.cos(a) * r * 0.75, 0.55, Math.sin(a) * r * 0.75, tk); } }
  mesh(new THREE.TorusGeometry(3.02, 0.05, 8, 72), mat('#ffc42a', { r: 0.5 }), 0, 0.61, 0, S).rotation.x = Math.PI / 2;
  const arm = mesh(rbox(1.2, 0.12, 0.3, 0.02), beamM, 0.6, 6.2, 0, tower);
  for (let i = 0; i < 6; i++) { const l = mesh(sphere(0.06, 8, 6), glow(i % 2 ? '#ff3a2a' : '#fff1c0', 3), -0.4 + (i % 2) * 0.8, 1 + i * 1.2, 0.45, tower, false); }
  // 火箭
  const rk = group(S), rb = group(rk, 0, 0.6, 0);
  const bodyTex = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#f4f6fa'; g.fillRect(0, 0, w, h); g.fillStyle = V === 2 ? '#1a5ad8' : '#d8202a'; g.fillRect(0, h * 0.12, w, 40); g.fillRect(0, h * 0.7, w, 60); g.fillStyle = '#1a2a5a'; g.font = `900 110px ${NUM_FONT}`; g.textAlign = 'center'; g.save(); g.translate(w * 0.75, h * 0.45); g.rotate(Math.PI / 2); g.fillText('BINGO', 0, 30); g.restore(); });
  mesh(cyl(0.55, 0.6, 4.2, 40), mat('#ffffff', { map: bodyTex, r: 0.3, cc: 0.8 }), 0, 2.5, 0, rb);
  mesh(lathe([[0.55, 0], [0.5, 0.5], [0.35, 1.0], [0.12, 1.4], [0.01, 1.55]]), mat(V === 2 ? '#1a5ad8' : '#d8202a', { r: 0.25, cc: 1 }), 0, 4.6, 0, rb);
  mesh(sphere(0.22, 24, 16), mat('#5ac8ff', { r: 0.05, cc: 1, m: 0.3 }), 0, 3.6, 0.48, rb).scale.set(1, 1, 0.5);
  mesh(new THREE.TorusGeometry(0.22, 0.04, 10, 24), metal('#c8ccd4', 0.2), 0, 3.6, 0.5, rb);
  for (let i = 0; i < 4; i++) { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(0.9, -0.4); f.lineTo(0.8, 0.6); f.lineTo(0, 1.4); const fm = mesh(new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), mat('#d8202a', { r: 0.3, cc: 1 }), 0, 0.4, 0, rb); const a = i * Math.PI / 2 + Math.PI / 4; fm.position.set(Math.cos(a) * 0.5, 0.45, -Math.sin(a) * 0.5); fm.rotation.y = a; }   // 轉 45 度，避開塔架
  // 引擎：底盤＋三顆鐘形噴嘴；艙身接縫環、鉚釘與艙門
  mesh(cyl(0.6, 0.52, 0.14, 40), metal('#5a5e68', 0.35), 0, 0.35, 0, rb);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; mesh(lathe([[0.07, 0.3], [0.08, 0.22], [0.13, 0.12], [0.19, 0]], 24), mat('#7a7e88', { m: 1, r: 0.3, cc: 0, side: THREE.DoubleSide }), Math.cos(a) * 0.27, 0.02, Math.sin(a) * 0.27, rb); }
  for (const [y, r] of [[0.46, 0.602], [1.75, 0.587], [3.1, 0.573], [4.58, 0.556]]) mesh(new THREE.TorusGeometry(r, 0.016, 8, 48), metal('#b8bcc8', 0.3), 0, y, 0, rb).rotation.x = Math.PI / 2;
  const riv = new THREE.InstancedMesh(sphere(0.014, 6, 5), metal('#c8ccd4', 0.3), 96), rm = new THREE.Matrix4(); for (let i = 0; i < 96; i++) { const a = (i % 24) / 24 * TAU, j = Math.floor(i / 24), y = [0.56, 1.66, 3.2, 4.48][j], r = 0.6 - (y - 0.4) * 0.0119; riv.setMatrixAt(i, rm.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r)); } rb.add(riv);
  mesh(cyl(0.02, 0.03, 0.5, 8), metal('#d8dce4', 0.2), 0, 6.3, 0, rb); mesh(sphere(0.04, 10, 8), glow('#ff3a2a', 3), 0, 6.56, 0, rb, false);
  const flame = group(rb, 0, 0, 0);
  const fOuter = mesh(new THREE.ConeGeometry(0.55, 3.2, 24, 1, true), glow('#ff7a1a', 2.2, { t: 0.75, add: true, dw: false, side: THREE.DoubleSide }), 0, -1.6, 0, flame, false); fOuter.rotation.x = Math.PI;
  const fInner = mesh(new THREE.ConeGeometry(0.3, 1.8, 20, 1, true), glow('#fff2b0', 4, { t: 0.9, add: true, dw: false, side: THREE.DoubleSide }), 0, -0.9, 0, flame, false); fInner.rotation.x = Math.PI;
  const fl = new THREE.PointLight('#ff8a3a', 0, 30, 1.2); fl.position.set(0, -1, 0); rb.add(fl);
  const LIFT = 3.3, rocketY = t => (t < LIFT ? 0 : 2.6 * Math.pow(t - LIFT, 2.1));
  // 煙
  const smoke = new Particles(2600, { shape: 'smoke', add: false, drag: 0.9, grow: 4, gravity: [0, 0.3, 0], opacity: 0.6, fadeIn: 0.05, fadeOut: 0.5 });
  for (let i = 0; i < 1300; i++) { const tt = 3.0 + R() * 2.2, a = R() * TAU; smoke.add([R.range(-0.4, 0.4), 0.5, R.range(-0.4, 0.4)], [Math.cos(a) * R.range(3, 7), R.range(0.2, 1.2), Math.sin(a) * R.range(3, 7)], tt, R.range(2, 3.5), R.range(0.8, 1.6), R.pick(['#d9d4cc', '#bfb8ae', '#e8e2d8']), 1.0); }
  for (let i = 0; i < 1300; i++) { const tt = LIFT + R() * (last - LIFT); smoke.add([R.range(-0.2, 0.2), rocketY(tt) + 0.2, R.range(-0.2, 0.2)], [R.range(-0.4, 0.4), R.range(-2, -0.5), R.range(-0.4, 0.4)], tt, R.range(2.5, 4), R.range(0.5, 1.2), '#d8d2c8', 0.9); }
  smoke.done(); S.add(smoke.points);
  const sparks = new Particles(1200, { shape: 'spark', gravity: [0, -4, 0], drag: 1.0 });
  for (let i = 0; i < 1200; i++) { const tt = 3.0 + R() * (last - 3.0); sparks.add([R.range(-0.2, 0.2), rocketY(tt) - 0.3, R.range(-0.2, 0.2)], [R.range(-1.5, 1.5), R.range(-6, -2), R.range(-1.5, 1.5)], tt, R.range(0.3, 0.7), R.range(0.04, 0.09), R.pick(['#ffcf5a', '#ff7a2a', '#fff3c0']), 3); }
  sparks.done(); S.add(sparks.points);
  // 太空人：發射前站在台上揮手，倒數快結束時走到旁邊，看火箭升空歡呼
  const AS = makeActor('astronaut', { height: 1.75 }), asL = AS && V !== 2 ? new THREE.PointLight('#ffe2c0', 7, 7, 1.4) : null;
  if (AS) { S.add(AS.root); if (asL) { asL.position.set(3.4, 2.6, 4.2); S.add(asL); } }
  // 倒數字
  const cd = ['3', '2', '1', '發射！'].map((s2, i) => { const l = label(s2, { w: 1024, h: 512, fg: i === 3 ? '#ffd34d' : '#ffffff', stroke: i === 3 ? '#b3002a' : '#1a2a5a', sw: 30, size: i === 3 ? 260 : 380, font: i === 3 ? ZH_FONT : NUM_FONT, width: 3.2, emit: 1.2 }); S.add(l); return l; });
  // 號碼膠囊與降落傘
  const disp = nums.map((n, i) => V3((i - (k - 1) / 2) * Math.min(2.2, 9 / k), 20 + (i % 2) * 0.6, 0));
  const pods = nums.map((n, i) => {
    const g = group(S);
    const chute = group(g, 0, 1.5, 0);
    const canopyTex = canvasTex(512, 256, (c, w, h) => { for (let j = 0; j < 8; j++) { c.fillStyle = j % 2 ? '#ffffff' : ['#ff3a4a', '#2f86ff', '#ffc21a', '#22c063', '#a55cff'][i % 5]; c.fillRect(j * w / 8, 0, w / 8, h); } });
    mesh(new THREE.SphereGeometry(1.0, 32, 12, 0, TAU, 0, Math.PI / 2.2), mat('#ffffff', { map: canopyTex, r: 0.7, side: THREE.DoubleSide }), 0, 0, 0, chute).scale.set(1, 0.55, 1);
    for (let j = 0; j < 6; j++) { const a = j * TAU / 6, ln = mesh(cyl(0.006, 0.006, 1.6, 4), mat('#eeeeee'), Math.cos(a) * 0.48, -0.65, Math.sin(a) * 0.48, chute, false); ln.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); }
    const b = ball(n, 0.42); g.add(b);
    const hl = halo('#bfe0ff', 1.8, 1); g.add(hl);
    return { g, chute, b, hl, T0: times[i], d: disp[i] };
  });
  const sp = new Particles(800, { shape: 'star', gravity: [0, -2, 0], drag: 1.2 });
  pods.forEach(p => sp.burst({ t: p.T0, n: 90, at: p.d.toArray(), r: 0.4, speed: [1.5, 4], life: [0.5, 1.2], size: [0.06, 0.14], colors: ['#ffffff', '#bfe0ff', '#ffe27a'], k: 3, R }));
  sp.done(); S.add(sp.points);
  const cam = cam0(), keys = [];
  shot(keys, 0, 0.75, [6, 1.2, 11], [0, 3.2, 0], [4.8, 1.6, 9], [0, 3.2, 0], 40, 38);
  shot(keys, 0.75, 1.55, [0, 2.2, 7.5], [0, 2.8, 0], [0, 2.4, 6.8], [0, 2.9, 0], 38, 36);
  shot(keys, 1.55, 2.35, [-3.5, 4.8, 5], [0, 4.6, 0], [-3.0, 5.2, 4.4], [0, 4.8, 0], 40, 36);
  shot(keys, 2.35, 3.2, [2.0, 1.5, 4.8], [0, 1.25, 0], [1.7, 1.3, 4.3], [0, 1.2, 0], 44, 40);
  const lead = k > 1 ? Math.min(1.4, times[1] - times[0]) : 1.4, f0 = times[0] - lead;
  shot(keys, 3.2, f0, [9, 1.2, 14], [0, 3, 0], [8, 3.5, 15], [0, 14, 0], 40, 46, 'in');
  pods.forEach((p, i) => {
    const T0 = p.T0, nx = i < k - 1 ? times[i + 1] - lead : last + 0.7;
    shot(keys, T0 - lead, T0 - 0.15, [p.d.x * 0.4, 18.8, 8], [p.d.x * 0.6, 19.6, 0], [p.d.x * 0.6, 19.3, 6.5], [p.d.x * 0.8, 19.8, 0], 44, 40);
    shot(keys, T0 - 0.15, nx, [p.d.x, p.d.y - 0.1, 4.2], [p.d.x, p.d.y - 0.1, 0], [p.d.x, p.d.y - 0.4, 3.9], [p.d.x, p.d.y - 0.4, 0], 36, 34, 'out');
  });
  shot(keys, last + 0.7, dur + 0.5, [0, 17.5, 14], [0, 19.5, 0], [0, 16.5, 16], [0, 19, 0], 44, 46);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const roar = t >= 3.0 ? 0.06 * smooth(seg(t, 3.0, 3.4)) * (1 - seg(t, 4.4, 5.4)) : 0;
      rig(cam, t, { shake: H.shake + roar, hand: 0.035 });
      const ry = rocketY(t), on = t >= 3.0;
      rk.position.set(0, ry, 0); rk.rotation.z = t > LIFT ? 0.04 * Math.sin(t * 2) : 0;
      arm.rotation.y = 1.2 * smooth(seg(t, 2.6, 3.2));
      if (AS) {
        AS.root.visible = t < times[0] - 0.2; if (asL) asL.visible = AS.root.visible;
        const go = seg(t, 2.35, 4.1), w = smooth(seg(t, 2.3, 2.5)) * (1 - smooth(seg(t, 4.0, 4.2))), x = lerp(2.25, 5.2, go), z = lerp(1.7, 3.4, go), rr = Math.hypot(x, z);
        AS.root.position.set(x, 0.6 * (1 - smooth(seg(rr, 3.0, 3.6))), z); AS.root.rotation.y = lerp(0.25, 1.05, smooth(seg(t, 2.2, 2.5))) + (t > 4.0 ? smooth(seg(t, 4.0, 4.3)) * 2.6 : 0);
        const ch = smooth(seg(t, 4.0, 4.3)); AS.blend([['Wave', t, (1 - w) * (1 - ch)], ['Walk', t * 1.5, w * (1 - ch)], ['Cheer', t, ch]]);
      }
      flame.visible = on; const fk = 0.85 + 0.15 * Math.sin(t * 50) + 0.1 * noise1(t * 30);
      flame.scale.set(fk, (0.7 + 0.6 * smooth(seg(t, 3.0, 3.5))) * fk, fk);
      fl.intensity = on ? 30 * fk : 0;
      cd.forEach((l, i) => { const a = [0.8, 1.6, 2.4, 3.0][i], u = seg(t, a, a + 0.25); l.visible = t >= a && t < a + 0.75; l.scale.setScalar(Math.max(0.01, ease.outBack(u, 2.5)) * (1 + 0.15 * seg(t, a + 0.25, a + 0.75))); l.material.opacity = 1 - seg(t, a + 0.55, a + 0.75); l.position.copy(cam.position).add(V3(0, 0, -6).applyQuaternion(cam.quaternion)); l.quaternion.copy(cam.quaternion); });
      pods.forEach(p => {
        const T0 = p.T0, rel = T0 - 1.4, on2 = t >= rel;
        p.g.visible = on2; if (!on2) return;
        const from = V3(0, rocketY(rel) + 3, 0.6), u = ease.out(seg(t, rel, T0 - 0.2));
        p.g.position.lerpVectors(from, p.d, u).add(V3(0, bell(seg(t, rel, T0 - 0.2)) * 2.5 - 0.3 * Math.max(0, t - T0), 0));
        p.g.position.x += Math.sin(t * 0.9 + T0) * 0.15 * seg(t, T0, T0 + 1);
        const op = ease.outBack(seg(t, T0 - 0.9, T0 - 0.5), 2);
        p.chute.scale.set(Math.max(0.01, op), Math.max(0.01, op), Math.max(0.01, op)); p.chute.rotation.y = t * 0.4;
        p.b.rotation.set(0, Math.sin(t * 1.2 + T0) * 0.3 + (1 - seg(t, T0 - 0.6, T0)) * 8, 0);
        p.g.rotation.z = Math.sin(t * 1.3 + T0) * 0.08;
        p.hl.material.opacity = t >= T0 ? 0.1 + bell(seg(t, T0, T0 + 0.8)) * 0.3 : 0;
      });
      smoke.update(t); sparks.update(t); sp.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash + 0.25 * bell(seg(t, 3.0, 3.3)), zoom: cf.zoom, bloom: V === 2 ? 0.7 : 1.1, exposure: 1.0, vignette: V === 2 ? 0.4 : 0.6 };
    }
  };
}

/* ======================================================================
   10. 夏日煙火：河邊夜景 → 煙火升空炸開 → 火花聚成號碼 → 大結局連發
   ====================================================================== */
const FW_VERT = `attribute vec3 aDir, aTgt, aCol; attribute float aSeed;
uniform float uT, uB, uF0, uF1, uD; uniform float uPX; uniform vec3 uC;
varying vec3 vCol; varying float vA;
void main(){
  float age = uT - uB;
  if (age < 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  vec3 burst = uC + aDir * (1. - exp(-2.4 * age)) / 2.4 * 3.2 - vec3(0., .35 * age * age, 0.);
  float f = smoothstep(uF0, uF1, uT);
  vec3 p = mix(burst, uC + aTgt, f);
  float d = max(0., uT - uD);
  p += aDir * .25 * d - vec3(0., .9 * d * d, 0.);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float tw = .65 + .35 * sin(uT * 30. + aSeed * 50.);
  gl_PointSize = (.09 + .05 * f) * tw * uPX / max(.1, -mv.z);
  vA = smoothstep(0., .05, age) * (1. - smoothstep(0., 1.3, d)) * (f > .1 ? 1. : 1. - smoothstep(.8, 1.4, age) * .55);
  vCol = mix(aCol, vec3(1., .95, .8), f * .35);
}`;
const FW_FRAG = `varying vec3 vCol; varying float vA;
void main(){ vec2 c = gl_PointCoord * 2. - 1.; float r = dot(c, c); float a = (exp(-r * 6.) + .3 * exp(-r * 1.5)) * vA; if (a < .01) discard; gl_FragColor = vec4(vCol * 3., a); }`;
/* 演出變化：0 河邊夏夜、1 雪地煙火（雪原、飄雪）、2 城市跨年（燈火通明的大樓、金色煙火、HAPPY NEW YEAR） */
function firework(X) {
  const { nums, times, k, dur, mobile } = X, R = rng(X.seed + 'firework'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  sky(S, V === 1 ? { top: '#03061a', mid: '#0e1a3e', bot: '#3a4a6e', sun: [0, -0.2, -1] } : { top: '#02020a', mid: '#0a0c2a', bot: V === 2 ? '#3a2050' : '#2a1a40', sun: [0, -0.2, -1] });
  stars(S, 1200, R, { minY: 0.15 });
  S.fog = new THREE.Fog('#0a0c22', 40, 140);
  lights(S, { key: '#8aa0ff', keyI: 0.4, keyPos: [0, 10, 10], rim: '#ff8ad0', rimI: 0.5, hemiSky: '#3a3a8a', hemiGround: '#05050a', hemiI: 0.3, shadow: false });
  S.userData.envI = 0.2;
  // 河面（半透明，下面放一份倒影）
  const water = mesh(new THREE.PlaneGeometry(400, 120), (V === 1 ? new THREE.MeshPhysicalMaterial({ color: '#c8d4ec', roughness: 0.75, metalness: 0, transparent: false, sheen: 1, sheenColor: new THREE.Color('#ffffff') }) : new THREE.MeshPhysicalMaterial({ color: '#050a1a', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82, clearcoat: 1 })), 0, 0, -20, S, false); water.rotation.x = -Math.PI / 2;
  water.renderOrder = 2;
  const reflect = group(S); reflect.scale.y = -1;
  // 對岸城市剪影＋窗戶燈
  const winTex = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#05060c'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 22) for (let x = 8; x < w; x += 20) if (Math.random() < 0.18) { g.fillStyle = Math.random() < 0.8 ? '#ffd88a' : '#9ad0ff'; g.fillRect(x, y, 10, 12); } });
  for (let i = 0; i < 40; i++) {
    const w = R.range(2, 5), h = R.range(3, 14), x = -60 + i * 3.1 + R.range(-1, 1), z = -46 - R() * 8;
    const hh = V === 2 ? h * 1.6 : h;   // 跨年版大樓比較高、窗戶比較亮
    const m = new THREE.MeshStandardMaterial({ color: '#0a0c16', emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: V === 2 ? 1.0 : V === 1 ? 0.18 : 0.3, roughness: 0.9 });
    mesh(new THREE.BoxGeometry(w, hh, 3), m, x, hh / 2, z, S, false);
    const r2 = mesh(new THREE.BoxGeometry(w, h, 3), m, x, h / 2, z, reflect, false);
  }
  const tower = group(S, 14, 0, -52);
  mesh(cyl(0.3, 1.2, 26, 8), mat('#11131c', { r: 0.8 }), 0, 13, 0, tower);
  mesh(sphere(1.6, 20, 14), glow(V === 2 ? '#4ae8ff' : '#ff5fa8', V === 2 ? 2.4 : 1.4), 0, 20, 0, tower, false);
  if (V === 2) { tower.scale.set(1.3, 1.5, 1.3); for (let i = 0; i < 8; i++) mesh(new THREE.TorusGeometry(1.2 - i * 0.08, 0.06, 6, 24), glow(['#ff4fa8', '#ffd34d', '#4ae8ff'][i % 3], 2.2), 0, 4 + i * 2, 0, tower, false).rotation.x = Math.PI / 2; }
  // 雪地版：慢慢飄落的雪
  const snow = V === 1 ? new Particles(1400, { shape: 'glow', fadeIn: 0.1, fadeOut: 0.2, drag: 0 }) : null;
  if (snow) { for (let i = 0; i < 1400; i++) snow.add([R.range(-30, 30), R.range(2, 24), R.range(-30, 8)], [R.range(-0.2, 0.2), R.range(-1.2, -0.6), 0], -20 + R() * (dur + 20), 22, R.range(0.05, 0.12), '#ffffff', 1.2); snow.done(); S.add(snow.points); }
  // 前景河堤與觀眾剪影
  mesh(rbox(60, 1.0, 3, 0.1), mat('#0a0a10', { r: 0.9 }), 0, -0.1, 4.6, S);
  const crowd = makeCrowd(S, 40, R, { dark: '#05050a' }), cdat = [];
  for (let i = 0; i < 40; i++) { const x = -12 + i * 0.62 + R.range(-0.15, 0.15), y = 0.75 + R.range(-0.1, 0.15); cdat.push({ x, y, ph: R() * 6 }); }
  // 河邊夏夜：河堤兩側的垂柳
  if (V === 0) for (const [x, z, h, ry] of [[-6.9, 4.9, 5.4, 0.6], [8.3, 4.6, 5.9, 2.4], [-12.5, 4.2, 5.0, 4]]) plant(S, 'willow', h, x, 0.35, z, ry);
  // 前排看煙火的一家人（背對鏡頭、微微轉身），旁邊一盞提燈照著他們
  const FAM = [['lady', 2.15, 1.66, 2.75], [V === 1 ? 'snowkid' : 'child', 3.05, 1.18, 3.05], ['grandpa', 3.95, 1.66, -2.75]].map(([n, x, h, ry], i) => { const A = makeActor(n, { height: h }); if (A) { A.root.position.set(x, 0.4, 5.35 + (i === 1 ? 0.2 : 0)); A.root.rotation.y = ry; S.add(A.root); } return A && { A, ry, i, x }; }).filter(Boolean);
  if (FAM.length) { const L1 = new THREE.PointLight('#ffc888', 5, 6, 1.3); L1.position.set(3.0, 2.3, 7.2); S.add(L1); const lp = group(S, 4.75, 0.4, 5.5); mesh(cyl(0.03, 0.03, 0.5, 8), mat('#2a2018', { r: 0.8 }), 0, 0.25, 0, lp); mesh(sphere(0.15, 18, 12), glow('#ffb45a', 1.8), 0, 0.62, 0, lp, false); }
  const lanterns = new Particles(60, { shape: 'glow', fadeIn: 0, fadeOut: 1 });
  for (let i = 0; i < 60; i++) lanterns.add([R.range(-20, 20), R.range(0.3, 3), R.range(-6, -30)], [R.range(-0.05, 0.05), R.range(0.05, 0.15), 0], -1, 99, R.range(0.25, 0.5), '#ffb35a', 1.5);
  lanterns.done(); if (V !== 1) S.add(lanterns.points);
  // 號碼煙火
  const N = mobile ? 800 : 1300, shells = nums.map((n, i) => {
    const C = V3((i - (k - 1) / 2) * Math.min(8, 30 / k), 11 + (i % 2) * 1.5, -12), pts = glyphPoints(String(n), N, String(n).length > 2 ? 7.5 : 6.2, n * 13 + i);
    const g = new THREE.BufferGeometry(), dirs = new Float32Array(N * 3), tg = new Float32Array(N * 3), cs = new Float32Array(N * 3), sd = new Float32Array(N), pos = new Float32Array(N * 3);
    const base = new THREE.Color(R.pick(V === 2 ? ['#ffd34d', '#ffb03a', '#fff1a8', '#ff4fa8'] : V === 1 ? ['#4fd8ff', '#9a6bff', '#ff8ad8', '#ffffff', '#5aff9a'] : ['#ff4f7a', '#ffd34d', '#4fd8ff', '#9a6bff', '#5aff9a', '#ff8a3a'])), alt = new THREE.Color(R.pick(['#ffffff', '#fff1a8', '#ffb0e0']));
    for (let j = 0; j < N; j++) { const u = R() * 2 - 1, a = R() * TAU, s2 = Math.sqrt(1 - u * u), sp2 = R.range(0.75, 1); dirs.set([s2 * Math.cos(a) * sp2, u * sp2, s2 * Math.sin(a) * sp2 * 0.4], j * 3); tg.set([pts[j][0], pts[j][1], R.range(-0.1, 0.1)], j * 3); const c = R() < 0.75 ? base : alt; cs.set([c.r, c.g, c.b], j * 3); sd[j] = R(); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3)); g.setAttribute('aTgt', new THREE.BufferAttribute(tg, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(cs, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const T0 = times[i], m = new THREE.ShaderMaterial({ vertexShader: FW_VERT, fragmentShader: FW_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uB: { value: T0 - 0.45 }, uF0: { value: T0 - 0.15 }, uF1: { value: T0 + 0.35 }, uD: { value: dur - 0.6 }, uPX: PX, uC: { value: C } } });
    const p = new THREE.Points(g, m); p.frustumCulled = false; S.add(p);
    const pr = new THREE.Points(g, m); pr.frustumCulled = false; reflect.add(pr);
    return { p, m, C, T0, base };
  });
  // 升空尾跡＋背景小煙火＋大結局
  const trail = new Particles(3000, { shape: 'spark', gravity: [0, -2, 0], drag: 1.5 });
  const extra = new Particles(5000, { shape: 'spark', gravity: [0, -1.6, 0], drag: 1.3, fadeOut: 0.4 });
  shells.forEach(s2 => { for (let j = 0; j < 40; j++) { const u = j / 40, tt = lerp(s2.T0 - 1.35, s2.T0 - 0.45, u); trail.add([s2.C.x + Math.sin(u * 20) * 0.05, lerp(0, s2.C.y, ease.out(u)), s2.C.z], [R.range(-0.3, 0.3), R.range(-1, -0.2), R.range(-0.3, 0.3)], tt, R.range(0.3, 0.6), 0.08, '#ffcf8a', 2.5); } });
  const bursts = [];
  for (let tt = 1.0; tt < dur - 0.4; tt += R.range(0.7, 1.3)) bursts.push(tt);
  for (let j = 0; j < 7; j++) bursts.push(last + 0.6 + j * 0.12);
  bursts.forEach((tt, j) => { const fin = tt > last + 0.5; extra.burst({ t: tt, n: fin ? 260 : 150, at: [R.range(-24, 24), R.range(fin ? 9 : 14, fin ? 18 : 22), R.range(-30, -20)], speed: [fin ? 4 : 3, fin ? 7 : 5.5], life: [1.0, 1.8], size: [0.12, 0.22], colors: [R.pick(['#ff4f7a', '#ffd34d', '#4fd8ff', '#9a6bff', '#5aff9a']), '#ffffff'], k: 2.6, R }); });
  trail.done(); extra.done(); S.add(trail.points, extra.points);
  const extraR = new THREE.Points(extra.geo, extra.mat); extraR.frustumCulled = false; extraR.renderOrder = 1; reflect.add(extraR);
  const wow = label('哇～', { w: 512, h: 256, bg: '#ffffff', radius: 120, fg: '#ff4f9a', font: ZH_FONT, size: 150, width: 1.3, emit: 1.1 });
  S.add(wow);
  const hny = V === 2 ? label('HAPPY NEW YEAR', { w: 1024, h: 220, fg: '#fff3c0', stroke: '#c87a00', sw: 18, glow: '#ffcf4a', width: 13, emit: 1.6 }) : null;
  if (hny) { hny.position.set(0, 15.5, -16); S.add(hny); }
  const flashL = new THREE.PointLight('#ffd9a0', 0, 80, 1); S.add(flashL);
  const cam = cam0(), keys = [];
  shot(keys, 0, 2.2, [-6, 2.0, 12], [0, 5, -20], [-2, 2.6, 10], [0, 7, -20], 44, 42, 'out');
  const f0 = times[0] - 1.4;
  if (f0 - 2.2 > 0.8) shot(keys, 2.2, f0, [5, 2.2, 9], [0, 3, -30], [3, 2.6, 8], [0, 5, -30], 40, 40);
  shells.forEach((s2, i) => {
    const T0 = s2.T0, nx = i < k - 1 ? times[i + 1] - 1.4 : last + 0.5;
    shot(keys, T0 - 1.4, T0 - 0.35, [s2.C.x * 0.4, 1.9, 8], [s2.C.x, 4, -12], [s2.C.x * 0.5, 1.6, 7], [s2.C.x, s2.C.y - 1, -12], 46, 44);
    shot(keys, T0 - 0.35, nx, [s2.C.x * 0.8, s2.C.y - 1.6, 0.5], [s2.C.x, s2.C.y - 0.2, -12], [s2.C.x * 0.9, s2.C.y - 1.2, -2.0], [s2.C.x, s2.C.y - 0.1, -12], 46, 44, 'out');
  });
  shot(keys, last + 0.5, dur + 0.5, [0, 2.0, 11], [0, 9, -16], [0, 1.6, 13], [0, 10, -16], 50, 54);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake * 0.5, hand: 0.04 });
      shells.forEach(s2 => { s2.m.uniforms.uT.value = t; });
      trail.update(t); extra.update(t); lanterns.update(t); snow?.update(t);
      if (hny) { const hu = ease.outBack(seg(t, last + 0.7, last + 1.2), 2); hny.visible = t > last + 0.7; hny.scale.setScalar(Math.max(0.01, hu)); }
      const hype = Math.max(...times.map(h => bell(seg(t, h, h + 1.2))), t > last + 0.6 ? 1 : 0);
      cdat.forEach((c, i) => { const j = Math.max(0, Math.sin(t * 8 + c.ph)) * 0.18 * hype; crowd.set(i, c.x, c.y - 0.42 + j, 4.2, Math.PI, 1.45); }); crowd.done();
      FAM.forEach(({ A, ry, i }) => {
        const c = hype, up = 1 - c, p = i === 1 && t < 2.4 ? 1 - smooth(seg(t, 2.0, 2.4)) : 0;
        A.blend([['LookUp', t + i * 0.7, up * (1 - p)], [A.clips.includes('Cheer') ? 'Cheer' : 'Clap', t + i * 0.3, c * (1 - p)], ['Wave', t, p]]);
        A.root.rotation.y = ry + 0.12 * Math.sin(t * 0.8 + i * 2);
      });
      let fl = 0, fc = shells[0].C;
      shells.forEach(s2 => { const b = bell(seg(t, s2.T0 - 0.45, s2.T0 + 0.4)); if (b > fl) { fl = b; fc = s2.C; } });
      flashL.position.copy(fc); flashL.intensity = 300 * fl + (t > last + 0.6 ? 150 * (0.5 + 0.5 * Math.sin(t * 13)) : 0);
      const wi = t > last + 0.8;
      wow.visible = wi; wow.position.set(-3.2, 2.6 + 0.1 * Math.sin(t * 4), 5.0); wow.scale.setScalar(ease.outBack(seg(t, last + 0.8, last + 1.1), 2.5)); wow.quaternion.copy(cam.quaternion);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 1.5, thr: 1.1, exposure: 1.0, vignette: 0.55, grain: 0.04 };
    }
  };
}

export const SCENES = { stick, dice, scratch, rocket, firework };
