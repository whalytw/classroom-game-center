/* 賓果連線 — 3D 開獎動畫（十七）：外星飛碟的第 2、3 種演出（第 1 種「月夜農場」仍用 bg-3d-a4.js 的 ufo）
   1 麥田圈舞會：三個外星人下飛碟，繞著圈子一路跑、麥子跟著一路倒 → 鏡頭拉到空中 → 三個人同時一跺腳，號碼在麥田裡倒出來、發光 → 農夫衝出來大叫，外星人鞠躬走人
   2 拔河搶母雞：光束往上吸、農夫拉著繩子往下扯 → 飛碟被拉歪、過熱冒煙 → 艙門「碰」一聲彈開，掉出號碼球 → 最後母雞掉在農夫頭上，飛碟冒著煙歪歪斜斜逃走
   模型沒載到時，改用原本的飛碟。 */
import { THREE } from './bg-3d.js?v=bg27';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, cyl, mesh, group, canvasTex, ball, faceNumber, halo, sky, stars, ground, lights, beamCone, Particles, Confetti, Debris, shockRing, cutFx, NUM_FONT } from './bg-3d-kit.js?v=bg27';
import { makeActor, clipOf, hasModel } from './bg-3d-models.js?v=bg27';
import { Tube, barn as makeBarn, hayBale, moonDisc } from './bg-3d-parts.js?v=bg27';
import { cast, pace, cam0, shot, rigOf, peak, settleSpin, TAU, V3 } from './bg-3d-cast.js?v=bg27';
import { SCENES as OLD, nightFarm, makeSaucer } from './bg-3d-a4.js?v=bg27';
import { say } from './bg-3d-b2.js?v=bg27';

const PI = Math.PI;

/* ======================================================================
   1. 麥田圈舞會
   ====================================================================== */
/* 麥子：每一株都有「幾秒倒下、往哪邊倒、倒下後亮不亮」，彎曲由顯示卡計算 */
function wheat(S, list, U, stems = 1) {
  const pos = [], col = [], idx = [], stem = new THREE.Color('#a87f2c'), root = new THREE.Color('#4a4218'), ear = new THREE.Color('#e0963a'), tip = new THREE.Color('#ffd98a'), v = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let q = 0; q < stems; q++) {   // 一株＝一片莖＋三稜的麥穗；外圍用一叢四株
    const ox = stems > 1 ? Math.cos(q * 1.9) * 0.1 : 0, oz = stems > 1 ? Math.sin(q * 1.9) * 0.1 : 0, h = stems > 1 ? 0.9 + 0.07 * (q % 3) : 1, a = q * 1.1, c = Math.cos(a) * 0.009, z = Math.sin(a) * 0.009, S0 = [0, 0.36, 0.7].map((y, i) => [v(ox - c, y * h, oz - z, i ? stem : root), v(ox + c, y * h, oz + z, i ? stem : root)]); for (let i = 0; i < 2; i++) idx.push(S0[i][0], S0[i][1], S0[i + 1][1], S0[i][0], S0[i + 1][1], S0[i + 1][0]);
    const rings = [[0.64, 0.007, stem], [0.71, 0.021, ear], [0.82, 0.019, ear]].map(([y, r, k]) => [0, 1, 2].map(j => v(ox + Math.cos(a + j * 2.094) * r, y * h, oz + Math.sin(a + j * 2.094) * r, k))), t = v(ox, 0.97 * h, oz, tip);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const n = (j + 1) % 3; idx.push(rings[i][j], rings[i + 1][j], rings[i + 1][n], rings[i][j], rings[i + 1][n], rings[i][n]); } for (let j = 0; j < 3; j++) idx.push(rings[2][j], t, rings[2][(j + 1) % 3]);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  const n = list.length, aF = new Float32Array(n), aD = new Float32Array(n), aG = new Float32Array(n), aY = new Float32Array(n), m4 = new THREE.Matrix4();
  const M = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), I = new THREE.InstancedMesh(g, M, n); list.forEach((o, i) => { aF[i] = o.f; aD[i] = o.d; aG[i] = o.g; aY[i] = (i * 2.399) % TAU; I.setMatrixAt(i, m4.makeScale(o.w, o.h, o.w).setPosition(o.x, 0, o.z)); });
  g.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 1)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(aD, 1)); g.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 1)); g.setAttribute('aY', new THREE.InstancedBufferAttribute(aY, 1)); I.frustumCulled = false;
  M.onBeforeCompile = s => {
    s.uniforms.uT = U; s.vertexShader = 'uniform float uT; attribute float aF, aD, aG, aY; varying float vG;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; transformed.xz = mat2(cos(aY), sin(aY), -sin(aY), cos(aY)) * position.xz; vec3 ip = instanceMatrix[3].xyz; float k = smoothstep(aF, aF + .24, uT); k += .07 * sin(k * 9.) * (1. - k); float yy = position.y, an = k * 1.42 * (.55 + .45 * smoothstep(0., .35, yy));
      vec2 wind = vec2(sin(uT * 1.7 + ip.x * .7 + ip.z * .4), cos(uT * 1.3 + ip.z * .9)) * .06 * yy * yy * (1. - k); transformed.y = yy * cos(an) + .02 * k; transformed.xz += vec2(cos(aD), sin(aD)) * yy * sin(an) + wind; vG = aG * smoothstep(aF, aF + .3, uT);`);
    s.fragmentShader = 'varying float vG;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.3, 1.1, .8) * vG;');
  };
  S.add(I); return I;
}
function cropDance(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'crop'), last = times[k - 1], S = new THREE.Scene(), D = 6.7, cx = i => (i - (k - 1) / 2) * D, RR = 2.55, uT = { value: 0 };
  sky(S, { top: '#040a24', mid: '#142a5a', bot: '#3a4a78', sun: [-0.5, 0.35, -0.8], sunCol: '#000000' }); stars(S, 1500, R); S.fog = new THREE.Fog('#16264a', 26, 90); moonDisc(S, 20, 24, -72, 5, { k: 1.1, hs: 5.5, hk: 0.4 });
  const soil = canvasTex(256, 256, (g, w) => { g.fillStyle = '#5a4a20'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${120 + (i * 7) % 70},${95 + (i * 5) % 50},${30 + i % 30},.5)`; g.fillRect((i * 71) % w, (i * 137) % w, 2, 6); } }); soil.wrapS = soil.wrapT = THREE.RepeatWrapping; soil.repeat.set(70, 70); ground(S, '#fff', { mat: mat('#ffffff', { map: soil, r: 1, cc: 0 }), r: 90 });
  lights(S, { key: '#b8c8ff', keyI: 1.7, keyPos: [8, 12, -4], rim: '#6a8aff', rimI: 0.9, hemiSky: '#6a80d0', hemiGround: '#3a3418', hemiI: 0.95, size: 9 }); S.userData.envI = 0.35;
  const W2 = D * k / 2; makeBarn(S, -W2 - 5, -13, { lit: true }); for (const [x, z] of [[W2 + 1, -12], [W2 + 2.6, -12.6], [W2 + 6, -11]]) hayBale(S, x, z, 0.75, 1.1, x);
  // 每個號碼在麥田裡的形狀：外圈由外星人跑過時倒下；號碼的部分要到 T0 才倒（之前完全看不出來）
  const CW = 128, ZS = 1.14, masks = nums.map(n => { const c = document.createElement('canvas'); c.width = c.height = CW; const g = c.getContext('2d'), s = String(n); g.font = `900 ${s.length > 1 ? 88 : 106}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, CW / 2, CW / 2 + 5); return g.getImageData(0, 0, CW, CW).data; }), SQ = 4.4;
  const TH0 = [PI * 0.17, PI * 0.17 + TAU / 3, PI * 0.17 + 2 * TAU / 3], RUN0 = -2.05, RUNL = 1.38, list = [], step = X.mobile ? 0.17 : 0.118;
  const put = (x, z, w, h) => {
    let f = 1e6, d = R() * TAU, g = 0; const i = Math.round(x / D + (k - 1) / 2);
    if (i >= 0 && i < k) { const dx = x - cx(i), dz = z, r = Math.hypot(dx, dz), T0 = times[i]; let th = Math.atan2(dz, dx);
      if (r > 2.3 && r < 2.8) { let p = (th - TH0[0]) / (TAU / 3); p = p - Math.floor(p); f = T0 + RUN0 + RUNL * p + R.range(0, 0.05); d = th + PI / 2 + R.range(-0.25, 0.25); g = 0.1; }
      else if (r < 2.25) { const px = Math.floor((dx / SQ + 0.5) * CW), pz = Math.floor((dz / ZS / SQ + 0.5) * CW); if (px >= 0 && px < CW && pz >= 0 && pz < CW && masks[i][(pz * CW + px) * 4 + 3] > 120) { f = T0 + 0.01 + r * 0.05; d = th + R.range(-0.5, 0.5); g = 0.9; } }
      else for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + 0.26; if (Math.hypot(dx - Math.cos(a) * 3.12, dz - Math.sin(a) * 3.12) < 0.24) { f = T0 - 0.62 + q * 0.05; g = 0.1; d = a + q; } } }
    list.push({ x, z, w: w * R.range(0.85, 1.2), h: h * R.range(0.86, 1.12), f, d, g });
  };
  for (let x = -W2; x < W2; x += step) for (let z = -3.45; z < 3.45; z += step) put(x + R.range(-0.5, 0.5) * step, z + R.range(-0.5, 0.5) * step, X.mobile ? 1.9 : 1.35, 1); const near = list.splice(0);
  for (let x = -W2 - 9; x < W2 + 9; x += 0.31) for (let z = -11; z < 6.6; z += 0.31) { if (Math.abs(x) < W2 && Math.abs(z) < 3.45) continue; if ((X.mobile || z < -6) && R() < 0.5) continue; put(x + R.range(-0.15, 0.15), z + R.range(-0.15, 0.15), 1.5, 1.02); }
  wheat(S, near, uT); wheat(S, list, uT, 4);
  // 號碼底下的光：T0 才亮
  const marks = nums.map((n, i) => { const t = canvasTex(512, 512, (g, w) => { const s = String(n); g.clearRect(0, 0, w, w); g.fillStyle = '#fff'; g.font = `900 ${s.length > 1 ? 352 : 424}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#fff'; g.shadowBlur = 22; g.fillText(s, w / 2, w / 2 + 20); }), m = mesh(new THREE.PlaneGeometry(SQ, SQ * ZS), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, color: new THREE.Color('#9affe4').multiplyScalar(1.9) }), cx(i), 0.24, 0, S, false); m.rotation.x = -PI / 2; const ring = shockRing('#8affd8', 1.4); ring.rotation.x = -PI / 2; ring.position.set(cx(i), 0.95, 0); S.add(ring); return { m, ring }; });
  const { U, alien, GA, bulbs, under, uL } = makeSaucer(S), beam = beamCone('#6affd0', 0.55, 1.7, 1, 0.9); S.add(beam); const sL = new THREE.PointLight('#a8ffe0', 0, 16, 1.2); S.add(sL);
  const AL = [0, 1, 2].map(() => { const A = makeActor('greyalien', { height: 1.7 }), g = group(S); g.add(A.root); return { A, g }; }), FM = cast('farmer', { height: 1.8 }); S.add(FM.root);
  const E0 = last + 1.05, UPT = last + 2.35, WIDE = last + 3.05;
  const sp = new Particles(1500, { shape: 'star', gravity: [0, -1.5, 0], drag: 1.3 }), chaff = new Particles(1400, { shape: 'glow', add: false, gravity: [0, -1.6, 0], drag: 1.6, opacity: 0.9 }), dust = new Particles(420, { shape: 'glow', drag: 0, fadeIn: 0.2, fadeOut: 0.6 });
  nums.forEach((_, i) => { const T0 = times[i]; for (let q = 0; q < 24; q++) for (let j = 0; j < 3; j++) { const a = TH0[j] + TAU / 3 * q / 24; chaff.burst({ t: T0 + RUN0 + RUNL * q / 24, n: 4, at: [cx(i) + Math.cos(a) * RR, 0.6, Math.sin(a) * RR], r: 0.2, dir: [0, 1, 0], cone: 0.9, speed: [0.5, 1.7], life: [0.5, 1.0], size: [0.025, 0.055], colors: ['#ffe08a', '#d8b04a'], k: 1.2, R }); } sp.burst({ t: T0 + 0.02, n: 180, at: [cx(i), 0.5, 0], r: 1.6, flatY: 0.1, dir: [0, 1, 0], cone: 0.7, speed: [1, 3.6], life: [0.6, 1.4], size: [0.05, 0.13], colors: ['#8affd8', '#ffffff', '#ffe9a0'], k: 3, R }); });
  const bem = (t0, t1, x, z) => { for (let j = 0; j < 150; j++) dust.add([x + R.range(-0.9, 0.9), R.range(0, 1.4), z + R.range(-0.9, 0.9)], [0, R.range(1.4, 3), 0], lerp(t0, t1, R()), R.range(0.6, 1.2), R.range(0.03, 0.07), '#bfffe8', 2); }; bem(1.4, 2.2, cx(0), 0); bem(UPT - 0.1, UPT + 0.7, cx(k - 1), 0); for (const P of [sp, chaff, dust]) { P.done(); S.add(P.points); }
  const beep = say(S, '嗶嗶～♪', '#5affc0', '#0a5a4a', 0.95), my = say(S, '我的麥田！', '#ff6a4a', '#8a1a08', 1.35), cam = cam0(), keys = [], ST = -2.2;
  shot(keys, 0, times[0] + ST, [cx(0) + 4.4, 1.5, 9.4], [cx(0) - 1.6, 4.2, -5], [cx(0) + 1.6, 1.75, 7.0], [cx(0), 1.9, 0], 50, 44, 'inOut');
  nums.forEach((_, i) => {
    const T0 = times[i], c = cx(i), st = T0 + ST;
    if (i % 2 === 0) { shot(keys, st, T0 - 1.3, [c + 2.4, 2.35, 6.4], [c + 1.5, 0.75, 1.4], [c + 0.3, 2.25, 6.0], [c + 0.4, 0.75, 1.6], 42, 42, 'lin'); keys.push({ t: T0 - 0.58, p: [c - 1.6, 2.35, 6.3], l: [c - 1.3, 0.75, 1.4], fov: 42, e: 'lin' }); }
    else { const P = b => { const a = TH0[0] + TAU / 3 * clamp01((b - RUN0) / RUNL), h = a + 1.15; return [[c + Math.cos(h) * 3.5, 2.3, Math.sin(h) * 3.5], [c + Math.cos(a) * RR, 0.85, Math.sin(a) * RR]]; }; keys.push({ t: st, p: P(ST)[0], l: P(ST)[1], fov: 46, cut: true }); for (const b of [-1.7, -1.35, -1.0, -0.6]) keys.push({ t: T0 + b, p: P(b)[0], l: P(b)[1], fov: 46, e: 'lin' }); }
    shot(keys, T0 - 0.58, T0 + 0.1, [c + 1.0, 7.6, 6.2], [c, 0, 0.6], [c + 0.25, 9.0, 5.5], [c, 0, 0.62], 42, 40, 'out'); keys.push({ t: Math.min(T0 + 0.98, i < k - 1 ? times[i + 1] + ST - 0.01 : 99), p: [c - 0.15, 9.5, 5.3], l: [c, 0, 0.62], fov: 40, e: 'lin' });
  });
  const cl = cx(k - 1); shot(keys, E0 - 0.05, UPT, [cl + 2.0, 1.75, 7.0], [cl + 2.3, 1.2, 1.2], [cl + 1.2, 1.7, 7.4], [cl + 1.5, 1.35, 0.8], 44, 45, 'inOut'); keys.push({ t: WIDE - 0.02, p: [cl + 1.4, 1.6, 8.4], l: [cl + 0.9, 2.7, 0], fov: 48, e: 'inOut' });
  const WH = Math.max(11.5, (D * k + 2.5) / 2 / (Math.tan(23 * PI / 180) * 1.72)); shot(keys, WIDE, dur + 0.3, [0, WH * 0.82, WH * 0.62], [0, 0, 0.8], [0, WH * 0.9, WH * 0.5], [0, 0, WH * 0.05], 46, 46, 'out');
  const { rig, cuts } = rigOf(keys), col = new THREE.Color();
  return {
    scene: S, camera: cam,
    update(t, H) {
      uT.value = t; let i = 0; while (i < k - 1 && t > times[i + 1] + ST) i++; const T0 = times[i], b = t - T0, c = cx(i), end = t > E0 - 0.05;
      rig(cam, t, { shake: H.shake + 0.09 * peak(t, times, -0.02, 0.35), hand: 0.03 });
      // 飛碟：停在圈子後上方打光；開場放人、結尾收人
      const arr = ease.out(seg(t, 0.2, 1.4)), off = ease.in(seg(t, WIDE - 0.05, WIDE + 0.9)), over = Math.max(1 - smooth(seg(t, 2.1, 2.6)), smooth(seg(t, E0, E0 + 0.5))), ux = lerp(-16, c, arr) - 26 * off, uy = lerp(10, 4.9, arr) + 9 * off + 0.12 * Math.sin(t * 2.1), uz = lerp(lerp(-9, 0, arr), -3.5, 1 - over) - 8 * off; U.position.set(ux, uy, uz); U.rotation.set(0.05 * Math.sin(t * 1.3), t * 0.6, 0.05 * Math.cos(t * 1.1) + 0.3 * off); U.visible = t < WIDE + 0.85;
      alien.rotation.y = -t * 0.6 + 0.4 * Math.sin(t * 0.8); GA?.pose(end ? 'Wave' : 'Dance', t); bulbs.forEach((q, j) => q.material.color.copy(col.setHSL((j / 16 + t * 0.4) % 1, 1, 0.6)).multiplyScalar(3));
      const on = Math.max(smooth(seg(t, 1.35, 1.5)) * (1 - smooth(seg(t, 2.15, 2.35))), smooth(seg(t, UPT - 0.15, UPT)) * (1 - smooth(seg(t, UPT + 0.6, UPT + 0.75)))); beam.visible = on > 0.01; beam.material.uniforms.o.value = on * (0.8 + 0.2 * Math.sin(t * 20)); beam.scale.set(1, uy - 0.25, 1); beam.position.set(ux, (uy - 0.25) / 2, uz); under.material.color.setRGB(0.42, 1, 0.82).multiplyScalar(1 + 3 * on); uL.intensity = 14 * Math.max(on, 0.35); sL.position.set(c, 3.4, 0.6); sL.intensity = 14 * smooth(seg(t, 1.2, 1.8)) * (1 - 0.72 * Math.max(0, ...times.map(q => smooth(seg(t, q - 0.6, q - 0.1)) * (1 - smooth(seg(t, q + 0.95, q + 1.0))))));
      marks.forEach((m, j) => { const a = t - times[j]; m.m.visible = a > 0; m.m.material.depthTest = cam.position.y < 5; m.m.material.opacity = smooth(seg(a, 0, 0.18)) * (0.8 + 0.15 * (1 - seg(a, 0.1, 0.9)) + 0.05 * Math.sin(t * 5)); m.ring.userData.anim(t, times[j], 7.5, 0.6); });
      // 三個外星人
      AL.forEach(({ A, g }, j) => {
        const a0 = TH0[j]; let x, y = 0, z, ry; g.visible = t > 1.4 && t < UPT + 0.72; if (!g.visible) return;
        if (t < 2.75 && i === 0 && b < RUN0) { const dn = ease.out(seg(t, 1.45 + 0.08 * j, 2.15 + 0.08 * j)), go = smooth(seg(t, 2.25, T0 + RUN0)), r = lerp(0.75, RR, go); x = c + Math.cos(a0) * r; z = Math.sin(a0) * r; y = lerp(3.9, 0, dn); ry = dn < 1 ? t * 5 + j : Math.atan2(Math.cos(a0), Math.sin(a0)); if (dn < 1) A.pose('Fly', t); else A.pose('Run', (r - 0.75) / pace('Run', 1.7)); }
        else if (b < RUN0 + RUNL) { const p = seg(b, RUN0, RUN0 + RUNL), a = a0 + TAU / 3 * p; x = c + Math.cos(a) * RR; z = Math.sin(a) * RR; ry = Math.atan2(-Math.sin(a), Math.cos(a)); A.pose('Run', RR * TAU / 3 * p / pace('Run', 1.7) + j * 0.2); y = 0.02; }
        else if (!end) { const a = a0 + TAU / 3, up = bell(seg(b, -0.42, 0.0)); x = c + Math.cos(a) * RR; z = Math.sin(a) * RR; y = 0.75 * up; const inn = Math.atan2(-Math.cos(a), -Math.sin(a)), run = Math.atan2(-Math.sin(a), Math.cos(a)); let dr = inn - run; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); ry = run + dr * smooth(seg(b, RUN0 + RUNL, -0.42)); if (b < 0) A.pose('Stomp', Math.max(0, b + 0.65)); else A.pose('Dance', b + j * 0.12); }
        else { const a = a0 + TAU / 3, q = ease.in(seg(t, UPT, UPT + 0.7)), m = smooth(seg(t, E0, E0 + 0.6)), r = lerp(RR, 1.15, m); x = c + Math.cos(a) * r; z = Math.sin(a) * r; y = 3.9 * q; const inn = Math.atan2(-Math.cos(a), -Math.sin(a)); ry = lerp(inn, 0.75, m) + 6 * q; if (q > 0) A.pose('Fly', t); else if (m < 1) A.pose('Run', (RR - r) / pace('Run', 1.7)); else if (t < E0 + 0.72) A.pose('Idle', t); else A.pose('Bow', t - E0 - 0.72, false); g.scale.setScalar(1 - 0.55 * q); }
        if (t < UPT) g.scale.setScalar(1); g.position.set(x, y, z); g.rotation.y = ry;
      });
      // 農夫：聽到聲音衝出來
      FM.root.visible = t > E0 - 0.1; if (FM.root.visible) { const q = seg(t, E0 - 0.1, E0 + 0.55), sc = E0 + 0.55; FM.at(cl + lerp(6.4, 3.55, q), 0, lerp(0.8, 1.5, q), q < 1 ? -1.35 : lerp(-1.35, -0.95, seg(t, sc, sc + 0.2))); FM.act(t, [[-1, 'Run', true, Math.hypot(2.85, 0.7) / 0.65 / pace('Run', 1.78)], [sc, 'Scared', false], [UPT + 0.1, 'LookUp']], 0.16); }
      my(t < WIDE ? t : -1, E0 + 0.6, cl + 3.6, 2.45, 1.6, cam); beep(t < WIDE ? t : -1, E0 + 1.0, cl - 0.8, 2.3, 0.6, cam); sp.update(t); chaff.update(t); dust.update(t);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.2 * peak(t, times, -0.02, 0.22)), zoom: cf.zoom, bloom: 1.05, exposure: 1.12, vignette: 0.6, sat: 1.12, tint: [0.95, 1.0, 1.06] };
    }
  };
}
const clamp01 = v => Math.max(0, Math.min(1, v));

/* ======================================================================
   2. 拔河搶母雞
   ====================================================================== */
function tugWar(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'tug'), last = times[k - 1], { S, flies, cows, winL } = nightFarm(R, true, 4.2); cows.forEach((c, i) => c.g.position.set([4.9, -5.2, 6.6][i], 0, [-1.6, -1.6, -2.2][i]));
  const UX = -2.0, UZ = -0.35, UY = 4.7, { U, alien, GA, bulbs, under, uL, dome } = makeSaucer(S), hull = U.children[0].material; hull.emissive = new THREE.Color('#ff2a0a'); hull.emissiveIntensity = 0; dome.material = dome.material.clone();
  const beam = beamCone('#6affd0', 0.55, 1.35, 1, 0.9); S.add(beam); const hen = makeActor('hen', { height: 0.95 }), hg = group(S); hg.add(hen.root); const F = cast('farmer', { height: 1.8 }); S.add(F.root);
  // 艙門：掛在飛碟前緣，過熱時一直抖，T0 彈開
  const hatch = group(U, 0, 0.0, 0); const hp = group(S), hd = group(hp, 0, -0.02, 0.02); mesh(rbox(0.86, 0.36, 0.05, 0.05), metal('#d8dee8', 0.22), 0, 0.16, 0, hd); mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 24), metal('#ffb02a', 0.3), 0, 0.16, 0.04, hd); mesh(rbox(0.94, 0.44, 0.05, 0.05), glow('#120808', 1), 0, 0.14, -0.05, hp, false); for (const s of [-1, 1]) mesh(cyl(0.022, 0.022, 0.1, 10), metal('#8a94a8', 0.3), s * 0.3, -0.03, 0.02, hp).rotation.z = PI / 2;
  const ropeM = mat('#ffffff', { map: (() => { const t = canvasTex(32, 64, (g, w, h) => { g.fillStyle = '#d8b070'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6030'; g.lineWidth = 7; for (let i = -2; i < 5; i++) { g.beginPath(); g.moveTo(0, i * 22); g.lineTo(w, i * 22 + 26); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 46); return t; })(), r: 0.85 }), rope = new Tube(80, 8), rm = mesh(rope.geometry, ropeM, 0, 0, 0, S); rm.frustumCulled = false; rm.castShadow = true;
  const slot = i => (i - (k - 1) / 2) * 0.92, BZ = 2.35, balls = nums.map((n, i) => { const b = faceNumber(ball(n, 0.3)), h = halo('#ffe9a8', 1.6, 1.2); S.add(b, h); return { b, h, T0: times[i], x: slot(i) }; });
  const E0 = last + 1.05, DROP = E0 + 0.45, LANDT = DROP + 0.5, FLEE = E0 + 0.95;
  const sm = new Particles(1500, { shape: 'smoke', add: false, drag: 1.2, grow: 3, opacity: 0.5, gravity: [0, 0.9, 0] }), spk = new Particles(1500, { shape: 'spark', gravity: [0, -5, 0], drag: 0.6 }), fe = new Particles(420, { shape: 'smoke', add: false, gravity: [0, -0.5, 0], drag: 1.6, opacity: 0.9 }), bd = new Particles(1000, { shape: 'glow', drag: 0, fadeIn: 0.2, fadeOut: 0.6 }), dt = new Particles(420, { shape: 'smoke', add: false, drag: 2.2, grow: 2.4, opacity: 0.45 }), conf = new Confetti(240);
  // 每一回合的拉扯：先被往上吸，再被一把扯下來；一次比一次激烈
  const pw = i => 0.75 + 0.25 * (k > 1 ? i / (k - 1) : 1), up = (b, i) => smooth(seg(b, -2.15, -1.3)) * (1 - ease.inOut(seg(b, -1.12, -0.62))) * pw(i), down = (b, i) => ease.inOut(seg(b, -1.12, -0.6)) * (1 - smooth(seg(b, 0.02, 0.7))) * pw(i);
  balls.forEach((o, i) => { const T0 = o.T0; for (let q = 0; q < 16; q++) { sm.burst({ t: T0 - 1.0 + q * 0.065, n: 4, at: [UX + R.range(-1, 1), UY - 0.1, UZ + R.range(-0.6, 0.9)], r: 0.15, dir: [0, 1, 0], cone: 0.6, speed: [0.5, 1.4], life: [0.7, 1.3], size: [0.16, 0.34], colors: ['#d8d8e0', '#a8a0a8'], k: 1, R }); spk.burst({ t: T0 - 0.9 + q * 0.058, n: 9, at: [UX + R.range(-1.4, 1.4), UY - 0.1, UZ + R.range(0.2, 1.2)], r: 0.05, dir: [0, 0.4, 0.8], cone: 1.1, speed: [1.5, 4], life: [0.25, 0.6], size: [0.03, 0.06], colors: ['#ffd06a', '#ff8a2a', '#ffffff'], k: 4, R }); }
    sm.burst({ t: T0, n: 70, at: [UX + 0.25, UY - 0.35, UZ + 1.8], r: 0.25, dir: [0.2, 0.25, 1], cone: 0.8, speed: [1, 3.4], life: [0.5, 1.1], size: [0.22, 0.5], colors: ['#ffffff', '#d8d0d8'], k: 1, R }); spk.burst({ t: T0, n: 160, at: [UX + 0.25, UY - 0.3, UZ + 1.8], r: 0.2, dir: [0.1, 0.4, 1], cone: 1.1, speed: [2, 6], life: [0.4, 1], size: [0.04, 0.09], colors: ['#ffe27a', '#ffffff', '#ffb02a'], k: 4, R });
    for (let q = 0; q < 6; q++) fe.burst({ t: T0 - 2.0 + q * 0.3, n: 5, at: [UX, 2.3, UZ + 0.2], r: 0.3, speed: [0.4, 1.4], life: [0.9, 1.6], size: [0.06, 0.12], colors: ['#ffffff'], k: 1.1, R }); for (const [q, x] of [[-1.7, 2.2], [-1.4, 2.0], [-0.95, 2.3], [-0.75, 2.5]]) dt.burst({ t: T0 + q, n: 16, at: [x, 0.05, 0.25], r: 0.16, flatY: 0.1, dir: [-0.4, 0.5, 0.2], cone: 1.2, speed: [0.4, 1.4], life: [0.4, 0.8], size: [0.14, 0.3], colors: ['#c8a878', '#a88a60'], k: 1, R }); for (let j = 0; j < 60; j++) bd.add([UX + R.range(-0.8, 0.8), R.range(0, 1.5), UZ + R.range(-0.7, 0.7)], [0, R.range(1.2, 2.6), 0], T0 - 2.6 + R() * 2.4, R.range(0.7, 1.3), R.range(0.03, 0.07), '#bfffe8', 2); });
  const path = (t, o) => { const q = ease.in(seg(t, FLEE, dur - 0.1)), a = (t - FLEE) * 4.2; return o.set(UX - 11 * q + 0.9 * Math.sin(a) * seg(t, FLEE, FLEE + 0.5) * (1 - q * 0.5), UY + 4.6 * q + 0.7 * Math.sin(a * 0.8) * seg(t, FLEE, FLEE + 0.5), UZ - 7 * q); }, pv = V3(); for (let q = 0; q < 46; q++) { const tt = E0 + q * 0.055; path(tt, pv); sm.burst({ t: tt, n: 4, at: [pv.x, pv.y + 0.1, pv.z], r: 0.25, dir: [0.3, 0.8, 0], cone: 0.7, speed: [0.3, 1], life: [0.8, 1.6], size: [0.24, 0.5], colors: ['#5a5058', '#8a8088'], k: 1, R }); }
  fe.burst({ t: LANDT, n: 50, at: [2.35, 2.0, 0.2], r: 0.3, speed: [0.8, 2.6], life: [1, 1.8], size: [0.07, 0.13], colors: ['#ffffff'], k: 1.1, R }); for (const s of [-1, 1]) conf.burst({ t: LANDT + 0.25, n: 120, at: [s * 4, 5.5, 1], dir: [-s * 0.6, -0.3, 0.2], cone: 0.7, speed: [2, 6], R }); for (const P of [sm, spk, fe, bd, dt]) { P.done(); S.add(P.points); } conf.done(); S.add(conf.mesh);
  const cluck = say(S, '咯咯咯！', '#ff8a3a', '#8a3a08', 1.25), hey = say(S, '還我雞！', '#c8506a', '#7a1a34', 1.35), hmm = say(S, '哼！', '#5affc0', '#0a5a4a', 1.0), safe = say(S, '咕！', '#ff8a3a', '#8a3a08', 0.8), ring = shockRing('#ffe0a8', 1.0); S.add(ring);
  const cam = cam0(), keys = []; shot(keys, 0, times[0] - 2.0, [5.4, 1.0, 8.6], [-0.6, 3.4, 0], [2.0, 1.15, 8.6], [0.05, 2.35, 0], 48, 47, 'inOut');
  balls.forEach((o, i) => {
    const T0 = o.T0, st = T0 - 2.2, nx = i < k - 1 ? times[i + 1] - 2.21 : E0 - 0.06, s = i % 2; if (i) { if (s) shot(keys, st, T0 - 1.35, [4.4, 1.0, 3.6], [2.0, 1.25, 0.1], [4.6, 1.15, 4.4], [1.4, 1.5, 0], 42, 46, 'inOut'); else shot(keys, st, T0 - 1.35, [-0.2, 1.5, 4.6], [-1.7, 2.7, UZ], [0.4, 1.3, 6.0], [-0.9, 2.4, UZ], 44, 47, 'inOut'); }
    keys.push({ t: T0 - 0.8, p: [1.0, 1.25, 8.3], l: [0.05, 2.35, 0], fov: 47, e: 'inOut' }); shot(keys, T0 - 0.78, T0 - 0.04, [-0.4, 3.4, 5.2], [UX + 0.2, 4.15, 0.3], [-0.9, 3.55, 4.7], [UX + 0.2, 4.1, 0.6], 40, 37, 'inOut');
    keys.push({ t: T0 + 0.34, p: [-0.2, 2.7, 6.3], l: [-1.0, 3.3, 1.2], fov: 42, e: 'inOut' }, { t: Math.min(T0 + 0.95, nx), p: [o.x * 0.5, 1.5, 7.3], l: [o.x * 0.6, 0.95, 1.8], fov: 42, e: 'inOut' });
  });
  shot(keys, E0 - 0.05, LANDT + 0.12, [1.2, 1.3, 7.9], [0.0, 2.45, 0], [1.6, 1.4, 6.6], [1.0, 1.75, 0.1], 47, 44, 'inOut'); keys.push({ t: LANDT + 0.65, p: [2.0, 1.55, 5.6], l: [1.9, 1.65, 0.1], fov: 42, e: 'inOut' }, { t: dur - 0.15, p: [0.7, 1.5, 9.2], l: [0.1, 1.55, 0], fov: 45, e: 'inOut' });
  const { rig, cuts } = rigOf(keys), LH = F.A?.model.getObjectByName('GripL'), RH = F.A?.model.getObjectByName('GripR'), a = V3(), b2 = V3(), hh = V3(), po = V3(), col = new THREE.Color(), v0 = V3(), doorW = V3(), knots = [0, 1, 2, 3, 4, 5].map(() => V3()), curve = new THREE.CatmullRomCurve3(knots, false, 'centripetal');
  return {
    scene: S, camera: cam,
    update(t, H) {
      let i = 0; while (i < k - 1 && t > times[i + 1] - 2.21) i++; const o = balls[i], T0 = o.T0, b = t - T0, end = t > E0 - 0.05, u = end ? 0 : up(b, i), d = end ? 0 : down(b, i), hot = end ? 0.35 * (1 - seg(t, E0, E0 + 1)) : smooth(seg(b, -1.05, -0.1)) * (1 - smooth(seg(b, 0.1, 0.9))), jig = d * (b < 0 ? 1 : 0);
      rig(cam, t, { shake: H.shake + 0.02 * jig + 0.1 * peak(t, times, -0.02, 0.35), hand: 0.03 });
      // 飛碟：被扯得又低又歪
      const arr = ease.out(seg(t, 0.1, 1.3)); path(t, po); const kick = bell(seg(b, 0, 0.5)); U.position.set(lerp(-13, po.x, arr) + 0.55 * d + 0.05 * jig * Math.sin(t * 61) - 0.25 * kick, lerp(9, po.y, arr) - 0.75 * d + 0.3 * u + 0.05 * jig * Math.sin(t * 53) + 0.25 * kick + 0.08 * Math.sin(t * 2.1), lerp(-7, po.z, arr));
      U.rotation.set(0.05 * Math.sin(t * 1.3), 0, -0.34 * d + 0.12 * u + 0.05 * Math.cos(t * 1.1) + 0.04 * jig * Math.sin(t * 47) + 0.2 * kick + (t > FLEE ? 0.45 * Math.sin((t - FLEE) * 5) : 0)); alien.rotation.y = 0.6 * Math.sin(t * 0.8); hull.emissiveIntensity = 0.75 * hot + 0.12 * hot * Math.sin(t * 24); bulbs.forEach((q, j) => { col.setHSL((j / 16 + t * 0.4) % 1, 1, 0.6); if (hot > 0.15) col.lerp(v0.set ? new THREE.Color(Math.sin(t * 22 + j * PI) > 0 ? '#ff2a1a' : '#5a0a08') : col, Math.min(1, hot * 1.5)); q.material.color.copy(col).multiplyScalar(3); });
      GA?.pose(end ? (t < FLEE ? 'Wave' : 'Dance') : b > -1.05 && b < 0.5 ? 'Dance' : 'Point', t * (jig > 0.3 ? 2.2 : 1));
      // 艙門跟著飛碟走，面向鏡頭
      U.updateMatrixWorld(true); doorW.set(0.25, -0.1, 1.72).applyMatrix4(U.matrixWorld); hp.position.copy(doorW); hp.rotation.set(-0.35, 0, U.rotation.z); const op = b >= 0 && !end ? ease.outBack(seg(b, 0, 0.16), 2.5) * (1 - smooth(seg(b, 0.75, 1.0))) : end ? 0.5 + 0.3 * Math.sin(t * 9) : 0; hd.rotation.x = 2.5 * op + 0.09 * jig * Math.sin(t * 70); hp.scale.setScalar(U.position.y > 12 ? 0.001 : 1);
      // 光束與母雞
      const flick = t > E0 ? (t > DROP - 0.05 ? 0 : 0.35 + 0.65 * (Math.sin(t * 47) > 0 ? 1 : 0)) : smooth(seg(t, 1.1, 1.4)) * (1 - 0.35 * hot * (Math.sin(t * 40) > 0.2 ? 1 : 0)); beam.visible = flick > 0.02; beam.material.uniforms.o.value = flick * (0.75 + 0.35 * u + 0.12 * Math.sin(t * 20)); const bh = U.position.y - 0.25; beam.scale.set(1, bh, 1); beam.position.set(U.position.x - 0.28 * d, bh / 2, U.position.z); beam.rotation.z = -0.12 * d; under.material.color.setRGB(0.42, 1, 0.82).multiplyScalar(1 + 3 * flick); uL.intensity = 16 * flick;
      const lift = smooth(seg(t, 1.2, 2.0)), fall = seg(t, DROP, LANDT), hy = lerp(0, 1.75, lift) + 0.95 * u - 0.65 * d + 0.07 * Math.sin(t * 9) * lift; hg.position.set(UX + 0.45 * d - 0.15 * u, hy, UZ); hg.rotation.set(0.25 * Math.sin(t * 5) * lift, 1.0 + 0.5 * Math.sin(t * 2.3) * lift, -0.25 * lift + 0.2 * Math.sin(t * 7) * lift);
      const FX = lerp(2.5, 1.75, u) + 0.32 * d + (end ? -0.05 : 0); if (t > DROP) { hg.position.set(lerp(UX, 2.4, fall), lerp(1.75, 1.62, fall) + 1.35 * bell(fall) * (fall < 1 ? 1 : 0) + 0.12 * bell(seg(t, LANDT, LANDT + 0.25)), lerp(UZ, 0.12, fall)); hg.rotation.set(TAU * ease.inOut(fall) * (fall < 1 ? 1 : 0), 0.35, 0); }
      if (fall >= 1) hen.pose('Idle', t); else if (lift > 0.02) hen.pose(clipOf(hen, 'HitRecieve', 'No', 'Jump'), t * 2.0); else hen.pose('Idle', t);
      // 農夫：腳跟撐地拉繩子；被往上吸時會被拖著滑、身體前傾
      F.at(FX, 0.06 * u * Math.abs(Math.sin(t * 12)), 0.12, -PI / 2 + (t > LANDT ? 0.95 * smooth(seg(t, LANDT, LANDT + 0.4)) : 0)); F.root.rotation.z = 0; F.act(t, [[-1, 'LookUp'], [1.35, 'Tug', true, 1.15], [DROP + 0.05, 'Scared', false], [LANDT + 0.35, 'Cheer']], 0.2); F.root.rotation.x = 0.2 * u - 0.12 * d; F.root.rotation.order = 'YXZ';
      rm.visible = t > 1.3; if (rm.visible) {
        F.root.updateMatrixWorld(true); if (LH && RH) { LH.getWorldPosition(a); RH.getWorldPosition(b2); if (a.x > b2.x) { hh.copy(a); a.copy(b2); b2.copy(hh); } } else { a.set(FX - 0.6, 1.2, 0.2); b2.set(FX - 0.3, 1.1, 0.2); }
        const loose = smooth(seg(t, DROP, DROP + 0.45)); hh.set(hg.position.x + 0.1, hg.position.y + 0.38, hg.position.z + 0.05); if (t < 1.4) hh.lerp(a, 1 - seg(t, 1.3, 1.4)); if (loose > 0) { hh.lerp(v0.set(FX - 1.5, 0.05, 0.75), loose); a.lerp(v0.set(FX - 0.8, 0.05, 0.6), smooth(seg(t, DROP + 0.1, DROP + 0.4))); b2.lerp(v0.set(FX - 0.2, 0.05, 0.75), smooth(seg(t, DROP + 0.1, DROP + 0.4))); }
        const slack = 0.28 * (1 - Math.max(u, d)) * (1 - loose); knots[0].copy(hh); knots[1].lerpVectors(hh, a, 0.5); knots[1].y -= slack; knots[2].copy(a); knots[3].copy(b2); knots[4].set(FX + 0.55, 0.42 * (1 - loose) + 0.04, 0.28); knots[5].set(FX + 1.35, 0.04, 0.62); rope.update((q, p) => { curve.getPoint(q, p); }, () => 0.026);
      }
      // 號碼球：艙門彈開才出現，飛向鏡頭再落到前排
      balls.forEach(q => { const c = t - q.T0; q.b.visible = q.h.visible = c >= 0; if (c < 0) return; const f = seg(c, 0, 0.42), g = ease.in(seg(c, 0.42, 0.82)), x0 = UX + 0.4, y0 = UY - 0.7; const x = lerp(lerp(x0, -0.7, ease.out(f)), q.x, seg(c, 0.3, 0.82)), z = lerp(1.6, BZ + 0.2, ease.out(f)); q.b.position.set(x, lerp(lerp(y0, 3.6, ease.out(f)), 0.3, g) + 0.42 * bell(seg(c, 0.82, 1.12)) + 0.14 * bell(seg(c, 1.12, 1.3)), z); q.b.scale.setScalar(lerp(0.35, 1.45, ease.outBack(f, 1.6)) * lerp(1, 0.69, g)); q.b.rotation.set(0, settleSpin(t, q.T0, 1.6), 0); q.h.position.copy(q.b.position); q.h.position.z -= 0.2; q.h.material.opacity = 0.18 + 0.65 * (1 - seg(c, 0, 0.8)); });
      ring.position.copy(doorW); ring.quaternion.copy(cam.quaternion); ring.userData.anim(t, T0, 3.6, 0.45); cluck(!end && b < -1.15 && (b > -2.1 || i === 0) && t > 1.6 ? t : -1, i ? T0 - 2.05 : 1.65, hg.position.x - 0.75, hg.position.y + 1.05, 0.2, cam); hey(!end && b < -0.8 && b > -1.7 ? t : -1, T0 - 1.65, FX + 0.35, 2.45, 0.2, cam); hmm(t, FLEE + 0.05, U.position.x + 1.5, U.position.y + 0.9, U.position.z + 0.6, cam); safe(t, LANDT + 0.3, 3.05, 2.75, 0.2, cam);
      cows.forEach((c, j) => { c.head.rotation.y = 0.3 * Math.sin(t * 0.7 + j * 2); c.A?.pose('Idle', t + j * 2.1); }); winL.material.color.setRGB(1, 0.78, 0.44).multiplyScalar(1.6 + 0.2 * Math.sin(t * 5)); for (const P of [sm, spk, fe, bd, dt, conf]) P.update(t); flies.update(t);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.4 * peak(t, times, -0.02, 0.22)), zoom: cf.zoom + 0.03 * peak(t, times, -0.02, 0.35), bloom: 1.05, exposure: 1.12, vignette: 0.55 + 0.15 * hot, sat: 1.12, ca: 0.004 * hot, tint: [1 + 0.06 * hot, 1, 1 - 0.05 * hot] };
    }
  };
}

const PLAY = [OLD.ufo, cropDance, tugWar];
export const SCENES = { ufo: X => (X.v && hasModel('greyalien') && hasModel('farmer') && (X.v < 2 || hasModel('hen')) ? PLAY[X.v] : OLD.ufo)(X) };
