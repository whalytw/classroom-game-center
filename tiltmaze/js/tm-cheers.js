/* 滾球迷宮 — 到終點後等其他同學時的慶祝動畫，10 種，每段 10 秒。
   make(c) → (t, { floor 台面高度, s 進場與退場的大小 }) 每格呼叫；c：S 舞台、C 終點的位置、L 主題配色、once／every／snd */
import { THREE, G3, TAU, clamp, lerp, seg, io, back, hash, pet } from './tm-show-kit.js?v=tm20';
import { ballTexture } from './tm-scene.js?v=tm20';
const { cyl, egg, box, torus, cone, ball, plate } = G3, starPts = (r, n = 5, k = .45) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const pose = (g, x, y, z, s = 1, rz = 0, ry = 0, rx = 0) => { g.rotation.order = 'ZYX'; g.position.set(x, y, z); g.scale.setScalar(Math.max(.001, s)); g.rotation.set(rx, ry, rz); };
const bounce = (t, f = 2.2) => Math.abs(Math.sin(t * f)), ring = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * TAU));
const rolling = (c, k = 1) => c.S.roll(.018 * k, .007 * k);

export const CHEERS = {
  firework: { name: '主題煙火', dark: .62, make(c) {
    const { S, C, L } = c, shots = [[.5, -1.6, .9], [1.5, 1.7, .7], [2.5, -1.2, -1.1], [3.4, 1.4, -1], [4.3, 0, 1.5], [5.2, -2, 0], [6, 2, .1], [6.8, -1.4, 1.2], [7.1, 1.4, 1.2], [7.4, 0, -1.4], [7.7, -2, -.9], [8, 2, -.9], [8.3, 0, 1.3]];
    return (t, { floor }) => {
      shots.forEach(([at, x, y], i) => { const k = seg(t, at - .55, at); if (k > 0 && k < 1) S.bits.add({ x: C.x + x * k, y: C.y + y * k, z: .9 + k, kind: 'dot', col: '#fff3b0', size: .07, life: .28, grow: -.2 }); if (t >= at && c.once('s' + i)) { const X = C.x + x, Y = C.y + y, p = L.pal; S.burst(X, Y, 2, 22, { speed: 3, cols: [p[i % 4], p[(i + 1) % 4]], size: .22, life: 1.5, drag: 2.2, g: .6 }); S.burst(X, Y, 2, 12, { speed: 1.4, kind: i % 2 ? 'star' : 'spark', cols: ['#fff6c8', p[(i + 2) % 4]], size: .19, life: 1.3, drag: 2 }); S.bits.add({ x: X, y: Y, z: 2, kind: 'spark', col: '#ffffff', size: .5, life: .2 }); c.hit = t; c.snd('land', 'fw' + i % 3); } });
      const q = t - (c.hit ?? -9); S.ball(C.x, C.y, floor + (q < .5 ? Math.sin(q / .5 * Math.PI) * .5 : 0)); rolling(c);
    };
  } },
  confetti: { name: '彩帶拉炮', make(c) {
    const { S, C, L } = c, P = [-1, 1].map(s => S.part(p => { p(new THREE.CylinderGeometry(.3, .1, .85, 20).rotateZ(-Math.PI / 2), L.a); for (const x of [-.18, .12]) p(new THREE.CylinderGeometry(.225 + x * .23, .2 + x * .23, .1, 20).rotateZ(-Math.PI / 2), L.c, x, 0, 0, .008); p(cyl(.25, .02).rotateY(Math.PI / 2), L.d, .43, 0, 0, 0); p(ball(.07), L.b, -.5, 0, 0); })), at = [1, 3.2, 5.4, 7.6];
    return (t, { floor, s }) => {
      const n = at.findLastIndex(a => t >= a), q = n < 0 ? 9 : t - at[n], next = at.find(a => a > t), pre = next ? seg(t, next - .5, next) : 0;
      P.forEach((g, i) => { const e = i ? 1 : -1, a = i ? 2.2 : .94, x = C.x + e * 1.9, y = C.y - 1.05, k = .3 * Math.exp(-q * 6); pose(g, x - Math.cos(a) * k, y - Math.sin(a) * k, 1, s * (1 + .15 * pre + Math.sin(t * 40) * .03 * pre), a, -.5); if (n >= 0 && c.once(n + 'c' + i)) { const X = x + Math.cos(a) * .5, Y = y + Math.sin(a) * .5; for (let j = 0; j < 34; j++) { const b = a + (Math.random() - .5) * 1.1, v = 2 + Math.random() * 3.4; S.bits.add({ x: X, y: Y, z: 1.3, vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: 3 + Math.random() * 2.5, g: 3, drag: 1, kind: ['ribbon', 'bit', 'ribbon', 'star'][j % 4], col: L.pal[j % 4], flip: 5 + Math.random() * 6, size: .16, life: 2.2 + Math.random() }); } S.puffs(X, Y, 1.3, 5, { ang: a, spread: 1 }); c.snd('boom', 'pop' + n); } });
      S.ball(C.x + Math.sin(t * 3) * .12, C.y, floor + bounce(t, 4.2) * .4 * s); rolling(c, 1.5);
    };
  } },
  trophy: { name: '冠軍獎盃', make(c) {
    const { S, C, L } = c, rays = S.decal(6, 6, (g, w) => { g.translate(w / 2, w / 2); for (let i = 0; i < 12; i++) { const q = g.createRadialGradient(0, 0, 10, 0, 0, w / 2); q.addColorStop(0, S.col(L.c) + 'ee'); q.addColorStop(1, S.col(L.c) + '00'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, w / 2, i / 12 * TAU, (i + .5) / 12 * TAU); g.fill(); } }), prof = [[.02, 0], [.36, 0], [.36, .12], [.13, .2], [.09, .42], [.2, .52], [.44, .78], [.5, 1.2], [.44, 1.2], [.36, .84], [.02, .66]].map(p => new THREE.Vector2(...p)), gold = '#ffc93c';
    const cup = S.part(p => { p(new THREE.LatheGeometry(prof, 28).rotateX(Math.PI / 2), gold); p(box(.86, .86, .2), L.d, 0, 0, -.1); for (const s of [-1, 1]) p(torus(.22, .05, Math.PI * 1.1, 16).rotateX(Math.PI / 2).rotateY(s * 1.4), gold, s * .5, 0, .92); p(plate(starPts(.2), .05).rotateX(Math.PI / 2), L.a, 0, -.46, .92, .012); }), fans = [-1, 1].map(() => pet(S));
    return (t, { s }) => {
      const up = back(seg(t, .2, 1.1)) * Math.min(1, s), y = C.y - .75, w = Math.sin(t * 2) * .05; rays.position.set(C.x, C.y + .1, .7); rays.rotation.z = t * .5; rays.scale.setScalar(Math.max(.001, seg(t, .7, 1.6) * Math.min(1, s))); pose(cup, C.x, y, .8, up * 1.15, w, 0, -1.05); cup.updateWorldMatrix(true, false); const m = new THREE.Vector3(0, 0, 1.12).applyMatrix4(cup.matrixWorld), k = seg(t, 1.2, 2.1), h = t > 2.1 ? bounce(t - 2.1, 3) * .28 : 0;
      S.ball(lerp(C.x, m.x, io(k)), lerp(C.y - .95, m.y + .12 + h * .6, io(k)) + Math.sin(k * Math.PI) * .5, lerp(1, m.z - .1, io(k)) + h); rolling(c);
      fans.forEach((f, i) => { const e = i ? 1 : -1; pose(f, C.x + e * 1.65, C.y - .55 + bounce(t + i * .4, 5) * .22, 1 + bounce(t + i * .4, 5) * .3, s * 1.35, Math.sin(t * 5 + i) * .2); });
      if (k === 1 && c.once('ta')) { S.burst(m.x, m.y, 2, 24, { kind: 'star', speed: 2.6 }); c.snd('open'); } if (t > 2 && t < 9 && c.every(.16)) S.bits.add({ x: C.x + (Math.random() - .5) * 2.2, y: C.y + (Math.random() - .3) * 2, z: 2, kind: 'spark', col: '#fff6c8', size: .16, life: .5, vr: 3 }); if (t > 2.4 && t < 9 && c.every(.12)) S.bits.add({ x: C.x + (Math.random() - .5) * 6, y: C.y + 2.4, z: 1.6, vy: -1.3, col: L.pal[Math.random() * 4 | 0], flip: 4, size: .12, life: 3 });
    };
  }, stand: false },
  dance: { name: '吉祥物圓圈舞', make(c) {
    const { S, C, L } = c, N = 8, P = ring(N, () => pet(S)); let turn = 0;
    return (t, { floor, s, dt }) => {
      const beat = t * 4.4, w = Math.sin(t * .63 * Math.PI) * 1.4; turn += w * dt; const r = 1.55 + Math.sin(beat / 2) * .16;
      P.forEach((g, i) => { const a = i / N * TAU + turn, k = back(seg(t, .1 + i * .08, .6 + i * .08)) * Math.min(1, s), h = bounce(beat / 2 + (i % 2) * 1.57, 1); pose(g, C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * .95, .85 + h * .5, k * (1.1 + h * .12), Math.sin(beat + i * 1.57) * .28 + (t > 5 && t < 5.8 ? io(seg(t, 5, 5.8)) * TAU : 0) + (t > 8 && t < 8.8 ? io(seg(t, 8, 8.8)) * -TAU : 0)); });
      S.ball(C.x, C.y, floor + bounce(beat / 2, 1) * .45); rolling(c, 2); if (t > .8 && t < 9.2 && c.every(.36)) { const a = Math.random() * TAU; S.bits.add({ x: C.x + Math.cos(a) * 2.1, y: C.y + Math.sin(a) * 2, z: 1.4, vy: .8, kind: Math.random() < .5 ? 'heart' : 'bit', col: L.pal[Math.random() * 4 | 0], size: .15, life: 1.3, vr: 1, r: 0 }); } if (t > 5.8 && c.once('b')) S.burst(C.x, C.y, 1.4, 20, { speed: 3 });
    };
  } },
  balloons: { name: '氣球升空', make(c) {
    const { S, C, L } = c, col = [L.a, L.b, L.c, L.pal[0], L.pal[2]], one = k => S.part(p => { p(egg(.36, .42, .4, 20), k); p(cone(.07, .1, 8).rotateX(Math.PI / 2), k, 0, -.45, 0); p(egg(.06, .1, .02, 8), '#ffffff', -.13, .15, .36, 0); p(box(.016, .75, .016), L.d, 0, -.85, 0, 0); }), B = ring(11, i => one(col[i % 5])), mine = one(L.a);
    return (t, { floor, s }) => {
      B.forEach((g, i) => { const T = .5 + i * .62, k = (t - T) / 3.4, x = C.x + (hash(i) - .5) * 5, y = C.y + (hash(i, 7) - .5) * 2.4; g.visible = k > 0 && k < 1; if (g.visible) pose(g, x + Math.sin(t * 2 + i) * .15, y + k * 1.2, .7 + k * k * 7, Math.min(1, k * 5) * (.75 + hash(i, 3) * .4), Math.sin(t * 2.4 + i) * .18); });
      const up = io(seg(t, 1.2, 5.2)), pop = t > 6.2, X = C.x + Math.sin(t * 1.4) * .5 * up, Y = C.y + up * .15, f = seg(t, 6.2, 6.9), z = floor + up * 2.9 + Math.sin(t * 3) * .1 * up; mine.visible = !pop && t > .2; pose(mine, X, Y + 1.12, z + .25, back(seg(t, .3, 1.1)) * Math.min(1, s), Math.sin(t * 2) * .1); if (pop && c.once('pop')) { S.burst(X, Y + 1.12, z + .3, 26, { speed: 3.4, size: .16 }); c.snd('pop'); }
      const X2 = C.x + Math.sin(6.2 * 1.4) * .5; if (!pop) S.ball(X, Y, z); else S.ball(lerp(X2, C.x, f), lerp(C.y + .15, C.y, f), f < 1 ? lerp(floor + 2.9, floor, f * f) : floor + bounce(t - 6.9, 5) * .8 * Math.exp(-(t - 6.9) * 1.6)); rolling(c); if (f === 1 && c.once('land')) S.puffs(C.x, C.y, 1, 12, { speed: 1.8 });
    };
  } },
  cake: { name: '慶功大蛋糕', make(c) {
    const { S, C, L } = c, cake = S.part(p => { p(cyl(1.25, .1, 40), '#ffffff', 0, 0, -.05); p(cyl(1.05, .42, 40), L.a, 0, 0, .2); p(cyl(.72, .4, 34), L.c, 0, 0, .6); p(cyl(.42, .36, 28), L.b, 0, 0, .96); ring(14, (_, a) => p(ball(.1, 10), '#ffffff', Math.cos(a) * 1.02, Math.sin(a) * 1.02, .4, .012)); ring(10, (i, a) => p(ball(.09, 10), L.pal[i % 4], Math.cos(a) * .7, Math.sin(a) * .7, .8, .012)); ring(7, (_, a) => p(ball(.07, 8), '#ffffff', Math.cos(a) * .4, Math.sin(a) * .4, 1.14, .01)); }), can = [-1, -.5, 0, .5, 1].map((u, i) => S.part(p => { p(cyl(.05, .36, 10), i % 2 ? L.b : L.pal[0], 0, 0, .18); p(torus(.05, .015), '#ffffff', 0, 0, .2, 0); })), fl = can.map(() => S.part((p, glow) => { glow(egg(.07, .07, .13, 10), '#ff9a3d'); glow(egg(.04, .04, .08, 8), '#fff2a0', 0, -.04, .02); })), put = u => [Math.sin(u * 1.25) * .87, -Math.cos(u * 1.25) * .87, .42];
    return (t, { s }) => {
      const up = back(seg(t, .1, .9)) * Math.min(1, s), sq = 1 + Math.sin(t * 5) * .015, jump = t > 6.6; pose(cake, C.x, C.y - .45, .75, up * 1.05, Math.sin(t * .8) * .06, 0, -.75); cake.scale.z *= sq; cake.updateWorldMatrix(true, false);
      can.forEach((g, i) => { const u = [-1, -.5, 0, .5, 1][i], m = new THREE.Vector3(...put(u)).applyMatrix4(cake.matrixWorld), k = back(seg(t, .9 + i * .12, 1.3 + i * .12)) * Math.min(1, s); pose(g, m.x, m.y, m.z, k, 0, 0, -.75); const on = t > 1.8 + i * .4 && t < 5.7 + i * .06, F = fl[i]; F.visible = on; if (on) { const w = new THREE.Vector3(put(u)[0], put(u)[1], .9).applyMatrix4(cake.matrixWorld); pose(F, w.x, w.y, w.z, 1 + Math.sin(t * 22 + i * 2) * .15, 0, Math.sin(t * 13 + i) * .15, -.75); if (c.once('f' + i)) c.snd('tick', 'f' + i); } else if (t >= 5.7 + i * .06 && c.once('o' + i)) S.puffs(m.x, m.y + .4, m.z + .4, 4, { speed: .5, up: 1 }); });
      const top = new THREE.Vector3(0, 0, 1.14).applyMatrix4(cake.matrixWorld), a = t - 6.6, h = jump ? Math.abs(Math.sin(a * 2.6)) * 1.6 * Math.exp(-a * .55) : 0; if (jump && c.once('pop')) { S.burst(top.x, top.y, top.z + .3, 34, { speed: 3.2, up: 3, g: 2.4, life: 1.8 }); S.burst(top.x, top.y, top.z + .3, 12, { kind: 'star', speed: 2 }); c.snd('boing'); } const dip = io(seg(t, 5.9, 6.5)) * (jump ? 0 : 1); S.ball(top.x, top.y + h * .55 - dip * .1, top.z - .06 + h - dip * .2, Math.min(1, up)); rolling(c, jump ? 2 : .5);
    };
  }, stand: false },
  flowers: { name: '花圈綻放', make(c) {
    const { S, C, L } = c, make = (a, m, n, R) => S.part(p => { ring(n, (_, q) => p(egg(R * .52, R * .36, .05, 10).rotateZ(q), a, Math.cos(q) * R * .56, Math.sin(q) * R * .56, 0, .02)); p(ball(R * .32, 12), m, 0, 0, .05, .014); }), rows = [[7, 1.08, 6, .32], [11, 1.68, 5, .3], [15, 2.28, 7, .3]].map(([n, r, q, R], j) => ring(n, (i, a) => ({ g: make(L.pal[(i + j) % 4], (i + j) % 4 === 2 ? L.a : L.c, q, R), a, r })));
    return (t, { floor, s }) => {
      rows.forEach((row, j) => row.forEach((f, i) => { const T = .6 + j * .75 + i * .07, k = back(seg(t, T, T + .5)) * (1 - io(seg(t, 8.6 + (2 - j) * .2, 9.2 + (2 - j) * .2))), a = f.a + t * (j % 2 ? -.22 : .22); pose(f.g, C.x + Math.cos(a) * f.r, C.y + Math.sin(a) * f.r * .86, .8 + j * .04 + Math.sin(t * 3 + i) * .05, k * (1 + .14 * Math.sin(t * 4.4 - j * 1.1)), t * (i % 2 ? .8 : -.8)); if (t > T + .1 && t < T + 1 && c.once(j + 'f' + i) && i % 2) S.bits.add({ x: f.g.position.x, y: f.g.position.y, z: 1.2, kind: 'spark', col: '#fff6c8', size: .2, life: .35 }); }));
      S.ball(C.x, C.y, floor + bounce(t, 3) * .35 * s); rolling(c); if (t > 3 && t < 9 && c.every(.1)) { const a = Math.random() * TAU; S.bits.add({ x: C.x + Math.cos(a) * .7, y: C.y + Math.sin(a) * .7, z: 1.1, vx: Math.cos(a) * .9, vy: Math.sin(a) * .9, vz: .4, size: .11, life: 1.9, flip: 3, col: L.pal[Math.random() * 4 | 0] }); }
    };
  } },
  parade: { name: '球球大遊行', make(c) {
    const { S, C, L } = c, N = 9, pick = [...Array(20).keys()].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, N).map(p => p[1]), geo = new THREE.SphereGeometry(.34, 24, 16), B = pick.map(i => { const m = new THREE.Mesh(geo, S.kit.lam(null, { vertexColors: false })); S.root.add(m); ballTexture(i).then(t => { if (t) { m.material.map = t; m.material.needsUpdate = true; } }); return m; }), hats = B.map((_, i) => S.part(p => { p(cone(.17, .38, 14), L.pal[i % 4]); p(ball(.065, 8), L.c, 0, 0, .21, .01); })), path = u => ({ x: C.x + Math.sin(u) * 2.5, y: C.y + Math.sin(u * 2) * 1.2 }), prev = B.map(() => null);
    return (t, { s }) => {
      const u = t * .86 + .4, go = (m, k, w, i) => { const p = path(w), q = path(w + .02), a = Math.atan2(q.y - p.y, q.x - p.x), h = bounce(t * 1.4 + i * .5, 4) * .22; return { ...p, a, h }; };
      const me = go(null, 1, u, 0); S.ball(me.x, me.y, .8 + me.h, s * 1.9); S.roll(Math.cos(me.a) * .05, Math.sin(me.a) * .05);
      B.forEach((m, i) => { const q = go(m, 1, u - .44 * (i + 1), i + 1), k = Math.max(.001, back(seg(t, i * .12, .5 + i * .12)) * Math.min(1, s)); m.position.set(q.x, q.y, 1 + q.h); m.scale.setScalar(k); if (prev[i]) { const d = Math.hypot(q.x - prev[i].x, q.y - prev[i].y); if (d > 1e-4) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-(q.y - prev[i].y) / d, (q.x - prev[i].x) / d, 0), d / .34)); } prev[i] = q; pose(hats[i], q.x, q.y + .17, 1.42 + q.h, k, Math.sin(t * 6 + i) * .2, 0, -.7); });
      if (c.every(.11)) S.bits.add({ x: me.x, y: me.y, z: .8, col: L.pal[Math.random() * 4 | 0], kind: Math.random() < .4 ? 'star' : 'bit', size: .13, life: 1.2, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6 });
    };
  }, stand: false },
  fountain: { name: '水舞噴泉', make(c) {
    const { S, C, L } = c, N = 8, pool = S.part(p => { p(cyl(1.95, .1, 48), L.juice, 0, 0, 0, 0); p(torus(1.95, .11, TAU, 48), L.a, 0, 0, .04); p(torus(.62, .08, TAU, 32), L.b, 0, 0, .06); ring(N, (_, a) => p(cyl(.1, .16, 12), L.c, Math.cos(a) * 1.35, Math.sin(a) * 1.35, .08)); }), jet = (x, y, h, vx = 0, vy = 0) => S.bits.add({ x, y, z: .9, vx: vx + (Math.random() - .5) * .3, vy: vy + (Math.random() - .5) * .3, vz: h, g: 6, kind: Math.random() < .12 ? 'bit' : 'dot', col: Math.random() < .35 ? '#ffffff' : Math.random() < .3 ? L.pal[Math.random() * 4 | 0] : L.juice, size: .13, life: h / 3 + .1 }); let acc = 0;
    return (t, { s, dt }) => {
      pose(pool, C.x, C.y, .72 * Math.min(1, s), s, 0); const act = t > .7 && t < 9.1, H = 3.2 + 1.7 * Math.sin(t * 2.1); acc += dt * 60;
      while (acc > 1) { acc--; if (!act) continue; jet(C.x, C.y, 3.4 + Math.sin(t * 2.1) * 1.4); for (let j = 0; j < 2; j++) { const i = t < 3.4 ? (t * 6 + j * 4 | 0) % N : Math.random() * N | 0, a = i / N * TAU + (t > 6.2 ? 0 : 0), x = C.x + Math.cos(a) * 1.35, y = C.y + Math.sin(a) * 1.35, w = t < 3.4 ? 0 : t < 6.2 ? -1.3 : 1.1 * Math.sin(t * 4); jet(x, y, t < 3.4 ? 3.6 : 3 + Math.sin(t * 5 + i) * 1.1, Math.cos(a + (t > 6.2 ? 1.57 : 0)) * w, Math.sin(a + (t > 6.2 ? 1.57 : 0)) * w); } }
      const z = act ? .8 + seg(t, .7, 1.4) * (1 - seg(t, 8.6, 9.1)) * (H * .28 + Math.sin(t * 9) * .06) : .8 * Math.min(1, s); S.ball(C.x + Math.sin(t * 7) * .04, C.y, z); rolling(c, 1.6); if (act) c.snd('port', 'jet');
    };
  }, stand: false },
  rainbow: { name: '彩虹滑梯', make(c) {
    const { S, C, L } = c, cols = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'], y0 = C.y - 1.15, bands = cols.map((k, i) => { const g = new THREE.RingGeometry(1.95 - i * .13 - .13, 1.95 - i * .13, 48, 1, 0, Math.PI), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: S.col(k) })); m.position.set(C.x, y0, 1.12); S.root.add(m); return m; }), edge = [2, 1.17].map(r => { const m = new THREE.Mesh(new THREE.RingGeometry(r - .03, r, 48, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: S.kit.outline ? S.kit.ink0 : '#ffffff' })); m.position.set(C.x, y0, 1.125); S.root.add(m); return m; }), cloud = [-1, 1].map(e => S.part(p => { for (const [x, y, r] of [[-.4, 0, .26], [0, .1, .36], [.4, .02, .28], [.1, -.14, .3], [-.2, -.14, .28]]) p(egg(r, r * .85, .22, 14), '#ffffff', x, y, 0); })), pot = pet(S);
    return (t, { s }) => {
      const k = io(seg(t, .3, 1.6)), n = Math.round(48 * k) * 6, off = seg(t, 9.3, 9.9); [...bands, ...edge].forEach(m => { m.geometry.setDrawRange((48 * 6) - n, n); m.scale.setScalar(Math.max(.001, 1 - io(off))); }); cloud.forEach((g, i) => pose(g, C.x + (i ? 1 : -1) * 1.56, y0, 1.35, back(seg(t, i ? 1.3 : 0, i ? 1.8 : .5)) * Math.min(1, s) * (1 + Math.sin(t * 3 + i) * .03)));
      const lap = seg(t, 2.2, 4.4) - seg(t, 5.2, 7.4), a = Math.PI * (1 - io(clamp(lap))), run = t > 2.2 && t < 7.4, e = run ? 0 : bounce(t, 4) * .35, R = 2.2, x0 = C.x + Math.cos(a) * R, yy = y0 + Math.sin(a) * R; const first = io(seg(t, .8, 1.5)), out = io(seg(t, 8, 8.7)); S.ball(lerp(lerp(C.x, x0, first), C.x, out), lerp(lerp(C.y - .6, yy + .1, first), C.y - .55, out) + e * .6, 1.3 + e + Math.sin(first * Math.PI) * .6 + Math.sin(out * Math.PI) * 1.2); S.roll(run ? (t < 5 ? .07 : -.07) : .01, 0);
      if (run && c.every(.06)) S.bits.add({ x: x0, y: yy, z: 1.4, kind: 'spark', col: cols[Math.random() * 6 | 0], size: .14, life: .7, vy: -.4 }); pose(pot, C.x, y0 + .35 + bounce(t, 4.4) * .2, 1.25, s * 1.35, Math.sin(t * 4.4) * .16); if (t > 4.4 && c.once('a') || t > 7.4 && c.once('b')) { S.burst(x0, yy, 1.6, 18, { kind: 'star', speed: 2.4 }); c.snd('gem', t > 7 ? 'g2' : 'g1'); }
    };
  }, stand: false }
};
