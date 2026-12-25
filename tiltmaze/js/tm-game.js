/* 滾滾迷宮 — 一關的進行：倒數 → 滾球 → 中繼站作答 → 掉落重來 → 到終點。
   計時與連線由外面處理；input() 回傳傾斜 { x 向右, y 向上 }（sin 值）。 */
import { Ball, SENS } from './tm-physics.js?v=tm2';
export const WAIT = 15, RESPAWN = 3, REACH = 0.32;   // 答錯後變灰幾秒、掉落後倒數幾秒、離站中心多近算到

export class Play {
  /* on：{ station(i), goal(), fall(type), respawn(), count(n), bump(v), lit(i) } */
  constructor(view, input, on = {}) { Object.assign(this, { view, input, on }); this.phase = 'idle'; this.sens = 'mid'; this.falls = 0; this.lv = null; }
  /* 載入關卡；saved：{ mask 已點亮, at 存檔點（-1 起點） }，重新整理時接著玩 */
  async load(lv, theme, need, saved = {}) {
    this.phase = 'load'; this.lv = lv; this.need = need;
    if (!await this.view.setLevel(lv, theme)) return false;
    this.ball = new Ball(lv); this.done = lv.stations.map((_, i) => !!((saved.mask || 0) >> i & 1)); this.wait = lv.stations.map(() => 0); this.at = saved.at ?? -1; this.inside = -1;
    this.home(); this.paint(); this.view.showGoal(this.open, true); this.view.setBallAt(this.ball); this.phase = 'ready';
    return true;
  }
  async retheme(theme) { if (this.lv && await this.view.setLevel(this.lv, theme)) { this.paint(); this.view.showGoal(this.open, true); this.view.setBallAt(this.ball); } }
  get lit() { return this.done.filter(Boolean).length; }
  get mask() { return this.done.reduce((m, d, i) => m | (d ? 1 << i : 0), 0); }
  get open() { return this.lit >= this.need; }
  home() { const [x, y] = this.at >= 0 ? this.lv.stations[this.at] : this.lv.start; this.ball.place(x, y); }
  paint() { this.lv.stations.forEach((_, i) => this.view.station(i, this.done[i] ? 'done' : this.wait[i] > 0 ? 'wait' : 'on', this.wait[i])); }
  /* 倒數幾秒後開始滾 */
  countdown(sec) { this.phase = 'count'; this.left = sec; this.shown = -1; }
  stop() { this.phase = 'idle'; }
  /* 作答結果：答對存檔；答錯變灰 15 秒，球可以直接通過 */
  answer(ok) {
    const i = this.asking; if (this.phase !== 'quiz') return; this.asking = -1;
    if (ok) { this.done[i] = true; this.at = i; this.on.lit?.(i); if (this.open) this.view.showGoal(true); } else this.wait[i] = WAIT;
    this.paint(); this.countdown(1);
  }
  update(dt) {
    if (!this.lv || this.phase === 'load' || this.phase === 'idle') { this.view.render(dt); return; }
    const b = this.ball, ox = b.x, oy = b.y; let draw = b;
    if (this.phase !== 'quiz') for (let i = 0; i < this.wait.length; i++) if (this.wait[i] > 0) { this.wait[i] = Math.max(0, this.wait[i] - dt); this.view.station(i, this.wait[i] > 0 ? 'wait' : 'on', this.wait[i]); }
    if (this.phase === 'count') { this.left -= dt; const n = Math.ceil(this.left); if (n !== this.shown) { this.shown = n; this.on.count?.(Math.max(0, n)); } if (this.left <= 0) this.phase = 'play'; }
    else if (this.phase === 'play') {
      const t = this.input(), f = b.step(dt, t.x, t.y, SENS[this.sens] || 1);
      if (b.hit > .8) this.on.bump?.(b.hit);
      if (f) { this.phase = 'fall'; this.fall = { ...f, t: 0, x0: b.x, y0: b.y, vx: b.vx, vy: b.vy }; this.falls++; this.on.fall?.(f.type); }
      else {
        const i = this.lv.stations.findIndex(([x, y]) => Math.hypot(b.x - x, b.y - y) < REACH);
        // 剛答錯就站在原地時，等它恢復也會再問一次
        if (i >= 0 && !this.done[i] && this.wait[i] <= 0) { this.phase = 'quiz'; this.asking = i; b.vx = b.vy = 0; this.on.station?.(i); }
        else if (this.open && Math.hypot(b.x - this.lv.goal[0], b.y - this.lv.goal[1]) < REACH) { this.phase = 'done'; b.vx = b.vy = 0; this.on.goal?.(); }
      }
    } else if (this.phase === 'fall') {
      const F = this.fall; F.t += dt; const k = Math.min(1, F.t / .7), hole = F.type === 'hole';
      draw = { x: hole ? F.x0 + (F.x - F.x0) * Math.min(1, k * 4) : F.x0 + F.vx * F.t * .5, y: hole ? F.y0 + (F.y - F.y0) * Math.min(1, k * 4) : F.y0 + F.vy * F.t * .5, z: k * k * (hole ? 2.2 : 5), s: k >= 1 ? 0 : 1 };
      if (k >= 1) { this.home(); this.on.respawn?.(); this.countdown(RESPAWN); draw = b; }
    }
    this.view.setBallAt(draw, this.phase === 'play' ? b.x - ox : 0, this.phase === 'play' ? b.y - oy : 0);
    this.view.render(dt);
  }
}
