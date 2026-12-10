/* 礦車競速（Classroom Game Center 版）— 教師端與學生端共用：設定、題庫、小工具 */

/* 教師在大螢幕設定、透過 gameState/{room}/settings 發給每台平板 */
export const DEFAULTS = {
  book: 'h1', units: ['number'], seconds: 30, caps: [75, 90, 100],
  length: 3, elevation: 75, quality: 'std', classSize: 30, volume: 0.6,
  seed: 'CLASS1'
};
export const SECONDS = [20, 30, 45, 60];
export const LENGTHS = [3, 4, 5, 6, 7];
export const ELEVATIONS = [0, 25, 50, 75, 100, 150];
export const QUALITY_LABEL = { lite: '省電（舊平板）', std: '標準', high: '精細（新平板）' };
export const VOLUMES = [0, 0.3, 0.6, 1];
export const VOL_LABEL = { 0: '關', 0.3: '小', 0.6: '中', 1: '大' };

const arr = v => Array.isArray(v) ? v.filter(x => x != null) : (v && typeof v === 'object' ? Object.values(v) : []);

/* books：question-bank/books.json 的內容（可省略，省略時不檢查單元） */
export function sanitize(raw, books) {
  const s = JSON.parse(JSON.stringify(DEFAULTS));
  raw = raw || {};
  const ok = {
    book: v => typeof v === 'string' && (!books || books.some(b => b.id === v)),
    units: v => Array.isArray(v) && v.every(x => typeof x === 'string'),
    seconds: v => SECONDS.includes(v),
    caps: v => Array.isArray(v) && v.length === 3 && v.every((x, i) => Number.isInteger(x) && x > (i ? v[i - 1] : 60) && x <= 120),
    length: v => LENGTHS.includes(v),
    elevation: v => ELEVATIONS.includes(v),
    quality: v => Object.hasOwn(QUALITY_LABEL, v),
    classSize: v => Number.isInteger(v) && v >= 5 && v <= 60,
    volume: v => VOLUMES.includes(v),
    seed: v => typeof v === 'string' && /^[A-Z0-9]{1,12}$/.test(v)
  };
  for (const k of Object.keys(s)) {
    let v = raw[k];
    if (v === undefined || v === null) continue;
    if (k === 'units' || k === 'caps') v = arr(v);
    if (ok[k](v)) s[k] = v;
  }
  if (books) {
    const b = books.find(x => x.id === s.book) || books[0];
    s.book = b.id;
    s.units = s.units.filter(t => b.units.some(u => u.topic === t));
    if (!s.units.length) s.units = [b.units[0].topic];
  }
  return s;
}

export const mapOf = s => ({ seed: s.seed, length: s.length, elevation: s.elevation });
export const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z0-9]/g, 'X');

/* ---------- 題庫 ---------- */
const bankUrl = f => new URL(`../question-bank/${f}.json?v=rr1`, import.meta.url);
let booksP = null;
const topics = new Map();
export function loadBooks() {
  if (!booksP) booksP = fetch(bankUrl('books')).then(r => { if (!r.ok) throw new Error('題庫目錄載入失敗'); return r.json(); });
  return booksP;
}
export function loadTopic(topic) {
  if (!topics.has(topic)) topics.set(topic, fetch(bankUrl(topic)).then(r => { if (!r.ok) throw new Error('題庫載入失敗：' + topic); return r.json(); }));
  return topics.get(topic);
}
/* 依設定組出 QuizLane 需要的 units：[{ topic, label, questions }] */
export async function unitsFor(s) {
  const books = await loadBooks();
  const b = books.find(x => x.id === s.book) || books[0];
  const list = b.units.filter(u => s.units.includes(u.topic));
  return Promise.all(list.map(async u => ({ ...u, questions: await loadTopic(u.topic) })));
}

/* ---------- 小工具 ---------- */
export const esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
export const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const secs = s => `${Number(s).toFixed(1)} 秒`;
export const raceId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* 每位學生一個顏色（名牌與賽況條用） */
const COLOURS = ['#ffd34d', '#5ab8ff', '#ff7ab6', '#8cf06a', '#c9a6ff', '#ff9a4d', '#4fe0b0', '#ff6b6b'];
export const seatColour = seat => COLOURS[(Number(seat) || 0) % COLOURS.length];

/* 名次：完賽者依完賽時間，其餘依目前距離 */
export function standings(entries) {
  const list = entries.slice().sort((a, b) => {
    const fa = a.fin != null, fb = b.fin != null;
    if (fa !== fb) return fa ? -1 : 1;
    if (fa) return a.fin - b.fin || a.seat - b.seat;
    return b.d - a.d || a.seat - b.seat;
  });
  list.forEach((e, i) => { e.rank = i + 1; });
  return list;
}
