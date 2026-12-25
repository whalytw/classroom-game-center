/* 賓果連線 — 3D 開獎動畫（十二）：披薩師傅的兩種新演出（0 窯烤披薩維持 bg-3d-a4.js 原本的甩麵皮）
   1 飛刀切鳳梨：女廚師把整顆鳳梨拋上天，六刀切成小塊，鳳梨丁在慢動作裡旋轉，落到披薩上正好排成號碼
   2 熊貓旋風踢：熊貓一掌把麵團拍扁彈起，跳起來旋身一踢，麵皮飛進窯裡，轟隆幾聲後烤好的披薩噴出來
   模型沒載到時，改用原本的甩麵皮。 */
import { THREE } from './bg-3d.js?v=bg24';
import { lerp, seg, ease, smooth, bell, rng, mat, metal, rbox, sphere, cyl, lathe, mesh, group, canvasTex, label, shockRing, glyphPoints, Particles, cutFx, NUM_FONT, ZH_FONT } from './bg-3d-kit.js?v=bg24';
import { hasModel } from './bg-3d-models.js?v=bg24';
import { cast, cam0, shot, rigOf, shadowAll, hold, TAU, V3 } from './bg-3d-cast.js?v=bg24';
import { SCENES as OLD, pizzaShop, pizzaTex } from './bg-3d-a4.js?v=bg24';

const PI = Math.PI;
const say = (S, text, bd, fg, w, size = 120, font = ZH_FONT) => { const s = label(text, { w: 512, h: 220, bg: '#ffffff', border: bd, bw: 14, radius: 105, fg, font, size, width: w, emit: 1.05 }); S.add(s); return (t, t0, x, y, z, cam) => { s.visible = t > t0; if (!s.visible) return; s.position.set(x, y, z); s.scale.setScalar(Math.max(0.01, ease.outBack(seg(t, t0, t0 + 0.3), 2.5))); s.quaternion.copy(cam.quaternion); }; };
/* 沒有號碼的披薩：餅皮、醬、起司、火腿；r＝半徑。面朝 +y */
const baseTex = R => canvasTex(512, 512, (g, w) => { const c = w / 2; g.fillStyle = '#e0a452'; g.fillRect(0, 0, w, w); g.fillStyle = '#c0302a'; g.beginPath(); g.arc(c, c, c * 0.94, 0, 7); g.fill(); g.fillStyle = '#d9512a'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = c * (0.86 + 0.035 * Math.sin(a * 7) + 0.025 * Math.sin(a * 13 + 1)); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.fill();
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '255,214,130' : '176,40,24'},.5)`; const a = R() * TAU, r = c * (i < 46 ? 0.62 + 0.22 * R() : 0.6 * Math.sqrt(R())); g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 8 + R() * 22, 6 + R() * 14, R() * 3, 0, 7); g.fill(); } });
function pizzaBase(S, tex, r) {
  const p = group(S), cr = mat('#dc9c48', { r: 0.6, cc: 0.15 }); mesh(cyl(r * 1.1, r * 1.1, 0.03, 48), mat('#a87842', { r: 0.6 }), 0, 0.0, 0, p); mesh(cyl(r, r * 0.97, 0.045, 56, true), cr, 0, 0.035, 0, p);
  const top = mesh(new THREE.CircleGeometry(r * 0.97, 56), mat('#ffffff', { map: tex, r: 0.5, cc: 0.35 }), 0, 0.052, 0, p); top.rotation.x = -PI / 2; const c = mesh(new THREE.TorusGeometry(r * 0.97, r * 0.075, 12, 64), cr, 0, 0.05, 0, p); c.rotation.x = PI / 2;
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, b = mesh(sphere(r * (0.05 + 0.02 * (i % 3)), 10, 8), mat('#b8702c', { r: 0.7 }), Math.cos(a) * r * 0.97, 0.075, Math.sin(a) * r * 0.97, p); b.scale.y = 0.6; }
  shadowAll(p); return p;
}

/* ======================================================================
   1. 飛刀切鳳梨
   ====================================================================== */
function crown() { // 鳳梨的葉子
  const g = new THREE.Group(), m = [mat('#3f9a3a', { r: 0.6, side: THREE.DoubleSide }), mat('#5ab84a', { r: 0.6, side: THREE.DoubleSide })];
  for (let r = 0; r < 4; r++) for (let j = 0; j < 7; j++) { const a = (j + r * 0.5) / 7 * TAU, L = 0.2 + r * 0.035, sh = new THREE.Shape(); sh.moveTo(-0.022, 0); sh.quadraticCurveTo(-0.026, L * 0.5, 0, L); sh.quadraticCurveTo(0.026, L * 0.5, 0.022, 0); const q = new THREE.ShapeGeometry(sh, 6), P = q.attributes.position, lean = 0.95 - r * 0.25; for (let i = 0; i < P.count; i++) { const y = P.getY(i), u = y / L; P.setXYZ(i, P.getX(i), y * Math.cos(lean * u * 0.9), y * Math.sin(lean * u * 0.9) + 0.02 * Math.abs(P.getX(i)) / 0.02); } q.computeVertexNormals(); const l = mesh(q, m[(j + r) % 2], 0, 0, 0, g); l.rotation.y = a; l.position.set(Math.sin(a) * 0.03, r * 0.012, Math.cos(a) * 0.03); }
  return shadowAll(g);
}
const pineTex = () => { const t = canvasTex(512, 512, (g, w) => { g.fillStyle = '#d8902a'; g.fillRect(0, 0, w, w); for (let r = -1; r < 9; r++) for (let c = -1; c < 9; c++) { const x = c * 64 + (r % 2) * 32, y = r * 64, q = g.createRadialGradient(x + 32, y + 32, 3, x + 32, y + 32, 40); q.addColorStop(0, '#fbd060'); q.addColorStop(0.6, '#e8a030'); q.addColorStop(1, '#8a5a1a'); g.fillStyle = q; g.beginPath(); g.moveTo(x + 32, y - 6); g.lineTo(x + 66, y + 32); g.lineTo(x + 32, y + 70); g.lineTo(x - 2, y + 32); g.fill(); g.fillStyle = '#6a7a2a'; g.beginPath(); g.moveTo(x + 32, y + 18); g.lineTo(x + 39, y + 36); g.lineTo(x + 25, y + 36); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.2); return t; };
function pineapple(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'pine'), last = times[k - 1], shop = pizzaShop(1, R, dur), { S, CY, counterZ } = shop;
  const gap = Math.min(1.25, 5.2 / k), PR = Math.min(0.5, gap * 0.44), xs = times.map((_, i) => (i - (k - 1) / 2) * gap - 0.25), PZ = counterZ + 0.06, HZ = -0.5, HOV = V3(0, 2.0, 0.42), N = 130;
  const C = cast('chefw', { height: 2.06 }); S.add(C.root);
  // 菜刀
  const knife = new THREE.Group(), st = metal('#eef2f8', 0.15); { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.022, 0.3); sh.quadraticCurveTo(0.014, 0.36, -0.03, 0.37); sh.lineTo(-0.07, 0.03); sh.lineTo(-0.06, 0); sh.closePath(); mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1, steps: 1 }), st, 0.02, 0.07, -0.003, knife); mesh(rbox(0.036, 0.16, 0.026, 0.01), mat('#2a1a14', { r: 0.5, cc: 0.4 }), 0, 0, 0, knife); mesh(rbox(0.05, 0.025, 0.03, 0.006), st, -0.005, 0.075, 0, knife); shadowAll(knife); }
  hold(C, 'R', knife);
  const skin = pineTex(), wholeG = lathe([[0.001, -0.25], [0.09, -0.245], [0.15, -0.17], [0.172, -0.02], [0.155, 0.13], [0.1, 0.22], [0.001, 0.235]], 28), skinM = mat('#ffffff', { map: skin, r: 0.6, cc: 0.25 });
  const bt = baseTex(R), cubeG = rbox(0.062, 0.05, 0.062, 0.012, 2), cubeM = mat('#ffcf34', { r: 0.4, cc: 0.5, e: '#ff9a10', ei: 0.12 }), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), SC = V3();
  const items = nums.map((n, i) => {
    const T0 = times[i], p = pizzaBase(S, bt, PR), whole = group(S), cr = crown(); mesh(wholeG, skinM, 0, 0, 0, whole); shadowAll(whole); cr.position.y = 0.22; whole.add(cr);
    const inst = new THREE.InstancedMesh(cubeG, cubeM, N); inst.castShadow = true; inst.frustumCulled = false; p.add(inst);
    // 清楚的號碼：鳳梨丁落定後，同樣的字形浮上來
    const num = mesh(new THREE.PlaneGeometry(PR * 1.7, PR * 0.85), mat('#ffffff', { map: canvasTex(1024, 512, (g, w, h) => { const s = String(n); g.font = `900 ${s.length > 2 ? 368 : 448}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 58; g.strokeStyle = '#6a1406'; g.strokeText(s, w / 2, h / 2 + 24); g.lineWidth = 18; g.strokeStyle = '#fff6c8'; g.strokeText(s, w / 2, h / 2 + 24); g.fillStyle = '#ffc21e'; g.fillText(s, w / 2, h / 2 + 24); }), r: 0.4, cc: 0.4, t: 1 }), 0, 0.066, 0, p, false); num.rotation.x = -PI / 2; num.material.alphaTest = 0.05;
    const gp = glyphPoints(String(n), N, PR * 1.7, 7 + i), cu = gp.map(([x, y], j) => { const a = R() * TAU, h = R.range(-0.2, 0.2), r = 0.14 * Math.sqrt(R()) * (1 - Math.abs(h) * 1.6); return { from: [Math.cos(a) * r, h, Math.sin(a) * r], out: [Math.cos(a) * R.range(0.25, 0.75), h * 2.2 + R.range(-0.1, 0.25), Math.sin(a) * R.range(0.1, 0.45)], cut: Math.floor((h + 0.2) / 0.4 * 5.99), to: [x, 0.078 + R() * 0.012, -y], sp: [R.range(-5, 5), R.range(-5, 5), R.range(-5, 5)], d: R.range(0, 0.16) }; });
    p.position.set(xs[i], CY + 0.02, PZ); return { n, T0, p, whole, cr, inst, num, cu, x: xs[i], ry: R() * TAU };
  });
  const juice = new Particles(1600, { shape: 'glow', add: false, gravity: [0, -3.2, 0], drag: 1.2, opacity: 0.85 }), sp = new Particles(900, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 }), CUT = j => -1.2 + j * 0.17;
  items.forEach(it => { for (let j = 0; j < 6; j++) juice.burst({ t: it.T0 + CUT(j), n: 26, at: [it.x, HOV.y + (j - 2.5) * 0.05, HOV.z], r: 0.1, speed: [0.6, 2.0], life: [0.35, 0.7], size: [0.02, 0.05], colors: ['#ffe04a', '#fff4a0', '#ffb820'], k: 1.2, R }); sp.burst({ t: it.T0 + 0.02, n: 100, at: [it.x, CY + 0.2, PZ], r: 0.3, dir: [0, 1, 0], cone: 1.3, speed: [0.8, 2.6], life: [0.5, 1.0], size: [0.03, 0.07], colors: ['#fff1a8', '#ffffff', '#ffb020'], k: 3, R }); });
  // 刀光
  const slashT = canvasTex(256, 32, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.6, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w * 0.6, 0, w, h / 2); g.quadraticCurveTo(w * 0.6, h, 0, h / 2); g.fill(); });
  const slashes = Array.from({ length: 6 }, (_, j) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.05), new THREE.MeshBasicMaterial({ map: slashT, color: new THREE.Color('#dff4ff').multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 7; S.add(m); m.userData.a = [0.6, -0.5, 0.15, -0.9, 0.95, -0.12][j]; return m; });
  const hat = crown(); hat.scale.setScalar(1.25); S.add(hat); const tHat = last + 1.55; sp.burst({ t: tHat, n: 50, at: [xs[k - 1], 2.2, HZ], r: 0.15, speed: [0.8, 2], life: [0.4, 0.8], size: [0.03, 0.06], colors: ['#d8ffb0', '#ffffff'], k: 2.5, R }); juice.done(); sp.done(); S.add(juice.points, sp.points);
  const plan = [[-1, 'Idle'], [0.35, 'Wave']]; items.forEach(({ T0 }, i) => { if (i) plan.push([T0 - 2.3, 'Idle']); plan.push([T0 - 2.05, 'Toss', false, 1.05], [T0 - 1.32, 'Chop', false], [T0 + 0.25, 'Present', true]); }); plan.push([last + 1.0, 'Proud', true], [tHat + 0.1, 'Cheer', true]);
  const aloha = say(S, 'Aloha!', '#ff4fa8', '#2aa8a0', 0.95, 118), cam = cam0(), keys = [];
  shot(keys, 0, times[0] - 2.35, [xs[0] - 1.9, 2.1, 5.0], [xs[0] + 0.7, 1.45, -0.4], [xs[0] - 0.4, 1.85, 3.6], [xs[0] + 0.15, 1.55, -0.4], 42, 40, 'inOut');
  items.forEach(({ T0, x }, i) => {
    const nx = i < k - 1 ? times[i + 1] - 2.3 : last + 0.95;
    shot(keys, T0 - (i ? 2.3 : 2.35), T0 - 1.28, [x + 0.55, 1.75, 3.5], [x + 0.05, 1.85, -0.2], [x + 0.4, 1.85, 3.0], [x + 0.03, 2.05, -0.1], 40, 40, 'inOut');
    shot(keys, T0 - 1.28, T0 - 0.36, [x - 0.95, 1.78, 2.25], [x + 0.02, 1.95, 0.15], [x + 0.35, 1.7, 2.35], [x + 0.02, 1.88, 0.15], 40, 38, 'lin');
    shot(keys, T0 - 0.36, nx, [x, CY + 1.95, PZ + 0.95], [x, CY, PZ - 0.02], [x + 0.03, CY + 1.45, PZ + 0.85], [x, CY, PZ + 0.0], 40, 40, 'out');
  });
  const ex = xs[k - 1]; shot(keys, last + 0.95, dur + 0.4, [ex + 0.5, 2.5, 4.3], [ex - 0.35, 1.52, -0.1], [ex + 0.05, 2.4, 3.7], [ex - 0.3, 1.58, -0.1], 42, 41, 'out');
  const { rig, cuts } = rigOf(keys), h = V3(), g0 = V3();
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake + 0.02 * Math.max(0, ...times.map(T => (t > T - 1.22 && t < T - 0.25 ? 1 : 0))), hand: 0.025 }); shop.tick(t, 1);
      let i = 0; while (i < k - 1 && t >= times[i] + (times[i + 1] - times[i] - 2.3)) i++;
      const it0 = items[i]; C.at(it0.x, 0, HZ, 0).act(t, plan, 0.12); C.root.updateMatrixWorld(true); const grip = C.A.model.getObjectByName('GripR'), gl = C.A.model.getObjectByName('GripL');
      knife.visible = t > 0 && items.some(q => t > q.T0 - 1.36 && t < q.T0 + 0.25);
      items.forEach((it, q) => {
        const d = t - it.T0, on = q === i; it.whole.visible = on && d < CUT(0); const cy = lerp(HOV.y + 0.06, HOV.y - 0.14, seg(d, -1.2, -0.38));
        if (it.whole.visible) {
          // 拿在手上 → 拋到最高點 → 落到面前
          gl.getWorldPosition(g0); grip.getWorldPosition(h); const up = seg(d, -1.58, -1.2); h.y += 0.2; h.z += 0.12; h.x -= 0.16;
          if (up <= 0) it.whole.position.copy(h); else it.whole.position.set(lerp(h.x, it.x, up), lerp(2.12, HOV.y + 0.06, up) + 2.6 * up * (1 - up), lerp(h.z, HOV.z, up)); it.whole.rotation.set(up * TAU, it.ry, up * 0.4);
        }
        // 鳳梨丁：每切一刀散開一層，慢慢旋轉，最後一起落到披薩上
        const vis = d >= CUT(0); it.inst.visible = vis && d < 0.5; it.num.visible = d >= 0.02; it.num.material.opacity = smooth(seg(d, 0.05, 0.3)); it.num.position.y = 0.066 + 0.02 * smooth(seg(d, 0.05, 0.3));
        if (it.inst.visible) { it.cu.forEach((c, j) => { const a = d - CUT(c.cut), op = ease.out(seg(a, 0, 1.1)), f = seg(d, -0.38 + c.d, -0.07 + c.d), e = f * f, wy = cy - CY - 0.02; P.set(lerp(c.from[0] + c.out[0] * op, c.to[0], smooth(f)), lerp(wy + c.from[1] + c.out[1] * op, c.to[1], e), lerp(HOV.z - PZ + c.from[2] + c.out[2] * op, c.to[2], smooth(f))); const sp0 = Math.max(0, a) * (1 - 0) * 0.8; E.set(c.sp[0] * sp0 * (1 - f), c.sp[1] * sp0, c.sp[2] * sp0 * (1 - f)); const s = (a < 0 ? 0.9 : 1) * (1 - 0.35 * seg(d, 0.1, 0.4)); it.inst.setMatrixAt(j, M4.compose(P, Q.setFromEuler(E), SC.set(s, s, s))); }); it.inst.instanceMatrix.needsUpdate = true; }
        // 亮號之後，披薩立起來給大家看
        const tilt = smooth(seg(d, 1.0, 1.45)); it.p.rotation.x = 0.62 * tilt; it.p.position.y = CY + 0.02 + PR * 0.6 * tilt + 0.03 * bell(seg(d, -0.05, 0.25)); it.p.scale.setScalar(1 + 0.08 * bell(seg(d, -0.05, 0.3)));
      });
      slashes.forEach((m, j) => { const d = t - it0.T0 - CUT(j), u = seg(d, 0, 0.17); m.visible = d >= 0 && u < 1; if (!m.visible) return; m.position.set(it0.x, HOV.y - 0.02 + (j - 2.5) * 0.035, HOV.z + 0.22); m.quaternion.copy(cam.quaternion); m.rotateZ(m.userData.a); m.scale.set(0.5 + 0.7 * u, 1 - u, 1); });
      // 收尾：鳳梨葉飄下來，插在她的帽子上
      const hd = C.A.model.getObjectByName('Head'); hd.getWorldPosition(h); hat.visible = t > last + 0.95; if (hat.visible) { const u = seg(t, last + 0.95, tHat), b = bell(seg(t, tHat, tHat + 0.25)); hat.position.set(h.x + 0.35 * (1 - u) * Math.sin(u * 9), h.y + 0.43 + 1.3 * (1 - u), h.z - 0.02); hat.rotation.set(0.25 * (1 - u) * Math.cos(u * 8), u * 5, 0.3 * (1 - u) * Math.sin(u * 8) + 0.1); hat.scale.set(1.25 * (1 + 0.2 * b), 1.25 * (1 - 0.3 * b), 1.25 * (1 + 0.2 * b)); }
      aloha(t, tHat + 0.15, ex + 0.85, 2.2, HZ + 0.2, cam);
      juice.update(t); sp.update(t);
      const slow = Math.max(0, ...times.map(T => smooth(seg(t, T - 1.25, T - 1.05)) * (1 - smooth(seg(t, T - 0.4, T - 0.25))))), fl = Math.max(0, ...times.flatMap(T => [0, 1, 2, 3, 4, 5].map(j => bell(seg(t, T + CUT(j) - 0.01, T + CUT(j) + 0.07))))), cf = cutFx(t, cuts);
      return { flash: Math.max(cf.flash, 0.13 * fl), zoom: cf.zoom, bloom: 0.55, exposure: 1.02, vignette: 0.45 + 0.35 * slow, sat: 1.05 + 0.12 * slow, ca: 0.004 * slow };
    }
  };
}

/* ======================================================================
   2. 熊貓旋風踢
   ====================================================================== */
function kungfu(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'kick'), last = times[k - 1], shop = pizzaShop(2, R, dur), { S, CY, counterZ } = shop, r = 0.44;
  const gap = Math.min(0.92, 2.5 / Math.max(1, k - 1)), xs = times.map((_, i) => -0.42 - (k - 1 - i) * gap), PX = 0.6, PZ0 = -0.62, DZ = 0.35, OV = V3(3.2, 1.42, -1.25), SHOW = V3(2.75, 1.72, 0.95);
  const C = cast('panda', { height: 1.95 }); S.add(C.root);
  const items = nums.map((n, i) => { const g = group(S), p = pizzaBase(g, pizzaTex(n, false), r); p.rotation.x = PI / 2; const plate = mesh(cyl(r * 0.8, r * 0.8, 0.02, 40), mat('#ffffff', { r: 0.2, cc: 1 }), xs[i], CY + 0.012, counterZ + 0.14, S); plate.visible = false; return { g, p, T0: times[i], x: xs[i] }; });
  const doughM = mat('#f2dcae', { r: 0.8, sheen: '#fff', side: THREE.DoubleSide }), dough = mesh(sphere(0.5, 40, 26), doughM, 0, 0, 0, S);
  const K = -1.36, SLAM = -1.98, IN = -0.98, OUT = -0.14;   // 踢中、拍中、進窯、出窯（相對 T0）
  const kp = V3(PX + 0.5, 2.32, 0.02), flour = new Particles(1500, { shape: 'smoke', add: false, drag: 2, grow: 2.2, opacity: 0.38 }), fire = new Particles(1800, { shape: 'glow', gravity: [0, 1.0, 0], drag: 1.2 }), sp = new Particles(900, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  const FC = ['#ffd24a', '#ff8a2a', '#ff5a1a'], fly = (u, o) => o.set(lerp(kp.x, OV.x, u), lerp(kp.y, OV.y, u) + 0.35 * bell(u), lerp(kp.z, OV.z, u));
  items.forEach(({ T0 }) => {
    flour.burst({ t: T0 + SLAM, n: 70, at: [PX, CY + 0.08, DZ], r: 0.3, flatY: 0.05, dir: [0, 0.5, 0], cone: 1.4, speed: [0.8, 2.6], life: [0.5, 1.0], size: [0.1, 0.24], colors: ['#fff8ea'], k: 1, R });
    sp.burst({ t: T0 + K, n: 60, at: kp.toArray(), r: 0.1, speed: [2, 5], life: [0.25, 0.5], size: [0.05, 0.11], colors: ['#ffffff', '#ffe28a'], k: 3.4, R }); flour.burst({ t: T0 + K, n: 24, at: kp.toArray(), r: 0.2, dir: [1, 0.1, -0.4], cone: 0.7, speed: [1, 3], life: [0.4, 0.8], size: [0.1, 0.22], colors: ['#fff8ea'], k: 1, R });
    for (let j = 0; j < 10; j++) { const v = fly(j / 10, V3()); fire.burst({ t: T0 + lerp(K, IN, j / 10), n: 8, at: v.toArray(), r: 0.16, speed: [0.1, 0.5], life: [0.25, 0.5], size: [0.08, 0.18], colors: FC, k: 2, R }); }
    for (let j = 0; j < 14; j++) fire.burst({ t: T0 + IN + j * 0.06, n: 10, at: [OV.x, OV.y - 0.12, OV.z + 0.06], r: 0.26, flatY: 0.6, dir: [0, 0.8, 1], cone: 0.5, speed: [0.3, 1.1], life: [0.25, 0.55], size: [0.08, 0.2], colors: FC, k: 2, R });
    fire.burst({ t: T0 + OUT, n: 130, at: [OV.x, OV.y, OV.z + 0.1], r: 0.25, dir: [-0.15, 0.15, 1], cone: 0.5, speed: [1.5, 6], life: [0.3, 0.7], size: [0.1, 0.24], colors: FC, k: 1.5, R });
    flour.burst({ t: T0 + OUT, n: 26, at: [OV.x, OV.y, OV.z + 0.2], r: 0.3, dir: [0, 0.4, 1], cone: 0.8, speed: [0.6, 2], life: [0.6, 1.2], size: [0.2, 0.4], colors: ['#d8d0c8', '#a89a90'], k: 1, R });
    sp.burst({ t: T0, n: 110, at: SHOW.toArray(), r: 0.4, speed: [1, 3.4], life: [0.5, 1.0], size: [0.04, 0.09], colors: ['#fff1a8', '#ffffff', '#ff9a4a'], k: 3, R });
  });
  const tEnd = last + 1.15; for (let j = 0; j < 16; j++) fire.burst({ t: tEnd + 0.35 + j * 0.05, n: 14, at: [PX - 0.35 + (j % 2 ? 1 : -1) * (0.95 + R() * 0.25), CY + 0.3, PZ0 - 0.35], r: 0.14, flatY: 0.2, dir: [0, 1, 0], cone: 0.22, speed: [1.6, 3.4], life: [0.35, 0.7], size: [0.14, 0.3], colors: FC, k: 2, R });
  flour.done(); fire.done(); sp.done(); S.add(flour.points, fire.points, sp.points);
  const ring = shockRing('#fff0c0', 2.6), ring2 = shockRing('#ffc070', 2.6); S.add(ring, ring2);
  const swT = canvasTex(256, 256, (g, w) => { const c = w / 2; for (let i = 0; i < 90; i++) { const a = i / 90 * PI * 1.5; g.strokeStyle = `rgba(255,255,255,${(i / 90) ** 1.6})`; g.lineWidth = 34 * (0.3 + 0.7 * i / 90); g.beginPath(); g.arc(c, c, 100, a, a + 0.07); g.stroke(); } }), swoosh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: swT, color: new THREE.Color('#fff2d0').multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); swoosh.renderOrder = 6; S.add(swoosh);
  const plan = [[-1, 'Idle'], [0.4, 'Wave', false, 1.1]]; items.forEach(({ T0 }) => plan.push([T0 - 2.3, 'Punch', false, 0.95], [T0 - 1.74, 'Jump', false], [T0 - 1.6, 'Jump_Idle', true], [T0 - 1.0, 'Jump_Land', false], [T0 - 0.68, 'Idle', true], [T0 + 0.2, 'Yes', true])); plan.push([tEnd - 0.15, 'Chop_Loop', true, 0.9]);
  const howl = say(S, '嗷嗚～！', '#d02a2a', '#2a8a3a', 1.05, 110), cam = cam0(), keys = [];
  shot(keys, 0, times[0] - 2.35, [-2.2, 1.9, 5.2], [0.6, 1.4, -0.5], [-0.5, 1.7, 3.9], [0.3, 1.45, -0.4], 42, 40, 'inOut');
  items.forEach(({ T0, x }, i) => {
    const nx = i < k - 1 ? times[i + 1] - 2.35 : last + 0.98;
    shot(keys, T0 - 2.35, T0 - 1.75, [PX - 0.7, 1.5, 3.2], [PX, 1.45, 0], [PX - 0.6, 1.5, 3.0], [PX, 1.6, 0], 41, 41, 'lin');
    keys.push({ t: T0 + K, p: [PX - 0.2, 1.55, 3.7], l: [PX + 0.3, 1.95, 0], fov: 43, e: 'inOut' }, { t: T0 + IN, p: [1.5, 1.6, 3.6], l: [2.6, 1.55, -0.8], fov: 42, e: 'inOut' });
    shot(keys, T0 + IN + 0.06, T0 + OUT, [2.4, 1.45, 2.3], [3.15, 1.45, -1.2], [2.55, 1.5, 1.7], [3.18, 1.45, -1.2], 40, 37, 'lin');
    keys.push({ t: T0 + 0.05, p: [2.72, 1.75, 2.85], l: [2.76, 1.68, -0.5], fov: 40, e: 'out' }, { t: Math.min(nx, T0 + 0.98), p: [2.7, 1.75, 2.7], l: [2.75, 1.7, -0.5], fov: 39, e: 'lin' });
  });
  shot(keys, last + 0.98, dur + 0.4, [0.2, 1.95, 4.9], [-0.25, 1.75, 0], [-0.05, 1.9, 4.2], [-0.25, 1.82, 0], 43, 42, 'out');
  const { rig, cuts } = rigOf(keys), v = V3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eA = new THREE.Euler();
  return {
    scene: S, camera: cam,
    update(t, H) {
      const slam = Math.max(0, ...times.map(T => bell(seg(t, T + SLAM, T + SLAM + 0.25)))), kick = Math.max(0, ...times.map(T => bell(seg(t, T + K, T + K + 0.22)))), bake = Math.max(0, ...times.map(T => smooth(seg(t, T + IN, T + IN + 0.1)) * (1 - smooth(seg(t, T + OUT, T + 0.1))))), pop = Math.max(0, ...times.map(T => bell(seg(t, T + OUT, T + 0.15))));
      rig(cam, t, { shake: H.shake + 0.07 * slam + 0.08 * kick + 0.035 * bake + 0.1 * pop, hand: 0.026 }); shop.tick(t, 1 + 1.8 * bake + 1.2 * pop);
      let i = 0; while (i < k - 1 && t >= times[i + 1] - 2.4) i++;
      const T0 = times[i], d = t - T0;
      // 熊貓：拍掌 → 起跳轉一圈半 → 側身踢 → 落地
      const air = seg(d, -1.72, -1.0), hop = 0.95 * bell(air), spin = smooth(seg(d, -1.66, K)) * TAU, lean = smooth(seg(d, -1.55, K)) * (1 - smooth(seg(d, -1.24, -1.02))), end = smooth(seg(t, tEnd - 0.3, tEnd));
      const up2 = smooth(seg(t, tEnd - 0.4, tEnd - 0.1)); C.at(PX - 0.35 * up2, 0.02 + hop + 0.14 * lean + 0.82 * up2 + 0.35 * bell(seg(t, tEnd - 0.4, tEnd - 0.1)), PZ0, spin + 0.35 * smooth(seg(d, -0.9, -0.6)) * (1 - end)); C.root.rotation.order = 'YXZ'; C.root.rotation.z = 0.95 * lean; C.root.position.x -= 0.25 * lean; C.act(t, plan, 0.1);
      swoosh.visible = d > K - 0.16 && d < K + 0.2; if (swoosh.visible) { swoosh.position.set(PX + 0.05, 2.02, PZ0 + 0.35); swoosh.rotation.set(-1.15, 0, -t * 18); swoosh.material.opacity = bell(seg(d, K - 0.16, K + 0.2)); }
      // 麵團：檯面上一坨 → 被拍扁彈上去 → 轉著等 → 被踢飛進窯
      const fresh = i ? smooth(seg(t, times[i] - 2.4, times[i] - 2.25)) : 1; dough.visible = d < IN + 0.03 && (i === 0 || t > times[i] - 2.4);
      if (dough.visible) {
        const sq = seg(d, SLAM - 0.02, SLAM + 0.07), up = seg(d, SLAM + 0.07, K), f = seg(d, K, IN), flat = ease.out(sq);
        const rad = lerp(0.24, 0.42, flat) * fresh, th = lerp(0.2, 0.035, flat) * fresh; dough.scale.set(rad * 2, th * 2, rad * 2);
        if (f > 0) { fly(f, v); dough.position.copy(v); dough.rotation.set(1.1 * f, t * 26, -0.5 * (1 - f)); const s = 1 - 0.15 * f; dough.scale.multiplyScalar(s); }
        else { dough.position.set(lerp(PX, kp.x, smooth(up)), lerp(CY + th * 0.92, kp.y, ease.out(up)) , lerp(DZ, kp.z, smooth(up))); dough.rotation.set(0.35 * bell(up) * Math.sin(t * 9), t * 14 * Math.min(1, up * 4), -0.5 * smooth(seg(up, 0.5, 1))); }
      }
      items.forEach((it, j) => {
        // 出窯：背面朝外翻一圈，T0 剛好正面朝鏡頭；停一下再飛到檯面上立著
        const a = t - it.T0; it.g.visible = a >= OUT; if (!it.g.visible) return; const u = ease.out(seg(a, OUT, 0.06)), w = smooth(seg(a, 0.72, 1.12));
        it.g.position.set(lerp(OV.x, SHOW.x, u), lerp(OV.y - 0.02, SHOW.y, u) + 0.02 * Math.sin(a * 5) * (1 - w), lerp(OV.z + 0.1, SHOW.z, u)); eA.set(-0.04, (1 - smooth(seg(a, -0.1, 0.18))) * PI + 0.12 * Math.sin(a * 3) * u, 0.1 * Math.sin(a * 4) * u); qA.setFromEuler(eA);
        if (w > 0) { const tx = it.x, ty = CY + r * 1.02 * Math.min(1, gap / 0.94), tz = counterZ + 0.16; it.g.position.lerp(v.set(tx, ty, tz), w); it.g.position.y += 0.7 * bell(w); qB.setFromEuler(eA.set(-0.3, 0, 0)); qA.slerp(qB, w); }
        it.g.quaternion.copy(qA); it.g.scale.setScalar(lerp(lerp(0.75, 1.16, u), Math.min(1, gap / 0.94), w));
      });
      ring.userData.anim(t, T0 + K, 2.6, 0.4); ring.position.copy(kp); ring.quaternion.copy(cam.quaternion); ring2.userData.anim(t, T0 + OUT, 3.6, 0.5); ring2.position.set(OV.x, OV.y, OV.z + 0.4); ring2.quaternion.copy(cam.quaternion);
      flour.update(t); fire.update(t); sp.update(t); howl(t, tEnd + 0.4, PX + 0.95, 2.6, PZ0 + 0.3, cam);
      const cf = cutFx(t, cuts); return { flash: Math.max(cf.flash, 0.16 * pop, 0.14 * kick), zoom: Math.max(cf.zoom, 0.12 * kick, 0.14 * pop, 0.08 * slam), bloom: 0.6, exposure: 1.0, vignette: 0.48, sat: 1.08, ca: 0.004 * Math.max(kick, pop) };
    }
  };
}

export const SCENES = { pizza: X => (X.v === 1 && hasModel('chefw') ? pineapple : X.v === 2 && hasModel('panda') ? kungfu : OLD.pizza)(X) };
