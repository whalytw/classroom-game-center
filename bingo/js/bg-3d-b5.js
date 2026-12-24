/* 賓果連線 — 3D 開獎動畫（十三）：跳水選手的兩種新演出（0 動物評審維持 bg-3d-a4.js 原本的彈板跳水）
   1 夜間高台：星空下的十公尺高台，選手轉體翻騰直落，幾乎沒有水花；水面的螢光漣漪往外散開，再聚成號碼
   2 熊貓砸水：熊貓助跑抱膝砸進池子，巨浪把評審和鏡頭都淋濕，浪退之後泳圈載著號碼球浮上來；每砸一次水就少一截，最後坐在見底的池子裡
   模型沒載到時，改用原本的彈板跳水。 */
import { THREE } from './bg-3d.js?v=bg20';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, cyl, mesh, group, canvasTex, label, ball, faceNumber, halo, shockRing, glyphPoints, spot, Particles, cutFx, NUM_FONT, ZH_FONT } from './bg-3d-kit.js?v=bg20';
import { hasModel } from './bg-3d-models.js?v=bg20';
import { moonDisc } from './bg-3d-parts.js?v=bg20';
import { cast, cam0, shot, rigOf, shadowAll, settleSpin, TAU, V3 } from './bg-3d-cast.js?v=bg20';
import { SCENES as OLD, poolStage, makeJudge } from './bg-3d-a4.js?v=bg20';

const PI = Math.PI;
const say = (S, text, bd, fg, w, size = 120) => { const s = label(text, { w: 512, h: 220, bg: '#ffffff', border: bd, bw: 14, radius: 105, fg, font: ZH_FONT, size, width: w, emit: 1.05 }); S.add(s); return (t, t0, x, y, z, cam) => { s.visible = t > t0; if (!s.visible) return; s.position.set(x, y, z); s.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, t0, t0 + 0.3), 2.5))); s.quaternion.copy(cam.quaternion); }; };
const softDot = () => canvasTex(64, 64, (g, w) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });

/* ======================================================================
   1. 夜間高台
   ====================================================================== */
function tower(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'tower'), last = times[k - 1], stage = poolStage(R, true, { open: true }), S = stage.S;
  stage.wm.color.set('#0a2f66'); stage.wm.emissive.set('#052a5c'); stage.wm.emissiveIntensity = 0.35; stage.wm.opacity = 0.9;   // 夜裡的水要暗，螢光號碼才跳得出來
  S.background = canvasTex(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#03061a'); q.addColorStop(0.45, '#0a1a48'); q.addColorStop(0.62, '#2a3a78'); q.addColorStop(1, '#101a3a'); g.fillStyle = q; g.fillRect(0, 0, w, h); }); S.fog = new THREE.Fog('#0a1638', 26, 70);
  const stars = new Particles(700, { shape: 'glow', fadeIn: 0, fadeOut: 0 }); for (let i = 0; i < 700; i++) { const a = R.range(-PI, 0), e = R.range(0.06, 1.35), q = 60; stars.add([Math.cos(a) * Math.cos(e) * q, Math.sin(e) * q, Math.sin(a) * Math.cos(e) * q], [0, 0, 0], -1, 999, R.range(0.12, 0.42), R.pick(['#ffffff', '#cfe0ff', '#ffe8c8']), R.range(0.7, 2)); } stars.done(); stars.points.material.fog = false; S.add(stars.points);
  moonDisc(S, 13, 21, -44, 4.2, { hk: 0.5 });
  // 遠處的城市燈火
  const city = canvasTex(1024, 160, (g, w, h) => { let x = 0; while (x < w) { const bw = 24 + R() * 50, bh = 40 + R() * 110; g.fillStyle = '#0a1230'; g.fillRect(x, h - bh, bw, bh); for (let y = h - bh + 8; y < h - 6; y += 11) for (let c = x + 5; c < x + bw - 6; c += 9) if (R() < 0.4) { g.fillStyle = R.pick(['#ffd98a', '#9ad0ff', '#ffb0a0']); g.fillRect(c, y, 4, 5); } x += bw + 2; } }), ct = new THREE.Mesh(new THREE.PlaneGeometry(90, 13), new THREE.MeshBasicMaterial({ map: city, transparent: true, fog: false })); ct.position.set(0, 7.2, -46); ct.renderOrder = -5; S.add(ct);
  // 高台：混凝土柱、三層平台、護欄、霓虹邊條
  const TX = 0, TZ = -6.4, TOP = 7.6, EDGE = -5.1, con = mat('#8a96b4', { r: 0.7 }), pad = mat('#2f7ae0', { r: 0.6, cc: 0.3 }), st = metal('#c8d0e0', 0.3), neon = glow('#5ae8ff', 2.4), tw = group(S, TX, 0, TZ);
  mesh(rbox(0.7, TOP + 0.2, 0.7, 0.06), con, 0, (TOP) / 2, -1.0, tw); mesh(rbox(1.6, 0.4, 1.6, 0.06), con, 0, 0.3, -1.0, tw);
  for (const [y, z1, w] of [[2.8, 0.6, 1.5], [5.1, 0.85, 1.6], [TOP, 1.3, 1.9]]) {
    const len = z1 + 1.8, cz = z1 - len / 2; mesh(rbox(w, 0.24, len, 0.04), con, 0, y - 0.15, cz, tw); mesh(rbox(w * 0.92, 0.03, len * 0.96, 0.01), pad, 0, y - 0.015, cz, tw);
    for (const s of [-1, 1]) { mesh(rbox(0.035, 0.05, len, 0.01), neon, s * (w / 2 + 0.01), y - 0.13, cz, tw, false); for (const z of [z1 - 0.85, z1 - 1.6, z1 - 2.4]) mesh(cyl(0.022, 0.022, 0.95, 10), st, s * (w / 2 - 0.07), y + 0.47, z, tw); for (const h of [0.5, 0.94]) mesh(cyl(0.022, 0.022, len - 1.0, 10), st, s * (w / 2 - 0.07), y + h, cz - 0.42, tw).rotation.x = PI / 2; }
    mesh(rbox(w, 0.05, 0.035, 0.01), neon, 0, y - 0.13, z1 + 0.01, tw, false);
  }
  for (const s of [-1, 1]) mesh(cyl(0.03, 0.03, TOP + 0.9, 10), st, 0.62 + s * 0.2, (TOP + 0.9) / 2, -1.72, tw); for (let i = 0; i < 26; i++) mesh(cyl(0.018, 0.018, 0.4, 8), st, 0.62, 0.4 + i * 0.3, -1.72, tw).rotation.z = PI / 2;
  const sign = label('10 M', { w: 512, h: 200, fg: '#ffffff', glow: '#5ae8ff', size: 150, font: NUM_FONT, width: 0.95, emit: 1.6 }); sign.position.set(0, TOP - 0.62, 1.33 - 2.05 + 0.0); sign.position.set(0, 4.0, -0.62); tw.add(sign);
  spot(S, '#dfeaff', 60, [-7, 11, 5], [0, TOP + 0.9, EDGE], 0.2, { pen: 0.6, dist: 24 });
  // 追光燈：兩道光柱跟著選手
  const beamT = canvasTex(64, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.3, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), beams = [[-7.6, '#8ac8ff'], [7.6, '#c8a0ff']].map(([x, c]) => { const g = new THREE.ConeGeometry(1, 1, 36, 1, true); g.translate(0, -0.5, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: beamT, color: new THREE.Color(c).multiplyScalar(0.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(x, 0.5, -5.9); S.add(m); const l = group(S, x, 0.42, -5.9); mesh(cyl(0.26, 0.2, 0.3, 20), mat('#2a3040', { r: 0.4 }), 0, 0, 0, l); mesh(sphere(0.18, 16, 12), glow(c, 2.5), 0, 0.12, 0, l, false); return m; });
  const D = cast('swimw', { height: 1.78 }), pivot = group(S); pivot.rotation.order = 'XYZ'; pivot.add(D.root); D.root.position.set(0, -0.95, 0);
  // 水面螢光：每個號碼 240 顆，從入水點散開，再聚成字
  const N = 240, FZ = -1.35, W = Math.min(2.7, 13.5 / k), dot = softDot(), slot = i => (i - (k - 1) / 2) * Math.min(3.1, 14.4 / k), EZ = -2.5, cols = ['#7affea', '#5ad0ff', '#d0ffff', '#9affb8'];
  const rounds = nums.map((n, i) => {
    const T0 = times[i], g = group(S), pts = glyphPoints(String(n), N, 2.9, 31 + i), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color(), d = pts.map(([x, y], j) => { const a = R() * TAU; c.set(R.pick(cols)).multiplyScalar(R.range(0.7, 1.3)); col.set([c.r, c.g, c.b], j * 3); return { to: [x, -y], a, r: R.range(0.6, 1.0), ph: R() * TAU, dl: R.range(0, 0.12) }; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.2, map: dot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.frustumCulled = false; p.renderOrder = 8; g.add(p);
    const lb = label(String(n), { w: 1024, h: 512, fg: '#eaffff', stroke: '#0a5a9a', sw: 34, glow: '#4ae8ff', size: String(n).length > 2 ? 350 : 430, font: NUM_FONT, width: 2.9, emit: 1.25, dw: false }); lb.rotation.x = -PI / 2; lb.position.y = 0.13; lb.renderOrder = 7; g.add(lb);
    const rg = [0, 1, 2].map(j => { const r = shockRing(['#7affea', '#5ad0ff', '#b8a0ff'][j], 1.3); r.rotation.x = -PI / 2; r.position.set(0, 0.1, EZ); S.add(r); return r; });
    return { n, i, T0, g, p, pos, d, lb, rg, flips: [2, 1, 2, 1, 2][i % 5], twist: [1, 2, 0, 1, 2][i % 5] };
  });
  const splash = new Particles(2600, { shape: 'glow', gravity: [0, -9.8, 0], drag: 0.4 }), trail = new Particles(2600, { shape: 'glow', drag: 2.5, gravity: [0, 0.3, 0] }), TS = -2.0, TE = -0.62, H = TOP + 0.95;
  const fall = u => [lerp(H, 0.95, u) + 4 * 1.25 * u * (1 - u), lerp(EDGE + 0.02, EZ, ease.out(u) * 0.35 + u * 0.65)];
  rounds.forEach(({ T0 }) => { splash.burst({ t: T0 + TE, n: 150, at: [0, 0.05, EZ], r: 0.12, dir: [0, 1, 0], cone: 0.16, speed: [2, 5.5], life: [0.5, 0.9], size: [0.03, 0.07], colors: ['#d0ffff', '#7affea', '#8ad0ff'], k: 1.4, R }); for (let j = 0; j < 60; j++) { const u = j / 60, [y, z] = fall(u); trail.burst({ t: T0 + lerp(TS, TE, u), n: 5, at: [0, y, z], r: 0.35, speed: [0.05, 0.4], life: [0.4, 0.9], size: [0.04, 0.09], colors: ['#7affea', '#9ad0ff', '#d8b8ff'], k: 1.6, R }); } });
  // 煙火收尾
  const fw = new Particles(2400, { shape: 'glow', gravity: [0, -1.6, 0], drag: 1.1 }); [[1.75, -8, 10, '#ff8ad0'], [1.95, 7, 11, '#7affea'], [2.2, -3.5, 12.5, '#ffe07a'], [2.45, 10, 8.5, '#b8a0ff'], [2.7, -10, 8.5, '#8ad0ff'], [2.95, 4, 12.5, '#ffb07a']].forEach(([a, x, y, c]) => fw.burst({ t: last + a, n: 230, at: [x, y, -15], r: 0.1, speed: [2.5, 6.5], life: [1.0, 1.9], size: [0.12, 0.26], colors: [c, '#ffffff'], k: 2, R }));
  splash.done(); trail.done(); fw.done(); S.add(splash.points, trail.points, fw.points);
  const nice = say(S, '完美入水！', '#3ac0f0', '#1a5aa0', 1.25, 82), cam = cam0(), keys = [];
  shot(keys, 0, 1.45, [4.6, 1.5, 7.6], [0, 3.0, -5], [3.6, 2.2, 6.6], [0, 5.2, -5.4], 50, 46, 'inOut');
  rounds.forEach(({ T0 }, i) => {
    const A = i ? times[i - 1] + 0.98 : 1.45, nx = i < k - 1 ? times[i + 1] - 2.22 : last + 0.95;
    shot(keys, A, T0 + TS + 0.05, [1.5, TOP + 1.25, EDGE + 2.9], [0.02, TOP + 1.0, EDGE - 0.2], [1.25, TOP + 1.0, EDGE + 2.4], [0.02, TOP + 1.1, EDGE], 42, 40, 'out');
    for (let j = 0; j <= 8; j++) { const u = j / 8, t = T0 + lerp(TS + 0.06, TE, u), [y, z] = fall(u), e = smooth(u); keys.push({ t, p: [lerp(2.7, 1.9, e), Math.max(0.75, y + lerp(0.25, -0.1, e)), lerp(EDGE + 4.4, EZ + 4.0, e)], l: [0, Math.max(0.55, y - 0.15), z], fov: lerp(46, 43, e), e: 'lin', cut: j === 0 }); }
    keys.push({ t: T0 - 0.42, p: [1.7, 0.7, EZ + 3.7], l: [0, 0.45, EZ], fov: 42, e: 'out' });
    shot(keys, T0 - 0.42, nx, [0, 4.7, FZ + 2.4], [0, 0, FZ - 0.25], [0, 3.35, FZ + 1.75], [0, 0, FZ + 0.12], 42, 40, 'out');
  });
  const wide = Math.max(0, k - 3) * 1.9; shot(keys, last + 0.95, last + 1.95, [0.6, 5.2 + wide * 0.6, 6.0 + wide * 0.8], [0, 0, 0.1], [0, 5.0 + wide * 0.6, 5.6 + wide * 0.8], [0, 0, 0.2], 44, 43, 'out');
  shot(keys, last + 1.95, dur + 0.4, [1.5, 0.95, 3.3], [0.2, 2.6, -6], [1.1, 1.05, 2.5], [0.2, 2.9, -6], 56, 54, 'out');
  const { rig, cuts } = rigOf(keys), up = V3(0, -1, 0), dv = V3(), CD = D.dur('Crouch');
  return {
    scene: S, camera: cam,
    update(t, Hh) {
      rig(cam, t, { shake: Hh.shake, hand: 0.026 }); stage.tick(t, Math.max(...times.map(T => bell(seg(t, T, T + 1.4))), t > last ? 1 : 0)); stars.update(t);
      let i = 0; while (i < k - 1 && t >= times[i] + 0.98) i++;
      const q = rounds[i], d = t - q.T0, u = seg(d, TS, TE), sink = Math.max(0, d - TE), end = t >= last + 0.95;
      if (end) { // 從水裡冒出來揮手
        const e = ease.out(seg(t, last + 1.6, last + 2.1)); pivot.position.set(-0.55, lerp(-1.6, -0.12, e) + 0.05 * Math.sin(t * 2.4), EZ + 1.6); pivot.rotation.set(0, 0, 0); D.pose('Cheer', t); D.root.visible = t > last + 1.6;
      } else if (d < TS) { // 台邊：深呼吸、蹲下
        const c = seg(d, TS - 0.32, TS); pivot.position.set(0, H, EDGE); pivot.rotation.set(0, 0, 0); D.root.visible = true;
        if (c > 0) D.A.blend([['Crouch', CD * c, 1, false]]); else D.pose(i === 0 && t < 2.2 ? 'Wave' : 'Idle', t);
      } else { // 翻騰＋轉體，最後頭下腳上插進水裡
        const [y, z] = fall(u), tk = smooth(seg(u, 0.08, 0.22)) * (1 - smooth(seg(u, 0.6, 0.76))), air = smooth(seg(u, 0, 0.1));
        pivot.position.set(0, u < 1 ? y : 0.95 - 3.2 * (1 - Math.exp(-sink * 4)), z); pivot.rotation.set((q.flips * TAU) * ease.inOut(seg(u, 0.03, 0.86)) + PI * smooth(seg(u, 0.66, 0.98)), q.twist * TAU * smooth(seg(u, 0.1, 0.84)), 0);
        const tw2 = q.twist ? 0.55 * tk : 0; D.A.blend([['Crouch', CD, (1 - air) * (1 - tk), false], ['Dive', d, air * (1 - tk)], ['Tuck', d, tk - tw2], ['Twist', d, tw2]]); D.root.visible = sink < 0.45;
      }
      // 光柱對準選手
      beams.forEach((b, j) => { dv.set(end ? (j ? 3 : -3) + 2.5 * Math.sin(t * 0.9 + j * 2) : 0, end ? 10 : Math.max(0.4, pivot.position.y), end ? -8 : pivot.position.z).sub(b.position); const L = dv.length() * 1.25; b.quaternion.setFromUnitVectors(up, dv.normalize()); b.scale.set(L * 0.06, L, L * 0.06); b.material.opacity = end ? 0.9 : 0.75 * (1 - smooth(seg(d, -0.6, -0.42))); });
      rounds.forEach(z => {
        const a = t - z.T0, on = a >= TE, P = z.pos; z.g.visible = on; z.rg.forEach((r, j) => r.userData.anim(t, z.T0 + TE + j * 0.12, 5.5 - j, 0.75)); if (!on) return;
        const s = smooth(seg(a, 0.98, 1.0)), sx = slot(z.i) * s, sz = lerp(FZ, 0.35, s), sc = lerp(1, W / 2.9, s); z.g.position.set(sx, 0, sz); z.g.scale.setScalar(sc);
        z.d.forEach((o, j) => { const ex = ease.out(seg(a, TE, -0.2)), c = smooth(seg(a, -0.27 + o.dl, 0.1 + o.dl)), sw = o.a + 1.6 * ex, rr = 1.9 * o.r * ex; P[j * 3] = lerp(Math.cos(sw) * rr, o.to[0], c) + 0.018 * Math.sin(t * 2 + o.ph); P[j * 3 + 1] = 0.13 + 0.03 * Math.sin(t * 2.4 + o.ph) + 0.35 * bell(c) * o.r; P[j * 3 + 2] = lerp(EZ - FZ + Math.sin(sw) * rr, o.to[1], c) + 0.018 * Math.cos(t * 2.2 + o.ph); }); z.p.geometry.attributes.position.needsUpdate = true; z.p.material.opacity = seg(a, TE, TE + 0.15) * (0.8 + 0.2 * Math.sin(t * 5 + z.i)); z.p.material.size = 0.2 * sc;
        z.lb.visible = a >= 0.02; z.lb.material.opacity = 0.92 * smooth(seg(a, 0.04, 0.32));
      });
      splash.update(t); trail.update(t); fw.update(t); nice(t, last + 2.15, 0.75, 1.15, EZ + 1.6, cam);
      const slow = Math.max(0, ...times.map(T => bell(seg(t, T + TS, T + TE)))), cf = cutFx(t, cuts); return { flash: Math.max(cf.flash * 0.7, 0.14 * Math.max(0, ...times.map(T => bell(seg(t, T - 0.05, T + 0.15))))), zoom: cf.zoom, bloom: 0.75, exposure: 1.08, vignette: 0.5 + 0.2 * slow, sat: 1.12, ca: 0.003 * slow };
    }
  };
}

/* ======================================================================
   2. 熊貓砸水
   ====================================================================== */
function umbrella(col) {
  const g = new THREE.Group(), top = new THREE.SphereGeometry(0.62, 32, 10, 0, TAU, 0, PI * 0.36), p = top.attributes.position, c = canvasTex(256, 32, (q, w, h) => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#ffffff' : col; q.fillRect(i * 32, 0, 32, h); } });
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), f = 1 - 0.07 * (r / 0.6) * (0.5 + 0.5 * Math.cos(a * 8)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } top.computeVertexNormals();
  const can = group(g, 0, 0.62, 0); mesh(top, mat('#ffffff', { map: c, r: 0.5, cc: 0.3, side: THREE.DoubleSide }), 0, -0.5, 0, can); mesh(cyl(0.012, 0.012, 0.95, 8), metal('#c8ccd4'), 0, 0.2, 0, g); mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16, PI), mat('#5a3a1a'), 0.045, -0.27, 0, g).rotation.z = PI; g.userData.can = can; return shadowAll(g);
}
function ringTube() { // 紅白泳圈
  const g = new THREE.Group(), t = canvasTex(256, 32, (q, w, h) => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#ffffff' : '#ff4a4a'; q.fillRect(i * 32, 0, 32, h); } }), m = mesh(new THREE.TorusGeometry(0.62, 0.21, 22, 56), mat('#ffffff', { map: t, r: 0.25, cc: 1 }), 0, 0, 0, g); m.rotation.x = PI / 2; return shadowAll(g);
}
function cannonball(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'panda'), last = times[k - 1], stage = poolStage(R, false), S = stage.S, HIT = -0.74, JUMP = -1.52, PX = -2.7, PZ = -1.0, PH = 2.6;
  // 水位：每砸一次就掉一截
  const LV = i => -(i / k) * 1.9, level = t => { let l = 0; times.forEach((T, i) => { l = lerp(l, LV(i + 1), smooth(seg(t, T + HIT + 0.1, T + 0.05))); }); return l; };
  // 左邊的跳台
  const con = mat('#e8eef4', { r: 0.5 }), blue = mat('#2f7ae0', { r: 0.55, cc: 0.3 }), st = metal('#c8ccd4', 0.3), tw = group(S, -11.2, 0, PZ); mesh(rbox(3.6, 0.22, 1.7, 0.05), con, 0.3, PH - 0.14, 0, tw); mesh(rbox(3.4, 0.03, 1.5, 0.01), blue, 0.3, PH - 0.01, 0, tw); mesh(rbox(0.9, PH, 0.9, 0.05), con, -0.6, PH / 2, 0, tw); mesh(rbox(0.92, 0.5, 0.92, 0.05), blue, -0.6, PH * 0.62, 0, tw); for (let i = 0; i < 8; i++) mesh(cyl(0.022, 0.022, 0.5, 8), st, -1.35, 0.3 + i * 0.32, 0, tw).rotation.x = PI / 2;
  for (const s of [-1, 1]) { mesh(cyl(0.028, 0.028, PH + 0.9, 8), st, -1.35, (PH + 0.9) / 2, s * 0.26, tw); for (const x of [-1.3, -0.4, 0.5]) mesh(cyl(0.024, 0.024, 0.8, 10), st, x, PH + 0.4, s * 0.78, tw); mesh(cyl(0.024, 0.024, 1.9, 10), st, -0.4, PH + 0.8, s * 0.78, tw).rotation.z = PI / 2; }
  // 評審（後方池畔，面向鏡頭），第二跳起會撐傘
  const JX = [0.9, 2.2, 3.5], JZ = -6.5, judges = ['cat', 'duck', 'bunny'].map((q, i) => { const j = makeJudge(q, null), u = umbrella(['#ff5a7a', '#ffc02a', '#3ab0ff'][i]); j.g.position.set(JX[i], 0.72, JZ); S.add(j.g, u); return { ...j, u, x: JX[i] }; }); mesh(rbox(4.6, 0.62, 0.62, 0.05), mat('#1a3a7a', { r: 0.5, cc: 0.6 }), 2.2, 0.5, JZ + 0.62, S); mesh(rbox(4.75, 0.05, 0.74, 0.02), mat('#9fb4cc', { r: 0.4, cc: 0.4 }), 2.2, 0.83, JZ + 0.62, S); mesh(rbox(4.9, 0.56, 1.0, 0.04), mat('#5a7088', { r: 0.7 }), 2.2, 0.43, JZ - 0.1, S); for (let i = 0; i < 3; i++) mesh(new THREE.OctahedronGeometry(0.1, 0), mat('#ffd76a', { r: 0.2, cc: 1 }), JX[i], 0.52, JZ + 0.95, S).scale.z = 0.4;
  const D = cast('panda', { height: 1.85 }), pivot = group(S); pivot.rotation.order = 'ZYX'; pivot.add(D.root); D.root.position.y = -0.85;
  // 巨浪：一圈往外推的水牆
  const NA = 120, NV = 9, wg = new THREE.PlaneGeometry(1, 1, NA, NV), wp = wg.attributes.position, wc = new Float32Array(wp.count * 3); wg.setAttribute('color', new THREE.BufferAttribute(wc, 3)); const ca = new THREE.Color('#1f9fd8'), cb = new THREE.Color('#f4fcff'), cc = new THREE.Color(); for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) { cc.copy(ca).lerp(cb, smooth(seg(1 - j / NV, 0.35, 1)) * (0.75 + 0.25 * Math.sin(i * 2.4))); wc.set([cc.r, cc.g, cc.b], (j * (NA + 1) + i) * 3); }
  const wave = mesh(wg, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, transparent: true, opacity: 0.86, side: THREE.DoubleSide, clearcoat: 1 }), 0, 0, 0, S, false); wave.frustumCulled = false; wave.renderOrder = 4;
  wave.material.emissive = new THREE.Color('#3fb4e6'); wave.material.emissiveIntensity = 0.3;
  // 浪打到鏡頭前時漸漸透明，鏡頭才不會被浪的內側整片蓋住
  wave.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= smoothstep( 1.4, 3.8, length( vViewPosition ) ); if ( gl_FragColor.a < 0.04 ) discard;'); };
  const splash = new Particles(6000, { shape: 'glow', gravity: [0, -9.8, 0], drag: 0.35, fadeOut: 0.6 }), foam = new Particles(1800, { shape: 'smoke', add: false, drag: 1.4, grow: 2.4, opacity: 0.55 }), sp = new Particles(700, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 }), RX = i => 1.6 + (i - (k - 1) / 2) * Math.min(1.75, 7.6 / k), RZ = -0.75;   // 泳圈離前緣遠一點：水位很低時鏡頭還在池子裡，不會被池邊擋住
  times.forEach((T, i) => {
    const y = LV(i) + 0.05, WCOL = ['#e8f8ff', '#a8dcf4', '#6ac0e8']; splash.burst({ t: T + HIT, n: 520, at: [PX, y, PZ], r: 0.7, flatY: 0.1, dir: [0, 1, 0], cone: 0.5, speed: [3, 10], life: [0.8, 1.5], size: [0.05, 0.13], colors: WCOL, k: 0.5, R }); splash.burst({ t: T + HIT + 0.04, n: 420, at: [PX, y, PZ], r: 1.1, flatY: 0.1, dir: [0.3, 0.8, 0], cone: 1.1, speed: [4, 9], life: [0.6, 1.2], size: [0.04, 0.11], colors: WCOL, k: 0.5, R }); foam.burst({ t: T + HIT + 0.05, n: 150, at: [PX, y, PZ], r: 1.4, flatY: 0.1, dir: [0, 0.5, 0], cone: 1.4, speed: [0.6, 3], life: [0.7, 1.4], size: [0.3, 0.7], colors: ['#e8f6ff', '#b8dcee'], k: 1, R });
    splash.burst({ t: T - 0.3, n: 200, at: [2.2, 1.6, JZ + 0.5], r: 1.4, flatY: 0.3, dir: [0, 0.6, -0.4], cone: 1.0, speed: [1.5, 5], life: [0.5, 1.0], size: [0.04, 0.1], colors: WCOL, k: 0.55, R }); for (let j = 0; j < 9; j++) splash.burst({ t: T + 0.05 + j * 0.09, n: 5, at: [JX[j % 3], 1.5, JZ + 0.25], r: 0.2, dir: [0, -1, 0], cone: 0.3, speed: [0.1, 0.4], life: [0.35, 0.5], size: [0.03, 0.05], colors: WCOL, k: 0.7, R });
    sp.burst({ t: T + 0.02, n: 100, at: [RX(i), LV(i + 1) + 0.9, RZ], r: 0.3, speed: [1, 3.2], life: [0.5, 1.0], size: [0.04, 0.09], colors: ['#fff1a8', '#ffffff', '#8ae0ff'], k: 3, R });
  }); splash.done(); foam.done(); sp.done(); S.add(splash.points, foam.points, sp.points);
  const rings = nums.map((n, i) => { const g = group(S), r = ringTube(), b = faceNumber(ball(n, 0.5)), h = halo('#ffe9a8', 2.6, 1.2); g.add(r, b, h); b.position.y = 0.4; h.position.set(0, 0.4, -0.35); return { g, b, h, r, T0: times[i], i }; });
  const ducks = [[-3.9, 0.3], [-1.4, 0.75], [-3.2, 1.3]].map(([x, z], i) => { const g = group(S, x, 0, z), y = mat('#ffd22a', { r: 0.3, cc: 1 }), b = mesh(sphere(0.17, 20, 14), y, 0, 0.12, 0, g); b.scale.set(1.25, 0.85, 1); mesh(sphere(0.105, 18, 12), y, 0.12, 0.3, 0, g); mesh(sphere(0.05, 12, 8), mat('#ff7a1a', { r: 0.4 }), 0.23, 0.29, 0, g).scale.set(1.2, 0.5, 1); for (const s of [-1, 1]) mesh(sphere(0.017, 8, 6), mat('#1a1a1a'), 0.19, 0.335, s * 0.055, g, false); mesh(new THREE.ConeGeometry(0.07, 0.14, 10), y, -0.2, 0.2, 0, g).rotation.z = 0.9; shadowAll(g); g.userData.ry = i * 2; return g; });
  // 鏡頭上的水：水膜＋水珠往下流
  const wetT = canvasTex(1024, 1024, (g, w) => { g.clearRect(0, 0, w, w); for (let i = 0; i < 150; i++) { const x = R() * w, y = R() * w, r = 6 + R() * R() * 46, q = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.35, 'rgba(190,232,250,.42)'); q.addColorStop(0.85, 'rgba(90,170,210,.36)'); q.addColorStop(1, 'rgba(230,250,255,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r * 0.86, r, 0, 0, 7); g.fill(); if (R() < 0.3) { const l = g.createLinearGradient(0, y - r * 5, 0, y); l.addColorStop(0, 'rgba(200,236,250,0)'); l.addColorStop(1, 'rgba(200,236,250,.4)'); g.fillStyle = l; g.fillRect(x - r * 0.3, y - r * 5, r * 0.6, r * 5); } } }), lens = [wetT, null].map((m, j) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: m, color: m ? '#ffffff' : '#bfeaff', transparent: true, depthTest: false, depthWrite: false, fog: false })); p.renderOrder = 20 + j; p.frustumCulled = false; S.add(p); return p; });
  const oops = say(S, '……水呢？', '#3ac0f0', '#1a5aa0', 1.5, 92), cam = cam0(), keys = [], fd = V3(), rt = V3();
  shot(keys, 0, 1.4, [4.4, 3.0, 7.4], [-2.4, 1.7, -2], [2.2, 2.7, 6.6], [-4.4, 2.2, -1.6], 48, 46, 'inOut');
  times.forEach((T, i) => {
    const A = i ? times[i - 1] + 1.0 : 1.4, l1 = LV(i + 1), nx = i < k - 1 ? times[i + 1] - 2.2 : last + 0.98; if (T - 2.1 - A > 0.4) shot(keys, A, T - 2.1, [-8.3, PH + 1.35, PZ + 3.0], [-10.7, PH + 0.95, PZ], [-8.5, PH + 1.2, PZ + 2.6], [-10.6, PH + 1.0, PZ], 42, 40, 'lin');
    shot(keys, i ? nx * 0 + T - 2.2 : T - 2.1, T + JUMP, [-6.0, 2.6, 5.0], [-10.0, 3.1, PZ], [-5.6, 2.5, 4.8], [-8.7, 3.4, PZ], 48, 48, 'inOut'); keys.push({ t: T - 1.12, p: [-4.4, 2.4, 4.7], l: [-5.9, 4.3, PZ], fov: 52, e: 'inOut' }, { t: T + HIT - 0.04, p: [-1.7, 1.9, 4.5], l: [PX + 0.6, 0.8, PZ - 0.5], fov: 52, e: 'in' });
    keys.push({ t: T - 0.12, p: [0.9, 1.9, 4.0], l: [1.5, 1.3, -5], fov: 44, e: 'inOut' });
    shot(keys, T - 0.12, nx, [RX(i) + 0.25, l1 + 2.35, RZ + 3.5], [RX(i), l1 + 0.45, RZ], [RX(i) + 0.1, l1 + 2.15, RZ + 2.9], [RX(i), l1 + 0.5, RZ], 42, 40, 'out');
  });
  const l9 = LV(k); shot(keys, last + 0.98, dur + 0.4, [-0.6, 2.2, 4.0], [-1.0, -0.9, -1.4], [-1.5, 1.2, 2.9], [-2.0, -1.0, -1.3], 50, 46, 'inOut');
  const { rig, cuts } = rigOf(keys), noise = (a, t) => 0.3 * Math.sin(a * 9 + t * 9) + 0.35 * Math.sin(a * 19 - t * 7) + 0.35 * Math.sin(a * 31 + t * 5);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const boom = Math.max(0, ...times.map(T => bell(seg(t, T + HIT, T + HIT + 0.45)))); rig(cam, t, { shake: H.shake + 0.17 * boom, hand: 0.03 }); stage.tick(t, Math.max(0.2, ...times.map(T => bell(seg(t, T, T + 1.4)))));
      const lv = level(t); stage.water.position.y = lv; stage.lanes.forEach(l => { l.position.y = lv; });
      let i = 0; while (i < k - 1 && t >= times[i] + 1.0) i++;
      const T = times[i], d = t - T, end = t >= last + 0.98;
      // 熊貓：助跑 → 跳 → 抱膝翻滾 → 砸進水裡
      D.root.visible = true;
      if (end) { pivot.position.set(-2.5, -2 + 0.85 - 0.14, -1.1); stage.wm.opacity = 0.42; pivot.rotation.set(0, 0.25, 0); D.act(t, [[0, 'Sitting_Idle', true], [last + 2.35, 'Sitting_Idle', true, 1.6]]); }
      else if (d < JUMP) { const u = seg(d, JUMP - 0.62, JUMP); pivot.position.set(lerp(-11.6, -9.35, u), PH + 0.85, PZ); pivot.rotation.set(0, PI / 2 * smooth(seg(d, JUMP - 0.8, JUMP - 0.6)), 0); if (u > 0) D.pose('Run', d - JUMP + 2); else D.pose(i === 0 ? 'Wave' : 'Yes', t); }
      else { const u = seg(d, JUMP, HIT), l0 = LV(i); pivot.position.set(lerp(-9.35, PX, u), lerp(PH + 0.85, l0 + 0.3, u) + 4 * 1.75 * u * (1 - u) - 2.4 * seg(d, HIT, HIT + 0.35), PZ); pivot.rotation.set(0, PI / 2, -TAU * (1 + (i % 2)) * smooth(u)); D.act(d, [[JUMP, 'Jump_Idle', true], [JUMP + 0.1, 'Sitting_Idle', true, 0.5]], 0.14); D.root.visible = d < HIT + 0.22; }
      // 浪
      const w = seg(d, HIT, 0.02); wave.visible = w > 0 && w < 1; if (wave.visible) {
        const r = 0.7 + 8.6 * ease.out(w) ** 1.1, h = 3.1 * Math.min(1, w * 6) * (1 - 0.72 * w), y0 = lerp(LV(i), LV(i) - 0.15, w); for (let j = 0; j <= NV; j++) { const v = 1 - j / NV, curl = v * v * 0.75 * h * 0.4; for (let q = 0; q <= NA; q++) { const a = q / NA * TAU, n = noise(a, t), rr = r + curl - (1 - v) * 0.5 + 0.18 * n * v, hh = h * v * (1 + 0.2 * n * v); wp.setXYZ(j * (NA + 1) + q, PX + Math.cos(a) * rr, y0 + hh - 0.05, PZ + Math.sin(a) * rr); } } wp.needsUpdate = true; wg.computeVertexNormals(); wave.material.opacity = 0.95 * (1 - seg(w, 0.82, 1)); }
      // 評審：先縮起來，浪過後發抖；傘被打翻
      judges.forEach((j, q) => {
        const wet = d > -0.32 && d < 1.0 || end, sh = wet ? 0.03 * Math.sin(t * 46 + q) * (end ? 0.6 : 1) : 0, hit = bell(seg(d, -0.34, 0.05)); j.g.position.set(j.x + sh, 0.72 - 0.05 * hit, JZ - 0.16 * hit); j.g.rotation.set(-0.22 * hit, 0.12 * Math.sin(t * 1.3 + q), 0); if (j.A) j.A.pose(j.A.clips.includes('Idle') ? 'Idle' : j.A.clips[0], t + q);
        const op = i > 0 ? smooth(seg(d, -1.75 + q * 0.1, -1.45 + q * 0.1)) : 0, fl = smooth(seg(d, -0.32, -0.12)); j.u.visible = op > 0.02 && !end; if (j.u.visible) { j.u.position.set(j.x + 0.05 + 0.5 * fl * (q - 1), 1.75 + 0.7 * fl, JZ + 0.18 - 0.5 * fl); j.u.rotation.set(0.12 - 1.2 * fl, 0.3 * q, 0.08 * Math.sin(t * 3 + q) + (q - 1) * 0.8 * fl); const s = lerp(0.15, 1, op); j.u.userData.can.scale.set(s, fl > 0.5 ? -0.7 : lerp(1.7, 1, op), s); }
      });
      // 泳圈
      rings.forEach(z => { const a = t - z.T0; z.g.visible = a >= -0.02; if (!z.g.visible) return; const up = ease.outBack(seg(a, -0.02, 0.38), 2.2), bob = 0.05 * Math.sin(t * 2.4 + z.i) * (1 - (end ? 0.8 : 0)), floor = -2 + 0.22; z.g.position.set(RX(z.i), Math.max(floor, lv + 0.08 + bob - 0.9 * (1 - up)), RZ); z.r.rotation.set(0.14 + 0.05 * Math.sin(t * 1.9 + z.i), 0, 0.06 * Math.sin(t * 1.6 + z.i * 2)); z.b.rotation.y = settleSpin(t, z.T0); z.h.material.opacity = 0.2 + 0.5 * (1 - seg(a, 0, 0.6)); });
      ducks.forEach((g, q) => { g.position.y = Math.max(-2, lv - 0.03 + 0.04 * Math.sin(t * 2.6 + q * 2) + 0.5 * bell(seg(d, HIT + 0.1, HIT + 0.6))); g.rotation.set(0, g.userData.ry + 0.3 * Math.sin(t * 0.8 + q), 0.12 * Math.sin(t * 2.2 + q) * (end ? 0 : 1)); });
      // 鏡頭被水潑到
      cam.getWorldDirection(fd); lens.forEach((p, q) => { const a = q ? 0.5 * bell(seg(d, -0.27, 0.02)) : 0.85 * smooth(seg(d, -0.2, -0.12)) * (1 - smooth(seg(d, 0.05, 0.6))); p.visible = a > 0.01 && !end; if (!p.visible) return; const D2 = 0.4, hh = 2 * D2 * Math.tan((cam.userData.fov || 40) * PI / 360) * 1.25; p.position.copy(cam.position).addScaledVector(fd, D2); p.quaternion.copy(cam.quaternion); if (!q) { rt.set(0, 1, 0).applyQuaternion(cam.quaternion); p.position.addScaledVector(rt, -0.05 * seg(d, -0.1, 0.85)); } p.scale.set(hh * 1.9, hh * 1.25, 1); p.material.opacity = a; });
      splash.update(t); foam.update(t); sp.update(t); oops(t, last + 1.75, -1.15, -0.35, -0.9, cam);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash * 0.6, 0.12 * boom), zoom: Math.max(cf.zoom, 0.1 * boom), bloom: 0.5, exposure: 1.0, vignette: 0.42, sat: 1.08, ca: 0.004 * boom };
    }
  };
}

export const SCENES = { dive: X => (X.v === 1 && hasModel('swimw') ? tower : X.v === 2 && hasModel('panda') ? cannonball : OLD.dive)(X) };
