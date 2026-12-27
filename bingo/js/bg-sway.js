/* 賓果連線 — 頭髮、衣襬、帽尖、鬍子跟著身體擺動
   人物模型是一整塊網格，原本沒有這些部位的骨頭。這裡在模型載入時加上幾根「會擺的骨頭」：
   - addSway(名稱, scene)：照 PARTS 的範圍，把衣襬、頭髮頂點的一部分權重轉給新骨頭（只改權重，不改形狀，三角面數不變）
   - swayOf(root)：複製出來的角色身上的擺動器；step(dt) 每格呼叫一次（播放器與圖鑑都會呼叫）
   擺動＝彈簧拉回原位＋身體移動造成的落後＋重力；時間倒退、跳格或剛開始時直接回到原位，不會亂甩。
   座標一律用「身高＝1、腳底 y＝0、臉朝 +z、角色的左邊是 +x」。 */
import { THREE } from './bg-3d.js?v=bg32';

const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6))); return u * u * (3 - 2 * u); };
/* 裙襬：前後左右四根。top＝腰、hem＝裙底、r＝離腿骨多遠才算布、s＝最多轉移多少權重 */
const skirt = (top, hem, r, s, o = {}) => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, z], i) => ({
  n: 'Hem' + 'FBLR'[i], bone: 'Hips', a: [x * 0.05, top, z * 0.04], b: [x * 0.09, hem, z * 0.09], k: 70, c: 8, g: 0.35, max: 0.5, ...o,
  w: (px, py, pz, leg) => { const q = Math.hypot(px, pz) || 1, d = Math.max(0, (px * x + pz * z) / q); return s * d * d * sm(top, hem, py) * sm(r * 0.75, r, leg) * (py > hem - 0.012 && Math.abs(px) < (o.wide || 0.3) ? 1 : 0); }
}));
/* 一條：從 a 垂到 b（馬尾、腰巾、鬍子、盔纓）。rad＝離中線多遠以內算這一條 */
const tail = (n, bone, a, b, rad, s, o = {}) => ({ n, bone, a, b, k: 60, c: 6, g: 0.4, max: 0.7, ...o,
  w: (x, y, z) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, u = ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L, q = Math.min(1.1, Math.max(0, u)); if (u < 0 || u > 1.6 || (o.ok && !o.ok(x, y, z))) return 0; const e = Math.hypot(x - a[0] - d[0] * q, y - a[1] - d[1] * q, z - a[2] - d[2] * q); return s * sm(0, 0.9, u) * (1 - sm(rad * 0.7, rad, e)); } });

/* 用貼圖顏色分辨布料（r、g、b 為 0～1） */
const red = (r, g, b) => r > 0.3 && r > g * 1.7 && r > b * 1.5, brown = (r, g, b) => r > g * 1.25 && g > b * 0.9 && r < 0.62, notWhite = (r, g, b) => Math.min(r, g, b) < 0.55 * Math.max(r, g, b) || Math.max(r, g, b) < 0.4;
export const PARTS = {
  wizard: [...skirt(0.47, 0.1, 0.055, 0.75, { k: 55, max: 0.42 }), tail('Beard', 'Head', [0, 0.8, 0.07], [0, 0.63, 0.1], 0.1, 0.7, { k: 80, max: 0.45, ok: (x, y, z) => z > 0.03 }), tail('HatTip', 'Head', [0, 0.9, 0], [0, 1.0, -0.03], 0.12, 0.8, { g: 0, max: 0.45 })],
  witch: [...skirt(0.56, 0.27, 0.06, 0.8, { max: 0.5 }), tail('HatTip', 'Head', [0, 0.9, 0], [0, 1.0, -0.03], 0.12, 0.8, { g: 0, max: 0.4 }), tail('Hair', 'Head', [-0.05, 0.83, 0.03], [-0.05, 0.7, 0.07], 0.06, 0.7, { max: 0.35, col: brown })],
  kunoichi: [tail('Hair', 'Head', [0, 0.95, -0.07], [0, 0.72, -0.12], 0.08, 0.95, { k: 42, c: 4.5, max: 1.0, ok: (x, y, z) => z < -0.045 })],
  ninja: [tail('Sash', 'Hips', [0.045, 0.57, 0.07], [0.075, 0.4, 0.09], 0.075, 0.9, { k: 40, c: 5, max: 0.6, col: red })],
  pirate: [tail('Sash', 'Hips', [0.045, 0.56, 0.07], [0.075, 0.33, 0.09], 0.075, 0.9, { k: 40, c: 5, max: 0.6, col: red }), tail('Feather', 'Head', [0.03, 0.93, 0], [0.09, 0.95, -0.05], 0.07, 0.8, { g: 0, max: 0.5, col: red })],
  knight: [...skirt(0.55, 0.345, 0.06, 0.65, { max: 0.45 }), tail('Plume', 'Head', [0, 0.96, -0.04], [0, 0.82, -0.12], 0.07, 0.85, { max: 0.6, ok: (x, y, z) => z < -0.05 || y > 0.96, col: (r, g, b) => b > r * 1.4 })],
  samurai: [...skirt(0.55, 0.38, 0.065, 0.55, { k: 110, c: 9, max: 0.35, wide: 0.13 })],
  skeleton: [...skirt(0.55, 0.38, 0.05, 0.8, { max: 0.6 })],
  king: [...skirt(0.6, 0.48, 0.05, 0.5, { max: 0.35, col: notWhite }), tail('Cape', 'Chest', [0, 0.82, -0.05], [0, 0.66, -0.1], 0.2, 0.7, { max: 0.5, ok: (x, y, z) => z < -0.03 && y > 0.655 })],
  santa: [...skirt(0.52, 0.395, 0.07, 0.5, { max: 0.35 }), tail('Beard', 'Head', [0, 0.83, 0.07], [0, 0.7, 0.11], 0.09, 0.6, { k: 85, max: 0.4, ok: (x, y, z) => z > 0.04 })],
  chef: [...skirt(0.5, 0.345, 0.065, 0.7, { max: 0.5 })],
  chefw: [...skirt(0.52, 0.335, 0.05, 0.7, { max: 0.5 }), tail('Hair', 'Head', [0, 0.85, -0.05], [0, 0.71, -0.07], 0.05, 0.85, { max: 0.6, ok: (x, y, z) => z < -0.03, col: brown })],
  inventor: [...skirt(0.5, 0.3, 0.055, 0.7, { max: 0.45 })],
  explorer: [tail('Hair', 'Head', [-0.03, 0.88, -0.04], [-0.06, 0.7, -0.09], 0.08, 0.85, { max: 0.5, ok: (x, y, z) => z < -0.02, col: (r, g, b) => r > g * 1.38 })],
  elf: [...skirt(0.55, 0.45, 0.055, 0.6, { max: 0.45 })],
  fisherman: [...skirt(0.5, 0.42, 0.07, 0.5, { max: 0.35 })],
  child: [...skirt(0.52, 0.43, 0.07, 0.5, { max: 0.35 })],
  snowkid: [tail('Pom', 'Head', [0, 0.92, 0], [0, 0.99, 0], 0.07, 0.6, { g: 0, max: 0.35 })]
};
/* 圖鑑用：這個模型有哪些部位會擺 */
const ZH = { Hem: '衣襬', Beard: '鬍子', HatTip: '帽尖', Hair: '頭髮', Sash: '腰巾', Feather: '羽飾', Plume: '盔纓', Cape: '披肩', Pom: '毛球' };
export const swayZh = name => [...new Set((PARTS[name] || []).map(q => ZH[q.n.replace(/^Hem.$/, 'Hem')]))].join('、');
/* 讀貼圖顏色：縮成 256×256 再查 */
function sampler(m) {
  const img = [].concat(m.material)[0]?.map?.image, uv = m.geometry.attributes.uv; if (!img || !uv) return null;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256).data, wr = v => Math.min(255, Math.floor((v - Math.floor(v)) * 256));
  return i => { const k = (wr(uv.getY(i)) * 256 + wr(uv.getX(i))) * 4; return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255]; };
}

const LEGS = [['UpLegL', 'LegL'], ['LegL', 'FootL'], ['UpLegR', 'LegR'], ['LegR', 'FootR']];
export function addSway(name, scene) {
  const parts = PARTS[name]; if (!parts) return;
  const meshes = []; scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); }); if (!meshes.length) return;
  scene.updateMatrixWorld(true);
  const sk = meshes[0].skeleton, bone = n => sk.bones.find(b => b.name === n), hips = bone('Hips'), hi = sk.bones.indexOf(hips), v = new THREE.Vector3();
  if (!hips || meshes.some(m => m.skeleton.bones.length !== sk.bones.length)) return;
  const G = new THREE.Matrix4().multiplyMatrices(hips.matrixWorld, sk.boneInverses[hi]), box = new THREE.Box3();   // 網格座標 → 靜止姿勢的世界座標
  for (const m of meshes) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(G)); }
  const H = box.max.y - box.min.y, o = new THREE.Vector3(hips.getWorldPosition(new THREE.Vector3()).x, box.min.y, hips.getWorldPosition(new THREE.Vector3()).z), W2N = q => q.sub(o).divideScalar(H), N2W = a => new THREE.Vector3(...a).multiplyScalar(H).add(o);
  const seg = LEGS.map(([a, b]) => [bone(a), bone(b)]).filter(q => q[0] && q[1]).map(q => q.map(b => W2N(b.getWorldPosition(new THREE.Vector3()))));
  const cap = seg.map(([a, b]) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; return [a.x, a.y, a.z, x, y, z, x * x + y * y + z * z]; });
  const legD = p => { let m = 1e9; for (const [ax, ay, az, x, y, z, l] of cap) { const px = p.x - ax, py = p.y - ay, pz = p.z - az, u = Math.min(1, Math.max(0, (px * x + py * y + pz * z) / l)), e = (px - x * u) ** 2 + (py - y * u) ** 2 + (pz - z * u) ** 2; if (e < m) m = e; } return Math.sqrt(m); };
  const skirts = parts.some(q => q.bone === 'Hips');
  const list = [];
  for (const q of parts) {
    const P = bone(q.bone); if (!P) continue; const pi = sk.bones.indexOf(P), a = P.worldToLocal(N2W(q.a)), b = P.worldToLocal(N2W(q.b)).sub(a), B = new THREE.Bone();
    B.name = 'Sway' + q.n; B.position.copy(a); B.userData.sway = { d: b.toArray(), k: q.k, c: q.c, g: q.g, max: q.max }; P.add(B); list.push({ q, B, inv: new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z).multiply(sk.boneInverses[pi]) });
  }
  scene.updateMatrixWorld(true);
  const arm = sk.bones.map(b => /Arm|Hand|Finger|Thumb|Grip/.test(b.name)), tint = parts.some(q => q.col);
  const base = sk.bones.length, bones = [...sk.bones, ...list.map(l => l.B)], invs = [...sk.boneInverses.map(m => m.clone()), ...list.map(l => l.inv)];
  for (const m of meshes) {
    const g = m.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, NI = new Uint16Array(p.count * 4), NW = new Float32Array(p.count * 4), n = list.length, W = new Float32Array(p.count * n), px = tint ? sampler(m) : null, same = new Map();
    // 每個頂點各有多少要跟著擺；同一位置的頂點（貼圖接縫兩側）取平均，才不會裂開
    for (let i = 0; i < p.count; i++) {
      if (px) { const key = p.getX(i) * 73.13 + p.getY(i) * 5171.7 + p.getZ(i) * 377171.3, l = same.get(key); if (l) l.push(i); else same.set(key, [i]); }
      let hand = 0; for (let c = 0; c < 4; c++) if (arm[si.getComponent(i, c)]) hand += sw.getComponent(i, c); if (hand > 0.3) continue;
      W2N(v.fromBufferAttribute(p, i).applyMatrix4(G)); const L = skirts && v.y < 0.62 && v.y > 0.05 ? legD(v) : 1;
      for (let j = 0; j < n; j++) { const q = list[j].q; let w = q.w(v.x, v.y, v.z, L) * (1 - hand / 0.3); if (w > 0.004 && q.col && px && !q.col(...px(i))) w = 0; W[i * n + j] = w; }
    }
    for (const g0 of same.values()) if (g0.length > 1) for (let j = 0; j < n; j++) { const w = g0.reduce((a, i) => a + W[i * n + j], 0) / g0.length; for (const i of g0) W[i * n + j] = w; }
    for (let i = 0; i < p.count; i++) {
      const add = []; for (let j = 0; j < n; j++) if (W[i * n + j] > 0.004) add.push([base + j, W[i * n + j]]);
      if (!add.length) { for (let c = 0; c < 4; c++) { NI[i * 4 + c] = si.getComponent(i, c); NW[i * 4 + c] = sw.getComponent(i, c); } continue; }
      add.sort((x, y) => y[1] - x[1]); add.length = Math.min(add.length, 2); const s = Math.min(0.97, add.reduce((x, y) => x + y[1], 0)), old = [];
      for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > 0) old.push([si.getComponent(i, c), w * (1 - s)]); }
      const all = [...add, ...old].sort((x, y) => y[1] - x[1]).slice(0, 4), t = all.reduce((x, y) => x + y[1], 0) || 1; all.forEach(([b, w], c) => { NI[i * 4 + c] = b; NW[i * 4 + c] = w / t; });
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(NI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(NW, 4));
    m.bind(new THREE.Skeleton(bones, invs), m.bindMatrix);
  }
}

const A = new THREE.Vector3(), R = new THREE.Vector3(), D = new THREE.Vector3(), F = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3();
/* 一個角色的擺動器；沒有會擺的部位時回傳 null */
export function swayOf(root) {
  const L = []; root.traverse(o => { if (o.isBone && o.userData.sway) L.push({ b: o, ...o.userData.sway, d: new THREE.Vector3(...o.userData.sway.d), p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), on: false }); });
  if (!L.length) return null; L.forEach((s, i) => { s.u = s.d.clone().normalize(); s.ph = i * 1.7; });
  let T = 0;
  return {
    root, bones: L, reset() { L.forEach(s => { s.on = false; s.b.quaternion.identity(); }); },
    step(dt) {
      const jump = !(dt >= 0 && dt < 0.3), n = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.0085)), h = Math.min(dt, 0.1) / n; T += jump ? 0 : dt;
      for (const s of L) {
        const P = s.b.parent; P.updateWorldMatrix(true, false); A.copy(s.b.position).applyMatrix4(P.matrixWorld); P.matrixWorld.decompose(U, Q, S); R.copy(s.d).multiply(S).applyQuaternion(Q); const len = R.length() || 1e-6;   // 掛點、原本的方向
        if (jump || !s.on || h <= 0 && !s.on) { s.p.copy(A).add(R); s.v.set(0, 0, 0); s.a.copy(A); s.on = true; if (jump) { s.b.quaternion.identity(); continue; } }
        D.copy(R); D.y -= len * s.g; D.setLength(len); D.x += len * 0.035 * Math.sin(T * 2.3 + s.ph); D.z += len * 0.03 * Math.sin(T * 1.7 + s.ph * 2);
        const vm = len * 22;
        for (let i = 1; i <= n && h > 0; i++) { U.lerpVectors(s.a, A, i / n); F.copy(U).add(D).sub(s.p).multiplyScalar(s.k).addScaledVector(s.v, -s.c); s.v.addScaledVector(F, h); if (s.v.length() > vm) s.v.setLength(vm); s.p.addScaledVector(s.v, h); F.copy(s.p).sub(U); const l = F.length() || 1e-6; F.multiplyScalar(len / l); s.v.addScaledVector(S.copy(U).add(F).sub(s.p), 0.5 / Math.max(h, 1e-3) * 0.2); s.p.copy(U).add(F); }
        s.a.copy(A); F.copy(s.p).sub(A).normalize(); R.normalize(); const an = R.angleTo(F); if (an > s.max) { Q2.setFromUnitVectors(R, F); F.copy(R).applyQuaternion(new THREE.Quaternion().slerp(Q2, s.max / an)); s.p.copy(A).addScaledVector(F, len); }
        F.applyQuaternion(Q.invert()).normalize(); s.b.quaternion.setFromUnitVectors(s.u, F);
      }
    }
  };
}
