/* 礦車競速 — 地景依「軌道長度」分配
   原版引擎照地圖面積分地景：老師設四種各 25%，地圖上確實各占四分之一，但軌道只經過其中一部分，
   常常有一種完全沒出現。這裡改成照「比賽時真的會開過去的路」來分：交界線的位置用軌道上的取樣點算，
   所以設定幾 % 就大約有幾 % 的路是那種地景。異次元那一段（中段）學生不一定看得到，只算一半的份量。
   介面和引擎的 createBiomeLayout 一樣，建好世界之後換上去就好（engine/ 不用改）。 */
import { TAU, clamp, smoothstep, wrap, randomGenerator } from '../engine/core.js?v=13.0.0';
import { normalizeMix } from '../engine/biome-blend.js?v=13.0.0';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';

const PER_LANE = 720, RIFT_WEIGHT = .5;

/* 比賽會經過的點：[{ x, z, w, lane }]，w 是份量 */
export function racePoints(route, raceMetres, rift) {
  const out = [], tracks = route.lanes ? route.lanes.map(track => [track, 0]) : route.turnStarts.map(start => [route, start]);
  for (const [lane, [track, start]] of tracks.entries()) for (let i = 0; i < PER_LANE; i++) {
    const u = (i + .5) / PER_LANE, s = start + u * raceMetres, p = track.sample(route.lanes ? s : wrap(s, route.length), {});
    out.push({ x: p.x, z: p.z, w: rift && u > RIFT_ENTRY && u < RIFT_EXIT ? RIFT_WEIGHT : 1, lane });
  }
  return out;
}

export function trackBiomeLayout(route, input, seed, points) {
  const mix = normalizeMix(input), d = route.squareSize, halfDepth = route.halfDepth ?? d / 2, area = 4 * d * halfDepth;
  const random = randomGenerator(seed + ':biome-field');
  const phase = Array.from({ length: 3 }, () => random() * TAU), tilt = (random() - .5) * .58;
  const field = (x, z) => {
    const u = x / d, v = z / d;
    return x + tilt * z + d * (.18 * Math.sin(TAU * v + phase[0]) + .074 * Math.sin(2 * TAU * v + phase[1]) + .047 * Math.sin(TAU * (v + .48 * u) + phase[2]));
  };
  /* 每條車道把軌道上的點照地景場的數值排好，累積到設定的比例就是交界線；三條車道取平均 */
  const lanes = new Map(), boundaries = mix.slice(1).map(() => 0); let low = 0, high = 0;
  for (const p of points) { if (!lanes.has(p.lane)) lanes.set(p.lane, []); lanes.get(p.lane).push([field(p.x, p.z), p.w]); }
  for (const line of lanes.values()) {
    line.sort((a, b) => a[0] - b[0]);
    const total = line.reduce((a, p) => a + p[1], 0); let k = 0, sum = 0, want = 0;
    mix.slice(0, -1).forEach((row, i) => {
      want += row.percent / 100 * total;
      while (k < line.length - 1 && sum + line[k][1] <= want) sum += line[k++][1];
      boundaries[i] += line[k][0] / lanes.size;
    });
    low += line[0][0] / lanes.size; high += line.at(-1)[0] / lanes.size;
  }
  /* 交界的漸層不能比那塊地景還寬，不然窄的地景永遠混著隔壁的顏色 */
  const edges = [low, ...boundaries, high], gaps = edges.slice(1).map((b, i) => (b - edges[i]) * (i && i < edges.length - 2 ? .46 : .8));
  const halfWidth = mix.length === 1 ? 0 : clamp(Math.min(...gaps), 12, clamp(d * .09, 56, 105));

  function weightsAtField(value, out) {
    let previous = 0;
    for (const [i, boundary] of boundaries.entries()) {
      const next = 1 - smoothstep(boundary - halfWidth, boundary + halfWidth, value);
      out[mix[i].biome] = next - previous; previous = next;
    }
    out[mix.at(-1).biome] = 1 - previous;
    return out;
  }
  let lastX = NaN, lastZ = NaN, lastWeights;
  const single = mix.length === 1 ? { [mix[0].biome]: 1 } : null;
  function weightsAt(x, z, out) {
    if (out) return weightsAtField(field(x, z), out);
    if (single) return single;
    if (x !== lastX || z !== lastZ) { lastX = x; lastZ = z; lastWeights = weightsAtField(field(x, z), {}); }
    return lastWeights;
  }
  const location = {};
  const weightsAtDistance = (distance, out = {}) => { const p = route.sample(distance, location); return weightsAt(p.x, p.z, out); };
  function choose(weights, randomSource = Math.random) {
    let remaining = randomSource();
    for (const row of mix) { remaining -= weights[row.biome] || 0; if (remaining < 0) return row.biome; }
    return mix.at(-1).biome;
  }
  function dominant(weights) {
    let best = mix[0].biome;
    for (const row of mix) if ((weights[row.biome] || 0) > (weights[best] || 0)) best = row.biome;
    return best;
  }
  function report() {
    const areaShares = mix.map(() => 0), railShares = mix.map(() => 0), weights = {}, columns = 192, rows = 96;
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      weightsAt(-d + (i + .5) / columns * 2 * d, (j + .5) / rows * (2 * halfDepth) - halfDepth, weights);
      mix.forEach((row, n) => { areaShares[n] += weights[row.biome]; });
    }
    for (const p of points) { const b = dominant(weightsAt(p.x, p.z, weights)); railShares[mix.findIndex(row => row.biome === b)] += 1 / points.length; }
    return {
      basis: 'race-track-length', mapAreaSquareMetres: area, transitionIncluded: true, nominalTransitionMetres: halfWidth * 2, routeLengthMetres: route.length,
      regions: mix.map((row, i) => {
        const share = areaShares[i] / (columns * rows);
        return { biome: row.biome, requestedPercent: row.percent, actualPercent: share * 100, weightedSquareMetres: share * area, routePercent: railShares[i] * 100, routeWeightedMetres: railShares[i] * route.length };
      })
    };
  }
  function centerOf(biome) {
    if (!mix.some(row => row.biome === biome)) return null;
    let best = 0, distance = null; const weights = {};
    for (let i = 0; i < 512; i++) { const s = route.length * (i + .5) / 512, value = weightsAtDistance(s, weights)[biome]; if (value > best) { best = value; distance = s; } }
    return distance;
  }
  return { mix, weightsAtDistance, weightsAt, choose, dominant, report, centerOf, halfWidth };
}

/* 建好 RailWorld、還沒鋪地面之前呼叫：換掉地景分配，連帶重排湖泊與橋的樣式（引擎建構時是照舊的分配決定的） */
export function balanceBiomes(world) {
  const { config, route } = world;
  if (!world.biomeLayout) return;
  world.biomeLayout = trackBiomeLayout(route, config.biomeMix, config.seed, racePoints(route, config.length * 1000, config.riftChance > 0));
  world.biomeReport = world.biomeLayout.report();
  world.lake = world.planLake();
  const b = world.features.bridge;
  if (b && !b.spans) {
    b.style = ['Forest', 'Pastoral', 'Rural'].includes(world.dominantBiomeAt(b.x, b.z)) ? 'wood' : 'steel';
    b.name = b.style === 'wood' ? '河谷木橋' : '河谷鋼橋';
  }
}
