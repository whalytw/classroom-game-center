/* 滾球迷宮 — 球的手感（只有畫面，不影響物理）：滾過的痕跡、撞牆火花、沙塵與冰屑、快掉洞時的紅圈、落地和掉落的煙。
   痕跡是一條固定長度的帶子、碎片共用一個模型，整套最多多畫 3 次；平板跑不動時（fps < 40）自動減量。 */
import { THREE, Bits, LOOK, TAU, clamp } from './tm-show-kit.js?v=tm18';
import { BALL_R, HOLE_R, segDist } from './tm-levels.js?v=tm18';
const N = 110, GAP = .075, NEAR = .24;   // 痕跡最多幾段、隔多遠一段；離洞口或深淵邊多近開始緊張（格）
/* 撞牆噴出的東西，依球的材質：[形狀, 顏色…] */
const HIT = { metal: ['spark', '#fff3a8', '#ffc83d', '#ff9a2e'], glass: ['spark', '#ffffff', '#bff0ff', '#ffd9f5'], wood: ['ribbon', '#e8b878', '#b9793f', '#f6dcae'], rubber: ['puff', '#ffffff', '#e9e4f2'], soft: ['puff', '#ffffff', '#fff1d6'] };
/* 有自己痕跡的球：[顏色, 幾秒消失, 濃度, 碎片形狀] */
const OWN = { 13: ['#ffd24a', 1, .55, 'spark'], 16: ['#ffffff', 1.4, .5, null], 17: ['#ff7a2b', 1.6, .6, 'spark'], 20: ['rainbow', 1.5, .6, null], 21: ['#a48bff', 1.4, .5, 'star'], 24: ['#ff9ec4', 1.1, .45, 'dot'], 25: ['#ffe14d', .8, .65, 'spark'], 26: ['#d8f6ff', 1.6, .5, 'spark'], 27: ['#ffb3cd', 1.2, .4, 'dot'], 29: ['#ffd23f', 1.1, .45, 'star'] };
const BY = { metal: ['#ffffff', .7, .3], glass: ['#e4fbff', .8, .32], wood: ['#5a3a20', .8, .16], rubber: ['#2f2440', .9, .15], soft: ['#ffffff', .9, .25] };

export class FX {
  constructor(view) { this.view = view; this.on = true; }
  get ballId() { return this.view.ballId || 0; }
  get mat() { return this.view.ballMat || 'metal'; }
  get lite() { return this.view.fps < 40; }
  /* 換關或換主題後重新掛上去 */
  reset(lv) {
    const V = this.view; if (!V.maze) return; this.lv = lv; this.P = []; this.last = null; this.k = 0; this.crit = false; this.said = -9; this.sigh = -9; this.t = 0; this.shake = 0; this.flash = 0; this.look = LOOK[V.themeId] || LOOK.wood;
    this.bits = new Bits(V.kit, this.look, 70); this.bits.m.renderOrder = 8; V.maze.add(this.bits.m);
    const g = new THREE.BufferGeometry(), idx = [], at = c => new THREE.BufferAttribute(new Float32Array(N * 2 * c), c).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx); g.setAttribute('position', at(3)); g.setAttribute('color', at(4)); g.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.trail.frustumCulled = false; this.trail.renderOrder = 1.9; V.maze.add(this.trail);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(HOLE_R * .98, HOLE_R + .15, 48), new THREE.MeshBasicMaterial({ color: '#ff2b3d', transparent: true, opacity: 0, depthWrite: false })); this.ring.visible = false; this.ring.renderOrder = 3; V.maze.add(this.ring);
  }
  /* 離最近的洞口或深淵邊還有多遠：{ d, x, y, hole } */
  edge(b) {
    let m = { d: 9 }; if (b.l || b.h || b.plate >= 0) return m; for (const [x, y] of this.lv.holes) { const d = Math.hypot(b.x - x, b.y - y) - HOLE_R; if (d < m.d) m = { d, x, y, hole: true }; }
    for (const p of this.lv.lips) for (let i = 1; i < p.length; i++) { const d = segDist(b.x, b.y, p[i - 1], p[i]); if (d < m.d) m = { d, hole: false }; } return m;
  }
  /* 正在滾的時候每格呼叫；gr 地面種類。回傳 'near'（快掉下去了）｜'phew'（救回來了）｜null */
  roll(b, dt, gr) {
    if (!this.on || !this.P) return null; const v = Math.hypot(b.vx, b.vy), B = this.bits; let out = null;
    // 痕跡
    const L = this.last, flat = !b.h && !b.l && b.plate < 0 && !b.fly; if (b.ported || !flat) { if (L) { this.P.push(null); this.last = null; } }
    else if (!L || Math.hypot(b.x - L.x, b.y - L.y) > GAP) {
      const dx = L ? b.x - L.x : 0, dy = L ? b.y - L.y : 0, d = Math.hypot(dx, dy) || 1, p = { x: b.x, y: b.y, nx: -dy / d, ny: dx / d, t: this.t, ...this.style(gr) }; this.P.push(p); this.last = p; while (this.P.length > N) this.P.shift();
      if (v > .7 && !this.lite) { if (gr === 'sand') B.add({ kind: 'puff', x: b.x - b.vx / v * .16, y: b.y - b.vy / v * .16, z: .12, vx: -b.vx * .12 + (Math.random() - .5) * .3, vy: -b.vy * .12 + (Math.random() - .5) * .3, size: .05, grow: .16, life: .5, col: '#f1dba6', a: .75 }); else if (gr === 'ice' && Math.random() < .55) B.add({ kind: 'spark', x: b.x, y: b.y, z: .1, vx: (Math.random() - .5) * 1.1, vy: (Math.random() - .5) * 1.1, size: .045, life: .4, col: '#ffffff' }); else { const o = OWN[this.ballId]; if (o?.[3] && Math.random() < .3) B.add({ kind: o[3], x: b.x + (Math.random() - .5) * .2, y: b.y + (Math.random() - .5) * .2, z: .1, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, size: .05, grow: -.05, life: .7, col: o[0] }); } }
    }
    if (b.hit > 1.1 && b.at) this.bang(b);
    // 快掉洞的緊張感：越靠近越紅；真的貼到邊又逃開才算「好險」
    const e = this.edge(b), k = clamp(1 - e.d / NEAR); this.k = k; if (k > 0 && e.hole) { this.ring.position.set(e.x, e.y, .012); } this.isHole = e.hole;
    if (k > .3 && v > .25 && this.t - this.said > 1.6) { this.said = this.t; out = 'near'; } if (k > .7) this.crit = true; else if (this.crit && k < .05) { this.crit = false; if (this.t - this.sigh > 5) { this.sigh = this.t; out = 'phew'; B.add({ kind: 'heart', x: b.x, y: b.y + .3, z: .8, vy: .5, vr: 0, r: 0, size: .13, life: .9, col: '#ff8fb0' }); } } return out;
  }
  style(gr) { if (gr === 'sand') return { c: '#5f3f12', c2: '#fff3c4', w: BALL_R * .8, life: 8, a: .62 }; if (gr === 'ice') return { c: '#ffffff', w: .05, life: 5, a: .95 }; const o = OWN[this.ballId] || BY[this.mat] || BY.metal; return { c: o[0] === 'rainbow' ? `hsl(${Math.round(this.t * 190) % 360}, 95%, 62%)` : o[0], w: BALL_R * .5, life: o[1], a: o[2] }; }
  /* 撞牆：越用力碎片越多；很大力時鏡頭輕輕震一下 */
  bang(b) {
    const [kind, ...cols] = HIT[this.mat] || HIT.metal, { x, y, nx, ny } = b.at, f = clamp((b.hit - 1.1) / 3), n = Math.round((this.lite ? 2 : 4) + f * (this.lite ? 3 : 9)), a0 = Math.atan2(ny, nx), z = kind === 'puff' ? .3 : .45;
    for (let i = 0; i < n; i++) { const a = a0 + (Math.random() - .5) * 2.5, s = (.9 + Math.random() * 1.6) * (1 + f * 1.3) * (kind === 'puff' ? .4 : 1); this.bits.add({ kind, x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3, size: (kind === 'puff' ? .06 : .05) + f * .035, grow: kind === 'puff' ? .22 : -.06, life: .28 + Math.random() * .25, col: cols[i % cols.length], a: kind === 'puff' ? .8 : 1, flip: kind === 'ribbon' ? 9 : 0 }); }
    if (kind !== 'puff' && f > .15) this.bits.add({ kind: 'spark', x, y, z: .5, size: .1 + f * .13, life: .13, vr: 0, col: '#ffffff' }); if (f > .55) this.shake = .16;
  }
  puff(x, y, n = 7, col = '#ffffff', z = .12) { if (!this.on || !this.bits) return; for (let i = 0; i < (this.lite ? n >> 1 : n); i++) { const a = i / n * TAU + Math.random() * .4; this.bits.add({ kind: 'puff', x: x + Math.cos(a) * .12, y: y + Math.sin(a) * .12, z, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 1.1, drag: 4, size: .07, grow: .28, life: .42, col, a: .8 }); } }
  fall(x, y, hole) { this.k = 0; this.crit = false; this.flash = .5; if (hole) { this.ring?.position.set(x, y, .012); this.isHole = true; } this.puff(x, y, 8, this.look.juice, .2); }
  /* 每格都要呼叫（答題、倒數時痕跡也會慢慢消失） */
  update(dt) {
    if (!this.P || !this.on) return; this.t += dt; while (this.P.length && (!this.P[0] || this.t - this.P[0].t > this.P[0].life)) this.P.shift(); if (this.last && !this.P.includes(this.last)) this.last = null;
    const p = this.trail.geometry.attributes.position, c = this.trail.geometry.attributes.color, n = this.P.length, col = this.C || (this.C = new Map()); let near = null;
    if (n || this.drawn) { for (let i = 0; i < n; i++) { const q = this.P[i], r = q || this.P[i - 1] || near; near = r; if (!r) continue; if (!col.has(r.c)) { if (col.size > 400) col.clear(); col.set(r.c, new THREE.Color(r.c)); } const tone = c => { if (!col.has(c)) col.set(c, new THREE.Color(c)); return col.get(c); }, K = [tone(r.c), tone(r.c2 || r.c)], A = this.P[i - 1] || r, Z = this.P[i + 1] || r, tx = Z.x - A.x, ty = Z.y - A.y, tl = Math.hypot(tx, ty), nx = tl > .02 ? -ty / tl : r.nx, ny = tl > .02 ? tx / tl : r.ny, age = (this.t - r.t) / r.life, tip = Math.min(1, (n - i) / 3), al = q && this.P[i + 1] !== null ? r.a * clamp((1 - age) * 1.6) : 0, w = r.w * (r.life > 3 ? 1 : (.35 + .65 * (1 - age))) * tip; for (let s = 0; s < 2; s++) { const j = i * 2 + s, e = s ? w : -w, k = K[s]; p.array[j * 3] = r.x + nx * e; p.array[j * 3 + 1] = r.y + ny * e; p.array[j * 3 + 2] = .03; c.array[j * 4] = k.r; c.array[j * 4 + 1] = k.g; c.array[j * 4 + 2] = k.b; c.array[j * 4 + 3] = al; } } this.trail.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); p.needsUpdate = c.needsUpdate = true; this.drawn = n > 0; }
    this.flash = Math.max(0, this.flash - dt); const o = Math.max(this.k * (.6 + .4 * Math.sin(this.t * 17)), this.flash * 1.6); this.ring.visible = this.isHole && o > .02; this.ring.material.opacity = Math.min(.95, o); this.ring.scale.setScalar(1 + Math.sin(this.t * 17) * .05 * this.k);
    if (this.bits.list.length || this.busy) { this.busy = this.bits.list.length > 0; this.bits.update(dt); } this.shake = Math.max(0, this.shake - dt); this.view.jolt = this.shake ? Math.sin(this.shake * 95) * this.shake * .22 : 0;
  }
  calm() { this.k = 0; this.crit = false; if (this.ring) this.ring.visible = false; }
}
