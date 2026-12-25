/* 滾滾迷宮 — 滾球物理（不碰畫面）。單位：格、秒 */
import { BALL_R, HOLE_R, WALL } from './tm-levels.js?v=tm2';
export const TUNE = { g: 15, drag: 0.55, bounce: 0.28, max: 5.5, step: 1 / 240, dead: 0.008, cap: 0.36 };
export const SENS = { low: 0.7, mid: 1, high: 1.4 };

export class Ball {
  constructor(lv) { this.lv = lv; this.rects = lv.walls.map(k => ({ x: k.x, y: k.y, a: (k.v ? WALL : k.len) / 2, b: (k.v ? k.len : WALL) / 2 })); this.place(...lv.start); }
  place(x, y) { this.x = x; this.y = y; this.vx = this.vy = 0; this.hit = 0; this.acc = 0; }
  /* tx 向右、ty 向上的傾斜（sin 值）；回傳 null｜{ type:'hole'|'void', x, y } */
  step(dt, tx, ty, sens = 1) {
    const n = Math.hypot(tx, ty); this.hit = 0;
    if (n < TUNE.dead) tx = ty = 0; else { const k = Math.min(n - TUNE.dead, TUNE.cap) / n * TUNE.g * sens; tx *= k; ty *= k; }
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= TUNE.step) { this.acc -= TUNE.step; const f = this.tick(TUNE.step, tx, ty); if (f) return f; }
    return null;
  }
  tick(h, ax, ay) {
    const d = Math.exp(-TUNE.drag * h);
    this.vx = (this.vx + ax * h) * d; this.vy = (this.vy + ay * h) * d;
    const s = Math.hypot(this.vx, this.vy); if (s > TUNE.max) { this.vx *= TUNE.max / s; this.vy *= TUNE.max / s; }
    this.x += this.vx * h; this.y += this.vy * h;
    for (const r of this.rects) {
      const dx = this.x - Math.max(r.x - r.a, Math.min(r.x + r.a, this.x)), dy = this.y - Math.max(r.y - r.b, Math.min(r.y + r.b, this.y)), q = dx * dx + dy * dy;
      if (q >= BALL_R * BALL_R || q === 0) continue;
      const l = Math.sqrt(q), nx = dx / l, ny = dy / l, vn = this.vx * nx + this.vy * ny;
      this.x += nx * (BALL_R - l); this.y += ny * (BALL_R - l);
      if (vn < 0) { this.hit = Math.max(this.hit, -vn); const k = (1 + (vn < -0.6 ? TUNE.bounce : 0)) * vn; this.vx -= k * nx; this.vy -= k * ny; }
    }
    for (const [x, y] of this.lv.holes) if (Math.hypot(this.x - x, this.y - y) < HOLE_R - 0.01) return { type: 'hole', x, y };
    if (!this.lv.isFloor(Math.round(this.x), Math.round(this.y))) return { type: 'void', x: this.x, y: this.y };
    return null;
  }
}
