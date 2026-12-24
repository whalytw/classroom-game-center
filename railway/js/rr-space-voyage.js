/* 礦車競速 — 「宇宙」路線的四段風景，填滿兩艘大船之間原本又暗又空的地方
   銀河：整片天空多一條斜斜的銀河光帶，不再有全黑的方向
   隕石帶（全程 27%～62%，軌道互相纏繞的那一段）：大大小小會自轉的隕石，大顆的長著發光的水晶
   太空轉運站（69%～77%）：三條軌道各自鑽進一條明亮的通道，外面有慢慢轉的巨大居住環、太陽能板、指揮塔
   海洋行星（77%～97%）：出了太空站就往下俯衝，貼著行星的大氣層掠過，看得到海洋、陸地、雲和夜晚的城市燈光
   全部由程式產生，沒有使用外部素材。由 rr-space-landmark.js 呼叫。 */
import * as THREE from 'three';
import { cloudNoise } from './rr-weather.js?v=rr41';
import { Kit } from './rr-parts.js?v=rr41';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), { clamp, lerp, smoothstep } = THREE.MathUtils;
const FONT = '"Microsoft JhengHei", "Noto Sans TC", "PingFang TC", system-ui, sans-serif';
let noise = null; const noiseMap = () => noise ??= cloudNoise();
const DOME = 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/* ---------- 銀河 ---------- */
export function milkyWay({ scene, own, random }, course) {
  const tilt = (random() < .5 ? -1 : 1) * lerp(.55, .95, random()), nb = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), lerp(-.16, .16, random())).normalize(), t1 = new THREE.Vector3(0, 0, 1).addScaledVector(nb, -nb.z).normalize(), t2 = new THREE.Vector3().crossVectors(nb, t1);
  const mesh = new THREE.Mesh(own(new THREE.SphereGeometry(5500, 24, 16)), own(new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, uniforms: { uNoise: { value: noiseMap() }, nb: { value: nb }, t1: { value: t1 }, t2: { value: t2 } }, vertexShader: DOME,
    fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform vec3 nb, t1, t2;
      void main() {
        vec3 d = normalize(vD); float a = dot(d, t1), b = dot(d, t2), lat = dot(d, nb), k = b * b / max(a * a + b * b, .001);
        vec2 p = vec2(a, lat * 1.7), q = vec2(b, lat * 1.7);
        float big = mix(texture2D(uNoise, q * .55).r, texture2D(uNoise, p * .55 + .37).r, k), fine = mix(texture2D(uNoise, q * 1.9 + .2).r, texture2D(uNoise, p * 1.9).r, k);
        float wide = exp(-lat * lat * 9.), core = exp(-lat * lat * 46.), lane = smoothstep(.42, .62, fine * .6 + big * .4) * exp(-pow(lat - (big - .5) * .22, 2.) * 160.);
        float glow = wide * (.12 + .5 * big * big) + core * (.1 + .65 * fine * fine) ; glow *= 1. - .72 * lane; float heart = .55 + .45 * a;
        vec3 c = mix(vec3(.13, .2, .55), vec3(.5, .24, .62), smoothstep(.35, .65, big)); c = mix(c, vec3(1., .74, .5), core * heart * .55);
        vec3 deep = mix(vec3(.012, .018, .052), vec3(.045, .02, .07), big) * (.6 + 1.1 * fine);
        gl_FragColor = vec4(c * glow * heart * .62 + deep, 1.);
        #include <colorspace_fragment>
      }` })));
  mesh.position.z = course.length * .5; mesh.renderOrder = -99; mesh.name = 'MilkyWay'; mesh.frustumCulled = false; scene.add(mesh);
  const at = [], colour = [], c = new THREE.Color(), v = new THREE.Vector3();
  for (let i = 0; i < 2600; i++) { const f = random() * TAU, l = (random() + random() + random() - 1.5) * .34; v.copy(t1).multiplyScalar(Math.cos(f)).addScaledVector(t2, Math.sin(f)).addScaledVector(nb, l).normalize().multiplyScalar(5200); at.push(v.x, v.y, v.z); c.set(['#bcd0ff', '#ffffff', '#ffe2bd', '#d9c2ff'][i % 4]).multiplyScalar(.25 + .75 * random() ** 3); colour.push(c.r, c.g, c.b); }
  const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  const stars = new THREE.Points(g, own(new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }))); stars.position.z = course.length * .5; stars.renderOrder = -98; stars.name = 'MilkyStars'; stars.frustumCulled = false; scene.add(stars);
}

/* ---------- 隕石 ---------- */
function rock(detail, random, crystals = false) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, n = P.count, v = new THREE.Vector3(), colour = [], glow = [], seed = [random() * 9, random() * 9, random() * 9], base = new THREE.Color().setHSL(lerp(.05, .1, random()), lerp(.12, .26, random()), lerp(.17, .25, random())), c = new THREE.Color();
  const pits = Array.from({ length: detail > 1 ? 9 : 3 }, () => ({ at: new THREE.Vector3().randomDirection().set(random() - .5, random() - .5, random() - .5).normalize(), r: lerp(.2, .55, random()) })), squash = [lerp(.75, 1.2, random()), lerp(.65, .95, random()), lerp(.85, 1.25, random())];
  const wave = (x, y, z) => Math.sin(x * 2.3 + seed[0] + Math.sin(y * 1.9 + seed[1])) * .5 + Math.sin(y * 2.9 + seed[2] + Math.sin(z * 2.4 + seed[0])) * .32 + Math.sin(z * 5.3 + x * 4.1 + seed[1]) * .18;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).normalize(); const w = wave(v.x, v.y, v.z); let r = 1.06 + .2 * w - .3 * Math.abs(wave(v.y * 1.4, v.z * 1.4, v.x * 1.4)) ** 1.4, dark = 0;
    for (const p of pits) { const d = v.angleTo(p.at) / p.r; if (d < 1.25) { r -= .17 * p.r * (d < 1 ? 1 - d * d * d * 1.25 : -.3 * Math.sin((d - 1) * 12.5)); if (d < .85) dark = Math.max(dark, 1 - d); } }
    c.copy(base).multiplyScalar(lerp(.8, 1.35, .5 + .5 * wave(v.z * 1.7, v.x * 1.7, v.y * 1.7)) * (1 - .5 * dark)); colour.push(c.r, c.g, c.b); glow.push(0); P.setXYZ(i, v.x * r * squash[0], v.y * r * squash[1], v.z * r * squash[2]);
  }
  g.computeVertexNormals(); const pos = [...P.array], nor = [...g.attributes.normal.array]; g.dispose();
  if (crystals) for (let k = 0; k < 3; k++) {   // 水晶：兩三叢插在表面上
    const i = Math.floor(random() * n) * 3, out = new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]), dir = out.clone().normalize(), many = 6 + Math.floor(random() * 4); c.set(k ? '#3fd0ff' : '#c65bff');
    for (let q = 0; q < many; q++) {
      const d = dir.clone().add(v.set(random() - .5, random() - .5, random() - .5).multiplyScalar(.9)).normalize(), side = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .9 ? UP : new THREE.Vector3(1, 0, 0)).normalize(), other = new THREE.Vector3().crossVectors(d, side), long = lerp(.22, .5, random()) * (q ? .8 : 1.25), wide = long * lerp(.13, .2, random()), foot = out.clone().addScaledVector(d, -.08).add(v.set(random() - .5, random() - .5, random() - .5).multiplyScalar(.24)), ring = Array.from({ length: 5 }, (_, j) => foot.clone().addScaledVector(d, long * .72).addScaledVector(side, Math.cos(j / 5 * TAU) * wide).addScaledVector(other, Math.sin(j / 5 * TAU) * wide)), tip = foot.clone().addScaledVector(d, long);
      const tri = (a, b, e) => { const m = new THREE.Vector3().crossVectors(b.clone().sub(a), e.clone().sub(a)).normalize(); for (const w of [a, b, e]) { pos.push(w.x, w.y, w.z); nor.push(m.x, m.y, m.z); colour.push(c.r, c.g, c.b); glow.push(1); } };
      ring.forEach((a, j) => { const b = ring[(j + 1) % 5]; tri(a, b, tip); tri(b, a, foot); });
    }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); o.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1)); return o;
}
/* 隕石旁的碎屑：小圓點，太靠近鏡頭就淡掉，才不會變成一大塊方塊 */
const dustMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, vertexShader: 'varying float vA; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(170. / -v.z, 1.2, 7.); vA = smoothstep(5., 16., -v.z) * (1. - smoothstep(120., 260., -v.z)); }', fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(.56, .64, .8, vA * .8 * smoothstep(.5, .2, d));\n#include <colorspace_fragment>\n}' });
export function asteroidBelt({ scene, own, random, tracks, clock }, course, keepOut) {
  const group = new THREE.Group(); group.name = 'AsteroidBelt'; scene.add(group);
  const material = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false }));
  material.onBeforeCompile = s => {
    s.uniforms.clock = clock;
    s.vertexShader = 'uniform float clock; attribute float glow; varying float vGlow; mat3 spin(float t, vec3 a) { float c = cos(t), n = sin(t), o = 1. - c; return mat3(o * a.x * a.x + c, o * a.x * a.y + a.z * n, o * a.z * a.x - a.y * n, o * a.x * a.y - a.z * n, o * a.y * a.y + c, o * a.y * a.z + a.x * n, o * a.z * a.x + a.y * n, o * a.y * a.z - a.x * n, o * a.z * a.z + c); }\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat id = fract(sin(float(gl_InstanceID) * 12.9898 + 4.1) * 43758.5453); mat3 roll = spin(id * 40. + clock * (.1 + .5 * fract(id * 7.)) * 3.2 / (2.6 + length(instanceMatrix[0].xyz)), normalize(vec3(id - .5, fract(id * 17.) - .45, fract(id * 31.) - .5))); objectNormal = roll * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = roll * transformed; vGlow = glow * (.75 + .35 * sin(clock * 1.7 + id * 30.));');
    s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (.1 + 1.5 * vGlow) + vec3(.1, .22, .4) * rim * rim * rim * (1. - vGlow);');
  };
  const z0 = course.length * .27, z1 = course.length * .62, path = []; for (const t of tracks) for (let m = 0; m <= t.length; m += 4) { const q = {}; t.sample(t.start + m, q); if (q.z > z0 - 60 && q.z < z1 + 60) path.push([q.x, q.y, q.z]); }
  const bins = new Map(), B = 24; for (const p of path) { const k = Math.floor(p[2] / B); bins.get(k)?.push(p) ?? bins.set(k, [p]); }
  /* 離任何一條軌道、跟車鏡頭（車後 17、高 8 公尺）、護航的飛船和探測器（離車 15 公尺）都要夠遠 */
  const free = (x, y, z, r) => { const need = r * 1.45 + 18, n = Math.ceil(need / B); for (let k = Math.floor(z / B) - n; k <= Math.floor(z / B) + n; k++) for (const p of bins.get(k) || []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 < need * need) return false; return keepOut.every(b => x + r * 1.4 < b.min.x || x - r * 1.4 > b.max.x || y + r * 1.4 < b.min.y || y - r * 1.4 > b.max.y || z + r * 1.4 < b.min.z || z - r * 1.4 > b.max.z); };
  const more = clamp(course.length / 800, 1, 2.2), kinds = [[1, 3, Math.round(170 * more), .5, 1.9, 74], [2, 3, Math.round(105 * more), 2, 6.5, 120], [3, 2, Math.round(20 * more), 8, 19, 165]], all = [];
  const swarm = []; for (let i = 0; i < 9; i++) swarm.push(lerp(z0, z1, random()));
  for (const [detail, shapes, count, small, large, reach] of kinds) for (let k = 0; k < shapes; k++) {
    const items = [], n = Math.ceil(count / shapes);
    for (let tries = 0; items.length < n && tries < n * 14; tries++) {
      const z = random() < .6 ? swarm[Math.floor(random() * swarm.length)] + (random() + random() - 1) * 70 : lerp(z0, z1, random()); if (z < z0 || z > z1) continue;
      const r = lerp(small, large, random() ** 1.8), c = course.along(z / course.length), a = random() * TAU, away = r * 1.45 + 18 + reach * random() ** 1.4 * (.5 + .5 * more), near = path[Math.floor(random() * path.length)], from = Math.abs(near[2] - z) < 40 ? near : [c.x, c.y, z];
      const x = from[0] + Math.cos(a) * away * 1.15, y = from[1] + Math.sin(a) * away * .9; if (!free(x, y, z, r) || items.some(o => (o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2 * 1.9)) continue; items.push({ x, y, z, r });
    }
    const mesh = new THREE.InstancedMesh(own(rock(detail, random, detail > 2 && k === 0)), material, items.length), m = new THREE.Matrix4(); mesh.name = 'Asteroids'; mesh.castShadow = false;
    items.forEach((o, i) => { o.mesh = mesh; o.i = i; o.on = true; mesh.setMatrixAt(i, m.makeScale(o.r, o.r, o.r).setPosition(o.x, o.y, o.z)); all.push(o); }); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 24; group.add(mesh); own(mesh);
  }
  const dust = []; for (let i = 0; i < 1500; i++) { const p = path[Math.floor(random() * path.length)], a = random() * TAU, d = 4 + 60 * random() ** 1.5; dust.push(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, p[2] + (random() - .5) * 20); }
  const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3)); const points = new THREE.Points(g, own(dustMaterial())); points.name = 'AsteroidDust'; group.add(points);
  /* 引擎的船每一場換位置：被船占到的隕石收起來 */
  const M = new THREE.Matrix4(); let next = 0;
  return { group, all, clear(seconds, ships) {
    if (seconds < next && seconds > next - 3) return; next = seconds + 1.5; const dirty = new Set();
    for (const o of all) { let on = true; for (const [p, r] of ships) if ((p.x - o.x) ** 2 + (p.y - o.y) ** 2 + (p.z - o.z) ** 2 < (r + o.r * 1.4) ** 2) { on = false; break; } if (on === o.on) continue; o.on = on; o.mesh.setMatrixAt(o.i, M.makeScale(on ? o.r : 0, on ? o.r : 0, on ? o.r : 0).setPosition(o.x, o.y, o.z)); dirty.add(o.mesh); }
    for (const q of dirty) q.instanceMatrix.needsUpdate = true;
  } };
}

/* ---------- 太空轉運站 ---------- */
const INNER = 7.6, LIFT = 3.6;
function signTexture(title, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#071425'; g.fillRect(0, 0, 1024, 200); g.strokeStyle = '#4fdcff'; g.lineWidth = 8; g.strokeRect(8, 8, 1008, 184); g.fillStyle = '#ffd25a'; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const x = s > 0 ? 40 + i * 34 : 984 - i * 34; g.beginPath(); g.moveTo(x, 62); g.lineTo(x + s * 26, 100); g.lineTo(x, 138); g.lineTo(x + s * 12, 138); g.lineTo(x + s * 38, 100); g.lineTo(x + s * 12, 62); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eafcff'; g.font = `900 86px ${FONT}`; g.letterSpacing = '10px'; g.fillText(title, 512, 78); g.letterSpacing = '4px'; g.font = `700 42px ${FONT}`; g.fillStyle = '#7fe6ff'; g.fillText(sub, 512, 152);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function transitStation({ scene, own, tracks, clock }, course) {
  const z0 = course.length * .69, z1 = Math.min(z0 + 300, course.length * .772), hull = new Kit(), lamp = new Kit(), glass = new Kit(), group = new THREE.Group(); group.name = 'TransitStation';
  const n = new THREE.Vector3(), white = '#c4ccda', grey = '#7d889d', dark = '#3a4358', amber = '#e8a93a', middle = Math.floor(tracks.length / 2); let hub = null;
  tracks.forEach((t, lane) => {
    let m0 = 0, m1 = 0; const q = {}; for (let m = 0; m <= t.length; m += 1) { t.sample(t.start + m, q); if (q.z < z0) m0 = m; if (q.z < z1) m1 = m; }
    const bays = Math.max(6, Math.round((m1 - m0) / 6.4)), F = Array.from({ length: bays + 1 }, (_, i) => { t.sample(t.start + lerp(m0, m1, i / bays), q); const T = new THREE.Vector3(q.tx3, q.ty, q.tz3).normalize(), X = new THREE.Vector3().crossVectors(UP, T).normalize(), Y = new THREE.Vector3().crossVectors(T, X); return { o: new THREE.Vector3(q.x, q.y, q.z).addScaledVector(Y, LIFT), T, X, Y }; });
    const P = (i, r, k, dz = 0) => { const f = F[i], a = (k * 45 - 22.5) * Math.PI / 180; return f.o.clone().addScaledVector(f.X, Math.cos(a) * r).addScaledVector(f.Y, Math.sin(a) * r).addScaledVector(f.T, dz).toArray(); };
    /* 環上某一邊的內側面；a～b：這一邊的哪一段（0～1） */
    const S = (i, r, k, u, dz = 0) => { const a = P(i, r, k, dz), b = P(i, r, k + 1, dz); return a.map((v, j) => lerp(v, b[j], u)); };
    const inward = (i, k) => { const f = F[i], a = k * 45 * Math.PI / 180; return n.set(0, 0, 0).addScaledVector(f.X, -Math.cos(a)).addScaledVector(f.Y, -Math.sin(a)).toArray(); };
    const plate = (kit, i, k, r, u0, u1, v0, v1, hex, glow) => { const d = F[Math.min(i + 1, bays)].o.distanceTo(F[i].o), A = (j, u, dz) => S(j, r, k, u, dz); const from = v => v <= .5 ? [i, v * d] : [i + 1, (v - 1) * d], [ia, da] = from(v0), [ib, db] = from(v1); kit.face([A(ia, u0, da), A(ia, u1, da), A(ib, u1, db), A(ib, u0, db)], inward(i, k), new THREE.Color(hex), glow); };
    for (let i = 0; i <= bays; i++) for (let k = 0; k < 8; k++) {   // 肋環：每隔一段一圈，入口和出口的比較厚
      const end = i === 0 || i === bays, hw = end ? 1.1 : .42, R = INNER + (end ? 2.2 : 1.05), hex = end ? ((k + lane) % 2 ? amber : dark) : i % 4 ? white : amber, col = new THREE.Color(hex), T = F[i].T.toArray(), B = F[i].T.clone().negate().toArray(), I = inward(i, k), O = I.map(v => -v);
      hull.face([P(i, INNER, k, -hw), P(i, INNER, k + 1, -hw), P(i, INNER, k + 1, hw), P(i, INNER, k, hw)], I, col); hull.face([P(i, R, k, -hw), P(i, R, k + 1, -hw), P(i, R, k + 1, hw), P(i, R, k, hw)], O, col);
      hull.face([P(i, INNER, k, -hw), P(i, INNER, k + 1, -hw), P(i, R, k + 1, -hw), P(i, R, k, -hw)], B, col); hull.face([P(i, INNER, k, hw), P(i, INNER, k + 1, hw), P(i, R, k + 1, hw), P(i, R, k, hw)], T, col);
      lamp.face([P(i, INNER - .05, k, -.16), P(i, INNER - .05, k + 1, -.16), P(i, INNER - .05, k + 1, .16), P(i, INNER - .05, k, .16)], I, new THREE.Color(lane === middle ? '#5fe3ff' : lane ? '#c58bff' : '#7dffb0'), 1 + i);
      if (end) lamp.face([P(i, INNER + .25, k, i ? 1.14 : -1.14), P(i, INNER + .25, k + 1, i ? 1.14 : -1.14), P(i, INNER + .75, k + 1, i ? 1.14 : -1.14), P(i, INNER + .75, k, i ? 1.14 : -1.14)], i ? T : B, new THREE.Color('#e9fbff'), -1);
    }
    for (let i = 0; i < bays; i++) for (let k = 0; k < 8; k++) {
      const r = INNER + .55, floor = k >= 5, side = k % 4 === 0, top = k === 2, blank = side && (i + lane) % 4 === 1 || top && i % 3 === 0;
      if ((side || top) && !blank) { plate(glass, i, k, r, 0, 1, 0, 1, '#7fd4ff'); for (const u of [.02, .5]) plate(hull, i, k, r - .02, u, u + .04, 0, 1, white); continue; }
      plate(hull, i, k, r, 0, 1, 0, 1, floor ? dark : grey); plate(hull, i, k, r - .06, .08, .92, .12, .88, floor ? '#4b556d' : (i + k) % 2 ? '#929db2' : '#6c778e');
      if (side) { plate(lamp, i, k, r - .1, .2, .8, .22, .78, ['#1f7fb8', '#1c9a86', '#6a4fc0'][(i + lane) % 3], -1); for (let q = 0; q < 4; q++) plate(lamp, i, k, r - .13, .26, .26 + .1 + .4 * (((i * 7 + q * 3 + lane) % 5) / 5), .3 + q * .11, .34 + q * .11, '#d8fbff', -1); }
      if (k === 1 || k === 3) plate(lamp, i, k, r - .12, .44, .56, 0, 1, '#eaf6ff', -1);   // 兩條日光燈
      if (k === 5 || k === 7) plate(lamp, i, k, r - .1, .42, .58, .4, .6, '#ffd25a', 1 + i);   // 地上的跑道燈
      if (k === 6) for (const u of [.2, .74]) plate(lamp, i, k, r - .1, u, u + .06, .1, .9, '#3fd8ff', 1 + i);
    }
    const sign = signTexture('太空轉運站', `${lane + 1} 號通道　前方：海洋行星`), board = new THREE.Mesh(own(new THREE.PlaneGeometry(13.6, 2.66)), own(new THREE.MeshBasicMaterial({ map: own(sign), toneMapped: false, fog: false }))), f = F[0]; board.position.copy(f.o).addScaledVector(f.Y, INNER + 3.75).addScaledVector(f.T, -1.3); board.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.X.clone().negate(), f.Y, f.T.clone().negate())); group.add(board);
    hull.place(new THREE.Matrix4().makeBasis(f.X, f.Y, f.T).setPosition(f.o), () => { hull.box(0, INNER + 2.2, -.85, 14.4, 3.1, .7, dark); for (const x of [-5.5, 5.5]) hull.box(x, INNER + 1.4, -.6, .8, 1, .8, white); });
    if (lane === middle) hub = F[Math.round(bays / 2)];
  });
  /* 本體：連接艙、上層甲板、指揮塔、龍骨 */
  const len = z1 - z0, lit = (x, y, z, w, h, count, facing) => { for (let i = 0; i < count; i++) if ((i * 7 + Math.round(y)) % 5) { const u = x - w / 2 + (i + .5) / count * w, s = w / count * .3, on = (i * 3 + Math.round(x + y)) % 7 ? '#ffe3a6' : '#8ff0ff'; lamp.face(facing[2] ? [[u - s, y, z], [u + s, y, z], [u + s, y + h, z], [u - s, y + h, z]] : [[z, y, u - s], [z, y, u + s], [z, y + h, u + s], [z, y + h, u - s]], facing, new THREE.Color(on), -1); } };
  const wide = Math.abs(tracks[0].sample(tracks[0].start + tracks[0].length * .73).x - hub.o.x) || 24, deck = Math.min(len * .62, 96), tower = Math.min(len * .36, 48);
  const M = new THREE.Matrix4().makeBasis(hub.X, hub.Y, hub.T).setPosition(hub.o);
  for (const kit of [hull, lamp]) kit.place(M, () => {
    if (kit === hull) {
      for (const s of [-1, 1]) for (const z of [-len * .24, 0, len * .24]) { hull.box(s * wide / 2, -2.6, z, wide - 17.2, 5.2, 9, grey); hull.box(s * wide / 2, 2.6, z, wide - 18.6, .8, 7.4, amber); }
      hull.box(0, 9.3, 0, wide * 2 + 15, 3.8, deck, white); hull.box(0, 13.1, 0, wide * 2 + 7, .7, deck - 5, dark); hull.box(0, 13.8, 0, 36, 5.4, tower, white); hull.box(0, 19.2, 0, 37.5, .8, tower + 1.5, amber); hull.box(0, 20, 0, 22, 4.6, tower * .62, grey); hull.tube(0, 24.6, 0, 9, 6.6, 3.4, white, 14); hull.tube(0, 28, 0, 5.4, 1.4, 1.8, dark, 14); hull.tube(0, 29.8, 0, .5, .25, 13, white, 6);
      for (const s of [-1, 1]) { hull.tube(s * 13, 20, tower * .3, .5, .4, 5, white, 6); hull.tube(s * 13, 25, tower * .3, .7, 4.6, 2, white, 14); hull.box(s * (wide + 1), 13.8, -deck * .28, 8, 3, 12, amber); hull.box(s * (wide + 1), 13.8, deck * .2, 7, 2.4, 9, grey); }
      hull.box(0, -13.2, 0, wide * 1.7, 4.4, deck * .8, grey); hull.box(0, -16.2, 0, 24, 3, deck * .5, dark); for (const x of [-9, 0, 9]) hull.tube(x, -19.4, 0, 2.6, 3.4, 3.2, white, 12);
      for (const s of [-1, 1]) {   // 太陽能板
        hull.box(s * (wide + 47), -.4, len * .2, 78, .8, .8, white);
        for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const x = s * (wide + 21 + i * 18), z = len * .2 + e * 8.4; hull.box(x, .1, z, 16, .3, 14.6, '#1b3a86'); for (let q = 1; q < 4; q++) hull.box(x - 8 + q * 4, .42, z, .16, .05, 14.6, '#86a8ea'); hull.box(x, .42, z, 16, .05, .16, '#86a8ea'); }
      }
    } else {
      for (const s of [-1, 1]) { lit(0, 10.4, s * (deck / 2 + .06), wide * 2 + 12, 1.3, 30, [0, 0, s]); lit(0, 15.4, s * (tower / 2 + .06), 33, 1.6, 16, [0, 0, s]); lit(0, 21.6, s * (tower * .31 + .06), 20, 1.3, 11, [0, 0, s]); lit(0, 10.4, s * (wide + 7.56), deck - 4, 1.3, 18, [s, 0, 0]); lit(0, 15.4, s * 18.06, tower - 3, 1.6, 10, [s, 0, 0]); }
      for (const [x, y, z, hex] of [[0, 42.8, 0, '#ff5a4d'], [wide + 86, 0, len * .2, '#ff5a4d'], [-wide - 86, 0, len * .2, '#58ff9a'], [13, 27.4, tower * .3, '#ffffff'], [-13, 27.4, tower * .3, '#ffffff']]) lamp.tube(x, y, z, .7, .7, 1.2, hex, 8, 40 + x);
      for (const x of [-9, 0, 9]) lamp.tube(x, -19.7, 0, 2, 2, .3, '#7fe8ff', 12, -1);
    }
  });
  /* 居住環：套在三條通道外面，慢慢轉 */
  const wheel = new THREE.Group(), R = Math.max(62, wide + 38); wheel.applyMatrix4(M); wheel.translateZ(-len * .1); group.add(wheel); const ring = new Kit(), spots = new Kit(), seg = 48;
  for (let i = 0; i < seg; i++) {
    const a = i / seg * TAU, b = (i + 1) / seg * TAU, at = (t, r, z) => [Math.cos(t) * r, Math.sin(t) * r, z], mid = (a + b) / 2, out = [Math.cos(mid), Math.sin(mid), 0], hex = i % 8 === 0 ? amber : i % 2 ? white : '#aeb8ca', col = new THREE.Color(hex), prof = [[R - 3.4, 4.2], [R + 3.4, 4.2], [R + 5, 2.4], [R + 5, -2.4], [R + 3.4, -4.2], [R - 3.4, -4.2], [R - 5, -2.4], [R - 5, 2.4]];
    prof.forEach(([r, z], k) => { const [r2, zz] = prof[(k + 1) % 8], nr = zz - z, nz = r - r2, l = Math.hypot(nr, nz) || 1, N = [-out[0] * nr / l, -out[1] * nr / l, -nz / l]; ring.face([at(a, r, z), at(b, r, z), at(b, r2, zz), at(a, r2, zz)], N, col); });
    if (i % 8) for (const s of [-1, 1]) for (const u of [.25, .7]) { const t = lerp(a, b, u), w = .02; spots.face([at(t - w, R - 1.1, s * 4.26), at(t + w, R - 1.1, s * 4.26), at(t + w, R + 1.1, s * 4.26), at(t - w, R + 1.1, s * 4.26)], [0, 0, s], new THREE.Color((i + (u > .5 ? 1 : 0)) % 6 ? '#ffe3a6' : '#8ff0ff'), -1); }
    else for (const s of [-1, 1]) spots.face([at(a + .02, R - 5.06, -1.4), at(b - .02, R - 5.06, -1.4), at(b - .02, R - 5.06, 1.4), at(a + .02, R - 5.06, 1.4)], [-out[0], -out[1], 0], new THREE.Color('#5fe3ff'), i);
  }
  const metal = own(new THREE.MeshLambertMaterial({ color: '#7c8496', vertexColors: true, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 1 })); metal.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vec3(.26, .33, .5);'); };
  const neon = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false })); neon.onBeforeCompile = s => { s.uniforms.clock = clock; s.vertexShader = 'uniform float clock; attribute float glow; varying float vRun;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = glow < 0. ? .92 : .34 + 1.05 * pow(.5 + .5 * sin(glow * .85 - clock * 6.5), 5.);'); s.fragmentShader = 'varying float vRun;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vRun;'); };
  const pane = own(new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: .09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
  for (const [kit, mat, parent, name] of [[hull, metal, group, 'StationHull'], [lamp, neon, group, 'StationLights'], [glass, pane, group, 'StationGlass'], [ring, metal, wheel, 'HabitatRing'], [spots, neon, wheel, 'HabitatLights']]) { const m = new THREE.Mesh(own(kit.geometry()), mat); m.name = name; parent.add(m); if (mat === pane) m.renderOrder = 5; }
  scene.add(group); group.updateMatrixWorld(true); wheel.userData.turn = 0;
  const v = new THREE.Vector3(), foot = (x, y, z, gap) => [...v.set(x, y, z).applyMatrix4(M).toArray(), gap], feet = [foot(0, -19.6, 0, 14)];   // 海洋行星要在這些點的下面
  for (const s of [-1, 1]) { feet.push(foot(s * (wide + 86), 0, len * .2, 14), foot(s * wide * .85, -13.4, 0, 14)); for (let k = 0; k < 5; k++) feet.push(foot(s * Math.sin(k * .3) * (R + 6), -Math.cos(k * .3) * (R + 6), -len * .1, 14)); }
  return { group, wheel, z0, z1, hub, wide, R, feet };
}

/* ---------- 引擎原有的船：讓路給新的風景 ----------
   大船（中繼站、艦隊）和太空站重疊就往上抬；飛過去的戰機、護航機、探測器到了太空站就拉高，從上面越過去，過了再降下來。 */
export class Traffic {
  constructor(scene, tracks, station, belt) { this.scene = scene; this.tracks = tracks; this.station = station; this.belt = belt; this.m = new THREE.Matrix4(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3(); }
  /* 這個 z 要抬多高（0～1） */
  climb(z) { const { z0, z1 } = this.station; return smoothstep(z, z0 - 120, z0 - 22) * (1 - smoothstep(z, z1 + 14, z1 + 110)); }
  update(seconds) {
    const root = this.root ??= this.scene.getObjectByName('RiftTraffic'); if (!root) return;
    const { z0, z1, hub, wide, R } = this.station, top = hub.o.y + R + 14, ships = [];
    for (const o of root.children) {
      const flight = /^Rift(Formation|Escort|Scout)\d/.exec(o.name)?.[1];
      if (flight) {
        if (!o.visible) { if (flight === 'Formation') o.position.y = 0; continue; }
        if (flight === 'Formation') { const lead = o.children.find(c => c.isInstancedMesh); if (!lead) continue; lead.getMatrixAt(0, this.m); this.p.setFromMatrixPosition(this.m); o.position.y = this.climb(this.p.z) * Math.max(0, top + 22 - this.p.y); }
        else if (o.position.z) o.position.y = lerp(o.position.y, Math.max(o.position.y, top + 8), this.climb(o.position.z));
        continue;
      }
      if (!o.visible) continue;
      if (o.name === 'RiftBattleFleet') {
        const parts = o.children.find(c => c.isInstancedMesh); if (!parts) continue; let lift = 0; if (o.userData.at === o.position.y) o.position.y -= o.userData.lift; o.updateMatrixWorld(true);
        const each = []; for (let i = 0; i < parts.count; i++) { parts.getMatrixAt(i, this.m); this.m.premultiply(o.matrixWorld); const at = new THREE.Vector3().setFromMatrixPosition(this.m), r = this.s.setFromMatrixScale(this.m).length() * .3; each.push([at, r]); if (at.z + r > z0 - 14 && at.z - r < z1 + 14 && Math.abs(at.x - hub.o.x) < wide + 92 + r) lift = Math.max(lift, top + r - at.y); }
        o.userData.lift = lift; o.position.y += lift; o.userData.at = o.position.y; for (const e of each) { e[0].y += lift; ships.push(e); }
        continue;
      }
      const r = o.scale.x * .62; if (o.position.z + r > z0 - 14 && o.position.z - r < z1 + 14 && Math.abs(o.position.x - hub.o.x) < wide + 92 + r && o.position.y - r < top) o.position.y = top + r;
      ships.push([o.position, r + 8]);
    }
    this.belt.clear(seconds, ships);
  }
}

/* ---------- 海洋行星 ---------- */
export function oceanPlanet({ scene, own, random, tracks, clock }, course, obstacles, away) {
  const L = course.length, R = clamp(L * .36, 230, 800), pts = []; let x = 0, count = 0;
  for (const t of tracks) for (let m = 0; m <= t.length; m += 4) { const q = {}; t.sample(t.start + m, q); pts.push([q.x, q.y, q.z, 25]); if (q.z > L * .82 && q.z < L * .93) { x += q.x; count++; } }
  const cx = x / Math.max(1, count) + away * R * .1, cz = L * .885; for (const b of obstacles) pts.push(b);
  let cy = Infinity; for (const [px, py, pz, gap] of pts) { const d2 = (px - cx) ** 2 + (pz - cz) ** 2, r = R + gap; if (d2 < r * r) cy = Math.min(cy, py - Math.sqrt(r * r - d2)); }
  const C = new THREE.Vector3(cx, cy, cz), sun = new THREE.Vector3(-75, 85, -50).normalize(), hue = random(), land = hue < .4 ? ['#3d7a38', '#8d7347'] : hue < .7 ? ['#96502c', '#b98650'] : ['#2c7568', '#7c83a6'], sea = hue < .4 ? ['#06305f', '#1c8a9c'] : hue < .7 ? ['#083f56', '#2b9c94'] : ['#101f66', '#3277c4'];
  const uniforms = { clock, uNoise: { value: noiseMap() }, uSun: { value: sun }, uC: { value: C }, uR: { value: R }, land: { value: new THREE.Color(land[0]) }, high: { value: new THREE.Color(land[1]) }, sea: { value: new THREE.Color(sea[0]) }, shoal: { value: new THREE.Color(sea[1]) }, uT: { value: Math.min(R * .05, 17) } };
  const ball = new THREE.Mesh(own(new THREE.SphereGeometry(R, 128, 96)), own(new THREE.ShaderMaterial({ uniforms, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vN, vW; void main() { vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vW; uniform sampler2D uNoise; uniform vec3 uSun, land, high, sea, shoal; uniform float uR, clock;
      vec3 w3; float tri(vec3 p, float s) { return texture2D(uNoise, p.yz * s).r * w3.x + texture2D(uNoise, p.xz * s).r * w3.y + texture2D(uNoise, p.xy * s).r * w3.z; }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), p = n * uR; w3 = pow(abs(n), vec3(5.)); w3 /= w3.x + w3.y + w3.z;
        float a = tri(p + 31., 1. / 560.), b = tri(p, 1. / 118.), f = tri(p, 1. / 23.), h = a * .66 + b * .25 + f * .09;
        float dry = smoothstep(.494, .5, h), coast = smoothstep(.45, .497, h), up = smoothstep(.52, .62, h);
        vec3 c = mix(mix(sea, shoal, coast * coast), mix(mix(vec3(.55, .44, .27), land, smoothstep(.498, .512, h)), high, up * .85), dry); c = mix(c, vec3(.95), dry * smoothstep(.6, .66, h)); c *= mix(.95 + .1 * f, .55 + .9 * f, dry);
        float d = dot(n, uSun), day = smoothstep(-.12, .35, d + (f - .5) * .12), glint = pow(max(0., dot(reflect(-uSun, normalize(n + (vec3(f, b, a) - .5) * .05)), v)), 70.) * (1. - dry);
        vec3 lit = c * (.05 + .95 * day) + vec3(1., .93, .8) * glint * .9 * day;
        lit += vec3(1., .68, .32) * (1. - day) * dry * smoothstep(.56, .66, f) * smoothstep(.45, .6, b) * 1.6;
        vec3 q = p + vec3(clock * 1.1, 0., clock * .4); float cl = tri(q, 1. / 330.) * .62 + tri(q * 1.3 + (b - .5) * 26., 1. / 74.) * .38, cloud = smoothstep(.5, .66, cl);
        lit *= 1. - .3 * smoothstep(.47, .6, cl); lit = mix(lit, vec3(.8, .85, .92) * (.07 + .9 * day) * (.62 + .5 * cl), cloud * .86);
        float rim = 1. - max(0., dot(n, v)); lit = mix(lit, vec3(.28, .58, .95) * (.12 + .85 * day), clamp(rim * rim * rim * .95 + .05, 0., 1.));
        gl_FragColor = vec4(lit, 1.);
        #include <colorspace_fragment>
      }` })));
  const air = new THREE.Mesh(own(new THREE.SphereGeometry(R + uniforms.uT.value, 96, 64)), own(new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform vec3 uSun, uC; uniform float uR, uT; void main() { vec3 d = normalize(vW - cameraPosition), o = uC - cameraPosition; vec3 near = cameraPosition + d * dot(o, d); float q = length(near - uC), k = 1. - clamp((q - uR) / uT, 0., 1.), day = smoothstep(-.2, .4, dot(normalize(near - uC), uSun)); gl_FragColor = vec4(mix(vec3(.2, .5, 1.), vec3(.75, .92, 1.), k * k) * k * k * k * (.06 + .95 * day), 1.);
      #include <colorspace_fragment>
    }` })));
  ball.position.copy(C); air.position.copy(C); ball.name = 'OceanPlanet'; air.name = 'PlanetAir'; air.renderOrder = 2; scene.add(ball, air);
  return { C, R, ball };
}
