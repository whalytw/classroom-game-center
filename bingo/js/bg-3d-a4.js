/* 賓果連線 — 3D 開獎動畫（四）：披薩師傅、外星飛碟、跳水選手、章魚舉牌、武俠劍客 */
import { THREE } from './bg-3d.js?v=bg18';
import {
  clamp, lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, label, ball, halo, Particles, Confetti, Debris, sky, stars, ground, lights, spot, beamCone,
  shockRing, track, cutFx, eyes, NUM_FONT, ZH_FONT
} from './bg-3d-kit.js?v=bg18';
import { makeActor, plant, bakeParts, clipOf } from './bg-3d-models.js?v=bg18';
import { hold, sword as makeSword } from './bg-3d-cast.js?v=bg18';
import { makeWhale } from './bg-3d-a3.js?v=bg18';
import { human, crowd as makeCrowd, barn as makeBarn, hayBale, grassGeo, leafMat, Tube } from './bg-3d-parts.js?v=bg18';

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
const shadowAll = g => g.traverse(o => { if (o.isMesh) o.castShadow = true; });
const lead = (times, k, want) => (k > 1 ? Math.min(want, times[1] - times[0] - 0.05) : want);
const peak = (t, times, a, b) => Math.max(0, ...times.map(h => bell(seg(t, h + a, h + b))));

/* ======================================================================
   16. 披薩師傅：窯烤披薩店 → 師傅把麵皮甩上天旋轉 → 落在木盤上變成寫著號碼的披薩 → 最後一片糊在師傅臉上
   ====================================================================== */
function pizzaTex(n, hawaii) {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#d99a4a'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    g.fillStyle = '#c0302a'; g.beginPath(); g.arc(c, c, c * 0.84, 0, 7); g.fill();
    if (hawaii) {
      // 夏威夷：起司＋火腿片＋鳳梨塊
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,${215 + Math.random() * 30},${110 + Math.random() * 50},.92)`; g.beginPath(); g.ellipse(c + (Math.random() - 0.5) * c * 1.3, c + (Math.random() - 0.5) * c * 1.3, 24 + Math.random() * 40, 18 + Math.random() * 30, Math.random() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = c * (i % 2 ? 0.45 : 0.68); g.save(); g.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); g.rotate(a); g.fillStyle = '#ff9aa8'; g.fillRect(-24, -20, 48, 40); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-24, -20, 48, 8); g.restore(); }
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2, r = c * (0.3 + 0.4 * Math.random()); g.save(); g.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); g.rotate(Math.random() * 3); g.fillStyle = '#ffd83a'; g.beginPath(); g.moveTo(-16, 12); g.lineTo(16, 12); g.lineTo(0, -16); g.closePath(); g.fill(); g.restore(); }
      g.font = `900 ${n > 99 ? 170 : 220}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 22; g.strokeStyle = '#fff6d8'; g.strokeText(String(n), c, c + 10); g.fillStyle = '#7a1010'; g.fillText(String(n), c, c + 10);
      return;
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,${210 + Math.random() * 30},${90 + Math.random() * 50},.9)`; g.beginPath(); g.ellipse(c + (Math.random() - 0.5) * c * 1.3, c + (Math.random() - 0.5) * c * 1.3, 20 + Math.random() * 40, 15 + Math.random() * 30, Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = c * 0.62; g.fillStyle = '#9a1a1a'; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 26, 0, 7); g.fill(); g.fillStyle = 'rgba(255,200,180,.3)'; g.beginPath(); g.arc(c + Math.cos(a) * r - 6, c + Math.sin(a) * r - 6, 8, 0, 7); g.fill(); }
    for (let i = 0; i < 14; i++) { g.fillStyle = '#2f8a2f'; g.beginPath(); g.ellipse(c + (Math.random() - 0.5) * c * 1.2, c + (Math.random() - 0.5) * c * 1.2, 10, 5, Math.random() * 3, 0, 7); g.fill(); }
    g.font = `900 ${n > 99 ? 170 : 220}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 22; g.strokeStyle = '#fff6d8'; g.strokeText(String(n), c, c + 10); g.fillStyle = '#7a1010'; g.fillText(String(n), c, c + 10);
  });
}
/* 演出變化：0 窯烤披薩、1 夏威夷披薩（藍綠磁磚、花襯衫師傅、鳳梨火腿、Aloha!）、2 熊貓師傅（熊貓戴廚師帽甩麵皮，最後一片糊在熊貓臉上） */
function pizza(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'pizza'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  S.background = new THREE.Color('#2a1a12'); S.fog = new THREE.Fog('#2a1a12', 9, 22);
  const tiles = canvasTex(512, 512, (g, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#f2ead8' : V === 1 ? '#2aa8a0' : '#b0302a'; g.fillRect(i * w / 8, j * w / 8, w / 8, w / 8); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(5, 5);
  const fl = mesh(new THREE.PlaneGeometry(16, 16), mat('#ffffff', { map: tiles, r: 0.3, cc: 0.8 }), 0, 0, 0, S); fl.rotation.x = -Math.PI / 2;
  const brick = canvasTex(512, 512, (g, w) => { g.fillStyle = '#6a3424'; g.fillRect(0, 0, w, w); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { g.fillStyle = `hsl(${12 + Math.random() * 10}, 55%, ${34 + Math.random() * 12}%)`; g.fillRect(c * 64 + (r % 2) * 32 + 3, r * 32 + 3, 58, 26); } });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(4, 2);
  mesh(new THREE.PlaneGeometry(14, 6), mat('#ffffff', { map: brick, r: 0.8 }), 0, 3, -3, S, false);
  lights(S, { key: '#ffe2c0', keyI: 1.6, keyPos: [3, 7, 5], rim: '#ff9a50', rimI: 1.0, hemiSky: '#ffd8b0', hemiGround: '#3a2010', hemiI: 0.5, size: 5 });
  S.userData.envI = 0.45;
  // 窯
  const oven = group(S, 3.2, 0, -2.2);
  mesh(rbox(2.6, 1.0, 2.0, 0.08), mat('#8a8a8a', { r: 0.8 }), 0, 0.5, 0, oven);
  const dome = mesh(new THREE.SphereGeometry(1.2, 32, 16, 0, TAU, 0, Math.PI / 2), mat('#ffffff', { map: brick, r: 0.8 }), 0, 1.0, 0, oven);
  mesh(new THREE.CircleGeometry(0.55, 32, 0, Math.PI), glow('#ff8a2a', 2.2), 0, 1.0, 1.19, oven, false);
  const ovenL = new THREE.PointLight('#ff8a3a', 8, 7, 1.5); ovenL.position.set(3.2, 1.5, -0.6); S.add(ovenL);
  const flames = new Particles(600, { shape: 'glow', gravity: [0, 1.2, 0], drag: 0.8, fadeOut: 0.4 });
  for (let i = 0; i < 600; i++) flames.add([3.2 + R.range(-0.4, 0.4), 1.05, -1.2 + R.range(-0.2, 0.1)], [R.range(-0.1, 0.1), R.range(0.3, 0.8), R.range(0, 0.15)], -1 + i * (dur + 1) / 600, R.range(0.5, 0.9), R.range(0.08, 0.18), R.pick(['#ff6a1a', '#ffb03a', '#ffe07a']), 2.2);
  flames.done(); S.add(flames.points);
  // 檯面
  const CY = 1.0, counterZ = 0.55;
  const wood = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#b07a4a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,50,20,${Math.random() * 0.3})`; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.lineTo(w, y + Math.random() * 6 - 3); g.stroke(); } });
  mesh(rbox(6.4, 0.1, 1.1, 0.03), mat('#ffffff', { map: wood, r: 0.4, cc: 0.6 }), 0, CY - 0.05, counterZ, S);
  mesh(rbox(6.2, CY - 0.1, 1.0, 0.03), mat('#3a6a4a', { r: 0.5, cc: 0.5 }), 0, (CY - 0.1) / 2, counterZ, S);
  for (let i = 0; i < 6; i++) mesh(rbox(0.8, 0.12, 0.05, 0.02), mat('#f2ead8'), -2.6 + i * 1.04, CY * 0.55, counterZ + 0.51, S);
  // 師傅
  const PD = V === 2, PA = makeActor(['chef', 'chefw', 'panda'][V], { height: [2.12, 2.06, 1.95][V] });
  const chef = PA ? (() => { const g = new THREE.Group(); g.add(PA.root); const torso = group(g, 0, 0.62, 0), head = group(torso, 0, 1.08, 0), arms = [group(torso), group(torso)]; return { g, torso, head, arms, A: PA }; })()
    : human({ suit: V === 1 ? '#ffd34d' : '#ffffff', pants: '#3a3a44', mouth: false, sleeve: V === 1 ? 'short' : '' });
  chef.g.position.set(0, 0, -0.55); S.add(chef.g);
  const faceY = PA ? [1.63, 1.6, 1.5][V] : 1.64, faceZ = PA ? [0.24, 0.24, 0.36][V] : 0.26;   // 最後一片麵皮糊上的位置（臉的高度、離身體中心多遠）
  const toque = group(PA && !PD ? new THREE.Group() : chef.head, 0, PA ? 0.12 : 0.2, 0); mesh(cyl(0.232, 0.24, 0.2, 32), mat('#ffffff', { r: 0.7 }), 0, 0.05, 0, toque); const puff = group(toque, 0, 0.27, 0), pfM = mat('#ffffff', { r: 0.85, sheen: '#ffffff' }); mesh(sphere(0.25, 28, 18), pfM, 0, 0.03, 0, puff).scale.set(1, 0.75, 1); for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; mesh(sphere(0.115, 18, 12), pfM, Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205, puff).scale.set(1, 1.05, 1); }
  if (!PA) {
    for (const s of [-1, 1]) { const m = mesh(capsule(0.03, 0.12, 4, 8), mat('#3a2010', { r: 0.6 }), s * 0.058, -0.072, 0.228, chef.head); m.rotation.z = s * 1.2; }
    // 圍裙包著身體、口袋、背後綁帶；鈕扣
    const apM = mat(V === 1 ? '#2aa8a0' : '#d02a2a', { r: 0.7, side: THREE.DoubleSide }), wrap = (rt, rb, h, y, a) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, 28, 1, true, -a, a * 2), apM, 0, y, 0, chef.torso); m.scale.z = 0.84; return m; };
    wrap(0.262, 0.236, 0.34, 0.36, 0.72); wrap(0.236, 0.29, 0.46, -0.04, 1.25); mesh(new THREE.TorusGeometry(0.232, 0.018, 8, 36), mat('#ffffff', { r: 0.7 }), 0, 0.19, 0, chef.torso).rotation.x = Math.PI / 2;
    mesh(rbox(0.2, 0.13, 0.02, 0.008), mat(V === 1 ? '#23908a' : '#b02222', { r: 0.7 }), 0, -0.04, 0.236, chef.torso);
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) mesh(sphere(0.016, 10, 8), mat('#e8e4da', { r: 0.4 }), s * 0.05, 0.6 + j * 0.08, 0.212 - j * 0.02, chef.torso);
    const scarf = mesh(new THREE.TorusGeometry(V === 1 ? 0.17 : 0.11, V === 1 ? 0.055 : 0.042, 10, 28), mat(V === 1 ? '#ff4fa8' : '#2a8a3a', { r: 0.6 }), 0, V === 1 ? 0.77 : 0.8, 0, chef.torso); scarf.rotation.x = Math.PI / 2;
    if (V === 1) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; mesh(sphere(0.045, 10, 8), mat(['#ffe14a', '#ffffff', '#ff8ad8'][i % 3], { r: 0.6 }), Math.cos(a) * 0.17, 0.81, Math.sin(a) * 0.17, chef.torso); }
  }
  shadowAll(chef.g);
  // 麵皮與披薩
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.15, 5.4 / k);
  const doughM = mat('#f2dcae', { r: 0.8, sheen: '#fff' });
  const items = nums.map((n, i) => {
    const d = mesh(cyl(0.42, 0.42, 0.04, 40), doughM, 0, 0, 0, S);
    const p = group(S); mesh(cyl(0.48, 0.48, 0.03, 40), mat('#b0844e', { r: 0.6 }), 0, 0, 0, p);
    const top = mesh(new THREE.CircleGeometry(0.45, 48), mat('#ffffff', { map: pizzaTex(n, V === 1), r: 0.55, cc: 0.3 }), 0, 0.058, 0, p); top.rotation.x = -Math.PI / 2;
    mesh(cyl(0.45, 0.43, 0.05, 48, true), mat('#d99a4a', { r: 0.6 }), 0, 0.03, 0, p);
    const crust = mesh(new THREE.TorusGeometry(0.44, 0.035, 10, 48), mat('#d99a4a', { r: 0.6 }), 0, 0.058, 0, p); crust.rotation.x = Math.PI / 2;
    p.position.set(slotX(i), CY + 0.02, counterZ + 0.05);
    const pl = mesh(cyl(0.55, 0.55, 0.02, 40), mat('#ffffff', { r: 0.2, cc: 1 }), slotX(i), CY + 0.01, counterZ + 0.05, S);
    return { d, p, x: slotX(i), T0: times[i] };
  });
  const face = mesh(cyl(0.42, 0.42, 0.04, 40), doughM, 0, 0, 0, S);
  const flour = new Particles(1600, { shape: 'smoke', add: false, drag: 2, grow: 2, opacity: 0.35 });
  const sp = new Particles(800, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  const steam = new Particles(400, { shape: 'smoke', add: false, drag: 0.5, grow: 3, gravity: [0, 0.4, 0], opacity: 0.15 });
  items.forEach(it => {
    flour.burst({ t: it.T0 - 1.45, n: 60, at: [0, 2.0, -0.1], r: 0.2, speed: [0.3, 1.2], life: [0.6, 1.2], size: [0.1, 0.25], colors: ['#fff8ea'], k: 1, R });
    flour.burst({ t: it.T0 - 0.05, n: 40, at: [it.x, CY + 0.1, counterZ + 0.05], r: 0.4, flatY: 0.1, dir: [0, 0.3, 0], cone: 1.5, speed: [0.8, 1.8], life: [0.4, 0.8], size: [0.08, 0.16], colors: ['#fff8ea'], k: 1, R });
    sp.burst({ t: it.T0, n: 90, at: [it.x, CY + 0.3, counterZ + 0.05], r: 0.3, speed: [1, 3], life: [0.5, 1.1], size: [0.03, 0.08], colors: ['#fff1a8', '#ffffff', '#ff8a5a'], k: 3, R });
    for (let j = 0; j < 40; j++) steam.add([it.x + R.range(-0.3, 0.3), CY + 0.1, counterZ + R.range(-0.25, 0.3)], [0, R.range(0.2, 0.4), 0], it.T0 + 0.2 + R() * (dur - it.T0), R.range(1.5, 2.5), R.range(0.15, 0.3), '#ffffff', 1);
  });
  const splatT = last + 1.05;
  flour.burst({ t: splatT, n: 70, at: [0, faceY, -0.55 + faceZ + 0.06], r: 0.2, speed: [0.8, 2.0], life: [0.5, 1.0], size: [0.08, 0.18], colors: ['#fff8ea'], k: 1, R });
  flour.done(); sp.done(); steam.done(); S.add(flour.points, sp.points, steam.points);
  const bravo = label(['Mamma mia!', 'Aloha!', '嗷嗚～！'][V], { w: 1024, h: 260, bg: '#ffffff', border: V === 1 ? '#ff4fa8' : '#d02a2a', bw: 16, radius: 130, fg: V === 1 ? '#2aa8a0' : '#2a8a3a', size: 140, width: 1.6, emit: 1.05, font: V === 2 ? ZH_FONT : undefined }); S.add(bravo);
  const toss = (it, t) => { // 回傳 [位置, 是否在空中]
    const a = it.T0 - 1.45, b = it.T0 - 0.05, u = seg(t, a, b);
    return V3(lerp(0, it.x, u), lerp(2.05, CY + 0.06, u) + 4 * 2.0 * u * (1 - u) + (1 - u) * 0, lerp(0.22, counterZ + 0.05, u));
  };
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.6);
  shot(keys, 0, 2.0, [-3.2, 2.0, 5.5], [0.5, 1.5, -0.8], [-1.4, 1.8, 4.2], [0, 1.6, -0.5], 40, 38, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.0 > 0.6) shot(keys, 2.0, f0, [0.8, 2.0, 1.8], [0, 1.9, -0.55], [0.6, 2.0, 1.5], [0, 1.95, -0.55], 36, 34);
  items.forEach((it, i) => {
    const T0 = it.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.25;
    shot(keys, T0 - L, T0 - 0.45, [0, 1.3, 2.6], [0, 2.4, -0.3], [it.x * 0.4, 1.6, 3.2], [it.x * 0.5, 3.2, 0], 44, 48, 'out');
    shot(keys, T0 - 0.45, nx, [it.x, CY + 1.25, counterZ + 1.35], [it.x, CY + 0.1, counterZ], [it.x + 0.1, CY + 1.05, counterZ + 1.15], [it.x, CY, counterZ], 40, 38, 'out');
  });
  shot(keys, last + 0.25, dur + 0.5, [0.2, 1.9, 2.6], [0, 2.0, -0.5], [0.1, 1.75, 1.7], [0, 1.68, -0.5], 40, 34, 'inOut');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.025 });
      // 甩麵皮：手臂舉起
      const up = Math.max(peak(t, times, -1.75, -1.3), bell(seg(t, last + 0.0, last + 0.5)));
      chef.arms.forEach((a, j) => { a.rotation.x = -2.6 * up - 0.4 * peak(t, times, -2.1, -1.7); a.rotation.z = (j ? 1 : -1) * (0.12 + 0.3 * up); });
      chef.torso.rotation.x = -0.1 * up;
      items.forEach(it => {
        const a = it.T0 - 1.75, b = it.T0 - 0.05;
        it.d.visible = t >= a && t < b + 0.02; it.p.visible = t >= b;
        if (it.d.visible) {
          if (t < it.T0 - 1.45) { it.d.position.set(0, 1.78 + 0.27 * seg(t, a, it.T0 - 1.45), 0.22); it.d.rotation.set(0, t * 8, 0); }
          else { it.d.position.copy(toss(it, t)); it.d.rotation.set(0.35 * Math.sin(t * 3), t * 18, 0.25 * Math.cos(t * 4)); }
          it.d.scale.set(1 + 0.25 * seg(t, it.T0 - 1.45, it.T0 - 0.8), 1, 1 + 0.25 * seg(t, it.T0 - 1.45, it.T0 - 0.8));
        }
        const land = seg(t, b, b + 0.3);
        it.p.scale.set(1 + 0.15 * bell(land), 1 - 0.4 * bell(land), 1 + 0.15 * bell(land));
      });
      // 最後一片：往上甩，掉在師傅臉上
      const fa = last + 0.25, fb = splatT;
      face.visible = t >= fa;
      if (t < fb) { const u = seg(t, fa, fb); face.position.set(0.0, lerp(2.05, faceY, u) + 3.2 * 4 * u * (1 - u), lerp(0.3, -0.55 + faceZ, ease.in(u))); face.rotation.set(lerp(0, Math.PI / 2, ease.in(u)), t * 14 * (1 - u), 0); face.scale.set(1.1, 1, 1.1); }
      else {
        const d = seg(t, fb, fb + 1.2), sm = PA && !PD ? 0.55 : 1;   // 廚師的臉比較小，麵皮也小一點
        face.position.set(0, faceY - 0.08 * d, -0.55 + faceZ); face.rotation.set(Math.PI / 2, 0, 0); face.scale.set(sm * (1.15 + 0.08 * bell(seg(t, fb, fb + 0.25))), 1, sm * (1.25 + 0.25 * d));
        if (sm < 1) { const off = ease.in(seg(t, fb + 0.6, fb + 1.05)); const hd = PA.model.getObjectByName('Head'); if (hd) { chef.g.updateMatrixWorld(true); const q = hd.localToWorld(V3(0, 0, 0)); face.position.set(q.x, q.y + 0.02 - 1.1 * off, q.z + faceZ + 0.05 + 0.3 * off); } face.rotation.x = Math.PI / 2 + 1.2 * off; }
      }
      chef.head.rotation.x = -0.25 * bell(seg(t, fb, fb + 0.4));
      if (PA && !PD) {
        // 男女廚師：托麵皮→往上拋→看它落下；最後一片糊臉後仰，再笑著攤手
        const nx = times.find(q => t < q - 0.35), t0 = nx === undefined ? last + 0.25 - 0.5 : nx - 1.95;
        if (t > fb + 1.15) PA.blend([['Hit', t - fb, 1 - smooth(seg(t, fb + 1.15, fb + 1.5)), false], ['Cheer', t - fb - 1.15, smooth(seg(t, fb + 1.15, fb + 1.5))]]);
        else if (t > fb) PA.pose('Hit', t - fb, false);
        else { const w = smooth(seg(t, t0 - 0.2, t0)) * (1 - smooth(seg(t, t0 + 1.35, t0 + 1.6))); PA.blend([['Idle', t, 1 - w], ['Toss', t - t0, w, false]]); }
      } else if (PA) {
        // 熊貓師傅：甩麵皮用翻鍋動作，被麵皮糊臉後搖頭
        if (t > fb + 0.7) PA.pose('No', t - fb - 0.7);
        else if (t > fb) PA.pose('HitReact', (t - fb) * 1.2, false);
        else if (up > 0.15) PA.pose('Pan_Loop', t * 1.4);
        else PA.pose('Idle_Holding', t);
      }
      const bu = ease.outBack(seg(t, fb + 0.3, fb + 0.6), 2.4);
      bravo.visible = t > fb + 0.3; bravo.position.set(0.42, 2.3, -0.2); bravo.scale.setScalar(Math.max(0.01, bu)); bravo.quaternion.copy(cam.quaternion);
      ovenL.intensity = 7 + 2 * Math.sin(t * 13) + 1.5 * Math.sin(t * 7.3);
      flames.update(t); flour.update(t); sp.update(t); steam.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.8, exposure: 1.0, vignette: 0.6, sat: 1.12, tint: [1.04, 1.0, 0.94] };
    }
  };
}

/* ======================================================================
   17. 外星飛碟：月夜農場 → 飛碟用牽引光束把號碼球一顆顆放下 → 最後順手把乳牛吸走（哞～）
   ====================================================================== */
function makeCow() {
  // CC0 乳牛模型（面向 +x）；沒有就用程式產生的
  const A = makeActor('holstein', { length: 1.65, yaw: Math.PI / 2 });
  if (A) { const g = new THREE.Group(); g.add(A.root); return { g, head: group(g, 0.75, 1.1, 0), legs: [0, 1, 2, 3].map(() => group(g)), A }; }
  const g = new THREE.Group();
  const spots = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 30 + Math.random() * 40, 20 + Math.random() * 30, Math.random() * 3, 0, 7); c.fill(); } });
  const hide = mat('#ffffff', { map: spots, r: 0.7 }), pink = mat('#ffb0b8', { r: 0.6 });
  mesh(rbox(1.2, 0.62, 0.62, 0.22), hide, 0, 0.85, 0, g);
  const head = group(g, 0.72, 1.1, 0);
  mesh(rbox(0.42, 0.4, 0.38, 0.14), hide, 0, 0, 0, head);
  mesh(rbox(0.2, 0.24, 0.34, 0.08), pink, 0.22, -0.08, 0, head);
  for (const s of [-1, 1]) { mesh(new THREE.ConeGeometry(0.04, 0.16, 8), mat('#f2e6c8'), 0, 0.26, s * 0.14, head); mesh(sphere(0.07, 10, 8), hide, -0.05, 0.12, s * 0.24, head).scale.set(0.6, 0.4, 1.2); }
  const ey = group(head, 0.2, 0.08, 0); ey.rotation.y = Math.PI / 2; eyes(ey, { r: 0.05, gap: 0.1, z: 0.02 });
  const legs = [[0.42, 0.2], [0.42, -0.2], [-0.42, 0.2], [-0.42, -0.2]].map(([x, z]) => { const l = group(g, x, 0.6, z); mesh(cyl(0.07, 0.07, 0.55, 12), hide, 0, -0.28, 0, l); mesh(cyl(0.075, 0.075, 0.08, 12), mat('#2a2a2a'), 0, -0.56, 0, l); return l; });
  mesh(sphere(0.12, 14, 10), pink, -0.05, 0.52, 0, g).scale.set(1.2, 0.6, 1);
  shadowAll(g);
  return { g, head, legs };
}
/* 演出變化：0 月夜農場（吸走乳牛）、1 外星人跳舞（最後外星人自己被光束送到地上跳舞）、2 黃昏農場（吸走一隻母雞） */
function ufo(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'ufo'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  if (V === 2) sky(S, { top: '#1a1a4a', mid: '#a04a6a', bot: '#ffa24a', sun: [-0.5, 0.06, -0.8], sunCol: '#ffcf8a' });
  else sky(S, { top: '#030616', mid: '#0c1a3a', bot: '#2a3a5a', sun: [-0.5, 0.35, -0.8], sunCol: '#000000' });
  if (V !== 2) stars(S, 1500, R);
  S.fog = new THREE.Fog(V === 2 ? '#6a3a4a' : '#0c1a30', 18, 70);
  ground(S, '#1e3a1e', { rough: 0.95, r: 80 });
  lights(S, { key: '#9ab8ff', keyI: 0.9, keyPos: [-8, 12, -6], rim: '#6a8aff', rimI: 0.8, hemiSky: '#3a4a8a', hemiGround: '#0a140a', hemiI: 0.45, size: 9 });
  S.userData.envI = 0.3;
  if (V === 2) S.children.filter(o => o.isHemisphereLight || o.isDirectionalLight).forEach(o => { if (o.isDirectionalLight) o.color.set('#ffb07a'); else { o.color.set('#ffb8a0'); o.intensity *= 1.6; } });
  const moon = mesh(sphere(3, 32, 20), glow('#fff6d8', 1.6, { fog: false }), -26, V === 2 ? 38 : 22, -70, S, false); const mh = halo('#cfe0ff', 24, 0.6); mh.position.copy(moon.position); S.add(mh);
  // 穀倉、圍籬、乾草
  const barn = makeBarn(S, -6.5, -6, { lit: true }), winL = barn.children.find(o => o.material?.isMeshBasicMaterial);
  const fence = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), mat('#8a6a4a', { r: 0.9 }), 40), m4 = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) fence.setMatrixAt(i, m4.makeTranslation(-12 + i * 0.6, 0.45, -3.2));
  S.add(fence);
  mesh(rbox(24, 0.08, 0.06, 0.02), mat('#8a6a4a', { r: 0.9 }), 0, 0.75, -3.2, S); mesh(rbox(24, 0.08, 0.06, 0.02), mat('#8a6a4a', { r: 0.9 }), 0, 0.4, -3.2, S);
  for (const [x, z] of [[4, -5], [5.4, -4.6], [6.5, -6.5], [-3, -8]]) hayBale(S, x, z, 0.6, 1.0, x * 0.3);
  // 圍籬後面的玉米田
  for (let i = 0; i < 27; i++) { const c = i % 9, r = Math.floor(i / 9); plant(S, 'corn', 1.95 + 0.14 * ((i * 7) % 4), -3.2 + c * 0.86 + 0.3 * (r % 2), 0, -4.1 - r * 0.95, i * 2.4); }
  const grass = new THREE.InstancedMesh(grassGeo(['#2f5a2a', '#3a6a30', '#264c24']), leafMat(), 400);
  for (let i = 0; i < 400; i++) grass.setMatrixAt(i, m4.compose(V3(R.range(-10, 10), 0, R.range(-2.5, 6)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * TAU, 0)), V3(0.42, R.range(0.25, 0.5), 0.42)));
  S.add(grass);
  // 螢火蟲
  const flies = new Particles(80, { shape: 'glow', fadeIn: 0, fadeOut: 1 });
  for (let i = 0; i < 80; i++) flies.add([R.range(-8, 8), R.range(0.3, 2), R.range(-4, 3)], [R.range(-0.1, 0.1), R.range(-0.03, 0.03), R.range(-0.1, 0.1)], -1, 99, R.range(0.04, 0.08), '#d8ff7a', 2);
  flies.done(); S.add(flies.points);
  // 乳牛
  const cows = [[3.2, 0.6, -0.8], [-2.8, -1.4, 0.4], [5.5, -2.0, 2.6]].map(([x, z, ry]) => { const c = makeCow(); c.g.position.set(x, 0, z); c.g.rotation.y = ry; S.add(c.g); return c; });
  // 黃昏版：被吸走的是一隻母雞（模型沒載入就還是吸乳牛）
  const HEN = V === 2 ? makeActor('hen', { height: 0.95 }) || makeActor('chicken', { height: 0.8 }) : null;
  if (HEN) { cows[0].g.position.x = 4.6; const g = new THREE.Group(); g.add(HEN.root); g.position.set(2.6, 0, 0.9); g.rotation.y = -0.5; S.add(g); }
  const star = HEN ? { g: HEN.root.parent, head: group(HEN.root.parent, 0, 0.6, 0), legs: [], A: HEN, hen: true } : cows[0];
  // 跳舞版：地上的外星人（光束送下來）
  const AL2 = V === 1 ? makeActor('greyalien', { height: 1.35 }) || makeActor('alien', { height: 1.1 }) : null;
  if (AL2) { AL2.root.visible = false; S.add(AL2.root); }
  // 農夫：抬頭看飛碟，看到有東西被吸走（或外星人下來）嚇一跳
  const FM = makeActor('farmer', { height: 1.78 }), FP = AL2 ? [4.9, 0.3] : HEN ? [0.9, -0.5] : [1.2, -0.7];
  if (FM) { FM.root.position.set(FP[0], 0, FP[1]); S.add(FM.root); }
  // 飛碟
  const U = group(S), hull = metal('#c8d0dc', 0.2);
  mesh(lathe([[0.01, -0.25], [0.9, -0.2], [1.75, 0.02], [1.8, 0.1], [1.6, 0.22], [0.8, 0.38], [0.01, 0.4]], 64), hull, 0, 0, 0, U);
  mesh(new THREE.TorusGeometry(1.78, 0.05, 10, 64), metal('#8a94a8', 0.25), 0, 0.08, 0, U).rotation.x = Math.PI / 2;
  // 艙殼：放射狀接縫、一圈舷窗、天線、底部導流環
  const seam = new THREE.InstancedMesh(rbox(0.82, 0.012, 0.018, 0.004), metal('#7a8498', 0.3), 24), hm = new THREE.Matrix4(), hq = new THREE.Quaternion(), he = new THREE.Euler();
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; hq.setFromEuler(he.set(0, -a, -0.198, 'YXZ')); seam.setMatrixAt(i, hm.compose(V3(Math.cos(a) * 1.2, 0.305, Math.sin(a) * 1.2), hq, V3(1, 1, 1))); } U.add(seam);
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, w = group(U, Math.cos(a) * 1.18, 0.315, Math.sin(a) * 1.18); w.rotation.set(0, -a, -0.198, 'YXZ'); mesh(cyl(0.105, 0.115, 0.03, 20), metal('#9aa4b8', 0.25), 0, 0, 0, w); mesh(cyl(0.075, 0.075, 0.034, 20), glow('#8af0ff', 1.6), 0, 0.002, 0, w, false); }
  mesh(new THREE.TorusGeometry(0.76, 0.045, 12, 56), metal('#8a94a8', 0.25), 0, 0.385, 0, U).rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(0.66, 0.04, 10, 48), metal('#6a7488', 0.3), 0, -0.235, 0, U).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; mesh(sphere(0.12, 18, 12), metal('#8a94a8', 0.3), Math.cos(a) * 1.1, -0.17, Math.sin(a) * 1.1, U).scale.y = 0.55; }
  mesh(cyl(0.012, 0.018, 0.3, 8), metal('#c8d0dc', 0.2), 0, 1.24, 0, U); mesh(sphere(0.045, 12, 8), glow('#ff5a4a', 3), 0, 1.41, 0, U, false);
  const dome = mesh(new THREE.SphereGeometry(0.75, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#9ff2ff', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false }), 0, 0.36, 0, U, false);
  const alien = group(U, 0, 0.42, 0);
  const GA = makeActor('greyalien', { height: 0.78 }), AL = GA || makeActor('alien', { height: 0.62 });   // CC0 外星人模型；沒有就用下面程式產生的
  if (AL) { AL.root.position.y = GA ? -0.26 : -0.12; alien.add(AL.root); }
  if (!AL) { mesh(sphere(0.3, 24, 16), mat('#7aff8a', { r: 0.35, cc: 0.8 }), 0, 0.2, 0, alien).scale.set(1, 1.2, 1); mesh(capsule(0.15, 0.2, 6, 10), mat('#7aff8a', { r: 0.4 }), 0, -0.1, 0, alien);
  for (const s of [-1, 1]) { const e = mesh(sphere(0.1, 16, 12), mat('#050505', { r: 0.05, cc: 1 }), s * 0.12, 0.24, 0.24, alien); e.scale.set(1, 1.4, 0.6); e.rotation.z = s * 0.4; const an = mesh(cyl(0.012, 0.012, 0.25, 6), mat('#7aff8a'), s * 0.12, 0.6, 0, alien); an.rotation.z = -s * 0.3; mesh(sphere(0.045, 10, 8), glow('#ffef5a', 3), s * 0.17, 0.72, 0, alien, false); } }
  const bulbs = Array.from({ length: 16 }, (_, i) => mesh(sphere(0.07, 10, 8), glow('#ffffff', 3), Math.cos(i / 16 * TAU) * 1.55, 0.05, Math.sin(i / 16 * TAU) * 1.55, U, false));
  const under = mesh(new THREE.CircleGeometry(0.6, 32), glow('#6affd0', 2), 0, -0.26, 0, U, false); under.rotation.x = Math.PI / 2;
  const uL = new THREE.PointLight('#6affd0', 0, 12, 1.4); uL.position.set(0, -1, 0); U.add(uL);
  shadowAll(U);
  const beam = beamCone('#6affd0', 0.55, 1.5, 1, 0.9); S.add(beam);
  const beamDust = new Particles(1200, { shape: 'glow', drag: 0, fadeIn: 0.2, fadeOut: 0.6 });
  S.add(beamDust.points);
  // 號碼球
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.3, 6 / k);
  const balls = nums.map((n, i) => { const b = ball(n, 0.32); S.add(b); const ring = shockRing('#6affd0', 1.6); ring.rotation.x = -Math.PI / 2; ring.position.set(slotX(i), 0.04, 1.6); S.add(ring); return { b, ring, x: slotX(i), T0: times[i] }; });
  const UFOY = 5.6;
  const uPos = t => {
    let x = -14, y = 9, z = -6;
    const arr = u2 => { x = lerp(-14, slotX(0), u2); y = lerp(9, UFOY, u2); z = lerp(-6, 1.6, u2); };
    arr(ease.out(seg(t, 0.3, 2.2)));
    balls.forEach((o, i) => { const a = o.T0 - 1.35, b2 = o.T0 - 1.0; if (t > a && i > 0) x = lerp(slotX(i - 1), o.x, ease.inOut(seg(t, a, b2))); });
    if (t > last + 0.2) { const u2 = ease.inOut(seg(t, last + 0.2, last + 0.55)); x = lerp(slotX(k - 1), star.g.position.x, u2); z = lerp(1.6, star.g.position.z, u2); }
    if (t > dur - 0.6) { const u2 = ease.in(seg(t, dur - 0.6, dur - 0.1)); x += u2 * 30; y += u2 * 12; }
    return V3(x, y + 0.12 * Math.sin(t * 2.1), z);
  };
  balls.forEach(o => { for (let j = 0; j < 160; j++) beamDust.add([o.x + R.range(-0.4, 0.4), R.range(0, 1.2), 1.6 + R.range(-0.4, 0.4)], [0, R.range(1.5, 3), 0], o.T0 - 1.0 + R() * 1.2, R.range(0.6, 1.2), R.range(0.03, 0.07), '#bfffe8', 2); });
  for (let j = 0; j < 300; j++) beamDust.add([star.g.position.x + R.range(-0.6, 0.6), R.range(0, 1.2), star.g.position.z + R.range(-0.6, 0.6)], [0, R.range(1.5, 3), 0], last + 0.6 + R() * 1.4, R.range(0.6, 1.2), R.range(0.03, 0.07), '#bfffe8', 2);
  beamDust.done();
  const sp = new Particles(600, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  balls.forEach(o => sp.burst({ t: o.T0, n: 90, at: [o.x, 0.4, 1.6], r: 0.3, speed: [1, 3], life: [0.5, 1.1], size: [0.03, 0.08], colors: ['#bfffe8', '#ffffff', '#fff1a8'], k: 3, R }));
  sp.done(); S.add(sp.points);
  const moo = label(AL2 ? '嗶嗶嗶～♪' : HEN ? '咯咯咯～！' : '哞～！', { w: 512, h: 256, bg: '#ffffff', border: '#1a1a1a', bw: 14, radius: 120, fg: '#1a1a1a', font: ZH_FONT, size: 140, width: 1.1, emit: 1.05 }); S.add(moo);
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.5);
  shot(keys, 0, 2.4, [6, 1.0, 9], [-4, 5, -4], [3.5, 1.4, 7.5], [0, 4, 0], 44, 46, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.4 > 0.6) shot(keys, 2.4, f0, [slotX(0) - 1.2, 3.6, 3.6], [slotX(0), 5.4, 1.6], [slotX(0) - 0.9, 3.4, 4.2], [slotX(0), 5.6, 1.6], 42, 40);
  balls.forEach((o, i) => {
    const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.45;
    shot(keys, T0 - L, T0 - 0.45, [o.x + 2.6, 1.0, 5.6], [o.x, 3.0, 1.6], [o.x + 2.1, 0.8, 5.2], [o.x, 2.0, 1.6], 42, 42);
    shot(keys, T0 - 0.45, nx, [o.x + 0.25, 0.75, 3.4], [o.x, 0.5, 1.6], [o.x + 0.4, 0.9, 3.8], [o.x, 0.6, 1.6], 38, 40, 'out');
  });
  if (AL2) {
    // 跳舞版：鏡頭先仰望光束裡降下來的外星人，再壓低拍它在地上跳舞
    const ax = star.g.position.x - 0.9, az = star.g.position.z + 0.9;
    shot(keys, last + 0.45, last + 1.2, [ax + 0.6, 1.0, az + 4.6], [ax, 3.2, az], [ax + 0.5, 1.1, az + 5.0], [ax, 0.8, az], 44, 42, 'inOut');
    shot(keys, last + 1.2, dur + 0.5, [ax + 0.5, 1.1, az + 5.0], [ax, 0.8, az], [ax - 0.6, 1.2, az + 4.4], [ax, 0.8, az], 42, 40);
  } else shot(keys, last + 0.45, dur + 0.5, [star.g.position.x - 1.5, 0.9, 5.0], [star.g.position.x, 1.6, -0.8], [star.g.position.x - 2.4, 0.6, 7.0], [star.g.position.x, 4.0, -0.8], 42, 50);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.03 });
      const p = uPos(t); U.position.copy(p); U.rotation.set(0.06 * Math.sin(t * 1.3), t * 0.6, 0.06 * Math.cos(t * 1.1));
      alien.rotation.y = -t * 0.6 + 0.6 * Math.sin(t * 0.8);
      bulbs.forEach((b, i) => { const c = new THREE.Color().setHSL((i / 16 + t * 0.4) % 1, 1, 0.6); b.material.color.copy(c).multiplyScalar(3); });
      // 光束：每顆球前 1 秒打開
      let on = 0; balls.forEach(o => { on = Math.max(on, smooth(seg(t, o.T0 - 1.05, o.T0 - 0.9)) * (1 - smooth(seg(t, o.T0 + 0.1, o.T0 + 0.4)))); });
      const cowBeam = smooth(seg(t, last + 0.55, last + 0.7)) * (1 - smooth(seg(t, dur - 0.9, dur - 0.7)));
      on = Math.max(on, cowBeam);
      beam.visible = on > 0.01; beam.material.uniforms.o.value = on * (0.8 + 0.2 * Math.sin(t * 20));
      const h = p.y - 0.25; beam.scale.set(1, h, 1); beam.position.set(p.x, h / 2, p.z);
      under.material.color.setRGB(0.42, 1, 0.82).multiplyScalar(1 + 3 * on); uL.intensity = 18 * on;
      balls.forEach(o => {
        const a = o.T0 - 1.0, vis = t >= a;
        o.b.visible = vis; if (!vis) return;
        const u = seg(t, a, o.T0), y = lerp(UFOY - 0.4, 0.33, ease.inOut(u));
        o.b.position.set(o.x + 0.05 * Math.sin(t * 5) * (1 - u), y + (u >= 1 ? 0.02 * Math.sin(t * 3 + o.x) : 0), 1.6);
        o.b.rotation.set(0, t * (u < 1 ? 4 : 0.6), 0.2 * Math.sin(t * 3) * (1 - u));
        o.ring.userData.anim(t, o.T0, 2.4, 0.6);
      });
      // 乳牛被吸走
      const lift = AL2 ? 0 : seg(t, last + 0.7, dur - 0.8);
      if (AL2) {
        // 外星人順著光束降落到地上，接著跳舞
        const dn = seg(t, last + 0.55, last + 1.15), sp0 = star.g.position;
        AL2.root.visible = t > last + 0.55;
        AL2.root.position.set(sp0.x - 0.9, lerp(UFOY - 1.0, 0, ease.out(dn)), sp0.z + 0.9);
        AL2.root.rotation.y = dn < 1 ? t * 3 : -0.6;
        if (AL2.clips.includes('Fly')) { const w = smooth(seg(t, last + 1.1, last + 1.35)); AL2.blend([['Fly', t, 1 - w], ['Dance', t - last - 1.15, w]]); }
        else AL2.pose(dn < 1 ? clipOf(AL2, 'Jump') : 'Dance', dn < 1 ? dn * AL2.dur(clipOf(AL2, 'Jump')) : t - last - 1.15, dn >= 1);
      }
      star.g.position.y = lerp(0, UFOY - 1.2, ease.in(lift));
      star.g.rotation.set(1.4 * lift * Math.sin(t * 2), 0.6 + lift * 5, 0.8 * lift);
      star.legs.forEach((l, i) => { l.rotation.z = lift > 0 ? 0.6 * Math.sin(t * 18 + i * 1.7) : 0; });
      star.g.scale.setScalar(1 - 0.6 * seg(t, dur - 1.2, dur - 0.8)); star.g.visible = t < dur - 0.8;
      star.head.rotation.z = 0.3 * bell(seg(t, last + 0.85, last + 1.5));
      cows.slice(1).forEach((c, i) => { c.head.rotation.y = 0.3 * Math.sin(t * 0.7 + i * 2); c.head.rotation.z = -0.25 + 0.1 * Math.sin(t * 1.3 + i); });
      // 模型動作：乳牛低頭吃草（Idle），被吸起來就四腳亂踢（Run）；外星人平常晃、吸牛時跳舞
      cows.forEach((c, i) => { if (!c.A) return; if (c === star && lift > 0) c.A.pose('Run', t * 1.6); else c.A.pose('Idle', t + i * 2.1); });
      if (HEN) HEN.pose(lift > 0 ? clipOf(HEN, 'HitRecieve', 'Jump') : 'Idle', lift > 0 ? t * 1.8 : t);
      if (FM) {
        const sc = last + (AL2 ? 1.0 : 0.75), a = AL2 ? AL2.root.position : star.g.position, w1 = smooth(seg(t, 0.8, 1.3)), w2 = smooth(seg(t, sc, sc + 0.12)), w3 = smooth(seg(t, sc + 1.3, sc + 1.55));
        FM.blend([['Idle', t, 1 - w1], ['LookUp', t, w1 * (1 - w2)], ['Scared', t - sc, w2 * (1 - w3), false], [AL2 ? 'Cheer' : 'Point', t - sc - 1.3, w3, AL2 ? true : false]]);
        const face = w2 > 0.5 ? Math.atan2(a.x - FP[0], a.z - FP[1]) : Math.atan2(p.x - FP[0], Math.max(0.8, p.z - FP[1]));
        FM.root.rotation.y = clamp(face, -1.1, 1.1);
      }
      if (GA) { const w = smooth(seg(t, last + 0.55, last + 0.8)); GA.blend([['Idle', t, (1 - on) * (1 - w)], ['Point', 1, on * (1 - w)], [AL2 ? 'Wave' : 'Dance', t, w]]); }
      else if (AL) { if (AL2 && cowBeam > 0.1) AL.pose('Yes', t); else if (cowBeam > 0.1) AL.pose('Dance', t); else if (on > 0.1) AL.pose('Yes', t); else AL.pose('Idle', t); }
      const mu = ease.outBack(seg(t, last + 0.9, last + 1.2), 2.4);
      moo.visible = t > last + 0.9 && (AL2 || t < dur - 0.7); moo.position.copy(AL2 ? AL2.root.position : star.g.position).add(V3(0.6, AL2 ? 1.8 : HEN ? 1.4 : 1.9, 0.4)); moo.scale.setScalar(Math.max(0.01, mu)); moo.quaternion.copy(cam.quaternion);
      winL.material.color.setRGB(1, 0.78, 0.44).multiplyScalar(1.6 + 0.2 * Math.sin(t * 5));
      beamDust.update(t); sp.update(t); flies.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 1.2, exposure: 1.05, vignette: 0.65, sat: 1.1, tint: [0.94, 1.0, 1.06] };
    }
  };
}

/* ======================================================================
   18. 跳水選手：室內泳池 → 選手跳板起跳、空翻入水 → 動物評審舉牌亮號碼 → 最後腹部著水大水花
   ====================================================================== */
const POOLW = `uniform float uT;
float ph(vec2 p){ return .03*sin(p.x*1.7 + uT*1.9) + .025*sin(p.y*2.3 - uT*1.4) + .015*sin((p.x+p.y)*4.1 + uT*2.7); }
vec3 pn(vec2 p){ float e = .05; return normalize(vec3(-(ph(p+vec2(e,0.))-ph(p-vec2(e,0.)))/(2.*e), -(ph(p+vec2(0.,e))-ph(p-vec2(0.,e)))/(2.*e), 1.)); }
`;
/* 評審：有 CC0 模型（熊貓／貓／母雞／兔子／恐龍）就用模型＋程式做的舉牌手臂，沒有就整隻程式產生 */
const JUDGE_MODEL = { panda: ['panda', 1.05], cat: ['cat', 0.9], chicken: ['chicken', 0.9], bunny: ['bunny', 1.0], dino: ['dino', 0.95] };
function makeJudge(kind, n) {
  const jm = JUDGE_MODEL[kind], A = jm && makeActor(jm[0], { height: jm[1], tint: jm[0] === 'bunny' ? { 'Material.024': 'hide', 'Material.011': 'hide' } : undefined });
  if (A) {
    const g = new THREE.Group(); g.add(A.root);
    const arm = group(g, 0.32, 0.45, 0.12);
    const card = label(String(n), { w: 512, h: 400, bg: '#ffffff', border: '#1a4ac8', bw: 20, radius: 30, fg: '#1a2a6a', size: 260, width: 0.55, lit: true });
    card.position.set(0, 0.45, 0.04); arm.add(card);
    mesh(cyl(0.015, 0.015, 0.3, 6), mat('#8a6a4a'), 0, 0.25, 0, arm);
    return { g, head: group(g, 0, 0.8, 0), arm, card, A };
  }
  if (jm) kind = { chicken: 'bear', dino: 'frog' }[kind] || kind;
  const C = { bear: ['#8a5a3a', '#c89a6a'], panda: ['#ffffff', '#1a1a1a'], frog: ['#5ac85a', '#2f8a2f'], cat: ['#f2994a', '#fff1dc'], bunny: ['#f2f2f8', '#ffb0c8'] }[kind];
  const g = new THREE.Group(), m1 = mat(C[0], { r: 0.6, sheen: '#fff' }), m2 = mat(C[1], { r: 0.6 });
  mesh(sphere(0.32, 24, 16), m1, 0, 0.35, 0, g).scale.set(1, 1.1, 0.9);
  const head = group(g, 0, 0.85, 0); mesh(sphere(0.28, 24, 16), m1, 0, 0, 0, head);
  if (kind === 'bear' || kind === 'panda') for (const s of [-1, 1]) mesh(sphere(0.09, 12, 8), m2, s * 0.2, 0.2, 0, head);
  if (kind === 'panda') for (const s of [-1, 1]) mesh(sphere(0.07, 12, 8), m2, s * 0.09, 0.05, 0.22, head).scale.set(1, 1.3, 0.5);
  if (kind === 'cat') for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.09, 0.16, 4), m1, s * 0.15, 0.24, 0, head); e.rotation.z = -s * 0.25; }
  if (kind === 'bunny') for (const s of [-1, 1]) { const e = mesh(capsule(0.05, 0.3, 6, 10), m1, s * 0.09, 0.38, 0, head); e.rotation.z = -s * 0.15; }
  if (kind === 'frog') for (const s of [-1, 1]) mesh(sphere(0.1, 14, 10), m1, s * 0.13, 0.2, 0.08, head);
  mesh(sphere(0.12, 14, 10), m2, 0, -0.07, 0.2, head).scale.set(1.2, 0.8, 0.8);
  eyes(head, { r: 0.05, gap: 0.1, y: kind === 'frog' ? 0.22 : 0.06, z: kind === 'frog' ? 0.15 : 0.22 });
  const arm = group(g, 0.3, 0.5, 0.05); mesh(capsule(0.06, 0.28, 6, 10), m1, 0, 0.18, 0, arm);
  const card = label(String(n), { w: 512, h: 400, bg: '#ffffff', border: '#1a4ac8', bw: 20, radius: 30, fg: '#1a2a6a', size: 260, width: 0.55, lit: true });
  card.position.set(0, 0.45, 0.04); arm.add(card);
  const stick = mesh(cyl(0.015, 0.015, 0.3, 6), mat('#8a6a4a'), 0, 0.25, 0, arm);
  shadowAll(g);
  return { g, head, arm, card };
}
/* 演出變化：0 動物評審、1 夜間泳池（水底燈、看台螢光棒、聚光燈）、2 熊貓跳水（選手換成熊貓） */
function dive(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'dive'), last = times[k - 1], V = X.v, NIGHT = V === 1;
  const S = new THREE.Scene();
  S.background = new THREE.Color(NIGHT ? '#02040c' : '#0c1a2a'); S.fog = new THREE.Fog(NIGHT ? '#02040c' : '#0c1a2a', 22, 50);
  lights(S, NIGHT ? { key: '#cfe0ff', keyI: 0.7, keyPos: [3, 14, 6], rim: '#5a9aff', rimI: 1.2, hemiSky: '#4a6aaa', hemiGround: '#0a1a2a', hemiI: 0.35, size: 12 }
    : { key: '#ffffff', keyI: 2.0, keyPos: [3, 14, 6], rim: '#9ad0ff', rimI: 1.0, hemiSky: '#cfe8ff', hemiGround: '#2a4a5a', hemiI: 0.8, size: 12 });
  S.userData.envI = NIGHT ? 0.35 : 0.7;
  const tiles = canvasTex(512, 512, (g, w) => { g.fillStyle = '#e8f4fa'; g.fillRect(0, 0, w, w); g.strokeStyle = '#b8d0dc'; g.lineWidth = 3; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * w / 16, 0); g.lineTo(i * w / 16, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / 16); g.lineTo(w, i * w / 16); g.stroke(); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(8, 8);
  const deck = mat('#ffffff', { map: tiles, r: 0.3, cc: 0.6 });
  // 池子：x -9~9、z -5~3，水面 y=0，池底 y=-2
  for (const [x, z, w, d] of [[0, -8, 30, 6], [0, 6.5, 30, 7], [-12, -1, 6, 8], [12, -1, 6, 8]]) { const p = mesh(new THREE.PlaneGeometry(w, d), deck, x, 0.15, z, S); p.rotation.x = -Math.PI / 2; }
  const poolTile = canvasTex(512, 512, (g, w) => { g.fillStyle = '#3ab0e0'; g.fillRect(0, 0, w, w); g.strokeStyle = '#2a90c0'; g.lineWidth = 2; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * w / 16, 0); g.lineTo(i * w / 16, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / 16); g.lineTo(w, i * w / 16); g.stroke(); } g.fillStyle = '#1a3a7a'; for (let i = 0; i < 4; i++) g.fillRect(0, (i + 0.5) * w / 4 - 6, w, 12); });
  poolTile.wrapS = poolTile.wrapT = THREE.RepeatWrapping; poolTile.repeat.set(3, 1.3);
  const bottom = mesh(new THREE.PlaneGeometry(18, 8), mat('#ffffff', { map: poolTile, r: 0.4 }), 0, -2, -1, S, false); bottom.rotation.x = -Math.PI / 2;
  for (const [x, z, w, ry] of [[0, -5, 18, 0], [0, 3, 18, Math.PI], [-9, -1, 8, Math.PI / 2], [9, -1, 8, -Math.PI / 2]]) { const wl = mesh(new THREE.PlaneGeometry(w, 2.15), mat('#3ab0e0', { r: 0.4 }), x, -0.93, z, S, false); wl.rotation.y = ry; }
  const U = { value: 0 };
  const wm = new THREE.MeshPhysicalMaterial({ color: '#3ac0f0', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.72, clearcoat: 1, envMapIntensity: 1.3, depthWrite: false });
  wm.onBeforeCompile = sh => { sh.uniforms.uT = U; sh.vertexShader = POOLW + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = pn(position.xy);').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.xy, ph(position.xy));'); };
  if (NIGHT) { wm.emissive = new THREE.Color('#0a7ab0'); wm.emissiveIntensity = 0.55; }
  const water = mesh(new THREE.PlaneGeometry(18, 8, 120, 60), wm, 0, 0, -1, S, false); water.rotation.x = -Math.PI / 2; water.renderOrder = 3;
  // 夜間：池壁水底燈＋看台螢光棒＋跳板聚光燈
  const glowSticks = NIGHT ? new Particles(260, { shape: 'glow', fadeIn: 0, fadeOut: 0 }) : null;
  if (NIGHT) {
    for (let i = 0; i < 9; i++) for (const z of [-4.98, 2.98]) mesh(sphere(0.16, 12, 8), glow('#7ae8ff', 3), -8 + i * 2, -0.7, z, S, false);
    const pl = new THREE.PointLight('#3ad0ff', 10, 14, 1.2); pl.position.set(0, -0.6, -1); S.add(pl);
    spot(S, '#fff4e0', 60, [-3, 9, 4], [-6.4, 3.6, -1], 0.22, { pen: 0.5, shadow: false, dist: 18 });
    spot(S, '#ffffff', 40, [2, 8, 0], [2.0, 1.0, 4.4], 0.35, { pen: 0.6, shadow: false, dist: 14 });
  }
  // 水道線
  for (let i = 0; i < 3; i++) { const ln = new THREE.InstancedMesh(sphere(0.06, 8, 6), mat(i % 2 ? '#ff3a3a' : '#ffffff', { r: 0.3, cc: 1 }), 60), m4 = new THREE.Matrix4(); for (let j = 0; j < 60; j++) ln.setMatrixAt(j, m4.makeTranslation(-9 + j * 0.3, 0.02, -3.2 + i * 2)); S.add(ln); }
  // 跳板
  const BX = -8.4, board = group(S, BX, 0, -1);
  mesh(rbox(0.8, 3.0, 0.8, 0.05), mat('#d8d8e0', { r: 0.5 }), -1.2, 1.5, 0, board);
  const plank = group(board, -1.2, 3.05, 0); mesh(rbox(3.2, 0.08, 0.55, 0.03), mat('#2a6ad0', { r: 0.4, cc: 1 }), 1.6, 0, 0, plank);
  for (const s of [-1, 1]) { for (const x of [-1.5, -0.9, -0.3]) mesh(cyl(0.026, 0.026, 0.95, 10), metal('#c8ccd4'), x, 3.5, s * 0.36, board); for (const y of [3.65, 3.97]) mesh(cyl(0.026, 0.026, 1.25, 10), metal('#c8ccd4'), -0.9, y, s * 0.36, board).rotation.z = Math.PI / 2; mesh(cyl(0.028, 0.028, 3.0, 10), metal('#c8ccd4'), -1.72, 1.5, s * 0.24, board); }
  for (let i = 0; i < 9; i++) mesh(cyl(0.022, 0.022, 0.48, 8), metal('#c8ccd4'), -1.72, 0.3 + i * 0.32, 0, board).rotation.x = Math.PI / 2;
  mesh(cyl(0.09, 0.09, 0.5, 20), metal('#9aa0ac'), -0.55, 2.98, 0, board).rotation.x = Math.PI / 2;
  // 看台
  const crowdN = 230, crowd = makeCrowd(S, crowdN, R), cdat = [];
  for (let r = 0; r < 5; r++) mesh(rbox(26, 0.5, 1.0, 0.05), mat(r % 2 ? '#3a4a6a' : '#4a5a7a', { r: 0.7 }), 0, 0.4 + r * 0.55, -9 - r * 1.0, S);
  for (let i = 0; i < crowdN; i++) { const r = i % 5; cdat.push({ x: -12.2 + (Math.floor(i / 5) + 0.5 * (r % 2) + R.range(-0.15, 0.15)) * 0.53, y: 0.66 + r * 0.55, z: -9 - r * 1.0, ph: R() * TAU, yaw: R.range(-0.35, 0.35), s: R.range(0.9, 1.08) }); }
  if (glowSticks) { for (let i = 0; i < 260; i++) { const c = cdat[i % crowdN]; glowSticks.add([c.x + 0.36, c.y + 0.86, c.z + 0.05], [0, 0, 0], -1, 99, R.range(0.08, 0.14), R.pick(['#ff4fd8', '#4affb0', '#ffe14a', '#4ab0ff']), 3); } glowSticks.done(); S.add(glowSticks.points); }
  // 大螢幕、燈
  const screen = label('DIVING  CUP', { w: 1024, h: 300, bg: '#0a1a3a', border: '#3ac0f0', bw: 14, fg: '#ffffff', glow: '#3ac0f0', width: 6, emit: 1.3, radius: 30 }); screen.position.set(0, 7.2, -13); S.add(screen);
  for (let i = 0; i < 6; i++) { const l = mesh(sphere(0.25, 12, 8), glow('#fff6e0', 3), -10 + i * 4, 10, -6, S, false); }
  // 評審席
  const kinds = ['panda', 'cat', 'chicken', 'bunny', 'dino'];
  const judges = nums.map((n, i) => { const j = makeJudge(kinds[i % 5], n); const x = 2.0 + (i - (k - 1) / 2) * 1.0; j.g.position.set(x, 0.62, 4.4); j.g.rotation.y = Math.PI; S.add(j.g); return { ...j, x, T0: times[i] }; });
  mesh(rbox(Math.max(2, k * 1.0 + 0.4), 0.6, 0.6, 0.05), mat('#1a3a7a', { r: 0.5, cc: 0.6 }), 2.0, 0.45, 4.0, S);
  // 選手
  const SW = V < 2 ? makeActor(['swimm', 'swimw'][V], { height: [1.86, 1.78][V] }) : null, PD = V === 2 ? makeActor('panda', { height: 1.6 }) : SW;
  let D;
  if (PD) { const g = new THREE.Group(); g.add(PD.root); PD.root.position.y = SW ? 0 : 0.1; D = { g, head: group(g, 0, 1.4, 0), arms: [group(g), group(g)], legs: [group(g), group(g)], A: PD }; S.add(g); }
  else {
    D = human({ suit: NIGHT ? '#2a6ad0' : '#e8263a', pants: NIGHT ? '#2a6ad0' : '#e8263a', skin: '#f0c098', shoe: null, sleeve: 'short', hair: null }); S.add(D.g);
    mesh(new THREE.SphereGeometry(0.243, 30, 14, 0, TAU, 0, Math.PI / 2), mat(NIGHT ? '#ffffff' : '#ffd34d', { r: 0.3, cc: 1 }), 0, 0.035, -0.01, D.head).rotation.x = -0.3;
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 24), mat('#1a2a4a', { r: 0.3, cc: 1 }), s * 0.085, 0.052, 0.226, D.head);
  }
  shadowAll(D.g);
  const pivot = group(S); pivot.rotation.order = 'ZYX'; pivot.add(D.g); D.g.position.set(0, -1.0, 0);
  const tipX = BX - 1.2 + 3.1;
  // 每跳的入水點與時間
  const jumps = nums.map((n, i) => ({ T0: times[i], ex: tipX + 2.2 + (i % 2) * 0.6, ez: -1 + (i % 3 - 1) * 0.5, flips: 2 + (i % 2) * 0.5, twist: i % 3 === 2 ? 1 : 0 }));
  jumps.push({ T0: last + 2.0, ex: tipX + 2.6, ez: -1, flips: 0, twist: 0, belly: true });
  const splash = new Particles(5000, { shape: 'glow', gravity: [0, -9.8, 0], drag: 0.4, fadeOut: 0.6 });
  const foam = new Particles(1200, { shape: 'smoke', add: false, drag: 1.5, grow: 2.5, opacity: 0.6 });
  jumps.forEach(j => {
    const te = j.belly ? last + 1.4 : j.T0 - 0.6, big = j.belly ? 3 : 1;
    splash.burst({ t: te, n: 500 * big, at: [j.ex, 0.05, j.ez], r: 0.2 * big, dir: [0, 1, 0], cone: j.belly ? 0.9 : 0.25, speed: [3, j.belly ? 8 : 9], life: [0.7, 1.5], size: [0.05, 0.13], colors: ['#ffffff', '#d8f4ff', '#a8e4ff'], k: 1.2, R });
    splash.burst({ t: te + 0.05, n: 300 * big, at: [j.ex, 0.05, j.ez], r: 0.4 * big, flatY: 0.1, dir: [0, 1, 0], cone: 1.2, speed: [1.5, 3.5], life: [0.5, 1.0], size: [0.04, 0.1], colors: ['#ffffff', '#d8f4ff'], k: 1.2, R });
    foam.burst({ t: te + 0.1, n: 120 * big, at: [j.ex, 0.08, j.ez], r: 0.6 * big, flatY: 0.05, speed: [0.2, 0.8], life: [1.2, 2.0], size: [0.3, 0.6], colors: ['#ffffff'], k: 1, R });
  });
  splash.done(); foam.done(); S.add(splash.points, foam.points);
  const rings = jumps.map(j => { const r = shockRing('#ffffff', 1.2); r.rotation.x = -Math.PI / 2; r.position.set(j.ex, 0.06, j.ez); S.add(r); return r; });
  const conf = new Confetti(300); conf.burst({ t: last + 0.05, n: 300, at: [2, 4, 3.5], dir: [0, 1, 0], cone: 0.8, speed: [3, 6], R }); conf.done(); S.add(conf.mesh);
  const ouch = label('啪！', { w: 512, h: 256, fg: '#ffffff', stroke: '#e8263a', sw: 26, font: ZH_FONT, size: 190, width: 1.6, emit: 1.2 }); S.add(ouch);
  const bellyT = last + 1.4;
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.9);
  shot(keys, 0, 2.0, [6, 3.5, 9], [-4, 2.5, -1], [3, 2.5, 7], [-5, 3.2, -1], 42, 40, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.0 > 0.6) shot(keys, 2.0, f0, [-3.2, 3.7, 1.6], [-4.4, 3.7, -1], [-3.0, 3.8, 1.3], [-4.4, 3.8, -1], 34, 32);
  jumps.slice(0, k).forEach((j, i) => {
    const T0 = j.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.4;
    // 先跟著選手往上看到最高點，再一路跟到入水
    shot(keys, T0 - L, T0 - 1.1, [j.ex + 2.4, 2.4, 6.2], [j.ex - 1.0, 3.6, -1], [j.ex + 2.3, 2.0, 6.4], [j.ex - 0.4, 4.0, -1], 42, 44, 'out');
    keys.push({ t: T0 - 0.62, p: [j.ex + 2.2, 1.0, 5.4], l: [j.ex, 0.9, -1], fov: 42, e: 'in' });
    shot(keys, T0 - 0.62, T0 - 0.08, [j.ex + 1.2, 0.5, 3.0], [j.ex, 0.8, j.ez], [j.ex + 1.4, 0.6, 3.4], [j.ex, 1.4, j.ez], 44, 46, 'out');
    shot(keys, T0 - 0.08, nx, [judges[i].x, 1.6, 2.0], [judges[i].x, 1.6, 4.4], [judges[i].x, 1.6, 2.5], [judges[i].x, 1.55, 4.4], 38, 38, 'out');
  });
  shot(keys, last + 0.4, bellyT - 0.15, [tipX + 3.2, 2.8, 4.6], [tipX + 1.0, 3.6, -1], [tipX + 3.8, 1.8, 5.2], [tipX + 2.4, 1.4, -1], 42, 44, 'lin');
  shot(keys, bellyT - 0.15, dur + 0.5, [tipX + 4.6, 0.7, 4.0], [tipX + 2.6, 0.6, -1], [tipX + 5.4, 1.0, 5.2], [tipX + 2.6, 0.9, -1], 46, 50, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake + 0.2 * bell(seg(t, bellyT, bellyT + 0.4)), hand: 0.03 });
      U.value = t;
      // 選手：找目前這一跳
      D.g.visible = true;
      let j = jumps.find(q => t < (q.belly ? bellyT + 0.6 : q.T0 - 0.35)) || jumps[jumps.length - 1];
      const te = j.belly ? bellyT : j.T0 - 0.6, ts = j.belly ? last + 0.6 : j.T0 - 1.5, tp = ts - 0.5;
      const flex = j.belly ? 0 : 0;
      plank.rotation.z = -0.12 * bell(seg(t, tp, ts)) * (t < ts + 0.2 ? 1 : 0);
      if (t < ts) {
        // 站在板端、蹬兩下
        const bob = Math.abs(Math.sin(seg(t, tp, ts) * Math.PI * 2)) * 0.25 * (t > tp ? 1 : 0);
        pivot.position.set(tipX, 3.1 + 1.0 + bob, -1); pivot.rotation.set(0, Math.PI / 2, 0); D.g.rotation.set(0, 0, 0);
        D.arms.forEach(a => { a.rotation.x = -2.8 * seg(t, tp, ts); });
        D.legs.forEach(l => { l.rotation.x = 0; });
      } else {
        const u = seg(t, ts, te), peakH = j.belly ? 3.2 : 2.4;
        const y0 = 4.1, y1 = 0.2, x = lerp(tipX, j.ex, u), z = lerp(-1, j.ez, u);
        const y = lerp(y0, y1, u) + 4 * peakH * u * (1 - u);
        const sink = Math.max(0, t - te);
        pivot.position.set(x, t < te ? y : y1 - sink * 2.5, z);
        if (j.belly) { pivot.rotation.set(0, Math.PI / 2, -lerp(0, Math.PI / 2, ease.inOut(u))); D.arms.forEach(a => { a.rotation.x = -2.6 + 1.2 * Math.sin(t * 20); }); D.legs.forEach((l, i) => { l.rotation.x = 0.6 * Math.sin(t * 16 + i * 3); }); }
        else {
          const tuck = bell(seg(u, 0.12, 0.8));
          pivot.rotation.set(0, Math.PI / 2 + j.twist * TAU * smooth(seg(u, 0.2, 0.8)), -(j.flips * TAU * ease.inOut(seg(u, 0.05, 0.92)) + Math.PI * smooth(seg(u, 0.85, 1))) * 1);
          D.legs.forEach(l => { l.rotation.x = -1.9 * tuck; });
          D.arms.forEach(a => { a.rotation.x = lerp(-2.9, -1.0, tuck); });
        }
        D.g.visible = sink < 0.4;
      }
      if (t > bellyT + 0.6) D.g.visible = false;
      if (SW) {
        // 跳水選手：板端深呼吸、蹲下蹬板、空中抱膝、伸直入水；最後一跳手腳亂揮、腹部著水
        const cr = smooth(seg(t, ts - 0.95, ts - 0.75)), air = smooth(seg(t, ts + 0.02, ts + 0.2));
        if (t < ts) SW.blend([[jumps.indexOf(j) === 0 && t < 2.2 ? 'Wave' : 'Idle', t, 1 - cr], ['Crouch', t - ts + 0.85, cr, false]]);
        else if (j.belly) SW.blend([['Crouch', t - ts + 0.85, 1 - air, false], ['Cheer', (t - ts) * 2.2, air]]);
        else { const u = seg(t, ts, te), tk = smooth(seg(u, 0.1, 0.28)) * (1 - smooth(seg(u, 0.68, 0.86))); SW.blend([['Crouch', t - ts + 0.85, (1 - air) * (1 - tk), false], ['Tuck', t - ts, tk], ['Dive', t - ts, air * (1 - tk)]]); }
      } else if (PD) {
        // 熊貓選手：站板時待機、蹬板跳、空中抱膝（Jump_Idle）、腹部著水時手腳亂揮
        if (t < tp) PD.pose('Idle', t);
        else if (t < ts) PD.pose('Jump', seg(t, tp, ts) * PD.dur('Jump') * 0.5, false);
        else if (j.belly) PD.pose(clipOf(PD, 'HitReact', 'Jump_Idle'), (t - ts) * 1.5);
        else PD.pose(clipOf(PD, 'Jump_Idle', 'Jump'), t - ts);
      }
      jumps.forEach((q, i) => rings[i].userData.anim(t, q.belly ? bellyT : q.T0 - 0.6, 3 * (q.belly ? 2 : 1), 1.0));
      judges.forEach(jd => {
        const u = ease.outBack(seg(t, jd.T0, jd.T0 + 0.35), 2);
        jd.arm.rotation.z = lerp(0.3, -0.2, u); jd.arm.rotation.x = lerp(0.9, 0, u);
        jd.card.visible = t >= jd.T0 - 0.2;
        jd.head.rotation.z = 0.15 * Math.sin(t * 3 + jd.x) * u;
        jd.g.position.y = 0.62 + 0.08 * Math.abs(Math.sin(t * 8)) * bell(seg(t, jd.T0, jd.T0 + 0.8));
        // 腹部著水時評審全部遮眼（手臂上舉）
        if (t > bellyT) { jd.head.rotation.x = 0.4 * smooth(seg(t, bellyT, bellyT + 0.3)); }
        // 模型動作：亮分後點頭，腹部著水時一起搖頭
        if (jd.A) { if (t > bellyT) jd.A.pose('No', t - bellyT); else if (t > jd.T0) jd.A.pose('Yes', t - jd.T0); else jd.A.pose('Idle', t + jd.x); }
      });
      const hype = Math.max(peak(t, times, 0, 1.2), t > last ? 1 : 0);
      cdat.forEach((c, i) => crowd.set(i, c.x, c.y + Math.max(0, Math.sin(t * 9 + c.ph)) * 0.15 * hype, c.z, c.yaw, c.s)); crowd.done();
      const ou = ease.outBack(seg(t, bellyT + 0.05, bellyT + 0.35), 2.6);
      ouch.visible = t > bellyT + 0.05; ouch.position.set(tipX + 2.6, 1.9, -0.6); ouch.scale.setScalar(Math.max(0.01, ou)); ouch.quaternion.copy(cam.quaternion);
      splash.update(t); foam.update(t); conf.update(t); glowSticks?.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: NIGHT ? 1.2 : 0.8, exposure: NIGHT ? 1.1 : 1.0, vignette: NIGHT ? 0.7 : 0.55, sat: 1.1 };
    }
  };
}

/* ======================================================================
   19. 章魚舉牌：海底光影、珊瑚、魚群 → 章魚用觸手翻牌亮號碼 → 最後噴墨逃走
   ====================================================================== */
const CAUST = `uniform float uT; varying vec3 vWP;
float caust(vec2 p){ p *= 1.1; float c = 0.; for (int i = 0; i < 3; i++) { p += vec2(sin(p.y * 1.7 + uT * .9 + float(i)), cos(p.x * 1.3 - uT * .7 + float(i) * 2.)); c += pow(abs(sin(p.x + p.y)), 10.) * .55; } return c; }
`;
/* 演出變化：0 章魚舉牌、1 深海螢光（漆黑深海、會發光的章魚與螢光墨汁）、2 鯨魚來訪（橘色章魚，背景有大鯨魚游過，最後鯨魚游到前面） */
function octopus(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'octo'), last = times[k - 1], V = X.v, DEEP = V === 1;
  const S = new THREE.Scene();
  S.background = new THREE.Color(DEEP ? '#010612' : '#05324a'); S.fog = new THREE.FogExp2(DEEP ? '#02101e' : '#0a4a66', DEEP ? 0.09 : 0.075);
  lights(S, DEEP ? { key: '#6a9aff', keyI: 0.6, keyPos: [2, 12, 3], rim: '#3ad8ff', rimI: 1.4, hemiSky: '#2a4a8a', hemiGround: '#020a14', hemiI: 0.35, size: 7 }
    : { key: '#bfefff', keyI: 2.0, keyPos: [2, 12, 3], rim: '#3ad8ff', rimI: 1.0, hemiSky: '#6ad8ff', hemiGround: '#0a2a3a', hemiI: 0.8, size: 7 });
  S.userData.envI = DEEP ? 0.25 : 0.5;
  const U = { value: 0 };
  const sand = canvasTex(512, 512, (g, w) => { g.fillStyle = '#d8c494'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${150 + Math.random() * 80},${130 + Math.random() * 60},90,.2)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(10, 10);
  const sm = new THREE.MeshStandardMaterial({ map: sand, roughness: 0.95 });
  sm.onBeforeCompile = sh => {
    sh.uniforms.uT = U;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = CAUST + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.55, .9, 1.) * caust(vWP.xz * .8) * ' + (DEEP ? '.15' : '.9') + ';');
  };
  const floor = mesh(new THREE.CircleGeometry(40, 64), sm, 0, 0, 0, S); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  // 光柱
  const shafts = Array.from({ length: DEEP ? 0 : 6 }, (_, i) => { const b = beamCone('#bff4ff', 0.3, 1.6, 14, 0.18); b.position.set(-6 + i * 2.6, 7, -3 - (i % 2) * 2); b.rotation.z = 0.25; S.add(b); return b; });
  // 珊瑚、海草、岩石
  const coralCols = ['#ff6a8a', '#ffb347', '#b48aff', '#ff8ad8', '#5ad8c8'];
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, r = R.range(3.2, 10), x = Math.cos(a) * r, z = Math.sin(a) * r - 2; if (z > 1.5 && Math.abs(x) < 4) continue;
    const c = R.pick(coralCols), g = group(S, x, 0, z);
    const cm = DEEP ? glow(c, 1.4) : null;   // 深海版珊瑚自己發光
    if (i % 3 === 0) { const bmat = cm || mat(c, { r: 0.6 }), grow = (p, d, len, r, lv) => { const e = p.clone().addScaledVector(d, len), md = p.clone().lerp(e, 0.5).add(V3(R.range(-0.06, 0.06), 0, R.range(-0.06, 0.06))); mesh(new Tube(6, 8).update((u, v) => v.copy(p).multiplyScalar((1 - u) * (1 - u)).addScaledVector(md, 2 * u * (1 - u)).addScaledVector(e, u * u), u => r * (1 - 0.35 * u)).geometry, bmat, 0, 0, 0, g); if (lv === 0) { mesh(sphere(r * 0.8, 10, 8), bmat, e.x, e.y, e.z, g); return; } for (let j = 0; j < 2 + (lv > 1 ? 1 : 0); j++) grow(e, d.clone().add(V3(R.range(-0.8, 0.8), 0.25, R.range(-0.8, 0.8))).normalize(), len * 0.72, r * 0.68, lv - 1); }; grow(V3(0, -0.05, 0), V3(R.range(-0.15, 0.15), 1, R.range(-0.15, 0.15)).normalize(), R.range(0.38, 0.55), 0.1, 2); }
    else if (i % 3 === 1 && !DEEP && plant(g, 'braincoral', R.range(0.7, 1.3), 0, -0.03, 0, a)) continue;
    else if (i % 3 === 1) { const b = mesh(sphere(R.range(0.4, 0.8), 20, 14), cm || mat(c, { r: 0.8, flat: true }), 0, 0.2, 0, g); b.scale.y = 0.7; }
    else { const pm2 = cm || mat(c, { r: 0.75, side: THREE.DoubleSide }); for (let j = 0; j < 5; j++) { const h = R.range(0.5, 1.3), r = R.range(0.1, 0.17), a = j / 5 * TAU; const p2 = mesh(lathe([[r * 0.7, 0], [r * 0.8, h * 0.4], [r, h * 0.85], [r * 1.12, h], [r * 0.85, h * 0.99], [r * 0.7, h * 0.7], [0.001, h * 0.65]], 16), pm2, Math.cos(a) * 0.2, -0.03, Math.sin(a) * 0.2, g); p2.rotation.set(Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16); } }
  }
  // 章魚兩側與後方的珊瑚叢
  if (!DEEP) for (const [n, h, x, z, ry] of [['pinkcoral', 1.5, -3.5, -1.2, 0.4], ['fancoral', 1.9, 3.7, -1.6, -0.3], ['tablecoral', 1.0, 4.9, -0.4, 1.2], ['tablecoral', 1.15, -5.0, -0.6, 2.6], ['fancoral', 1.7, -5.6, -2.8, 0.4], ['pinkcoral', 1.8, 5.6, -3.2, 1.8], ['fancoral', 2.2, -2.6, -4.6, 0.1], ['pinkcoral', 1.9, 2.4, -5.0, 2.9]]) plant(S, n, h, x, -0.04, z, ry);
  for (let i = 0; i < 8; i++) { const r = mesh(new THREE.DodecahedronGeometry(R.range(0.6, 1.4)), mat('#5a6a70', { r: 0.9, flat: true }), R.range(-10, 10), 0.2, R.range(-12, -4), S); r.scale.y = 0.6; }
  const weeds = Array.from({ length: 12 }, (_, i) => { const x = (i < 6 ? -1 : 1) * R.range(3, 7), z = R.range(-6, 1), segs = []; let parent = group(S, x, 0, z); for (let j = 0; j < 8; j++) { const s2 = group(parent, 0, j ? 0.35 : 0, 0); mesh(capsule(0.05, 0.3, 4, 6), mat('#2f9a5a', { r: 0.7 }), 0, 0.17, 0, s2, false); segs.push(s2); parent = s2; } return { segs, ph: R() * 6 }; });
  // 魚群
  // CC0 魚模型烤成靜態網格後大量複製（小丑魚保留原本的花紋）；沒有模型就用圓錐，依每條魚上色
  const fishN = 40, fdat = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const fParts = bakeParts('clownschool', { length: 0.4, yaw: Math.PI / 2 });
  const fishes = fParts ? fParts.map(p => {
    const im = new THREE.InstancedMesh(p.geometry, p.material, fishN); im.userData.keepRes = true; return im;
  }) : (() => { const g = new THREE.ConeGeometry(0.07, 0.3, 6); g.rotateZ(-Math.PI / 2); const im = new THREE.InstancedMesh(g, mat('#ffffff', { r: 0.3, cc: 1, m: 0.3 }), fishN); im.userData.body = true; return [im]; })();
  const fishY = fParts ? -0.12 : 0;
  for (let i = 0; i < fishN; i++) { fdat.push({ r: R.range(5, 7), y: R.range(2.5, 4.5), ph: R() * TAU, sp: R.range(0.25, 0.32) });   // 繞著章魚後方游，不會穿過章魚與牌子
    const c = new THREE.Color(R.pick(['#ffd34d', '#4ad0ff', '#ff8a5a'])); fishes.forEach(im => { if (im.userData.body) im.setColorAt(i, c); }); }
  fishes.forEach(im => S.add(im));
  const bubbles = new Particles(800, { shape: 'glow', fadeIn: 0.05, fadeOut: 0.85, drag: 0 });
  for (let i = 0; i < 800; i++) bubbles.add([R.range(-8, 8), R.range(0, 1), R.range(-8, 2)], [R.range(-0.05, 0.05), R.range(0.6, 1.2), 0], -8 + R() * (dur + 8), R.range(6, 9), R.range(0.03, 0.08), '#dff8ff', 1.2);
  const plank = new Particles(400, { shape: 'glow', fadeIn: 0, fadeOut: 1 });
  for (let i = 0; i < 400; i++) plank.add([R.range(-8, 8), R.range(0, 7), R.range(-8, 4)], [R.range(-0.05, 0.05), R.range(-0.03, 0.03), R.range(-0.05, 0.05)], -1, 99, R.range(0.01, 0.03), DEEP ? R.pick(['#7affe8', '#4ab0ff', '#ff8af0']) : '#bff4ff', DEEP ? 3.5 : 1.5);
  bubbles.done(); plank.done(); S.add(bubbles.points, plank.points);
  // 章魚
  const O = group(S, 0, 0, 0), skin = mat(V === 2 ? '#ff7a3a' : '#b04ad0', { r: 0.35, cc: 0.8, sheen: V === 2 ? '#ffd0a0' : '#ff9af0', e: DEEP ? '#c04aff' : undefined, ei: DEEP ? 0.55 : undefined });
  // 鯨魚來訪：背景慢慢游過、最後游到章魚前面
  const W = V === 2 ? makeWhale() : null;
  if (W) { W.g.scale.setScalar(1.6); S.add(W.g); }
  const head = group(O, 0, 2.0, -0.4);
  mesh(sphere(1.0, 40, 30), skin, 0, 0.3, 0, head).scale.set(1, 1.15, 0.95);
  for (let i = 0; i < 10; i++) { const s2 = mesh(sphere(R.range(0.06, 0.12), 10, 8), mat('#ffd0f8', { r: 0.5 }), 0, 0, 0, head, false); const a = R.range(-1.2, 1.2), b = R.range(0.2, 1.3); s2.position.set(Math.sin(a) * Math.sin(b) * 0.98, 0.3 + Math.cos(b) * 1.12, Math.cos(a) * Math.sin(b) * 0.93); }
  const eG = group(head, 0, 0.1, 0.78); eyes(eG, { r: 0.2, gap: 0.33 });
  const lids = [-1, 1].map(s => { const l = mesh(new THREE.SphereGeometry(0.215, 20, 10, 0, TAU, 0, Math.PI / 2), skin, s * 0.33, 0.1, 0.78, head); l.rotation.x = -0.4; return l; });
  const mouth = mesh(new THREE.TorusGeometry(0.12, 0.04, 8, 20), mat('#6a1a7a'), 0, -0.35, 0.88, head);
  for (const s of [-1, 1]) mesh(sphere(0.12, 12, 8), mat('#ff8ac8', { r: 0.6, t: 0.7 }), s * 0.55, -0.2, 0.72, head, false).scale.set(1, 0.6, 0.3);
  // 觸手：8 條平滑的管子（每格重算），底側貼兩排吸盤
  const NT = 8, NS = 28, SK = 13, tubes = Array.from({ length: NT }, () => { const tb = new Tube(NS, 14), m = mesh(tb.geometry, skin, 0, 0, 0, O); m.frustumCulled = false; return tb; });
  const suck = new THREE.InstancedMesh(new THREE.TorusGeometry(0.7, 0.32, 7, 14), mat(V === 2 ? '#ffd8b8' : '#ffc4f2', { r: 0.5 }), NT * SK * 2), sq = new THREE.Quaternion(), side = new THREE.Vector3(), sd = new THREE.Vector3(), T1 = new THREE.Vector3(), ZA = new THREE.Vector3(0, 0, 1); suck.frustumCulled = false; O.add(suck);
  const rad = u => 0.27 * Math.pow(1 - u, 1.15) + 0.045 + 0.1 * Math.pow(1 - u, 10);
  const signs = nums.map((n, i) => {
    const g = group(O); g.visible = false; const front = label('?', { w: 512, h: 512, bg: ['#fff6d8', '#ffe0a0'], border: '#7a3a9a', bw: 24, radius: 60, fg: '#7a3a9a', size: 340, width: 0.9, lit: true });
    const back = label(String(n), { w: 512, h: 512, bg: ['#ffffff', '#e8f8ff'], border: '#1a6ac8', bw: 24, radius: 60, fg: '#1a3a7a', size: n > 99 ? 230 : 300, width: 0.9, lit: true });
    back.rotation.y = Math.PI; back.position.z = -0.01; g.add(front, back);
    mesh(cyl(0.025, 0.025, 0.6, 8), mat('#8a6a4a'), 0, -0.7, 0, g);
    return { g, x: (i - (k - 1) / 2) * Math.min(1.35, 6.4 / k), y: 3.4 + (i % 2) * 0.25, T0: times[i] };
  });
  const tentFor = signs.map((s, i) => (k === 1 ? 2 : [4, 3, 2, 1, 0][Math.round(i * 4 / (k - 1))]));
  const ink = new Particles(1400, { shape: 'smoke', add: false, drag: 1.4, grow: 4, opacity: 0.95, fadeOut: 0.75 });
  const inkT = last + (W ? 1.35 : 0.9);   // 鯨魚版：鯨魚先從面前掠過，章魚嚇一跳才噴墨
  ink.burst({ t: inkT, n: 1400, at: [0, 1.6, 0.4], r: 0.5, dir: [0, 0.1, 1], cone: 1.0, speed: [2, 9], life: [1.4, 2.4], size: [0.5, 1.3], colors: DEEP ? ['#1affd0', '#ff4fd8', '#4a8aff'] : ['#1a0a2a', '#2a0a3a', '#0a0a18'], k: 1, R });
  ink.done(); S.add(ink.points);
  const sp = new Particles(700, { shape: 'star', gravity: [0, 0.3, 0], drag: 1.3 });
  signs.forEach(s => sp.burst({ t: s.T0, n: 90, at: [s.x, s.y, 0.8], r: 0.4, speed: [0.8, 2.5], life: [0.5, 1.2], size: [0.03, 0.08], colors: ['#ffffff', '#bff4ff', '#fff1a8'], k: 3, R }));
  sp.done(); S.add(sp.points);
  const tmp = new THREE.Vector3(), sc = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.2);
  shot(keys, 0, 2.4, [-5, 1.0, 9], [0, 2.4, -1], [-1.5, 1.8, 7.4], [0, 2.4, 0], 44, 42, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.4 > 0.6) shot(keys, 2.4, f0, [1.4, 2.4, 3.2], [0, 2.4, -0.2], [1.0, 2.6, 2.8], [0, 2.5, -0.2], 38, 36);
  signs.forEach((s, i) => {
    const T0 = s.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.5;
    shot(keys, T0 - L, T0 - 0.3, [s.x * 0.5 + 1.6, s.y - 0.6, 4.6], [s.x, s.y - 0.2, 0.6], [s.x * 0.6 + 0.9, s.y - 0.4, 3.6], [s.x, s.y - 0.1, 0.6], 40, 38);
    shot(keys, T0 - 0.3, nx, [s.x, s.y + 0.1, 3.1], [s.x, s.y, 0.8], [s.x * 0.9, s.y + 0.15, 2.8], [s.x, s.y, 0.8], 38, 38, 'out');
  });
  shot(keys, last + 0.5, dur + 0.5, [0, 2.6, 6.4], [0, 2.6, 0], [0, 2.4, 4.8], [0, 2.2, 0], 44, 42, 'in');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.04 });
      U.value = t;
      const flee = ease.in(seg(t, inkT + 0.1, inkT + 1.2));
      O.position.set(0, 0.15 * Math.sin(t * 1.2) + flee * 9, -flee * 6);
      head.rotation.set(0.06 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 0.5), 0.05 * Math.sin(t * 1.3));
      head.scale.set(1 - 0.08 * bell(seg(t, inkT - 0.25, inkT + 0.1)), 1 + 0.1 * bell(seg(t, inkT - 0.25, inkT + 0.1)), 1);
      const blink = (t % 3.1) < 0.12 ? 1 : 0;
      lids.forEach(l => { l.rotation.x = blink ? 0.6 : -0.9; });
      mouth.scale.set(1, 1 + 0.6 * bell(seg(t, inkT - 0.2, inkT + 0.2)), 1);
      // 觸手
      signs.forEach(s2 => { s2.g.visible = false; });
      let id = 0;
      for (let ti = 0; ti < NT; ti++) {
        const a = ti / NT * TAU + 0.2, si = tentFor.indexOf(ti);
        P0.set(Math.cos(a) * 0.55, 1.35, -0.4 + Math.sin(a) * 0.5);
        if (si >= 0 && t > 0.6) {
          const sg = signs[si], up = smooth(seg(t, 1.0 + si * 0.25, 2.2 + si * 0.25));
          P2.set(lerp(Math.cos(a) * 2.6, sg.x, up), lerp(0.15, sg.y - 1.05, up), lerp(-0.4 + Math.sin(a) * 2.4, 0.75, up));
          P1.set((P0.x + P2.x) / 2 + Math.cos(a) * 0.8, lerp(0.3, (P0.y + P2.y) / 2 - 0.3, up), (P0.z + P2.z) / 2 + 0.4);
          sg.g.position.copy(P2).add(V3(0, 0.98, 0.02));
          const fl = ease.outBack(seg(t, sg.T0 - 0.1, sg.T0 + 0.25), 1.6);
          sg.g.rotation.set(0.05 * Math.sin(t * 2 + si), Math.PI * fl + 0.12 * Math.sin(t * 1.5 + si), 0.06 * Math.sin(t * 1.7 + si));
          sg.g.visible = up > 0.02 && flee < 0.6;
          sg.g.scale.setScalar(Math.max(0.01, up));
        } else {
          P2.set(Math.cos(a) * 2.6 + 0.2 * Math.sin(t * 1.4 + ti), 0.12 + 0.1 * Math.max(0, Math.sin(t * 2 + ti)), -0.4 + Math.sin(a) * 2.2);
          P1.set(Math.cos(a) * 1.4, 0.45 + 0.15 * Math.sin(t * 1.8 + ti * 2), -0.4 + Math.sin(a) * 1.3);
        }
        if (flee > 0) { P2.lerp(V3(P0.x * 1.2, P0.y - 1.6, P0.z * 1.2), flee); P1.lerp(V3(P0.x, P0.y - 0.8, P0.z), flee); }
        const tb = tubes[ti].update((u, out) => {
          const w = 0.2 * Math.sin(t * 3 + ti + u * 6) * u * (1 - 0.8 * u);
          out.set((1 - u) * (1 - u) * P0.x + 2 * (1 - u) * u * P1.x + u * u * P2.x + w, (1 - u) * (1 - u) * P0.y + 2 * (1 - u) * u * P1.y + u * u * P2.y, (1 - u) * (1 - u) * P0.z + 2 * (1 - u) * u * P1.z + u * u * P2.z + w * 0.5);
        }, rad);
        for (let j = 0; j < SK; j++) {
          const u = 0.2 + 0.76 * j / SK, i0 = Math.round(u * NS), r = rad(i0 / NS), n = tb.up[i0];
          T1.subVectors(tb.c[Math.min(NS, i0 + 1)], tb.c[i0 - 1]).normalize(); side.crossVectors(T1, n);
          for (const s2 of [-1, 1]) { sd.copy(n).multiplyScalar(0.85).addScaledVector(side, s2 * 0.53).normalize(); tmp.copy(tb.c[i0]).addScaledVector(sd, r * 0.98); const q3 = r * 0.3; suck.setMatrixAt(id++, m4.compose(tmp, sq.setFromUnitVectors(ZA, sd), sc.set(q3, q3, q3))); }
        }
      }
      suck.instanceMatrix.needsUpdate = true;
      weeds.forEach(w => w.segs.forEach((s2, j) => { s2.rotation.z = 0.12 * Math.sin(t * 1.3 + w.ph + j * 0.5); s2.rotation.x = 0.08 * Math.sin(t * 1.1 + w.ph * 2 + j * 0.4); }));
      fdat.forEach((f, i) => { const a = f.ph + t * f.sp * (1 + flee * 4), x = Math.cos(a) * f.r, z = -5.6 + Math.sin(a) * f.r * 0.55; m4.compose(tmp.set(x, f.y + fishY + 0.2 * Math.sin(t * 2 + i), z), q.setFromEuler(new THREE.Euler(0, -a - Math.PI / 2 + 0.25 * Math.sin(t * 9 + i), 0)), sc.set(1, 1, 1)); fishes.forEach(im => im.setMatrixAt(i, m4)); });
      fishes.forEach(im => { im.instanceMatrix.needsUpdate = true; });
      shafts.forEach((b, i) => { b.material.uniforms.o.value = 0.6 + 0.4 * Math.sin(t * 0.7 + i * 1.3); });
      if (W) {
        // 背景遠遠游過（往右），結尾從右邊轉回來從章魚前面掠過（往左）
        const back = seg(t, 0.5, last + 0.2), front = seg(t, last + 0.3, last + 2.0);
        if (t < last + 0.25) { W.g.position.set(lerp(-24, 24, back), 5.2 + 0.5 * Math.sin(t * 0.6), -14); W.g.rotation.set(0, 0, 0.04 * Math.sin(t)); W.g.scale.setScalar(W.A ? 1.25 : 1.6); }
        else { W.g.position.set(lerp(16, -16, front), 2.5 + 0.3 * Math.sin(t * 0.8), 1.9); W.g.scale.setScalar(W.A ? 0.85 : 1.2); W.g.rotation.set(0, Math.PI, 0.05 * Math.sin(t)); }
        if (W.A) W.A.pose('Swim', t * 0.8); else W.tail.rotation.y = 0.25 * Math.sin(t * 2);
      }
      bubbles.update(t); plank.update(t); ink.update(t); sp.update(t);
      const dark = (DEEP ? 0.5 : 1) * smooth(seg(t, inkT + 0.15, inkT + 0.6)) * (1 - 0.6 * smooth(seg(t, inkT + 1.2, dur)));
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: DEEP ? 1.4 : 0.8, exposure: (DEEP ? 1.15 : 1.05) - 0.5 * dark, vignette: 0.7 + 0.4 * dark, sat: 1.1, tint: [0.92, 1.0, 1.06] };
    }
  };
}

/* ======================================================================
   20. 武俠劍客：黃昏竹林 → 劍客瞬步、拔劍一閃 → 木樁斷開、卷軸展開寫號碼 → 收劍，自己的斗笠被劈成兩半
   ====================================================================== */
/* 演出變化：0 黃昏竹林、1 雪夜竹林（月光、雪地、飄雪）、2 櫻花庭院（春日、櫻花樹、粉紅花瓣） */
function sword(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'sword'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  const SKY = [{ top: '#2a1a4a', mid: '#d86a4a', bot: '#ffcf7a', sun: [0.2, 0.06, -1], sunCol: '#ffb060' }, { top: '#01030c', mid: '#0a1838', bot: '#2a3a66', sun: [0.2, 0.3, -1], sunCol: '#000000' }, { top: '#5a9ae0', mid: '#ffd6e4', bot: '#fff2f6', sun: [0.3, 0.25, -1], sunCol: '#fff0d8' }][V];
  sky(S, SKY);
  S.fog = new THREE.Fog(['#c86a4a', '#1a2a4a', '#ffd8e4'][V], 8, 34);
  if (V === 1) { const moon = mesh(sphere(1.6, 32, 20), glow('#f4f8ff', 1.8, { fog: false }), 6, 14, -30, S, false); const mh = halo('#bcd4ff', 14, 0.6); mh.position.copy(moon.position); S.add(mh); stars(S, 900, R); }
  const moss = canvasTex(512, 512, (g, w) => { g.fillStyle = '#4a5a2a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${60 + Math.random() * 60},${80 + Math.random() * 60},${30 + Math.random() * 20},.3)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  moss.wrapS = moss.wrapT = THREE.RepeatWrapping; moss.repeat.set(12, 12);
  ground(S, '#fff', { mat: V === 1 ? mat('#e4ecf8', { r: 0.85, cc: 0.2, sheen: '#ffffff' }) : mat(V === 2 ? '#d8f0c0' : '#ffffff', { map: moss, r: 0.95, cc: 0 }), r: 50 });
  lights(S, [{ key: '#ffb880', keyI: 2.4, keyPos: [3, 5, -8], rim: '#ffcf8a', rimI: 1.4, hemiSky: '#ffb090', hemiGround: '#2a2a14', hemiI: 0.6, size: 7 },
    { key: '#a8c4ff', keyI: 1.4, keyPos: [4, 9, -6], rim: '#dce8ff', rimI: 1.6, hemiSky: '#6a84c8', hemiGround: '#2a3448', hemiI: 0.55, size: 7 },
    { key: '#fff2e0', keyI: 2.2, keyPos: [3, 8, 4], rim: '#ffc0d8', rimI: 1.0, hemiSky: '#ffe0ec', hemiGround: '#4a5a3a', hemiI: 0.8, size: 7 }][V]);
  // 櫻花庭院：幾棵櫻花樹＋石燈籠
  if (V === 2) {
    const trunkM = mat('#5a3a32', { r: 0.8 }), blossom = ['#ffc0d4', '#ffd8e6', '#ff9abc'].map(c => mat(c, { r: 0.75, sheen: '#ffffff' }));
    for (const [x, z, sc] of [[-6.5, -4, 1.2], [6.2, -5, 1.4], [-3.4, -8, 1.0], [3.5, -9, 1.1], [-9, -1, 1.0], [9, -2, 1.1]]) {
      if (plant(S, 'sakura', 4.5 * sc, x, 0, z, x * 1.7)) continue;
      const tr = group(S, x, 0, z); tr.scale.setScalar(sc);
      mesh(cyl(0.14, 0.22, 2.6, 10), trunkM, 0, 1.3, 0, tr).rotation.z = 0.08;
      for (let j = 0; j < 9; j++) mesh(sphere(R.range(0.6, 1.0), 16, 12), R.pick(blossom), R.range(-1.2, 1.2), R.range(2.6, 3.6), R.range(-0.8, 0.8), tr);
      shadowAll(tr);
    }
    for (const x of [-3.2, 3.2]) { const l = group(S, x, 0, -2.2), st = mat('#9a9a92', { r: 0.9 }); mesh(rbox(0.5, 0.15, 0.5, 0.03), st, 0, 0.08, 0, l); mesh(cyl(0.09, 0.09, 0.7, 8), st, 0, 0.5, 0, l); mesh(rbox(0.42, 0.34, 0.42, 0.03), st, 0, 1.0, 0, l); mesh(rbox(0.3, 0.2, 0.44, 0.01), glow('#ffd88a', 1.6), 0, 1.0, 0, l, false); mesh(new THREE.ConeGeometry(0.45, 0.3, 4), st, 0, 1.32, 0, l).rotation.y = Math.PI / 4; }
  }
  S.userData.envI = 0.4;
  // 竹林
  const bambooTex = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#4a7a2a'); gr.addColorStop(0.5, '#8ab04a'); gr.addColorStop(1, '#3a6a22'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(30,50,10,.7)'; for (let y = 40; y < h; y += 110) g.fillRect(0, y, w, 6); });
  const bm = mat('#ffffff', { map: bambooTex, r: 0.5, cc: 0.4 });
  const NB = 140, bamboo = new THREE.InstancedMesh(cyl(0.1, 0.12, 12, 10), bm, NB), m4 = new THREE.Matrix4(), bdat = [];
  for (let i = 0; i < NB; i++) { let x = R.range(-16, 16), z = R.range(-18, 6); if (z > -3.2 && Math.abs(x) < 6) z -= 6; bdat.push({ x, z, s: R.range(0.7, 1.3), ph: R() * 6, lean: R.range(-0.06, 0.06) }); }
  S.add(bamboo);
  const node = new THREE.InstancedMesh(new THREE.TorusGeometry(0.112, 0.014, 6, 14), mat('#6a8a34', { r: 0.6 }), NB * 5), NY = [-5.2, -4.2, -3.2, -2.1, -0.9]; node.frustumCulled = false; S.add(node);
  const leafPts = new Particles(700, { shape: 'glow', add: false, gravity: [0, -0.4, 0], drag: 0.6, fadeIn: 0.1, fadeOut: 0.8, opacity: 0.9 });
  for (let i = 0; i < 700; i++) leafPts.add([R.range(-9, 9), R.range(4, 8), R.range(-10, 4)], [R.range(-0.4, 0.4), R.range(-0.8, -0.3), R.range(-0.2, 0.2)], -6 + R() * (dur + 6), R.range(5, 8), R.range(0.05, 0.1), R.pick([['#6a9a3a', '#a8b84a', '#d8a84a'], ['#ffffff', '#eef4ff', '#dce8ff'], ['#ffb0c8', '#ffd0e0', '#ff8ab0']][V]), V === 1 ? 1.4 : 1);
  const mist = new Particles(160, { shape: 'smoke', add: false, drag: 0, grow: 0.5, opacity: 0.25, fadeIn: 0.2, fadeOut: 0.7 });
  for (let i = 0; i < 160; i++) mist.add([R.range(-12, 12), R.range(0.1, 0.8), R.range(-12, 2)], [R.range(0.05, 0.2), 0, 0], -8 + R() * (dur + 8), R.range(8, 12), R.range(1.5, 3), ['#ffd8c0', '#b8c8e8', '#fff0f4'][V], 1);
  leafPts.done(); mist.done(); S.add(leafPts.points, mist.points);
  // 木樁＋卷軸
  const slotX = i => (i - (k - 1) / 2) * Math.min(1.7, 7 / k);
  const woodM = mat('#a8784a', { r: 0.7 }), postM = mat('#5a3a22', { r: 0.8 });
  const posts = nums.map((n, i) => {
    const x = slotX(i), g = group(S, x, 0, 0);
    mesh(cyl(0.12, 0.14, 1.3, 12), postM, 0, 0.65, 0, g);
    const lower = mesh(rbox(0.9, 0.55, 0.12, 0.03), woodM, 0, 1.55, 0, g);
    const upper = group(g, 0, 1.83, 0); mesh(rbox(0.9, 0.55, 0.12, 0.03), woodM, 0, 0.27, 0, upper);
    // 卷軸：掛在竹竿上，從上往下展開
    const sc = group(g, 0, 3.35, -0.25);
    mesh(cyl(0.035, 0.035, 1.25, 10), mat('#3a2010', { r: 0.4 }), 0, 0, 0, sc).rotation.z = Math.PI / 2;
    const paperTex = canvasTex(512, 900, (c, w, h) => { c.fillStyle = '#f6ecd0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8501a'; c.lineWidth = 16; c.strokeRect(24, 24, w - 48, h - 48); c.fillStyle = '#1a1010'; c.font = `900 ${n > 99 ? 250 : 330}px "Kaiti TC", "BiauKai", "DFKai-SB", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w / 2, h * 0.45); c.fillStyle = '#c81a1a'; c.fillRect(w / 2 - 60, h - 210, 120, 120); c.fillStyle = '#ffe0d0'; c.font = `900 70px ${ZH_FONT}`; c.fillText('中', w / 2, h - 148); });
    const paper = mesh(new THREE.PlaneGeometry(1.0, 1.75), mat('#ffffff', { map: paperTex, r: 0.8, side: THREE.DoubleSide }), 0, -0.9, 0, sc, false);
    const rod = mesh(cyl(0.04, 0.04, 1.15, 10), mat('#3a2010', { r: 0.4 }), 0, -0.02, 0, sc); rod.rotation.z = Math.PI / 2;
    return { g, upper, sc, paper, rod, paperTex, x, T0: times[i] };
  });
  // 劍客
  const robeC = ['#2a3a5a', '#f2f2f6', '#8a2a4a'][V];
  const P = human({ suit: robeC, pants: '#1a2236', skin: '#e8b890', hair: '#1c1418' }); S.add(P.g);
  // 長袍：下擺有褶、交領、寬袖；腰帶打結；束髮
  const rbM = mat(robeC, { r: 0.75, side: THREE.DoubleSide }), rg = lathe([[0.37, 0.1], [0.345, 0.3], [0.3, 0.55], [0.245, 0.76], [0.215, 0.86]], 64), rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), a = Math.atan2(z, x), f = 1 + 0.07 * Math.sin(a * 11) * (1 - rp.getY(i) / 0.86); rp.setXYZ(i, x * f, rp.getY(i), z * f * 0.88); }
  rg.computeVertexNormals(); mesh(rg, rbM, 0, 0, 0, P.g);
  const sash = mat('#b8302a', { r: 0.6 }), trimM = mat(['#c8a04a', '#8ab0e0', '#ffd8e4'][V], { r: 0.6 });
  mesh(cyl(0.224, 0.228, 0.1, 32), sash, 0, 0.86, 0, P.g).scale.z = 0.84; mesh(sphere(0.045, 14, 10), sash, 0.06, 0.86, 0.195, P.g); for (const s of [0, 1]) { const tl = mesh(rbox(0.05, 0.34, 0.012, 0.005), sash, 0.04 + s * 0.05, 0.69, 0.245, P.g); tl.rotation.set(-0.16, 0, 0.08 - s * 0.2); }
  for (const s of [-1, 1]) { const c = mesh(rbox(0.05, 0.42, 0.018, 0.007), trimM, s * 0.062, 0.62, 0.193, P.torso); c.rotation.set(-0.02, s * 0.25, s * 0.32); }
  P.arms.forEach(a => { mesh(lathe([[0.125, -0.46], [0.105, -0.34], [0.085, -0.18]], 24), rbM, 0, 0, 0, a); mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 28), trimM, 0, -0.46, 0, a).rotation.x = Math.PI / 2; });
  const bunM = mat('#1c1418', { r: 0.6 }); mesh(sphere(0.062, 16, 12), bunM, 0, 0.235, -0.09, P.head); mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 18), sash, 0, 0.205, -0.085, P.head).rotation.x = Math.PI / 2;
  const hatG = group(P.head, 0, 0.2, 0), hatM = mat('#d8b46a', { r: 0.8, side: THREE.DoubleSide });
  const halves = [0, 1].map(s => { const h = group(hatG); mesh(new THREE.ConeGeometry(0.55, 0.34, 36, 4, true, s * Math.PI, Math.PI), hatM, 0, 0.04, 0, h); const wv = mat('#a8803c', { r: 0.8 }); for (const f of [0.35, 0.65, 0.99]) { const rr = mesh(new THREE.TorusGeometry(0.55 * f, 0.008, 6, 30, Math.PI), wv, 0, 0.21 - 0.34 * f, 0, h); rr.rotation.set(Math.PI / 2, 0, s ? Math.PI / 2 : -Math.PI / 2); } return h; });
  const swordG = group(P.arms[0], 0, -0.58, 0.02);
  const blade = mesh(rbox(0.03, 0.95, 0.07, 0.01), metal('#eef2f8', 0.1), 0, -0.62, 0, swordG);
  mesh(rbox(0.16, 0.03, 0.12, 0.01), metal('#d8a84a', 0.25), 0, -0.12, 0, swordG);
  mesh(cyl(0.025, 0.025, 0.2, 8), mat('#3a1a10'), 0, 0.0, 0, swordG);
  shadowAll(P.g);
  // 三位劍客模型：紅甲武士、忍者、女忍者（刀握在右手）；沒載到就用上面程式畫的劍客
  const HR = makeActor(['samurai', 'ninja', 'kunoichi'][V], { height: [1.98, 1.84, 1.8][V] });
  if (HR) {
    P.g.children.forEach(c => { c.visible = false; }); P.g.add(HR.root);
    hold({ A: HR, root: HR.root }, 'R', makeSword([0.92, 0.72, 0.66][V], { w: 0.045, round: true, guard: ['#d8a84a', '#6a7080', '#c04a6a'][V], grip: ['#8a1a1a', '#14161c', '#3a1a3a'][V] }));
    S.add(hatG);   // 斗笠改成從天上飄下來，最後被一刀劈成兩半
  }
  // 刀光
  const arcTex = canvasTex(256, 32, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const arcs = posts.map(() => { const m = mesh(new THREE.RingGeometry(0.75, 0.95, 48, 1, 0, Math.PI * 0.9), new THREE.MeshBasicMaterial({ map: arcTex, color: new THREE.Color('#bfe8ff').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, S, false); m.renderOrder = 6; return m; });
  const sparks = new Particles(1200, { shape: 'spark', gravity: [0, -4, 0], drag: 1.5 });
  const chips = new Particles(600, { shape: 'glow', add: false, gravity: [0, -6, 0], drag: 0.8, opacity: 1 });
  posts.forEach(p => {
    sparks.burst({ t: p.T0 - 0.2, n: 120, at: [p.x, 1.83, 0.1], r: 0.3, flatY: 0.2, dir: [1, 0.3, 0.3], cone: 1.0, speed: [2, 6], life: [0.3, 0.7], size: [0.03, 0.06], colors: ['#ffffff', '#bfe8ff', '#ffe0a0'], k: 3, R });
    chips.burst({ t: p.T0 - 0.2, n: 60, at: [p.x, 1.83, 0.05], r: 0.35, flatY: 0.1, speed: [1, 3], life: [0.6, 1.0], size: [0.03, 0.06], colors: ['#c8985a', '#8a5a2a'], k: 1, R });
  });
  const hatT = last + 1.05;
  sparks.burst({ t: hatT, n: 120, at: HR ? [0.72, 1.75, 2.35] : [0, 2.3, 0], r: 0.3, speed: [1.5, 4], life: [0.3, 0.6], size: [0.03, 0.06], colors: ['#ffffff', '#bfe8ff'], k: 3, R });
  sparks.done(); chips.done(); S.add(sparks.points, chips.points);
  const m5 = new THREE.Matrix4(), NM = NY.map(y => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));
  const pose = (t) => { // 位置：每次瞬步到木樁前
    let x = -4.5, z = 0.4;
    posts.forEach((p, i) => { const a = p.T0 - 1.0, b = p.T0 - 0.5; if (t > a) { const u = ease.inOut(seg(t, a, b)); x = lerp(i ? posts[i - 1].x - 1.05 : -4.5, p.x - 1.05, u); } });
    if (t > last + 0.4) { const u = ease.inOut(seg(t, last + 0.4, last + 0.8)); x = lerp(posts[k - 1].x - 1.05, 0, u); z = lerp(0.4, 2.0, u); }
    return [x, z];
  };
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.15);
  shot(keys, 0, 2.2, [-6, 1.2, 8], [0, 1.8, -2], [-3.2, 1.4, 6], [-1, 1.6, 0], 40, 38, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [-3.2, 1.8, 1.6], [-4.5, 1.75, 0.4], [-3.4, 1.8, 1.4], [-4.5, 1.8, 0.4], 32, 28);
  posts.forEach((p, i) => {
    const T0 = p.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.4;
    shot(keys, T0 - L, T0 - 0.25, [p.x - 2.6, 0.5, 3.2], [p.x - 0.4, 1.4, 0.6], [p.x - 1.6, 0.6, 3.0], [p.x, 1.5, 0.4], 42, 44, 'lin');
    shot(keys, T0 - 0.25, nx, [p.x + 0.4, 2.1, 3.4], [p.x, 2.4, -0.2], [p.x + 0.25, 2.3, 3.0], [p.x, 2.55, -0.25], 40, 38, 'out');
  });
  if (HR) {   // 模型版：退遠一點，人和斗笠都拍得到
    shot(keys, last + 0.4, hatT + 0.1, [1.0, 1.3, 6.6], [0.2, 1.35, 2.0], [0.7, 1.4, 6.1], [0.3, 1.4, 2.0], 36, 36, 'inOut');
    keys.push({ t: dur + 0.5, p: [-0.3, 1.5, 5.4], l: [0.1, 1.25, 2.0], fov: 36, e: 'inOut' });
  } else {
  shot(keys, last + 0.4, hatT + 0.1, [0.6, 1.5, 4.6], [0, 1.4, 2.0], [0.3, 1.75, 3.9], [0, 1.75, 2.0], 36, 32, 'inOut');
  shot(keys, hatT + 0.1, dur + 0.5, [0.2, 1.8, 3.9], [0, 1.6, 2.0], [0.2, 1.7, 4.2], [0, 1.5, 2.0], 32, 36);
  }
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.03 });
      bdat.forEach((b, i) => { const sw = 0.025 * Math.sin(t * 0.8 + b.ph) + b.lean; bamboo.setMatrixAt(i, m4.compose(V3(b.x, 6 * b.s, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(sw * 0.5, 0, sw)), V3(b.s, b.s, b.s))); for (let j = 0; j < 5; j++) node.setMatrixAt(i * 5 + j, m5.copy(m4).multiply(NM[j])); });
      bamboo.instanceMatrix.needsUpdate = true; node.instanceMatrix.needsUpdate = true;
      const [x, z] = pose(t), dash = Math.max(0, ...posts.map(p => bell(seg(t, p.T0 - 1.0, p.T0 - 0.5))));
      P.g.position.set(x, 0, z); P.g.rotation.y = t > last + 0.5 ? lerp(Math.PI / 2, 0, smooth(seg(t, last + 0.5, last + 0.8))) : Math.PI / 2;
      P.torso.rotation.x = 0.35 * dash;
      if (HR) {
        // 站定拔刀 → 衝到木樁前 → 斜劈（單數、雙數次用不同刀法）→ 收勢；最後面向鏡頭劈斗笠、行禮
        const i = posts.findIndex(p => t < p.T0 + 0.75), q = i < 0 ? null : posts[i], st = q ? q.T0 - (i % 2 ? 0.66 : 0.64) : hatT - 0.52, run = q ? smooth(seg(t, q.T0 - 1.05, q.T0 - 0.92)) * (1 - smooth(seg(t, q.T0 - 0.62, q.T0 - 0.46))) : 0;
        const cut = q ? smooth(seg(t, st, st + 0.16)) * (1 - smooth(seg(t, q.T0 + 0.35, q.T0 + 0.75))) : smooth(seg(t, st, st + 0.16)) * (1 - smooth(seg(t, hatT + 0.45, hatT + 0.75))), bow = smooth(seg(t, hatT + 0.5, hatT + 0.8)), base = (1 - cut) * (1 - run);
        HR.blend([[t < 1.2 ? 'Idle' : 'Ready', t, base * (1 - bow)], ['Run', t * 1.25, run], [q && i % 2 === 0 ? 'Slash' : 'Slash2', t - st, cut, false], [V === 1 ? 'Proud' : 'Bow', t - hatT - 0.5, base * bow, V === 1]]);
        const fl = Math.max(0, hatT - t);
        hatG.visible = t > last + 0.45; hatG.position.set(0.72 + 0.12 * Math.sin(fl * 7), 1.7 + 1.5 * fl, 2.35); hatG.rotation.set(0.35 * Math.sin(fl * 5), fl * 3, 0.3 * Math.sin(fl * 6 + 1));
      }
      // 揮劍：舉高 → 斜劈
      const sl = posts.map(p => ({ up: smooth(seg(t, p.T0 - 0.6, p.T0 - 0.3)), cut: ease.out(seg(t, p.T0 - 0.28, p.T0 - 0.14)), rec: smooth(seg(t, p.T0 + 0.1, p.T0 + 0.6)) }));
      let ax = -0.3, az = 0.1;
      sl.forEach(s => { if (s.up > 0 && s.rec < 1) { ax = lerp(-0.3, -2.9, s.up); ax = lerp(ax, -0.6, s.cut); az = lerp(0.1, 0.9, s.cut); ax = lerp(ax, -0.3, s.rec); az = lerp(az, 0.1, s.rec); } });
      const hs = smooth(seg(t, hatT - 0.35, hatT - 0.1)) * (1 - smooth(seg(t, hatT + 0.1, hatT + 0.4)));
      ax = lerp(ax, -3.1, hs);
      P.arms[0].rotation.set(ax, 0, -az); P.arms[1].rotation.set(-0.4 * dash, 0, 0.3);
      if (!HR) swordG.visible = !(t > hatT + 0.45);
      posts.forEach((p, i) => {
        const T0 = p.T0, cu = seg(t, T0 - 0.15, T0 + 0.9);
        p.upper.position.set(0.55 * ease.in(cu), 1.83 - 1.3 * ease.in(cu) * (cu > 0 ? 1 : 0), 0.15 * cu); p.upper.rotation.z = -1.4 * ease.in(cu);
        p.upper.visible = cu < 0.98;
        const un = ease.out(seg(t, T0 - 0.02, T0 + 0.45));
        p.paper.visible = un > 0.02; p.paper.scale.y = Math.max(0.01, un); p.paper.position.y = -0.9 * un - 0.02;
        p.rod.position.y = -1.78 * un - 0.02;
        p.sc.rotation.z = 0.03 * Math.sin(t * 1.5 + i);
        const a = arcs[i], ar = seg(t, T0 - 0.24, T0 + 0.15);
        a.visible = ar > 0 && ar < 1; a.position.set(p.x - 0.2, 1.85, 0.25); a.rotation.set(0, 0, -0.5 + ar * 0.4); a.material.opacity = 1 - ar;
        a.scale.setScalar(0.9 + 0.3 * ar);
      });
      // 斗笠被切半
      const hc = seg(t, hatT + 0.2, hatT + 0.95);
      halves.forEach((h, j) => { const s = j ? 1 : -1; h.position.set(s * 0.45 * ease.in(hc), -1.6 * ease.in(hc), 0); h.rotation.set(0, 0, s * 1.3 * ease.in(hc)); });
      P.ey.forEach(e => { e.e.scale.y = t > hatT + 0.3 && t < hatT + 0.45 ? 0.15 : 1; e.e.scale.x = e.e.scale.z = 1 + 0.25 * smooth(seg(t, hatT + 0.5, hatT + 0.8)); });
      sparks.update(t); chips.update(t); leafPts.update(t); mist.update(t);
      const cf = cutFx(t, cuts);
      const flashCut = 0.22 * peak(t, times, -0.24, -0.08);
      return { flash: cf.flash + flashCut, zoom: Math.max(cf.zoom, 0.12 * dash), bloom: V === 1 ? 1.1 : 0.9, exposure: V === 1 ? 1.1 : 1.0, vignette: 0.7, sat: 1.12, tint: [[1.06, 0.98, 0.92], [0.94, 0.98, 1.08], [1.04, 0.98, 1.0]][V], ca: 0.008 * dash };
    }
  };
}

export const SCENES = { pizza, ufo, dive, octopus, sword };
