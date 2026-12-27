/* 滾球迷宮 — 方塊守衛（不碰畫面，node 可直接測試）。
   巡邏（綠）→ 前方視野內看到球：立刻停下、冒驚嘆號 1 秒（黃）→ 朝看到球的位置加速直線衝撞（紅）→ 球不在視野：慢慢減速，走回原路線，路上仍會注意球。
   撞到球、撞牆或前面沒路：暈頭轉向（畫面上變半透明），走回原路線之前不會注意到球，球也可以直接穿過牠。單線通道裡守衛擋在前面時，引牠衝過來就能通過，所以不會有過不去的關卡。
   視野被牆和關著的門擋住；看到的範圍（rays）和畫面上標示的完全相同。碰撞用正方形的四邊。守衛不會走進洞、深淵、坡道，也不穿過按鈕門和連鎖門。 */
import { BALL_R, HOLE_R, WALL, GUARD_R, segDist } from './tm-levels.js?v=tm15';
export const GUARD = { see: 5, fov: .3, rays: 17, walk: .55, alert: 1, acc: 6, top: 3.4, slow: 3.2, rest: 3, grace: 1.5, turn: 3.2, knock: 1.35, min: 2.6 };   // see 看幾格遠、fov 視野半角（弧度）、alert 驚嘆號幾秒、acc 衝刺加速、top 最高速、slow 減速、rest 撞到球或牆後站著暈幾秒、grace 球剛重生時幾秒內不會被看到、knock 撞飛的倍率、min 撞飛的最低速度
const R = GUARD_R + WALL / 2 + .02, wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), D = (x, y, a, b) => Math.hypot(x - a, y - b);

export class Guard {
  constructor(lv, spec) {
    this.lv = lv; this.spec = spec; const p = spec.line; this.T = [0]; for (let i = 1; i < p.length; i++) this.T.push(this.T[i - 1] + D(...p[i], ...p[i - 1])); this.len = this.T[p.length - 1];
    this.bars = [...lv.doors.map(d => d.p), ...lv.gates.flatMap(g => g.doors.map(d => d.p))].flatMap(q => q.slice(1).map((b, i) => [q[i], b])); this.rays = new Float32Array(GUARD.rays); this.reset();
  }
  reset() { this.s = this.spec.s0 * this.len; this.way = this.spec.way; const [x, y, a] = this.at(this.s); this.x = x; this.y = y; this.dir = this.way > 0 ? a : wrap(a + Math.PI); this.v = 0; this.mode = 'walk'; this.t = 0; this.tick = 0; this.eye = Math.random() * .03; this.trail = []; this.seen = null; this.calm = 0; this.dizzy = false; this.pace = 0; this.stuck = 0; this.poke = false; }   // pace 走了多遠（給腳步動作用）
  /* 沿路線走 s 的位置和方向 */
  at(s) { const p = this.spec.line, T = this.T; s = Math.max(0, Math.min(this.len, s)); let i = Math.min(p.length - 2, Math.floor(s / this.len * (p.length - 1))); while (i > 0 && T[i] > s) i--; while (i < p.length - 2 && T[i + 1] < s) i++; const k = (s - T[i]) / (T[i + 1] - T[i] || 1), a = p[i], b = p[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])]; }
  /* 畫面標示的顏色：g 綠、y 黃、r 紅、'' 不標示（暈頭轉向中） */
  get hue() { return this.dizzy ? '' : this.mode === 'alert' ? 'y' : this.mode === 'charge' || this.mode === 'slow' ? 'r' : 'g'; }
  /* 往 a 方向最遠看到哪裡 */
  cast(a, max, shut) {
    const dx = Math.cos(a), dy = Math.sin(a), { x, y } = this; let m = max; const hit = ([p, q]) => { const ex = q[0] - p[0], ey = q[1] - p[1], k = dx * ey - dy * ex; if (Math.abs(k) < 1e-9) return; const u = p[0] - x, v = p[1] - y, t = (u * ey - v * ex) / k, w = (u * dy - v * dx) / k; if (t > 0 && t < m && w > -.01 && w < 1.01) m = t; };
    this.lv.sight.forEach(hit); shut.forEach(hit); return m;
  }
  /* 看一眼：更新視野形狀，回傳看不看得到球 */
  look(b) {
    const shut = b.shutLines(), n = GUARD.rays; for (let i = 0; i < n; i++) this.rays[i] = this.cast(this.dir + (i / (n - 1) * 2 - 1) * GUARD.fov, GUARD.see, shut);
    if (b.l || b.h > .3 || b.fly || b.grace > 0 || this.dizzy) return false; const d = D(b.x, b.y, this.x, this.y), a = Math.atan2(b.y - this.y, b.x - this.x); return d < GUARD.see && Math.abs(wrap(a - this.dir)) < GUARD.fov && this.cast(a, d, shut) >= d - 1e-6;
  }
  turnTo(a, rate, h) { const d = wrap(a - this.dir); this.dir = wrap(this.dir + Math.max(-rate * h, Math.min(rate * h, d))); return Math.abs(d); }
  /* 前面有沒有路：洞口、深淵、坡道前煞車 */
  clear(k) { const x = this.x + Math.cos(this.dir) * k, y = this.y + Math.sin(this.dir) * k; return this.lv.isFloor(x, y) && !this.lv.onRamp(x, y) && this.lv.holes.every(q => D(x, y, ...q) > HOLE_R + .04); }
  /* 直線前進 d；碰到牆會貼著牆滑，回傳實際走了多少 */
  move(d) {
    const x0 = this.x, y0 = this.y; this.x += Math.cos(this.dir) * d; this.y += Math.sin(this.dir) * d;
    for (const [a, b] of [...this.lv.segsAt(this.x, this.y, 0), ...this.bars]) { const m = segDist(this.x, this.y, a, b); if (m >= R || m < 1e-6) continue; const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((this.x - a[0]) * ex + (this.y - a[1]) * ey) / (ex * ex + ey * ey || 1))); this.x += (this.x - a[0] - ex * t) / m * (R - m); this.y += (this.y - a[1] - ey * t) / m * (R - m); }
    const go = D(this.x, this.y, x0, y0); this.pace += go; return go;
  }
  crumb() { const l = this.trail[this.trail.length - 1]; if (!l || D(this.x, this.y, ...l) > .12) this.trail.push([this.x, this.y]); }
  step(h, b) {
    this.t += h; this.eye -= h; if (this.calm > 0) this.calm = Math.max(0, this.calm - h); let see = null; if (this.eye <= 0) { this.eye += 1 / 30; see = this.look(b); this.sight = see; if (see) this.seen = [b.x, b.y]; }
    const m = this.mode;
    if ((m === 'walk' || m === 'back') && (see || this.poke)) { this.poke = false; this.mode = 'alert'; this.t = 0; this.v = 0; if (m === 'walk') this.trail = [[this.x, this.y]]; b.ev.push({ t: 'spot', i: this.id }); return; }
    if (m === 'walk') {
      const e = this.way > 0 ? this.len - this.s : this.s; if (e <= 1e-6) this.way *= -1; const a = this.at(this.s)[2], off = this.turnTo(this.way > 0 ? a : a + Math.PI, GUARD.turn, h); this.v = off > .6 ? 0 : Math.min(GUARD.walk, this.v + h * 2); if (!this.v) return;
      const s = Math.max(0, Math.min(this.len, this.s + this.way * this.v * h)); this.pace += Math.abs(s - this.s); this.s = s; [this.x, this.y] = this.at(s);
    } else if (m === 'alert') {
      this.turnTo(Math.atan2(this.seen[1] - this.y, this.seen[0] - this.x), 5, h); if (this.t >= GUARD.alert) { this.mode = 'charge'; this.t = 0; this.run = 0; b.ev.push({ t: 'rush', i: this.id }); }
    } else if (m === 'charge') {
      if (this.t < .12) this.turnTo(Math.atan2(this.seen[1] - this.y, this.seen[0] - this.x), 12, h); this.v = Math.min(GUARD.top, this.v + GUARD.acc * h); const d = this.v * h; if (!this.clear(GUARD_R + .08 + this.v * this.v / 40)) { this.halt(true); return; } const go = this.move(d); this.run += go; this.crumb(); this.stuck = go < d * .35 ? this.stuck + h : 0;
      if (this.stuck > .06) { b.ev.push({ t: 'thud', i: this.id }); this.halt(true); } else if (this.t > .25 && !this.sight) this.mode = 'slow'; else if (this.run > 7) this.mode = 'slow';
    } else if (m === 'slow') {
      this.v = Math.max(0, this.v - GUARD.slow * h); if (this.v > GUARD.walk && this.clear(GUARD_R + .08 + this.v * this.v / 40)) { this.move(this.v * h); this.crumb(); } else { this.mode = 'back'; this.t = 0; }
    } else if (m === 'back') {
      if (this.calm > 0) return; const q = this.trail[this.trail.length - 1]; if (!q) { if (this.dizzy && D(b.x, b.y, this.x, this.y) < .75) return; this.mode = 'walk'; this.dizzy = false; [this.x, this.y] = this.at(this.s); return; } const l = D(this.x, this.y, ...q); if (l < .02) { this.trail.pop(); return; }
      const off = this.turnTo(Math.atan2(q[1] - this.y, q[0] - this.x), GUARD.turn, h); this.v = off > .6 ? 0 : Math.min(GUARD.walk, this.v + h * 2); const d = Math.min(l, this.v * h); this.x += (q[0] - this.x) / l * d; this.y += (q[1] - this.y) / l * d; this.pace += d;
    }
  }
  halt(dizzy = false) { this.v = 0; this.mode = 'back'; this.t = 0; this.stuck = 0; if (dizzy) { this.dizzy = true; this.calm = Math.max(this.calm, GUARD.rest); } }
  /* 正方形的四邊和球：回傳 [法線 x, y, 重疊多少]，沒碰到就是 null */
  touch(b) {
    const c = Math.cos(this.dir), s = Math.sin(this.dir), dx = b.x - this.x, dy = b.y - this.y, u = dx * c + dy * s, v = -dx * s + dy * c, H = GUARD_R; if (Math.abs(u) > H + BALL_R || Math.abs(v) > H + BALL_R) return null;
    let nu, nv, p; if (Math.abs(u) < H && Math.abs(v) < H) { if (H - Math.abs(u) < H - Math.abs(v)) { nu = Math.sign(u) || 1; nv = 0; p = H - Math.abs(u) + BALL_R; } else { nu = 0; nv = Math.sign(v) || 1; p = H - Math.abs(v) + BALL_R; } }
    else { const eu = u - Math.max(-H, Math.min(H, u)), ev = v - Math.max(-H, Math.min(H, v)), l = Math.hypot(eu, ev); if (l >= BALL_R) return null; nu = eu / l; nv = ev / l; p = BALL_R - l; }
    return [nu * c - nv * s, nu * s + nv * c, p];
  }
  /* 撞上球：衝刺時把球撞飛，平常只是推開 */
  bump(b) {
    const q = this.dizzy ? null : this.touch(b); if (!q) return false; const [nx, ny, p] = q, rush = (this.mode === 'charge' || this.mode === 'slow') && this.v > 1; b.x += nx * p; b.y += ny * p;
    const gx = Math.cos(this.dir) * this.v, gy = Math.sin(this.dir) * this.v, vn = (b.vx - gx) * nx + (b.vy - gy) * ny;
    if (rush && nx * gx + ny * gy > 0) { const k = Math.max(GUARD.min, this.v * GUARD.knock), x = nx + gx / this.v * .8, y = ny + gy / this.v * .8, l = Math.hypot(x, y); b.vx = x / l * k; b.vy = y / l * k; b.hit = Math.max(b.hit, this.v); b.ev.push({ t: 'slam', i: this.id }); this.v *= .3; this.mode = 'slow'; this.dizzy = true; this.calm = GUARD.rest; }
    else { if ((this.mode === 'walk' || this.mode === 'back') && !(b.grace > 0) && !b.l) { this.poke = true; this.seen = [b.x, b.y]; }   // 碰到牠也會被發現
      if (vn < 0) { if (-vn > b.hit) b.hit = -vn; b.vx -= vn * 1.25 * nx; b.vy -= vn * 1.25 * ny; } } b.at = { x: b.x - nx * BALL_R, y: b.y - ny * BALL_R, nx, ny }; return true;
  }
  /* 球被夾在守衛和牆中間：守衛讓開，不會把球擠進牆裡 */
  yield(b) { const q = this.dizzy ? null : this.touch(b); if (!q || q[2] < .004) return; this.x -= q[0] * q[2]; this.y -= q[1] * q[2]; if (this.mode === 'walk') { this.v = 0; this.s = this.near(); if (this.t > .5) { this.way *= -1; this.t = 0; } } else if (this.mode !== 'alert') { this.v = 0; if (this.mode !== 'back') this.halt(); } }
  near() { let m = 1e9, s = this.s; for (let q = Math.max(0, this.s - .4); q <= Math.min(this.len, this.s + .4); q += .02) { const [x, y] = this.at(q), d = D(x, y, this.x, this.y); if (d < m) { m = d; s = q; } } return s; }
}
