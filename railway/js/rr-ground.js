/* 礦車競速 — 地面與碎石路的細節
   原本的地面只有頂點顏色，近看是一片素色。這裡疊上程式畫的細節貼圖（一張四合一：草、土、岩石裂紋、沙紋），
   依八種地景混合，再加上大塊的色斑、陡坡露出岩石、火山地面的岩漿裂縫。
   鐵軌底下的平板換成有厚度的碎石路：中間高、兩側斜下去埋進地面，石頭有明暗。
   貼圖全部在載入時算出來，不用下載；整個網頁只算一次。沒有使用外部圖片。 */
import * as THREE from 'three';
import { clamp, lerp, smoothstep, randomGenerator, TAU } from '../engine/core.js?v=13.0.0';

const N = 512;
/* ---------- 可以無縫拼接的雜訊 ---------- */
function lattice(cells, random) { const a = new Float32Array(cells * cells); for (let i = 0; i < a.length; i++) a[i] = random(); return a; }
function addNoise(out, cells, gain, random) {
  const a = lattice(cells, random), k = cells / N;
  for (let y = 0, i = 0; y < N; y++) {
    const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * cells, r1 = (y0 + 1) % cells * cells;
    for (let x = 0; x < N; x++, i++) {
      const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
      const p = a[r0 + x0] + (a[r0 + x1] - a[r0 + x0]) * sx, q = a[r1 + x0] + (a[r1 + x1] - a[r1 + x0]) * sx;
      out[i] += (p + (q - p) * sy - .5) * gain;
    }
  }
  return out;
}
const fbm = (list, random) => { const o = new Float32Array(N * N); for (const [c, g] of list) addNoise(o, c, g, random); return o; };
/* 石頭格子：每一點離最近、第二近的石心多遠，屬於哪一顆 */
function stones(cells, random, visit) {
  const px = lattice(cells, random), py = lattice(cells, random), k = cells / N;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const fx = x * k, fy = y * k, cx = fx | 0, cy = fy | 0; let a = 9, b = 9, id = 0, dx = 0, dy = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const c = ((cy + v + cells) % cells) * cells + (cx + u + cells) % cells, ex = cx + u + .14 + px[c] * .72 - fx, ey = cy + v + .14 + py[c] * .72 - fy, d = ex * ex + ey * ey;
      if (d < a) { b = a; a = d; id = c; dx = ex; dy = ey; } else if (d < b) b = d;
    }
    visit(i, Math.sqrt(a), Math.sqrt(b), id, dx, dy);
  }
}
function centre(a, spread) {   // 平均拉到 0、幅度拉到差不多
  let m = 0, v = 0; for (const x of a) m += x; m /= a.length; for (const x of a) v += (x - m) ** 2; v = Math.sqrt(v / a.length) || 1;
  for (let i = 0; i < a.length; i++) a[i] = clamp(.5 + (a[i] - m) / v * spread, 0, 1);
  return a;
}
function texture(data) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true;
  return t;
}
/* 草：畫幾千根草葉（用畫布比較快） */
function grassField(random) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#707070'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x = random() * N, y = random() * N, a = -Math.PI / 2 + (random() - .5) * 1.9, l = 9 + random() * 20, bend = (random() - .5) * 9, s = 50 + i / 5200 * 90 + random() * 70 | 0;
    g.strokeStyle = `rgb(${s},${s},${s})`; g.lineWidth = 1.3 + random() * 1.7;
    for (const ox of x < 34 ? [0, N] : x > N - 34 ? [0, -N] : [0]) for (const oy of y < 34 ? [0, N] : y > N - 34 ? [0, -N] : [0]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 + bend, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
    }
  }
  const d = g.getImageData(0, 0, N, N).data, o = fbm([[6, .35], [13, .2]], random);
  for (let i = 0; i < o.length; i++) o[i] += d[i * 4] / 255;
  return o;
}
let shared = null;
export function groundTextures() {
  if (shared) return shared;
  const random = randomGenerator('rr-ground-textures'), data = new Uint8Array(N * N * 4);
  const grass = centre(grassField(random), .19), soil = fbm([[8, .7], [19, .5], [47, .4], [128, .35]], random), rock = new Float32Array(N * N), sand = fbm([[5, 1], [11, .4]], random);
  stones(23, random, (i, a, b, id) => { const r = .16 + (id * 7919 % 97) / 97 * .3; if (id * 31 % 5 < 2 && a < r) soil[i] += .55 * (1 - (a / r) ** 2) + .1; });
  const warp = fbm([[9, .5], [23, .22]], random);
  stones(6, random, (i, a, b, id) => { const e = b - a + warp[i] * .16; rock[i] = smoothstep(.0, .13, e) * (.72 + (id * 7919 % 89) / 89 * .28) + warp[i] * .35; });
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const s = Math.sin(TAU * (y / N * 11 + x / N * 2 + sand[i] * 1.15)); sand[i] = .5 + .5 * Math.sign(s) * Math.abs(s) ** .8; }
  centre(soil, .17); centre(sand, .2);
  for (let i = 0; i < N * N; i++) { data[i * 4] = grass[i] * 255; data[i * 4 + 1] = soil[i] * 255; data[i * 4 + 2] = clamp(rock[i], 0, 1) * 255; data[i * 4 + 3] = sand[i] * 255; }
  /* 碎石：R 明暗、G 每顆石頭的色相、B A 斜面方向 */
  const h = new Float32Array(N * N), tone = new Float32Array(N * N), hue = new Uint8Array(N * N), rough = fbm([[64, .5], [128, .5]], random);
  stones(19, random, (i, a, b, id) => {
    const size = .72 + (id * 6151 % 83) / 83 * .5, e = Math.min(b - a, size * .62 - a), dome = smoothstep(0, .3, e), r = (id * 7919 % 101) / 101;
    h[i] = dome * (.75 + r * .5) - a * .55 + rough[i] * .16; tone[i] = (.3 + .7 * smoothstep(-.02, .16, e)) * (.72 + r * .4 + rough[i] * .18); hue[i] = (id * 104729 % 251);
  });
  const gravel = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    gravel[i * 4] = clamp(tone[i], 0, 1) * 255; gravel[i * 4 + 1] = hue[i];
    gravel[i * 4 + 2] = clamp(.5 + (at(x - 1, y) - at(x + 1, y)) * 2.6, 0, 1) * 255; gravel[i * 4 + 3] = clamp(.5 + (at(x, y - 1) - at(x, y + 1)) * 2.6, 0, 1) * 255;
  }
  return shared = { detail: texture(data), gravel: texture(gravel) };
}

/* 每種地景：tint 底色與份量、ch 四種細節（草、土、岩、沙）的強度、patch 色斑、lava 岩漿裂縫、stone 碎石路的顏色 */
const LOOK = {
  Forest: { tint: ['#6c8a45', .3], ch: [1, .35, 0, 0], patch: ['#7d6238', .5], cliff: '#6e6250', stone: '#a39a88' },
  Hills: { tint: ['#93ab5c', .28], ch: [.9, .3, 0, 0], patch: ['#b7a964', .42], cliff: '#857a62', stone: '#aca48f' },
  Pastoral: { tint: ['#94b356', .32], ch: [1, .15, 0, 0], patch: ['#cdbb62', .4], cliff: '#857a62', stone: '#b0a78f' },
  Desert: { tint: ['#e2ad68', .35], ch: [0, .22, 0, 1], patch: ['#c67f49', .42], cliff: '#a8623a', stone: '#c9a47a' },
  Rural: { tint: ['#a0a462', .3], ch: [.75, .45, 0, 0], patch: ['#a5804f', .5], cliff: '#7d6d55', stone: '#ab9c82' },
  Lakeside: { tint: ['#74a35c', .32], ch: [.95, .25, 0, 0], patch: ['#c3b684', .42], cliff: '#77766a', stone: '#a5a295' },
  Snow: { tint: ['#eaf3fb', .8], ch: [0, .12, 0, .42], patch: ['#bcd3ea', .5], cliff: '#a9b8c8', stone: '#c6ccd2' },
  Volcano: { tint: ['#2f2a2e', .88], ch: [0, .35, 1, 0], patch: ['#56302a', .45], cliff: '#38322f', lava: 1, stone: '#6b6563' }
};
const linear = hex => new THREE.Color(hex);

/* 這個位置的石頭是什麼顏色（依地景混合） */
export function stoneAt(world, x, z) {
  const q = world.biomeLayout ? world.biomeLayout.weightsAt(x, z, {}) : world.weightsAt(x, z), c = new THREE.Color(0, 0, 0); let sum = 0;
  for (const id in q) if (LOOK[id] && q[id] > 0) { const s = linear(LOOK[id].stone); c.r += s.r * q[id]; c.g += s.g * q[id]; c.b += s.b * q[id]; sum += q[id]; }
  return sum > .01 ? c.multiplyScalar(1 / sum) : linear('#aca48f');
}

/* 哪裡是哪種地景：做成一張小地圖給著色器查（四個顏色通道 = 這張地圖的四種地景） */
function biomeMap(world) {
  const W = 256, H = 128, d = world.route.squareSize, hd = world.route.halfDepth ?? d / 2, ids = world.activeBiomes, data = new Uint8Array(W * H * 4), w = {};
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const px = -d + (x + .5) / W * 2 * d, pz = -hd + (y + .5) / H * 2 * hd, q = world.biomeLayout ? world.biomeLayout.weightsAt(px, pz, w) : world.weightsAt(px, pz);
    for (let k = 0; k < 4; k++) data[i * 4 + k] = Math.round((q[ids[k]] || 0) * 255);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  world.ownedTextures.push(t);
  return { map: t, half: new THREE.Vector2(d, hd) };
}

const BUMP = `
  vec3 rrBump(vec3 pos, vec3 nor, float h, float face) {
    vec2 g = vec2(dFdx(h), dFdy(h)); vec3 sx = normalize(dFdx(pos)), sy = normalize(dFdy(pos)), r1 = cross(sy, nor), r2 = cross(nor, sx);
    float det = dot(sx, r1) * face; vec3 q = sign(det) * (g.x * r1 + g.y * r2);
    return normalize(abs(det) * nor - q);
  }`;

/* 地面是畫面上最大的一塊，每個像素要算八次「大片深淺」的雜訊，每次要算四個亂數。
   亂數先算好存成一張 256×256 的小圖，讓顯示晶片直接內插：花紋一樣，每次只查一次圖 */
let noiseMap = null;
function noiseLattice() {
  if (noiseMap) return noiseMap;
  const n = 256, data = new Uint8Array(n * n), at = i => (i < n / 2 ? i : i - n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = Math.sin(at(x) * 127.1 + at(y) * 311.7) * 43758.5453; data[y * n + x] = (v - Math.floor(v)) * 255; }
  noiseMap = new THREE.DataTexture(data, n, n, THREE.RedFormat); noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping; noiseMap.minFilter = noiseMap.magFilter = THREE.LinearFilter; noiseMap.needsUpdate = true;
  return noiseMap;
}
const FAST_NOISE = `uniform sampler2D landLattice;
      float landNoise(vec2 p) { vec2 a = floor(p), f = p - a; return texture2D(landLattice, (a + f * f * (3. - 2. * f) + .5) / 256.).r; }`;

export function enrichGround(world) {
  const ground = world.group.children.find(o => o.isMesh && o.geometry?.attributes?.landGrass);
  if (!ground) return;
  const { detail } = groundTextures(), { map, half } = biomeMap(world), rows = world.activeBiomes.slice(0, 4).map(id => LOOK[id]);
  while (rows.length < 4) rows.push(LOOK.Forest);
  const vec = (c, w) => { const q = linear(c); return new THREE.Vector4(q.r, q.g, q.b, w); };
  const uniforms = world.groundUniforms = {
    rrBiome: { value: map }, rrHalf: { value: half }, rrDetail: { value: detail }, rrTime: { value: 0 },
    rrTint: { value: rows.map(r => vec(...r.tint)) }, rrPatch: { value: rows.map(r => vec(...r.patch)) }, rrCliff: { value: rows.map(r => linear(r.cliff)) }, rrCh: { value: rows.map(r => new THREE.Vector4(...r.ch)) },
    rrLava: { value: new THREE.Vector4(...rows.map((r, i) => i < world.activeBiomes.length && r.lava ? 1 : 0)) }, rrFine: { value: 1 }
  };
  /* 隧道上方的山另外有一份材質，也要一起加，不然整座山是一片沒有紋理的土色 */
  const hills = world.group.children.filter(o => o.name.startsWith('tunnel-mountain-')).map(o => o.material);
  for (const material of new Set([ground.material, ...hills])) enrich(material, uniforms);
}
function enrich(material, uniforms) {
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer); Object.assign(shader.uniforms, uniforms); shader.uniforms.landLattice = { value: noiseLattice() };
    shader.fragmentShader = shader.fragmentShader.replace(/float landNoise\(vec2 p\) \{[\s\S]*?\n\s*\}/, FAST_NOISE);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D rrBiome; uniform vec2 rrHalf; varying vec4 vBiome; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBiome = texture2D(rrBiome, vec2(position.x / rrHalf.x, position.z / rrHalf.y) * .5 + .5); vBiome /= max(.001, dot(vBiome, vec4(1.))); vUp = normal.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vBiome; varying float vUp; uniform sampler2D rrDetail; uniform vec4 rrTint[4]; uniform vec4 rrPatch[4]; uniform vec3 rrCliff[4]; uniform vec4 rrCh[4]; uniform vec4 rrLava; uniform float rrTime; uniform float rrFine;
      float rrHeight; float rrNear; vec3 rrGlow; ${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float dist = length(vViewPosition); rrNear = (1. - smoothstep(38., 120., dist)) * rrFine;
        vec4 tint = rrTint[0] * vBiome.x + rrTint[1] * vBiome.y + rrTint[2] * vBiome.z + rrTint[3] * vBiome.w;
        vec4 spot = rrPatch[0] * vBiome.x + rrPatch[1] * vBiome.y + rrPatch[2] * vBiome.z + rrPatch[3] * vBiome.w;
        vec4 ch = rrCh[0] * vBiome.x + rrCh[1] * vBiome.y + rrCh[2] * vBiome.z + rrCh[3] * vBiome.w;
        diffuseColor.rgb = mix(diffuseColor.rgb, tint.rgb, tint.a);
        float blot = landNoise(vLandXZ / 17.) * .62 + landNoise(vLandXZ / 5.3 + 31.) * .38;
        diffuseColor.rgb = mix(diffuseColor.rgb, spot.rgb, spot.a * smoothstep(.5, .74, blot));
        diffuseColor.rgb *= .9 + .2 * landNoise(vLandXZ / 46. + 7.);
        float steep = 1. - smoothstep(.76, .93, vUp); steep *= .85;
        ch = mix(ch, vec4(0., .4, .9, 0.), steep);
        diffuseColor.rgb = mix(diffuseColor.rgb, rrCliff[0] * vBiome.x + rrCliff[1] * vBiome.y + rrCliff[2] * vBiome.z + rrCliff[3] * vBiome.w, steep);
        vec4 a = texture2D(rrDetail, vLandXZ / 5.2) - .5, b = texture2D(rrDetail, vec2(vLandXZ.y * .8 + vLandXZ.x * .6, vLandXZ.x * .8 - vLandXZ.y * .6) / 13.7) - .5;
        float fineD = dot(a * vec4(1., 1., .55, .8), ch), wide = dot(b * vec4(.7, .8, .8, .55), ch);
        rrHeight = (fineD * .055 + wide * .05) * rrNear;
        diffuseColor.rgb *= 1. + clamp(fineD * .85 * rrNear + wide * .5 * (1. - smoothstep(90., 260., dist)), -.42, .42);
        float hot = dot(rrLava, vBiome) * (1. - steep);
        rrGlow = vec3(0.);
        if (hot > .02) {
          float crack = 1. - smoothstep(-.42, -.2, b.z), region = smoothstep(.56, .74, landNoise(vLandXZ / 21. + 3.)) * smoothstep(.35, .8, hot);
          float beat = .72 + .28 * sin(rrTime * 1.3 + landNoise(vLandXZ / 6.) * 9.);
          rrGlow = mix(vec3(1.1, .07, .004), vec3(2., .5, .05), crack * crack) * crack * region * beat * (1. - smoothstep(130., 300., dist));
          diffuseColor.rgb *= 1. - .55 * region * crack;
        }
      }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rrNear > .01) normal = rrBump(-vViewPosition, normal, rrHeight, faceDirection);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += rrGlow;');
  };
  material.customProgramCacheKey = () => 'rr-ground-1';
  material.needsUpdate = true;
}

/* ---------- 碎石路 ----------
   把引擎鋪的平板（±1.49 公尺）換成一條有厚度的路堤。遠處照舊用原本那張小圖畫出枕木和鐵軌的樣子。 */
const PROFILE = [[-2.75, -.085], [-2.2, -.062], [-1.62, .03], [0, .045], [1.62, .03], [2.2, -.062], [2.75, -.085]];
const NARROW = [[-1.5, -.06], [-1.49, -.05], [-1.4, -.02], [0, .01], [1.4, -.02], [1.49, -.05], [1.5, -.06]];
export function useBallast(world) {
  const original = world.buildTrackBase.bind(world);
  world.buildTrackBase = (track, bedMaterial, overviewMaterial) => {
    const before = world.group.children.length;
    original(track, bedMaterial, overviewMaterial);
    const mesh = world.group.children.slice(before).find(o => o.isMesh);
    if (!mesh) return;
    const old = mesh.geometry, rows = Math.ceil(track.length / 2), M = PROFILE.length, n = (rows + 1) * M;
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), at = new Float32Array(n * 2), col = new Float32Array(n * 3), index = [], p = {}, w = {}, c = new THREE.Color(), q = new THREE.Color();
    const closed = !world.route.lanes, decks = [world.features.bridge, world.features.overpass].filter(Boolean).flatMap(b => b.spans ?? [b]);   // 直線賽道的橋是每條車道一段
    const onDeck = s => decks.reduce((k, b) => { const a = b.start ?? b.distance - b.length / 2, e = b.end ?? a + b.length; return Math.max(k, smoothstep(a - 9, a - 2, s) * (1 - smoothstep(e + 2, e + 9, s))); }, 0);
    for (let r = 0, i = 0; r <= rows; r++) {
      const s = r / rows * track.length; track.sample(closed && r === rows ? 0 : s, p);
      const deck = onDeck(s), weights = world.biomeLayout?.weightsAt(p.x, p.z, w) || w; c.setRGB(0, 0, 0);
      for (const id of world.activeBiomes) { q.set(LOOK[id].stone); const k = weights[id] || 0; c.r += q.r * k; c.g += q.g * k; c.b += q.b * k; }
      for (let j = 0; j < M; j++, i++) {
        const x = lerp(PROFILE[j][0], NARROW[j][0], deck), y = lerp(PROFILE[j][1], NARROW[j][1], deck);
        pos[i * 3] = p.x + p.nx * x; pos[i * 3 + 1] = p.y + y; pos[i * 3 + 2] = p.z + p.nz * x;
        uv[i * 2] = clamp(.5 + x / 2.98, 0, 1); uv[i * 2 + 1] = s / world.sleeperPitch; at[i * 2] = x; at[i * 2 + 1] = s;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        if (r && j) { const a = i - M - 1, b = i - M, d = i - 1; index.push(a, d, b, b, d, i); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('gravelAt', new THREE.BufferAttribute(at, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index); g.computeVertexNormals();
    if (g.attributes.normal.getY(M + 3) < 0) { for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]]; g.setIndex(index); g.computeVertexNormals(); }
    world.ownedGeometry.splice(world.ownedGeometry.indexOf(old), 1, g); old.dispose();
    mesh.geometry = g; mesh.material = gravelMaterial(world, bedMaterial); mesh.name = 'Ballast';
  };
}
function gravelMaterial(world, bed) {
  if (world.gravelMaterial) return world.gravelMaterial;
  const m = world.gravelMaterial = new THREE.MeshStandardMaterial({ map: bed.map, vertexColors: true, roughness: .96 }), { gravel } = groundTextures();
  m.onBeforeCompile = shader => {
    shader.uniforms.rrGravel = { value: gravel }; shader.uniforms.rrRush = world.sleeperUniforms.contrast;   // 高速時枕木會淡開（原版的防閃爍），道床跟著拉成一條一條的
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 gravelAt; varying vec2 vGravel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGravel = gravelAt;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vGravel; uniform sampler2D rrGravel; uniform float rrRush; vec2 rrTilt; float rrStone;`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
      {
        float dist = length(vViewPosition); rrStone = 1. - smoothstep(46., 84., dist);
        vec4 g = texture2D(rrGravel, vec2(vGravel.x, vGravel.y) / 2.35); float rush = smoothstep(.12, .62, rrRush); g = mix(g, texture2D(rrGravel, vec2(vGravel.x / 1.3, vGravel.y / 60.)), rush * .82); rrTilt = (g.ba - .5) * 2. * rrStone * (1. - .7 * rush);
        float edge = abs(vGravel.x); if (edge > 1.75 && fract(g.g * 7.31 + .13) * .95 + .05 < (edge - 1.75) / .85 + (.42 - g.r) * .5) discard;
        vec3 stone = vColor * mix(vec3(.9, .93, .98), vec3(1.14, 1.01, .84), g.g) * mix(.46, 1.34, g.r);
        stone *= 1. - .3 * smoothstep(.5, 0., abs(abs(vGravel.x) - .89));
        stone = mix(stone, vec3(.2, .125, .07) * mix(.7, 1.3, g.r), rush * .62 * (1. - smoothstep(1.2, 1.42, abs(vGravel.x))));   // 糊成一片的枕木
        vec4 ties = texture2D(map, vMapUv);
        vec3 far = mix(vColor * .93, ties.rgb, step(abs(vGravel.x), 1.49));
        diffuseColor.rgb = mix(far, stone, rrStone);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vGravel), s1 = dFdy(vGravel);
        vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d);
        normal = normalize(normal + (T * k * rrTilt.x + B * k * rrTilt.y) * 1.1);
      }`);
  };
  m.customProgramCacheKey = () => 'rr-gravel-2';
  world.ownedMaterials.push(m);
  return m;
}
