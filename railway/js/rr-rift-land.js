/* 礦車競速 — 異次元「貼著地面走」的共用工具（深海、糖果王國；大地的網與路基恐龍時代也用）
   - layTracks：把三條軌道改鋪在地表上（全長不變：比賽只看走了幾公尺），只有一小段（flight）騰空飛起來、三條互相繞一圈再降落
     calm = 標誌物所在的平地：那一段軌道筆直、水平，左右間距固定，周圍的地面也整平
   - landSheets：一整片連續的地面。軌道附近每格約 5 公尺，越遠越疏，看不到接縫
   - trackBed：軌道底下的路基，騰空的那一段沒有 */
import * as THREE from 'three';
import { routeFromPolyline } from '../engine/core.js?v=13.0.0';
import { TAU, courseOf } from './rr-rift-kit.js?v=rr42';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
export const LANE_GAP = 24, RAIL = .55;   // 傳送門前後三條軌道的間距；軌道比地面高多少
export const ease = u => u * u * u * (10 + u * (-15 + 6 * u));
/* 只跟 z 有關的高度、中線：鋪地面時同一排要問好幾百次，記住最近算過的 */
export const remember = f => { const N = 512, key = new Float64Array(N).fill(NaN), value = new Float64Array(N); return z => { const i = Math.abs(Math.round(z * 31)) & (N - 1); if (key[i] === z) return value[i]; key[i] = z; return value[i] = f(z); }; };
const unit = u => ease(clamp(u, 0, 1));

/* 平滑的亂數地形：每一組 seed 不同；回傳 −1～1 */
export function noiseOf(random) {
  const table = Float32Array.from({ length: 4096 }, () => random() * 2 - 1), at = (i, k) => table[((i & 63) + (k & 63) * 64) & 4095];
  return (x, z) => {
    const i = Math.floor(x), k = Math.floor(z), u = ease(x - i), v = ease(z - k);
    return lerp(lerp(at(i, k), at(i + 1, k), u), lerp(at(i, k + 1), at(i + 1, k + 1), u), v);
  };
}

/* bend [大彎, 小彎]、hill [大起伏, 小起伏]：公尺；gap 三條軌道的間距；
   calm [{ u 在全程幾成, half 前後各幾公尺, wide 左右各幾公尺, gap }]；flight [從幾成, 到幾成]；
   shape(x, z, far, noise)：離軌道 far 公尺的地面再加多高（遠處的山、沙丘） */
export function layTracks(tracks, random, { bend = [50, 15], hill = [8, 3], dune = 1.4, gap = 16.5, calm = [], flight = null, shape = () => 0 }) {
  const L = tracks[0].length, mid = (tracks.length - 1) / 2, noise = noiseOf(random), hand = random() < .5 ? -1 : 1, twist = random() < .5 ? -1 : 1, ph = Array.from({ length: 6 }, () => random() * TAU);
  let Z = L * .93;   // 路線往前的總長；下面會調到剛好讓軌道全長等於 L
  const gate = (z, d) => unit(z / d) * unit((Z - z) / d);   // 傳送門附近要直、要平
  const FADE = 85, inCalm = (c, z) => 1 - smoothstep(Math.abs(z - c.u * Z), c.half, c.half + FADE);
  const settle = (f, z, keep) => { let v = f(z); for (const c of calm) { const w = inCalm(c, z); if (w > 0) v = lerp(v, f(c.u * Z) * keep, ease(w)); } return v; };
  const centreRaw = z => hand * gate(z, 170) * (bend[0] * Math.sin(z / 172 + ph[0]) + bend[1] * Math.sin(z / 76 + ph[1]));
  const heightRaw = z => gate(z, 130) * (hill[0] * Math.sin(z / 92 + ph[2]) + hill[1] * Math.sin(z / 45 + ph[3]) + 4 * Math.sin(z / 260 + ph[4]));
  let centre = z => settle(centreRaw, z, .3), height = z => settle(heightRaw, z, .3);
  const gapAt = z => { let g = lerp(LANE_GAP, gap, gate(z, 150)); for (const c of calm) g = lerp(g, c.gap ?? gap, ease(inCalm(c, z))); return g; };

  const terrain = (x, z) => {
    const a = Math.abs(x - centre(z)), far = Math.hypot(a, Math.max(0, -z, z - Z));
    let y = height(z) + (.25 + .75 * smoothstep(a, 34, 100)) * dune * noise(x / 46, z / 46) + shape(x, z, far, noise);
    for (const c of calm) { const zc = c.u * Z, d = Math.hypot((x - centre(zc)) / c.wide, (z - zc) / c.half); if (d < 1.6) y = lerp(height(zc), y, smoothstep(d, 1, 1.6)); }
    return y;
  };

  /* 騰空的一段：先一起升高、排成三角形，三條互相繞一整圈，再排回一排降落。間距只會變大，不會相撞。路線太短時只躍過一座小山 */
  const F = flight && (() => {
    const S = (flight[1] - flight[0]) * L, turn = S >= 400 && tracks.length === 3, wide = turn ? clamp(S / 700, 1, 1.8) : 1, R = gap / .866;
    return { S, turn, wide, R, H: turn ? R * wide * 1.25 + 14 : Math.min(32, S * .12) };
  })();
  const flying = (i, z, side) => {   // 回傳 { lift 0～1, x, y }：相對於中線
    const t = F ? (z / Z - flight[0]) / (flight[1] - flight[0]) : -1;
    if (t <= 0 || t >= 1) return null;
    const lift = unit(t / .34) * unit((1 - t) / .34), m = F.turn ? unit((t - .07) / .16) * unit((.93 - t) / .16) : 0, v = i === mid ? F.R : -F.R / 2;
    const k = clamp((t - .22) / .56, 0, 1), a = F.turn ? twist * TAU * ease(k) : 0, s = 1 + (F.wide - 1) * Math.sin(Math.PI * k) ** 2, c = Math.cos(a), n = Math.sin(a);
    return { t, lift, x: s * (side * c - v * m * n), y: F.H * lift + s * (side * n + v * m * c) };
  };

  const N = Math.ceil(L / 2.5);
  const build = (i, sway) => {
    const points = [], distances = new Float64Array(N + 1);
    for (let k = 0; k <= N; k++) {
      const z = Z * k / N, side = (i - mid) * gapAt(z), f = flying(i, z, side), quiet = calm.reduce((w, c) => w * (1 - inCalm(c, z)), gate(z, 150)) * (f ? 1 - unit(f.lift * 3) : 1);
      const x = centre(z) + (f ? f.x : side) + sway * quiet * Math.sin(z / 15 + i * 2), low = terrain(x, z), base = f ? lerp(low, height(z), unit(f.lift * 2)) : low;
      points.push({ x, y: lerp(0, base + RAIL, unit(Math.min(z, Z - z) / 60)) + (f ? f.y : 0), z, bank: 0, air: f ? f.lift : 0 });
      if (k) { const a = points[k - 1], b = points[k]; distances[k] = distances[k - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
    }
    return { points, distances, length: distances[N] };
  };
  for (let n = 0; n < 14; n++) Z += (L - Math.max(...tracks.map((_, i) => build(i, 0).length))) * .9;
  centre = remember(centre); height = remember(height);   // Z 定了以後才能記
  const rails = tracks.map((track, i) => {
    let lo = 0, hi = 5, path = build(i, 0);   // 三條差的那一點長度，用很小的蛇行補足
    for (let n = 0; n < 22 && Math.abs(path.length - L) > .02; n++) { const s = (lo + hi) / 2; path = build(i, s); if (path.length < L) lo = s; else hi = s; }
    const { points, distances } = path, k = L / path.length, h = Z / N;
    for (let j = 0; j <= N; j++) distances[j] *= k;
    distances[N] = L;
    for (let j = 6; j < N - 6; j++) { const most = lerp(.12, .5, points[j].air); points[j].bank = clamp(-(points[j + 6].x + points[j - 6].x - 2 * points[j].x) / (36 * h * h) * 26, -most, most) * gate(j * h, 90); }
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
    return points;
  });

  const railAt = (i, z) => { const f = clamp(z / Z, 0, 1) * N, j = Math.min(N - 1, Math.floor(f)), a = rails[i][j], b = rails[i][j + 1]; return { x: lerp(a.x, b.x, f - j), y: lerp(a.y, b.y, f - j) }; };
  const steep = z => 1 / Math.hypot(1, (centre(z + 3) - centre(z - 3)) / 6);
  /* 離最近的軌道幾公尺（水平方向，騰空的也算） */
  const toLane = (x, z) => { const c = steep(z); let d = Infinity; for (let i = 0; i < rails.length; i++) d = Math.min(d, Math.abs(x - railAt(i, z).x) * c); return z < 0 || z > Z ? Math.hypot(d, Math.max(-z, z - Z)) : d; };
  /* 從高度 y 往上到軌道還有多高（只看左右 wide 公尺內的軌道；沒有軌道回傳 Infinity）：高的東西不要長到軌道上 */
  const headroom = (x, z, y, wide = 9) => {
    if (z < -wide || z > Z + wide) return Infinity;
    let room = Infinity; for (let i = 0; i < rails.length; i++) for (const d of [-wide, 0, wide]) { const r = railAt(i, z + d); if (Math.hypot(r.x - x, d) < wide * 1.05) room = Math.min(room, r.y - y); } return room;
  };
  const ground = (x, z) => {
    const y = terrain(x, z), end = Math.min(z, Z - z);   // 傳送門前後軌道是平的，地面配合它；門後面慢慢接回自然地形
    if (end >= 60 || end <= -130) return y;
    const own = end < 0 ? smoothstep(-end, 30, 130) : ease(end / 60), side = smoothstep(toLane(x, z), 6, 40);
    return lerp(-RAIL, y, own + side * (1 - own));
  };
  const course = courseOf(tracks, 0);
  course.groundAt = course.surfaceAt = ground;
  const pads = calm.map(c => ({ x: centre(c.u * Z), y: height(c.u * Z), z: c.u * Z, rx: c.wide, rz: c.half, gap: c.gap ?? gap }));
  /* 軌道有幾成貼在地上（給測試用） */
  const grounded = () => { let on = 0, all = 0; for (const p of rails) for (const q of p) { all++; if (q.y - ground(q.x, q.z) < 1.2) on++; } return on / all; };
  return Object.assign(course, { centre, height, toLane, railAt, headroom, gapAt, pads, Z, noise, grounded, flight, half: mid * gap });
}

/* ---------- 地面的網：中間一條每 6 公尺一排、每 5 公尺一格，外面越來越疏 ---------- */
const NEAR = Array.from({ length: 25 }, (_, i) => (i - 12) * 5);   // 離中線幾公尺
const FAR = [60, 70, 82, 96, 112, 130, 150, 172, 197, 225, 255, 285, 315, 345, 375, 405, 435, 465, 495, 525, 555, 585, 615, 645, 675, 705, 740, 780, 830, 890, 960, 1040, 1130, 1230];
const ROW = 6, SPARSE = 18, KEEP = 180;
/* 鋪地面最花時間的是每個點的斜度與顏色，和別的東西無關：先記下來，場景建好後再一片一片補（rr-scene.js 的 riftScene；比賽中才不會一次停住太久） */
let chores = [];
export const takeChores = () => chores.splice(0);
/* tint(x, z, y, out)：顏色；reach：鋪到離軌道幾公尺遠 */
export function landSheets(scene, own, course, material, tint, { reach = 1230, name = 'RiftLand' } = {}) {
  const { centre, groundAt: H, Z } = course, OUT = FAR.filter(v => v <= reach), edge0 = OUT.at(-1), MARGIN = Math.round((edge0 - 114) / SPARSE) * SPARSE, n = new THREE.Vector3(), c = new THREE.Color();
  const patch = (cols, rows, edge = null) => {
    const w = cols.length, count = w * rows.length, P = new Float32Array(count * 3), N = new Float32Array(count * 3), C = new Float32Array(count * 3), index = [];
    rows.forEach((z, r) => {
      const mid = centre(z);
      cols.forEach((u, k) => {
        const i = (r * w + k) * 3, x = mid + u;
        let y = H(x, z), px = x;
        // 內外兩張網的交界：外面那張比較疏，裡面這張的邊要落在它的直線上，才沒有縫
        if (edge && Math.abs(u) === edge && z % SPARSE) { const a = Math.floor(z / SPARSE) * SPARSE, b = a + SPARSE, t = (z - a) / SPARSE; y = lerp(H(centre(a) + u, a), H(centre(b) + u, b), t); px = lerp(centre(a), centre(b), t) + u; }
        P[i] = px; P[i + 1] = y; P[i + 2] = z;
        if (r && k) { const a = (r - 1) * w + k - 1, b = a + 1, d = a + w, f = d + 1; if ((r + k) % 2) index.push(a, d, b, b, d, f); else index.push(a, d, f, a, f, b); }
      });
    });
    const g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, material); mesh.name = name; scene.add(mesh);
    chores.push(() => {
      rows.forEach((z, r) => {
        const mid = centre(z);
        cols.forEach((u, k) => {
          const i = (r * w + k) * 3, x = mid + u, far = Math.abs(u) > 60, e = far ? Math.min(14, 3 + Math.abs(u) * .02) : 2.5;
          n.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize().toArray(N, i); tint(x, z, P[i + 1], c).toArray(C, i);
        });
      });
      g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
    });
    return P;
  };
  const steps = (from, to, step) => { const out = []; for (let z = from; z <= to + .01; z += step) out.push(z); return out; };
  const first = -Math.ceil(MARGIN / SPARSE) * SPARSE, keep0 = -KEEP, keep1 = Math.ceil((Z + KEEP) / SPARSE) * SPARSE, last = keep1 + Math.ceil((MARGIN - KEEP) / SPARSE) * SPARSE;
  const LONG = SPARSE * 26, sides = [OUT.map(u => -u).reverse(), OUT], sheets = [];
  for (let z = first; z < last; z += LONG) { const rows = steps(z, Math.min(last, z + LONG), SPARSE); sides.forEach((cols, s) => sheets.push({ z, rows: rows.length, s, P: patch(cols, rows) })); }
  for (let z = keep0; z < keep1; z += SPARSE * 14) patch(NEAR, steps(z, Math.min(keep1, z + SPARSE * 14), ROW), 60);
  patch(NEAR, steps(first, keep0, SPARSE)); patch(NEAR, steps(keep1, last, SPARSE));

  /* 站在地上的東西用這個高度：遠處的網比較疏，要照網上的實際高度才不會浮起來 */
  course.groundAt = course.surfaceAt = (x, z) => {
    const u = x - centre(z), a = Math.abs(u);
    if (a <= 60 || a >= edge0 - 1 || z <= first || z >= last - .01) return H(x, z);
    const s = u > 0 ? 1 : 0, sheet = sheets[Math.floor((z - first) / LONG) * 2 + s], r = Math.floor((z - sheet.z) / SPARSE), v = (z - sheet.z) / SPARSE - r;
    let k = 0; while (OUT[k + 1] < a) k++;
    const t = (a - OUT[k]) / (OUT[k + 1] - OUT[k]), W = OUT.length, y = (rr, kk) => sheet.P[(Math.min(sheet.rows - 1, rr) * W + (s ? kk : W - 1 - kk)) * 3 + 1];
    return lerp(lerp(y(r, k), y(r, k + 1), t), lerp(y(r + 1, k), y(r + 1, k + 1), t), v);
  };
  return { H, first, last };
}

/* ---------- 路基：上面平、兩邊的斜坡接到地面。side(x, z, out) 斜坡的顏色、top 路面的顏色；軌道離地超過 HIGH 就停，斷面封起來 ---------- */
const HIGH = 2.6;
export function trackBed(scene, own, course, material, H, side, top, name) {
  const right = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), f = {}, c = new THREE.Color();
  for (const track of course.tracks) for (let from = 0; from < track.length; from += 400) {
    const position = [], colour = [], tri = [], to = Math.min(track.length, from + 400); let row = 0, was = false;
    const cap = back => { const a = (row - 1) * 4; tri.push(...(back ? [a, a + 1, a + 3, a + 1, a + 2, a + 3] : [a, a + 3, a + 1, a + 1, a + 3, a + 2])); };
    for (let m = from; m <= to + .01; m += 2.5) {
      track.sample(track.start + Math.min(m, to), f);
      const on = f.y - H(f.x, f.z) < HIGH;
      if (!on) { if (was) cap(true); was = false; continue; }
      right.set(1, 0, 0).applyQuaternion(q.setFromEuler(e.set(f.pitch, f.yaw, f.roll, 'YXZ')));
      for (const [o, dark] of [[-4.3, 1], [-1.9, 0], [1.9, 0], [4.3, 1]]) {
        const x = f.x + right.x * o, z = f.z + right.z * o; position.push(x, dark ? Math.min(f.y - .3, H(x, z) - .1) : f.y - .05 + right.y * o, z);
        if (dark) side(x, z, c); else c.set(top); colour.push(c.r, c.g, c.b);
      }
      row++;
      if (was) for (let k = 0; k < 3; k++) { const a = (row - 2) * 4 + k, b = a + 4; tri.push(a, b, a + 1, a + 1, b, b + 1); } else if (m > from) cap(false);
      was = true;
    }
    if (!tri.length) continue;
    const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(tri); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material); mesh.name = name; scene.add(mesh);
  }
}
