/* 滾球迷宮 — 關卡（不碰畫面，node 可直接測試）
   單位：直線通道寬 1；座標從左下角 (0,0) 起，x 右、y 上，整張迷宮在 0～w、0～h。
   迷宮由「格子」組成，格子可以是任何形狀（方形、斜向、六角、圓弧），相鄰的格子共用一條邊；沒打通的邊就是牆。
   八種樣式：grid 直角、snake 蛇行彎道、diag 斜向（任意角度）、hex 蜂巢、ring 環形跑道、fan 扇形彎道、disc 圓形、spiral 漩渦（從外圈一路捲進中心）。
   300 關的參數與種子在 tm-seeds.js（由 .dev/tm-build.mjs 產生並依實際滾球難度排序），每台平板算出來的迷宮都一樣。
   迷宮連同傳送點是樹狀（沒有繞路），所以主線上的中繼站一定會經過。
   立體關卡：坡道（2 格長）→ 高架橋 → 從橋尾掉到下層的另一區；下層有傳送點可以回到橋上。橋下的下層通道照常可走。
   點的第三個數字是樓層：1＝高架橋上，沒有或 0＝下層。DECK＝橋面高度。 */
import { SEEDS } from './tm-seeds.js?v=tm4';
export const BALL_R = 0.2, HOLE_R = 0.23, WALL = 0.12, PORTAL_R = 0.3, DECK = 0.75, MAX_Q = 10, REACH = 0.5;   // REACH：球碰到中繼站圓盤就算到
export const FAMS = { grid: '直角迷宮', snake: '蛇行彎道', diag: '斜向迷宮', hex: '蜂巢迷宮', ring: '環形跑道', fan: '扇形彎道', disc: '圓形迷宮', spiral: '漩渦迷宮' };
const rng = seed => { let a = (seed + 1) * 0x9E3779B1 >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = e => e.length % 2 ? e[(e.length - 1) / 2] : [(e[e.length / 2 - 1][0] + e[e.length / 2][0]) / 2, (e[e.length / 2 - 1][1] + e[e.length / 2][1]) / 2];

/* ---------- 八種樣式的格子：{ c 中心, e:[邊，每條邊是一串點，繞一圈] } ---------- */
const line = (a, b, n = 1) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
const arc = (ox, oy, r, a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 7.5)); return Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [ox + r * Math.cos(t), oy + r * Math.sin(t)]; }); };
const polyCell = (c, v, n = 1) => ({ c, e: v.map((p, i) => line(p, v[(i + 1) % v.length], n)) });
function sector(ox, oy, r0, r1, a, b, split) {   // 圓弧格；外側的弧依外圈的格數切開
  const m = (a + b) / 2 * Math.PI / 180, r = (r0 + r1) / 2, e = [], pt = (q, t) => arc(ox, oy, q, t, t + 1)[0];
  for (let i = 0; i < split; i++) e.push(arc(ox, oy, r1, a + (b - a) * i / split, a + (b - a) * (i + 1) / split));
  e.push(line(pt(r1, b), pt(r0, b)), arc(ox, oy, r0, a, b).reverse(), line(pt(r0, a), pt(r1, a)));
  return { c: [ox + r * Math.cos(m), oy + r * Math.sin(m)], e };
}
const SHAPES = {
  grid(a, b) { const o = []; for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) o.push(polyCell([x + .5, y + .5], [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]])); return o; },
  snake(L, nd, R) {   // 蛇行彎道：nd 的整數＝幾條平行的直道 n（每條 L 格）、小數第一位＝幾個門 doors，兩端用半圓接起來；起點和終點是圓頭。doors：改道的門，兩條直道中間打通、原本的迴轉處封起來變死路
    const n = Math.floor(nd + .01), doors = Math.round((nd - n) * 10), H = 1.06, o = [], id = {}, links = [], tall = n > L, put = (k, c, e) => { id[k] = o.length; o.push({ c, e }); }, X = L * H, link = (a, b) => links.push([id[a], id[b]]);
    for (let y = 0; y < n; y++) for (let x = 0; x < L; x++) put('c' + x + '_' + y, [(x + .5) * H, (y + .5) * H], polyCell([0, 0], [[x * H, y * H], [(x + 1) * H, y * H], [(x + 1) * H, (y + 1) * H], [x * H, (y + 1) * H]]).e);
    const row = y => Array.from({ length: L }, (_, x) => 'c' + (y % 2 ? L - 1 - x : x) + '_' + y), cap = (k, x, y, d) => put(k, [x + d * H * .06, (y + .5) * H], [line([x, y * H], [x, (y + 1) * H]), d > 0 ? arc(x, (y + .5) * H, H / 2, 90, -90) : arc(x, (y + .5) * H, H / 2, 90, 270)]), cut = new Set();
    cap('s', 0, 0, -1); cap('g', n % 2 ? X : 0, n - 1, n % 2 ? 1 : -1);
    for (let y = 0; y < n - 1; y++) { const r = y % 2 === 0, x = r ? X : 0, C = [x, (y + 1) * H], q = H * .43, d = r ? 1 : -1, b = r ? 0 : 180;
      put('a' + y, [x + d * q, C[1] - q], [line(C, [x, y * H]), arc(x, C[1], H, r ? -90 : 270, b), line([x + d * H, C[1]], C)]); put('b' + y, [x + d * q, C[1] + q], [line(C, [x + d * H, C[1]]), arc(x, C[1], H, b, 90), line([x, (y + 2) * H], C)]); }
    for (let k = 0; k < doors; k++) { const y = Math.floor(R() * (n - 1)), x = y % 2 === 0 ? Math.floor(R() * (L - 1.5)) : L - 1 - Math.floor(R() * (L - 1.5)); if ([...cut].some(c => Math.abs(c - y) < 2)) continue; cut.add(y); link('c' + x + '_' + y, 'c' + x + '_' + (y + 1)); }
    link('s', row(0)[0]); link(row(n - 1)[L - 1], 'g'); for (let y = 0; y < n; y++) { row(y).slice(1).forEach((c, k) => link(row(y)[k], c)); if (y < n - 1) { link(row(y)[L - 1], 'a' + y); link('b' + y, row(y + 1)[0]); if (!cut.has(y)) link('a' + y, 'b' + y); } }
    if (tall) o.forEach(c => { const t = ([x, y]) => [y, x]; c.c = t(c.c); c.e = c.e.map(e => e.map(t)); });
    o.plan = { start: id.s, goal: id.g, links, side: [], chain: !cut.size }; return o;
  },
  disc(K, n3, R) {   // 圓形迷宮：同心圓，中心圓室是終點
    const n = [0, 6, 12, n3], r0 = .72, t = R() * 60, sx = 1 + R() * .28, o = [{ c: [0, 0], e: [0, 1, 2, 3, 4, 5].map(i => arc(0, 0, r0, t + i * 60, t + i * 60 + 60)) }];
    for (let k = 1; k <= K; k++) { const d = 360 / n[k], sp = k < K ? n[k + 1] / n[k] : 1; for (let i = 0; i < n[k]; i++) o.push(sector(0, 0, r0 + k - 1, r0 + k, t + d * i, t + d * (i + 1), sp)); }
    return o.map(c => ({ c: [c.c[0] * sx, c.c[1]], e: c.e.map(e => e.map(([x, y]) => [x * sx, y])) }));
  },
  diag(a, b, R) {   // 任意角度的斜向通道：把網格每 2～3 格的節點隨意推歪（節點之間是直線），再整張轉一個隨機角度
    const S = 1.1, t = (R() < .5 ? -1 : 1) * (18 + R() * 54) * Math.PI / 180, X = Math.round(a / S) + Math.round(b / S) + 2, Y = X;
    const cuts = n => { const o = [0]; while (o[o.length - 1] < n) { const v = o[o.length - 1] + 2 + Math.floor(R() * 2); o.push(n - v < 2 ? n : v); } return o; }, U = cuts(X), V = cuts(Y), J = V.map(() => U.map(() => [R() * 2 - 1, R() * 2 - 1]));
    const c = Math.cos(t), s = Math.sin(t), at = (o, v) => { let k = 0; while (k < o.length - 2 && v >= o[k + 1]) k++; return [k, (v - o[k]) / (o[k + 1] - o[k])]; };
    for (let amp = .85; ; amp *= .92) {
      const P = (x, y) => { const [i, u] = at(U, x), [j, v] = at(V, y), q = k => (J[j][i][k] * (1 - u) + J[j][i + 1][k] * u) * (1 - v) + (J[j + 1][i][k] * (1 - u) + J[j + 1][i + 1][k] * u) * v, gx = (x - X / 2) * S + q(0) * amp, gy = (y - Y / 2) * S + q(1) * amp; return [gx * c - gy * s, gx * s + gy * c]; };
      const o = []; for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const v = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)]; if (v.every(p => Math.abs(p[0]) < a / 2 + .15 && Math.abs(p[1]) < b / 2 + .15)) o.push(polyCell([0, 1].map(k => (v[0][k] + v[1][k] + v[2][k] + v[3][k]) / 4), v)); }
      if (amp < .1 || o.every(q => q.e.every((e, i) => { const f = q.e[(i + 2) % 4]; return Math.min(segDist(...e[0], ...f), segDist(...e[1], ...f)) > .86; }))) return o;   // 通道不能太窄
    }
  },
  hex(a, b) {
    const W = 1.3, r = W / Math.sqrt(3), o = [];
    for (let j = 0; j < b; j++) for (let i = 0; i < a - (j & 1); i++) { const x = W * (i + (j & 1) / 2), y = j * W * Math.sqrt(3) / 2; o.push(polyCell([x, y], [0, 1, 2, 3, 4, 5].map(k => [x + r * Math.cos((30 + 60 * k) * Math.PI / 180), y + r * Math.sin((30 + 60 * k) * Math.PI / 180)]))); }
    return o;
  },
  ring(L, K) {   // 同心的跑道：中間 L 格直線、兩端半圓，共 K 圈
    const n = [0, 2, 4, 8, 8], X = L / 2, o = [];
    for (let i = 0; i < L; i++) {
      const x = -X + i, e = [line([x, -.5], [x + 1, -.5])];
      if (i === L - 1) e.push(arc(X, 0, .5, -90, 0), arc(X, 0, .5, 0, 90)); else e.push(line([x + 1, -.5], [x + 1, .5]));
      e.push(line([x + 1, .5], [x, .5])); if (!i) e.push(arc(-X, 0, .5, 90, 180), arc(-X, 0, .5, 180, 270)); else e.push(line([x, .5], [x, -.5]));
      o.push({ c: [x + .5, 0], e });
    }
    for (let k = 1; k <= K; k++) {
      const a = k - .5, b = k + .5, sp = k < K ? n[k + 1] / n[k] : 1, d = 180 / n[k];
      for (let i = 0; i < L; i++) { const x = -X + i; o.push(polyCell([x + .5, k], [[x, a], [x + 1, a], [x + 1, b], [x, b]]), polyCell([x + .5, -k], [[x, -b], [x + 1, -b], [x + 1, -a], [x, -a]])); }
      for (let i = 0; i < n[k]; i++) o.push(sector(X, 0, a, b, -90 + d * i, -90 + d * (i + 1), sp), sector(-X, 0, a, b, 90 + d * i, 90 + d * (i + 1), sp));
    }
    return o;
  },
  fan(K) {   // 半圓：中心半圓一格，外面 K-1 圈
    const n = [0, 3, 6, 6, 12, 12], o = [{ c: [0, .45], e: [line([-1, 0], [1, 0]), arc(0, 0, 1, 0, 60), arc(0, 0, 1, 60, 120), arc(0, 0, 1, 120, 180)] }];
    for (let k = 1; k < K; k++) { const d = 180 / n[k], sp = k < K - 1 ? n[k + 1] / n[k] : 1; for (let i = 0; i < n[k]; i++) o.push(sector(0, 0, k, k + 1, d * i, d * (i + 1), sp)); }
    return o;
  },
  spiral(rad, arms, R) {   // 漩渦：通道寬 1，越往中心彎得越急；中心圓室是終點。兩條臂時，第二條是死路，由一個門接到主線
    const A = 36, c0 = .55, turn = R() * Math.PI * 2, sx = 1.08 + R() * .27, T = Math.round((rad - c0 - 1) / arms * A), r = q => c0 + arms * q / A, o = [], ids = [];
    const pt = (q, m, k) => { const t = (q / A + m / arms) * Math.PI * 2 + turn, d = r(q) + k; return [d * Math.cos(t) * sx, d * Math.sin(t)]; }, curve = (q, m, k) => [pt(q, m, k), pt(q + .5, m, k), pt(q + 1, m, k)], range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    const hub = range(0, arms).flatMap(m => [...range(0, A / arms).map(q => curve(q, m, 0)), [pt(A / arms, m, 0), pt(0, m + 1, 0)]]), H = hub.map(e => e[0]);
    let S = 0, X = 0, Y = 0; H.forEach((a, i) => { const b = H[(i + 1) % H.length], k = a[0] * b[1] - a[1] * b[0]; S += k; X += (a[0] + b[0]) * k; Y += (a[1] + b[1]) * k; }); o.push({ c: [X / S / 3, Y / S / 3], e: hub });
    for (let m = 0; m < arms; m++) { ids[m] = []; for (let q = 0; q < T;) {
      let n = Math.max(1, Math.round(1.15 / ((r(q) + .6) * Math.PI * 2 / A))); if (T - q - n < n * .6) n = T - q; const b = q + n; ids[m].push(o.length);
      o.push({ c: pt(q + n / 2, m, .5), e: [...range(q, b).map(i => curve(i, m, 1)), [pt(b, m, 1), pt(b, m, 0)], ...range(q, b).reverse().map(i => curve(i, m, 0).reverse()), [pt(q, m, 0), pt(q, m, 1)]] }); q = b;
    } }
    const links = ids.flatMap(l => l.slice(1).map((c, i) => [l[i], c])); links.push([0, ids[0][0]]); o.plan = { start: ids[0][ids[0].length - 1], goal: 0, links, side: ids[1] || [] }; return o;
  }
};

const inPoly = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
export function segDist(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }
const lineDist = (x, y, p) => { let m = 1e9; for (let i = 1; i < p.length; i++) m = Math.min(m, segDist(x, y, p[i - 1], p[i])); return m; };

/* 產生一張迷宮；條件湊不齊時回傳 null。def：{ f 樣式, a, b 大小, holes, voids, portals, decks 立體路線, fans 風扇, seed } */
export function generate(def) {
  const R = rng(def.seed), raw = SHAPES[def.f](def.a, def.b, R), fx = R() < .5 ? -1 : 1, fy = def.f === 'fan' ? 1 : R() < .5 ? -1 : 1;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; raw.forEach(c => c.e.forEach(e => e.forEach(([x, y]) => { x0 = Math.min(x0, x * fx); x1 = Math.max(x1, x * fx); y0 = Math.min(y0, y * fy); y1 = Math.max(y1, y * fy); })));
  const mv = ([x, y]) => [x * fx - x0, y * fy - y0], cells = raw.map(c => ({ c: mv(c.c), e: c.e.map(e => ({ p: e.map(mv), to: -1 })) })), N = cells.length, w = x1 - x0, h = y1 - y0;
  cells.forEach((c, i) => { c.i = i; c.poly = c.e.flatMap(e => e.p.slice(0, -1)); c.e.forEach(e => { e.m = mid(e.p); e.d = [e.m[0] - c.c[0], e.m[1] - c.c[1]]; }); });
  for (let i = 0; i < N; i++) for (const e of cells[i].e) if (e.to < 0) for (let j = i + 1; j < N && e.to < 0; j++) if (D(cells[i].c, cells[j].c) < 3) for (const g of cells[j].e) if (g.to < 0 && D(e.m, g.m) < .02) { e.to = j; g.to = i; break; }
  const near = i => cells[i].e.filter(e => e.to >= 0).map(e => e.to), C = i => cells[i].c;
  // 起點與終點：對角兩端；環形和扇形有時以中心為終點
  const s = [[1, 1], [-1, 1], [1, -1], [-1, -1]][Math.floor(R() * 4)], rank = i => (C(i)[0] - w / 2) / w * s[0] + (C(i)[1] - h / 2) / h * s[1], order = cells.map(c => c.i).sort((a, b) => rank(a) - rank(b) || a - b), plan = raw.plan, start = plan ? plan.start : order[0];
  const goal = plan ? plan.goal : def.f === 'disc' ? 0 : (def.f === 'ring' || def.f === 'fan') && R() < .4 ? (def.f === 'ring' ? Math.floor(def.a / 2) : 0) : order[N - 1];
  const unit = d => { const n = Math.hypot(...d) || 1; return [d[0] / n, d[1] / n]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], pick = a => a[Math.floor(R() * a.length)];
  // 立體路線：先決定 坡道 2 格 → 橋面數格 → 掉到哪一格，再長出下層的迷宮
  const lay = def.decks ? layDeck() : null; if (def.decks && !lay) return null;
  function layDeck() {
    for (let t = 0; t < 40; t++) {
      const used = new Set([start, goal]), r1 = pick(cells).i; if (used.has(r1)) continue; const a0 = pick(near(r1)); if (a0 === goal) continue; used.add(a0).add(r1);
      const list = [a0, r1], k = 3 + Math.floor(R() * 3);
      while (list.length < k + 4) { const c = list[list.length - 1], u = unit([C(c)[0] - C(list[list.length - 2])[0], C(c)[1] - C(list[list.length - 2])[1]]), o = near(c).filter(n => !used.has(n) && dot(u, unit([C(n)[0] - C(c)[0], C(n)[1] - C(c)[1]])) > (list.length < 4 ? .6 : -.2)); if (!o.length) break; const n = pick(o); list.push(n); used.add(n); }
      if (list.length < k + 4) continue; const u = list.slice(3, -1), j = Math.floor(R() * (u.length - 1)), s = pick(near(u[j]).filter(n => !used.has(n))); if (s === undefined) continue;
      const q = [start], ok = new Set(q); for (const c of q) for (const n of near(c)) if (!ok.has(n) && n !== r1 && n !== list[2]) { ok.add(n); q.push(n); } if (ok.size < N - 2) continue;
      return { a0, ramp: [r1, list[2]], u, d: list[list.length - 1], s, j };
    }
    return null;
  }
  const ramp = new Set(lay?.ramp), adj = cells.map(() => new Set()), stack = [start], seen = new Set([start, ...ramp]);
  if (plan) {
    stack.length = 0; const link = (a, b) => { adj[a].add(b); adj[b].add(a); }; plan.links.forEach(l => link(...l)); cells.forEach(c => seen.add(c.i));
    if (plan.side.length) { const d = pick(plan.side.slice(1, -1).flatMap(i => near(i).filter(n => n && n !== start && !plan.side.includes(n)).map(n => [i, n]))); if (!d) return null; link(...d); }   // 死路那條臂的門
  }
  while (stack.length) {
    const k = R() < .72 ? stack.length - 1 : Math.floor(R() * stack.length), c = stack[k], o = near(c).filter(n => !seen.has(n));
    if (!o.length) { stack.splice(k, 1); continue; } const n = o[Math.floor(R() * o.length)]; adj[c].add(n); adj[n].add(c); seen.add(n); stack.push(n);
  }
  if (seen.size < N || N < (plan ? 14 : 24)) return null;
  // drops：從橋上這一格可以掉到下層哪幾格（單向）
  const twin = new Map(), pairs = [], drops = new Map(), keep = new Set(), under = new Set(), go = c => [...adj[c], ...(twin.has(c) ? [twin.get(c)] : []), ...(drops.get(c) || [])];
  const reach = (from, skip = -1) => { const t = new Set([from]); for (const c of t) for (const n of go(c)) if (n !== skip) t.add(n); return t; };
  const reachBack = to => { const rev = cells.map(() => []), t = new Set([to]); cells.forEach(c => go(c.i).forEach(n => rev[n].push(c.i))); for (const c of t) for (const n of rev[c]) t.add(n); return t; };
  const route = () => { const prev = new Map([[start, -1]]), q = [start]; for (const c of q) for (const n of go(c)) if (!prev.has(n)) { prev.set(n, c); q.push(n); } const p = []; if (!prev.has(goal)) return null; for (let c = goal; c !== -1; c = prev.get(c)) p.unshift(c); return p; };
  if (lay) {
    const p = route(), par = new Map([[start, -1]]), q = [start]; for (const c of q) for (const n of adj[c]) if (!par.has(n)) { par.set(n, c); q.push(n); }
    const at = c => { while (!p.includes(c)) c = par.get(c); return p.indexOf(c); }, ia = at(lay.a0), id = at(lay.d); if (ia >= id) return null;
    const i = ia + Math.floor(R() * (id - ia)); adj[p[i]].delete(p[i + 1]); adj[p[i + 1]].delete(p[i]);   // 下層切成兩區，要走橋才過得去
    const far = reach(lay.d), link = (a, b) => { adj[a].add(b); adj[b].add(a); }, node = b => { const i = cells.length; cells.push({ i, c: [...cells[b].c, 1], e: cells[b].e, poly: cells[b].poly, up: b }); adj.push(new Set()); under.add(b); return i; };
    const U = lay.u.map(node), spur = node(lay.s); link(lay.a0, lay.ramp[0]); link(lay.ramp[0], lay.ramp[1]); link(lay.ramp[1], U[0]); for (let k = 1; k < U.length; k++) link(U[k - 1], U[k]); link(U[lay.j], spur);
    drops.set(U[U.length - 1], [lay.d]); keep.add(lay.d).add(lay.a0);
    let open = 0; for (const u of U.slice(0, -1)) for (const e of cells[u].e) if (e.to >= 0 && open < 2 && !under.has(e.to) && !ramp.has(e.to) && !keep.has(e.to) && e.to !== start && e.to !== goal && R() < .3) { drops.set(u, [...(drops.get(u) || []), e.to]); keep.add(e.to); open++; }   // 橋邊沒有護欄的地方
    const back = pick([...far].filter(c => adj[c].size === 1 && c !== goal && !keep.has(c) && !under.has(c) && !adj[c].has(goal) && D(C(c), C(spur)) > 1.6)); if (back === undefined) return null;
    twin.set(back, spur); twin.set(spur, back); pairs.push([back, spur]); Object.assign(lay, { U, spur });
  }
  // 傳送點：主線中間切斷一處，兩邊各挑一個死路放同色傳送點接起來，所以一定要用到
  const voids = new Set(), chainOnly = plan && (plan.chain ?? !plan.side.length);
  for (let k = 0; chainOnly && k < def.portals; k++) {   // 單臂漩渦：通道斷掉三格變成深淵，用傳送點跳過去
    const p = route(), n = p.length, i = Math.round(n * (def.portals > 1 ? [.26, .62][k] : .3 + R() * .35)), gap = p.slice(i + 1, i + 4), a = p[i], b = p[i + 4]; if (i < 2 || i + 6 > n || [a, b, ...gap].some(c => twin.has(c))) return null;
    for (const c of gap) { voids.add(c); for (const q of adj[c]) adj[q].delete(c); adj[c].clear(); } twin.set(a, b); twin.set(b, a); pairs.push([a, b]);
  }
  for (let k = 0; !chainOnly && k < def.portals; k++) {
    const p = route(), cuts = []; for (let i = Math.floor(p.length * .2); i < Math.ceil(p.length * .8); i++) if (i + 1 < p.length && p[i] < N && p[i + 1] < N && !ramp.has(p[i]) && !ramp.has(p[i + 1]) && adj[p[i]].has(p[i + 1])) cuts.push(i);
    let ok = false;
    for (const i of shuffle(cuts, R)) {
      const a = p[i], b = p[i + 1]; adj[a].delete(b); adj[b].delete(a);
      const S = reach(start), G = reachBack(goal), leaf = (set, o) => shuffle([...set].filter(c => c < N && !o.has(c) && adj[c].size === 1 && c !== start && c !== goal && !twin.has(c) && !keep.has(c) && !under.has(c) && !ramp.has(c) && !adj[c].has(start) && !adj[c].has(goal)), R);
      const u = S.has(goal) ? undefined : leaf(S, G)[0], v = u === undefined ? undefined : leaf(G, S).find(c => D(C(c), C(u)) > 2.4);
      if (v !== undefined && S.size > 5 && G.size > 5) { twin.set(u, v); twin.set(v, u); pairs.push([u, v]); ok = true; break; }
      adj[a].add(b); adj[b].add(a);
    }
    if (!ok) return null;
  }
  const path = route(); if (!path) return null; const on = new Set(path), len = path.length; if (len < N * .28 || (!plan && len > N * (lay ? .85 : .72)) || len < 8) return null;
  // 從死路末端往回拆成深淵
  while (voids.size < def.voids) {
    const lv = cells.filter(c => c.i < N && !voids.has(c.i) && adj[c.i].size === 1 && !on.has(c.i) && !twin.has(c.i) && !keep.has(c.i) && !ramp.has(c.i)).map(c => [-near(c.i).filter(n => voids.has(n)).length + R(), c.i]); if (!lv.length) return null;
    const c = lv.sort((a, b) => a[0] - b[0])[0][1]; voids.add(c); for (const n of adj[c]) adj[n].delete(c); adj[c].clear();
  }
  // 每個地方都要到得了，也回得去（答錯太多時要能回頭）
  const total = cells.length - voids.size; if (reach(start).size < total || reachBack(start).size < total) return null;
  if (lay && reach(start, lay.ramp[1]).has(goal)) return null;   // 一定要走過高架橋，不能被別的傳送點繞過
  // 中繼站 10 個位置：前兩個在一定會經過的格子上，其餘盡量分散、優先放死路；實際用前幾個由題數決定
  const dirTo = (a, b) => unit(cells[a].e.find(e => e.to === (cells[b].up ?? b))?.d || [0, 0]), beside = i => [...adj[i]].some(n => twin.has(n));   // 緊鄰傳送點的格子不放中繼站，才有距離可以再用傳送點
  const block = new Set([start, goal, ...twin.keys(), ...under, ...ramp, ...drops.keys()]);
  const must = i => { const a = path[i], p = path[i - 1], n = path[i + 1]; if (i < 2 || i > len - 3 || block.has(a) || beside(a) || !adj[a].has(p) || !adj[a].has(n) || dot(dirTo(a, p), dirTo(a, n)) >= .3) return false; return !reach(start, a).has(goal); };
  const spots = []; for (const f of [1 / 3, 2 / 3]) { const t = Math.round(f * (len - 1)), j = path.map((_, i) => i).filter(i => Math.abs(i - t) <= 4 && spots.every(k => Math.abs(path.indexOf(k) - i) > 2)).sort((a, b) => Math.abs(a - t) - Math.abs(b - t) || a - b).find(must); if (j === undefined) return null; spots.push(path[j]); }
  const free = cells.map(c => c.i).filter(i => i < N && !voids.has(i) && !block.has(i)), room = [...free, ...(lay?.U || []).filter(i => !drops.has(i))].filter(i => !beside(i));
  while (spots.length < MAX_Q) { let best = -1, bs = -1; for (const i of room) { if (spots.includes(i)) continue; const q = Math.min(...[...spots, start, goal].map(k => D(C(i), C(k)))) + (adj[i].size === 1 ? .8 : 0) + (on.has(i) ? 0 : .15); if (q > bs) { bs = q; best = i; } } if (best < 0 || spots.some(k => D(C(k), C(best)) < .85)) return null; spots.push(best); }
  // 洞：先放死路，再放轉角或牆邊（留一條過得去的縫）
  const holes = [], used = new Set(), safe = new Set([...block, ...spots, ...keep, path[1], path[len - 2]]), fits = (c, x, y) => inPoly(c.poly, x, y) && lineDist(x, y, [...c.poly, c.poly[0]]) > HOLE_R + .015;
  // 電風扇：裝在直線通道的側牆，往對面吹；對面是深淵的優先
  const fans = []; if (def.fans) {
    const o = []; for (const i of free) { if (safe.has(i) || adj[i].size !== 2) continue; const c = cells[i]; for (const e of c.e) { if (adj[i].has(e.to) || voids.has(e.to) || block.has(e.to) || spots.includes(e.to)) continue; const u = unit(e.d), f = c.e.find(q => dot(unit(q.d), u) < -.85); if (!f || adj[i].has(f.to) || [...adj[i]].some(n => Math.abs(dot(dirTo(i, n), u)) > .6)) continue; o.push([(voids.has(f.to) ? 1 : 0) + (on.has(i) ? .7 : 0) + R() * .6, i, e, f, u]); } }
    for (const [, i, e, f, u] of o.sort((a, b) => b[0] - a[0])) if (fans.length < def.fans && !used.has(i) && fans.every(q => D(q.at, e.m) > 1.6)) { used.add(i); if (e.to >= 0) used.add(e.to);   // 風扇的轉盤會蓋到隔壁一點點，隔壁不放洞、傳送點和中繼站
      fans.push({ at: e.m, d: [-u[0], -u[1]], len: D(e.m, f.m) }); }
    if (fans.length < def.fans) return null;
  }
  for (const i of shuffle(free.filter(i => adj[i].size === 1 && !safe.has(i)), R)) if (holes.length < Math.ceil(def.holes * .3) && fits(cells[i], ...C(i))) { holes.push(C(i)); used.add(i); }
  for (const gap of [1.9, .9]) for (const i of shuffle(free.filter(i => adj[i].size === 2 && !safe.has(i)), R)) {
    if (holes.length >= def.holes) break; if (used.has(i) || holes.some(h => D(h, C(i)) < gap)) continue;
    const c = cells[i], shut = c.e.filter(e => !adj[i].has(e.to) && !voids.has(e.to)); if (!shut.length) continue;
    let ox = 0, oy = 0; for (const e of shut) { const u = unit(e.d); ox += u[0]; oy += u[1]; } if (Math.hypot(ox, oy) < .3) [ox, oy] = unit(shut[Math.floor(R() * shut.length)].d); else if (Math.hypot(ox, oy) > 1.42) [ox, oy] = unit([ox, oy]);
    let q = .5; while (q > 0 && !fits(c, c.c[0] + ox * q, c.c[1] + oy * q)) q -= .02; if (q <= .1) continue;
    holes.push([c.c[0] + ox * q, c.c[1] + oy * q]); used.add(i);
  }
  if (holes.length < def.holes) return null;
  const floor = cells.filter(c => c.i < N && !voids.has(c.i) && !ramp.has(c.i)), edges = [], lips = [];
  for (const c of floor) for (const e of c.e) { if (e.to < 0) edges.push({ p: e.p, outer: true }); else if (voids.has(e.to)) lips.push(e.p); else if ((e.to > c.i || ramp.has(e.to)) && !adj[c.i].has(e.to)) edges.push({ p: e.p, outer: false }); }
  const lv = { def, f: def.f, w, h, start: C(start), goal: C(goal), spots: spots.map(C), holes, voids: [...voids].map(C), pathN: len, lips, walls: chain(edges), fans, deck: null,
    cells: floor.map(c => ({ c: c.c, poly: c.poly, holes: [] })), portals: pairs.map(([a, b]) => [C(a), C(b)]) };
  if (lay) {
    const rails = [], open = [], upOf = new Map([...lay.U, lay.spur].map(i => [cells[i].up, i])), [r1, r2] = lay.ramp, edge = (a, b) => cells[a].e.find(e => e.to === b), shape = i => ({ c: C(i).slice(0, 2), poly: cells[i].poly });
    for (const i of [...lay.U, lay.spur, r1, r2]) for (const e of cells[i].e) {
      const b = cells[i].up ?? i, to = upOf.get(e.to), isUp = i >= N;
      if (isUp ? drops.get(i)?.includes(e.to) : false) { open.push({ p: e.p, d: unit(e.d), main: i === lay.U[lay.U.length - 1] }); continue; }
      if (isUp ? (to !== undefined && adj[i].has(to)) || (e.to === r2 && adj[i].has(r2)) : adj[i].has(e.to) || (to !== undefined && adj[i].has(to))) continue;
      if (isUp && to !== undefined && e.to < b) continue;   // 兩格橋面共用的護欄只放一次
      rails.push({ p: e.p, outer: false });
    }
    lv.deck = { cells: [...lay.U, lay.spur].map(shape), ramps: [r1, r2].map(shape), walls: chain(rails), open, line: [edge(lay.a0, r1).m, C(r1), edge(r1, r2).m, C(r2), edge(r2, cells[lay.U[0]].up).m] };
  }
  for (const q of holes) lv.cells.find(c => inPoly(c.poly, ...q)).holes.push(q);
  return index(lv);
}
/* 把方向連續的牆段接成一整條 */
function chain(list) {
  const V = [], vid = p => { let i = V.findIndex(q => D(p, q) < .01); if (i < 0) i = V.push(p) - 1; return i; }, ends = new Map(), mate = list.map(() => [null, null]);
  list.forEach((k, i) => { const p = k.p, n = p.length, dir = (a, b) => { const l = D(a, b); return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; }; [[p[0], dir(p[0], p[1])], [p[n - 1], dir(p[n - 1], p[n - 2])]].forEach(([q, d], e) => { const v = vid(q); if (!ends.has(v)) ends.set(v, []); ends.get(v).push({ i, e, d }); }); });
  for (const E of ends.values()) { const c = []; for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) if (list[E[a].i].outer === list[E[b].i].outer) { const k = -(E[a].d[0] * E[b].d[0] + E[a].d[1] * E[b].d[1]); if (k > .92) c.push([k, E[a], E[b]]); } c.sort((a, b) => b[0] - a[0]).forEach(([, a, b]) => { if (!mate[a.i][a.e] && !mate[b.i][b.e]) { mate[a.i][a.e] = b; mate[b.i][b.e] = a; } }); }
  const done = new Set(), out = [];
  const walk = (i, e) => { const pts = []; while (!done.has(i)) { done.add(i); const p = e ? list[i].p.slice().reverse() : list[i].p; pts.push(...(pts.length ? p.slice(1) : p)); const m = mate[i][e ? 0 : 1]; if (!m) break; i = m.i; e = m.e; } return pts; };
  const push = (p, outer) => { const q = p.filter((x, i) => !i || i === p.length - 1 || Math.abs((p[i][0] - p[i - 1][0]) * (p[i + 1][1] - p[i][1]) - (p[i][1] - p[i - 1][1]) * (p[i + 1][0] - p[i][0])) > 1e-6); out.push({ p: q, outer }); };
  list.forEach((k, i) => { if (done.has(i)) return; const e = !mate[i][0] ? 0 : !mate[i][1] ? 1 : -1; if (e >= 0) push(walk(i, e), k.outer); });
  list.forEach((k, i) => { if (done.has(i)) return; const p = walk(i, 0), h = p.length >> 1; push(p.slice(0, h + 1), k.outer); push(p.slice(h), k.outer); });   // 繞一圈的牆切成兩半
  return out;
}
/* 加上快速查詢：附近的牆、是不是地板、橋面與坡道的高度 */
function index(lv) {
  const key = (x, y) => Math.floor(x) * 64 + Math.floor(y), pad = BALL_R + WALL / 2 + .15, put = (M, x0, y0, x1, y1, v) => { for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++) { const k = x * 64 + y; if (!M.has(k)) M.set(k, []); M.get(k).push(v); } };
  const segs = walls => { const S = new Map(); for (const k of walls) for (let i = 1; i < k.p.length; i++) { const a = k.p[i - 1], b = k.p[i]; put(S, Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, [a, b]); } return S; };
  const area = cells => { const F = new Map(); for (const c of cells) { const X = c.poly.map(p => p[0]), Y = c.poly.map(p => p[1]); put(F, Math.min(...X) - .03, Math.min(...Y) - .03, Math.max(...X) + .03, Math.max(...Y) + .03, c.poly); } return (x, y) => { const L = F.get(key(x, y)); return !!L && (L.some(p => inPoly(p, x, y)) || L.some(p => lineDist(x, y, [...p, p[0]]) < .015)); }; };
  const S = [segs(lv.walls), lv.deck ? segs(lv.deck.walls) : new Map()]; lv.segsAt = (x, y, l = 0) => S[l].get(key(x, y)) || []; lv.isFloor = area(lv.cells);
  const no = () => false; lv.onDeck = lv.deck ? area(lv.deck.cells) : no; lv.onRamp = lv.deck ? area(lv.deck.ramps) : no;
  /* 坡道：沿著中線走了幾成就是幾成高；回傳 [高度, 上坡方向 x, y] */
  if (lv.deck) { const p = lv.deck.line, T = [0]; for (let i = 1; i < p.length; i++) T.push(T[i - 1] + D(p[i - 1], p[i])); lv.rampAt = (x, y) => { let m = 1e9, r = null; for (let i = 1; i < p.length; i++) { const a = p[i - 1], l = T[i] - T[i - 1], ux = (p[i][0] - a[0]) / l, uy = (p[i][1] - a[1]) / l, t = Math.max(0, Math.min(l, (x - a[0]) * ux + (y - a[1]) * uy)), d = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t); if (d < m - 1e-9) { m = d; r = [DECK * (T[i - 1] + t) / T[p.length - 1], ux, uy]; } } return r; }; }
  return lv;
}

/* ---------- 300 關 ---------- */
const LIST = SEEDS.split(/\s+/).filter(Boolean).map(s => { const [f, a, b, holes, voids, portals, decks, fans, seed] = s.split('.'); return { f, a: a / 10, b: b / 10, holes: +holes, voids: +voids, portals: +portals, decks: +decks, fans: +fans, seed: +seed }; });
export const LEVEL_N = LIST.length, PER_STAR = LEVEL_N / 5 || 1, STARS = [1, 2, 3, 4, 5];
export const starOf = n => Math.min(5, Math.ceil(n / PER_STAR)), starText = n => '★'.repeat(n) + '☆'.repeat(5 - n), levelsOf = star => Array.from({ length: PER_STAR }, (_, i) => (star - 1) * PER_STAR + i + 1);
export const infoOf = n => LIST[n - 1];
export const gearOf = n => { const d = infoOf(n); return [d.decks && '立體', (d.portals || d.decks) && '傳送點', d.fans && '風扇'].filter(Boolean).join('・'); };
const cache = new Map();
/* n 從 1 開始（越後面越難，每 60 關升一顆星）；q＝這一關有幾個中繼站 */
export function levelAt(n, q = qOf(n, 0)) {
  if (!cache.has(n)) { if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(n, Object.assign(generate(LIST[n - 1]), { n, star: starOf(n) })); }
  const lv = cache.get(n); return { ...lv, stations: lv.spots.slice(0, q) };
}
/* 題數：0＝依星級（1 星 3～4 題 … 5 星 9～10 題），否則每關固定題數 */
export const Q_OPTS = [0, 3, 4, 5, 6, 7, 8, 9, 10];
export const qOf = (n, rule) => rule || [3, 4, 5, 7, 9][starOf(n) - 1] + (n % 2 ? 0 : 1);
/* 答對幾題終點才出現：half 約一半、std 約六成、all 全部，或固定題數（超過這一關的題數時，全部答對就出現） */
export const NEEDS = { half: '約一半', std: '約六成', all: '全部', 1: '1 題', 2: '2 題', 3: '3 題', 4: '4 題', 5: '5 題', 6: '6 題', 7: '7 題', 8: '8 題', 9: '9 題', 10: '10 題' };
export const needOf = (q, rule) => rule === 'all' ? q : rule === 'half' ? Math.ceil(q / 2) : rule === 'std' ? Math.ceil(q * .6 - 1e-9) : Math.min(q, Math.max(1, Number(rule) || 1));
/* 一場比賽的關卡順序（老師的大螢幕決定後發給全班）：勾選的星級由易到難，每顆星 2 關，之後留在最難的星級 */
export function sequence(stars, size = 60) {
  const S = [...stars].sort(), bags = S.map(s => shuffle(levelsOf(s), Math.random)), out = [];
  S.forEach((_, i) => { if (i < S.length - 1) out.push(...bags[i].splice(0, 2)); }); return out.concat(bags[bags.length - 1]).slice(0, size);
}
