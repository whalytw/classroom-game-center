/* 礦車競速 — 「天空之城」的三座浮空島（模型見 assets/models/CREDITS.md）
   - skyIsland(...)：把三條軌道改鋪在最大的浮空島上：從右前方進島、穿過中央山谷、由後方兩道瀑布間的隘口離開
   - plantIsland(...)：島上的稀有植物、奇幻動物、蘑菇屋
   - farIslands(...)：天空城堡島、風車草原島（近的放在離島後的軌道旁，遠的散在天邊）
   島上座標 (X, Z)：和模型同單位（整座島約 400 × 400），+Z 是行進方向，X 是畫面左右。 */
import * as THREE from 'three';
import { routeFromPolyline } from '../engine/core.js?v=13.0.0';
import { TAU, UP, merge, instanced, animate } from './rr-rift-kit.js?v=rr38';
import { PlantPool } from './rr-plants.js?v=rr38';

const { lerp, clamp } = THREE.MathUtils;
const LANE_GAP = 24, SQUASH = .8;
const FRONT = -172, BACK = 188;   // 軌道進島、出島的 Z
/* 三條軌道的中線：避開河、大石頭和樹，最後從隘口出去 */
const ROUTE = [[-230, 74], [-150, 70], [-90, 56], [-40, 24], [20, -4], [70, -8], [120, -3], [145, 0], [230, 2]];
const RIVER = [[-78, -175], [-60, -138], [-38, -132], [-20, -110], [-10, -80], [-25, -58], [-50, -38], [-72, 10]];
const hill = t => Math.sin(Math.PI * clamp(t, 0, 1)) ** 4;
const ease = u => u ** 3 * (10 + u * (-15 + 6 * u));
const hermite = (t, w, a, ma, b, mb) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * w * ma + (3 * t2 - 2 * t3) * b + (t3 - t2) * w * mb; };

function blur(src, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 2.5)), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-i * i / (2 * sigma * sigma))), n = src.length;
  return Float64Array.from(src, (_, i) => { let v = 0, w = 0; for (let j = -r; j <= r; j++) { const q = k[Math.abs(j)]; v += q * src[clamp(i + j, 0, n - 1)]; w += q; } return v / w; });
}
const ROUTE_X = (() => {   // 每 2 單位一點，再平滑
  const raw = []; let k = 0;
  for (let z = -230; z <= 230; z += 2) { while (k < ROUTE.length - 2 && z > ROUTE[k + 1][0]) k++; const [a, xa] = ROUTE[k], [b, xb] = ROUTE[k + 1]; raw.push(lerp(xa, xb, (z - a) / (b - a))); }
  return blur(raw, 9);
})();
const routeX = Z => { const f = clamp((Z + 230) / 2, 0, ROUTE_X.length - 1.001), i = Math.floor(f); return lerp(ROUTE_X[i], ROUTE_X[i + 1], f - i); };
function toLine(line, x, z) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz)); }
  return best;
}

/* 從模型表面算出「某個位置的地面有多高」（取最上面那一層） */
function heightField(pos, index, half, cell) {
  const n = Math.ceil(2 * half / cell) + 1, h = new Float32Array(n * n).fill(NaN);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3, ax = pos[a], az = pos[a + 2], bx = pos[b], bz = pos[b + 2], cx = pos[c], cz = pos[c + 2];
    const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(d) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + half) / cell)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, bx, cx) + half) / cell));
    const k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) + half) / cell)), k1 = Math.min(n - 1, Math.floor((Math.max(az, bz, cz) + half) / cell));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const x = i * cell - half, z = k * cell - half, u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = pos[a + 1] + u * (pos[b + 1] - pos[a + 1]) + v * (pos[c + 1] - pos[a + 1]), q = k * n + i;
      if (!(h[q] >= y)) h[q] = y;
    }
  }
  return (x, z) => {
    const fx = (x + half) / cell, fz = (z + half) / cell, i = Math.floor(fx), k = Math.floor(fz);
    if (i < 0 || k < 0 || i >= n - 1 || k >= n - 1) return NaN;
    const u = fx - i, v = fz - k, q = k * n + i;
    const y = (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + n] * (1 - u) + h[q + n + 1] * u) * v;
    return Number.isNaN(y) ? h[Math.round(fz) * n + Math.round(fx)] : y;
  };
}

/* 島上的樹、石頭、灌木是各自獨立的一塊：找出每個頂點屬於哪一塊。
   thing[頂點] = 站在地面上的那一塊（{ x, z, y 腳底, r 半徑 }），地形本身、垂在島下的樹根是 null */
function standing(pos, index) {
  const n = pos.length / 3, ids = new Map(), weld = new Int32Array(n), up = [];
  for (let i = 0; i < n; i++) { const k = Math.round(pos[i * 3] * 50) + ',' + Math.round(pos[i * 3 + 1] * 50) + ',' + Math.round(pos[i * 3 + 2] * 50); let id = ids.get(k); if (id === undefined) { ids.set(k, id = up.length); up.push(id); } weld[i] = id; }
  const find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let k = 0; k < index.length; k += 3) { const a = find(weld[index[k]]); up[find(weld[index[k + 1]])] = a; up[find(weld[index[k + 2]])] = find(a); }
  const blocks = new Map();
  for (let i = 0; i < n; i++) {
    const id = find(weld[i]); let b = blocks.get(id); if (!b) blocks.set(id, b = { n: 0, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y: 1e9, top: -1e9 });
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.y = Math.min(b.y, y); b.top = Math.max(b.top, y);
  }
  const land = [...blocks].sort((a, b) => b[1].n - a[1].n)[0][0], soil = heightField(pos, index.filter((_, k) => find(weld[index[k - k % 3]]) === land), 202, 2);
  for (const [id, b] of blocks) {
    b.x = (b.x0 + b.x1) / 2; b.z = (b.z0 + b.z1) / 2; b.r = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2;
    const here = soil(b.x, b.z); b.soil = here;
    if (id === land || b.r > 24 || Number.isNaN(here) || b.top < here || b.y < here - 14) blocks.set(id, null);
  }
  return { soil, thing: Array.from({ length: n }, (_, i) => blocks.get(find(weld[i]))) };
}

/* 把 split(兩端點) 說要切的邊從中間切開，重複到夠細為止。只看邊的兩端，所以相鄰的三角形一定切在同一點，不會裂開 */
function refine(g, pos, split, done) {
  const attrs = Object.entries(g.attributes).map(([name, a]) => ({ name, size: a.itemSize, normalized: a.normalized, type: a.array.constructor, list: Array.from({ length: a.count * a.itemSize }, (_, i) => a.array[a.isInterleavedBufferAttribute ? Math.floor(i / a.itemSize) * a.data.stride + a.offset + i % a.itemSize : i]) }));
  const P = Array.from(pos); let index = Array.from(g.index.array);
  for (let pass = 0; pass < 6; pass++) {
    const middle = new Map(), next = [], half = (a, b) => {
      const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = middle.get(key);
      if (m !== undefined) return m;
      m = -1;
      if (split(P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2])) {
        m = P.length / 3;
        for (let k = 0; k < 3; k++) P.push((P[a * 3 + k] + P[b * 3 + k]) / 2);
        for (const t of attrs) for (let k = 0; k < t.size; k++) t.list.push((t.list[a * t.size + k] + t.list[b * t.size + k]) / 2);
      }
      middle.set(key, m); return m;
    };
    for (let t = 0; t < index.length; t += 3) {
      let a = index[t], b = index[t + 1], c = index[t + 2], ab = half(a, b), bc = half(b, c), ca = half(c, a);
      const n = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (n === 0) { next.push(a, b, c); continue; }
      if (n === 3) { next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); continue; }
      while (n === 1 ? ab < 0 : ca >= 0) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab];   // 轉到固定的樣子：切一邊時是 ab，切兩邊時是 ab、bc
      if (n === 1) next.push(a, ab, c, ab, b, c); else next.push(ab, b, bc, a, ab, bc, a, bc, c);
    }
    const same = next.length === index.length; index = next;
    if (same) break;
  }
  for (const t of attrs) g.setAttribute(t.name, new THREE.BufferAttribute(new t.type(t.list), t.size, t.normalized));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  done(Float32Array.from(P));
}
/* 動過的頂點重算法線；貼圖接縫兩側的頂點位置相同，要一起算才不會看到一條線 */
function smoothNormals(g, P, N, moved) {
  const idx = g.index.array, key = i => Math.round(P.getX(i) * 500) + ',' + Math.round(P.getY(i) * 500) + ',' + Math.round(P.getZ(i) * 500), sum = new Map();
  for (let i = 0; i < moved.length; i++) if (moved[i]) sum.set(key(i), new THREE.Vector3());
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    if (!moved[idx[t]] && !moved[idx[t + 1]] && !moved[idx[t + 2]]) continue;
    a.fromBufferAttribute(P, idx[t]); b.fromBufferAttribute(P, idx[t + 1]).sub(a); c.fromBufferAttribute(P, idx[t + 2]).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) sum.get(key(idx[t + k]))?.add(b);
  }
  for (let i = 0; i < moved.length; i++) if (moved[i]) { const n = sum.get(key(i)); if (n.lengthSq() > 0) { a.copy(n).normalize(); N.setXYZ(i, a.x, a.y, a.z); } }
  N.needsUpdate = P.needsUpdate = true;
}

/* 模型包裡某個名字的所有零件：[{ geometry, material }]，座標已經套好 */
function partsOf(root, name) {
  const node = root.getObjectByName(name), out = [];
  node?.traverse(m => { if (m.isMesh) out.push({ geometry: m.geometry, material: m.material, matrix: m.matrixWorld }); });
  return out;
}

export function skyIsland({ scene, own, tracks, model }) {
  const part = partsOf(model.root, 'Plateau')[0];
  if (!part) return null;
  const L = tracks[0].length, D = clamp(L * .36, 330, 760), s = D / 400, sy = s * SQUASH;

  /* 島上座標的模型頂點（轉半圈，讓瀑布那一側朝前） */
  const P = part.geometry.getAttribute('position'), v = new THREE.Vector3(), first = new Float32Array(P.count * 3);
  let pos = first;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(part.matrix); pos[i * 3] = -v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = -v.z; }
  const raw = standing(pos, part.geometry.index.array).soil;   // 只算地形，不含樹和石頭

  /* ---- 路線 ---- */
  const zIn = L * .14, cz = zIn - FRONT * s, zOut = cz + BACK * s, cx = -30 * s;
  const mid = (tracks.length - 1) / 2, gap = clamp(14 * s, 11.5, 18);
  const lanes = tracks.map((_, i) => {   // 島上每條軌道的地面高度（左右 3 公尺平均，再平滑）
    const g = [];
    for (let Z = FRONT; Z <= BACK; Z += 2) {
      let sum = 0, n = 0;
      for (const o of [-3, 0, 3]) { const y = raw(routeX(Z) + ((i - mid) * gap + o) / s, Z); if (!Number.isNaN(y)) { sum += y; n++; } }
      g.push(n ? sum / n : NaN);
    }
    const first = g.findIndex(y => !Number.isNaN(y)); for (let k = 0; k < first; k++) g[k] = g[first];
    for (let k = 1; k < g.length; k++) if (Number.isNaN(g[k])) g[k] = g[k - 1];
    return blur(g, 11 / 2 / s);
  });
  const oy = 9 * s - lanes[Math.floor(mid)][0] * sy;   // 島底的高度：讓軌道進島時比起點高一點
  const onLane = (i, z) => { const g = lanes[i], f = clamp(((z - cz) / s - FRONT) / 2, 0, g.length - 1.001), k = Math.floor(f); return oy + sy * lerp(g[k], g[k + 1], f - k) + .55; };
  const centre = z => cx + s * routeX((z - cz) / s);
  const slope = (f, z, dir) => dir * (f(z + dir * 6) - f(z)) / 6;
  const N = Math.ceil(L / 2.5);
  const build = (i, Z, spread) => {
    const angle = 7 * Math.PI / 6 - TAU * i / tracks.length, r0 = tracks.length === 1 ? 0 : 18, post = Z - zOut, points = [], distances = new Float64Array(N + 1), lane = z => onLane(i, z);
    for (let k = 0; k <= N; k++) {
      const z = Z * k / N, p = { x: 0, y: 0, z, bank: 0 };
      if (z < zIn) {
        const t = z / zIn;
        p.x = hermite(t, zIn, 0, 0, centre(zIn), slope(centre, zIn, 1)) - .1 * zIn * hill(t) + (i - mid) * lerp(LANE_GAP, gap, ease(t));
        p.y = hermite(t, zIn, 0, 0, lane(zIn), slope(lane, zIn, 1));
      } else if (z <= zOut) { p.x = centre(z) + (i - mid) * gap; p.y = lane(z); }
      else {
        const t = (z - zOut) / post, h = hill(t), radius = r0 + post * spread * h, bearing = angle + TAU * ease(t);
        p.x = hermite(t, post, centre(zOut), slope(centre, zOut, -1), 0, 0) + (i - mid) * lerp(gap, LANE_GAP, ease(t)) + radius * Math.cos(bearing) - r0 * Math.cos(angle);
        p.y = hermite(t, post, lane(zOut), slope(lane, zOut, -1), 0, 0) + radius * Math.sin(bearing) - r0 * Math.sin(angle);
        p.bank = .55 * h * Math.sin(bearing + .55);
      }
      points.push(p);
      if (k) { const a = points[k - 1]; distances[k] = distances[k - 1] + Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); }
    }
    return { points, distances, length: distances[N] };
  };
  // 全長要和原來一樣（比賽只看走了幾公尺）：先決定總長，再逐條微調後段繞圈的大小
  let Z = L * .9;
  for (let n = 0; n < 12; n++) { const m = Math.max(...tracks.map((_, i) => build(i, Z, .1).length)); Z += (L - m) * .85; }
  tracks.forEach((track, i) => {
    let lo = .1, hi = .5, path = build(i, Z, lo);
    for (let n = 0; n < 24 && Math.abs(path.length - L) > .02; n++) { const m = (lo + hi) / 2; path = build(i, Z, m); if (path.length < L) lo = m; else hi = m; }
    const { points, distances } = path, k = L / path.length;
    for (let j = 0; j <= N; j++) distances[j] *= k;
    distances[N] = L;
    // 轉彎時車身往內側傾（島上傾得少一點）
    const bend = blur(points.map((p, j) => { const a = points[Math.max(0, j - 1)], b = points[Math.min(N, j + 1)], h = Z / N; return j && j < N ? (a.x + b.x - 2 * p.x) / (h * h) : 0; }), 6);
    points.forEach((p, j) => { if (p.z <= zOut + 20) p.bank += clamp(-bend[j] * 40, -.2, .2) * clamp(p.z / 30, 0, 1) * clamp((zOut + 20 - p.z) / 40, 0, 1); });
    track.points = points;
    const route = routeFromPolyline(points, distances, L, L, {}, { closed: false });
    track.sample = (distance, out = {}) => {
      const metres = distance - track.start, t = clamp(metres, 0, L);
      route.sample(t, out);
      const extra = metres - t;
      out.x += extra * out.tx3; out.y += extra * out.ty; out.z += extra * out.tz3;
      const f = clamp(out.z / Z, 0, 1) * N, j = Math.min(N - 1, Math.floor(f));
      out.roll = lerp(points[j].bank, points[j + 1].bank, f - j);
      return out;
    };
  });

  /* ---- 島的模型：地形順著軌道墊高、削低，讓軌道直接鋪在草地上 ---- */
  const laneAt = (i, z) => ({ x: centre(z) + (i - mid) * gap, y: onLane(i, z) });
  const g = own(part.geometry.clone()), inverse = new THREE.Matrix4().copy(part.matrix).invert();
  const railAt = (i, z) => { const pts = tracks[i].points, f = clamp(z / Z, 0, 1) * N, j = Math.min(N - 1, Math.floor(f)), a = pts[j], b = pts[j + 1]; return { x: lerp(a.x, b.x, f - j), y: lerp(a.y, b.y, f - j) }; };
  /* 某一點最後的地面高度。y0 是原本的高度；最外側軌道以外慢慢接回原本的地形，太高的山壁切成路塹，太低的地方堆成緩坡 */
  const FLATTEN = 3.2, FOOT = 2 + 4 * s;
  const shape = (x, z, y0) => {
    const c = 1 / Math.hypot(1, slope(centre, z, 1)), rails = tracks.map((_, i) => railAt(i, z)).sort((a, b) => a.x - b.x), last = rails.length - 1, bed = p => p.y - .5;
    const k = rails.findIndex(p => p.x > x);
    if (k > 0) {   // 兩條軌道之間：平順地從這條接到那條
      const a = rails[k - 1], b = rails[k], w = (b.x - a.x) * c, t = ((x - a.x) * c - FLATTEN) / Math.max(1, w - 2 * FLATTEN);
      return lerp(bed(a), bed(b), THREE.MathUtils.smoothstep(t, 0, 1));
    }
    const p = k === 0 ? rails[0] : rails[last], e = Math.max(0, Math.abs(x - p.x) * c - FLATTEN);
    const up = .16 * Math.min(e, FOOT) + .95 * Math.max(0, e - FOOT), down = .26 * e + .02 * e * e;
    return clamp(y0, bed(p) - down, bed(p) + up);
  };
  const inside = z => z > zIn - 20 && z < zOut + 20;
  refine(g, pos, (ax, ay, az, bx, by, bz) => {   // 軌道附近的三角形切細到 3.6 公尺以下，地面才能貼著軌道走
    const x = cx + s * (ax + bx) / 2, z = cz + s * (az + bz) / 2;
    if (!inside(z) || Math.abs(x - centre(z)) > mid * gap + 10 || Math.hypot(s * (ax - bx), sy * (ay - by), s * (az - bz)) < 3.6) return false;
    return ay > raw(ax, az) - 3 && by > raw(bx, bz) - 3;   // 只切最上面那一層
  }, out => { pos = out; });
  const edit = g.getAttribute('position'), normal = g.getAttribute('normal'), moved = new Uint8Array(edit.count);
  /* 樹、石頭、灌木：整棵一起跟著腳下的地面升降，形狀不變（以前逐點壓低，大樹被壓成一塊斜板）；會擋到軌道的拿掉 */
  const { thing } = standing(pos, g.index.array), blocks = new Set(thing.filter(Boolean));
  for (const b of blocks) {
    const x = cx + s * b.x, z = cz + s * b.z, y = oy + sy * b.soil; b.lift = 0;
    if (!inside(z)) continue;
    b.lift = (shape(x, z, y) - y) / sy;
    b.gone = tracks.some((_, i) => { const c = 1 / Math.hypot(1, slope(centre, z, 1)); return Math.abs(x - railAt(i, z).x) * c < b.r * s + 3.4; });
  }
  g.setIndex(new THREE.BufferAttribute(g.index.array.filter((_, k, a) => !thing[a[k - k % 3]]?.gone), 1));
  for (let i = 0; i < edit.count; i++) {
    const b = thing[i];
    if (b) {
      if (!b.lift) continue;
      pos[i * 3 + 1] += b.lift; v.set(-pos[i * 3], pos[i * 3 + 1], -pos[i * 3 + 2]).applyMatrix4(inverse); edit.setXYZ(i, v.x, v.y, v.z);
      continue;
    }
    const x = cx + s * pos[i * 3], z = cz + s * pos[i * 3 + 2], y = oy + sy * pos[i * 3 + 1];
    if (!inside(z)) continue;
    let to = shape(x, z, y);
    if (to > y) {   // 墊高：只動最上面那一層（島的底面不動）；島的邊緣（懸崖）不要硬拉起來
      const top = raw(pos[i * 3], pos[i * 3 + 2]);
      if (Number.isNaN(top) || pos[i * 3 + 1] < top - 3) continue;
      const rim = Math.min(z - zIn, zOut - z);
      if (rim < 15) to = lerp(to, y, THREE.MathUtils.smoothstep(to - y, 5, 12));
    }
    if (Math.abs(to - y) < .01) continue;
    pos[i * 3 + 1] = (to - oy) / sy; moved[i] = 1;
    v.set(-pos[i * 3], pos[i * 3 + 1], -pos[i * 3 + 2]).applyMatrix4(inverse); edit.setXYZ(i, v.x, v.y, v.z);
  }
  smoothNormals(g, edit, normal, moved);
  g.computeBoundingSphere();
  const material = own(part.material.clone());
  material.side = THREE.FrontSide; material.emissive.set('#ffffff'); material.emissiveMap = material.map; material.emissiveIntensity = .12;
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'SkyPlateau'; mesh.matrixAutoUpdate = false;
  mesh.matrix.makeTranslation(cx, oy, cz).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeScale(s, sy, s)).multiply(part.matrix);
  mesh.matrixWorld.copy(mesh.matrix);
  scene.add(mesh);
  const field = heightField(pos, g.index.array, 202, 1);
  const ground = (x, z) => oy + sy * field((x - cx) / s, (z - cz) / s);

  /* ---- 路基：薄薄一層碎石，直接接到草地 ---- */
  const position = [], colour = [], tri = [], c = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), right = new THREE.Vector3(), f = {};
  for (const track of tracks) {
    let last = -1;
    for (let m = 0; m <= L; m += 2.5) {
      track.sample(track.start + m, f);
      if (f.z < zIn - 25 || f.z > zOut + 25) { last = -1; continue; }
      const here = ground(f.x, f.z);
      if (Number.isNaN(here)) { last = -1; continue; }
      right.set(1, 0, 0).applyQuaternion(q.setFromEuler(e.set(f.pitch, f.yaw, f.roll, 'YXZ')));
      const base = position.length / 3, flat = Math.hypot(right.x, right.z);
      for (const side of [-1, 1]) {
        const ex = f.x + right.x * 2 * side, ey = f.y - .04 + right.y * 2 * side, ez = f.z + right.z * 2 * side;
        const under = ground(ex + right.x * 2 * side, ez + right.z * 2 * side), deep = ey - under + .25, drop = deep < 2.6 ? Math.max(.45, deep) : .4;   // 懸崖邊收成窄窄的邊，不要伸出尖尖的斜片
        const foot = [ex + right.x / flat * drop * side, ey - drop, ez + right.z / flat * drop * side], top = [ex, ey, ez];
        for (const [p, tint] of side < 0 ? [[foot, '#7d8f4c'], [top, '#a39a8a']] : [[top, '#a39a8a'], [foot, '#7d8f4c']]) { position.push(...p); c.set(tint); colour.push(c.r, c.g, c.b); }
      }
      if (last >= 0) for (let k = 0; k < 3; k++) tri.push(last + k, base + k, last + k + 1, last + k + 1, base + k, base + k + 1);
      last = base;
    }
  }
  const bed = own(new THREE.BufferGeometry());
  bed.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); bed.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); bed.setIndex(tri); bed.computeVertexNormals();
  const bank = new THREE.Mesh(bed, animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })), { value: 0 }, '', {   // 碎石的顆粒
    varying: 'varying vec3 vBed;', vertex: 'vBed = position;', head: 'float bedHash(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.55); }',
    body: 'diffuseColor.rgb *= .8 + .24 * bedHash(vBed * 8.) + .12 * bedHash(vBed * 3.7 + 7.);'
  }));
  bank.name = 'SkyTrackBed'; scene.add(bank);

  const toLane = (x, z) => Math.min(...tracks.map((_, i) => Math.abs(x - laneAt(i, z).x) / Math.hypot(1, slope(centre, z, 1))));
  return { D, s, sy, cx, cz, oy, zIn, zOut, bottom: oy, ground, toLane, centre, laneAt, river: (x, z) => toLine(RIVER, (x - cx) / s, (z - cz) / s) * s, half: mid * gap };
}

/* ---------- 稀有植物（程式產生） ---------- */
const stick = (r0, r1, len, tilt, turn, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, len, 6).translate(0, len / 2, 0).rotateZ(tilt).rotateY(turn).translate(x, y, z);
function dragonTree(own) {   // 龍血樹：像撐開的傘
  const parts = [new THREE.CylinderGeometry(.32, .55, 3.2, 8).translate(0, 1.6, 0)], colours = ['#a08262'];
  for (let i = 0; i < 9; i++) { parts.push(stick(.2, .1, 2.9, -.95 + (i % 2) * .25, i / 9 * TAU, 0, 3, 0)); colours.push('#a08262'); }
  parts.push(new THREE.SphereGeometry(3.6, 14, 4, 0, TAU, 0, Math.PI / 2).scale(1, .42, 1).translate(0, 4.7, 0), new THREE.ConeGeometry(3.6, .9, 14, 1, true).rotateX(Math.PI).translate(0, 4.27, 0)); colours.push('#3f8a4c', '#2f6a3c');
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; parts.push(new THREE.IcosahedronGeometry(1, 1).scale(1.1, .5, 1.1).translate(Math.cos(a) * 2.7, 5.1, Math.sin(a) * 2.7)); colours.push(i % 2 ? '#56a35a' : '#4a9652'); }
  return merge(parts, own, colours);
}
function baobab(own) {   // 猴麵包樹：大肚子樹幹、樹冠小小的
  const trunk = new THREE.LatheGeometry([[1.75, 0], [1.6, .6], [1.75, 2], [1.7, 3.8], [1.2, 5.2], [.7, 5.9], [0, 6.1]].map(p => new THREE.Vector2(...p)), 14), parts = [trunk], colours = ['#b59a80'];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, tilt = .75 - (i % 3) * .2, len = 2.4 + (i % 2) * .5;
    parts.push(stick(.38, .12, len, -tilt, a, 0, 5.2, 0)); colours.push('#a88c72');
    const r = Math.sin(tilt) * len; parts.push(new THREE.IcosahedronGeometry(.95, 1).scale(1.25, .55, 1.25).translate(Math.cos(a) * r, 5.4 + Math.cos(tilt) * len, -Math.sin(a) * r)); colours.push(i % 2 ? '#7fae4a' : '#6c9c40');
  }
  return merge(parts, own, colours);
}
function travellersPalm(own) {   // 旅人蕉：葉子排成一把大扇子
  const parts = [new THREE.CylinderGeometry(.28, .4, 2.6, 8).translate(0, 1.3, 0)], colours = ['#9a8460'];
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) / 6 * 1.35, len = 2.5;
    parts.push(new THREE.CylinderGeometry(.05, .1, len, 3, 1, true).translate(0, len / 2, 0).rotateZ(a).translate(0, 2.4, 0), new THREE.SphereGeometry(1, 6, 4).scale(.44, 1.38, .07).translate(0, len + 1.2, 0).rotateZ(a).translate(0, 2.4, (i % 2) * .1));
    colours.push('#c9cf7a', i % 2 ? '#3fa05a' : '#58b566');
  }
  return merge(parts, own, colours);
}
function titanArum(own) {   // 巨花魔芋：世界上最高的花
  const petal = new THREE.LatheGeometry([[.25, 0], [.55, .5], [.9, 1.2], [1.6, 1.9], [2.3, 2.1]].map(p => new THREE.Vector2(...p)), 22), p = petal.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > .8) p.setY(i, p.getY(i) + Math.sin(Math.atan2(z, x) * 9) * .16 * r); }
  petal.computeVertexNormals();
  const back = petal.clone().scale(1.03, .99, 1.03).translate(0, -.05, 0);
  return merge([new THREE.CylinderGeometry(.3, .42, .7, 9).translate(0, .1, 0), petal, back, new THREE.CylinderGeometry(.16, .42, 4.2, 9).translate(0, 2.7, 0), new THREE.SphereGeometry(.17, 8, 6).translate(0, 4.8, 0)], own, ['#7aa04a', '#8e1f4e', '#9fbf5a', '#f0d264', '#f0d264']);
}
function glowShroom(own) {   // 會發光的巨菇
  const parts = [new THREE.LatheGeometry([[.5, 0], [.36, .8], [.3, 2], [.42, 2.8]].map(p => new THREE.Vector2(...p)), 10), new THREE.SphereGeometry(1.7, 14, 5, 0, TAU, 0, Math.PI / 2).scale(1, .75, 1).translate(0, 2.6, 0), new THREE.CircleGeometry(1.7, 14).rotateX(Math.PI / 2).translate(0, 2.62, 0)], colours = ['#f6efe0', '#ffffff', '#fff0d8'];
  for (let i = 0; i < 7; i++) { const a = i * 2.4, t = .3 + (i % 3) * .33; parts.push(new THREE.IcosahedronGeometry(.24, 0).translate(Math.sin(t) * Math.cos(a) * 1.68, 2.6 + Math.cos(t) * 1.26, Math.sin(t) * Math.sin(a) * 1.68)); colours.push('#fffbe6'); }
  return merge(parts, own, colours);
}

/* 島上的模型：[[形狀, 材質], …]（一個模型可能有好幾塊）。遊戲場景與檢視工具的生物圖鑑共用 */
const BREATHE = 'float bi = float(gl_InstanceID) * 1.9; transformed.y *= 1. + .018 * sin(clock * 2.1 + bi); transformed.x += sin(clock * .9 + bi) * .02 * position.y;';
export const islandParts = (model, name, own, clock, sway = null) => partsOf(model.root, name).map(p => {
  const m = own(p.material.clone()); m.side = THREE.DoubleSide; if (!m.emissiveMap) { m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .14; }
  return [own(p.geometry.clone().applyMatrix4(p.matrix)), sway ? animate(m, clock, sway) : m];
});
export const SKY_BEASTS_ID = 'RR_Sky-Beasts';   // 獨角獸、神鹿、九尾狐、獅鷲、鳳凰
export const islandBeast = (model, name, own, clock) => islandParts(model, name, own, clock, BREATHE);
export const phoenixParts = (model, own, clock) => partsOf(model.root, 'Phoenix').map(p => {
  const m = own(p.material.clone()); m.side = THREE.DoubleSide; m.emissive.set('#ff8a3a'); m.emissiveMap = m.map; m.emissiveIntensity = .5;
  return [own(p.geometry.clone().applyMatrix4(p.matrix).translate(0, -1.2, 0)), animate(m, clock, 'transformed.y += sin(clock * 3.2 + float(gl_InstanceID)) * max(0., abs(position.x) - .25) * .55;')];
});

/* model：浮空島的模型包；beasts：神獸的模型包（載不到就沒有神獸，其他照常） */
export function plantIsland({ scene, own, isle, model, beasts, plants, random, clock }) {   // plants：猴麵包樹、魔法樹等模型（rr-plants.js）
  const between = (a, b) => a + (b - a) * random(), taken = [];
  /* 找位置：離最近的軌道 near～far 公尺、地面夠平、不在河裡、不擠在一起 */
  const spots = (count, near, far, radius, make = () => ({})) => {
    const out = [];
    for (let tries = 0; out.length < count && tries < count * 40; tries++) {
      const z = lerp(isle.zIn + 6, isle.zOut - 6, (tries * .618034 + random() * .1) % 1), side = random() < .5 ? -1 : 1, x = isle.centre(z) + side * (isle.half + near + (far - near) * random() ** 1.5);
      const y = isle.ground(x, z);
      if (Number.isNaN(y) || isle.toLane(x, z) < near || isle.river(x, z) < 11 * isle.s + radius) continue;
      let lo = y, hi = y;
      for (let k = 0; k < 6; k++) { const h = isle.ground(x + Math.cos(k * 1.05) * radius, z + Math.sin(k * 1.05) * radius); if (Number.isNaN(h)) { hi = Infinity; break; } lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (hi - lo > radius * 1.1 || taken.some(t => Math.hypot(t.x - x, t.z - z) < t.radius + radius)) continue;
      taken.push({ x, z, radius });
      out.push({ x, y: lo - .05, z, ry: random() * TAU, side, ...make(side) });
    }
    return out;
  };
  const many = clamp(isle.s, .8, 1.7), n = k => Math.round(k * many);
  const put = (name, items, sway = null) => { const from = sway ? beasts : model; if (from) for (const p of islandParts(from, name, own, clock, sway)) instanced(scene, ...p, items, 'Sky' + name); };
  // 動物、蘑菇屋先放（要在軌道旁看得清楚的地方），臉大致朝軌道
  const face = side => ({ ry: (side < 0 ? 1 : -1) * Math.PI / 2 + between(-.9, .9) });
  put('MushroomHouse', spots(n(6), 14, 46, 5, side => ({ ...face(side), s: between(1.15, 1.6) })));
  put('Unicorn', spots(n(8), 6.5, 18, 2, side => ({ ...face(side), s: between(1.5, 1.9) })), BREATHE);
  put('Stag', spots(n(6), 6.5, 20, 2, side => ({ ...face(side), s: between(1.6, 2) })), BREATHE);
  put('Kitsune', spots(n(6), 6, 16, 1.8, side => ({ ...face(side), s: between(1.8, 2.3) })), BREATHE);
  put('Griffin', spots(n(4), 9, 24, 3, side => ({ ...face(side), s: between(1.7, 2.1) })), BREATHE);

  const leafy = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }));
  const tint = list => ({ colour: list[Math.floor(random() * list.length)] });
  const garden = [], TINT = [[1, 1, 1], [1, .95, .86], [.92, 1, .94]], grow = (kind, items) => items.forEach(it => garden.push({ ...it, kind, tint: TINT[Math.floor(random() * 3)] }));
  if (plants) {
    grow('FairyTree', spots(n(5), 12, 40, 4, side => ({ ry: (side < 0 ? 1 : -1) * Math.PI / 2 + between(-.4, .4), s: between(1, 1.35) })));   // 有小門的那面朝軌道
    grow('MagicTree', spots(n(12), 9, 50, 3, () => ({ s: between(.95, 1.5) })));
    grow('Crystals', spots(n(12), 7, 40, 2.4, () => ({ s: between(.7, 1.4) })));
    grow('GlowShroom', spots(n(12), 6.5, 30, 1.8, () => ({ s: between(.8, 1.3) })));
    grow('Baobab', spots(n(12), 11, 60, 3.4, () => ({ s: between(1, 1.6) })));
  } else instanced(scene, baobab(own), leafy, spots(n(12), 11, 60, 3.4, () => ({ s: between(1.3, 2.1), ...tint(['#ffffff', '#f2ead8', '#e6f2dc']) })), 'Baobabs');
  const pool = garden.length ? new PlantPool({ parent: scene, own, model: plants, clock, items: garden, range: 900, name: 'SkyGarden' }).begin({ x: isle.centre(isle.zIn), z: isle.zIn - 60 }) : null;
  instanced(scene, dragonTree(own), leafy, spots(n(18), 11, 60, 4, () => ({ s: between(1.1, 1.8), ...tint(['#ffffff', '#e2f5e0', '#f4f0d8']) })), 'DragonTrees');
  instanced(scene, travellersPalm(own), leafy, spots(n(18), 9, 50, 2.5, () => ({ s: between(1.1, 1.7), ry: between(-.6, .6), ...tint(['#ffffff', '#e8ffe8']) })), 'TravellersPalms');
  instanced(scene, titanArum(own), leafy, spots(n(16), 6, 30, 1.8, () => ({ s: between(.9, 1.5), ...tint(['#ffffff', '#ffe6f2']) })), 'TitanArums');
  instanced(scene, glowShroom(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#5a7cff', emissiveIntensity: .22, side: THREE.DoubleSide })), clock, ''), spots(n(34), 5.5, 40, 1.2, () => ({ s: between(.6, 1.6), ...tint(['#7fd8ff', '#c79bff', '#ff9ed2', '#8affc9']) })), 'GlowShrooms');

  /* 鳳凰：在島的上空盤旋 */
  const flying = [0, 1, 2].map(i => ({ r: isle.D * (.16 + .07 * i), a: i * 2.1, speed: (i % 2 ? -1 : 1) * 16 / (isle.D * (.16 + .07 * i)), up: 26 + 9 * i, z: isle.cz + (i - 1) * isle.D * .2 }));
  const birds = (beasts ? phoenixParts(beasts, own, clock) : []).map(p => {
    const mesh = new THREE.InstancedMesh(...p, flying.length);
    mesh.name = 'Phoenixes'; mesh.frustumCulled = false; scene.add(mesh); return mesh;
  });
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), eye = new THREE.Vector3(), size = new THREE.Vector3();
  const top = isle.laneAt(0, isle.cz).y;
  return (seconds, views) => {
    pool?.follow(views);
    flying.forEach((f, i) => {
      const a = f.a + seconds * f.speed; at.set(isle.centre(f.z) + Math.cos(a) * f.r, top + f.up + 3 * Math.sin(seconds * .7 + i), f.z + Math.sin(a) * f.r);
      eye.set(at.x - Math.sin(a) * Math.sign(f.speed), at.y + .15, at.z + Math.cos(a) * Math.sign(f.speed));
      m.lookAt(eye, at, UP).scale(size.setScalar(4.2)).setPosition(at);
      for (const mesh of birds) mesh.setMatrixAt(i, m);
    });
    for (const mesh of birds) mesh.instanceMatrix.needsUpdate = true;
  };
}

/* ---------- 另外兩座浮空島 ---------- */
export function farIslands({ scene, own, isle, model, course, random }) {
  const between = (a, b) => a + (b - a) * random(), zones = [{ x: isle.cx, z: isle.cz, r: isle.D * .56 }], near = { Citadel: [], Meadow: [] }, far = { Citadel: [], Meadow: [] };
  const edge = (z, reach, side) => { let x = -Infinity, y = 0, n = 0; for (const t of course.tracks) for (const p of t.points) if (Math.abs(p.z - z) < reach) { x = Math.max(x, p.x * side); y += p.y; n++; } return n ? { x: x * side, y: y / n } : null; };
  const end = course.length, post = end - isle.zOut, big = clamp(isle.D * .42, 150, 290);
  // 離島之後的軌道旁：每隔一段放一座近的，城堡、草原輪流，左右輪流
  const count = clamp(Math.round(post / 420), 2, 7), flip = random() < .5 ? 1 : -1;
  for (let k = 0; k < count; k++) {
    const kind = k % 2 ? 'Meadow' : 'Citadel', side = k % 2 ? -flip : flip, size = big * between(.9, 1.1), z = isle.zOut + post * (k + .75) / (count + .25), e = edge(z, size * .55, side);
    if (!e) continue;
    const x = e.x + side * (size * .5 + between(22, 40));
    if (zones.some(q => Math.hypot(q.x - x, q.z - z) < q.r + size * .55)) continue;
    near[kind].push({ x, y: e.y - size * (kind === 'Citadel' ? .46 : .5), z, s: size / 110, ry: random() * TAU });
    zones.push({ x, z, r: size * .56 });
  }
  // 天邊：從頭到尾、左右兩側，遠近大小不一
  const sky = clamp(Math.round(end / 130), 10, 26);
  for (let k = 0; k < sky; k++) {
    const kind = k % 2 ? 'Meadow' : 'Citadel', side = k % 4 < 2 ? 1 : -1, size = between(90, 230), z = -100 + (end + 500) * (k + random()) / sky, p = course.along(clamp(z / end, 0, 1));
    const x = p.x + side * (isle.D * .5 + between(160, 620)), y = p.y + between(-110, 90);
    if (zones.some(q => Math.hypot(q.x - x, q.z - z) < q.r + size * .7)) continue;
    far[kind].push({ x, y, z, s: size / 110, ry: random() * TAU }); zones.push({ x, z, r: size * .56 });
  }
  for (const kind of ['Citadel', 'Meadow']) {
    const [part] = partsOf(model.root, kind), [low] = partsOf(model.root, kind + 'Far');
    if (!part) continue;
    const m = own(part.material.clone()); m.side = THREE.FrontSide; m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .14;
    instanced(scene, own(part.geometry.clone().applyMatrix4(part.matrix)), m, near[kind], 'Sky' + kind);
    if (low) instanced(scene, own(low.geometry.clone().applyMatrix4(low.matrix)), m, far[kind], 'Sky' + kind + 'Far');
  }
  return zones;
}
