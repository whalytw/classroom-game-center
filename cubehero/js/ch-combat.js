/* 自動戰鬥、能力與經驗值：公式照企劃書。純計算，結果用事件交給畫面。
   3 人同圖時只有一台平板（host）決定怪物怎麼走、扣多少體力；其他平板照收到的位置移動，把自己打出的傷害回報過去 */
import { topAt } from './ch-physics.js?v=ch3';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const need = l => Math.round(60 + 22 * (l - 1) + 1.6 * (l - 1) ** 2);                    // 升到下一級要的經驗值
export const maxHp = s => 60 + 10 * s.vit + 4 * s.lv;
export const cut = (d, def) => d * 100 / (100 + 4 * def);
export const hitRate = (a, b) => clamp(.85 + .012 * (a - b), .4, .98);
export const costOf = n => Math.round(20 + 4 * n + .25 * n * n);                                // 同一屬性第 n 次加點（從 0 起算）
export const quizXp = h => Math.round([20, 40, 70][h.unit - 1] * (h.sky ? 1.5 : h.high ? 1.3 : 1));
export const STATS = [['pow', '力量', '近戰與遠程武器的攻擊力'], ['agi', '敏捷', '防禦力、命中率、閃躲'], ['int', '智慧', '魔法攻擊力（之後有魔法武器才有作用）'], ['vit', '體質', '最大體力']];
/* xp 這一級累積的經驗、free 可用來換能力的經驗、n 各屬性用經驗換過幾次、fruit 能力果實 */
export const hero = () => { const s = { lv: 1, xp: 0, free: 0, pow: 5, agi: 5, int: 5, vit: 5, n: { pow: 0, agi: 0, int: 0, vit: 0 }, fruit: 0, coin: 0 }; s.hp = maxHp(s); return s; };
export const gear = s => ({ atk: 8 + s.lv, bow: 6 + s.lv, def: 2 + .4 * s.lv });                // 商店開放前，武器和防具跟著等級變強
export const wide = m => .53 + .032 * m.lv;                                                      // 史萊姆的半寬
export const gapOf = m => .68 + wide(m);                                                          // 主角和怪物中心至少隔這麼遠，畫面才不會疊在一起
export const mobs = m => m.mob.map((d, i) => ({ ...d, i, home: d.x, hp: 24 + 15 * d.lv, max: 24 + 15 * d.lv, atk: 5 + 1.9 * d.lv, def: 1 + .35 * d.lv, agi: 4 + .7 * d.lv, vx: 0, z: 0, tg: 0, left: 0, face: 1, wait: Math.random() * 2, cd: 0, mad: false, flash: 0 }));
const FAR = 6.5;
export class Fight {
  /* me 我是這張圖的第幾個位子、mates 同伴 [{ id, x, y, off 不會被攻擊 }]、dealt 我對每隻怪物造成的傷害、calm 我正在答題或開選單、lazy 太久沒答題 */
  constructor(emit) { this.emit = emit; this.s = hero(); this.m = []; this.cd = 0; this.side = 0; this.host = true; this.me = 0; this.mates = []; this.dealt = {}; this.calm = false; this.lazy = false; }
  enter(map, list) { this.map = map; this.m = list || mobs(map); this.cd = 0; this.side = 0; this.mates = []; this.dealt = {}; }
  hurt(m, base, stat) { const s = this.s; if (m.hp <= 0) return; if (Math.random() > hitRate(s.agi, m.agi)) return this.emit('miss', m); const d = Math.max(1, Math.round(cut(base * (1 + .04 * stat), m.def) * (.9 + .2 * Math.random()))); this.dealt[m.i] = (this.dealt[m.i] || 0) + d; m.flash = .12; this.emit('hit', m, d); if (this.host) this.apply(m, d, this.me); else this.emit('deal'); }
  apply(m, d, by) { if (m.hp <= 0) return; m.hp -= d; m.mad = true; m.tg = by; if (m.hp <= 0) this.kill(m); }
  /* 有出力的人都拿得到經驗值和金幣 */
  kill(m) { m.hp = 0; m.mad = false; const mine = this.dealt[m.i] > 0, e = mine ? this.lazy ? 1 : clamp(m.lv + 1, 2, 5) : 0; if (mine) this.s.coin += m.lv; this.emit('dead', m, e); if (mine) this.gain(e); }
  /* 怪物不再追我 */
  forget() { if (this.host) for (const m of this.m) if (m.tg === this.me) m.mad = false; }
  gain(e) { const s = this.s; s.xp += e; s.free += e; while (s.xp >= need(s.lv) && s.lv < 50) { s.xp -= need(s.lv); s.lv++; s.hp = maxHp(s); this.emit('level', s.lv); } }
  /* 用可用經驗或能力果實加 1 點 */
  buy(k, fruit) { const s = this.s, c = costOf(s.n[k]); if (fruit ? s.fruit < 1 : s.free < c) return false; if (fruit) s.fruit--; else { s.free -= c; s.n[k]++; } s[k]++; if (k === 'vit') s.hp = Math.min(maxHp(s), s.hp + 10); return true; }
  /* 怪物移到 nx：不離開腳下的平地或斜坡；走不過去就回傳 false */
  move(m, nx) { const g = this.map.ground.find(g => nx > g[0] + .6 && nx < g[1] - .6 && Math.abs(topAt(g, nx) - m.y) < .3); if (!g) return false; m.x = nx; m.y = topAt(g, nx); return true; }
  /* 怪物自己的動作：平常在家附近閒逛；被打過才追人，追到剛好碰得到的距離就停 */
  think(m, p, dt) {
    const near = [p, ...this.mates]; let v = 0, t = null; if (m.mad) { t = m.tg === this.me ? p : this.mates.find(a => a.id === m.tg); if (!t || t.off || Math.hypot(t.x - m.x, t.y - m.y) > 10 || Math.abs(t.x - m.home) > 14) m.mad = false; }
    if (m.mad) { const dx = t.x - m.x; if (Math.abs(dx) > gapOf(m) + .1) v = Math.sign(dx) * 2.3; m.face = Math.sign(dx) || 1; }
    else { m.wait -= dt; if (m.wait <= 0) { m.wait = 1.5 + Math.random() * 3; m.go = clamp(m.home + (Math.random() * 2 - 1) * m.r, m.home - m.r, m.home + m.r); m.idle = Math.random() < .35; } if (!m.idle && Math.abs(m.go - m.x) > .1) { v = Math.sign(m.go - m.x); m.face = v; } if (near.some(a => Math.abs(a.x - m.x) < gapOf(m) + .3 && Math.abs(a.y - m.y) < 1 && v * (a.x - m.x) > 0)) v = 0; }
    if (v && this.move(m, m.x + v * dt)) m.vx = v; else { if (v) m.wait = 0; m.vx = 0; }
    for (const a of this.mates) { const dx = a.x - m.x, n = gapOf(m) + (m.mad ? 0 : .2) - Math.abs(dx); if (!a.off && n > 0 && Math.abs(a.y - m.y) < 1.15) this.move(m, m.x - (Math.sign(dx) || 1) * Math.min(n, 9 * dt)); }   // 也不和同伴重疊
  }
  /* 別台平板算好的位置：在兩次更新之間平順走過去 */
  follow(m, dt) { if (m.left > 0) { const k = Math.min(1, dt / m.left); m.x += (m.nx - m.x) * k; m.y += (m.ny - m.y) * k; m.left -= dt; } else m.vx = 0; }
  tick(p, fight, dt) {
    const s = this.s, w = gear(s), safe = p.off = this.calm || s.hp <= 0; this.cd -= dt; let best = null, bd = 99; const run = Math.abs(p.vx) > 2.5;
    for (const m of this.m) {
      m.flash -= dt; if (m.hp <= 0) continue; const dx = p.x - m.x, dy = p.y - m.y, ax = Math.abs(dx), d = Math.hypot(dx, dy), gap = gapOf(m); m.cd -= dt;
      if (fight && !safe && Math.abs(dy) < 3 && d < FAR && d < bd) { best = m; bd = d; }
      if (this.host) this.think(m, p, dt); else this.follow(m, dt);
      /* 不重疊：主角跑過去時，史萊姆退到後面讓路；其他時候被推到旁邊，推不動就換主角退開 */
      const on = m.mad && m.tg === this.me, close = Math.abs(dy) < 1.15 && !safe, pass = close && run && ax < gap + 1.1 && !(on && fight); m.z += ((pass ? -2 : 0) - m.z) * Math.min(1, dt * (pass ? 22 : 9));
      if (close && !pass && ax < gap) { const o = dx > 0 || (!dx && p.face < 0) ? -1 : 1, n = Math.min(gap - ax, 9 * dt); if (!this.host || !this.move(m, m.x + o * n)) p.shove = -o * Math.min(6, (gap - ax) / dt); }
      if (on && !safe && ax < gap + .45 && Math.abs(dy) < 1.2 && m.cd <= 0) { m.cd = 1.6; if (Math.random() < hitRate(m.agi, s.agi)) { const h = Math.max(1, Math.round(cut(m.atk, w.def + .6 * s.agi) * (.9 + .2 * Math.random()))); s.hp = Math.max(0, s.hp - h); this.emit('ouch', m, h); if (!s.hp) this.emit('faint'); } else this.emit('dodge', m); }
    }
    /* 史萊姆彼此也不疊在一起 */
    if (this.host) for (const a of this.m) for (const b of this.m) if (a.i < b.i && a.hp > 0 && b.hp > 0 && Math.abs(a.y - b.y) < 1) { const n = wide(a) + wide(b) + .1 - Math.abs(a.x - b.x); if (n > 0) { const o = Math.sign(a.x - b.x) || 1, k = Math.min(n / 2, 4 * dt); this.move(a, a.x + o * k); this.move(b, b.x - o * k); } }
    this.side = best ? Math.sign(best.x - p.x) || p.face : 0;
    if (this.side && Math.abs(p.vx) < .5) p.face = this.side;      // 站著打的時候面向怪物
    if (best && this.cd <= 0) { const t = best; if (bd < gapOf(t) + .6) { this.cd = .9; this.emit('sword', t); this.hurt(t, w.atk, s.pow); } else { this.cd = 1.3; this.emit('bow', t, () => this.hurt(t, w.bow, s.pow)); } }
  }
}
