/* 滾滾迷宮 — 關卡（不碰畫面，node 可直接測試，見 .dev/tm-test.mjs）
   格寬 1，左下角格 (0,0)、y 向上；格子中心是整數座標。每關由固定的種子產生，所有平板與大螢幕算出來都一樣。
   迷宮是樹狀（沒有繞路），所以主線上的中繼站一定會經過；岔路上另外放幾個。 */
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const BALL_R = 0.2, HOLE_R = 0.23, WALL = 0.12;
/* w,h 格數；main 主線中繼站、side 岔路中繼站；holes 洞；voids 深淵格；seed 由 .dev/tm-test.mjs search 找出 */
export const LEVELS = [
  { w: 6, h: 4, main: 2, side: 1, holes: 2, voids: 0, seed: 21 },
  { w: 6, h: 4, main: 2, side: 1, holes: 3, voids: 2, seed: 1547 },
  { w: 7, h: 4, main: 2, side: 2, holes: 3, voids: 2, seed: 3111 },
  { w: 7, h: 4, main: 2, side: 2, holes: 5, voids: 3, seed: 4327 },
  { w: 8, h: 5, main: 3, side: 2, holes: 5, voids: 3, seed: 105 },
  { w: 8, h: 5, main: 3, side: 2, holes: 6, voids: 5, seed: 3937 },
  { w: 8, h: 5, main: 3, side: 2, holes: 8, voids: 6, seed: 2189 },
  { w: 9, h: 5, main: 3, side: 2, holes: 9, voids: 7, seed: 1289 },
  { w: 10, h: 6, main: 4, side: 2, holes: 9, voids: 7, seed: 1878 },
  { w: 10, h: 6, main: 4, side: 2, holes: 11, voids: 10, seed: 4582 },
  { w: 10, h: 6, main: 4, side: 2, holes: 13, voids: 12, seed: 1824 },
  { w: 10, h: 6, main: 4, side: 2, holes: 15, voids: 13, seed: 1864 }
];
const rng = seed => { let a = (seed + 1) * 0x9E3779B1 >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/* 產生一張迷宮；條件湊不齊時回傳 null */
export function generate(def, seed) {
  const { w, h } = def, R = rng(seed), id = (x, y) => y * w + x, xy = c => [c % w, Math.floor(c / w)], N = w * h;
  const adj = Array.from({ length: N }, () => new Set()), start = id(0, h - 1), goal = id(w - 1, 0);
  const around = c => { const [x, y] = xy(c); return DIRS.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h).map(([a, b]) => id(a, b)); };
  const stack = [start], seen = new Set([start]);
  while (stack.length) {
    const k = R() < 0.7 ? stack.length - 1 : Math.floor(R() * stack.length), c = stack[k], o = around(c).filter(n => !seen.has(n));
    if (!o.length) { stack.splice(k, 1); continue; }
    const n = o[Math.floor(R() * o.length)]; adj[c].add(n); adj[n].add(c); seen.add(n); stack.push(n);
  }
  const prev = new Map([[start, -1]]), q = [start];
  for (const c of q) for (const n of adj[c]) if (!prev.has(n)) { prev.set(n, c); q.push(n); }
  const path = []; for (let c = goal; c !== -1; c = prev.get(c)) path.unshift(c);
  const len = path.length, on = new Set(path);
  if (len < N * 0.36 || len > N * 0.62) return null;
  // 從死路末端往回拆成深淵
  const voids = new Set();
  while (voids.size < def.voids) {
    const lv = [];
    for (let c = 0; c < N; c++) if (!voids.has(c) && adj[c].size === 1 && !on.has(c)) lv.push([-around(c).filter(n => voids.has(n)).length + R(), c]);
    if (!lv.length) return null;
    const c = lv.sort((a, b) => a[0] - b[0])[0][1];
    voids.add(c); for (const n of adj[c]) adj[n].delete(c); adj[c].clear();
  }
  // 中繼站：主線平均分布，岔路放在離主線站最遠的死路
  const main = [];
  for (let i = 1; i <= def.main; i++) {
    const t = Math.round(i * (len - 1) / (def.main + 1)), j = [t, t - 1, t + 1].find(k => k > 1 && k < len - 2 && adj[path[k]].size === 2 && !main.includes(path[k]));
    if (j === undefined) return null; main.push(path[j]);
  }
  const D = (a, b) => dist(xy(a), xy(b)), leaf = [];
  for (let c = 0; c < N; c++) if (adj[c].size === 1 && c !== start && c !== goal) leaf.push(c);
  leaf.sort((a, b) => Math.min(...main.map(m => D(b, m))) - Math.min(...main.map(m => D(a, m))) || a - b);
  const side = []; for (const c of leaf) if (side.length < def.side && side.every(s => D(s, c) >= 3) && !main.some(m => adj[m].has(c))) side.push(c);
  if (side.length < def.side) return null;
  const stations = [...main, ...side], spots = [start, goal, ...stations];
  // 洞：先放死路，再放轉角或牆邊（留一條過得去的縫）
  const holes = [], used = new Set(), safe = new Set([...spots, path[1], path[len - 2]]);
  for (const c of shuffle(leaf.filter(c => !side.includes(c)), R)) if (holes.length < Math.ceil(def.holes * 0.4)) { holes.push(xy(c)); used.add(c); }
  const cand = []; for (let c = 0; c < N; c++) if (adj[c].size === 2 && !safe.has(c)) cand.push(c);
  shuffle(cand, R);
  for (const gap of [2, 1]) for (const c of cand) {
    if (holes.length >= def.holes) break;
    if (used.has(c) || [...used].some(u => D(u, c) < gap)) continue;
    const [x, y] = xy(c), shut = DIRS.filter(([a, b]) => { const X = x + a, Y = y + b; return X < 0 || Y < 0 || X >= w || Y >= h || (!adj[c].has(id(X, Y)) && !voids.has(id(X, Y))); });
    if (!shut.length) continue;
    let ox = 0, oy = 0; for (const [a, b] of shut) { ox += a; oy += b; }
    if (!ox && !oy) [ox, oy] = shut[Math.floor(R() * shut.length)];
    holes.push([x + ox * 0.21, y + oy * 0.21]); used.add(c);
  }
  if (holes.length < def.holes) return null;
  const links = new Set(); adj.forEach((s, c) => s.forEach(n => links.add(c + '-' + n)));
  const lv = { w, h, seed, start: xy(start), goal: xy(goal), path: path.map(xy), stations: stations.map(xy), mainN: main.length, holes, voids: [...voids].map(xy), cells: [] };
  lv.isVoid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && voids.has(id(x, y));
  lv.isFloor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !voids.has(id(x, y));
  for (let c = 0; c < N; c++) if (!voids.has(c)) lv.cells.push(xy(c));
  lv.walls = wallRuns(lv, (a, b) => links.has(id(...a) + '-' + id(...b)));
  let edge = 0; for (const c of path) edge += around(c).filter(n => voids.has(n)).length;
  let gap = 99; spots.forEach((a, i) => spots.slice(0, i).forEach(b => { gap = Math.min(gap, D(a, b)); }));
  lv.score = gap * 3 + Math.min(edge, 5) * 1.2 + holes.filter(([x, y]) => on.has(id(Math.round(x), Math.round(y)))).length;
  return lv;
}
/* 牆：把相鄰的牆段接成長牆；緊鄰深淵的邊沒有護欄。回傳 { x, y 中心, len, v 是否直向, outer } */
function wallRuns(lv, linked) {
  const { w, h } = lv, set = new Set();
  for (let x = 0; x <= w; x++) for (let y = 0; y <= h; y++) for (const v of [1, 0]) {
    if (v ? y === h : x === w) continue;
    const a = v ? [x - 1, y] : [x, y - 1], b = [x, y];
    if (lv.isVoid(...a) || lv.isVoid(...b)) continue;
    const A = lv.isFloor(...a), B = lv.isFloor(...b);
    if (A || B) if (!(A && B && linked(a, b))) set.add(`${v},${x},${y}`);
  }
  const out = [];
  for (const k of set) {
    const [v, x, y] = k.split(',').map(Number), at = i => `${v},${v ? x : x + i},${v ? y + i : y}`;
    if (set.has(at(-1))) continue;
    let n = 1; while (set.has(at(n))) n++;
    out.push({ v: !!v, len: n + WALL, x: v ? x - 0.5 : x - 0.5 + n / 2, y: v ? y - 0.5 + n / 2 : y - 0.5, outer: v ? x === 0 || x === w : y === 0 || y === h });
  }
  return out;
}
/* 左右翻轉：第 13 關起重複使用前面的關卡，但左右相反 */
function mirror(lv) {
  const X = p => [lv.w - 1 - p[0], p[1]];
  return { ...lv, start: X(lv.start), goal: X(lv.goal), path: lv.path.map(X), stations: lv.stations.map(X), holes: lv.holes.map(X), voids: lv.voids.map(X), cells: lv.cells.map(X),
    walls: lv.walls.map(k => ({ ...k, x: lv.w - 1 - k.x })), isVoid: (x, y) => lv.isVoid(lv.w - 1 - x, y), isFloor: (x, y) => lv.isFloor(lv.w - 1 - x, y) };
}
const cache = new Map();
/* n 從 1 開始 */
export function levelAt(n) {
  if (!cache.has(n)) {
    const i = (n - 1) % LEVELS.length, lv = generate(LEVELS[i], LEVELS[i].seed);
    cache.set(n, Object.assign(Math.floor((n - 1) / LEVELS.length) % 2 ? mirror(lv) : lv, { n }));
  }
  return cache.get(n);
}
/* 要點亮幾站終點才出現：half 約一半、std 約六成、all 全部；至少 2 站 */
export const NEEDS = { half: '約一半', std: '約六成', all: '全部' };
export const needOf = (lv, rule) => { const n = lv.stations.length; return Math.max(2, rule === 'all' ? n : Math.ceil(n * (rule === 'half' ? 0.5 : 0.6) - 1e-9)); };
