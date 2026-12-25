/* 滾球迷宮 — 題庫：沿用礦車競速（railway/question-bank）
   每題一個問題、答案是一個數字、分三級難度；有 w（常見錯誤答案）的題目，選項優先用它們。
   冊別目錄 books.json：[{ id, name, units: [{ label, topic }] }]；每個 topic 一個 JSON 題目陣列。 */
const url = f => new URL(`../../railway/question-bank/${f}.json?v=tm3`, import.meta.url);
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
/* 這台平板最近出過的題目（每個單元每個等級記 60 題），下次先出沒看過的 */
const SEEN_KEY = 'cgcTilt.seenQ';
function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; } }
function remember(key, prompt) {
  const all = loadSeen(), list = (all[key] || []).filter(p => p !== prompt);
  list.push(prompt);
  all[key] = list.slice(-60);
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
      return { pool, cards: [...shuffle(pool.filter(q => !s.has(q.prompt))), ...shuffle(pool.filter(q => s.has(q.prompt)))], last: null };
    }));
  }
  /* 出一題：diff＝easy/normal/hard；這個等級沒題目時改用最接近的等級 */
  pick(diff) {
    if (!this.units.length) return null;
    const want = LEVEL_OF[diff] || 1;
    for (let tries = 0; tries < this.units.length; tries++) {
      const ui = this.i % this.units.length; this.i++;
      for (const level of [want, want === 1 ? 2 : want - 1, want === 3 ? 1 : 3]) {
        const d = this.decks[ui][level - 1];
        if (!d.pool.length) continue;
        if (!d.cards.length) { d.cards = shuffle(d.pool); if (d.cards.length > 1 && d.cards[0] === d.last) d.cards.push(d.cards.shift()); }
        const q = d.last = d.cards.shift(), u = this.units[ui];
        remember(u.topic + '/' + level, q.prompt);
        return { prompt: q.prompt, answer: q.answer, hint: q.hint || '', level, unit: u.label, topic: u.topic, options: optionsFor(q, level) };
      }
    }
    return null;
  }
  /* 全班同題：key 相同（同一局、同一關）時，第 k 題每台平板都一樣；選項的順序仍各自打散 */
  fixed(diff, key, k) {
    if (!this.units.length) return null;
    const want = LEVEL_OF[diff] || 1, n = this.units.length, first = Math.floor(seeded(key)() * n);
    for (let t = 0; t < n; t++) {
      const ui = (first + k + t) % n, u = this.units[ui];
      for (const level of [want, want === 1 ? 2 : want - 1, want === 3 ? 1 : 3]) {
        const pool = this.decks[ui][level - 1].pool; if (!pool.length) continue;
        const q = shuffle(pool, seeded(key + '|' + u.topic))[Math.floor(k / n) % pool.length];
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
  const a = q.answer, n = level + 3;
  const near = shuffle([-1, 1, 2, -2, 3, -3], rnd).map(d => Math.round((a + d) * 1e6) / 1e6);
  const wrong = shuffle((q.w || []).filter(x => Number.isFinite(x) && x !== a), rnd);
  return shuffle([...new Set([a, ...wrong.slice(0, level + 1), ...near])].slice(0, n));
}
