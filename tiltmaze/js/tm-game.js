/* 滾球迷宮 — 一關的進行：倒數 → 滾球 → 中繼站作答 → 掉落重來 → 到終點。
   （開場導覽在倒數之前，由外面決定要不要播。）
   計時與連線由外面處理；input() 回傳傾斜 { x 向右, y 向上 }（sin 值）。 */
import { Ball, SENS } from './tm-physics.js?v=tm12';
import { REACH, MAX_Q, inPoly } from './tm-levels.js?v=tm12';
import { TOUR, tourAt } from './tm-tour.js?v=tm12';
export { TOUR };
export const WAIT = 15, RESPAWN = 3, GOAL = 0.4;   // 答錯後變灰幾秒、掉落後倒數幾秒、離終點中心多近算到

export class Play {
  /* on：{ station(i), goal(), fall(type), respawn(), count(n, 倒數完顯示的字), bump(v), lit(i), port(i), land() 從橋上或空中落地, key() 踩按鈕, shut() 門關上, jump(), gem(i) 拿到星星, gate(i) 第一次走到岔路, knock(i, side) 撞到答題門, near() 快掉下去了, phew() 救回來了, tour(true／false) 導覽開始／結束 } */
  constructor(view, input, on = {}, fx = null) { Object.assign(this, { view, input, on }); this.phase = 'idle'; this.sens = 'mid'; this.falls = 0; this.lv = null; this.fx = fx; }   // fx：手感特效（tm-fx.js），沒有也能玩
  /* 載入關卡；saved：{ mask 已點亮, at 存檔點（-1 起點） }，重新整理時接著玩 */
  async load(lv, theme, need, saved = {}, at = null) {
    this.endTour(false, true); this.phase = 'load'; this.lv = lv; this.need = need;
    if (!await this.view.setLevel(lv, theme, at)) return false;
    this.ball = new Ball(lv); this.tries = lv.stations.map(() => 0); this.lock = null; this.pop = 1; this.done = lv.stations.map((_, i) => !!((saved.mask || 0) >> i & 1)); this.wait = lv.stations.map(() => 0); this.at = saved.at ?? -1; this.inside = -1; this.told = lv.forks.map(() => false); this.ball.gems = saved.gems || 0; this.ball.grown = this.mask; this.view.live = this.ball;
    this.home(); this.paint(); this.view.showGoal(this.open, true); this.view.setBallAt(this.ball); this.fx?.reset(lv); this.phase = 'ready';
    return true;
  }
  async retheme(theme) { if (this.lv && await this.view.setLevel(this.lv, theme)) { this.view.lockPortal(this.lock); this.view.live = this.ball; this.paint(); this.view.showGoal(this.open, true); this.view.setBallAt(this.ball); this.fx?.reset(this.lv); } }
  get lit() { return this.done.filter(Boolean).length; }
  get mask() { return this.done.reduce((m, d, i) => m | (d ? 1 << i : 0), 0); }
  get open() { return this.lit >= this.need; }
  home() { this.ball.place(...(this.at >= 0 ? this.lv.stations[this.at] : this.lv.start)); this.showLock(); }
  showLock() { const at = this.ball.locked?.at || null; if (at !== this.lock) { this.lock = at; this.view.lockPortal(at); } }
  paint() { this.lv.stations.forEach((_, i) => this.view.station(i, this.done[i] ? 'done' : this.wait[i] > 0 ? 'wait' : 'on', this.wait[i])); }
  gate(b) { const i = this.lv.forks.findIndex((f, k) => !this.told[k] && !b.forks[k] && inPoly(f.poly, b.x, b.y)); if (i < 0) return false; this.told[i] = true; if (!this.on.gate) return false; this.phase = 'gate'; b.vx = b.vy = 0; this.on.gate(i); return true; }
  /* 倒數幾秒後開始；word：倒數完顯示的字 */
  countdown(sec, word = '繼續') { this.word = word; this.phase = 'count'; this.left = sec; this.shown = -1; }
  stop() { this.show?.stop(); this.endTour(false, true); this.phase = 'idle'; }
  /* 開場導覽：鏡頭繞迷宮一圈，sec 秒播完。回傳 true＝播完或按了略過，false＝中途被停掉（比賽結束、換關） */
  tour(sec = TOUR) { this.endTour(false, true); this.phase = 'tour'; this.on.tour?.(true); return new Promise(done => { this.trip = { t: 0, sec, done }; }); }
  skip() { if (this.phase === 'tour') this.endTour(true); }
  /* cut：立刻回到俯視；否則（按略過）用 0.4 秒轉回來，倒數同時開始 */
  endTour(ok, cut = false) {
    const T = this.trip; this.trip = null; if (this.view.setTour) { const v = this.view.tour; if (cut || !v) { this.back = null; if (v) this.view.setTour(null); } else this.back = { ...v, t: 0 }; }
    if (T) { this.phase = 'ready'; this.on.tour?.(false); T.done(ok); }
  }
  /* 作答結果：答對存檔；答錯變灰 15 秒，球可以直接通過 */
  answer(ok) {
    const i = this.asking; if (this.phase !== 'quiz') return; this.asking = -1; this.tries[i]++;
    if (ok) { this.done[i] = true; this.at = i; this.grow(i); this.on.lit?.(i); if (this.open) this.view.showGoal(true); } else this.wait[i] = WAIT;
    this.paint(); this.countdown(1);
  }
  /* 岔路：看完題目繼續；撞門後 ok＝答對（捷徑也開）或答錯（只能走遠路） */
  resume() { if (this.phase === 'gate') this.countdown(1); }
  choose(i, ok) { this.ball.forks[i] = ok ? 1 : 2; if (ok) this.grow(MAX_Q); }
  /* 答對一題，迷宮裡固定的位置就長出一顆星星：第 i 個中繼站是第 i 顆，岔路是最後一顆 */
  grow(i) { if (this.lv.more[i]) this.ball.grown |= 1 << i; }
  update(dt) {
    if (this.phase !== 'play') { this.on.roll?.(0); if (this.phase !== 'load' && this.phase !== 'show') { if (this.phase !== 'fall') this.fx?.calm(); this.fx?.update(dt); } }
    if (this.back) { const B = this.back; B.t += dt; const k = Math.min(1, B.t / .4), e = 1 - k * k * (3 - 2 * k), a = B.ang > Math.PI ? B.ang - Math.PI * 2 : B.ang; if (k < 1) this.view.setTour({ tilt: B.tilt * e, ang: a * e }); else { this.back = null; this.view.setTour(null); } }
    if (!this.lv || this.phase === 'load' || this.phase === 'idle') { this.view.render(dt); return; }
    if (this.phase === 'show') { this.show.update(dt); this.view.render(dt); return; }   // 過關轉場、終點慶祝（tm-show.js）
    const b = this.ball, ox = b.x, oy = b.y; let draw = b;
    if (this.phase !== 'quiz') for (let i = 0; i < this.wait.length; i++) if (this.wait[i] > 0) { this.wait[i] = Math.max(0, this.wait[i] - dt); this.view.station(i, this.wait[i] > 0 ? 'wait' : 'on', this.wait[i]); }
    if (this.phase === 'tour') { const T = this.trip; T.t += dt; if (T.t >= T.sec) this.endTour(true, true); else this.view.setTour(tourAt(T.t / T.sec)); }
    else if (this.phase === 'count') { this.left -= dt; const n = Math.ceil(this.left); if (n !== this.shown) { this.shown = n; this.on.count?.(Math.max(0, n), this.word); } if (this.left <= 0) this.phase = 'play'; }
    else if (this.phase === 'play') {
      const t = this.input(), f = b.step(dt, t.x, t.y, SENS[this.sens] || 1);
      if (b.landed) { this.on.land?.(); this.fx?.puff(b.x, b.y); }
      for (const e of b.ev) { if (e.t === 'knock') { if (!b.forks[e.i]) this.on.knock ? this.on.knock(e.i, e.side) : this.choose(e.i, true); } else this.on[e.t]?.(e.i); }
      if (b.hit > .8) this.on.bump?.(b.hit, b);
      const gr = b.plate >= 0 ? 'plate' : b.l ? 'deck' : this.lv.ground(b.x, b.y)?.k || ''; this.on.roll?.(f || b.falling || b.fly ? 0 : Math.hypot(b.vx, b.vy), gr);   // 球滾動的聲音
      if (!f) { const e = this.fx?.roll(b, dt, gr); if (e) this.on[e]?.(); } this.fx?.update(dt);
      if (b.ported) { const { from, to, i } = b.ported; this.view.burst(from[0], from[1], i, from[2]); this.view.burst(to[0], to[1], i, to[2]); this.pop = 0; this.on.port?.(i); } this.showLock();
      if (f) { this.fx?.fall(f.type === 'hole' ? f.x : b.x, f.type === 'hole' ? f.y : b.y, f.type === 'hole'); this.phase = 'fall'; this.fall = { ...f, t: 0, x0: b.x, y0: b.y, vx: b.vx, vy: b.vy }; this.falls++; this.on.fall?.(f.type); }
      else {
        const i = b.falling ? -1 : this.lv.stations.findIndex(([x, y, l = 0]) => l === b.l && Math.hypot(b.x - x, b.y - y) < REACH);
        // 剛答錯就站在原地時，等它恢復也會再問一次
        if (i >= 0 && !this.done[i] && this.wait[i] <= 0) { this.phase = 'quiz'; this.asking = i; b.vx = b.vy = 0; this.on.station?.(i); }
        else if (!b.l && !b.h && this.told.length && this.gate(b)) { /* 走到岔路，先看題目 */ }
        else if (this.open && !b.l && !b.falling && Math.hypot(b.x - this.lv.goal[0], b.y - this.lv.goal[1]) < GOAL) { this.phase = 'done'; b.vx = b.vy = 0; this.on.goal?.(); }
      }
    } else if (this.phase === 'fall') {
      const F = this.fall; F.t += dt; const k = Math.min(1, F.t / .7), hole = F.type === 'hole';
      draw = { x: hole ? F.x0 + (F.x - F.x0) * Math.min(1, k * 4) : F.x0 + F.vx * F.t * .5, y: hole ? F.y0 + (F.y - F.y0) * Math.min(1, k * 4) : F.y0 + F.vy * F.t * .5, z: k * k * (hole ? 2.2 : 5), s: k >= 1 ? 0 : 1 };
      if (k >= 1) { this.home(); this.on.respawn?.(); this.countdown(RESPAWN); draw = b; }
    }
    if (this.pop < 1) { this.pop = Math.min(1, this.pop + dt * 6); if (draw === b) draw = { x: b.x, y: b.y, h: b.h, l: b.l, s: .3 + .7 * this.pop }; }   // 從傳送點冒出來
    const roll = this.phase === 'play' && !b.ported; this.view.setBallAt(draw, roll ? b.x - ox : 0, roll ? b.y - oy : 0);
    this.view.render(dt);
  }
}
