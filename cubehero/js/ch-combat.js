/* 自動戰鬥：公式照企劃書。純計算，結果用事件交給畫面 */
import { topAt } from './ch-physics.js?v=ch1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const need = l => Math.round(60 + 22 * (l - 1) + 1.6 * (l - 1) ** 2);                    // 升到下一級要的經驗值
export const maxHp = s => 60 + 10 * s.vit + 4 * s.lv;
export const cut = (d, def) => d * 100 / (100 + 4 * def);
export const hitRate = (a, b) => clamp(.85 + .012 * (a - b), .4, .98);
export const hero = () => { const s = { lv: 1, xp: 0, pow: 5, agi: 5, int: 5, vit: 5, atk: 9, bow: 7, def: 2.4, coin: 0 }; s.hp = maxHp(s); return s; };
export const mobs = m => m.mob.map(d => ({ ...d, home: d.x, hp: 24 + 15 * d.lv, max: 24 + 15 * d.lv, atk: 5 + 1.9 * d.lv, def: 1 + .35 * d.lv, agi: 4 + .7 * d.lv, vx: 0, face: 1, wait: Math.random() * 2, cd: 0, mad: false, flash: 0, sx: d.x }));
const NEAR = 1.7, FAR = 6.5;
export class Fight {
  constructor(map, emit) { this.map = map; this.emit = emit; this.reset(); }
  reset() { this.s = hero(); this.m = mobs(this.map); this.cd = 0; this.side = 0; }
  hurt(m, base, stat) { const s = this.s; if (m.hp <= 0) return; if (Math.random() > hitRate(s.agi, m.agi)) return this.emit('miss', m); const d = Math.max(1, Math.round(cut(base * (1 + .04 * stat), m.def) * (.9 + .2 * Math.random()))); m.hp -= d; m.flash = .12; m.mad = true; this.emit('hit', m, d); if (m.hp <= 0) { const e = clamp(m.lv + 1, 2, 5); this.emit('dead', m, e); this.gain(e); } }
  gain(e) { const s = this.s; s.xp += e; while (s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; s.hp = maxHp(s); this.emit('level', s.lv); } }
  tick(p, fight, dt) {
    const s = this.s; this.cd -= dt; let best = null, bd = 99;
    for (const m of this.m) {
      m.flash -= dt; if (m.hp <= 0) continue; const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); m.cd -= dt;
      if (fight && Math.abs(dy) < 3 && d < FAR && d < bd) { best = m; bd = d; }
      if (m.mad && (d > 10 || Math.abs(p.x - m.home) > 14)) m.mad = false;
      /* 平常在家附近閒逛；被打過才追人 */
      let v = 0; if (m.mad) { if (Math.abs(dx) > 1.25) v = Math.sign(dx) * 2.3; m.face = Math.sign(dx) || 1; } else { m.wait -= dt; if (m.wait <= 0) { m.wait = 1.5 + Math.random() * 3; m.go = clamp(m.home + (Math.random() * 2 - 1) * m.r, m.home - m.r, m.home + m.r); m.idle = Math.random() < .35; } if (!m.idle && Math.abs(m.go - m.x) > .1) { v = Math.sign(m.go - m.x) * 1; m.face = Math.sign(v); } }
      const nx = m.x + v * dt, g = this.map.ground.find(g => nx > g[0] + .6 && nx < g[1] - .6 && Math.abs(topAt(g, nx) - m.y) < .3); if (g) { m.x = nx; m.y = topAt(g, nx); m.vx = v; } else { m.vx = 0; m.wait = 0; }
      if (m.mad && d < 1.5 && m.cd <= 0 && s.hp > 0) { m.cd = 1.6; if (Math.random() < hitRate(m.agi, s.agi)) { const h = Math.max(1, Math.round(cut(m.atk, s.def + .6 * s.agi) * (.9 + .2 * Math.random()))); s.hp = Math.max(0, s.hp - h); this.emit('ouch', m, h); if (!s.hp) this.emit('faint'); } else this.emit('dodge', m); }
    }
    this.side = best && bd < FAR ? Math.sign(best.x - p.x) || p.face : 0;
    if (this.side && Math.abs(p.vx) < .5) p.face = this.side;      // 站著打的時候面向怪物
    if (best && this.cd <= 0 && s.hp > 0) { const t = best; if (bd < NEAR) { this.cd = .9; this.emit('sword', t); this.hurt(t, s.atk, s.pow); } else { this.cd = 1.3; this.emit('bow', t, () => this.hurt(t, s.bow, s.pow)); } }
  }
}
