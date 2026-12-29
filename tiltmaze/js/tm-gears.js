/* 滾球迷宮 — 十種機關與星星的畫面（俯視）：按鈕門、旋轉圓盤、彈跳墊、輸送帶、冰面、沙地、移動平台、磁鐵、連鎖門、方塊守衛（tm-guard-view.js）。
   除了守衛的動物，模型與貼圖全部由程式產生。K：tm-scene.js 提供的共用工具；makeGears 回傳 { update(dt, 球) }，球＝tm-physics 的 Ball（門、平台、星星、守衛的狀態） */
import * as THREE from 'three';
import { SPIN_R, JUMP_R, PLATE, MAG_R, WALL } from './tm-levels.js?v=tm19';
import { plateAt } from './tm-physics.js?v=tm19';
import { makeGuards } from './tm-guard-view.js?v=tm19';
export const DOOR_COLORS = [['#ff5f6d', '紅'], ['#2f9bff', '藍'], ['#8a5cf0', '紫']];
/* 連鎖門：每一組一種顏色和徽章形狀（圓、方、六角），避開按鈕門的紅藍紫 */
export const CHAIN = [['#ff2fa0', '桃紅', 0], ['#00c2cf', '青色', 4], ['#ffc400', '黃色', 6]], LETTERS = 'ABC';
const OFF = '#8d8a99', TOP = .46;

export function makeGears(lv, K) {
  const { G, flat, strip, ribbon, face, lam, ink, tone, canvasTex, scribble, pad, paint, th, map, line, wake } = K, ups = [], C = c => new THREE.Color(tone(c)), dark = th.ink;
  const mesh = (geos, mat, to = G, cast = false) => { const m = new THREE.Mesh(geos.length > 1 ? K.merge(geos) : geos[0], mat); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
  const disc = (c, r, k) => { c.fillStyle = k; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill(); };
  /* 門和按鈕上的記號：顏色分不清楚時也認得出來 */
  const sign = (c, i, x, y, r) => { c.beginPath(); if (i % 3 === 0) c.arc(x, y, r * .8, 0, 7); else { const n = i % 3 === 1 ? 3 : 4; for (let k = 0; k < n; k++) c[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(-Math.PI / 2 + k * 2 * Math.PI / n), y + r * Math.sin(-Math.PI / 2 + k * 2 * Math.PI / n)); c.closePath(); } c.fill(); };
  /* 鋪在地上的一片（冰面、沙地、輸送帶）：整片貼圖加外框 */
  const patch = (cells, tex, uv, edge, make) => {
    const n = new Map(), key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 200)).join()).sort().join('|'), each = (p, f) => p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) f(a, b); });
    cells.forEach(c => each(c.poly, (a, b) => n.set(key(a, b), (n.get(key(a, b)) || 0) + 1)));
    const m = mesh(cells.map(c => make ? make(c) : flat(new THREE.ShapeGeometry(face(c.poly)).translate(0, 0, .0035), (x, y) => uv(x, y, c))), lam(tex)), o = []; cells.forEach(c => each(c.poly, (a, b) => { if (n.get(key(a, b)) === 1) o.push(flat(strip([a, b], .035 * line, .0055, .0))); }));
    mesh(o, new THREE.MeshBasicMaterial({ color: tone(edge) })); return m;
  };
  const rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, h = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

  const own = K.patches || {};   // 照片畫風用真實材質的冰和沙
  if (lv.ice.length) patch(lv.ice, own.ice || rep(canvasTex(256, (c, s) => {
    c.fillStyle = tone('#9fdcff'); c.fillRect(0, 0, s, s); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(80,170,235,.22)'; const x = h(i, 1) * s, y = h(i, 2) * s, w = 26 + h(i, 3) * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - w * .5); c.lineTo(x + w * 1.3, y - w * .1); c.lineTo(x + w * .3, y + w * .4); c.fill(); }
    c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = i % 3 ? 5 : 9; const x = h(i, 4) * s, y = h(i, 5) * s, l = 16 + h(i, 6) * 34; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l); c.stroke(); } scribble(c, s, .6);
  })), (x, y) => own.ice ? [x / 3, y / 3] : [x / 1.6, y / 1.6], '#4aa8e0').material.roughness = .12;
  if (lv.sand.length) patch(lv.sand, own.sand || rep(canvasTex(256, (c, s) => {
    c.fillStyle = tone('#e6bd6e'); c.fillRect(0, 0, s, s); c.lineCap = 'round'; for (let y = 16; y < s; y += 32) { c.strokeStyle = tone('#c9964a'); c.lineWidth = 6; c.beginPath(); for (let x = -8; x <= s + 8; x += 8) c[x < 0 ? 'moveTo' : 'lineTo'](x, y + 7 * Math.sin(x / s * Math.PI * 4 + y)); c.stroke(); }
    for (let i = 0; i < 130; i++) { c.fillStyle = i % 3 ? tone('#b98238') : '#fff2c8'; c.beginPath(); c.arc(h(i, 1) * s, h(i, 2) * s, 1.8 + h(i, 3) * 2.6, 0, 7); c.fill(); } scribble(c, s, .5);
  })), (x, y) => own.sand ? [x / 2, y / 2] : [x / 1.4, y / 1.4], '#a8742c');
  if (lv.belts.length) {   // 輸送帶：像迴轉壽司的弧形板，一片壓著一片沿通道往前走，轉彎時像扇子一樣散開。板子比地板低一點，兩端看起來是從地板下面鑽出來、再鑽回去
    const S = .25, W0 = .44, LOW = -.062, cells = lv.belts, steel = C('#7d86a3'), lit2 = C('#aab3cd'), deep = C('#2b3044'), gold = C('#ffd23f');
    mesh(cells.map(c => flat(new THREE.ShapeGeometry(face(c.poly)).translate(0, 0, LOW), (x, y) => [x / 2, y / 2], C('#8b93ad'))), lam(map));   // 兩側的金屬檯面
    { const n = new Map(), key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 200)).join()).sort().join('|'), each = f => cells.forEach(c => c.poly.forEach((a, i) => { const b = c.poly[(i + 1) % c.poly.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) f(a, b); })); each((a, b) => n.set(key(a, b), (n.get(key(a, b)) || 0) + 1));
      const v = [], o = []; each((a, b) => { if (n.get(key(a, b)) !== 1) return; v.push(a[0], a[1], .002, a[0], a[1], LOW, b[0], b[1], LOW, a[0], a[1], .002, b[0], b[1], LOW, b[0], b[1], .002); o.push(flat(strip([a, b], .035 * line, .0055, 0))); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); mesh([g], new THREE.MeshBasicMaterial({ color: tone('#2b3044'), side: THREE.DoubleSide })); mesh(o, new THREE.MeshBasicMaterial({ color: tone('#2f3346') })); }
    for (let r = 0; cells.some(c => c.i === r); r++) {
      const run = cells.filter(c => c.i === r), P = []; let hw = W0; for (const c of run) { const [a, m, b] = c.ends; for (let k = P.length ? 1 : 0; k <= 14; k++) { const t = k / 14, u = 1 - t; P.push([0, 1].map(i => { const h = .5523; return u * u * u * a[i] + 3 * u * u * t * (a[i] + (m[i] - a[i]) * h) + 3 * u * t * t * (b[i] + (m[i] - b[i]) * h) + t * t * t * b[i]; })); /* 轉彎走圓弧 */ } }
      const T = [0]; for (let i = 1; i < P.length; i++) T.push(T[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = T[T.length - 1];
      const at = d => { if (d <= 0 || d >= len) { const e = d <= 0 ? 0 : P.length - 1, a = P[e ? e - 1 : 0], b = P[e ? e : 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, k = d <= 0 ? d : d - len; return [P[e][0] + x * k, P[e][1] + y * k, Math.atan2(y, x)]; } let i = 1; while (T[i] < d) i++; const k = (d - T[i - 1]) / (T[i] - T[i - 1]), a = P[i - 1], b = P[i], c = P[Math.min(P.length - 1, i + 1)], z = P[Math.max(0, i - 2)], a0 = Math.atan2(b[1] - z[1], b[0] - z[0]), a1 = Math.atan2(c[1] - a[1], c[0] - a[0]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * k]; };
      for (const c of run) c.poly.forEach((a, i) => { const b = c.poly[(i + 1) % c.poly.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .2 || [c.ends[0], c.ends[2]].some(e => Math.hypot(e[0] - m[0], e[1] - m[1]) < .2)) return; hw = Math.min(hw, Math.max(.32, Math.abs((c.ends[1][0] - a[0]) * (b[1] - a[1]) - (c.ends[1][1] - a[1]) * (b[0] - a[0])) / l - .05)); });
      // 板子下面的深色軌道、兩側的護軌
      const side = v => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * v, p[1] + (b[0] - a[0]) / l * v]; }), band = (v0, v1, z, c) => { const A = side(v0), B = side(v1), v = []; for (let i = 1; i < P.length; i++) for (const q of [A[i - 1], B[i - 1], B[i], A[i - 1], B[i], A[i]]) v.push(q[0], q[1], z); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); return flat(g, null, c); };
      mesh([band(-hw, hw, LOW + .003, deep), ...[-1, 1].flatMap(e => [band(e * hw - .036, e * hw + .036, -.0016, C(dark)), band(e * hw - .017, e * hw + .017, -.0008, C('#d7dded'))])], lam(null, { side: THREE.DoubleSide }));
      // 一片板子：前緣往前凸、後緣往內凹。前高後低，所以每片的前緣都蓋住前一片的尾巴
      const R0 = .62, arc = (x, y) => Math.sqrt(R0 * R0 - y * y) - R0 + x, blade = (x1, x0, z, c) => { const s = new THREE.Shape(), n = 14, q = i => -hw + 2 * hw * i / n; for (let i = 0; i <= n; i++) s[i ? 'lineTo' : 'moveTo'](arc(x1, q(i)), q(i)); for (let i = n; i >= 0; i--) s.lineTo(arc(x0, q(i)), q(i)); return flat(new THREE.ShapeGeometry(s).translate(0, 0, z), null, c); };
      const g = K.merge([blade(0, -.55, 0, steel), blade(0, -.028 * line, .0012, C(dark)), blade(-.028 * line, -.028 * line - .045, .0008, lit2)]), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) * .05);
      const n = Math.ceil((len + .7) / S) + 1, plates = new THREE.InstancedMesh(g, lam(null), n), a = new THREE.Shape(); a.moveTo(-.02, 0); a.lineTo(-.15, .15); a.lineTo(-.235, .15); a.lineTo(-.105, 0); a.lineTo(-.235, -.15); a.lineTo(-.15, -.15); a.closePath();
      const every = 3, arrows = new THREE.InstancedMesh(flat(new THREE.ShapeGeometry(a).translate(0, 0, .0022), null, gold), lam(null), Math.ceil(n / every) + 1); for (const m of [plates, arrows]) { m.frustumCulled = false; m.receiveShadow = true; G.add(m); }
      let go = 0; const M = new THREE.Matrix4(), draw = () => { let j = 0; const off = go % S, first = Math.floor(go / S); for (let i = 0; i < n; i++) { const [x, y, q] = at(i * S + off - .05); M.makeRotationZ(q).setPosition(x, y, -.004); plates.setMatrixAt(i, M); if (((first - i) % every + every) % every === 0 && j < arrows.count) arrows.setMatrixAt(j++, M); } M.makeScale(0, 0, 0); while (j < arrows.count) arrows.setMatrixAt(j++, M); plates.instanceMatrix.needsUpdate = arrows.instanceMatrix.needsUpdate = true; };
      draw(); ups.push(dt => { go += dt * .75; draw(); });
    }
  }
  for (const s of lv.spins) {
    const r = SPIN_R + .02, base = pad(...s.at, r + .035, false), p = pad(...s.at, r, false); base.mesh.position.z = .007; p.mesh.position.z = .009; paint(base, c => disc(c, 127, dark));
    paint(p, c => { disc(c, 126, tone('#ffe9b8')); for (let k = 0; k < 6; k++) { c.fillStyle = tone(k % 2 ? '#ff9f5a' : '#ff6f91'); c.beginPath(); c.moveTo(128, 128); for (let t = 0; t <= 16; t++) { const a = k * Math.PI / 3 + t / 16 * 1.1 * -Math.sign(s.w), q = t / 16 * 124; c.lineTo(128 + q * Math.cos(a), 128 + q * Math.sin(a)); } for (let t = 16; t >= 0; t--) { const a = k * Math.PI / 3 + .52 + t / 16 * 1.1 * -Math.sign(s.w), q = t / 16 * 124; c.lineTo(128 + q * Math.cos(a), 128 + q * Math.sin(a)); } c.fill(); } disc(c, 26, dark); disc(c, 17, tone('#ffffff')); });
    ups.push(dt => { p.mesh.rotation.z += dt * s.w; });
  }
  for (const j of lv.jumps) {   // 彈跳墊：彈簧圓墊加上箭頭；落點畫虛線圈
    const p = pad(...j.at, JUMP_R + .072, true), a = Math.atan2(j.d[1], j.d[0]); p.mesh.rotation.z = a; let t = 9;
    paint(p, c => { disc(c, 126, dark); disc(c, 112, tone('#3ddc84')); disc(c, 84, dark); disc(c, 76, tone('#c9ffdc')); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = dark; c.lineWidth = 20; for (const x of [84, 128]) { c.beginPath(); c.moveTo(x, 86); c.lineTo(x + 42, 128); c.lineTo(x, 170); c.stroke(); } });
    const m = pad(...j.to, .17, false); m.mesh.position.z = .008; paint(m, c => { c.strokeStyle = tone('#1fae62'); c.lineWidth = 15; c.setLineDash([42, 29]); c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.setLineDash([]); });
    ups.push((dt, b) => { t += dt; if (b?.ev?.some(e => e.t === 'jump' && e.at === j.at)) t = 0; const k = t < .5 ? 1 + Math.sin(t * 25) * .3 * (1 - t * 2) : 1; p.mesh.scale.setScalar(k); p.base.scale.set(k, k, 1); });
  }
  for (const p of lv.plates) {   // 移動平台：兩條軌道在下面，沿著通道的弧度；平台的形狀跟著位置一點一點變，靠岸時和地板邊緣切齊
    const rail = v => Array.from({ length: 25 }, (_, i) => p.at(p.len * i / 24, v)), [W, H] = [PLATE[0] * 2, p.half * 2], g = new THREE.Group(); G.add(g);
    mesh([-.22, .22].map(v => flat(strip(rail(v), .075, -.17, 0))), ink()); mesh([-.22, .22].map(v => flat(strip(rail(v), .035, -.165, 0), null, C('#cfd6e6'))), new THREE.MeshBasicMaterial({ vertexColors: true }));
    const box = (w, q, z, k) => new THREE.BoxGeometry(w, q, k, 10, 6, 1).translate(0, 0, z), s = pad(0, 0, .3, false); G.remove(s.mesh); paint(s, c => { c.lineCap = c.lineJoin = 'round'; for (const [w, k] of [[40, dark], [18, '#ffffff']]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(48, 128); c.lineTo(208, 128); c.moveTo(84, 88); c.lineTo(44, 128); c.lineTo(84, 168); c.moveTo(172, 88); c.lineTo(212, 128); c.lineTo(172, 168); c.stroke(); } });
    const parts = [mesh([box(W, H, -.075, .15)], ink(), g), mesh([flat(box(W - .06 * line, H - .06 * line, .003, .004), (x, y) => [x / 2, y / 2], C('#ffb74a'))], lam(map), g), s.mesh].map(m => { const q = m.geometry.attributes.position; if (m !== s.mesh) m.frustumCulled = false; return { m, q, from: q.array.slice() }; }); g.add(s.mesh); let was = null;
    ups.push((dt, b, T) => { const { s: at, c } = plateAt(p, T); if (at === was) return; was = at; const d = p.dir(at); s.mesh.position.set(c[0], c[1], .008); s.mesh.rotation.z = Math.atan2(d[1], d[0]); for (const { m, q, from } of parts) if (m !== s.mesh) { for (let i = 0; i < q.count; i++) { const r = p.at(at + from[i * 3], from[i * 3 + 1]); q.array[i * 3] = r[0]; q.array[i * 3 + 1] = r[1]; } q.needsUpdate = true; } });
  }
  for (const m of lv.magnets) {   // 磁鐵：馬蹄形，兩極朝向通道；一圈圈磁力線往磁鐵縮
    const g = new THREE.Group(), z = TOP + .08, arch = (t, a0, a1, c) => flat(new THREE.TorusGeometry(.15, t, 10, 20, a1 - a0).rotateZ(a0).translate(0, 0, z), null, C(c)), leg = (y, x0, x1, t, c) => flat(new THREE.CylinderGeometry(t, t, x1 - x0, 12).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z), null, C(c)), q = Math.PI / 2;
    mesh([arch(.062, q, 3 * q, '#ff4b55'), ...[-.15, .15].flatMap(y => [leg(y, 0, .07, .062, '#ff4b55'), leg(y, .07, .15, .062, '#f4f6ff')])], lam(null), g, true); if (K.outline) mesh([arch(.085, q, 3 * q, '#000'), ...[-.15, .15].map(y => leg(y, 0, .172, .085, '#000'))], ink({ side: THREE.BackSide }), g);
    g.position.set(m.at[0] + m.d[0] * .04, m.at[1] + m.d[1] * .04, 0); g.rotation.z = Math.atan2(m.d[1], m.d[0]); G.add(g);
    const arcs = [0, 1, 2].map(() => { const a = mesh([new THREE.RingGeometry(.93, 1, 30, 1, -.62, 1.24)], new THREE.MeshBasicMaterial({ color: tone('#ff4b55'), transparent: true, depthWrite: false }), g); a.receiveShadow = false; a.position.z = .03; return a; });
    ups.push((dt, b, T) => arcs.forEach((a, i) => { const k = 1 - (T * .7 + i / 3) % 1; a.scale.setScalar(.22 + k * (MAG_R - .4)); a.material.opacity = .75 * Math.min(1, (1 - k) * 4) * Math.min(1, k * 3); }));
  }
  /* 會沉到地板下的門板；st(球) 回傳 0 關、1 開 */
  const gate = (p, color, st, deco, idle = 0) => {
    const g = new THREE.Group(), top = (w, z, c) => flat(strip(p, w, z, -.03), null, c); mesh([flat(ribbon(p, .17, .01, TOP, .02, -.02), null, C(color).multiplyScalar(.72))], lam(map), g, true); mesh([top(.17, TOP + .003, new THREE.Color(1, 1, 1))], ink(), g); const face2 = mesh([top(.17 - .07 * line, TOP + .008, C(color))], lam(map), g); G.add(g); deco?.(g);
    let k = idle; const slot = mesh([flat(strip(p, .17, .0045, -.03))], new THREE.MeshBasicMaterial({ color: tone(color), transparent: true, opacity: .55, depthWrite: false })); slot.receiveShadow = false;
    ups.push((dt, b) => { const to = b ? st(b) : idle; if (k !== to) { k = to > k ? Math.min(1, k + dt * 5) : Math.max(0, k - dt * 5); wake(); } g.position.z = -k * (TOP + .06); g.visible = k < 1; slot.visible = k > 0; }); return { g, face: face2 };
  };
  lv.doors.forEach((d, i) => {
    const [col] = DOOR_COLORS[d.i % 3], mark = r => c => { disc(c, r, dark); disc(c, r - 13, tone(col)); c.fillStyle = '#ffffff'; sign(c, d.i, 128, 128, 58); };
    gate(d.p, col, b => b.doors[i] > 0 ? 1 : 0, g => { const s = pad(...d.m, .15, false); G.remove(s.mesh); g.add(s.mesh); s.mesh.position.z = TOP + .02; s.mesh.renderOrder = 2; paint(s, mark(126)); });
    d.keys.forEach(q => { const p = pad(...q.at, .27, true); paint(p, c => { disc(c, 126, dark); disc(c, 115, '#ffffff'); disc(c, 98, dark); disc(c, 88, tone(col)); c.fillStyle = '#ffffff'; sign(c, d.i, 128, 128, 50); });
      const ring = new THREE.Mesh(new THREE.RingGeometry(.21, .245, 48, 1, Math.PI / 2, -Math.PI * 2), new THREE.MeshBasicMaterial({ color: tone(col), side: THREE.DoubleSide })); ring.position.set(...q.at, .04); ring.renderOrder = 2; G.add(ring);   // 剩餘時間
      ups.push((dt, b) => { const k = b ? Math.min(1, b.doors[i] / q.sec) : 0; ring.visible = k > 0; ring.geometry.setDrawRange(0, Math.ceil(48 * k) * 6); p.mesh.scale.setScalar(k > 0 ? .92 : 1); }); });
  });
  lv.gates.forEach(f => {   // 連鎖門：平常開著，地上有同色的線把同組的門連起來；穿過一扇，其他扇升起來並倒數 15 秒
    const [col, , side] = CHAIN[f.i % 3], font = n => `900 ${n}px "Arial Black", "Microsoft JhengHei", sans-serif`, badge = (c, r, k) => { c.fillStyle = k; c.beginPath(); if (!side) c.arc(128, 128, r, 0, 7); else for (let q = 0; q < side; q++) { const a = (q + .5) * 2 * Math.PI / side, w = r * (side === 4 ? 1.16 : 1.04); c[q ? 'lineTo' : 'moveTo'](128 + w * Math.cos(a), 128 + w * Math.sin(a)); } c.closePath(); c.fill(); };
    const word = (c, t, n, k) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(n); c.fillStyle = k; c.fillText(t, 128, 136); };
    mesh(f.doors.map(d => flat(strip([f.at, d.m], .15, .0036, 0))), new THREE.MeshBasicMaterial({ color: tone(dark) })).receiveShadow = false; mesh(f.doors.map(d => flat(strip([f.at, d.m], .15 - .055 * line, .0046, 0))), new THREE.MeshBasicMaterial({ color: tone(col) })).receiveShadow = false;
    const hub = pad(...f.at, .2, false); hub.mesh.position.z = .0085; paint(hub, c => { badge(c, 108, dark); badge(c, 92, tone(col)); c.lineCap = 'round'; for (const [w, k] of [[34, dark], [17, '#ffffff']]) { c.strokeStyle = k; c.lineWidth = w; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(128 + e * 27, 128, 34, 20, 0, 0, 7); c.stroke(); } } });
    f.doors.forEach((d, j) => {
      const L = LETTERS[j], [a, z] = [d.p[0], d.p[d.p.length - 1]], post = (r, h, c) => [a, z].map(([x, y]) => flat(new THREE.CylinderGeometry(r, r, h, 18).rotateX(Math.PI / 2).translate(x, y, h / 2), null, c)); mesh(post(.078 + .02 * line, TOP + .05, C(dark)), lam(null)); mesh(post(.078, TOP + .06, C(col)), lam(null), G, true);
      let top = null, was = -1; const o = gate(d.p, col, (b, k) => b.gates[f.i].shut[j] ? 0 : 1, g => { top = pad(...d.m, .22, false); G.remove(top.mesh); g.add(top.mesh); top.mesh.position.z = TOP + .03; top.mesh.renderOrder = 7; K.up?.(top.mesh); }, 1);
      const floor = pad(...d.m, .2, false); floor.mesh.position.z = .0095; K.up?.(floor.mesh); paint(floor, c => { badge(c, 112, dark); badge(c, 96, '#ffffff'); badge(c, 82, tone(col)); word(c, L, 118, side === 6 ? '#2a1c00' : '#ffffff'); });
      ups.push((dt, b) => { const q = b?.gates[f.i], shut = !!q?.shut[j], n = shut ? Math.ceil(q.left) : 0, mine = q && q.left > 0 && q.by === j; floor.mesh.visible = !shut; floor.mesh.scale.setScalar(mine ? 1 + .1 * Math.sin(performance.now() / 160) : 1); if (n === was) return; was = n; if (n) paint(top, c => { badge(c, 112, dark); badge(c, 98, tone(col)); badge(c, 78, '#ffffff'); word(c, n, 104, n <= 3 ? '#e0243c' : '#2b2440'); }); });
    });
  });
  if (lv.guards.length) ups.push(makeGuards(lv, G, { theme: K.id, dark, turn: K.turn, head: K.head, outline: K.outline }));
  if (lv.gems.length) {   // 前 3 顆一開始就有；其餘答對後才長出來（大螢幕的地圖沒有球，不顯示）
    const star = (r, d, z) => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .5 : r; s[k ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 1 }).translate(0, 0, z); };
    [...lv.gems, ...lv.more].forEach((q, i) => { const late = i - lv.gems.length; let born = late < 0 ? 1 : 0; const g = new THREE.Group(); mesh([star(.185, .03, .1)], new THREE.MeshBasicMaterial({ color: K.outline ? dark : '#8a5a00' }), g); mesh([flat(star(.135, .05, .12), null, C('#ffcf2e'))], lam(null, { emissive: '#ffb400', emissiveIntensity: .35 }), g); g.position.set(...q, 0); G.add(g); let k = 0;
      ups.push((dt, b, T) => { const out = late < 0 || !!b && b.grown >> late & 1; born = out ? Math.min(1, born + dt * 1.6) : 0; const got = b ? b.gems >> i & 1 : 0, pop = born < 1 ? born * (1 + 2.2 * Math.sin(born * Math.PI)) : 1; k = got ? Math.min(1, k + dt * 2.6) : 0; g.visible = born > 0 && k < 1; g.rotation.z = Math.sin(T * 1.8 + i) * .35 + k * 6 + (1 - born) * 7; g.scale.setScalar((1 + .07 * Math.sin(T * 4 + i * 2)) * (k ? 1 + k * .9 - k * k * 1.8 : 1) * Math.max(.001, pop)); g.position.z = k * .7; }); });
  }
  return { update(dt, b, t) { const T = b ? b.T : t; for (const f of ups) f(dt, b, T); } };
}
