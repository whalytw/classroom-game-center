/* 滾球迷宮 — 滾球物理（不碰畫面）。單位：格、秒
   l 樓層（1＝坡道或高架橋上）、h 離下層地面的高度。離開橋面就往下掉，落地後繼續滾。 */
import { BALL_R, HOLE_R, WALL, PORTAL_R, DECK } from './tm-levels.js?v=tm3';
export const TUNE = { g: 15, drag: 0.55, bounce: 0.28, max: 5.5, step: 1 / 240, dead: 0.008, cap: 0.36, inn: 0.24, out: PORTAL_R + BALL_R * 2, keep: 0.5,   // inn 球心多近會被傳送；out 離開多遠（圓盤邊再加一個球）才能再用；keep 傳送後保留的速度
  slope: 0.055, wind: 0.07, windW: 0.45, push: 1.2, over: 0.45 };   // slope 上坡的阻力（傾斜約 4 度就上得去）、wind 風力（約 4 度的傾斜可以抵消）；push 掉下橋時最慢的水平速度；over 高過這個高度就不會撞到下層的牆
export const SENS = { low: 0.7, mid: 1, high: 1.4 };

export class Ball {
  constructor(lv) { this.lv = lv; this.ports = lv.portals.flatMap(([a, b], i) => [{ at: a, to: b, i }, { at: b, to: a, i }]); this.place(...lv.start); }
  place(x, y, l = 0) { this.x = x; this.y = y; this.l = l; this.h = l ? DECK : 0; this.vx = this.vy = this.vh = 0; this.hit = 0; this.acc = 0; this.locked = null; this.ported = null; this.landed = false; }
  /* tx 向右、ty 向上的傾斜（sin 值）；回傳 null｜{ type:'hole'|'void', x, y }；被傳送時 this.ported＝{ from, to, i }；從橋上落地時 this.landed＝true */
  step(dt, tx, ty, sens = 1) {
    const n = Math.hypot(tx, ty); this.hit = 0; this.ported = null; this.landed = false;
    if (n < TUNE.dead) tx = ty = 0; else { const k = Math.min(n - TUNE.dead, TUNE.cap) / n * TUNE.g * sens; tx *= k; ty *= k; }
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= TUNE.step) { this.acc -= TUNE.step; const f = this.tick(TUNE.step, tx, ty); if (f) return f; }
    return null;
  }
  get falling() { return !this.l && this.h > 0; }
  /* 這個位置的風（方向與強度） */
  windAt() { if (this.l || this.h) return null; for (const f of this.lv.fans) { const x = this.x - f.at[0], y = this.y - f.at[1], a = x * f.d[0] + y * f.d[1]; if (a > 0 && a < f.len && Math.abs(x * f.d[1] - y * f.d[0]) < TUNE.windW) return f; } return null; }
  tick(h, ax, ay) {
    const lv = this.lv, d = Math.exp(-TUNE.drag * h), R = BALL_R + WALL / 2, w = this.windAt();
    if (w) { ax += w.d[0] * TUNE.wind * TUNE.g; ay += w.d[1] * TUNE.wind * TUNE.g; }
    if (this.l && lv.onRamp(this.x, this.y)) { const s = lv.rampAt(this.x, this.y); ax -= s[1] * TUNE.slope * TUNE.g; ay -= s[2] * TUNE.slope * TUNE.g; }
    this.vx = (this.vx + ax * h) * d; this.vy = (this.vy + ay * h) * d;
    const s = Math.hypot(this.vx, this.vy); if (s > TUNE.max) { this.vx *= TUNE.max / s; this.vy *= TUNE.max / s; }
    this.x += this.vx * h; this.y += this.vy * h;
    if (this.l || this.h < TUNE.over) for (const [a, b] of lv.segsAt(this.x, this.y, this.l)) {
      const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((this.x - a[0]) * ex + (this.y - a[1]) * ey) / (ex * ex + ey * ey))), dx = this.x - a[0] - ex * t, dy = this.y - a[1] - ey * t, q = dx * dx + dy * dy;
      if (q >= R * R || q === 0) continue;
      const l = Math.sqrt(q), nx = dx / l, ny = dy / l, vn = this.vx * nx + this.vy * ny;
      this.x += nx * (R - l); this.y += ny * (R - l);
      if (vn < 0) { this.hit = Math.max(this.hit, -vn); const k = (1 + (vn < -0.6 ? TUNE.bounce : 0)) * vn; this.vx -= k * nx; this.vy -= k * ny; }
    }
    if (lv.deck) {
      if (this.l) {
        if (lv.onRamp(this.x, this.y)) this.h = lv.rampAt(this.x, this.y)[0]; else if (lv.onDeck(this.x, this.y)) this.h = DECK;
        else { this.l = 0; this.vh = 0; if (this.h < 0.12) this.h = 0; else { const v = Math.hypot(this.vx, this.vy) || 1, k = Math.max(1, TUNE.push / v); this.vx *= k; this.vy *= k; } }   // 離開橋邊；坡道底端直接接回地面
      } else if (this.h > 0) { this.vh += TUNE.g * h; this.h -= this.vh * h; if (this.h <= 0) { this.h = 0; this.landed = true; this.vx *= 0.6; this.vy *= 0.6; } }
      else if (lv.onRamp(this.x, this.y)) this.l = 1;
    }
    if (this.falling) return null;
    if (this.locked && (this.l !== (this.locked.at[2] || 0) || Math.hypot(this.x - this.locked.at[0], this.y - this.locked.at[1]) >= TUNE.out)) this.locked = null;
    for (const p of this.ports) if (p !== this.locked && this.l === (p.at[2] || 0) && Math.hypot(this.x - p.at[0], this.y - p.at[1]) < TUNE.inn) {
      this.ported = { from: p.at, to: p.to, i: p.i }; [this.x, this.y] = p.to; this.l = p.to[2] || 0; this.h = this.l ? DECK : 0; this.vx *= TUNE.keep; this.vy *= TUNE.keep; this.locked = this.ports.find(q => q.at === p.to); return null;
    }
    if (this.l) return null;
    for (const [x, y] of lv.holes) if (Math.hypot(this.x - x, this.y - y) < HOLE_R - 0.01) return { type: 'hole', x, y };
    if (!lv.isFloor(this.x, this.y)) return { type: 'void', x: this.x, y: this.y };
    return null;
  }
}
