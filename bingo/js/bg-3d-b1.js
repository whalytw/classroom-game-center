/* 賓果連線 — 3D 開獎動畫（九）：武俠劍客的三種演出
   三位劍客的節奏、招式、鏡頭、號碼出現的方式都不一樣：
   0 武士拔刀（一刀一停，收刀入鞘後木樁才滑開）、1 忍者瞬斬（後空翻、結印、化煙、一刀全斬，號碼接連跳出）、2 女忍者飛鏢（踩竹竿、空中旋身、射落卷軸）
   人物模型沒載到時，改用 bg-3d-a4.js 原本的程式畫劍客（sword）。 */
import { THREE } from './bg-3d.js?v=bg29';
import { clamp, lerp, seg, ease, smooth, bell, rng, mat, glow, rbox, sphere, cyl, mesh, group, canvasTex, label, ball, faceNumber, halo, Particles, Debris, shockRing, cutFx, metal, NUM_FONT, ZH_FONT } from './bg-3d-kit.js?v=bg29';
import { hasModel } from './bg-3d-models.js?v=bg29';
import { cast, pace, hold, swingTrail, sword as makeSword, cam0, shot, rigOf, lead, peak, shadowAll, TAU, V3 } from './bg-3d-cast.js?v=bg29';
import { SCENES as OLD, bambooStage } from './bg-3d-a4.js?v=bg29';

const PI = Math.PI, WHO = ['samurai', 'ninja', 'kunoichi'];

/* ---------- 稻草木樁：切口已經做好，upper 是會滑落的上半截；slope＝切口斜度 ---------- */
function strawPosts(S, xs, slope, y0 = 1.32) {
  const straw = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c8a45c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = Math.random() * w; g.strokeStyle = Math.random() < 0.5 ? 'rgba(90,60,20,.35)' : 'rgba(255,236,170,.4)'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.random() * 8 - 4, h); g.stroke(); } for (const y of [60, 180]) { g.fillStyle = '#6a4420'; g.fillRect(0, y, w, 13); g.fillStyle = 'rgba(255,230,170,.5)'; for (let x = 0; x < w; x += 12) g.fillRect(x, y + 2, 5, 9); } });
  straw.wrapS = straw.wrapT = THREE.RepeatWrapping; straw.repeat.set(2, 1);
  const roll = mat('#ffffff', { map: straw, r: 0.95 }), cut = mat('#ecd9a0', { r: 0.9 }), wood = mat('#5a3a22', { r: 0.8 });
  const part = (a, b, s0, s1) => { const g = cyl(0.15, 0.15, b - a, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0; p.setY(i, (up ? b : a) + p.getX(i) * (up ? s1 : s0)); } g.computeVertexNormals(); return g; };
  const low = part(0.44, y0, 0, slope), top = part(0, 0.72, slope, 0);
  return xs.map(x => {
    const g = group(S, x, 0, 0);
    mesh(rbox(0.72, 0.09, 0.13, 0.02), wood, 0, 0.05, 0, g); mesh(rbox(0.13, 0.09, 0.72, 0.02), wood, 0, 0.11, 0, g); mesh(cyl(0.09, 0.12, 0.36, 16), wood, 0, 0.3, 0, g);
    mesh(low, [roll, cut, cut], 0, 0, 0, g); const upper = group(g, 0, y0, 0); mesh(top, [roll, cut, cut], 0, 0, 0, upper); shadowAll(g);
    return { g, upper, x, y0 };
  });
}
/* 一道橫過畫面的刀光（細長、兩端收尖） */
function slashLine(S, col = '#e8f8ff', k = 6) {
  const tx = canvasTex(512, 32, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.3, 'rgba(255,255,255,1)'); q.addColorStop(0.7, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w / 2, -h * 0.3, w, h / 2); g.quadraticCurveTo(w / 2, h * 1.3, 0, h / 2); g.fill(); });
  const m = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(col).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }), 0, 0, 0, S, false);
  m.renderOrder = 8; m.visible = false; return m;
}
/* 漆器家紋：武士的號碼牌 */
function crest(n) {
  const t = canvasTex(640, 640, (g, w) => {
    const c = w / 2, q = g.createRadialGradient(c, c * 0.7, 30, c, c, c); q.addColorStop(0, '#d8261c'); q.addColorStop(0.7, '#a01210'); q.addColorStop(1, '#5a0608');
    g.fillStyle = '#f0c052'; g.beginPath(); g.arc(c, c, c - 6, 0, 7); g.fill(); g.fillStyle = '#3a0406'; g.beginPath(); g.arc(c, c, c - 34, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(c, c, c - 44, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,214,120,.55)'; g.lineWidth = 5; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.arc(c + Math.cos(a) * (c - 74), c + Math.sin(a) * (c - 74), 20, a - 1.3, a + 1.3); g.stroke(); }
    const s = String(n); g.font = `900 ${s.length > 2 ? 230 : 330}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#2a0204'; g.strokeText(s, c, c + 14);
    const f = g.createLinearGradient(0, c - 130, 0, c + 150); f.addColorStop(0, '#fff8d0'); f.addColorStop(0.5, '#ffd65a'); f.addColorStop(1, '#f0a020'); g.fillStyle = f; g.fillText(s, c, c + 14);
  });
  const m = mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05, color: new THREE.Color(1.12, 1.1, 1.05), fog: false, side: THREE.DoubleSide }), 0, 0, 0, null, false); m.renderOrder = 3; return m;
}
const leafCols = V => [['#6a9a3a', '#c8b84a', '#d8a84a'], ['#ffffff', '#e4eeff', '#cfe0ff'], ['#ffb0c8', '#ffd0e0', '#ff8ab0']][V];

/* ======================================================================
   0. 武士拔刀：走到木樁前 → 按刀靜立、萬籟俱寂 → 一道白光，人已在木樁另一側 → 緩緩收刀，「喀」一聲入鞘，木樁才滑開
   ====================================================================== */
function samurai(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'iai'), last = times[k - 1];
  const SP = Math.min(3.2, 13 / k), slot = i => (i - (k - 1) / 2) * SP, NEAR = Math.min(1.3, SP * 0.42), FAR = Math.min(1.25, SP * 0.4), Z = 0.34;
  const stage = bambooStage(X, R, { lx: slot(k - 1) + 2.6 }), S = stage.S;
  const posts = strawPosts(S, nums.map((_, i) => slot(i)), 0.8).map((p, i) => ({ ...p, T0: times[i], tc: times[i] - 1.35, c: crest(nums[i]), h: halo('#ffc24a', 2.4, 1.3), seam: halo('#ffe9a0', 0.9, 2.2), line: slashLine(S) }));
  posts.forEach(p => { S.add(p.c, p.h, p.seam); });
  const C = cast('samurai', { height: 1.98 }); S.add(C.root);
  const kat = makeSword(0.92, { w: 0.045, round: true, guard: '#d8a84a', grip: '#8a1a1a' }); hold(C, 'R', kat);
  // 走位：木樁左邊 → 一刀之後到右邊 → 走向下一根
  const legs = []; posts.forEach((p, i) => { const b = p.x - NEAR, t1 = p.T0 - 1.9, t0 = i ? p.T0 - 2.4 : 0.35; legs.push({ t0, t1, a: i ? posts[i - 1].x + FAR : b - (t1 - t0) * 1.35, b }); });
  const xAt = t => { let x = legs[0].a; posts.forEach((p, i) => { const l = legs[i]; if (t > l.t0) x = lerp(l.a, l.b, seg(t, l.t0, l.t1)); if (t > p.tc) x = lerp(l.b, p.x + FAR, ease.out(seg(t, p.tc, p.tc + 0.09))); }); return x; };
  const hatT = last + 1.62, endX = posts[k - 1].x + FAR, plan = [[-1, 'IaiReady']];
  posts.forEach((p, i) => { plan.push([legs[i].t0, 'Walk', true, 1.35 / pace('Walk', 1.98)], [legs[i].t1, 'IaiReady'], [p.tc - 0.05, 'IaiCut', false], [p.tc + 0.36, 'Sheathe', false, 1.36], [p.T0 - 0.02, 'IaiReady']); });
  plan.push([hatT - 0.74, 'KK_Leap', false], [hatT + 0.5, 'Sheathe', false, 1.5]);
  // 結尾跳劈：騰空時往前落到斗笠下方，斗笠的位置照刀刃命中的那一點算
  const LQ = 0.72, leapZ = q => Z + 0.75 * seg(q, 0.22, 0.69), leap = swingTrail(S, C, kat, 'KK_Leap', hatT - 0.74, 0.5, 0.8, q => C.at(endX, 0, leapZ(q), 0.5), '#ffe9c0', 0.35, 1.02), hitP = leap ? leap.pts[Math.round((LQ - 0.5) / 0.3 * 30)] : null;
  // 斗笠：結尾從天上飄下來，被一刀劈成兩半
  const hat = group(S), hatM = mat('#d8b46a', { r: 0.8, side: THREE.DoubleSide }), wv = mat('#a8803c', { r: 0.8 });
  const halves = [0, 1].map(s => { const h = group(hat); mesh(new THREE.ConeGeometry(0.5, 0.32, 36, 4, true, s * PI, PI), hatM, 0, 0.04, 0, h); for (const f of [0.35, 0.65, 0.99]) { const r = mesh(new THREE.TorusGeometry(0.5 * f, 0.008, 6, 30, PI), wv, 0, 0.2 - 0.32 * f, 0, h); r.rotation.set(PI / 2, 0, s ? PI / 2 : -PI / 2); } return h; });
  const HQ = hitP ? V3(0, 0, 0).lerpVectors(hitP[0], hitP[1], 0.6) : V3(endX + 0.12, 1.42, Z + 1.55), HX = HQ.x, HZ = HQ.z, HY = Math.max(0.9, HQ.y), hatLine = slashLine(S);
  const sp = new Particles(1400, { shape: 'spark', gravity: [0, -4, 0], drag: 1.5 }), gust = new Particles(1200, { shape: 'glow', add: false, gravity: [0, -0.7, 0], drag: 1.6, opacity: 0.95, fadeOut: 0.7 }), gold = new Particles(900, { shape: 'glow', gravity: [0, 0.5, 0], drag: 1.2 });
  posts.forEach(p => {
    gust.burst({ t: p.tc, n: 130, at: [p.x + 0.2, 0.5, 0.3], r: 1.1, flatY: 0.5, dir: [1, 0.35, 0.1], cone: 0.5, speed: [1.5, 5.5], life: [0.9, 1.8], size: [0.04, 0.09], colors: leafCols(0), k: 1, R });
    sp.burst({ t: p.tc + 0.03, n: 70, at: [p.x, 1.32, 0.12], r: 0.15, dir: [1, 0.2, 0.3], cone: 0.8, speed: [2, 6], life: [0.2, 0.5], size: [0.025, 0.05], colors: ['#ffffff', '#ffe0a0'], k: 3, R });
    gold.burst({ t: p.T0, n: 130, at: [p.x, 1.5, 0.3], r: 0.2, dir: [0, 1, 0.3], cone: 1.0, speed: [0.6, 2.6], life: [0.7, 1.5], size: [0.03, 0.07], colors: ['#ffe08a', '#ffc24a', '#ffffff'], k: 2.4, R });
  });
  sp.burst({ t: hatT, n: 90, at: [HX, HY, HZ], r: 0.2, speed: [1.5, 4], life: [0.3, 0.6], size: [0.03, 0.06], colors: ['#ffffff', '#ffe0a0'], k: 3, R });
  sp.done(); gust.done(); gold.done(); S.add(sp.points, gust.points, gold.points);
  // 運鏡：臉部特寫慢推（靜）→ 側面全景看刀光與收刀 → 靠近看木樁滑開
  const cam = cam0(), keys = [], q0 = posts[0];
  shot(keys, 0, 1.75, [q0.x - 5.4, 0.7, 6.6], [q0.x - 2.6, 1.3, 0], [q0.x - 3.4, 0.9, 5.2], [q0.x - 2.2, 1.35, 0.2], 42, 38, 'out');
  posts.forEach((p, i) => {
    const nx = i < k - 1 ? times[i + 1] - 2.32 : last + 0.82, from = i ? p.T0 - 2.32 : 1.75;
    shot(keys, from, p.tc - 0.03, [p.x + 0.5, 1.35, 2.7], [p.x - NEAR - 0.15, 1.3, Z], [p.x - 0.05, 1.5, 2.0], [p.x - NEAR, 1.48, Z], 36, 30, 'lin');
    shot(keys, p.tc - 0.03, p.T0 - 0.1, [p.x + 0.25, 1.05, 5.3], [p.x + 0.3, 1.2, 0], [p.x + 0.3, 1.1, 4.7], [p.x + 0.42, 1.2, 0], 38, 37, 'lin');
    shot(keys, p.T0 - 0.1, nx, [p.x - 0.2, 1.5, 4.3], [p.x + 0.2, 1.6, 0], [p.x - 0.35, 1.7, 4.0], [p.x + 0.2, 1.72, 0], 39, 38, 'out');
  });
  shot(keys, last + 0.82, hatT, [endX + 1.2, 0.95, 6.3], [endX + 0.05, 1.42, Z + 0.6], [endX + 0.95, 1.0, 5.9], [endX + 0.05, 1.35, Z + 0.8], 37, 37, 'lin');
  keys.push({ t: dur + 0.4, p: [endX + 0.4, 1.3, 5.3], l: [endX, 1.15, Z + 0.8], fov: 36, e: 'inOut' });
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake * 0.6, hand: 0.018 }); stage.tick(t);
      C.at(xAt(t), 0, leapZ(t - hatT + 0.74), t > last + 0.82 ? 0.5 : PI / 2).act(t, plan, 0.12); leap?.show(t);
      // 手上的刀：出刀才看得到；收刀時刀身一寸寸滑進鞘裡
      const cur = [...posts.map(p => p.tc), hatT - 0.6].filter(c => t > c - 0.03).pop(), sh = cur === undefined ? 1 : cur > hatT - 0.7 ? Math.max(1 - seg(t, hatT - 0.62, hatT - 0.5), seg(t, hatT + 0.5 + 0.35, hatT + 0.5 + 0.8)) : seg(t, cur + 0.36 + 0.42, cur + 0.36 + 0.86);
      kat.visible = sh < 1; kat.scale.y = Math.max(0.1, 1 - 0.9 * sh);
      let dark = 0;
      posts.forEach(p => {
        const c = t - p.tc, u = seg(c, 0, 0.42); dark = Math.max(dark, bell(seg(c, -0.06, 0.24)));
        p.line.visible = u > 0 && u < 1; if (p.line.visible) { p.line.position.set(p.x, 1.32, 0.2); p.line.quaternion.copy(cam.quaternion); p.line.rotateZ(0.675); p.line.scale.set(7.5 * ease.outQuint(seg(c, 0, 0.12)), 0.16 * (1 - u) ** 1.6 + 0.004, 1); p.line.material.opacity = 1 - u * u; }
        // 收刀的瞬間：先慢慢滑、再掉下去
        const a = t - (p.T0 - 0.1), s1 = seg(a, 0, 0.55), sl = s1 * s1, fa = seg(a, 0.55, 0.98), bo = 0.08 * bell(seg(a, 0.98, 1.2));
        p.upper.position.set(-0.17 * sl - 0.42 * fa, p.y0 - 0.136 * sl - 1.03 * fa * fa + bo, 0.34 * fa + 0.12 * smooth(seg(a, 0.98, 1.5))); p.upper.rotation.z = 1.571 * fa ** 1.4;
        const g = seg(a, 0, 0.1) * (1 - seg(t, p.T0 + 0.2, p.T0 + 0.8)); p.seam.visible = g > 0; p.seam.position.set(p.x, p.y0, 0.2); p.seam.material.opacity = g;
        const on = t >= p.T0 - 0.01, up = ease.out(seg(t, p.T0, p.T0 + 0.5)), sc = ease.outBack(seg(t, p.T0 - 0.02, p.T0 + 0.42), 1.5);
        p.c.visible = p.h.visible = on; if (on) { p.c.position.set(p.x, 1.42 + 0.62 * up + 0.03 * Math.sin((t - p.T0) * 2), 0.3); p.c.scale.setScalar(Math.max(0.02, sc)); p.c.quaternion.copy(cam.quaternion); p.c.rotateY((1 - ease.out(seg(t, p.T0, p.T0 + 0.7))) * TAU); p.h.position.set(p.x, p.c.position.y, 0.1); p.h.material.opacity = 0.35 + 0.65 * bell(seg(t, p.T0, p.T0 + 0.7)); }
      });
      // 斗笠
      const fl = Math.max(0, hatT - t), hc = seg(t, hatT + 0.03, hatT + 0.6), hu = seg(t, hatT, hatT + 0.4);
      hat.visible = t > last + 0.82; hat.position.set(HX + 0.14 * Math.sin(fl * 7), HY + 1.7 * fl, HZ); hat.rotation.set(0.3 * Math.sin(fl * 5), fl * 3, 0.25 * Math.sin(fl * 6));
      halves.forEach((h, j) => { const s = j ? 1 : -1; h.position.set(s * (0.05 * Math.min(1, hc * 6) + 0.45 * hc), -(HY - 0.1) * hc * hc, s * 0.1 * hc); h.rotation.set(0.25 * hc, s * 0.5 * hc, s * 0.5 * Math.sin(hc * PI) + s * 0.1 * hc); });
      hatLine.visible = hu > 0 && hu < 1; if (hatLine.visible) { hatLine.position.set(HX, HY + 0.05, HZ + 0.1); hatLine.quaternion.copy(cam.quaternion); hatLine.rotateZ(1.35); hatLine.scale.set(4.5 * ease.outQuint(seg(t, hatT, hatT + 0.12)), 0.12 * (1 - hu) ** 1.6 + 0.004, 1); hatLine.material.opacity = 1 - hu * hu; }
      dark = Math.max(dark, bell(seg(t, hatT - 0.06, hatT + 0.22)));
      sp.update(t); gust.update(t); gold.update(t);
      const cf = cutFx(t, cuts, { flash: 0.05, zoom: 0.02 }), still = Math.max(0, ...posts.map(p => smooth(seg(t, p.T0 - 1.95, p.tc)) * (t < p.tc ? 1 : 0)));
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.9, exposure: 1 - 0.62 * dark, vignette: 0.6 + 0.35 * still, sat: 1.12 - 0.5 * still - 0.7 * dark, tint: [1.06, 0.98, 0.92], ca: 0.01 * dark };
    }
  };
}

/* ======================================================================
   1. 忍者瞬斬：衝進場後空翻 → 立正結印 → 化成一陣煙消失 → 從煙裡現身、手握短刀 → 一瞬間滑過全場，一刀全斬 → 號碼接連跳出 → 替身術
   ====================================================================== */
function ninja(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'shinobi'), last = times[k - 1], D = times[0] - 6.3;
  const SP = Math.min(1.5, 6 / k), slot = i => (i - (k - 1) / 2) * SP, edge = slot(k - 1), XA = -edge - 2.0, XB = edge + 1.9, ZL = 0.42;
  const stage = bambooStage(X, R, { lx: edge + 2.9 }), S = stage.S;
  const posts = strawPosts(S, nums.map((_, i) => slot(i)), 0.16).map((p, i) => { const b = faceNumber(ball(nums[i], 0.25)), h = halo('#8ac8ff', 1.5, 1.4); S.add(b, h); return { ...p, T0: times[i], b, h }; });
  const C = cast('ninja', { height: 1.84 }), piv = group(S), HIP = 0.95; piv.add(C.root);
  const kn = makeSword(0.56, { w: 0.045, round: true, guard: '#6a7080', grip: '#14161c' }); hold(C, 'R', kn);
  // 時間點（號碼只有一個時整段往後挪 D 秒）
  const tb = 1.45, tFlip = tb + 0.24, tLand = tFlip + 0.66, tSeal = tLand + 0.42, tGone = 3.72 + D, tBack = 4.38 + D, tc = times[0] - 0.95, tEnd = last + 1.25;
  const plan = [[-1, 'NinRun', true, 6.2 / 1.16 / pace('NinRun', 1.84)], [1.32, 'Crouch', false, 2.0], [tFlip, 'Tuck'], [tLand - 0.06, 'Land', false, 1.6], [tSeal, 'Seal'], [tBack - 0.3, 'DashReady'], [tc - 0.05, 'DashCut', false], [last + 0.42, 'KK_Throw', false]];
  const nin = label('忍', { w: 512, h: 512, fg: '#ffffff', stroke: '#0a2a6a', sw: 30, glow: '#4aa8ff', font: '"Kaiti TC", "BiauKai", "DFKai-SB", serif', size: 400, width: 2.6, emit: 1.7, dw: false }); S.add(nin);
  const seal = [0, 1].map(i => { const r = shockRing('#6ab8ff', 1.6); r.rotation.x = -PI / 2; r.position.set(0, 0.05 + i * 0.01, 1.0); S.add(r); return r; });
  const line = slashLine(S, '#cfeaff', 7), ghosts = slashLine(S, '#5aa0ff', 1.6);
  // 化煙：灰白煙團＋幾縷往上竄；替身木頭
  const smoke = new Particles(1400, { shape: 'smoke', add: false, drag: 2.2, grow: 1.6, gravity: [0, 0.35, 0], opacity: 0.62, fadeIn: 0.03, fadeOut: 0.35 });
  const poof = (t, x, z, n = 120) => { smoke.burst({ t, n, at: [x, 0.95, z], r: 0.5, speed: [0.6, 3.0], life: [0.35, 0.95], size: [0.22, 0.5], colors: ['#dfe6f4', '#b8c4dc', '#93a2c2'], k: 1, R }); smoke.burst({ t, n: n >> 1, at: [x, 0.15, z], r: 0.3, flatY: 0.2, dir: [0, 0.15, 0], cone: 1.5, speed: [1.4, 3.8], life: [0.4, 1.0], size: [0.2, 0.42], colors: ['#cfd8ea', '#a9b7d2'], k: 1, R }); };
  poof(tGone, 0, 1.0); poof(tBack, XA, ZL); poof(tEnd, XB, ZL);
  const chakra = new Particles(500, { shape: 'glow', drag: 0.2, gravity: [0, 1.0, 0], fadeOut: 0.5 }); for (let i = 0; i < 500; i++) { const a = R() * TAU, r = R.range(0.45, 0.9); chakra.add([Math.cos(a) * r, R.range(0, 0.4), 1.0 + Math.sin(a) * r], [-Math.sin(a) * 1.4, R.range(0.6, 2), Math.cos(a) * 1.4], tSeal + 0.1 + R() * Math.max(0.6, tGone - tSeal - 0.2), R.range(0.5, 0.9), R.range(0.03, 0.08), R.pick(['#6ab8ff', '#bfe4ff', '#2a7aff']), 2.6); }
  const sp = new Particles(1600, { shape: 'spark', gravity: [0, -4, 0], drag: 1.4 }), snow = new Particles(900, { shape: 'glow', add: false, gravity: [0, -1.6, 0], drag: 1.6, opacity: 0.9 });
  for (let i = 0; i < 26; i++) { const u = i / 25, x = lerp(XA, XB, u); snow.burst({ t: tc + u * 0.16, n: 20, at: [x, 0.08, ZL], r: 0.25, flatY: 0.1, dir: [0.8, 0.9, 0], cone: 0.7, speed: [0.8, 3.2], life: [0.5, 1.2], size: [0.04, 0.11], colors: ['#ffffff', '#dfe9ff'], k: 1, R }); }
  snow.burst({ t: tLand, n: 90, at: [0, 0.06, 1.0], r: 0.3, flatY: 0.1, dir: [0, 0.6, 0], cone: 1.4, speed: [0.8, 2.4], life: [0.4, 0.9], size: [0.05, 0.12], colors: ['#ffffff'], k: 1, R });
  posts.forEach(p => { sp.burst({ t: tc + 0.08, n: 26, at: [p.x, p.y0, 0.15], r: 0.12, dir: [1, 0.1, 0.4], cone: 0.7, speed: [2, 6], life: [0.2, 0.45], size: [0.025, 0.05], colors: ['#ffffff', '#bfe4ff'], k: 3, R }); sp.burst({ t: p.T0, n: 90, at: [p.x, p.y0 + 0.2, 0.1], r: 0.15, dir: [0, 1, 0.3], cone: 1.1, speed: [1.5, 4.5], life: [0.4, 0.9], size: [0.03, 0.06], colors: ['#ffffff', '#8ac8ff', '#ffe28a'], k: 3, R }); smoke.burst({ t: p.T0 - 0.03, n: 26, at: [p.x, p.y0, 0], r: 0.15, speed: [0.4, 1.4], life: [0.4, 0.8], size: [0.18, 0.36], colors: ['#ffffff', '#cfe0ff'], k: 1, R }); });
  smoke.done(); chakra.done(); sp.done(); snow.done(); S.add(smoke.points, chakra.points, sp.points, snow.points);
  const log = group(S), bark = mat('#7a5232', { r: 0.9 }), ring = mat('#e2c08a', { r: 0.8 }); mesh(cyl(0.2, 0.21, 0.95, 26), [bark, ring, ring], 0, 0, 0, log); for (const y of [-0.28, 0.3]) mesh(new THREE.TorusGeometry(0.21, 0.012, 6, 30), mat('#4a2e18', { r: 0.9 }), 0, y, 0, log).rotation.x = PI / 2; mesh(new THREE.TorusGeometry(0.212, 0.03, 8, 30), mat('#22305a', { r: 0.7 }), 0, 0.2, 0, log).rotation.x = PI / 2; mesh(rbox(0.2, 0.09, 0.02, 0.008), metal('#cfd6e2', 0.3), 0, 0.2, 0.225, log); shadowAll(log);
  // 煙霧彈：從右手甩到腳邊，砸出一團煙
  const bomb = group(S), RG = C.A?.model.getObjectByName('GripR'), bp = V3(0, 0, 0), tRel = last + 1.12, bGo = V3(XB + 0.2, 0.08, ZL + 0.45), b0 = V3(XB - 0.2, 1.5, ZL + 0.4); mesh(sphere(0.075, 20, 14), mat('#23283a', { r: 0.4, cc: 0.6 }), 0, 0, 0, bomb); mesh(new THREE.TorusGeometry(0.076, 0.012, 8, 24), mat('#c8322a', { r: 0.5 }), 0, 0, 0, bomb).rotation.x = PI / 2; mesh(sphere(0.02, 10, 8), glow('#ffb04a', 3), 0, 0.09, 0, bomb, false);
  if (RG) { piv.position.set(XB, HIP, ZL); piv.rotation.set(0, 0.25, 0); C.root.position.set(0, -HIP, 0); C.pose('KK_Throw', tRel - last - 0.42, false); S.updateMatrixWorld(true); RG.getWorldPosition(b0); }
  const sign = label('替身術！', { w: 768, h: 300, bg: '#16203e', border: '#8ac8ff', bw: 14, radius: 60, fg: '#ffffff', font: ZH_FONT, size: 150, width: 1.25, emit: 1.15 }); S.add(sign);
  const cam = cam0(), keys = [], W = (edge + 2.8) / 0.6;
  shot(keys, 0, tb, [2.6, 0.6, 6.4], [-1.6, 1.2, 1.2], [1.1, 0.8, 6.0], [-0.1, 1.0, 1.5], 44, 42, 'out');
  keys.push({ t: tLand + 0.3, p: [0.35, 1.1, 5.7], l: [0, 1.05, 1.0], fov: 42, e: 'inOut' });
  shot(keys, tSeal, tGone + 0.06, [0.5, 1.25, 4.4], [0, 1.5, 0.6], [0.12, 1.4, 3.7], [0, 1.5, 0.6], 44, 40, 'lin');
  shot(keys, tGone + 0.3, tBack - 0.1, [edge * 0.3 + 0.8, 1.0, W * 0.82], [0, 1.2, 0], [edge * 0.3 + 0.5, 1.0, W * 0.78], [0, 1.2, 0], 40, 40, 'lin');
  shot(keys, tBack - 0.1, tc - 0.04, [XA + 2.0, 0.8, 3.6], [XA + 0.15, 0.85, ZL], [XA + 1.4, 0.85, 2.9], [XA + 0.15, 0.9, ZL], 38, 34, 'inOut');
  shot(keys, tc - 0.04, times[0] - 0.12, [0.3, 1.15, W], [0.25, 1.1, 0], [0.25, 1.2, W * 0.96], [0.25, 1.12, 0], 40, 40, 'lin');
  keys.push({ t: last + 0.72, p: [-0.3, 1.75, W * 0.8], l: [0.05, 1.45, 0], fov: 40, e: 'inOut' });
  shot(keys, last + 0.72, dur + 0.4, [XB + 1.0, 1.0, 4.3], [XB - 0.35, 1.05, ZL], [XB + 0.6, 1.1, 3.9], [XB - 0.35, 1.0, ZL], 38, 37, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const dash = bell(seg(t, tc - 0.03, tc + 0.26));
      rig(cam, t, { shake: H.shake * 0.8 + 0.03 * bell(seg(t, tc, tc + 0.4)), hand: 0.024 }); stage.tick(t);
      // 忍者的位置：跑進場 → 後空翻 → 結印 → 不見 → 左邊現身 → 右邊
      let x = 0, y = 0, z = 1.0, ry = 0, rx = 0, vis = t < tGone + 0.04 || (t > tBack - 0.02 && t < tEnd + 0.04);
      if (t < tGone + 0.3) {
        const run = seg(t, 0.2, 1.36); x = lerp(-6.2, 0, run); z = lerp(1.5, 2.0, run); ry = lerp(PI / 2, 0, smooth(seg(t, 1.2, 1.42)));
        const u = seg(t, tFlip, tLand); if (u > 0) { z = lerp(2.0, 1.0, u); y = 4 * 1.15 * u * (1 - u); rx = -TAU * smooth(seg(u, 0.04, 0.96)); }
      } else { z = ZL; ry = PI / 2; x = lerp(XA, XB, ease.out(seg(t, tc, tc + 0.17))); ry = lerp(PI / 2, 0.25, smooth(seg(t, last + 0.3, last + 0.6))); }
      piv.visible = vis; piv.position.set(x, y + HIP, z); piv.rotation.set(rx, ry, 0); C.root.position.set(0, -HIP, 0); C.act(t, plan, 0.1);
      kn.visible = t > tBack - 0.1 && t < last + 0.45; bomb.visible = t > last + 0.55 && t < tEnd; if (bomb.visible) { if (t < tRel && RG) { piv.updateMatrixWorld(true); RG.getWorldPosition(bp); bomb.position.copy(bp); } else bomb.position.lerpVectors(b0, bGo, ease.in(seg(t, tRel, tEnd))); }
      // 「忍」字與腳下的查克拉圈
      const nu = seg(t, tSeal + 0.22, tSeal + 0.5), nf = 1 - seg(t, tGone - 0.05, tGone + 0.2); nin.visible = nu > 0 && nf > 0; nin.position.set(0, 1.95, -0.9); nin.scale.setScalar(lerp(2.6, 1, ease.out(nu)) * (1 + 0.06 * Math.sin(t * 5))); nin.material.opacity = nu * nf * 0.95; nin.quaternion.copy(cam.quaternion);
      seal.forEach((r, i) => r.userData.anim(t, tSeal + 0.25 + i * 0.5, 3.2, 0.8));
      // 一道光線穿過全部木樁
      const lu = seg(t, tc, tc + 0.75); line.visible = ghosts.visible = lu > 0 && lu < 1;
      if (line.visible) { const grow = ease.out(seg(t, tc, tc + 0.17)), L0 = XA - 0.6, L1 = lerp(XA, XB + 1.2, grow); line.position.set((L0 + L1) / 2, 1.33, 0.25); line.rotation.set(0, 0, 0); line.scale.set(Math.max(0.1, L1 - L0), 0.13 * (1 - lu) ** 2 + 0.005, 1); line.material.opacity = 1 - lu ** 3; ghosts.position.set((L0 + L1) / 2, 1.0, 0.3); ghosts.scale.set(Math.max(0.1, L1 - L0), 1.6 * (1 - lu) ** 2, 1); ghosts.material.opacity = 0.5 * (1 - lu) ** 2; }
      posts.forEach(p => {
        // 停頓一下，上半截才往後倒；號碼球從切口蹦出來，落在木樁上
        const a = t - (p.T0 - 0.1), sl = smooth(seg(a, 0, 0.12)), fa = seg(a, 0.1, 0.5), bo = 0.07 * bell(seg(a, 0.5, 0.7));
        p.upper.position.set(0.05 * sl, p.y0 + 0.02 * sl - 1.16 * fa * fa + bo, -0.08 * sl - 0.62 * fa); p.upper.rotation.x = -1.571 * fa ** 1.2;
        const on = t >= p.T0 - 0.01, u = seg(t, p.T0, p.T0 + 0.62), b2 = bell(seg(t, p.T0 + 0.62, p.T0 + 0.88));
        p.b.visible = p.h.visible = on; if (on) { const by = p.y0 + 0.24 + 4 * 0.62 * u * (1 - u) + 0.09 * b2; p.b.position.set(p.x, by, 0.02 + 0.1 * bell(u)); p.b.scale.setScalar(Math.min(1, 0.3 + seg(t, p.T0, p.T0 + 0.12))); p.b.rotation.y = (1 - ease.out(seg(t, p.T0, p.T0 + 0.75))) * TAU * 1.5 + 0.16 * Math.sin((t - p.T0) * 1.6); p.h.position.set(p.x, by, -0.15); p.h.material.opacity = 0.25 + 0.75 * (1 - seg(t, p.T0, p.T0 + 0.6)); }
      });
      // 替身木頭
      const lt = t - tEnd - 0.02, dn = seg(lt, 0, 0.3), hop = 0.16 * bell(seg(lt, 0.3, 0.52)) + 0.04 * bell(seg(lt, 0.52, 0.66)); log.visible = lt > 0; log.position.set(XB, 0.475 + 0.95 * (1 - dn * dn) + hop, ZL); log.rotation.set(0, 0.2, 0.22 * Math.sin(lt * 16) * Math.exp(-lt * 3.4));
      const su = ease.outBack(seg(t, tEnd + 0.42, tEnd + 0.68), 2.2); sign.visible = t > tEnd + 0.42; sign.position.set(XB - 0.05, 1.62, ZL); sign.scale.setScalar(Math.max(0.01, su)); sign.quaternion.copy(cam.quaternion);
      smoke.update(t); chakra.update(t); sp.update(t); snow.update(t);
      const cf = cutFx(t, cuts, { flash: 0.1 }), hush = smooth(seg(t, tc + 0.25, tc + 0.5)) * (1 - seg(t, times[0] - 0.1, times[0]));
      return { flash: Math.max(cf.flash, 0.4 * bell(seg(t, tc + 0.02, tc + 0.22)), 0.25 * bell(seg(t, tGone - 0.02, tGone + 0.2))), zoom: Math.max(cf.zoom, 0.16 * dash), bloom: 1.1, exposure: 1.1 - 0.35 * hush, vignette: 0.7 + 0.2 * hush, sat: 1.12 - 0.4 * hush, tint: [0.94, 0.98, 1.08], ca: 0.012 * dash };
    }
  };
}

/* ======================================================================
   2. 女忍者飛鏢：跑進來跳上竹竿 → 蹲低蓄力、蹬竿 → 往前空翻一圈 → 打開身體射出手裡劍（鏡頭跟著飛）→ 膝蓋一彎落在下一根竿頂 → 射斷繩結，卷軸唰地展開
   ====================================================================== */
function kunoichi(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'kunai'), last = times[k - 1];
  const SP = Math.min(2.5, 10 / k), slot = i => (i - (k - 1) / 2) * SP, px = j => (j - k / 2) * SP, ph = j => 1.95 + 0.22 * Math.sin(j * 2.3 + 0.6), ZP = 0.55, ZS = -1.35, YT = 3.95;
  const stage = bambooStage(X, R, { lx: px(k) + 1.5 }), S = stage.S;
  // 踏腳的竹竿
  const bt = canvasTex(64, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#5a8a34'); q.addColorStop(0.5, '#a4c85a'); q.addColorStop(1, '#4a7a2a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(30,50,10,.7)'; for (let y = 60; y < h; y += 130) g.fillRect(0, y, w, 7); }), bm = mat('#ffffff', { map: bt, r: 0.45, cc: 0.4 }), cutM = mat('#efe6b8', { r: 0.8 }), nodeM = mat('#6f9440', { r: 0.6 });
  const poles = Array.from({ length: k + 1 }, (_, j) => { const h = ph(j), g = group(S, px(j), 0, ZP); mesh(cyl(0.105, 0.125, h, 22), [bm, cutM, cutM], 0, h / 2, 0, g); for (let y = 0.45; y < h - 0.2; y += 0.55) mesh(new THREE.TorusGeometry(0.122 - 0.02 * y / h, 0.014, 6, 24), nodeM, 0, y, 0, g).rotation.x = PI / 2; shadowAll(g); return { g, h, x: px(j) }; });
  // 掛卷軸的竹架
  const wide = px(k) + 0.9; for (const s of [-1, 1]) mesh(cyl(0.07, 0.085, YT + 0.45, 18), bm, s * wide, (YT + 0.45) / 2, ZS - 0.06, S); mesh(cyl(0.055, 0.055, wide * 2 + 0.6, 16), bm, 0, YT + 0.2, ZS - 0.06, S).rotation.z = PI / 2;
  const dk = mat('#4a2412', { r: 0.4, cc: 0.5 }), gd = metal('#e0b04a', 0.3), pap = mat('#f2e6c4', { r: 0.85 }), red = mat('#d0203a', { r: 0.6, sheen: '#ff8a9a' });
  const rolls = nums.map((n, i) => {
    const g = group(S, slot(i), YT, ZS), rod = (y, p) => { const q = mesh(cyl(0.032, 0.032, 1.36, 14), dk, 0, y, 0, p); q.rotation.z = PI / 2; for (const s of [-1, 1]) mesh(sphere(0.052, 16, 12), gd, s * 0.69, y, 0, p); return q; };
    for (const s of [-1, 1]) mesh(cyl(0.008, 0.008, 0.2, 6), red, s * 0.45, 0.1, 0, g); rod(0, g);
    const tex = canvasTex(600, 1000, (c, w, h) => { c.fillStyle = '#c8486a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,220,230,.35)'; for (let a = 0; a < 9; a++) for (let b = 0; b < 15; b++) { c.beginPath(); c.arc(a * 76 + (b % 2) * 38, b * 72, 13, 0, 7); c.fill(); } c.fillStyle = '#fbf4e0'; c.fillRect(52, 90, w - 104, h - 200); c.strokeStyle = '#d8a84a'; c.lineWidth = 8; c.strokeRect(52, 90, w - 104, h - 200); c.fillStyle = 'rgba(255,150,180,.55)'; for (const [x, y, r] of [[110, 180, 24], [w - 120, h - 200, 30], [150, h - 170, 18], [w - 150, 150, 16]]) for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, r * 0.5, a, 0, 7); c.fill(); } c.fillStyle = '#1a1010'; c.font = `900 ${n > 99 ? 250 : 340}px "Kaiti TC", "BiauKai", "DFKai-SB", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w / 2, h * 0.46); c.fillStyle = '#c81a1a'; c.fillRect(w / 2 - 52, h - 260, 104, 104); c.fillStyle = '#ffe9dc'; c.font = `900 66px ${ZH_FONT}`; c.fillText('中', w / 2, h - 206); });
    const paper = mesh(new THREE.PlaneGeometry(1.2, 2.0), mat('#ffffff', { map: tex, r: 0.8, side: THREE.DoubleSide }), 0, 0, 0.0, g, false); paper.castShadow = true;
    const low = group(g); rod(0, low); const roll = mesh(cyl(0.1, 0.1, 1.2, 26), pap, 0, 0, 0, low); roll.rotation.z = PI / 2;
    const tie = group(g); mesh(new THREE.TorusGeometry(0.112, 0.022, 8, 26), red, 0, -0.075, 0, tie).rotation.y = PI / 2; for (const s of [-1, 1]) { const b = mesh(sphere(0.055, 14, 10), red, s * 0.05, -0.05, 0.125, tie); b.scale.set(1.1, 0.7, 0.4); b.rotation.z = s * 0.5; }
    shadowAll(low); shadowAll(tie); return { g, paper, low, roll, tie, x: slot(i), T0: times[i], tl: times[i] - 1.6, td: times[i] - 0.52, tr: times[i] - 0.88, th: times[i] - 0.36 };
  });
  // 手裡劍：四角星，中間有孔
  const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 0.052 : 0.17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, 0.02, 0, TAU, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.006); })(), stM = metal('#c8d0dc', 0.18);
  const stars3 = rolls.map(r => [0, -1, 1].map(s => { const m = mesh(star, stM, 0, 0, 0, S), to = V3(r.x + s * 0.62, YT + (s ? 0.2 : -0.08), ZS + (s ? 0.01 : 0.14)); return { m, to, s }; }));
  const trail = rolls.map(() => slashLine(S, '#ffd0e4', 2.2)); trail.forEach(l => { l.material.depthTest = true; });
  const C = cast('kunoichi', { height: 1.8 }), piv = group(S), HIP = 0.95; piv.add(C.root); C.root.position.y = -HIP;   // 空翻繞著腰轉
  const jump0 = 1.35, up0 = 2.05, plan = [[-1, 'NinRun', true, 5.2 / 1.2 / pace('NinRun', 1.8)], [jump0 - 0.02, 'Leap'], [up0 - 0.03, 'PoleLand', false], [up0 + 0.59, 'Perch']];
  // 每一跳：蹲低 0.42 秒 → 蹬竿（tl）→ 抱膝前翻（tf0～tf1）→ 出鏢（tr）→ 伸腿落竿（td）
  rolls.forEach(r => { r.tf0 = r.tl + 0.07; r.tf1 = r.tl + 0.53; plan.push([r.tl - 0.42, 'Spring', false], [r.tl + 0.06, 'Tuck'], [r.tr - 0.33, 'Throw', false], [r.td - 0.03, 'PoleLand', false], [r.td + 0.59, 'Perch']); });
  const tEnd = last + 0.9; plan.push([tEnd, 'Proud']);
  /* 騰空的位置（u＝這一跳的 0～1）：拋物線，水平等速 */
  const FLY = 0.95, airX = (i, u) => lerp(px(i), px(i + 1), u), airY = (i, u) => lerp(ph(i), ph(i + 1), u) + 4 * FLY * u * (1 - u);
  const sp = new Particles(1400, { shape: 'spark', gravity: [0, -4, 0], drag: 1.4 }), petals = new Particles(2400, { shape: 'glow', add: false, gravity: [0, -0.5, 0], drag: 1.3, opacity: 0.95, fadeOut: 0.75 });
  rolls.forEach((r, i) => {
    sp.burst({ t: r.th, n: 80, at: [r.x, YT - 0.05, ZS + 0.15], r: 0.06, dir: [0, 0.2, 1], cone: 1.2, speed: [1.5, 4.5], life: [0.25, 0.6], size: [0.025, 0.055], colors: ['#ffffff', '#ffe0a0', '#ff9ab8'], k: 3, R });
    petals.burst({ t: r.T0, n: 170, at: [r.x, 3.0, ZS + 0.3], r: 0.7, speed: [0.8, 3.2], life: [1.2, 2.4], size: [0.045, 0.09], colors: leafCols(2), k: 1.05, R });
    petals.burst({ t: r.td, n: 40, at: [px(i + 1), ph(i + 1), ZP], r: 0.15, flatY: 0.1, dir: [0, 0.4, 0], cone: 1.4, speed: [0.6, 1.8], life: [0.6, 1.2], size: [0.04, 0.08], colors: leafCols(2), k: 1.05, R });
  });
  // 結尾：花瓣繞著她旋轉而上
  const ex = px(k), ey = ph(k); for (let i = 0; i < 700; i++) { const a = R() * TAU, r = R.range(0.55, 1.0), y = R.range(-0.7, 0.4), sp2 = R.range(3.2, 5); petals.add([ex + Math.cos(a) * r, ey + y, ZP + Math.sin(a) * r], [-Math.sin(a) * sp2, R.range(1.6, 3.4), Math.cos(a) * sp2], tEnd - 0.1 + R() * 1.3, R.range(0.9, 1.6), R.range(0.05, 0.1), R.pick(leafCols(2)), 1.05); }
  sp.done(); petals.done(); S.add(sp.points, petals.points);
  const nice = label('漂亮！', { w: 640, h: 300, bg: '#ffffff', border: '#ff6a9a', bw: 14, radius: 130, fg: '#d02a5a', font: ZH_FONT, size: 160, width: 1.05, emit: 1.05 }); S.add(nice);
  const cam = cam0(), keys = [], pos = V3(), y0 = ph(0);
  shot(keys, 0, up0 + 0.1, [px(0) + 1.6, 0.6, 5.8], [px(0) - 1.5, 1.4, ZP], [px(0) + 1.1, 1.0, 5.2], [px(0) + 0.1, 2.3, ZP], 44, 40, 'inOut');
  rolls.forEach((r, i) => {
    const mx = r.x, nx = i < k - 1 ? times[i + 1] - 2.05 : last + 0.86;
    shot(keys, i ? r.T0 - 2.05 : up0 + 0.1, r.tr + 0.05, [mx - 0.9, 1.3, 5.9], [mx - 0.45, 2.75, ZP], [mx + 0.7, 1.15, 5.5], [mx + 0.05, 3.05, ZP], 40, 39, 'inOut');
    shot(keys, r.tr + 0.05, r.th + 0.03, [mx - 1.05, 3.5, 1.9], [mx, YT - 0.1, ZS], [mx - 0.35, 3.8, 0.35], [mx, YT - 0.06, ZS], 40, 46, 'in');
    shot(keys, r.th + 0.03, nx, [mx - 0.25, 2.55, 3.3], [mx + 0.1, 3.02, ZS], [mx - 0.1, 2.75, 3.0], [mx + 0.08, 2.98, ZS], 42, 41, 'out');
  });
  shot(keys, last + 0.86, dur + 0.4, [ex - 1.5, 1.7, 5.2], [ex - 0.35, 2.7, ZP], [ex - 0.8, 2.1, 4.5], [ex - 0.3, 2.75, ZP], 40, 38, 'out');
  const { rig, cuts } = rigOf(keys), spring = (t, t0) => (t < t0 ? 0 : Math.exp(-(t - t0) * 3.4) * Math.sin((t - t0) * 15));
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake * 0.7, hand: 0.026 }); stage.tick(t);
      const hits = [up0, ...rolls.map(r => r.td)]; let ry = PI / 2, flip = 0;
      poles.forEach((p, j) => { const b = spring(t, hits[j]); p.g.rotation.z = -0.07 * b; p.g.scale.y = 1 - 0.035 * b; });
      if (t < up0) { const u = seg(t, jump0, up0), rx = px(0) - 1.5; pos.set(t < jump0 ? lerp(rx - 5.2, rx, seg(t, 0.15, jump0)) : lerp(rx, px(0), u), t < jump0 ? 0 : lerp(0, y0, u) + 4 * 0.75 * u * (1 - u), ZP); }
      else {
        let j = 0; pos.set(px(0), y0, ZP);
        rolls.forEach((r, i) => { if (t >= r.tl) { j = i + 1; const u = seg(t, r.tl, r.td); pos.set(airX(i, u), airY(i, u), ZP + 0.3 * bell(u)); flip = TAU * ease.inOut(seg(t, r.tf0, r.tf1));
          // 翻完才轉向卷軸（只轉大約四分之一圈，其餘靠扭腰），出鏢後轉回前進方向落地
          const aim = Math.atan2(r.x - pos.x, ZS - pos.z), a2 = aim < 0 ? aim + TAU : aim; ry = lerp(PI / 2, a2, 0.72 * smooth(seg(t, r.tf1 - 0.12, r.tr - 0.02)) * (1 - smooth(seg(t, r.tr + 0.06, r.td)))); } });
        const b = spring(t, hits[j]), top = j ? t >= rolls[j - 1].td : true; if (top) { pos.x += 0.07 * b * ph(j); pos.y *= 1 - 0.035 * b; }
      }
      ry = lerp(ry, 0.15, smooth(seg(t, tEnd - 0.05, tEnd + 0.4)));
      piv.position.set(pos.x, pos.y + HIP, pos.z); piv.rotation.set(flip, ry, 0, 'YXZ'); C.act(t, plan, 0.1);
      rolls.forEach((r, i) => {
        const u = seg(t, r.tr, r.th);
        stars3[i].forEach(({ m, to, s }) => { m.visible = t > r.tr; if (!m.visible) return; const ur = seg(r.tr, r.tl, r.td), ux = airX(i, ur), fy = airY(i, ur) + 1.35; m.position.set(lerp(ux + s * 0.05, to.x, u), lerp(fy, to.y, u) + 0.1 * bell(u), lerp(ZP - 0.1, to.z, u)); m.rotation.set(s ? 0.3 : 0.15, s * 0.3, u < 1 ? t * 42 : 0.4 + s); m.scale.setScalar(1.15); if (!s && t > r.th) m.position.z -= 0.02; });
        const L = trail[i], st = stars3[i][0].m; L.visible = u > 0.02 && u < 1; if (L.visible) { L.position.copy(st.position); L.position.z += 0.35; L.quaternion.copy(cam.quaternion); L.scale.set(0.9, 0.035, 1); L.material.opacity = 0.5; }
        // 繩結斷掉 → 卷軸往下掉、展開，尾端彈兩下
        const cutd = t >= r.th; r.tie.visible = !cutd; const un = seg(t, r.T0 - 0.03, r.T0 + 0.34), drop = ease.in(un), bn = un >= 1 ? 0.05 * Math.exp(-(t - r.T0 - 0.34) * 5) * Math.abs(Math.sin((t - r.T0 - 0.34) * 13)) : 0, len = Math.max(0.001, (un < 1 ? drop : 1 - bn));
        r.paper.visible = un > 0.01; r.paper.scale.y = len; r.paper.position.y = -1.0 * len - 0.02; r.low.position.set(0, -2.0 * len - (cutd ? 0.02 : 0.075), cutd ? 0 : 0.0); const rr = lerp(1, 0.38, len); r.roll.scale.set(rr, 1, rr); r.roll.rotation.x = un * 14;
        r.g.rotation.x = cutd ? 0.05 * Math.sin((t - r.th) * 9) * Math.exp(-(t - r.th) * 1.6) : 0; r.g.rotation.z = 0.012 * Math.sin(t * 1.4 + i);
      });
      const nu = ease.outBack(seg(t, tEnd + 0.5, tEnd + 0.78), 2.2); nice.visible = t > tEnd + 0.5; nice.position.set(ex - 1.15, ey + 1.5, ZP); nice.scale.setScalar(Math.max(0.01, nu)); nice.quaternion.copy(cam.quaternion);
      sp.update(t); petals.update(t);
      const cf = cutFx(t, cuts, { flash: 0.08 }), fly = Math.max(0, ...rolls.map(r => bell(seg(t, r.tr, r.th + 0.06))));
      return { flash: cf.flash, zoom: Math.max(cf.zoom, 0.09 * fly), bloom: 0.85, exposure: 1.0, vignette: 0.55 + 0.25 * fly, sat: 1.12, tint: [1.04, 0.98, 1.0], ca: 0.006 * fly };
    }
  };
}

const ACTS = [samurai, ninja, kunoichi];
export const SCENES = { sword: X => (hasModel(WHO[X.v]) ? ACTS[X.v] : OLD.sword)(X) };
