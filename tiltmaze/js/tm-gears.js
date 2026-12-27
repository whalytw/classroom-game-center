/* 滾球迷宮 — 九種機關與星星的畫面（俯視）：按鈕門、旋轉圓盤、彈跳墊、輸送帶、冰面、沙地、移動平台、磁鐵、岔路答題門。
   模型與貼圖全部由程式產生。K：tm-scene.js 提供的共用工具；makeGears 回傳 { update(dt, 球) }，球＝tm-physics 的 Ball（門、平台、星星的狀態） */
import * as THREE from 'three';
import { SPIN_R, JUMP_R, PLATE, MAG_R, WALL } from './tm-levels.js?v=tm10';
import { plateAt } from './tm-physics.js?v=tm10';
export const DOOR_COLORS = [['#ff5f6d', '紅'], ['#2f9bff', '藍'], ['#8a5cf0', '紫']];
export const gateText = (lv, i, side) => (lv.n + i) % 2 === (side === 'cut' ? 0 : 1) ? '甲' : '乙';   // 兩扇答題門的名字
const GATE = { 甲: '#ff8a2b', 乙: '#1fa39a', off: '#8d8a99' }, TOP = .46;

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

  if (lv.ice.length) patch(lv.ice, rep(canvasTex(256, (c, s) => {
    c.fillStyle = tone('#9fdcff'); c.fillRect(0, 0, s, s); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(80,170,235,.22)'; const x = h(i, 1) * s, y = h(i, 2) * s, w = 26 + h(i, 3) * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - w * .5); c.lineTo(x + w * 1.3, y - w * .1); c.lineTo(x + w * .3, y + w * .4); c.fill(); }
    c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = i % 3 ? 5 : 9; const x = h(i, 4) * s, y = h(i, 5) * s, l = 16 + h(i, 6) * 34; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l); c.stroke(); } scribble(c, s, .6);
  })), (x, y) => [x / 1.6, y / 1.6], '#4aa8e0').material.roughness = .12;
  if (lv.sand.length) patch(lv.sand, rep(canvasTex(256, (c, s) => {
    c.fillStyle = tone('#e6bd6e'); c.fillRect(0, 0, s, s); c.lineCap = 'round'; for (let y = 16; y < s; y += 32) { c.strokeStyle = tone('#c9964a'); c.lineWidth = 6; c.beginPath(); for (let x = -8; x <= s + 8; x += 8) c[x < 0 ? 'moveTo' : 'lineTo'](x, y + 7 * Math.sin(x / s * Math.PI * 4 + y)); c.stroke(); }
    for (let i = 0; i < 130; i++) { c.fillStyle = i % 3 ? tone('#b98238') : '#fff2c8'; c.beginPath(); c.arc(h(i, 1) * s, h(i, 2) * s, 1.8 + h(i, 3) * 2.6, 0, 7); c.fill(); } scribble(c, s, .5);
  })), (x, y) => [x / 1.4, y / 1.4], '#a8742c');
  if (lv.belts.length) {
    const tex = rep(canvasTex(128, (c, s) => { c.fillStyle = tone('#59607a'); c.fillRect(0, 0, s, s); c.fillStyle = tone('#474d66'); c.fillRect(0, 0, 10, s); c.strokeStyle = tone('#ffd23f'); c.lineWidth = 17; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(38, 14); c.lineTo(88, 64); c.lineTo(38, 114); c.stroke(); scribble(c, s, .5); }));
    mesh(lv.belts.map(c => flat(new THREE.ShapeGeometry(face(c.poly)).translate(0, 0, .0028), null, C('#59607a'))), lam(null));   // 底色
    patch(lv.belts, tex, null, '#2f3346', c => {   // 箭頭順著通道彎，格子和格子之間接得起來
      const g = new THREE.PlaneGeometry(1, 1, 12, 8), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const a = u.getX(i), b = u.getY(i), [x, y] = c.flow.at(a, b); p.setXYZ(i, x, y, .0035); n.setXYZ(i, 0, 0, 1); u.setXY(i, (c.s + a * c.flow.len) * 2, (b - .5) * 1.12 + .5); } const o = g.toNonIndexed(), w = o.attributes.uv; const q = flat(o); q.setAttribute('uv', w); return q;
    }); ups.push(dt => { tex.offset.x = (tex.offset.x - dt * 1.5) % 1; });
  }
  for (const s of lv.spins) {
    const r = SPIN_R + .02, base = pad(...s.at, r + .035, false), p = pad(...s.at, r, false); base.mesh.position.z = .007; p.mesh.position.z = .009; paint(base, c => disc(c, 127, dark));
    paint(p, c => { disc(c, 126, tone('#ffe9b8')); for (let k = 0; k < 6; k++) { c.fillStyle = tone(k % 2 ? '#ff9f5a' : '#ff6f91'); c.beginPath(); c.moveTo(128, 128); for (let t = 0; t <= 16; t++) { const a = k * Math.PI / 3 + t / 16 * 1.1 * -Math.sign(s.w), q = t / 16 * 124; c.lineTo(128 + q * Math.cos(a), 128 + q * Math.sin(a)); } for (let t = 16; t >= 0; t--) { const a = k * Math.PI / 3 + .52 + t / 16 * 1.1 * -Math.sign(s.w), q = t / 16 * 124; c.lineTo(128 + q * Math.cos(a), 128 + q * Math.sin(a)); } c.fill(); } disc(c, 26, dark); disc(c, 17, tone('#ffffff')); });
    ups.push(dt => { p.mesh.rotation.z += dt * s.w; });
  }
  for (const j of lv.jumps) {   // 彈跳墊：彈簧圓墊加上箭頭；落點畫虛線圈
    const p = pad(...j.at, JUMP_R + .07, true), a = Math.atan2(j.d[1], j.d[0]); p.mesh.rotation.z = a; let t = 9;
    paint(p, c => { disc(c, 126, dark); disc(c, 112, tone('#3ddc84')); disc(c, 84, dark); disc(c, 76, tone('#c9ffdc')); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = dark; c.lineWidth = 20; for (const x of [84, 128]) { c.beginPath(); c.moveTo(x, 86); c.lineTo(x + 42, 128); c.lineTo(x, 170); c.stroke(); } });
    const m = pad(...j.to, .2, false); m.mesh.position.z = .008; paint(m, c => { c.strokeStyle = tone('#1fae62'); c.lineWidth = 15; c.setLineDash([42, 29]); c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.setLineDash([]); });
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
  const gate = (p, color, st, deco) => {
    const g = new THREE.Group(), top = (w, z, c) => flat(strip(p, w, z, -.03), null, c); mesh([flat(ribbon(p, .17, .01, TOP, .02, -.02), null, C(color).multiplyScalar(.72))], lam(map), g, true); mesh([top(.17, TOP + .003, new THREE.Color(1, 1, 1))], ink(), g); const face2 = mesh([top(.17 - .07 * line, TOP + .008, C(color))], lam(map), g); G.add(g); deco?.(g);
    let k = 0; const slot = mesh([flat(strip(p, .17, .0045, -.03))], new THREE.MeshBasicMaterial({ color: tone(color), transparent: true, opacity: .55, depthWrite: false })); slot.receiveShadow = false;
    ups.push((dt, b) => { const to = b ? st(b) : 0; if (k !== to) { k = to > k ? Math.min(1, k + dt * 5) : Math.max(0, k - dt * 5); wake(); } g.position.z = -k * (TOP + .06); g.visible = k < 1; slot.visible = k > 0; }); return { g, face: face2 };
  };
  lv.doors.forEach((d, i) => {
    const [col] = DOOR_COLORS[d.i % 3], mark = r => c => { disc(c, r, dark); disc(c, r - 13, tone(col)); c.fillStyle = '#ffffff'; sign(c, d.i, 128, 128, 58); };
    gate(d.p, col, b => b.doors[i] > 0 ? 1 : 0, g => { const s = pad(...d.m, .15, false); G.remove(s.mesh); g.add(s.mesh); s.mesh.position.z = TOP + .02; s.mesh.renderOrder = 2; paint(s, mark(126)); });
    d.keys.forEach(q => { const p = pad(...q.at, .27, true); paint(p, c => { disc(c, 126, dark); disc(c, 115, '#ffffff'); disc(c, 98, dark); disc(c, 88, tone(col)); c.fillStyle = '#ffffff'; sign(c, d.i, 128, 128, 50); });
      const ring = new THREE.Mesh(new THREE.RingGeometry(.21, .245, 48, 1, Math.PI / 2, -Math.PI * 2), new THREE.MeshBasicMaterial({ color: tone(col), side: THREE.DoubleSide })); ring.position.set(...q.at, .04); ring.renderOrder = 2; G.add(ring);   // 剩餘時間
      ups.push((dt, b) => { const k = b ? Math.min(1, b.doors[i] / q.sec) : 0; ring.visible = k > 0; ring.geometry.setDrawRange(0, Math.ceil(48 * k) * 6); p.mesh.scale.setScalar(k > 0 ? .92 : 1); }); });
  });
  lv.forks.forEach((f, i) => {
    for (const side of ['cut', 'way']) {
      const name = gateText(lv, i, side), col = GATE[name]; let s = null, was = 0; const draw = off => paint(s, c => { disc(c, 126, dark); disc(c, 112, off ? GATE.off : tone(col)); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 150px "Microsoft JhengHei", "Noto Sans TC", sans-serif'; c.fillText(off ? '✕' : name, 128, 138); });
      const o = gate(f[side].p, col, b => b.forks[i] === 1 || (b.forks[i] === 2 && side === 'way') ? 1 : 0, g => { s = pad(...f[side].m, .23, false); G.remove(s.mesh); g.add(s.mesh); s.mesh.position.z = TOP + .03; s.mesh.renderOrder = 7; draw(false); });
      ups.push((dt, b) => { const n = b?.forks[i] || 0; if (n !== was) { was = n; if (n === 2 && side === 'cut') { draw(true); o.face.material.color.set('#8d8a99'); } else { draw(false); o.face.material.color.set('#ffffff'); } } });
    }
    const p = pad(...f.at, .27, false); p.mesh.position.z = .008; paint(p, c => { c.strokeStyle = dark; c.lineWidth = 16; c.setLineDash([46, 24]); c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = dark; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 84px "Microsoft JhengHei", sans-serif'; c.fillText('選門', 128, 134); });
  });
  if (lv.gems.length) {   // 前 3 顆一開始就有；其餘答對後才長出來（大螢幕的地圖沒有球，不顯示）
    const star = (r, d, z) => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .5 : r; s[k ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 1 }).translate(0, 0, z); };
    [...lv.gems, ...lv.more].forEach((q, i) => { const late = i - lv.gems.length; let born = late < 0 ? 1 : 0; const g = new THREE.Group(); mesh([star(.185, .03, .1)], new THREE.MeshBasicMaterial({ color: K.outline ? dark : '#8a5a00' }), g); mesh([flat(star(.135, .05, .12), null, C('#ffcf2e'))], lam(null, { emissive: '#ffb400', emissiveIntensity: .35 }), g); g.position.set(...q, 0); G.add(g); let k = 0;
      ups.push((dt, b, T) => { const out = late < 0 || !!b && b.grown >> late & 1; born = out ? Math.min(1, born + dt * 1.6) : 0; const got = b ? b.gems >> i & 1 : 0, pop = born < 1 ? born * (1 + 2.2 * Math.sin(born * Math.PI)) : 1; k = got ? Math.min(1, k + dt * 2.6) : 0; g.visible = born > 0 && k < 1; g.rotation.z = Math.sin(T * 1.8 + i) * .35 + k * 6 + (1 - born) * 7; g.scale.setScalar((1 + .07 * Math.sin(T * 4 + i * 2)) * (k ? 1 + k * .9 - k * k * 1.8 : 1) * Math.max(.001, pop)); g.position.z = k * .7; }); });
  }
  return { update(dt, b, t) { const T = b ? b.T : t; for (const f of ups) f(dt, b, T); } };
}
