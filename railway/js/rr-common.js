/* 礦車競速（Classroom Game Center 版）— 教師端與學生端共用：設定、題庫、小工具 */

/* 教師在大螢幕設定、透過 gameState/{room}/settings 發給每台平板 */
export const DEFAULTS = {
  book: 'h1', units: ['number'], seconds: 30, caps: [75, 90, 100],
  route: 'loop', length: 3, stations: 3, elevation: 75, rift: 50,
  mix: [],                        // 空的 = 依地圖代號隨機 2～4 種地形；否則 [{ biome, percent }]，合計 100
  density: 1000, view: 300, res: 0.75,
  features: true, skyline: true, airshow: true,
  classSize: 30, volume: 0.6, seed: 'CLASS1'
};
export const SECONDS = [20, 30, 45, 60];
export const LENGTHS = [3, 4, 5, 6, 7];
export const ELEVATIONS = [0, 25, 50, 75, 100, 150];
export const ROUTES = { loop: '環形競速・三圈彎道', straight: '直線競速・三條直線' };
export const STATIONS = [2, 3];
export const RIFTS = Array.from({ length: 11 }, (_, i) => i * 10);   // 0%～100%，每 10% 一格
export const DENSITIES = [1000, 2000, 5000, 8000, 12000, 20000];
export const VIEWS = [300, 550, 900];
export const RESOLUTIONS = [0.6, 0.75, 1, 1.5];
export const BIOMES = { Forest: '森林', Hills: '丘陵', Pastoral: '田園', Desert: '沙漠', Rural: '鄉村', Lakeside: '湖畔', Snow: '雪地', Volcano: '火山' };

/* 自訂地形比例：1～4 種不同地形、各 1～100、合計 100（不是 100 就依比例換算） */
export function cleanMix(v) {
  const rows = (Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []))
    .filter(r => r && Object.hasOwn(BIOMES, r.biome) && Number(r.percent) > 0).slice(0, 4);
  const seen = new Set(), list = rows.filter(r => !seen.has(r.biome) && seen.add(r.biome)).map(r => ({ biome: r.biome, percent: Math.min(100, Number(r.percent)) }));
  if (!list.length) return [];
  const total = list.reduce((a, r) => a + r.percent, 0);
  const exact = list.map(r => r.percent / total * 100), out = exact.map(Math.floor);
  for (let left = 100 - out.reduce((a, b) => a + b, 0), i = 0; left > 0; left--, i++) out[exact.map((x, j) => [x - out[j], j]).sort((a, b) => b[0] - a[0])[i % out.length][1]]++;
  return list.map((r, i) => ({ biome: r.biome, percent: out[i] })).filter(r => r.percent > 0);
}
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
    route: v => Object.hasOwn(ROUTES, v),
    length: v => LENGTHS.includes(v),
    stations: v => STATIONS.includes(v),
    elevation: v => ELEVATIONS.includes(v),
    rift: v => RIFTS.includes(v),
    mix: v => Array.isArray(v),
    density: v => DENSITIES.includes(v),
    view: v => VIEWS.includes(v),
    res: v => RESOLUTIONS.includes(v),
    features: v => typeof v === 'boolean',
    skyline: v => typeof v === 'boolean',
    airshow: v => typeof v === 'boolean',
    classSize: v => Number.isInteger(v) && v >= 5 && v <= 60,
    volume: v => VOLUMES.includes(v),
    seed: v => typeof v === 'string' && /^[A-Z0-9]{1,12}$/.test(v)
  };
  for (const k of Object.keys(s)) {
    let v = raw[k];
    if (v === undefined || v === null) continue;
    if (k === 'units' || k === 'caps') v = arr(v);
    if (k === 'mix') v = cleanMix(v);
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

/* 會影響 3D 世界的設定（改了平板就要重鋪賽道） */
export const mapOf = s => ({ seed: s.seed, route: s.route, length: s.length, stations: s.stations, elevation: s.elevation, rift: s.rift, mix: s.mix,
  density: s.density, view: s.view, features: s.features, skyline: s.skyline, airshow: s.airshow });
/* 地圖的短代號（平板回報「這張地圖已鋪好」用） */
export function mapKey(m) {
  const text = JSON.stringify(m);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return m.seed + '-' + (h >>> 0).toString(36);
}
export const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z0-9]/g, 'X');

/* ---------- 題庫 ---------- */
const bankUrl = f => new URL(`../question-bank/${f}.json?v=rr3`, import.meta.url);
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
