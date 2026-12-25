/* 賓果連線 — 3D 開獎動畫（十四）：魔術帽的第 2、3 種演出（第 1 種「帽子裡蹦出兔子」仍用 bg-3d-a3.js 的 magic）
   1 大布變動物：巫師把大布甩到空台上 → 布底下鼓起一團、東竄西竄、長出兩隻耳朵 → 一把抽掉，動物現身 → 最後把自己也蓋住，變成一隻戴巫師帽的鴨子
   2 撲克牌飛橋：發明家在兩手之間拉出一道牌橋（每次換一種形狀）→ 一張牌自己飄出來、越飛越大 → 翻面亮號碼
   模型沒載到時，改用原本的帽子魔術。 */
import { THREE } from './bg-3d.js?v=bg23';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, glow, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label, rrectGeo, ball, faceNumber, halo, spot, beamCone, Particles, Confetti, shockRing, cutFx } from './bg-3d-kit.js?v=bg23';
import { makeActor, hasModel } from './bg-3d-models.js?v=bg23';
import { cast, cam0, shot, rigOf, shadowAll, peak, settleSpin, crown, wear, TAU, V3 } from './bg-3d-cast.js?v=bg23';
import { SCENES as OLD, HATCH, magicStage } from './bg-3d-a3.js?v=bg23';
import { say } from './bg-3d-b2.js?v=bg23';

const PI = Math.PI;
/* 舞台燈：一盞有陰影的主聚光燈、兩道會掃動的側光柱；回傳 (t, times) => 更新 */
function stageLights(S, at = [0, 1, 0], cols = ['#ff6ad0', '#6ab0ff']) {
  const key = spot(S, '#fff1d8', 30, [at[0], 6.5, 3.4], at, 0.42, { pen: 0.5, shadow: true, dist: 15 }), bc = beamCone('#ffeccc', 0.2, 1.9, 6.4, 0.34); bc.position.set(at[0], 3.3, 1.7); bc.rotation.x = -0.46; S.add(bc);
  const fill = new THREE.PointLight('#ffe6cc', 9, 9, 1.3); fill.position.set(at[0] + 1.2, 2.7, 3.0); S.add(fill);
  const side = [-1, 1].map(s => { const b = beamCone(cols[s < 0 ? 0 : 1], 0.15, 1.4, 7, 0.35); b.position.set(s * 4.5, 3.6, 1); S.add(b); return b; });
  return (t, times) => { side.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (0.3 + 0.25 * Math.sin(t * 0.8 + i)); }); key.intensity = 22 + 12 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.8)))); };
}

/* ======================================================================
   1. 大布變動物
   ====================================================================== */
/* 一塊正方形的大布（程式算的形狀）。三種狀態互相過渡：拿在兩手之間垂著、飛在空中張開、蓋在東西上（布的長度守恆，所以中間越高、下襬越短） */
const CN = 40;
function bigCloth(S, texs) {
  const geo = new THREE.PlaneGeometry(2, 2, CN, CN), uv = geo.attributes.position.array.slice(), P = geo.attributes.position, M = mat('#ffffff', { map: texs[0], r: 0.7, side: THREE.DoubleSide }); P.setUsage(THREE.DynamicDrawUsage);
  const m = mesh(geo, M, 0, 0, 0, S); m.frustumCulled = false; const A = V3(), B = V3(), C = V3(), D = V3();
  /* 蓋著：c 中心、y0 檯面高、h 鼓起多高、rc 頂部半徑、rt 檯面半徑、R 布的半邊長、lay＝超出檯面的部分平躺在地上（否則往下垂） */
  const drape = (o, t, u, v, out) => {
    const s = Math.hypot(u, v) * o.R, a = Math.atan2(v, u), L2 = Math.hypot(o.rt - o.rc, o.h); let r, y, f = 0;
    if (s < o.rc) { r = s; y = o.h + 0.045 * (1 - (s / o.rc) ** 2) * Math.min(1, o.h * 4); }
    else if (s < o.rc + L2) { const k = (s - o.rc) / L2; r = lerp(o.rc, o.rt, k); y = o.h * (1 - k); y -= 0.10 * o.h * Math.sin(PI * k); f = 0.05 * k * Math.min(1, o.h * 2); }
    else { const q = s - o.rc - L2; if (o.lay) { r = o.rt + q * 0.92; y = 0.012 + 0.03 * Math.max(0, Math.sin(a * 7 + q * 9)); } else { const b = Math.min(1, q / 0.1); r = o.rt + 0.035 * b + 0.10 * q; y = -q * 0.97 * b; f = 0.05 + 0.09 * Math.min(1, q * 1.6); } }
    r += f * (0.35 + Math.sin(a * 8 + 0.6 * Math.sin(a * 3))); out.set(o.c[0] + Math.cos(a) * r, o.y0 + y, o.c[1] + Math.sin(a) * r);
    // 底下的東西：會移動的一團、兩隻耳朵、往旁邊戳出來的手
    for (const [px, pz, w, up] of o.bumps || []) { const dx = out.x - o.c[0] - px, dz = out.z - o.c[1] - pz; out.y += up * Math.exp(-(dx * dx + dz * dz) / w); }
    if (o.poke) { const [ang, yy, k] = o.poke, da = Math.atan2(Math.sin(a - ang), Math.cos(a - ang)), e = Math.exp(-da * da * 14 - ((out.y - o.y0 - yy) ** 2) * 90) * k; out.x += Math.cos(ang) * e; out.z += Math.sin(ang) * e; }
    return out;
  };
  const fly = (o, t, u, v, out) => out.set(o.c[0] + u * o.R * 0.92, o.y + 0.34 * (0.5 - u * u - v * v) * o.puff + 0.06 * Math.sin(u * 5 + t * 13) + 0.05 * Math.sin(v * 6 - t * 11), o.c[1] + v * o.R * 0.92);
  /* 拿著：a、b 兩手位置；u＝左右、v＝上到下 */
  const held = (o, t, u, v, out) => { const k = (u + 1) / 2, d = (v + 1) * o.R, sag = 0.16 * Math.sin(PI * k); out.lerpVectors(o.a, o.b, lerp(-0.28, 1.28, k)); out.y -= sag + d * 0.94; const w = (0.03 + 0.07 * d); out.z += w * Math.sin(u * 9 + t * 5 + d * 2) + o.sway * d * d; out.x += w * 0.6 * Math.sin(u * 7 - t * 4); return out; };
  return {
    m, M, set(t, f) {   // f(u, v, out, 工具)：每個頂點放哪裡
      for (let i = 0; i < P.count; i++) { f(uv[i * 3], uv[i * 3 + 1], D, { drape, fly, held, A, B, C }); P.setXYZ(i, D.x, D.y, D.z); }
      P.needsUpdate = true; geo.computeVertexNormals();
    }
  };
}
const clothTex = (c0, c1, gold, mark) => canvasTex(512, 512, (g, w) => {
  const q = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w * 0.7); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, 0, w, w); g.strokeStyle = gold; g.lineWidth = 16; g.strokeRect(16, 16, w - 32, w - 32); g.lineWidth = 4; g.strokeRect(36, 36, w - 72, w - 72);
  g.fillStyle = gold; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { if ((i + j) % 2) continue; g.font = `${(i * j) % 3 ? 34 : 50}px serif`; g.fillText(mark[(i + j * 2) % mark.length], 76 + i * 60, 80 + j * 60); }
});
const wizHat = s => { const g = new THREE.Group(), blue = mat('#1e2f6e', { r: 0.75, sheen: '#8aa8ff' }), gold = metal('#e8b84a', 0.3); mesh(cyl(0.2, 0.2, 0.014, 32), blue, 0, 0, 0, g); const c = mesh(lathe([[0.125, 0], [0.09, 0.1], [0.05, 0.2], [0.018, 0.29], [0.001, 0.31]], 28), blue, 0, 0, 0, g); c.rotation.z = -0.1; mesh(new THREE.TorusGeometry(0.122, 0.013, 8, 32), gold, 0, 0.012, 0, g).rotation.x = PI / 2; mesh(sphere(0.022, 12, 8), gold, 0.03, 0.31, 0, g); g.scale.setScalar(s); return shadowAll(g); };

function clothMagic(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'cloth'), last = times[k - 1], S = magicStage(), lit = stageLights(S), TY = 0.6, RT = 0.62, WX = 1.62, WZ = -0.25, tr = [0, -0.1];
  // 空台：一張圓桌，底下空空的看得一清二楚
  { const blk = mat('#1a1a22', { r: 0.3, cc: 1 }), gold = metal('#e0b04a', 0.25); mesh(cyl(RT, RT, 0.05, 48), blk, 0, TY - 0.025, 0, S); mesh(new THREE.TorusGeometry(RT + 0.005, 0.022, 10, 60), gold, 0, TY - 0.02, 0, S).rotation.x = PI / 2; mesh(cyl(0.045, 0.06, TY, 18), gold, 0, TY / 2, 0, S); mesh(cyl(0.3, 0.34, 0.035, 36), gold, 0, 0.02, 0, S); }
  const C = cast('wizard', { height: 2.12 }, { suit: '#2a3a8a', pants: '#2a3a8a' }); S.add(C.root); C.at(WX, 0, WZ, -1.12);
  const texs = [clothTex('#b0142a', '#5a0a18', '#ffd76a', '★✦'), clothTex('#2348b0', '#0e1f5a', '#dfe8ff', '☾★'), clothTex('#7a2ab0', '#3a0e5a', '#ffd76a', '✦★'), clothTex('#0f7a5a', '#06382a', '#ffe9a0', '★✧'), clothTex('#c8641a', '#6a2a08', '#fff0c0', '☀★')], cl = bigCloth(S, texs), HR = 1.22;
  // 動物：每次不同，頭上頂著號碼球；站上各自的小圓台
  const kinds = ['panda', 'penguin', 'bunny', 'duck', 'redpanda', 'puppy', 'tabby', 'kitten', 'cow', 'hamster'].sort(() => R() - 0.5), slot = i => (i < 3 ? -1.42 - 0.86 * i : 2.72 + 0.86 * (i - 3)), sz = i => (i % 2 ? 0.55 : 0.95), PH = 0.32, HB = 0.92;
  const pets = nums.map((n, i) => {
    const g = group(S), A = HATCH[kinds[i % kinds.length]]?.() || makeActor('duck', { height: 0.8, pet: true }), tall = A ? A.size.y : 0.6; if (A) { const s = HB / Math.max(tall, A.size.x * 0.8, A.size.z * 0.8); A.root.scale.setScalar(Math.min(1.25, s)); g.add(A.root); }
    const cr = A ? crown(A) : V3(0, 0.6, 0), top = A ? tall * A.root.scale.y : 0.6, b = faceNumber(ball(n, 0.2)), h = halo('#ffe9a8', 1.2, 1.2); S.add(b, h);
    const st = group(S, slot(i), 0, sz(i)); mesh(cyl(0.34, 0.39, PH, 36), mat(['#8a1a3a', '#1e3a8a', '#5a2a8a', '#1a6a4a', '#a85a1a'][i % 5], { r: 0.35, cc: 1 }), 0, PH / 2, 0, st); for (const y of [0.03, PH]) mesh(new THREE.TorusGeometry(y > 0.1 ? 0.345 : 0.385, 0.018, 8, 40), metal('#e8b84a', 0.25), 0, y, 0, st).rotation.x = PI / 2;
    return { g, A, top, cr, b, h, T0: times[i], x: slot(i), z: sz(i) };
  });
  // 收尾：巫師變成的鴨子
  const dk = makeActor('duck', { height: 0.62, pet: true }), dg = group(S, WX, 0, WZ); if (dk) { dg.add(dk.root); wear(dk, wizHat(1), 0.035, 0.8); }
  const fx = new Particles(2600, { shape: 'star', gravity: [0, -1.4, 0], drag: 1.3 }), smoke = new Particles(700, { shape: 'smoke', add: false, drag: 1.7, grow: 2.4, opacity: 0.32, gravity: [0, 0.5, 0] }), conf = new Confetti(500);
  pets.forEach((p, i) => {
    const T0 = p.T0, c = [['#ffd76a', '#ff8a8a'], ['#cfe0ff', '#8ab0ff'], ['#ffd76a', '#d8a0ff'], ['#ffe9a0', '#8affc8'], ['#fff0c0', '#ffb06a']][i % 5];
    fx.burst({ t: T0 - 0.05, n: 190, at: [0, TY + 0.6, 0], r: 0.4, speed: [1.5, 4.6], life: [0.6, 1.4], size: [0.04, 0.11], colors: [...c, '#ffffff'], k: 3, R });
    for (let j = 0; j < 46; j++) fx.add([R.range(-0.7, 0.7), TY + R.range(0.1, 1.1), R.range(-0.3, 0.75)], [0, R.range(0.2, 0.7), 0], T0 - R.range(0.15, 1.3), R.range(0.4, 0.8), R.range(0.03, 0.07), c[j % 2], 3);
    if (i < k - 1) fx.burst({ t: T0 + 0.95, n: 70, at: [WX - 0.5, 1.3, WZ + 0.4], r: 0.5, speed: [0.4, 1.4], life: [0.4, 0.8], size: [0.03, 0.08], colors: ['#ffffff', ...c], k: 3, R });
  });
  const F0 = last + 0.85, F1 = F0 + 0.55, F2 = F1 + 0.32, F3 = F2 + 0.45;   // 甩起來蓋住自己 → 布塌掉 → 底下有東西在爬 → 探出來
  smoke.burst({ t: F1 - 0.02, n: 120, at: [WX, 0.9, WZ], r: 0.5, speed: [0.6, 2.2], life: [0.6, 1.2], size: [0.25, 0.5], colors: ['#b8a0ff', '#ffc8f0', '#d8d0ff'], k: 1, R }); fx.burst({ t: F1, n: 160, at: [WX, 1.2, WZ], r: 0.4, speed: [1.5, 4], life: [0.5, 1.1], size: [0.04, 0.1], colors: ['#ffe27a', '#d8a0ff', '#ffffff'], k: 3, R });
  for (const s of [-1, 1]) conf.burst({ t: F3 + 0.1, n: 250, at: [s * 4, 6, 1], dir: [-s * 0.6, -0.3, 0.3], cone: 0.7, speed: [3, 7], R });
  fx.done(); smoke.done(); conf.done(); S.add(fx.points, smoke.points, conf.mesh);
  const quack = say(S, '呱？', '#6a8aff', '#1a2a6a', 0.62), cam = cam0(), keys = [];
  shot(keys, 0, 2.0, [-1.4, 0.75, 6.8], [0.4, 1.4, 0], [-0.9, 0.95, 4.4], [0.5, 1.05, 0], 42, 40, 'out');
  pets.forEach((p, i) => {
    const T0 = p.T0, nx = i < k - 1 ? times[i + 1] - 2.15 : last + 0.78, st = i ? T0 - 2.15 : 2.0;
    shot(keys, st, T0 - 1.18, [-1.7, 1.85, 4.4], [0.55, 1.45, -0.05], [-1.35, 1.6, 3.7], [0.3, 1.2, 0], 40, 39, 'inOut');
    shot(keys, T0 - 1.18, T0 - 0.2, [1.05, 1.05, 2.75], [0, 1.0, 0], [0.55, 1.25, 2.65], [0, 1.2, 0], 38, 38, 'inOut');
    keys.push({ t: T0 + 0.35, p: [0.1, 1.45, 3.0], l: [0.02, 1.36, 0], fov: 39, e: 'out' }, { t: T0 + 0.95, p: [-0.1, 1.45, 2.85], l: [0.02, 1.38, 0], fov: 38, e: 'lin' });
    if (nx - T0 > 1.0) keys.push({ t: nx, p: [lerp(-0.1, p.x, 0.55), 1.4, 3.7], l: [p.x * 0.8, 1.0, 0.4], fov: 39, e: 'inOut' });
  });
  shot(keys, last + 0.78, F1 + 0.1, [0.5, 1.75, 4.5], [WX - 0.1, 1.35, WZ], [0.7, 1.55, 3.9], [WX - 0.05, 1.05, WZ], 40, 40, 'out');
  keys.push({ t: F3, p: [1.0, 0.95, 2.6], l: [WX, 0.4, WZ + 0.25], fov: 38, e: 'inOut' }, { t: F3 + 0.75, p: [1.0, 0.85, 3.0], l: [WX + 0.1, 0.6, WZ + 0.6], fov: 38, e: 'out' }, { t: dur - 0.1, p: [-0.4, 1.7, 7.4], l: [0.1, 1.15, 0.2], fov: 42, e: 'inOut' });
  const { rig, cuts } = rigOf(keys);
  // 巫師的動作表
  const plan = [[-1, 'Proud'], [1.7, 'Idle']]; pets.forEach((p, i) => { plan.push([p.T0 - 1.95, 'Drape', false], [p.T0 - 0.32, 'Whisk', false]); plan.push([p.T0 + 1.05, 'Idle']); }); plan.push([F0 - 0.25, 'Drape', false]);
  const LH = C.A?.model.getObjectByName('GripL'), RH = C.A?.model.getObjectByName('GripR'), ha = V3(), hb = V3(), hands = () => { if (LH && RH) { C.root.updateMatrixWorld(true); LH.getWorldPosition(ha); RH.getWorldPosition(hb); } else { ha.set(WX - 0.5, 1.4, WZ + 0.5); hb.set(WX - 0.4, 1.4, WZ - 0.3); } };
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.025 }); lit(t, times);
      C.at(WX, 0, WZ, lerp(-1.12, -0.45, smooth(seg(t, last + 0.4, F0 - 0.1)) + 0.5 * (1 - smooth(seg(t, 1.6, 2.2))))); C.act(t, plan, 0.16); C.root.visible = t < F1 + 0.05; hands();
      // 目前是第幾次：T0+1.0 之後布已經回到手上，換下一次
      let i = 0; while (i < k - 1 && t > times[i] + 1.0) i++;
      const T0 = times[i], tx = texs[i % 5]; if (cl.M.map !== tx) cl.M.map = tx;
      const sway = 0.12 * Math.sin(t * 2.2), hand = { a: ha, b: hb, R: HR * 0.72, sway };
      if (t < F0 - 0.3) {
        const up = smooth(seg(t, T0 - 1.55, T0 - 1.28)), dn = ease.in(seg(t, T0 - 1.32, T0 - 1.05)), off = T0 - 0.3;   // 離手 → 張開飛到檯面上方 → 蓋下來
        const lump = smooth(seg(t, T0 - 1.0, T0 - 0.82)), stand = ease.outBack(seg(t, T0 - 0.62, T0 - 0.36), 1.7), an = t * 9, q = t < off ? 1 : 0, tall = pets[i].top;
        const D = { c: [0.05 * Math.sin(t * 23) * stand, 0.03 * Math.sin(t * 19) * stand], y0: TY + 0.012, h: Math.max(0.004, lerp(0, tall * 0.98, stand) + 0.02 * Math.sin(t * 30) * stand), rc: lerp(0.3, 0.27, stand), rt: RT + 0.05, R: HR,
          bumps: [[0.3 * Math.cos(an), 0.3 * Math.sin(an), 0.03, 0.27 * lump * (1 - stand)], [-0.13, 0.02, 0.006, 0.17 * stand * (0.8 + 0.2 * Math.sin(t * 17))], [0.13, 0.02, 0.006, 0.17 * stand * (0.8 + 0.2 * Math.cos(t * 15))]], poke: [0.9 + 1.7 * Math.sin(t * 6), tall * 0.45, 0.22 * stand * Math.max(0, Math.sin(t * 14))] };
        const F = { c: [lerp(0.55, 0, up), lerp(-0.1, 0, up)], y: lerp(1.9, TY + 0.34, dn) + 0.35 * bell(up), R: HR, puff: 0.5 + up };
        cl.set(t, (u, v, out, K) => {
          const w = ease.inOut(seg(t, off + 0.13 * (1 - u) / 2, off + 0.13 * (1 - u) / 2 + 0.26));   // 靠巫師那一側先被抽走，整塊布像鞭子一樣甩出去
          if (up <= 0 || w >= 1) return K.held(hand, t, u, v, out);
          if (dn < 1) { K.fly(F, t, u, v, K.B); if (up < 1) { K.held(hand, t, u, v, K.A); K.B.lerpVectors(K.A, K.B, up); } if (dn > 0) { K.drape(D, t, u, v, K.C); out.lerpVectors(K.B, K.C, dn); } else out.copy(K.B); return out; }
          K.drape(D, t, u, v, out); if (w > 0) { K.held(hand, t, u, v, K.A); out.lerp(K.A, w); out.y += 0.75 * bell(w); out.z += 0.45 * bell(w); } return out;
        });
      } else {
        // 蓋住自己 → 塌掉 → 底下一小團爬出來
        const up = smooth(seg(t, F0, F0 + 0.3)), dn = ease.in(seg(t, F0 + 0.26, F1 - 0.08)), fall = ease.in(seg(t, F1, F1 + 0.32)), crawl = seg(t, F2, F3), bz = lerp(0.05, 1.0, crawl), RR = lerp(HR, 1.62, up);
        const D = { c: [WX, WZ], y0: 0, lay: true, h: Math.max(0.01, 2.02 * (1 - fall)), rc: lerp(0.27, 0.8, fall), rt: lerp(0.92, 0.95, fall), R: RR, bumps: [[0.04 * Math.sin(t * 20), bz, 0.045, 0.5 * smooth(seg(t, F1 + 0.2, F2)) * (1 - smooth(seg(t, F3 - 0.12, F3 + 0.12)))]] }, F = { c: [WX, WZ], y: 2.5, R: RR, puff: 1.2 };
        cl.set(t, (u, v, out, K) => { if (dn >= 1) return K.drape(D, t, u, v, out); K.fly(F, t, u, v, K.B); if (up < 1) { K.held(hand, t, u, v, K.A); K.B.lerpVectors(K.A, K.B, up); } if (dn > 0) { K.drape(D, t, u, v, K.C); return out.lerpVectors(K.B, K.C, dn); } return out.copy(K.B); });
      }
      pets.forEach((p, j) => {
        const a = t - p.T0, on = a > -0.03; p.g.visible = on; p.b.visible = p.h.visible = a >= 0; if (!on) return;
        const hop = seg(a, 0.98, 1.5), e = ease.inOut(hop), x = lerp(0, p.x, e), z = lerp(0, p.z, e), y = lerp(TY, PH, e) + 1.0 * bell(hop) * (hop < 1 ? 1 : 0);
        p.g.position.set(x, y, z); p.g.rotation.y = lerp(0, -0.12 * Math.sign(p.x), e); const sq = bell(seg(a, 1.5, 1.72)) + 0.7 * bell(seg(a, -0.05, 0.16)); p.g.scale.set(1 + 0.12 * sq, 1 - 0.18 * sq, 1 + 0.12 * sq);
        const pop = ease.outBack(seg(a, 0, 0.4), 2.2), by = y + p.top * p.g.scale.y + 0.22 + 0.3 * bell(seg(a, 0, 0.55)) + 0.025 * Math.sin(a * 3) * seg(a, 0.6, 1); const cx = x + p.cr.x, cz = z + p.cr.z; p.b.position.set(cx, by, cz); p.b.scale.setScalar(Math.max(0.01, pop)); p.b.rotation.y = settleSpin(t, p.T0, 1.2); p.h.position.set(cx, by, cz - 0.12); p.h.material.opacity = 0.2 + 0.6 * (1 - seg(a, 0, 0.7));
        if (p.A) { const A = p.A, c = n => A.clips.includes(n); if (hop > 0 && hop < 1) A.pose(c('Jump_Idle') ? 'Jump_Idle' : c('Jump') ? 'Jump' : A.clips[0], a); else if (a < 0.95) A.pose(c('Yes') ? 'Yes' : c('Idle') ? 'Idle' : A.clips[0], Math.max(0, a)); else if (t > F3 + 0.1) A.pose(c('Wave') ? 'Wave' : c('Yes') ? 'Yes' : A.clips[0], t + j * 0.3); else A.pose(c('Idle') ? 'Idle' : A.clips[0], t + j); }
      });
      // 鴨子從布底下鑽出來
      dg.visible = !!dk && t > F3 - 0.1; if (dg.visible) { const a = t - F3, out = ease.outBack(seg(a, -0.1, 0.35), 1.5); dg.position.set(WX, 0.02, WZ + lerp(0.75, 1.15, out)); dg.scale.setScalar(Math.max(0.05, seg(a, -0.1, 0.12))); dg.rotation.y = 0.35 * Math.sin(Math.max(0, a - 0.5) * 3) * seg(a, 0.4, 0.8); dk.pose(a < 0.6 ? 'Jump' : 'Idle', a, a >= 0.6); }
      quack(t, F3 + 0.42, WX + 0.52, 0.92, WZ + 1.1, cam);
      fx.update(t); smoke.update(t); conf.update(t);
      const cf = cutFx(t, cuts), hush = Math.max(0, ...times.map(h => smooth(seg(t, h - 1.1, h - 0.7)) * (1 - smooth(seg(t, h - 0.1, h + 0.05)))));
      return { flash: Math.max(cf.flash, 0.25 * peak(t, times, -0.02, 0.18)), zoom: cf.zoom + 0.02 * hush, bloom: 0.95, exposure: 1.05 - 0.1 * hush, vignette: 0.7 + 0.25 * hush, sat: 1.1 };
    }
  };
}

/* ======================================================================
   2. 撲克牌飛橋
   ====================================================================== */
const PW = 0.2, PH = 0.28;
const backTex = () => canvasTex(300, 420, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3122e'; g.fillRect(16, 16, w - 32, h - 32); g.strokeStyle = 'rgba(255,214,120,.85)'; g.lineWidth = 3; for (let i = -14; i < 26; i++) { g.beginPath(); g.moveTo(i * 26, 16); g.lineTo(i * 26 + 400, 416); g.moveTo(i * 26, 416); g.lineTo(i * 26 + 400, 16); g.stroke(); } g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); g.fillStyle = '#b3122e'; g.beginPath(); g.arc(w / 2, h / 2, 74, 0, 7); g.fill(); g.strokeStyle = '#ffd678'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#ffd678'; g.font = '110px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', w / 2, h / 2 + 6); });
const suitTex = s => canvasTex(300, 420, (g, w, h) => { g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.fillStyle = '♥♦'.includes(s) ? '#d01030' : '#15151f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '190px serif'; g.fillText(s, w / 2, h / 2 + 8); g.font = '58px serif'; g.fillText(s, 44, 52); g.fillText(s, w - 44, h - 46); });
/* 五種牌橋的形狀：u＝沿路徑 0～1，A、B＝左右手的位置（out 位置） */
const BRIDGE = [
  (u, t, A, B, o) => { const a = PI * u; o.lerpVectors(A, B, 0.5 - 0.5 * Math.cos(a)); o.y += 1.18 * Math.sin(a); o.x += (u < 0.5 ? 1 : -1) * 0.28 * Math.sin(a) ** 2 * Math.sign(A.x - B.x) * (1 - Math.sin(a) ** 6); o.z += 0.1 * Math.sin(a); },   // 彩虹拱橋
  (u, t, A, B, o) => { const a = TAU * 4 * u, w = Math.sin(PI * u) ** 0.6, r = 0.3 * w; o.lerpVectors(A, B, u); o.x += 1.25 * Math.cos(PI * u) * w; o.y += 1.0 * w + r * Math.sin(a); o.z += 0.1 + r * Math.cos(a); },   // 螺旋彈簧
  (u, t, A, B, o) => { const a = TAU * u - PI / 2, k = smooth(Math.min(1, Math.min(u, 1 - u) * 6)), hx = -0.052 * 16 * Math.sin(a + PI / 2) ** 3, q = a + PI / 2, hy = 0.052 * (13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)); o.lerpVectors(A, B, u); o.x = lerp(o.x, hx, k); o.y = lerp(o.y, 2.62 + hy * 0.85, k); o.z = lerp(o.z, 0.1, k); },   // 愛心
  (u, t, A, B, o) => { o.lerpVectors(A, B, u); const w = Math.sin(PI * u) ** 0.5; o.x += 1.75 * Math.cos(PI * u) * w; o.y += 0.95 * w + 0.2 * Math.sin(u * TAU * 3 - t * 6) * w; o.z += 0.2 * Math.sin(u * TAU * 2 - t * 4) * w + 0.1; },   // 大波浪
  (u, t, A, B, o) => { const a = TAU * 1.5 * u, y = lerp(0, 1, u); o.set(Math.cos(a + PI) * (0.95 - 0.25 * Math.sin(PI * u)), 0.75 + 1.9 * Math.sin(PI * u * 0.5), Math.sin(a + PI) * 0.8 - 0.25); const k = smooth(Math.min(1, u * 8)), m = smooth(Math.min(1, (1 - u) * 8)); o.lerp(A, 1 - k); o.lerp(B, 1 - m); }   // 繞著人轉的龍捲風
];
function cardBridge(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'cards'), last = times[k - 1], S = magicStage({ blue: true }), lit = stageLights(S, [0, 1.6, 0], ['#6ab0ff', '#ffd06a']), IZ = -0.35, N = 44;
  const C = cast('inventor', { height: 2.0 }, { suit: '#6a1a22', pants: '#2a2a32' }); S.add(C.root); C.at(0, 0, IZ, 0);
  // 圓形小舞台
  { const gold = metal('#e0b04a', 0.25); mesh(cyl(1.35, 1.5, 0.12, 56), mat('#101a3a', { r: 0.25, cc: 1 }), 0, 0.0, IZ, S); mesh(new THREE.TorusGeometry(1.36, 0.03, 10, 72), gold, 0, 0.06, IZ, S).rotation.x = PI / 2; } C.root.position.y = 0.06;
  const geo = rrectGeo(PW, PH, 0.014), bg = geo.clone().rotateY(PI), bk = backTex(), I = m => { const q = new THREE.InstancedMesh(m[0], m[1], m[2]); q.frustumCulled = false; q.castShadow = true; S.add(q); return q; }, cm = o => mat('#d8d4d0', { r: 0.4, cc: 0.5, ...o });
  const backs = I([bg, cm({ map: bk }), N]), fronts = ['♥', '♠', '♦', '♣'].map(s => I([geo, cm({ map: suitTex(s) }), N / 4]));
  // 主角牌：從牌橋裡飄出來、越飛越大，背面朝前，T0 才翻面
  const heroes = nums.map((n, i) => {
    const g = group(S), red = i % 2 === 0, face = label(String(n), { w: 400, h: 560, bg: '#fffdf8', border: red ? '#d01030' : '#15151f', bw: 18, radius: 36, fg: red ? '#d01030' : '#15151f', size: 250, width: PW, lit: true, sub: '♥♠♦♣'[i % 4], subColor: red ? '#d01030' : '#15151f' }), back = mesh(bg, cm({ map: bk }), 0, 0, -0.001, g); face.position.z = 0.001; face.material.color.multiplyScalar(0.8); face.castShadow = true; g.add(face); const h = halo(red ? '#ffb0b8' : '#b8d0ff', 1.9, 1.1), ring = shockRing('#ffe9b0', 1.4); S.add(h, ring); return { g, face, back, h, ring, T0: times[i], u: 0.5 + 0.02 * i };
  });
  // 亮完相的牌先停在兩側（不擋牌橋），最後在頭上排成一道弧
  const arc = i => { const a = PI / 2 - (i - (k - 1) / 2) * 0.42; return [Math.cos(a) * 2.35, 0.55 + Math.sin(a) * 2.35, 0.1]; }, park = i => (i === k - 1 ? arc(i) : [[-1.75, 1.75, -2.55, 2.55][i], i > 1 ? 1.9 : 2.2, 0.1]), UP = -1.25;
  const fx = new Particles(2200, { shape: 'star', gravity: [0, -1.2, 0], drag: 1.3 }), conf = new Confetti(420);
  heroes.forEach((h, i) => { fx.burst({ t: h.T0, n: 170, at: [0, 1.75, 1.55], r: 0.35, speed: [1.2, 3.6], life: [0.5, 1.3], size: [0.03, 0.08], colors: ['#ffe27a', '#ffffff', i % 2 ? '#9ab8ff' : '#ff9aa8'], k: 3, R }); fx.burst({ t: h.T0 + UP + 0.02, n: 60, at: [0, 2.5, IZ + 0.2], r: 0.15, speed: [0.6, 1.8], life: [0.3, 0.7], size: [0.03, 0.07], colors: ['#ffe27a', '#ffffff'], k: 3, R }); });
  const E0 = last + 0.95, E1 = E0 + 0.55; for (const s of [-1, 1]) conf.burst({ t: E1, n: 210, at: [s * 2.6, 0.3, 0.2], dir: [-s * 0.25, 1, 0.1], cone: 0.4, speed: [5, 9], R }); fx.burst({ t: E1, n: 260, at: [0, 1.5, 0], r: 0.6, speed: [2, 6], life: [0.7, 1.6], size: [0.04, 0.1], colors: ['#ffe27a', '#ffffff', '#ff9aa8', '#9ab8ff'], k: 3, R });
  fx.done(); conf.done(); S.add(fx.points, conf.mesh);
  const plan = [[-1, 'Present', false], [1.35, 'Cards']]; heroes.forEach(h => plan.push([h.T0 + UP - 0.32, 'Flick', false], [h.T0 + 0.75, 'Cards'])); plan.push([E0 - 0.1, 'Cast', false], [E1 + 0.35, 'Bow', false], [E1 + 2.3, 'Clap']);
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.5, [1.3, 1.3, 3.3], [0.15, 1.5, IZ], [0.7, 1.5, 3.9], [0.05, 1.55, IZ], 38, 40, 'out');
  keys.push({ t: Math.max(1.6, times[0] - 2.0), p: [-1.5, 1.15, 4.9], l: [0, 1.75, IZ], fov: 42, e: 'inOut' });
  heroes.forEach((h, i) => {
    const T0 = h.T0, s = i % 2 ? -1 : 1, nx = i < k - 1 ? times[i + 1] - 2.0 : E0 - 0.15;
    if (i) shot(keys, T0 - 2.0, T0 + UP + 0.1, [s * 2.6, 0.9, 4.4], [0, 1.85, IZ], [s * 1.3, 1.25, 4.9], [0, 1.95, IZ], 44, 42, 'inOut');
    else keys.push({ t: T0 + UP + 0.1, p: [0.9, 1.2, 4.9], l: [0, 1.95, IZ], fov: 42, e: 'inOut' });
    keys.push({ t: T0 - 0.2, p: [0.12, 1.5, 4.5], l: [0, 1.6, 1.4], fov: 38, e: 'inOut' }, { t: T0 + 0.85, p: [0.03, 1.58, 4.2], l: [0, 1.6, 1.4], fov: 37, e: 'out' });
    if (nx > T0 + 1.0) keys.push({ t: nx, p: [0.2, 1.6, 5.2], l: [0, 1.95, 0], fov: 42, e: 'inOut' });
  });
  shot(keys, E0 - 0.15, E1 + 0.1, [1.9, 0.7, 4.6], [0, 1.9, IZ], [1.2, 0.75, 5.0], [0, 2.0, IZ], 44, 46, 'inOut'); keys.push({ t: dur + 0.4, p: [0, 1.75, 6.9], l: [0, 1.75, IZ], fov: 44, e: 'out' });
  const { rig, cuts } = rigOf(keys), LH = C.A?.model.getObjectByName('GripL'), RH = C.A?.model.getObjectByName('GripR'), a = V3(), b = V3(), p = V3(), p2 = V3(), q0 = V3(), tan = V3(), nor = V3(), sd = V3(), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), s1 = V3(1, 1, 1), E = new THREE.Euler();
  const shape = (j, u, t, o) => BRIDGE[j % 5](u, t, a, b, o);
  const swapAt = i => times[i - 1] + 0.75;   // 換下一種橋形的時間
  const cardAt = (i, t, o, qo) => {
    // 開場：右手拿著一把扇形；1.4 秒後一張張飛出去接成牌橋
    const go = 1.35 + 0.95 * i / N, w0 = smooth(seg(t, go, go + 0.45)), u = ((i / N + t * 0.33) % 1 + 1) % 1; let j = 0; while (j < k - 1 && t > swapAt(j + 1) + 0.3) j++;
    const w = j < k - 1 || true ? (j + 1 < k ? smooth(seg(t, swapAt(j + 1) + 0.25 * u - 0.3, swapAt(j + 1) + 0.25 * u + 0.05)) : 0) : 0;
    const F = (uu, out) => { shape(j, uu, t, out); if (w > 0) { shape(j + 1, uu, t, p2); out.lerp(p2, w); } return out; };
    F(u, o); F(Math.min(1, u + 0.012), q0); tan.subVectors(q0, o); if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0); tan.normalize();
    // 牌面朝外：從身體中心往外的方向，再加一點輕微的翻動
    nor.set(o.x * 0.4, (o.y - 1.5) * 0.35, 0.9 + (o.z - IZ) * 0.6); nor.addScaledVector(tan, -nor.dot(tan)).normalize(); sd.crossVectors(tan, nor).normalize(); Mx.makeBasis(sd, tan, nor); qo.setFromRotationMatrix(Mx); qo.multiply(Q2.setFromEuler(E.set(0.12 * Math.sin(t * 7 + i), PI + 0.35 * Math.sin(t * 5 + i * 0.8), 0))); qo.multiply(Q2.setFromEuler(E.set(-0.42, 0, 0)));
    if (w0 < 1) { const fa = lerp(1.05, -1.05, (i % 22) / 21), rr = 0.3 + 0.012 * Math.floor(i / 22); p2.set(b.x + Math.sin(-fa) * rr * 1.0, b.y + 0.02 + Math.cos(fa) * rr, b.z + 0.03 + 0.0025 * i); Q2.setFromEuler(E.set(-0.1, 0, fa)); Q2.multiply(Q.setFromEuler(E.set(0, i < 22 ? PI : 0, 0))); o.lerpVectors(p2, o, w0); o.y += 0.25 * bell(w0); qo.slerpQuaternions(Q2.clone(), qo, w0); }
    // 收尾：先縮成一團 → 炸開 → 慢慢飄落
    if (t > E0) {
      const g = ease.in(seg(t, E0, E1 - 0.08) * Math.min(1, 1)), bt = Math.max(0, t - E1), an = i * 2.4, sp = 1.7 + 2.2 * ((i * 37 % N) / N), up = 3.2 + 2.6 * ((i * 53 % N) / N), ex = 1 - Math.exp(-1.6 * bt); p2.set(0, 2.55, IZ + 0.5); o.lerp(p2, g);
      if (bt > 0) { const fl = 0.35 * Math.max(0, bt - 0.5); o.set(Math.cos(an) * sp * ex * 0.95, Math.max(0.075 + i * 0.0007, 2.55 + up * 0.55 * ex - 0.62 * bt * bt * 0.9), IZ + 0.5 + Math.sin(an) * sp * ex * 0.55); const flat = o.y < 0.12; qo.setFromEuler(E.set(flat ? -PI / 2 : bt * (3 + i % 4) + an, flat ? 0 : bt * (2 + i % 3), an)); o.x += fl * 0 + (flat ? 0 : 0.12 * Math.sin(bt * 4 + i)); }
    }
  };
  const o = V3(), qo = new THREE.Quaternion(), fE = new THREE.Euler();
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake + 0.05 * bell(seg(t, E1, E1 + 0.3)), hand: 0.025 }); lit(t, times); C.act(t, plan, 0.18); C.root.rotation.y = 0.12 * Math.sin(t * 0.7);
      if (LH && RH) { C.root.updateMatrixWorld(true); LH.getWorldPosition(a); RH.getWorldPosition(b); } else { a.set(0.62, 1.45, IZ + 0.35); b.set(-0.62, 1.45, IZ + 0.35); }
      for (let i = 0; i < N; i++) { cardAt(i, t, o, qo); Mx.compose(o, qo, s1); backs.setMatrixAt(i, Mx); fronts[i % 4].setMatrixAt(Math.floor(i / 4), Mx); }
      backs.instanceMatrix.needsUpdate = true; fronts.forEach(f => { f.instanceMatrix.needsUpdate = true; });
      heroes.forEach((h, i) => {
        const d = t - h.T0, on = d > UP; h.g.visible = on; h.h.visible = on && d > -0.8; h.face.visible = d >= 0; h.ring.position.set(0, 1.76, 1.45); h.ring.quaternion.copy(cam.quaternion); h.ring.userData.anim(t, h.T0, 3.4, 0.55); if (!on) return;
        // 從橋頂飄起來 → 繞半圈飛到鏡頭前（背面）→ 停一拍 → 翻面 → 飛到頭上排好
        const f = ease.inOut(seg(d, UP, -0.32)), sc = lerp(1, 4.1, ease.in(seg(d, UP, -0.32))), pk = ease.inOut(seg(d, 0.95, 1.5)), P1 = park(i); shape(i, h.u, h.T0 + UP, p); const y0 = p.y, x0 = p.x, z0 = p.z;
        o.set(lerp(x0, 0, f) + 0.55 * Math.sin(PI * f) * (i % 2 ? -1 : 1), lerp(y0, 1.76, f) + 0.35 * Math.sin(PI * f), lerp(z0, 1.45, f)); o.y += 0.012 * Math.sin(t * 40) * seg(d, -0.3, -0.05) * (d < 0 ? 1 : 0);
        if (pk > 0) o.lerp(p2.set(...P1), pk); { const fin = ease.inOut(seg(t, E0 - 0.1, E1 + 0.1)); if (fin > 0 && i < k - 1) o.lerp(p2.set(...arc(i)), fin); } const S1 = lerp(sc, 2.75, pk); h.g.position.copy(o); h.g.scale.setScalar(S1 * (1 + 0.16 * bell(seg(d, 0, 0.35))));
        const turn = PI * (1 - ease.inOut(seg(d, -0.13, 0.17))) + (1 - f) * TAU * 1.5, wob = 0.05 * Math.sin(t * 2 + i) * seg(d, 0.3, 0.8); h.g.rotation.set(0.3 * bell(f) + wob, turn + wob * 2 + (d > 0.2 ? Math.atan2(cam.position.x - o.x, cam.position.z - o.z) * (1 - pk * 0.6) : 0), (1 - f) * 1.2 - pk * (i - (k - 1) / 2) * 0.14);
        h.h.position.copy(o); h.h.position.z -= 0.15; h.h.material.opacity = (0.16 + 0.55 * bell(seg(d, -0.35, 0.8))) * (1 - 0.6 * pk);
      });
      fx.update(t); conf.update(t);
      const cf = cutFx(t, cuts), hush = Math.max(0, ...times.map(h => smooth(seg(t, h - 0.6, h - 0.35)) * (1 - smooth(seg(t, h - 0.06, h + 0.06)))));
      return { flash: Math.max(cf.flash, 0.22 * peak(t, times, -0.02, 0.18)), zoom: cf.zoom + 0.03 * hush, bloom: 0.9, exposure: 1.05 - 0.12 * hush, vignette: 0.7 + 0.3 * hush, sat: 1.1, ca: 0.003 * hush };
    }
  };
}

const NEED = [null, 'wizard', 'inventor'], PLAY = [OLD.magic, clothMagic, cardBridge];
export const SCENES = { magic: X => (X.v && hasModel(NEED[X.v]) ? PLAY[X.v] : OLD.magic)(X) };
