/* 賓果連線（Classroom Game Center 版）— 教師端與學生端共用：設定、連線判定、開獎演算法、名次
   這個檔案不碰畫面與 Firebase，node 也能直接載入測試（見 .dev/bg-test.mjs）。 */

/* 教師在大螢幕設定、透過 gameState/{room}/settings 發給每台平板 */
export const DEFAULTS = {
  size: 5,            // 表格 5×5～10×10（號碼 1～size²）
  lines: 3,           // 達到幾條連線算完成（3～10）
  top: 3,             // 前幾名完成就結束（1～10）
  seconds: 50,        // 每題秒數 20～120
  per: 3,             // 每輪開出幾個號碼 1～5
  qn: 3,              // 每輪每人回答幾題 1～5（答對升一級難度、答錯降一級）
  bot: 'x',           // 虛擬玩家：off 關閉、x 每題答錯、half 答對一半、ok 每題答對（不列入排行與統計）
  pick: 15,           // 每輪選「希望號碼」的秒數
  book: 'h2a', units: ['exp', 'log', 'logfn'], difficulty: 'easy',   // 題庫：沿用礦車競速（railway/question-bank，units＝單元的 topic）
  anims: [],          // 開獎動畫：空的 = 從全部已完成的動畫隨機；否則只從勾選的抽
  classSize: 30, volume: 0.6
};
export const SIZES = [5, 6, 7, 8, 9, 10];
export const LINE_OPTS = [3, 4, 5, 6, 7, 8, 9, 10];
export const TOP_OPTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const SECONDS = Array.from({ length: 11 }, (_, i) => 20 + i * 10);   // 20～120 秒，每 10 秒一格
export const PER_OPTS = [1, 2, 3, 4, 5];
export const QN_OPTS = [1, 2, 3, 4, 5];
export const BOT_LABEL = { off: '關閉', x: '每題答錯', half: '答對一半', ok: '每題答對' };
export const PICK_OPTS = [10, 15, 20, 30];
export const VOLUMES = [0, 0.3, 0.6, 1];
export const VOL_LABEL = { 0: '關', 0.3: '小', 0.6: '中', 1: '大' };
export const DIFF_LABEL = { easy: '簡單', normal: '中等', hard: '困難' };   // 對應題庫的 level 1～3
export const DIFF_ORDER = ['easy', 'normal', 'hard'];
/* 連續答題的難度：答對升一級、答錯（含逾時）降一級，已經到頂或到底就維持同一級 */
export function nextDiff(d, ok) {
  const i = Math.max(0, DIFF_ORDER.indexOf(d));
  return DIFF_ORDER[Math.min(DIFF_ORDER.length - 1, Math.max(0, i + (ok ? 1 : -1)))];
}

/* 時間軸（毫秒） */
export const LEAD = 3000;        // 第一輪開始前的倒數
export const QUIZ_LEAD = 1800;   // 選號結束 → 題目出現
export const QUIZ_GRACE = 1500;  // 作答時間到後，多等平板把答案送上來
export const QUIZ_GAP = 7000;    // 連續作答時每題多給的時間（轉場、看正解）
export const DRAW_LEAD = 4600;   // 結算 → 開獎動畫開始（畫面先變暗 → 過場俏皮話 → 片名 → 動畫）
export const DRAW_HOLD = 3500;   // 動畫結束後停留（看自己圈到哪裡）

const arr = v => Array.isArray(v) ? v.filter(x => x != null) : (v && typeof v === 'object' ? Object.values(v) : []);

/* books：礦車競速題庫的 books.json（[{ id, name, units: [{ label, topic }] }]，可省略：省略時不檢查冊別與單元）；animIds：已完成的開獎動畫代號 */
export function sanitize(raw, books, animIds) {
  const s = JSON.parse(JSON.stringify(DEFAULTS));
  raw = raw || {};
  const ok = {
    size: v => SIZES.includes(v),
    lines: v => LINE_OPTS.includes(v),
    top: v => TOP_OPTS.includes(v),
    seconds: v => SECONDS.includes(v),
    per: v => PER_OPTS.includes(v),
    qn: v => QN_OPTS.includes(v),
    bot: v => Object.hasOwn(BOT_LABEL, v),
    pick: v => PICK_OPTS.includes(v),
    book: v => typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) && (!books || books.some(b => b.id === v)),
    units: v => Array.isArray(v) && v.length > 0 && v.every(t => typeof t === 'string' && /^[a-z0-9]{1,16}$/.test(t)),
    difficulty: v => Object.hasOwn(DIFF_LABEL, v),
    anims: v => Array.isArray(v) && v.every(a => typeof a === 'string'),
    classSize: v => Number.isInteger(v) && v >= 5 && v <= 60,
    volume: v => VOLUMES.includes(v)
  };
  for (const k of Object.keys(s)) {
    let v = raw[k];
    if (v === undefined || v === null) continue;
    if (k === 'units' || k === 'anims') v = arr(v);
    if (k === 'anims' && animIds) v = [...new Set(v.filter(a => animIds.includes(a)))];
    if (ok[k](v)) s[k] = v;
  }
  if (s.lines > maxLines(s.size)) s.lines = maxLines(s.size);
  if (books?.length) {
    const b = books.find(x => x.id === s.book) || books[0];
    s.book = b.id;
    s.units = [...new Set(s.units)].filter(t => b.units.some(u => u.topic === t));
    if (!s.units.length) s.units = b.units.slice(0, 3).map(u => u.topic);
  }
  return s;
}

/* 抽號權重：每題答對 3 分、答錯 1 分、逾時（或沒作答）0 分；每輪 qn 題加總 */
export const OK_POINTS = 3;
export const WRONG_POINTS = 1;
/* 單題結果 → 分數：'ok'／'o' 答對、'x' 答錯、其他 0 */
export const pointsOf = a => (a === 'ok' || a === 'o' ? OK_POINTS : a === 'x' ? WRONG_POINTS : 0);
/* 一輪的作答紀錄 → 本輪得分：r＝依序每題結果（o 答對、x 答錯、t 逾時）；舊版紀錄只有單一結果 a */
export function roundPoints(rec) {
  if (!rec) return 0;
  if (typeof rec.r === 'string') return [...rec.r].reduce((a, c) => a + pointsOf(c), 0);
  return pointsOf(rec.a);
}
/* 一輪作答的總結（大螢幕名單的 ○✕ 用）：至少答對一題 ok、有作答但全錯 x、全部逾時 t */
export const summaryOf = r => (/o/.test(r) ? 'ok' : /x/.test(r) ? 'x' : 't');
/* 虛擬玩家每輪的權重 */
export const botPoints = s => (s.bot === 'ok' ? OK_POINTS * s.qn : s.bot === 'half' ? (OK_POINTS + WRONG_POINTS) / 2 * s.qn : s.bot === 'x' ? WRONG_POINTS * s.qn : 0);

/* ---------- 表格與連線 ---------- */
export const maxLines = n => 2 * n + 2;
const lineCache = new Map();
/* N×N 表格的全部連線（每條是格子索引的陣列）：N 列、N 行、2 條對角線 */
export function linesOf(n) {
  if (lineCache.has(n)) return lineCache.get(n);
  const L = [];
  for (let r = 0; r < n; r++) L.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) L.push(Array.from({ length: n }, (_, r) => r * n + c));
  L.push(Array.from({ length: n }, (_, i) => i * n + i));
  L.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  lineCache.set(n, L);
  return L;
}
/* cells：長度 N² 的號碼陣列；drawn：已開出號碼的 Set。回傳已完成的連線（索引）與條數 */
export function completed(cells, n, drawn) {
  const done = [];
  linesOf(n).forEach((line, i) => { if (line.every(ix => drawn.has(cells[ix]))) done.push(i); });
  return done;
}
/* 表格是否填好：剛好 1～N² 各一次 */
export function validCells(cells, n) {
  if (!Array.isArray(cells) || cells.length !== n * n) return false;
  const seen = new Set();
  for (const v of cells) { if (!Number.isInteger(v) || v < 1 || v > n * n || seen.has(v)) return false; seen.add(v); }
  return true;
}
export const cellsToStr = cells => cells.map(v => v || 0).join(',');
export const strToCells = s => (typeof s === 'string' && s ? s.split(',').map(Number) : []);
export const numsToStr = a => a.join(',');
export const strToNums = s => (typeof s === 'string' && s ? s.split(',').map(Number).filter(Number.isFinite) : []);

/* 隨機填滿空格（cells 裡 0 或 null 的格子） */
export function fillRandom(cells, n, rnd = Math.random) {
  const out = cells.slice(0, n * n);
  while (out.length < n * n) out.push(0);
  const used = new Set(out.filter(Boolean));
  const left = [];
  for (let v = 1; v <= n * n; v++) if (!used.has(v)) left.push(v);
  shuffle(left, rnd);
  for (let i = 0; i < out.length; i++) if (!out[i]) out[i] = left.pop();
  return out;
}
export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* 自動選「希望號碼」（15 秒內沒選完時由平板代選）：挑最能推進連線的號碼。
   每個還沒開出的號碼，看它所在的每條連線已圈幾格：已圈越多分數越高（快完成的線優先）。 */
export function autoWishes(cells, n, drawn, k, have = []) {
  const out = have.filter(v => !drawn.has(v)).slice(0, k);
  if (out.length >= k) return out;
  const pos = new Map(cells.map((v, i) => [v, i]));
  const lines = linesOf(n);
  const marks = lines.map(line => line.filter(ix => drawn.has(cells[ix])).length);
  const score = v => {
    const ix = pos.get(v);
    let s = Math.random() * 0.01;
    lines.forEach((line, li) => { if (line.includes(ix)) s += Math.pow(marks[li] + 1, 3); });
    return s;
  };
  const cand = cells.filter(v => v && !drawn.has(v) && !out.includes(v)).map(v => [v, score(v)]).sort((a, b) => b[1] - a[1]);
  for (const [v] of cand) { if (out.length >= k) break; out.push(v); }
  return out;
}

/* ---------- 開獎 ----------
   entries：[{ id, score, wishes: [依序最希望開出的號碼] }]；pool：還沒開出的號碼；k：要開幾個。
   每抽一次：每個人的權重 = 目前得分，押在他「排序最前、還沒開出」的希望號碼上；
   某號碼開出的機率 = 押在它上面的權重總和 ÷ 全部權重總和。
   開出後，希望號碼裡有它的人（不論排第幾）得分各扣 1。所有權重都是 0 時，從剩下的號碼隨機開。
   bot：虛擬玩家的權重（不算任何人的成績）。抽中虛擬玩家時，從「所有玩家都沒選為希望號碼」的號碼裡隨機開一個，
   讓沒人想要的號碼也有機會開出；每抽中一次它的權重也扣 1。 */
export function drawNumbers(entries, pool, k, rnd = Math.random, bot = 0) {
  const left = pool.slice();
  const people = entries.map(e => ({ id: e.id, score: Math.max(0, Number(e.score) || 0), wishes: (e.wishes || []).filter(v => left.includes(v)) }));
  const wished = new Set(people.flatMap(p => p.wishes));
  let botScore = Math.max(0, Number(bot) || 0);
  const BOT = 'bot';
  const out = [], how = [];
  for (let j = 0; j < k && left.length; j++) {
    const weight = new Map();
    for (const p of people) {
      if (p.score <= 0) continue;
      const target = p.wishes.find(v => left.includes(v));
      if (target == null) continue;
      weight.set(target, (weight.get(target) || 0) + p.score);
    }
    if (botScore > 0) weight.set(BOT, botScore);
    const total = [...weight.values()].reduce((a, b) => a + b, 0);
    let pick;
    if (total > 0) {
      let r = rnd() * total, key;
      for (const [v, w] of weight) { r -= w; if (r < 0) { key = v; break; } }
      if (key == null) key = [...weight.keys()].pop();
      if (key === BOT) {
        const free = left.filter(v => !wished.has(v)), from = free.length ? free : left;
        pick = from[Math.floor(rnd() * from.length)];
        botScore = Math.max(0, botScore - 1);
        how.push({ n: pick, w: weight.get(BOT), total, bot: true });
      } else {
        pick = key;
        how.push({ n: pick, w: weight.get(pick), total });
      }
    } else {
      pick = left[Math.floor(rnd() * left.length)];
      how.push({ n: pick, w: 0, total: 0 });
    }
    out.push(pick);
    left.splice(left.indexOf(pick), 1);
    for (const p of people) if (p.wishes.includes(pick)) p.score = Math.max(0, p.score - 1);
  }
  return { nums: out, how };
}

/* ---------- 名次 ----------
   players：[{ uid, seat, cells }]；rounds：每輪開出的號碼陣列（依序）；points：{ uid: 累計答題得分 }
   回傳每人：lines 目前連線數、fin 第幾輪達標（沒達標 null）、pts 答題總分、rank 名次（達標者才有，同輪同分並列） */
export function standings(players, rounds, n, need, points = {}) {
  const drawn = new Set();
  const res = players.map(p => ({ uid: p.uid, seat: p.seat, lines: 0, fin: null, pts: Number(points[p.uid]) || 0 }));
  rounds.forEach((nums, ri) => {
    nums.forEach(v => drawn.add(v));
    res.forEach((r, i) => {
      if (r.fin != null || !players[i].cells) return;
      r.lines = completed(players[i].cells, n, drawn).length;
      if (r.lines >= need) r.fin = ri + 1;
    });
  });
  res.forEach((r, i) => { if (players[i].cells) r.lines = completed(players[i].cells, n, drawn).length; });
  res.sort((a, b) => {
    const fa = a.fin != null, fb = b.fin != null;
    if (fa !== fb) return fa ? -1 : 1;
    if (fa && a.fin !== b.fin) return a.fin - b.fin;
    return (fa ? 0 : b.lines - a.lines) || b.pts - a.pts || a.seat - b.seat;
  });
  let rank = 0, prev = null;
  res.forEach((r, i) => {
    if (r.fin == null) { r.rank = null; return; }
    const key = r.fin + ':' + r.pts;
    if (key !== prev) { rank = i + 1; prev = key; }
    r.rank = rank;
  });
  return res;
}

/* ---------- 小工具 ---------- */
export const esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
export const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const gameId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/* 用字串當種子的亂數（同一輪的動畫細節，大螢幕與平板算出來一樣） */
export function seeded(str) {
  let h = 2166136261;
  for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const COLOURS = ['#ffd34d', '#5ab8ff', '#ff7ab6', '#8cf06a', '#c9a6ff', '#ff9a4d', '#4fe0b0', '#ff6b6b'];
export const seatColour = seat => COLOURS[(Number(seat) || 0) % COLOURS.length];
/* 預估一場要幾輪（粗估：隨機開號下，平均要開多少號碼才有一半的人達標） */
export function estimateRounds(s, trials = 200) {
  const n = s.size, need = s.lines, rnd = seeded('est' + n + need);
  let tot = 0;
  for (let t = 0; t < trials; t++) {
    const cells = shuffle(Array.from({ length: n * n }, (_, i) => i + 1), rnd);
    const order = shuffle(Array.from({ length: n * n }, (_, i) => i + 1), rnd);
    const drawn = new Set();
    let k = 0;
    while (k < order.length && completed(cells, n, drawn).length < need) drawn.add(order[k++]);
    tot += k;
  }
  // 有「希望號碼」時，答對的人會比隨機快不少，估 0.7 倍
  return Math.max(1, Math.round(tot / trials * 0.7 / s.per));
}
