/* 滾球迷宮 — 收藏與個人紀錄（存在這台平板的 localStorage，一個座號一份，換房間也會留著；不傳到 Firebase）
   球：原本 20 種一開始就能用；第 21～30 種是收藏球，達成條件才會拿到。
   徽章：12 個主題各一枚，用那個主題過關 1／5／15 次是銅／銀／金。試滾練習不算。 */
import { THEME_IDS, THEMES, BALLS } from './tm-scene.js?v=tm12';
export const TIERS = [[1, '銅', '#e08b4f', '#8a4a22'], [5, '銀', '#dfe7f2', '#7b8799'], [15, '金', '#ffd23f', '#a86a00']], FREE = 20;
const th = (a, id) => a.th[id] || 0, badges = a => THEME_IDS.filter(id => th(a, id) >= 1).length;
/* [球的編號, 條件, 目前進度, 目標] */
export const GOALS = [
  [20, '第一次過關', a => a.cl, 1], [21, '累積拿到 50 顆星星', a => a.gem, 50], [22, '用「恐龍樂園」過關 3 次', a => th(a, 'dino'), 3], [23, '用「古埃及」過關 3 次', a => th(a, 'egypt'), 3], [24, '用「糖果王國」過關 3 次', a => th(a, 'candy'), 3],
  [25, '連續答對 8 題', a => a.top, 8], [26, '沒有掉落就過關，累積 5 次', a => a.safe, 5], [27, '用「櫻花庭園」過關 3 次', a => th(a, 'sakura'), 3], [28, '累積過關 20 次', a => a.cl, 20], [29, '拿到 6 個主題的徽章', badges, 6]];
const BLANK = () => ({ v: 1, cl: 0, gem: 0, ok: 0, q: 0, safe: 0, run: 0, top: 0, th: {}, balls: [], race: {}, rush: {}, cur: null });
export const tierOf = n => TIERS.filter(t => n >= t[0]).length;

export class Album {
  constructor(seat, prefix = 'cgcTilt.album.') { this.key = prefix + seat; let d = null; try { d = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch { /* 壞掉就重新開始 */ } this.d = Object.assign(BLANK(), d && typeof d === 'object' ? d : {}); if (!Array.isArray(this.d.balls)) this.d.balls = []; }
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch { /* 存不進去就只在這次有效 */ } }
  has(i) { return i < FREE || this.d.balls.includes(i); }
  goal(i) { const g = GOALS.find(q => q[0] === i); return g && { i, text: g[1], now: Math.min(g[2](this.d), g[3]), need: g[3] }; }
  /* 開始一局；重新整理網頁後接著同一局 */
  begin(gid) { if (this.d.cur?.gid !== gid) { this.d.cur = { gid, won: [], rec: null, done: false }; this.save(); } return this.d.cur; }
  /* 檢查有沒有新拿到的；回傳 [{ ball } 或 { theme, tier }] */
  check(before = {}) {
    const a = this.d, out = []; for (const [i, , f, n] of GOALS) if (!a.balls.includes(i) && f(a) >= n) { a.balls.push(i); out.push({ ball: i }); }
    for (const id of THEME_IDS) if (before[id] !== undefined && tierOf(th(a, id)) > tierOf(before[id])) out.unshift({ theme: id, tier: tierOf(th(a, id)) }); if (out.length && a.cur) a.cur.won.push(...out); this.save(); return out;
  }
  answer(ok) { const a = this.d; a.q++; if (ok) { a.ok++; a.run++; a.top = Math.max(a.top, a.run); } else a.run = 0; return this.check(); }
  /* 過一關：theme 主題、gems 這一關拿到的星星、safe 這一關沒有掉落 */
  clear({ theme, gems = 0, safe = false }) { const a = this.d, was = { [theme]: th(a, theme) }; a.cl++; a.gem += gems; if (safe) a.safe++; a.th[theme] = was[theme] + 1; return this.check(was); }
  /* 這一局的成績：mode race＝同一張迷宮的時間（越小越好）、其他＝同樣分鐘數的過關數。回傳 { best 之前最好, now, isNew, first }；同一局只算一次 */
  record({ mode, maze, minutes, ms, cl }) {
    const c = this.d.cur, race = mode === 'race', v = race ? ms : cl, box = race ? this.d.race : this.d.rush, k = race ? maze : minutes; if (c?.rec) return c.rec; if (!v) return null;
    const best = box[k] || null, r = { race, best, now: v, first: !best, isNew: !!best && (race ? v < best : v > best) }; if (!best || r.isNew) box[k] = v; if (c) c.rec = r; this.save(); return r;
  }
}
export const wonText = w => w.ball !== undefined ? `新的收藏球：${BALLS[w.ball][0]}` : `${THEMES[w.theme].name}${TIERS[w.tier - 1][1]}徽章`;
