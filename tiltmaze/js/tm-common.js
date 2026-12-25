/* 滾球迷宮 — 教師端與學生端共用：設定、名次、分組（不碰畫面與 Firebase，node 可直接測試，見 .dev/tm-test.mjs） */
import { LEVEL_N, NEEDS, Q_OPTS, starOf } from './tm-levels.js?v=tm3';
export const GAME = 'tilt-maze';
export const MODES = { race: { name: '同一張迷宮比時間', icon: '🏁', tip: '全班滾同一張迷宮，先到終點的人獲勝；全部到終點或時間到就結束。' }, rush: { name: '限時闖關比關數', icon: '⏱', tip: '過關就接下一關，關卡順序全班相同；時間到時過關數多的獲勝，同關數比誰先完成。' }, team: { name: '分組合計', icon: '🤝', tip: '各自闖關，比每組「每人平均過關數」；依座號輪流分組，人數不同也公平。' } };
export const DEFAULTS = { mode: 'race', stars: [1], maze: 0, minutes: 8, qn: 0, need: 'std', same: 0, teams: 4, seconds: 50, book: 'h2a', units: ['exp', 'log', 'logfn'], difficulty: 'easy', classSize: 30, volume: 0.6 };
export const MINUTES = [3, 5, 8, 10, 12, 15, 20, 30], TEAM_OPTS = [2, 3, 4, 5, 6, 7, 8], SECONDS = Array.from({ length: 11 }, (_, i) => 20 + i * 10);
/* stars 勾選的星級；maze 比時間用的迷宮編號（0＝開始時從勾選的星級隨機抽）；qn 每關題數（0＝依星級）；need 答對幾題終點才出現；same 1＝同一個位置全班同一題 */
export const VOL_LABEL = { 0: '關', 0.3: '小', 0.6: '中', 1: '大' }, VOLUMES = [0, 0.3, 0.6, 1];
export const DIFF_LABEL = { easy: '簡單', normal: '中等', hard: '困難' };
export const TEAMS = [['紅隊', '#ff5d6c'], ['藍隊', '#4aa3ff'], ['黃隊', '#ffd23f'], ['綠隊', '#3ccf7a'], ['紫隊', '#b07cff'], ['橘隊', '#ff9248'], ['粉紅隊', '#ff8ac4'], ['青隊', '#4fe0dc']];
export const teamOf = (seat, n) => (seat - 1) % n;
const arr = v => Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.values(v) : [];
/* books：題庫的 books.json；省略時不檢查冊別與單元 */
export function sanitize(raw, books) {
  const s = JSON.parse(JSON.stringify(DEFAULTS)); raw = raw || {};
  const ok = { mode: v => Object.hasOwn(MODES, v), stars: v => v.length > 0 && v.every(n => [1, 2, 3, 4, 5].includes(n)), maze: v => Number.isInteger(v) && v >= 0 && v <= LEVEL_N, qn: v => Q_OPTS.includes(v), same: v => v === 0 || v === 1, minutes: v => MINUTES.includes(v), need: v => Object.hasOwn(NEEDS, v), teams: v => TEAM_OPTS.includes(v), seconds: v => SECONDS.includes(v), book: v => typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) && (!books || books.some(b => b.id === v)), units: v => v.length > 0 && v.every(t => typeof t === 'string' && /^[a-z0-9]{1,16}$/.test(t)), difficulty: v => Object.hasOwn(DIFF_LABEL, v), classSize: v => Number.isInteger(v) && v >= 5 && v <= 60, volume: v => VOLUMES.includes(v) };
  for (const k of Object.keys(s)) { let v = raw[k]; if (v == null) continue; if (k === 'units' || k === 'stars') v = arr(v); if (ok[k](v)) s[k] = v; }
  s.stars = [...new Set(s.stars)].sort(); s.need = String(s.need); if (s.maze && !s.stars.includes(starOf(s.maze))) s.maze = 0; if (s.qn && Number(s.need) > s.qn) s.need = String(s.qn);
  if (books?.length) { const b = books.find(x => x.id === s.book) || books[0]; s.book = b.id; s.units = [...new Set(s.units)].filter(t => b.units.some(u => u.topic === t)); if (!s.units.length) s.units = b.units.slice(0, 3).map(u => u.topic); }
  return s;
}
/* 名次：過關數多 → 最後一次過關的時間早 → 點亮的站多。people：[{ uid, seat, p }]，p＝tmPos 的進度（可為 null）
   還沒過關也沒點亮任何一站的人不排名次（rank null） */
export function standings(people) {
  const v = e => [e.p?.cl || 0, -(e.p?.cl ? e.p.ct || 0 : 0), e.p?.lit || 0], cmp = (a, b) => { const A = v(a), B = v(b); for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return B[i] - A[i]; return 0; };
  const out = people.map(e => ({ ...e })).sort((a, b) => cmp(a, b) || a.seat - b.seat);
  out.forEach((e, i) => { e.rank = !e.p?.cl && !e.p?.lit ? null : i && cmp(out[i - 1], e) === 0 ? out[i - 1].rank : i + 1; });
  return out;
}
/* 分組：每人平均過關數；平手比平均點亮的站數，再比平均完成時間。只算有參加的人，沒有人的組不列出 */
export function teamStandings(people, n) {
  const T = Array.from({ length: n }, (_, i) => ({ team: i, members: [], cl: 0, lit: 0, ct: 0 }));
  people.forEach(e => { const t = T[teamOf(e.seat, n)]; t.members.push(e); t.cl += e.p?.cl || 0; t.lit += e.p?.lit || 0; t.ct += e.p?.ct || 0; });
  const out = T.filter(t => t.members.length).map(t => { const k = t.members.length; return { ...t, avg: t.cl / k, avgLit: t.lit / k, avgCt: t.ct / k }; });
  const cmp = (a, b) => b.avg - a.avg || b.avgLit - a.avgLit || (a.cl ? a.avgCt - b.avgCt : 0);
  out.sort((a, b) => cmp(a, b) || a.team - b.team).forEach((t, i) => { t.rank = !t.cl && !t.lit ? null : i && cmp(out[i - 1], t) === 0 ? out[i - 1].rank : i + 1; });
  return out;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const took = ms => { const t = Math.max(0, Math.round(ms / 100)); return `${Math.floor(t / 600)}:${String(Math.floor(t % 600 / 10)).padStart(2, '0')}.${t % 10}`; };
export const gameId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const seatColour = n => `hsl(${(n * 137.5) % 360} 80% 68%)`;
