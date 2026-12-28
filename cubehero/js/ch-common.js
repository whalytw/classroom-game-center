/* 教師端與學生端共用：設定、名次、這節課的摘要（不碰畫面與 Firebase） */
import { NOS } from './ch-map.js?v=ch3';
export const GAME = 'cube-hero', MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50], LEVELS = { 3: '簡單到困難', 2: '簡單和中等', 1: '全部簡單' };
export const DEFAULTS = { minutes: 30, book: '', units: [], level: 3, mob: 1, classSize: 30 }, STATUS = ['setup', 'playing', 'paused', 'finished'];
const arr = v => Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.values(v) : [];
export function sanitize(raw, books) {
  const s = { ...DEFAULTS, units: [] }, r = raw || {}; if (MINUTES.includes(r.minutes)) s.minutes = r.minutes; if (LEVELS[r.level]) s.level = Number(r.level); s.mob = r.mob === 0 ? 0 : 1; if (Number.isInteger(r.classSize) && r.classSize >= 5 && r.classSize <= 60) s.classSize = r.classSize;
  if (/^[a-z0-9]{1,12}$/.test(r.book)) s.book = r.book; s.units = [...new Set(arr(r.units).map(String))].slice(0, 60);
  if (books?.length) { const b = books.find(b => b.id === s.book) || books[0]; s.book = b.id; s.units = s.units.filter(t => b.units.some(u => u.topic === t)); if (!s.units.length) s.units = b.units.slice(0, 2).map(u => u.topic); } return s;
}
/* 每張地圖最多 3 人。目前只有 5 張地圖、15 個位子，全班坐不下，所以同一張地圖會開好幾區；比需要的多開一區，傳送時才有空位可以選 */
export const SEATS = 3, STALE = 60000, copies = n => Math.min(9, Math.ceil(n / (NOS.length * SEATS)) + 1);
export const list = v => arr(v), live = (v, now) => Object.entries(v || {}).filter(([, s]) => s && now - s.t < STALE).map(([n, s]) => ({ n: Number(n), ...s }));
/* 名次：這節課答題得到的經驗值，相同時比答對題數；0 分不排名 */
export function standings(L) { const a = L.slice().sort((x, y) => (y.p?.xp || 0) - (x.p?.xp || 0) || (y.p?.ok || 0) - (x.p?.ok || 0) || x.seat - y.seat); let rank = 0, last = ''; a.forEach((e, i) => { const k = `${e.p?.xp || 0}|${e.p?.ok || 0}`; if (k !== last) { rank = i + 1; last = k; } e.rank = e.p?.xp ? rank : 0; }); return a; }
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/* 同一區的三個人要看到一樣的單元：用開圖時間當種子的亂數 */
export const seeded = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
