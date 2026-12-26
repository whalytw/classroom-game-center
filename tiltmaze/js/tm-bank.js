/* 滾球迷宮 — 題庫：沿用礦車競速（railway/question-bank）
   每題一個問題、答案是一個數字、分三級難度；有 w（常見錯誤答案）的題目，選項優先用它們。
   冊別目錄 books.json：[{ id, name, units: [{ label, topic }] }]；每個 topic 一個 JSON 題目陣列。 */
import { shapeOf } from '../../railway/question-bank/bank-table.js?v=tm7';
const url = f => new URL(`../../railway/question-bank/${f}.json?v=tm7`, import.meta.url);
let booksP = null;
const topics = new Map();
export function loadBooks() {
  if (!booksP) booksP = fetch(url('books')).then(r => { if (!r.ok) throw new Error('題庫目錄載入失敗'); return r.json(); }).catch(e => { booksP = null; throw e; });
  return booksP;
}
export function loadTopic(topic) {
  if (!topics.has(topic)) topics.set(topic, fetch(url(topic)).then(r => { if (!r.ok) throw new Error('題庫載入失敗：' + topic); return r.json(); }).catch(e => { topics.delete(topic); throw e; }));
  return topics.get(topic);
}
/* 難度代號 → 題庫等級 */
export const LEVEL_OF = { easy: 1, normal: 2, hard: 3 };

const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* 答對下一題升一級、答錯（或逾時）降一級；最低 1 級、最高 3 級。選項 1 級 4 個、2 級 5 個、3 級 6 個 */
export const nextLevel = (level, ok) => Math.min(3, Math.max(1, level + (ok ? 1 : -1))), optionN = level => level + 3;
/* 同一種題型只有數字不同，連著出會覺得一直重複：把題目排成各題型輪流出現 */
const spread = list => { const m = new Map(); for (const q of list) { const k = shapeOf(q.prompt); m.has(k) ? m.get(k).push(q) : m.set(k, [q]); } const o = []; for (let i = 0; o.length < list.length; i++) for (const g of m.values()) if (g[i]) o.push(g[i]); return o; };
/* 這台平板最近出過的題目（每個單元每個等級整副記住），下次先出沒看過的 */
const SEEN_KEY = 'cgcTilt.seenQ';
function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; } }
function remember(key, prompt) {
  const all = loadSeen(), list = (all[key] || []).filter(p => p !== prompt);
  list.push(prompt);
  all[key] = list.slice(-200);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch { /* 略過 */ }
}
/* 數字顯示：負號用「−」比較好讀 */
export const fmtNum = v => String(v).replace(/^-/, '−');

/* 依冊別與單元載入題目 → QuizDeck */
export async function deckFor(book, unitTopics) {
  const books = await loadBooks();
  const b = books.find(x => x.id === book) || books[0];
  const list = b.units.filter(u => unitTopics.includes(u.topic));
  const units = await Promise.all((list.length ? list : b.units.slice(0, 1)).map(async u => ({ ...u, questions: await loadTopic(u.topic) })));
  return new QuizDeck(units);
}

export class QuizDeck {
  constructor(units) {
    this.units = units;
    this.i = Math.floor(Math.random() * units.length);   // 單元輪流出題，從隨機一個開始
    const seen = loadSeen();
    this.decks = units.map(u => [1, 2, 3].map(level => {
      const pool = (u.questions || []).filter(q => q.level === level && Number.isFinite(q.answer));
      const s = new Set(seen[u.topic + '/' + level] || []);
      return { pool, cards: [...spread(shuffle(pool.filter(q => !s.has(q.prompt)))), ...spread([...s].map(p => pool.find(q => q.prompt === p)).filter(Boolean))], last: null };   // 看過的排後面，最久沒出的先出
    }));
  }
  /* 出一題：want＝等級 1～3；這個等級沒題目時改用最接近的等級 */
  pick(want) {
    if (!this.units.length) return null;
    for (let tries = 0; tries < this.units.length; tries++) {
      const ui = this.i % this.units.length; this.i++;
      for (const level of [want, want === 1 ? 2 : want - 1, want === 3 ? 1 : 3]) {
        const d = this.decks[ui][level - 1];
        if (!d.pool.length) continue;
        if (!d.cards.length) { d.cards = spread(shuffle(d.pool)); if (d.cards.length > 1 && d.cards[0] === d.last) d.cards.push(d.cards.shift()); }
        const q = d.last = d.cards.shift(), u = this.units[ui];
        remember(u.topic + '/' + level, q.prompt);
        return { prompt: q.prompt, answer: q.answer, hint: q.hint || '', level, unit: u.label, topic: u.topic, options: optionsFor(q, level) };
      }
    }
    return null;
  }
  /* 全班同題：key 相同（同一局）時，同等級的第 k 題每台平板都一樣；k 整局連續編號，換關也不會重複。k 是負數＝重答，從整副的最後面拿 */
  fixed(want, key, k) {
    if (!this.units.length) return null;
    const back = k < 0; if (back) k = -k - 1; const n = this.units.length, first = Math.floor(seeded(key)() * n);
    for (let t = 0; t < n; t++) {
      const ui = (first + k + t) % n, u = this.units[ui];
      for (const level of [want, want === 1 ? 2 : want - 1, want === 3 ? 1 : 3]) {
        const pool = this.decks[ui][level - 1].pool; if (!pool.length) continue;
        const at = Math.floor(k / n) % pool.length, q = spread(shuffle(pool, seeded(key + '|' + u.topic)))[back ? pool.length - 1 - at : at];
        return { prompt: q.prompt, answer: q.answer, hint: q.hint || '', level, unit: u.label, topic: u.topic, options: optionsFor(q, level, seeded(key + '|' + k)) };
      }
    }
    return null;
  }
}
/* 由文字決定的亂數：每台平板用同樣的文字會得到同樣的順序 */
function seeded(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* 選項：簡單 4 個、中等 5 個、困難 6 個；先用題庫的常見錯誤答案，不夠再用正解加減 1～3（和礦車競速一樣） */
function optionsFor(q, level, rnd = Math.random) {
  const a = q.answer, n = optionN(level);
  const near = shuffle([-1, 1, 2, -2, 3, -3], rnd).map(d => Math.round((a + d) * 1e6) / 1e6);
  const wrong = shuffle((q.w || []).filter(x => Number.isFinite(x) && x !== a), rnd);
  return shuffle([...new Set([a, ...wrong.slice(0, level + 1), ...near])].slice(0, n));
}
