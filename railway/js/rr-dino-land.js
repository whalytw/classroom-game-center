/* 礦車競速 — 「恐龍時代」的大地
   - layDinoTracks：把三條漂浮軌道改鋪在地表上（全長不變：比賽只看走了幾公尺），跟著山谷左彎右拐、上坡下坡
   - buildLand：一整片連續的地面。軌道附近每格約 5 公尺，越遠越疏；山和地面是同一張網，不會看到薄殼或接縫；
     草、泥土、岩石的細節在著色器裡用雜訊貼圖畫，表面平滑、看不出一片一片的三角形
   - 火山：山腳慢慢貼平到地面，有火山口、溝谷、岩漿流；煙是面向鏡頭的柔和圓片
   - puffs：煙、塵土共用的圓片（霸王龍追車也用） */
import * as THREE from 'three';
import { routeFromPolyline } from '../engine/core.js?v=13.0.0';
import { TAU, courseOf } from './rr-rift-kit.js?v=rr42';
import { ease, noiseOf, landSheets, trackBed, remember } from './rr-rift-land.js?v=rr42';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const LANE_GAP = 24, GAP = 16.5, MEADOW = 9, RAIL = .55;   // 傳送門前後三條軌道的間距、路上的間距、散開時多加幾公尺；軌道比地面高多少
/* 巨大骸骨（assets/models/rex-skeleton.glb）：z = 0 是肋骨中間、頭朝 -z；軌道在 x = −gap、0、gap。front／back：骨架前後各到幾公尺 */
export const REX = { gap: 10, front: 130, back: 146 };
/* ---------- 山谷的形狀與軌道 ---------- */
/* rexAt：骸骨在第幾公尺（沿著 z）。那一段左右彎、上下坡都「停住」，出了骨架再接著走，所以沒有急彎 */
export function layDinoTracks(tracks, random, rexAt) {
  const L = tracks[0].length, mid = (tracks.length - 1) / 2, noise = noiseOf(random), between = (a, b) => a + (b - a) * random();
  const hand = random() < .5 ? -1 : 1, ph = Array.from({ length: 6 }, () => random() * TAU);
  const wide = between(48, 60), hillsA = between(9, 12), hillsB = between(3.6, 4.8);
  let Z = L * .95;   // 路線往前的總長；下面會調到剛好讓軌道全長等於 L
  const gate = (z, d) => ease(clamp(z / d, 0, 1)) * ease(clamp((Z - z) / d, 0, 1));   // 傳送門附近要直、要平
  const still = d => 1 - smoothstep(Math.abs(d), 140, 230), HELD = [0]; for (let d = 1; d <= 232; d++) HELD.push(HELD[d - 1] + still(d - .5));
  const held = z => { const d = z - rexAt, a = Math.min(231, Math.abs(d)), i = Math.floor(a); return z - Math.sign(d) * lerp(HELD[i], HELD[i + 1], a - i); };
  let centre = z => { const q = held(z); return hand * gate(z, 170) * (wide * Math.sin(q / 172 + ph[0]) + 17 * Math.sin(q / 76 + ph[1])); };
  let height = z => { const q = held(z); return gate(z, 130) * (hillsA * Math.sin(q / 92 + ph[2]) + hillsB * Math.sin(q / 45 + ph[3]) + 5 * Math.sin(q / 260 + ph[4])); };
  /* 每隔兩三百公尺，軌道往兩旁散開，中間空出來的草地站著恐龍（rr-dinosaurs.js 的 DinoHerds）；骨骸附近不散開 */
  const meadows = [], every = 235;
  for (let k = 0, n = Math.floor(Z / every); k < n; k++) { const z = (k + .55 + .3 * (random() - .5)) * Z / n; if (z > 190 && z < Z - 200 && Math.abs(z - rexAt) > 230) meadows.push({ z }); }
  const inRex = z => 1 - smoothstep(Math.abs(z - rexAt + 31), 106, 186);
  const gapAt = z => lerp(lerp(LANE_GAP, GAP + MEADOW * Math.min(1, meadows.reduce((sum, m) => sum + ease(clamp(1.45 - Math.abs(z - m.z) / 62, 0, 1)), 0)), gate(z, 150)), REX.gap, inRex(z));   // 骸骨裡面靠攏
  const volcanoes = [], flats = [];

  /* 自然地形：a = 離山谷中線多遠。中間緩緩起伏，往外變成丘陵，再往外是山 */
  const terrain = (x, z) => {
    const a = Math.abs(x - centre(z)), over = Math.max(0, -z, z - Z), far = Math.hypot(a, over);
    let y = height(z) + (.3 + .7 * smoothstep(a, 40, 110)) * 1.7 * noise(x / 46, z / 46);
    const hills = smoothstep(far, 42, 190);
    if (hills > 0) y += hills * (9 * noise(x / 88 + 9, z / 88) + 2.6 * noise(x / 27, z / 27 + 5) + 11 * smoothstep(far, 60, 320));
    let m = smoothstep(far, 250, 640) * (1 - .55 * smoothstep(far, 830, 1100));
    if (m > 0) {
      for (const v of volcanoes) m *= smoothstep(Math.hypot(x - v.x, z - v.z), v.R * .55, v.R * 1.35);
      const ridge = 1 - Math.abs(noise(x / 330 + 3, z / 330)), fold = 1 - Math.abs(noise(x / 120, z / 120 + 7));
      y += m * (30 + 200 * ridge * ridge * (.55 + .45 * noise(x / 520, z / 520 + 2)) + 46 * fold * ridge + 9 * noise(x / 38, z / 38));
    }
    const pad = Math.hypot(Math.max(0, Math.abs(x - centre(rexAt)) - 40) / 70, Math.max(0, Math.abs(z - rexAt) - 100) / 90);   // 骸骨底下整平
    return pad < 1 ? lerp(height(rexAt), y, smoothstep(pad, 0, 1)) : y;
  };

  /* 每條軌道：貼著地面走。左右的間距固定，所以三條幾乎一樣長；差的那一點用很小的蛇行補足 */
  const N = Math.ceil(L / 2.5);
  const build = (i, sway) => {
    const points = [], distances = new Float64Array(N + 1);
    for (let k = 0; k <= N; k++) {
      const z = Z * k / N, g = gate(z, 150), x = centre(z) + (i - mid) * gapAt(z) + sway * g * (1 - inRex(z)) * Math.sin(z / 15 + i * 2);
      points.push({ x, y: lerp(0, terrain(x, z) + RAIL, ease(clamp(Math.min(z, Z - z) / 60, 0, 1))), z, bank: 0 });
      if (k) { const a = points[k - 1], b = points[k]; distances[k] = distances[k - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
    }
    return { points, distances, length: distances[N] };
  };
  for (let n = 0; n < 12; n++) Z += (L - Math.max(...tracks.map((_, i) => build(i, 0).length))) * .9;
  centre = remember(centre); height = remember(height);   // Z 定了以後才能記
  const rails = tracks.map((track, i) => {
    let lo = 0, hi = 4.4, path = build(i, 0);
    for (let n = 0; n < 22 && Math.abs(path.length - L) > .02; n++) { const s = (lo + hi) / 2; path = build(i, s); if (path.length < L) lo = s; else hi = s; }
    const { points, distances } = path, k = L / path.length;
    for (let j = 0; j <= N; j++) distances[j] *= k;
    distances[N] = L;
    const h = Z / N;   // 轉彎時車身往內側傾一點
    for (let j = 6; j < N - 6; j++) points[j].bank = clamp(-(points[j + 6].x + points[j - 6].x - 2 * points[j].x) / (36 * h * h) * 26, -.12, .12) * gate(j * h, 90);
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
  /* 離最近的軌道幾公尺；side 不寫 = 三條都算 */
  const toLane = (x, z) => { const c = 1 / Math.hypot(1, (centre(z + 3) - centre(z - 3)) / 6); let d = Infinity; for (let i = 0; i < rails.length; i++) d = Math.min(d, Math.abs(x - railAt(i, z).x) * c); return z < 0 || z > Z ? Math.hypot(d, Math.max(-z, z - Z)) : d; };
  /* 真正的地面：軌道底下剛好在路基高度；大型動物腳下可以整平（flats），但不會動到軌道 */
  const ground = (x, z) => {
    let y = terrain(x, z);
    const end = Math.min(z, Z - z);   // 傳送門前後軌道是平的，地面配合它；門後面慢慢接回自然地形
    if (end < 60 && end > -130) { const own = end < 0 ? smoothstep(-end, 30, 130) : ease(end / 60), side = smoothstep(toLane(x, z), 6, 40); y = lerp(-RAIL, y, own + side * (1 - own)); }
    for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r * 1.7) y = lerp(f.y, y, Math.max(smoothstep(d, f.r, f.r * 1.7), 1 - smoothstep(toLane(x, z), 4, 9))); }
    return y;
  };
  const course = courseOf(tracks, 0);
  course.groundAt = course.surfaceAt = ground;
  return Object.assign(course, { centre, toLane, railAt, gapAt, meadows, volcanoes, flats, Z, noise, half: mid * GAP, rex: { x: centre(rexAt), y: height(rexAt), z: rexAt } });
}

/* ---------- 雜訊貼圖（只算一次）：RG 兩種深淺、BA 表面的凹凸方向 ---------- */
let grainData = null;
function grainTexture(own) {
  const S = 256;
  if (!grainData) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layer = (freq, gain, octaves) => {
      const h = new Float32Array(S * S); let amp = 1, sum = 0;
      for (let o = 0; o < octaves; o++, freq *= 2, amp *= gain) {
        const t = Float32Array.from({ length: freq * freq }, rnd); sum += amp;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const fx = x / S * freq, fy = y / S * freq, i = Math.floor(fx), k = Math.floor(fy), u = ease(fx - i), v = ease(fy - k), i1 = (i + 1) % freq, k1 = (k + 1) % freq;
          h[y * S + x] += amp * lerp(lerp(t[k * freq + i], t[k * freq + i1], u), lerp(t[k1 * freq + i], t[k1 * freq + i1], u), v);
        }
      }
      return h.map(v => v / sum);
    };
    const a = layer(4, .62, 6), b = layer(8, .75, 5); grainData = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, r = y * S + (x + 1) % S, d = ((y + 1) % S) * S + x, h = k => a[k] * .5 + b[k] * .5;
      grainData.set([a[i] * 255, b[i] * 255, clamp(128 + (h(i) - h(r)) * 1500, 0, 255), clamp(128 + (h(i) - h(d)) * 1500, 0, 255)], i * 4);
    }
  }
  const t = own(new THREE.DataTexture(grainData, S, S)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/* 地面、火山、岩石共用的材質：顏色由頂點給大方向，細節用貼圖；陡的地方露出岩石 */
export function earthMaterial(own, clock, grain, { lava = false, bed = false, rock = false } = {}) {
  const m = own(new THREE.MeshStandardMaterial({ vertexColors: !rock, roughness: 1 }));
  m.onBeforeCompile = shader => {
    shader.uniforms.clock = clock; shader.uniforms.grain = { value: grain };
    const vary = 'varying vec3 vEarth; varying vec3 vSteep;' + (lava ? ' varying vec3 vCone;' : '');
    shader.vertexShader = vary + (lava ? 'attribute vec3 cone;' : '') + '\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${rock ? 'vEarth = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vSteep = normalize(mat3(instanceMatrix) * normal);' : 'vEarth = position; vSteep = normal;'} ${lava ? 'vCone = cone;' : ''}`);
    shader.fragmentShader = `uniform sampler2D grain; uniform float clock; ${vary}\n` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 steepN = normalize(vSteep); vec2 flatUv = vEarth.xz; float tall = 1. - smoothstep(.5, .8, steepN.y);
        vec2 sideUv = vec2(vEarth.x + vEarth.z, vEarth.y * 1.4);
        vec4 g1 = mix(texture2D(grain, flatUv * .11), texture2D(grain, sideUv * .09), tall), g2 = mix(texture2D(grain, flatUv * .021 + .37), texture2D(grain, sideUv * .017 + .2), tall), g3 = texture2D(grain, flatUv * .0043);
        ${bed ? 'diffuseColor.rgb *= .72 + .56 * texture2D(grain, flatUv * .47).g;' : ''}
        float mottle = g2.r * .55 + g1.g * .45;
        ${rock ? '' : `float bare = smoothstep(.53, .66, g3.r * .55 + g2.g * .45);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.255, .165, .092), bare * .62);
        float cliff = smoothstep(.86, .66, steepN.y + (g2.r - .5) * .34);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.235, .185, .15) * (.8 + .5 * g2.g), cliff);`}
        diffuseColor.rgb *= .42 + 1.16 * mottle;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 bump = (g1.ba - .5) * ${bed ? '1.5' : '1.15'} + (g2.ba - .5) * .75;
        normal = normalize(normal + (viewMatrix * vec4(bump.x, 0., bump.y, 0.)).xyz * faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${lava ? `float stream = smoothstep(.62, .8, sin(vCone.x * 5. + sin(vCone.y * 9. + vCone.x * 2.) * 1.1 + g2.r * 2.2) * .5 + .5) * smoothstep(.34, .8, vCone.y) * smoothstep(.35, .6, g3.r + g2.g * .5);
        float crust = smoothstep(.42, .62, texture2D(grain, vec2(vCone.x * .8, vCone.y * 1.5 + clock * .006)).r);
        float mouth = vCone.z;
        diffuseColor.rgb *= 1. - .55 * smoothstep(.3, .95, vCone.y);
        totalEmissiveRadiance += vec3(1., .16, .015) * (stream * (.3 + .75 * crust) + mouth * (1.1 + .4 * sin(clock * 1.3 + vCone.x * 4.)));` : ''}`);
  };
  m.customProgramCacheKey = () => 'earth' + [lava, bed, rock];
  return m;
}

/* ---------- 地面 ---------- */
export function buildLand(scene, own, course, clock, random) {
  const { centre, groundAt: H, Z, volcanoes, noise } = course, grain = grainTexture(own), material = earthMaterial(own, clock, grain);
  const grass = new THREE.Color('#7f9a3e'), dry = new THREE.Color('#a58f4c'), moss = new THREE.Color('#56783a'), stone = new THREE.Color('#7a6450'), c = new THREE.Color();
  const tint = (x, z, y, out) => {
    out.copy(grass).lerp(dry, smoothstep(noise(x / 95 + 20, z / 95), -.35, .55)).lerp(moss, smoothstep(noise(x / 60, z / 60 + 30), .1, .7) * .7);
    return out.lerp(stone, smoothstep(y - 45, 0, 110) * .85);
  };
  const n = new THREE.Vector3();
  landSheets(scene, own, course, material, tint, { name: 'DinoLand' });

  /* ---- 火山 ---- */
  const lavaRock = volcanoes.length ? earthMaterial(own, clock, grain, { lava: true }) : null, basalt = new THREE.Color('#5a463c'), ash = new THREE.Color('#3d322d');
  for (const v of volcanoes) {
    const RINGS = 44, SPOKES = 120, count = (RINGS + 1) * (SPOKES + 1), P = new Float32Array(count * 3), C = new Float32Array(count * 3), K = new Float32Array(count * 3), index = [], hole = .085, top = v.H;
    const shape = (r, a) => {   // r：0 中心～1 山腳
      const ca = Math.cos(a), sa = Math.sin(a), gully = 1 - Math.abs(noise(ca * 5.5 + v.x * .01, sa * 5.5 + r * 1.6)), fine = noise(ca * 15 + 4, sa * 15 + r * 7), rim = hole * (1 + .16 * noise(ca * 2 + 11, sa * 2));
      if (r < rim) return top * (.8 + .115 * smoothstep(r / rim, .45, 1));
      const k = clamp((r - rim) / (1 - rim), 0, 1), slope = (1 - k) ** 2.15 * .92 + .06 * (1 - k) * (1 - k);
      return top * (slope * (.945 + .055 * noise(ca * 3 + 2, sa * 3)) - (.085 * gully * gully + .018 * fine) * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 1.2 * (1 - k * .55));
    };
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SPOKES; s++) {
      const f = r < 6 ? r / 6 * hole * 1.3 : hole * 1.3 + (1 - hole * 1.3) * ((r - 6) / (RINGS - 6)) ** 1.25, a = s / SPOKES * TAU, x = v.x + Math.cos(a) * f * v.R, z = v.z + Math.sin(a) * f * v.R, i = (r * (SPOKES + 1) + s) * 3, h = shape(f, s === SPOKES ? 0 : a);
      const y = course.surfaceAt(x, z) + h - (r === RINGS ? 14 : r === RINGS - 1 ? 2.5 : 0);   // 山腳稍微埋進地裡
      P[i] = x; P[i + 1] = y; P[i + 2] = z;
      tint(x, z, 0, c).lerp(basalt, smoothstep(h, 2, top * .2)).lerp(ash, smoothstep(h, top * .35, top * .85)).toArray(C, i);
      K[i] = a; K[i + 1] = clamp(h / top, 0, 1); K[i + 2] = 1 - smoothstep(f, hole * .55, hole * .85);
      if (r && s) { const q = (r - 1) * (SPOKES + 1) + s - 1, b = q + 1, d = q + SPOKES + 1, e = d + 1; index.push(q, b, d, b, e, d); }
    }
    const g = own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('cone', new THREE.BufferAttribute(K, 3)); g.setIndex(index); g.computeVertexNormals();
    const N = g.getAttribute('normal');   // 接縫（0 度和 360 度）的法線要一樣
    for (let r = 0; r <= RINGS; r++) { const a = r * (SPOKES + 1), b = a + SPOKES; n.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
    const mesh = new THREE.Mesh(g, lavaRock); mesh.name = 'Volcano'; scene.add(mesh);
    v.mouth = course.surfaceAt(v.x, v.z) + top * .9;
  }

  /* ---- 路基：碎石，兩邊的斜坡接到地面 ---- */
  const soil = new THREE.Color('#7d6a48');
  trackBed(scene, own, course, earthMaterial(own, clock, grain, { bed: true }), H, (x, z, out) => tint(x, z, 0, out).lerp(soil, .25), '#a0907c', 'DinoTrackBed');
  return { grain };
}

/* ---------- 煙與塵土：一群面向鏡頭的柔和圓片。每片：位置、大小、顏色、透明度 ---------- */
export function puffs(own, max, name) {
  const g = own(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), odd = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  for (const a of [spot, look, odd]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('spot', spot); g.setAttribute('look', look); g.setAttribute('odd', odd); g.instanceCount = 0;
  const material = own(new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { clock: { value: 0 } }]), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 spot, look; attribute float odd; varying vec2 vUv; varying vec4 vLook; varying float vOdd;
      #include <fog_pars_vertex>
      void main() { vUv = position.xy; vLook = look; vOdd = odd; float a = odd * 6.283; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec4 mvPosition = viewMatrix * vec4(spot.xyz, 1.); mvPosition.xy += r * position.xy * spot.w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float clock; varying vec2 vUv; varying vec4 vLook; varying float vOdd;
      #include <fog_pars_fragment>
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
      void main() {
        float r = length(vUv); if (r > 1.) discard;
        float n = n2(vUv * 2.1 + vOdd * 31. + clock * .12) * .6 + n2(vUv * 4.7 - vOdd * 17.) * .4;
        float a = smoothstep(1., .1, r + (n - .5) * .8) * vLook.a; if (a < .004) discard;
        gl_FragColor = vec4(vLook.rgb * (.74 + .5 * n), a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  }));
  const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = 5;
  let n = 0;
  return {
    mesh, begin(clock) { n = 0; material.uniforms.clock.value = clock; },
    add(x, y, z, size, colour, alpha, seed) { if (n >= max || alpha <= .004) return; spot.setXYZW(n, x, y, z, size); look.setXYZW(n, colour.r, colour.g, colour.b, alpha); odd.setX(n++, seed); },
    end() { g.instanceCount = n; spot.needsUpdate = look.needsUpdate = odd.needsUpdate = true; mesh.visible = n > 0; }
  };
}
