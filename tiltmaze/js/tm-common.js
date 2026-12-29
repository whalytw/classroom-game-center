/* 滾球迷宮 — 教師端與學生端共用：設定、名次、分組（不碰畫面與 Firebase，node 可直接測試，見 .dev/tm-test.mjs） */
import { LEVEL_N, NEEDS, Q_OPTS, STARS, OFFS, starOf, levelsOf } from './tm-levels.js?v=tm19';
export const GAME = 'tilt-maze';
export const MODES = { race: { name: '同一張迷宮比時間', icon: '🏁', tip: '全班玩同一張迷宮，先到終點的人獲勝；時間到還沒到終點的，比點亮幾站、拿到幾顆星星。每答對一題，迷宮裡會多長出一顆星星。' }, rush: { name: '限時闖關比關數', icon: '⏱', tip: '過關就接下一關，關卡順序全班相同；時間到時過關數多的獲勝；關數相同比星星數，再相同才比誰先完成。每答對一題，迷宮裡會多長出一顆星星。' }, team: { name: '分組合計', icon: '🤝', tip: '各自闖關，比每組「每人平均過關數」，平手比平均星星數；每答對一題，迷宮裡會多長出一顆星星。依座號輪流分組，人數不同也公平。' } };
export const DEFAULTS = { mode: 'race', stars: [1], picks: [], order: 'easy', at: 0, style: 'pencil', minutes: 8, qn: 0, need: 'std', same: 0, teams: 4, seconds: 50, book: 'h2a', units: ['exp', 'log', 'logfn'], difficulty: 'easy', classSize: 30, volume: 0.6, music: 'host', off: [], inertia: 0 };
export const INERTIAS = Array.from({ length: 13 }, (_, i) => i * 5 - 30);   // 球的慣性：比預設多或少百分之幾
export const MINUTES = [3, 5, 8, 10, 12, 15, 20, 30], TEAM_OPTS = [2, 3, 4, 5, 6, 7, 8], SECONDS = Array.from({ length: 11 }, (_, i) => 20 + i * 10);
export const ORDERS = { easy: '由易到難', random: '亂數', list: '自訂順序' }, STYLE_NAMES = { pencil: '色鉛筆', real: '寫實', photo: '照片', pastel: '粉彩', toon: '卡通', oil: '油畫' };
/* stars 勾選的星級；picks 老師選的關卡編號（順序就是自訂順序；某顆星沒選＝整顆星 50 關）；order 關卡順序；at 比時間時輪到第幾張；style 畫風；qn 每關題數（0＝依星級）；need 答對幾題終點才出現；same 1＝同一個位置全班同一題；off 關卡裡不要出現的元素（OFFS 的代號）；inertia 球的慣性加減百分比 */
export const VOL_LABEL = { 0: '關', 0.3: '小', 0.6: '中', 1: '大' }, VOLUMES = [0, 0.3, 0.6, 1];
export const MUSIC = { host: '只有大螢幕播', both: '大螢幕和每台平板', off: '不播' };   // 背景音樂；三十台平板同時播會很吵，預設只有大螢幕
export const inertiaName = v => v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}%${v === 30 ? '（最滑、最難停）' : v === -30 ? '（最好停）' : ''}` : '預設';
export const DIFF_LABEL = { easy: '簡單', normal: '中等', hard: '困難' };
export const TEAMS = [['紅隊', '#ff5d6c'], ['藍隊', '#4aa3ff'], ['黃隊', '#ffd23f'], ['綠隊', '#3ccf7a'], ['紫隊', '#b07cff'], ['橘隊', '#ff9248'], ['粉紅隊', '#ff8ac4'], ['青隊', '#4fe0dc']];
export const teamOf = (seat, n) => (seat - 1) % n;
const arr = v => Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.values(v) : [];
/* books：題庫的 books.json；省略時不檢查冊別與單元 */
export function sanitize(raw, books) {
  const s = JSON.parse(JSON.stringify(DEFAULTS)); raw = raw || {};
  const ok = { mode: v => Object.hasOwn(MODES, v), stars: v => v.length > 0 && v.every(n => STARS.includes(n)), picks: v => v.every(n => Number.isInteger(n) && n >= 1 && n <= LEVEL_N), order: v => Object.hasOwn(ORDERS, v), at: v => Number.isInteger(v) && v >= 0 && v < LEVEL_N, style: v => Object.hasOwn(STYLE_NAMES, v), qn: v => Q_OPTS.includes(v), same: v => v === 0 || v === 1, minutes: v => MINUTES.includes(v), need: v => Object.hasOwn(NEEDS, v), teams: v => TEAM_OPTS.includes(v), seconds: v => SECONDS.includes(v), book: v => typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) && (!books || books.some(b => b.id === v)), units: v => v.length > 0 && v.every(t => typeof t === 'string' && /^[a-z0-9]{1,16}$/.test(t)), difficulty: v => Object.hasOwn(DIFF_LABEL, v), classSize: v => Number.isInteger(v) && v >= 5 && v <= 60, volume: v => VOLUMES.includes(v), music: v => Object.hasOwn(MUSIC, v), off: () => true, inertia: v => INERTIAS.includes(v) };
  for (const k of Object.keys(s)) { let v = raw[k]; if (v == null) continue; if (['units', 'stars', 'picks', 'off'].includes(k)) v = arr(v); if (ok[k](v)) s[k] = v; }
  s.stars = [...new Set(s.stars)].sort((a, b) => a - b); s.picks = [...new Set(s.picks)]; s.off = Object.keys(OFFS).filter(k => s.off.includes(k)); s.need = String(s.need); if (s.qn && Number(s.need) > s.qn) s.need = String(s.qn);
  if (books?.length) { const b = books.find(x => x.id === s.book) || books[0]; s.book = b.id; s.units = [...new Set(s.units)].filter(t => b.units.some(u => u.topic === t)); if (!s.units.length) s.units = b.units.slice(0, 3).map(u => u.topic); }
  return s;
}
/* ---------- 選關與順序 ---------- */
export const poolOf = (s, star) => s.picks.filter(n => starOf(n) === star), listOf = s => s.picks.filter(n => s.stars.includes(starOf(n)));   // 某顆星選了哪些關、勾選的星級一共選了哪些關
export const shuffled = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const up = (a, b) => a - b, all = s => s.stars.flatMap(k => { const p = poolOf(s, k); return p.length ? p : levelsOf(k); });
/* 比時間：每局一張，照順序輪流。{ n } 指定的關卡、{ star } 開始時從這顆星抽、{ any } 從所有勾選的關卡抽 */
export function slots(s) {
  if (s.order === 'random') { const a = all(s); return a.length > 1 ? [{ any: true }] : [{ n: a[0] }]; } if (s.order === 'list' && listOf(s).length) return listOf(s).map(n => ({ n }));
  return s.stars.flatMap(k => { const p = poolOf(s, k); return p.length ? p.sort(up).map(n => ({ n })) : [{ star: k }]; });
}
/* 這一局的關卡順序（老師的大螢幕抽好後發給全班）；last＝上一局玩過的，亂數時盡量不重複 */
export function makeSeq(s, last = 0, rnd = Math.random) {
  if (s.mode === 'race') { const q = slots(s), x = q[s.at % q.length], pool = x.n ? [x.n] : x.star ? levelsOf(x.star) : all(s), rest = pool.filter(n => n !== last); return [shuffled(rest.length ? rest : pool, rnd)[0]]; }
  if (s.order === 'random') return shuffled(all(s), rnd); if (s.order === 'list' && listOf(s).length) return listOf(s);
  return s.stars.flatMap((k, i) => { const p = poolOf(s, k); return p.length ? p.sort(up) : shuffled(levelsOf(k), rnd).slice(0, i < s.stars.length - 1 ? 2 : 50); });   // 沒有選關的星級：先過 2 關，最難的一級全部排進去
}
/* 隨機快選：每個勾選的星級各抽 n 關，其他星級原本選的不變 */
export const quickPick = (s, n, rnd = Math.random) => [...s.picks.filter(k => !s.stars.includes(starOf(k))), ...s.stars.flatMap(k => shuffled(levelsOf(k), rnd).slice(0, n).sort(up))];

/* ---------- 星星：併在 tmPos 原有的欄位裡，不用改 Firebase 規則 ----------
   f＝掉落次數＋1000×星星總數的後兩位；m＝中繼站位元（0～9）＋這一關拿到的星星位元（10～23：原有 3 顆、答對長出 11 顆）＋星星總數的百位（24～29） */
export const bits = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
export const packPos = d => ({ f: Math.min(999, d.falls) + 1000 * (Math.min(6399, d.gem) % 100), m: d.mask | d.gems << 10 | Math.floor(Math.min(6399, d.gem) / 100) << 24 });
export const readPos = p => p && { ...p, f: (p.f || 0) % 1000, gem: Math.floor((p.f || 0) / 1000) + 100 * ((p.m || 0) >> 24 & 63), m: (p.m || 0) & 1023, gems: (p.m || 0) >> 10 & 16383 };
export const starTag = n => `<span class="tm-tag${n > 5 ? ' hi' : ''}">★${n}</span>`;   // 前五星金色、後五星紫紅色
export const starRange = a => { const o = []; a.forEach(n => { const l = o[o.length - 1]; if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); }); return o.map(([x, y]) => x === y ? x : y === x + 1 ? `${x}、${y}` : `${x}～${y}`).join('、') + ' 星'; };

/* 名次。比時間：到終點 → 時間早 → 點亮的站多 → 星星多；闖關：過關數多 → 星星多 → 最後一次過關的時間早 → 點亮的站多。people：[{ uid, seat, p }]，p＝tmPos 的進度（可為 null）
   還沒過關、沒點亮任何一站也沒有星星的人不排名次（rank null） */
export function standings(people, mode = 'race') {
  const v = e => { const p = e.p || {}, t = -(p.cl ? p.ct || 0 : 0), g = p.gem || 0; return mode === 'race' ? [p.cl || 0, t, p.lit || 0, g] : [p.cl || 0, g, t, p.lit || 0]; }, cmp = (a, b) => { const A = v(a), B = v(b); for (let i = 0; i < 4; i++) if (A[i] !== B[i]) return B[i] - A[i]; return 0; };
  const out = people.map(e => ({ ...e })).sort((a, b) => cmp(a, b) || a.seat - b.seat);
  out.forEach((e, i) => { e.rank = !e.p?.cl && !e.p?.lit && !e.p?.gem ? null : i && cmp(out[i - 1], e) === 0 ? out[i - 1].rank : i + 1; });
  return out;
}
/* 分組：每人平均過關數；平手比平均星星數、平均點亮的站數，再比平均完成時間。只算有參加的人，沒有人的組不列出 */
export function teamStandings(people, n) {
  const T = Array.from({ length: n }, (_, i) => ({ team: i, members: [], cl: 0, gem: 0, lit: 0, ct: 0 }));
  people.forEach(e => { const t = T[teamOf(e.seat, n)]; t.members.push(e); t.cl += e.p?.cl || 0; t.gem += e.p?.gem || 0; t.lit += e.p?.lit || 0; t.ct += e.p?.ct || 0; });
  const out = T.filter(t => t.members.length).map(t => { const k = t.members.length; return { ...t, avg: t.cl / k, avgGem: t.gem / k, avgLit: t.lit / k, avgCt: t.ct / k }; });
  const cmp = (a, b) => b.avg - a.avg || b.avgGem - a.avgGem || b.avgLit - a.avgLit || (a.cl ? a.avgCt - b.avgCt : 0);
  out.sort((a, b) => cmp(a, b) || a.team - b.team).forEach((t, i) => { t.rank = !t.cl && !t.lit && !t.gem ? null : i && cmp(out[i - 1], t) === 0 ? out[i - 1].rank : i + 1; });
  return out;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const took = ms => { const t = Math.max(0, Math.round(ms / 100)); return `${Math.floor(t / 600)}:${String(Math.floor(t % 600 / 10)).padStart(2, '0')}.${t % 10}`; };
export const gameId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const seatColour = n => `hsl(${(n * 137.5) % 360} 80% 68%)`;
