/* 滾球迷宮 — 滾球物理（不碰畫面）。單位：格、秒
   l 樓層（1＝坡道或高架橋上）、h 離下層地面的高度。離開橋面就往下掉，落地後繼續滾。 */
import { Guard, GUARD } from './tm-guard.js?v=tm19';
import { BALL_R, HOLE_R, WALL, PORTAL_R, DECK, SPIN_R, JUMP_R, GEM_R, GEMS, PLATE, MAG_R, segDist } from './tm-levels.js?v=tm19';
export const TUNE = { g: 15, drag: 0.55, bounce: 0.28, max: 5.5, step: 1 / 240, dead: 0.008, cap: 0.36, inn: PORTAL_R + .03, out: PORTAL_R + BALL_R * 2, keep: 0.5,   // inn 球心進到傳送點的深色區域（半徑 PORTAL_R）就會被傳送，多 .03 補上球比地面高造成的視差；out 離開多遠（圓盤邊再加一個球）才能再用；keep 傳送後保留的速度
  slope: 0.055, wind: 0.07, windW: 0.45, push: 1.2, over: 0.45 };   // slope 上坡的阻力（傾斜約 4 度就上得去）、wind 風力（約 4 度的傾斜可以抵消）；push 掉下橋時最慢的水平速度；over 高過這個高度就不會撞到下層的牆
Object.assign(TUNE, { ice: 0.1, sand: 2.6, belt: 0.075, spin: 1.15, mag: 0.12, fly: 0.75, top: 1.1, key: 0.36, lock: 15 });   // ice、sand 冰面與沙地的阻力（一般是 drag）；belt 輸送帶、spin 圓盤、mag 磁鐵的力道；fly 彈跳墊在空中幾秒、top 彈多高；key 球心多近算壓到按鈕；lock 穿過連鎖門的一扇，同組其他扇關幾秒
/* 移動平台在時間 t 的位置與速度：s 平台中心沿中線走了多遠、c 中心點、v 速度；兩端各停一下，中間等速 */
export function plateAt(p, t) { const T = 2 * (p.go + p.wait), k = (t + p.t0) % T, h = PLATE[0], l = p.len - h * 2, v = l / p.go, q = (w, v, o) => { const s = h + l * w; return { s, c: p.at(s, 0), v, ...o }; }; if (k < p.wait) return q(0, 0, { end: 0, left: p.wait - k }); if (k < p.wait + p.go) return q((k - p.wait) / p.go, v); if (k < 2 * p.wait + p.go) return q(1, 0, { end: 1, left: 2 * p.wait + p.go - k }); return q(1 - (k - 2 * p.wait - p.go) / p.go, -v); }
/* 平台的外框（點繞一圈）；more：前後各多出多少 */
export function plateRim(p, s, more = 0) { const [h, w] = [PLATE[0] + more, p.half], o = [], n = 6; for (let i = 0; i <= n; i++) o.push(p.at(s - h + 2 * h * i / n, w)); for (let i = 1; i < n; i++) o.push(p.at(s + h, w - 2 * w * i / n)); for (let i = 0; i <= n; i++) o.push(p.at(s + h - 2 * h * i / n, -w)); for (let i = 1; i < n; i++) o.push(p.at(s - h, -w + 2 * w * i / n)); return o; }
/* 點在平台中線座標的位置：[沿中線 s, 往左偏 v]（從平台中心附近找起） */
function onPlate(p, s, x, y) { let v = 0; for (let i = 0; i < 3; i++) { const c = p.at(s, v), d = p.dir(s), a = p.at(s, v + .01), l = [(a[0] - c[0]) * 100, (a[1] - c[1]) * 100], X = x - c[0], Y = y - c[1], q = d[0] * l[1] - d[1] * l[0]; s += (X * l[1] - Y * l[0]) / q; v += (d[0] * Y - d[1] * X) / q; } return [s, v]; }
export const SENS = { low: 0.7, mid: 1, high: 1.4 };
/* 球的慣性：就像球的質量，同樣的力推得動多少、停得多快都照比例變，最後能滾多快不變。預設是最初版本的九成；教師可再調 ±30% */
export const INERTIA = .9, massOf = p => INERTIA * (1 + (p || 0) / 100);

const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

export class Ball {
  constructor(lv, mass = INERTIA) { this.lv = lv; this.mass = mass; this.ports = lv.portals.flatMap(([a, b], i) => [{ at: a, to: b, i }, { at: b, to: a, i }]); this.T = 0; this.doors = lv.doors.map(() => 0); this.gates = lv.gates.map(g => ({ left: 0, by: -1, shut: g.doors.map(() => false) })); this.guards = lv.guards.map((g, i) => Object.assign(new Guard(lv, g), { id: i })); this.grace = 0; this.gems = this.grown = 0; this.ev = []; this.place(...lv.start); }   // doors 門還會開幾秒；gates 連鎖門每一組：left 還要關幾秒、by 剛穿過哪一扇、shut 哪幾扇關著；guards 方塊守衛；grace 剛重生，幾秒內不會被守衛看到；gems 拿到的星星（位元 0～2 原有的、3～12 答對後長出的）；grown 已經長出哪幾顆（位元 0～9）；ev 這一步發生的事
  place(x, y, l = 0) { this.x = x; this.y = y; this.l = l; this.h = l ? DECK : 0; this.vx = this.vy = this.vh = 0; this.hit = 0; this.acc = 0; this.locked = null; this.ported = null; this.landed = false; this.fly = null; this.plate = -1; this.grace = GUARD.grace; for (const g of this.guards || []) if (Math.hypot(g.x - x, g.y - y) < .9) g.reset(); }
  /* 關著的門（按鈕門、連鎖門）：擋住守衛的視線 */
  shutLines() { const o = [], add = p => { for (let i = 1; i < p.length; i++) o.push([p[i - 1], p[i]]); }; this.lv.doors.forEach((d, i) => { if (!this.doors[i]) add(d.p); }); this.lv.gates.forEach((g, i) => g.doors.forEach((d, k) => { if (this.gates[i].shut[k]) add(d.p); })); return o; }
  /* 連鎖門：這一步穿過哪一扇，同組其他扇就關起來；球還壓在門上的那一扇等球離開再關 */
  chain(h, ox, oy) {
    const side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    this.lv.gates.forEach((g, i) => {
      const s = this.gates[i]; if (s.left > 0) { s.left = Math.max(0, s.left - h); if (!s.left) { s.by = -1; s.shut.fill(false); this.ev.push({ t: 'free', i }); } }
      if (Math.abs(this.x - g.at[0]) > 1.6 || Math.abs(this.y - g.at[1]) > 1.6) { if (s.left) s.shut = s.shut.map((_, k) => k !== s.by); return; }
      g.doors.forEach((d, k) => { if (!s.shut[k]) for (let j = 1; j < d.p.length; j++) { const a = d.p[j - 1], b = d.p[j]; if (side(a, b, ox, oy) * side(a, b, this.x, this.y) <= 0 && side([ox, oy], [this.x, this.y], ...a) * side([ox, oy], [this.x, this.y], ...b) <= 0 && (ox !== this.x || oy !== this.y)) { s.left = TUNE.lock; if (s.by !== k) this.ev.push({ t: 'lock', i, k }); s.by = k; s.shut[k] = false; break; } } });
      if (s.left) g.doors.forEach((d, k) => { if (k !== s.by && !s.shut[k] && this.far(d.p) > BALL_R + WALL / 2 + .02) s.shut[k] = true; });
    });
  }
  /* tx 向右、ty 向上的傾斜（sin 值）；回傳 null｜{ type:'hole'|'void', x, y }；被傳送時 this.ported＝{ from, to, i }；從橋上落地時 this.landed＝true */
  step(dt, tx, ty, sens = 1) {
    const n = Math.hypot(tx, ty); this.hit = 0; this.ported = null; this.landed = false; this.ev = [];
    if (n < TUNE.dead) tx = ty = 0; else { const k = Math.min(n - TUNE.dead, TUNE.cap) / n * TUNE.g * sens; tx *= k; ty *= k; }
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= TUNE.step) { this.acc -= TUNE.step; const f = this.tick(TUNE.step, tx, ty); if (f) return f; }
    return null;
  }
  get falling() { return !this.l && this.h > 0; }
  /* 磁鐵的吸力（加速度）；只在同一段通道裡有效 */
  pull() { for (const m of this.lv.magnets) { const x = m.at[0] - this.x, y = m.at[1] - this.y, r = Math.hypot(x, y); if (r < MAG_R && r > .05 && m.zone.some(p => inside(p, this.x, this.y))) { const k = TUNE.mag * (1 - r / MAG_R) * TUNE.g / r; return [x * k, y * k]; } } return null; }
  /* 這個位置的風（方向與強度） */
  windAt() { if (this.l || this.h) return null; for (const f of this.lv.fans) { const x = this.x - f.at[0], y = this.y - f.at[1], a = x * f.d[0] + y * f.d[1]; if (a > 0 && a < f.len && Math.abs(x * f.d[1] - y * f.d[0]) < TUNE.windW) return f; } return null; }
  /* 撞到一段牆或門就推開並反彈；回傳有沒有碰到 */
  bump(a, b, R) {
    const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((this.x - a[0]) * ex + (this.y - a[1]) * ey) / (ex * ex + ey * ey))), dx = this.x - a[0] - ex * t, dy = this.y - a[1] - ey * t, q = dx * dx + dy * dy;
    if (q >= R * R || q === 0) return false;
    const l = Math.sqrt(q), nx = dx / l, ny = dy / l, vn = this.vx * nx + this.vy * ny;
    this.x += nx * (R - l); this.y += ny * (R - l);
    if (vn < 0) { if (-vn > this.hit) { this.hit = -vn; this.at = { x: this.x - nx * BALL_R, y: this.y - ny * BALL_R, nx, ny }; }   // at：撞到的位置和反彈方向，只給畫面用
      const k = (1 + (vn < -0.6 ? TUNE.bounce : 0)) * vn; this.vx -= k * nx; this.vy -= k * ny; }
    return true;
  }
  far(p) { let m = 1e9; for (let i = 1; i < p.length; i++) m = Math.min(m, segDist(this.x, this.y, p[i - 1], p[i])); return m; }
  tick(h, ax, ay) {
    const lv = this.lv, R = BALL_R + WALL / 2, w = this.windAt(), low = !this.l && !this.h, ox = this.x, oy = this.y; this.T += h; if (this.grace > 0) this.grace -= h; for (const g of this.guards) g.step(h, this);
    for (let i = 0; i < this.doors.length; i++) if (this.doors[i] > 0) { this.doors[i] = Math.max(0, this.doors[i] - h); if (!this.doors[i]) { if (low && this.far(lv.doors[i].p) < R + .02) this.doors[i] = .05; else this.ev.push({ t: 'shut', i }); } }   // 球還在門口就先不關
    if (this.fly) {   // 被彈跳墊彈到空中
      const f = this.fly, k = f.k = Math.min(1, f.k + h / TUNE.fly); this.x = f.x + (f.to[0] - f.x) * k; this.y = f.y + (f.to[1] - f.y) * k; this.h = 4 * TUNE.top * k * (1 - k);
      if (k >= 1) { this.fly = null; this.h = 0; this.vx = f.d[0] * .5; this.vy = f.d[1] * .5; this.landed = true; } return null;
    }
    const gr = low ? lv.ground(this.x, this.y) : null, d = Math.exp(-(gr?.k === 'ice' ? TUNE.ice : gr?.k === 'sand' ? TUNE.sand : TUNE.drag) * h / this.mass);
    if (gr?.k === 'belt') { ax += gr.d[0] * TUNE.belt * TUNE.g; ay += gr.d[1] * TUNE.belt * TUNE.g; }
    if (low) {
      for (const s of lv.spins) { const x = this.x - s.at[0], y = this.y - s.at[1]; if (x * x + y * y < SPIN_R * SPIN_R) { ax -= y * s.w * TUNE.spin; ay += x * s.w * TUNE.spin; } }
      const m = this.pull(); if (m) { ax += m[0]; ay += m[1]; }
    }
    if (w) { ax += w.d[0] * TUNE.wind * TUNE.g; ay += w.d[1] * TUNE.wind * TUNE.g; }
    if (this.l && lv.onRamp(this.x, this.y)) { const s = lv.rampAt(this.x, this.y); ax -= s[1] * TUNE.slope * TUNE.g; ay -= s[2] * TUNE.slope * TUNE.g; }
    this.vx = (this.vx + ax * h / this.mass) * d; this.vy = (this.vy + ay * h / this.mass) * d;
    const s = Math.hypot(this.vx, this.vy); if (s > TUNE.max) { this.vx *= TUNE.max / s; this.vy *= TUNE.max / s; }
    this.x += this.vx * h; this.y += this.vy * h;
    if (this.l || this.h < TUNE.over) for (const [a, b] of lv.segsAt(this.x, this.y, this.l)) this.bump(a, b, R);
    if (low) {
      lv.doors.forEach((q, i) => { if (!this.doors[i]) for (let k = 1; k < q.p.length; k++) this.bump(q.p[k - 1], q.p[k], R); });
      lv.gates.forEach((g, i) => g.doors.forEach((d, j) => { if (this.gates[i].shut[j]) for (let k = 1; k < d.p.length; k++) this.bump(d.p[k - 1], d.p[k], R); }));
      if (lv.gates.length) this.chain(h, ox, oy);
      for (const g of this.guards) if (g.bump(this)) { for (const [a, b] of lv.segsAt(this.x, this.y, 0)) this.bump(a, b, R); g.yield(this); }
      this.plate = -1; if (lv.plates.length && !lv.isFloor(this.x, this.y)) lv.plates.forEach((p, i) => { const q = plateAt(p, this.T); if (Math.hypot(this.x - q.c[0], this.y - q.c[1]) > 1) return; const [s, v] = onPlate(p, q.s, this.x, this.y); if (Math.abs(s - q.s) < PLATE[0] + .04 && Math.abs(v) < p.half) { this.plate = i; if (q.v) { const a = p.at(s, v), b = p.at(s + q.v * h, v); this.x += b[0] - a[0]; this.y += b[1] - a[1]; } } });   // 站在平台上會被帶著走
      lv.doors.forEach((q, i) => q.keys.forEach((k, j) => { if (Math.hypot(this.x - k.at[0], this.y - k.at[1]) < TUNE.key) { if (this.doors[i] < k.sec - .3) this.ev.push({ t: 'key', i, j }); this.doors[i] = k.sec; } }));
      lv.gems.forEach((g, i) => { if (!(this.gems >> i & 1) && Math.hypot(this.x - g[0], this.y - g[1]) < GEM_R) { this.gems |= 1 << i; this.ev.push({ t: 'gem', i }); } });
      if (this.grown) lv.more.forEach((g, i) => { const k = i + GEMS; if (this.grown >> i & 1 && !(this.gems >> k & 1) && Math.hypot(this.x - g[0], this.y - g[1]) < GEM_R) { this.gems |= 1 << k; this.ev.push({ t: 'gem', i: k }); } });
      for (const j of lv.jumps) if (Math.hypot(this.x - j.at[0], this.y - j.at[1]) < JUMP_R) { this.fly = { x: this.x, y: this.y, to: j.to, d: j.d, k: 0 }; this.vx = this.vy = 0; this.ev.push({ t: 'jump', i: j.i, at: j.at }); return null; }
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
    if (this.plate < 0 && !lv.isFloor(this.x, this.y)) return { type: 'void', x: this.x, y: this.y };
    return null;
  }
}
