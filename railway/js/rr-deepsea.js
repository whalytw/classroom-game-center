/* 礦車競速 — 「深海」異次元
   軌道鋪在海床上（rr-rift-land.js），只有後段一小段騰空繞一圈。除了下面註明用模型的，全部用程式產生：
   - 海水：上亮下暗的漸層、水面光紋、由上往下的光柱、霧
   - 氣泡與海雪：跟著鏡頭的粒子
   - 伴游：三隻海豚一段一段地來，忽快忽慢、換邊；慢慢游的海龜只遇到一小段；軌道附近也有自由游的海豚群與海龜（Meshy 模型＋骨架動作，見 rr-sealife.js；
     模型載不到時，伴游改用這裡程式產生的海豚與海龜）
   - 巨型標誌物：斷成兩截的海盜沉船，躺在平坦的海底，三條軌道從斷口中間穿過；船外的海床上有一個寶箱
   - 大白鯊從後面追礦車（rr-shark-chase.js）
   - 藍鯨（Meshy 模型＋骨架動作，見 rr-whale.js）：在軌道旁繞圈游，有的帶著小鯨魚
   - 大白鯊、瓶鼻海豚、小丑魚、螃蟹（Grab3D 模型＋骨架動作，見 rr-sealife.js）
   - 三種彩色魚群、魟魚、遠方的鯊魚（Quaternius 模型），遠方的虎鯨與座頭鯨、大水母、寶箱旁與沙丘上的龍蝦和章魚（Grab3D 模型，見 rr-reef.js）
   - 小魚群、水母；海床、海帶、珊瑚、岩石
   供 engine/rift-world.js 的 RaceRift({ environment: deepSeaEnvironment }) 使用。 */
import * as THREE from 'three';
import { TAU, UP, animate, merge, instanced, cameraParticles, Escorts } from './rr-rift-kit.js?v=rr40';
import { layTracks, landSheets, trackBed } from './rr-rift-land.js?v=rr40';
import { visitPlan, companionAt, meetAt } from './rr-companions.js?v=rr40';
import { makeWhale } from './rr-whale.js?v=rr40';
import { PlantPool, SEA_PLANTS_ID } from './rr-plants.js?v=rr40';
import { SeaEscorts, SeaFriends, SeaCrabs, ringFinder, DOLPHIN_ID, TURTLE_ID, BOTTLENOSE_ID, SHARK_ID, CLOWNFISH_ID, CRAB_ID } from './rr-sealife.js?v=rr40';
import { SeaSchools, seaFloorAnimals, SEA_ANIMALS_ID } from './rr-reef.js?v=rr40';

/* 每場換一種水色 */
const WATERS = {
  indigo:    { top: '#58b8dc', mid: '#0d5578', deep: '#03182a' },
  amber:     { top: '#86dcc6', mid: '#167470', deep: '#032523' },
  ruby:      { top: '#8c9ee6', mid: '#2a3d80', deep: '#070b28' },
  turquoise: { top: '#6ae6ea', mid: '#0f7f94', deep: '#02252f' },
  orchid:    { top: '#7fc0ff', mid: '#1d509e', deep: '#04102e' },
  emerald:   { top: '#97e6b2', mid: '#1c6c56', deep: '#02211b' },
  silver:    { top: '#b4dff0', mid: '#3e7189', deep: '#0b1b26' }
};
export const FISH_COLOURS = [['#ffd23f', '#ff9f1c'], ['#ff7b54', '#fff4e6'], ['#4cc9f0', '#4361ee'], ['#d6dde4', '#8a9aa8'],
  ['#f72585', '#ffc8dd'], ['#80ed99', '#38a3a5'], ['#ffb703', '#219ebc']];
export const JELLY_COLOURS = ['#ff8ad8', '#b98bff', '#7ee8fa', '#ffb38a', '#9dffcf', '#ffe66d'];
const KELP_COLOURS = ['#3f8f3a', '#5f8f2a', '#86782a', '#2f6f4f', '#4f9a52'];
const CORAL_COLOURS = ['#ff9f68', '#ff70a6', '#c77dff', '#ff595e', '#ffca3a', '#f4a261', '#4dd6c4'];
const ROCK_COLOURS = ['#6f6a62', '#5d6470', '#7d725f', '#4f5a5e'];

const { clamp, smoothstep } = THREE.MathUtils;

/* 水面光紋（海床與天空都用） */
const CAUSTIC = `
float seaCaustic(vec2 p, float t) {
  p = mod(p * .085, 6.2831853) - 250.;
  vec2 i = p; float c = 1.;
  for (int n = 0; n < 3; n++) {
    float tt = t * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + tt) / .005), p.y / (cos(i.y + tt) / .005)));
  }
  c /= 3.;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.), 0., 1.);
}`;

/* ---------- 生物的形狀 ---------- */
function vertexColours(g, colourOf) {
  const p = g.getAttribute('position'), out = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { colourOf(p.getX(i), p.getY(i), p.getZ(i), c); out.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return g;
}
function raw(position, own) {
  const g = own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}
/* 低多邊形魚：魚頭朝 +z、長約 1 */
function fishGeometry(own) {
  const nose = [0, 0, .5], top = [0, .19, .05], belly = [0, -.16, .05], left = [-.075, 0, .05], right = [.075, 0, .05];
  const root = [0, 0, -.28], finTop = [0, .21, -.52], finBottom = [0, -.19, -.5], dorsal = [0, .3, -.05];
  const tris = [nose, top, right, nose, right, belly, nose, belly, left, nose, left, top,
    root, right, top, root, belly, right, root, left, belly, root, top, left,
    root, finTop, finBottom, top, dorsal, root];
  return vertexColours(raw(tris.flat(), own), (x, y, z, c) => c.setScalar(y < -.02 ? 1 : .72));
}
/* 流線形身體（鯨魚、海豚共用）：profile = [[半徑, 長度方向位置]]，頭朝 +z */
function body(profile, extra, own, back, belly) {
  const lathe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10).toNonIndexed();
  lathe.rotateX(Math.PI / 2);
  lathe.scale(1, .82, 1);
  const position = [...lathe.getAttribute('position').array, ...extra];
  lathe.dispose();
  const b = new THREE.Color(back), w = new THREE.Color(belly);
  const size = Math.max(...profile.map(p => p[0]));
  return vertexColours(raw(position, own), (x, y, z, c) => c.copy(b).lerp(w, THREE.MathUtils.smoothstep(-y / size, .05, .5)));
}
export function whaleGeometry(own) {
  return body([[0, -11], [.55, -10], [1.4, -8], [2.3, -5], [2.9, -1.5], [3.1, 1.5], [2.9, 4.5], [2.3, 7.5], [1.4, 9.6], [0, 10.6]], [
    0, 0, -10.2, -5.6, .4, -13.9, -.6, 0, -12.6, 0, 0, -10.2, .6, 0, -12.6, 5.6, .4, -13.9,
    2.5, -1.1, 3.2, 6.6, -2.4, -.8, 2.5, -1.3, .4, -2.5, -1.1, 3.2, -6.6, -2.4, -.8, -2.5, -1.3, .4,
    0, 2.3, -4, 0, 3.4, -6.2, 0, 2.1, -6.6], own, '#3b5871', '#c9d6df');
}
function dolphinGeometry(own) {
  return body([[0, -1.3], [.12, -1.1], [.25, -.7], [.36, -.1], [.38, .3], [.3, .75], [.18, 1.05], [.09, 1.25], [.05, 1.5], [0, 1.55]], [
    0, .3, -.05, 0, .62, -.4, 0, .28, -.5,
    .3, -.15, .45, .75, -.35, .05, .28, -.18, .15, -.3, -.15, .45, -.75, -.35, .05, -.28, -.18, .15,
    0, 0, -1.2, -.55, .02, -1.6, -.08, 0, -1.45, 0, 0, -1.2, .08, 0, -1.45, .55, .02, -1.6], own, '#5b7d99', '#e3edf2');
}
function turtleGeometry(own) {
  const shell = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2).scale(1, .42, 1.25);
  const belly = new THREE.CircleGeometry(1, 8).rotateX(Math.PI / 2).scale(.95, 1, 1.2);
  const head = new THREE.SphereGeometry(.3, 6, 4).scale(1, .8, 1.3).translate(0, .05, 1.45);
  const fins = [[1, .62], [-1, .62], [1, -.75], [-1, -.75]].map(([s, z]) => new THREE.BoxGeometry(z > 0 ? 1.4 : .7, .08, z > 0 ? .45 : .35).translate(s * (z > 0 ? 1.25 : .85), -.02, z));
  return merge([shell, belly, head, ...fins], own, ['#5f7d3a', '#c8c48a', '#a8b56e', '#a8b56e', '#a8b56e', '#a8b56e', '#a8b56e']);
}

/* 會動的生物：[形狀, 材質]。遊戲場景與檢視工具的生物圖鑑共用，改這裡兩邊一起變 */
const lively = (own, options) => own(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...options }));
const JELLY_BOB = 'float jp = float(gl_InstanceID) * 2.39; float jb = sin(clock * .55 + jp) * .45;';
export const SEA_LIFE = {
  fish: (own, clock) => [fishGeometry(own), animate(lively(own, { roughness: .45, metalness: .25 }), clock,
    'float fp = float(gl_InstanceID) * 1.618; transformed.x += sin(clock * 9. + fp) * .14 * smoothstep(.15, -.5, position.z);')],
  dolphin: (own, clock) => [dolphinGeometry(own), animate(lively(own, { roughness: .35, metalness: .1 }), clock,
    'float dp = float(gl_InstanceID) * 1.9; float dt = smoothstep(0., -1.4, position.z); transformed.y += sin(clock * 6. + dp) * .2 * dt * dt;')],
  turtle: (own, clock) => [turtleGeometry(own), animate(lively(own, { roughness: .6 }), clock,
    'float tp = float(gl_InstanceID) * 2.3; float fl = smoothstep(.7, 1.6, abs(position.x)); transformed.y += sin(clock * 2.4 + tp + (position.z > 0. ? 0. : 1.6)) * .45 * fl;')],
  jellyBell: (own, clock) => [own(new THREE.LatheGeometry([[0, 1], [.42, .96], [.78, .78], [.98, .45], [1.04, .12], [.88, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 12)),
    animate(own(new THREE.MeshStandardMaterial({ transparent: true, opacity: .62, roughness: .25, side: THREE.DoubleSide, depthWrite: false })), clock,
      `${JELLY_BOB} float pulse = sin(clock * 2.1 + jp); transformed.xz *= 1. + .15 * pulse; transformed.y *= 1. - .1 * pulse; transformed.y += jb;`,
      { body: 'totalEmissiveRadiance += vColor.rgb * .55;' })],
  jellyTentacles: (own, clock) => {
    const ribbons = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU, r = i === 6 ? 0 : .55;
      ribbons.push(new THREE.PlaneGeometry(.13, 3.4, 1, 10).translate(0, -1.75, 0).rotateY(a).translate(Math.cos(a) * r, .05, Math.sin(a) * r));
    }
    return [merge(ribbons, own), animate(own(new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })), clock,
      `${JELLY_BOB} float hang = -position.y; transformed.x += sin(hang * 1.8 - clock * 2.4 + jp) * .16 * hang; transformed.z += cos(hang * 1.4 - clock * 2. + jp) * .11 * hang; transformed.y += jb;`)];
  }
};

/* 鯊魚從異次元的幾成開始追（rr-shark-chase.js）：整段大約跑 435 公尺；路線短的話一進來就追，才不會和頭頂的藍鯨撞在一起 */
export const sharkAt = length => length < 1400 ? .05 : .24;
const WRECK = { u: .17, half: 48, wide: 128, gap: 11.5 };   // 沉船附近的海床整平，三條軌道靠攏一點

/* ---------- 巨型標誌物：斷成兩截的海盜沉船（以 Meshy AI 生成的模型，見 assets/models/CREDITS.md）
   模型原樣放在平坦的海底，只把本來就有的斷口拉開，讓三條軌道從中間通過；船外的海床上有一個寶箱
   回傳 { x, z, r, chest, near(x, z) 那裡有沒有船, spots } ---------- */
function shipwreck(scene, own, course, random, clock, model) {
  const pad = course.pads[0], between = (a, b) => a + (b - a) * random();
  const S = 3.4, BREAK = 3.7, YAW = .1, room = pad.gap + 7.4, apart = Math.max(0, room - 1.6 * S);   // 模型長 40 公尺、斷口在 x = 3.7；room：從中線到船身斷面至少幾公尺
  const base = pad.y - 2.12 * S - .5, halves = [-1, 1].map(s => new THREE.Matrix4().makeTranslation(pad.x + s * apart, base, pad.z).multiply(new THREE.Matrix4().makeRotationY(YAW)).multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(new THREE.Matrix4().makeTranslation(-BREAK, 0, 0)));
  const boxes = [[-20, BREAK, -1], [BREAK, 20, 1]];   // 船身的範圍（模型座標）：植物、魚圈避開
  const inverse = halves.map(m => m.clone().invert()), probe = new THREE.Vector3();
  const near = (x, z, extra = 0) => inverse.some((m, i) => { probe.set(x, pad.y, z).applyMatrix4(m); const e = extra / S; return probe.x > boxes[i][0] - e && probe.x < boxes[i][1] + e && probe.z > -8 - e && probe.z < 8.6 + e; });
  if (model) for (const part of model.parts) {
    const src = part.geometry, P = src.getAttribute('position'), idx = src.index.array, v = new THREE.Vector3();
    /* 分成船頭、船尾兩半：連在一起的零件整塊歸一邊，不切開；只有橫跨斷口的長木板才從斷口分開。留在軌道上的碎木拿掉 */
    const root = new Int32Array(P.count), first = new Map(), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(n => Math.round(n * 1000)).join(); root[i] = first.get(k) ?? i; if (!first.has(k)) first.set(k, i); }
    for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); root[find(idx[i + 1])] = a; root[find(idx[i + 2])] = a; }
    const span = new Map();
    for (const i of idx) { const r = find(i), x = P.getX(i), s = span.get(r); if (!s) span.set(r, [x, x]); else { s[0] = Math.min(s[0], x); s[1] = Math.max(s[1], x); } }
    const keep = [[], []], local = part.matrix;
    const free = pad.gap + 3.8, blocked = (h, tri) => {   // 三角形有沒有伸進三條軌道的通道（長木板的兩端可能都在通道外面）
      let lo = Infinity, hi = -Infinity, low = Infinity;
      for (const i of tri) { v.fromBufferAttribute(P, i).applyMatrix4(local).applyMatrix4(halves[h]); lo = Math.min(lo, v.x - pad.x); hi = Math.max(hi, v.x - pad.x); low = Math.min(low, v.y - pad.y); }
      return lo < free && hi > -free && low < 11;
    };
    for (let i = 0; i < idx.length; i += 3) {
      const [lo, hi] = span.get(find(idx[i])), x = (P.getX(idx[i]) + P.getX(idx[i + 1]) + P.getX(idx[i + 2])) / 3, wide = lo < BREAK - 4 && hi > BREAK + 4, h = (wide ? x : (lo + hi) / 2) < BREAK ? 0 : 1;
      const tri = [idx[i], idx[i + 1], idx[i + 2]]; if (!blocked(h, tri)) keep[h].push(...tri);
    }
    const sand = new THREE.Color('#948a62').toArray().map(n => n.toFixed(4)).join();   // 模型底下帶著一片沙：靠近地面的地方染成海床的顏色，看起來才是同一片
    const material = animate(own(part.material.clone()), clock, '', {
      varying: 'varying vec3 vHull;', vertex: 'vHull = (modelMatrix * vec4(transformed, 1.)).xyz;',
      body: `{ float low = 1. - smoothstep(.25, 1.5, vHull.y - ${pad.y.toFixed(3)}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${sand}) * (.75 + .5 * diffuseColor.g), low * .9); }`
    });
    material.side = THREE.DoubleSide; material.metalness = 0; material.metalnessMap = null;
    material.color.set('#e8f2ee'); material.emissive.set('#ffffff'); material.emissiveMap = material.map; material.emissiveIntensity = .1;   // 海底光線暗，木頭提亮一點
    keep.forEach((index, h) => {
      const g = own(new THREE.BufferGeometry()); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.getAttribute(k));
      g.setIndex(index); g.computeBoundingSphere();
      const hull = new THREE.Mesh(g, material); hull.name = 'Shipwreck'; hull.matrixAutoUpdate = false; hull.matrix.multiplyMatrices(halves[h], local); hull.matrixWorld.copy(hull.matrix); scene.add(hull);
    });
  }

  /* 寶藏：只有一個大寶箱，放在船外、軌道旁的海床上，四周散著金幣和寶石 */
  const side = random() < .5 ? -1 : 1, cz = pad.z - 34, cx = course.centre(cz) + side * (course.gapAt(cz) + 9.5), CHEST = 2.5;
  const cy = course.groundAt(cx, cz), coins = [], gems = [], chest = { x: cx, y: cy - .12, z: cz, ry: -side * (Math.PI / 2 + .5), s: CHEST, side };
  for (let n = 0; n < 230; n++) {
    const r = Math.sqrt(random()) * 5.2 + .8, a = random() * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * .9;
    coins.push({ x, y: course.groundAt(x, z) + .1 + Math.max(0, 3 - r) * .5 * random(), z, s: 1.35, rx: between(-.5, .5), rz: between(-.5, .5) });
  }
  for (let n = 0; n < 16; n++) { const r = between(2.4, 5.4), a = random() * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; gems.push({ x, y: course.groundAt(x, z) + .45, z, ry: random() * TAU, rz: between(-.4, .4), s: between(1.2, 2), colour: ['#ff3b5c', '#3ddc84', '#3fa9ff', '#c77dff'][n % 4] }); }
  // 寶箱：箱身＋金邊＋打開的蓋子＋滿出來的金子
  const lid = new THREE.CylinderGeometry(.72, .72, 2.2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  lid.translate(0, 0, .72); lid.rotateX(-1.05); lid.translate(0, .65, -.72);
  const band = x => new THREE.BoxGeometry(.18, 1.34, 1.5).translate(x, 0, 0);
  const chestGeometry = merge([new THREE.BoxGeometry(2.2, 1.3, 1.44), new THREE.BoxGeometry(2.26, .16, 1.5).translate(0, .58, 0), new THREE.BoxGeometry(2.26, .14, 1.5).translate(0, -.58, 0), band(-.7), band(.7), new THREE.BoxGeometry(.42, .5, .14).translate(0, .38, .76),
    lid, new THREE.SphereGeometry(.95, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1.05, .5, .7).translate(0, .62, 0)], own, ['#6b3f1f', '#e8b830', '#e8b830', '#e8b830', '#e8b830', '#ffd75e', '#7a4a26', '#ffd24a']);
  chestGeometry.translate(0, .65, 0);
  instanced(scene, chestGeometry, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35, emissive: '#3a2600', emissiveIntensity: .6 })), [chest], 'Chest');
  const glitter = { varying: 'varying float vGlint;', vertex: 'vGlint = float(gl_InstanceID);',
    body: 'totalEmissiveRadiance *= .6 + 1.6 * pow(max(0., sin(clock * 2.6 + vGlint * 7.31)), 12.);' };
  instanced(scene, own(new THREE.CylinderGeometry(.32, .32, .07, 10)), animate(own(new THREE.MeshStandardMaterial({ color: '#ffcf40', metalness: .85, roughness: .28, emissive: '#c08a00', emissiveIntensity: .7 })), clock, '', glitter), coins, 'Coins');
  instanced(scene, own(new THREE.OctahedronGeometry(.42)), animate(own(new THREE.MeshStandardMaterial({ metalness: .3, roughness: .15, emissive: '#ffffff', emissiveIntensity: .25 })), clock, '', glitter), gems, 'Gems');
  const glow = new THREE.PointLight('#ffc860', 260, 46, 1.2); glow.position.set(cx - side * 2, cy + 5, cz); scene.add(glow);
  return { x: pad.x, z: pad.z, r: 92, chest, near: (x, z, extra = 0) => near(x, z, extra) || Math.hypot(x - cx, z - cz) < 6.5 + extra };
}

export const deepSeaEnvironment = {
  build({ scene, tracks, own, random, world }) {
    const clock = { value: 0 };
    const pick = list => list[Math.floor(random() * list.length)];
    const between = (a, b) => a + (b - a) * random();
    const L = tracks[0].length;
    const course = layTracks(tracks, random, {   // 會把三條軌道改鋪到海床上，所以要最先做
      bend: [50, 15], hill: [6.5, 2.6], dune: 1.5, calm: [WRECK], flight: [.69, .9],
      shape: (x, z, far, noise) => { const out = smoothstep(far, 40, 200); return out ? out * (8 * noise(x / 88 + 9, z / 88) + 2.4 * noise(x / 27, z / 27 + 5) + 9 * smoothstep(far, 60, 260)) + smoothstep(far, 190, 520) * (34 + 60 * (1 - Math.abs(noise(x / 210 + 3, z / 210)))) : 0; }
    });
    const { along, length, maxY } = course;
    scene.userData.land = course;   // 鯊魚追車要知道海床多高（rr-shark-chase.js）

    /* ---- 水、光 ---- */
    const water = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, deep: { value: new THREE.Color() } };
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#0d5578', 40, 400);
    scene.environmentIntensity = .32;
    scene.add(new THREE.HemisphereLight('#cdf3ff', '#0d3346', 1.75));
    const sun = new THREE.DirectionalLight('#e0f8ff', 1.55);
    sun.position.set(30, 120, -20);
    scene.add(sun);
    const show = name => {
      const w = WATERS[name] || WATERS.indigo;
      water.top.value.set(w.top); water.mid.value.set(w.mid); water.deep.value.set(w.deep);
      scene.fog.color.set(w.mid); scene.background.set(w.mid);
    };
    show('indigo');

    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(5200, 32, 16)), own(new THREE.ShaderMaterial({
      uniforms: { clock, top: water.top, mid: water.mid, deep: water.deep },
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vDir;
        void main() { vec4 w = modelMatrix * vec4(position, 1.); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float clock; uniform vec3 top, mid, deep; varying vec3 vDir;
        ${CAUSTIC}
        void main() {
          float y = vDir.y;
          vec3 c = y > 0. ? mix(mid, top, smoothstep(0., .75, y)) : mix(mid, deep, smoothstep(0., .55, -y));
          if (y > .12) c += vec3(.55, .85, .95) * seaCaustic(vDir.xz / y * 60., clock * .35) * smoothstep(.12, .6, y) * .55;
          c += vec3(.9, 1., 1.) * pow(max(y, 0.), 9.) * .55;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    })));
    dome.name = 'SeaDome';
    dome.position.z = length / 2;
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    scene.add(dome);

    /* ---- 海床（先鋪，後面的東西才知道地面多高） ---- */
    const sandA = new THREE.Color('#a99365'), sandB = new THREE.Color('#6f7a62'), stone = new THREE.Color('#5f6a68'), { noise } = course;
    const sandTint = (x, z, y, c) => c.copy(sandA).lerp(sandB, smoothstep(noise(x / 70, z / 70), -.4, .7) * .8).lerp(stone, smoothstep(course.toLane(x, z), 170, 380) * .7);
    const seabed = (ripple, extra = '') => animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })), clock, '', {
      varying: 'varying vec3 vSeaPos;', vertex: 'vSeaPos = (modelMatrix * vec4(transformed, 1.)).xyz;', head: CAUSTIC,
      body: `{ vec2 sp = vSeaPos.xz; float fd = length(vViewPosition), wave = sin(sp.y * 1.15 + sin(sp.x * .17) * 1.9 + sin(sp.x * .43 + sp.y * .11) * .8);
        diffuseColor.rgb *= 1. + ${ripple} * wave * (1. - smoothstep(30., 110., fd)); ${extra} }   // 海流在沙上推出來的波紋
        totalEmissiveRadiance += vec3(.45, .8, .85) * seaCaustic(vSeaPos.xz, clock * .5) * .42;`
    });
    const { H } = landSheets(scene, own, course, seabed('.11'), sandTint, { reach: 555, name: 'SeaBed' });
    trackBed(scene, own, course, seabed('.02', 'vec2 gc = sp * 2.6, gi = floor(gc), gf = fract(gc) - .5; float grit = fract(sin(dot(gi, vec2(12.9898, 78.233))) * 43758.5453), pebble = 1. - smoothstep(.22, .5, length(gf + (vec2(grit, fract(grit * 7.)) - .5) * .3)); diffuseColor.rgb *= mix(.88, .78 + (.12 + .14 * grit) * pebble, 1. - smoothstep(10., 40., fd));'), H, (x, z, out) => sandTint(x, z, 0, out), '#a3a08c', 'SeaTrackBed');

    /* ---- 巨型標誌物 ---- */
    const treasure = shipwreck(scene, own, course, random, clock, world.store.cache.get('RR_Shipwreck'));

    // 光柱
    const shaftTop = maxY + 140;
    const shafts = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 45, 30, 160)) }, () => {
      const p = along(random()), s = between(.8, 2.3), x = p.x + between(-170, 170), z = p.z + between(-60, 60);
      return { x, y: shaftTop + between(0, 50), z, rz: .22 + between(-.06, .06), rx: between(-.08, .08), sx: s, sz: s, sy: shaftTop - course.groundAt(x, z) + 30 };
    });
    instanced(scene, own(new THREE.CylinderGeometry(4, 15, 1, 12, 1, true).translate(0, -.5, 0)), own(new THREE.ShaderMaterial({
      uniforms: { clock }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying float vH, vDist, vEdge, vId;
        void main() {
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
          vH = -position.y; vDist = distance(w.xyz, cameraPosition); vId = float(gl_InstanceID);
          vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vEdge = abs(dot(n, normalize(cameraPosition - w.xyz)));
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform float clock; varying float vH, vDist, vEdge, vId;
        void main() {
          float a = (1. - vH * .8) * (1. - vH * .8) * vEdge * vEdge * .3;
          a *= .6 + .4 * sin(clock * .6 + vId * 2.3);
          a *= (1. - smoothstep(160., 430., vDist)) * smoothstep(3., 26., vDist);
          gl_FragColor = vec4(vec3(.62, .92, 1.) * a, 1.);
        }`
    })), shafts, 'LightShafts', false);

    // 氣泡與海雪
    const pixelRatio = { value: 1 };
    cameraParticles(scene, own, random, {
      count: 2600, box: 140, clock, pixelRatio, sizes: [30, 150],
      vertexMotion: `
        if (seed > .8) { p.y += clock * (2.4 + seed * 2.6); p.x += sin(clock * 3. + seed * 40.) * .3; }
        else { p.y -= clock * (.12 + seed * .2); p.x += sin(clock * .3 + seed * 20.) * 1.4; }`,
      fragment: `
        if (r > 1.) discard;
        if (vSeed > .8) { float a = smoothstep(.55, .88, r) * (1. - smoothstep(.88, 1., r)) * .8 + .5 * exp(-14. * dot(q - vec2(-.35, .35), q - vec2(-.35, .35))); gl_FragColor = vec4(.85, .98, 1., a * vFade); }
        else gl_FragColor = vec4(.8, .92, .95, exp(-4. * r * r) * .3 * vFade);`
    });

    /* 珊瑚、海帶、海藻用模型（rr-plants.js）；沒有載到時用下面程式產生的簡單形狀。遠處的海帶一直是簡單的長帶子 */
    const reefModel = world.store?.cache.get(SEA_PLANTS_ID), garden = [], TINT = [[1, 1, 1], [1, .93, .86], [.9, 1, .95], [1, .9, 1]];
    const grow = (kind, x, y, z, s, o = {}) => garden.push({ kind, x, y, z, s, ry: random() * TAU, tint: pick(TINT), ...o });
    const kelp = [], rocks = [], brain = [], tubes = [], fans = [];
    const clusters = Math.round(THREE.MathUtils.clamp(length / 9, 120, 700));
    for (let k = 0; k < clusters; k++) {
      const p = along(random()), x0 = p.x + (k % 2 ? (random() < .5 ? -1 : 1) * between(9, 62) : between(-200, 200)), z0 = p.z + between(-60, 60), type = random(), n = 3 + Math.floor(random() * 8);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU, r = random() * 9, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r, y = course.groundAt(x, z), room = course.headroom(x, z, y) - 4;   // 不可以長到軌道上
        if (room < 1.5 || treasure.near(x, z, 2)) continue;
        const beside = Math.abs(x - p.x) < 75, room2 = room + 1;
        if (reefModel && type < .92 && (type >= .45 || beside)) {
          const u = random(), v = random();
          if (type < .45) { if (i % 3) grow('Kelp', x, y - .3, z, Math.min(room2 / 10.9, 1 + 1.4 * u), { sy: .85 + .3 * v }); else grow('Seaweed', x, y - .1, z, Math.min(room2 / 3.4, 1.6 + 2 * u)); }
          else if (type < .65) grow('BrainCoral', x, y - .15, z, Math.min(room2 / 2.4, .8 + 1.3 * u));
          else if (type < .82) grow(v < .5 ? 'RedCoral' : 'PinkCoral', x, y - .15, z, Math.min(room2 / 3.2, .8 + 1.4 * u));
          else grow(v < .55 ? 'FanCoral' : 'TableCoral', x, y - .15, z, Math.min(room2 / 3.6, .9 + 1.4 * u));
          continue;
        }
        if (type < .45) { const ry = random() * TAU, w = between(1, 1.8), sy = Math.min(room, between(9, 28)); kelp.push({ x, y: y - .5, z, ry, sx: w * Math.min(1, .25 + sy / 14), sy, sz: 1, colour: pick(KELP_COLOURS) }); }
        else if (type < .65) { const s = between(1.2, 3.2); brain.push({ x, y: y - s * .25, z, s, sy: s * .7, ry: random() * TAU, colour: pick(CORAL_COLOURS) }); }
        else if (type < .82) tubes.push({ x, y, z, s: between(.8, 1.6), sy: Math.min(room, between(2, 6)), ry: random() * TAU, colour: pick(CORAL_COLOURS) });
        else if (type < .92) fans.push({ x, y, z, s: between(1, 2.2), sy: Math.min(room, between(2.5, 5)), ry: random() * TAU, rz: between(-.25, .25), colour: pick(CORAL_COLOURS) });
        else rocks.push({ x, y: y - .6, z, sx: between(2, 9), sy: between(1, 4.5), sz: between(2, 8), ry: random() * TAU, rx: between(-.2, .2), colour: pick(ROCK_COLOURS) });
      }
    }
    /* 發光海草與貝殼：沿著軌道兩側；海底石拱：每 420 公尺左右一座，離軌道遠一點 */
    for (let k = 0, n = Math.round(length / 9); k < n; k++) {
      const p = along(random()), x = p.x + between(-46, 46), z = p.z, y = course.groundAt(x, z), room = course.headroom(x, z, y, 5), u = random(), shell = k % 3 === 0;
      if (room < 6 || treasure.near(x, z, 1.5)) continue;
      if (shell) grow('Shells', x, y - .04, z, 1.4 + 1.6 * u); else grow('GlowPlant', x, y - .1, z, Math.min((room - 3) / 2.8, 1.5 + 2.2 * u));
    }
    for (let s = 200; s < length - 60; s += 420) {
      const p = along((s + random() * 160) / length), side = random() < .5 ? -1 : 1, x = p.x + side * between(46, 84), z = p.z, k = between(1.1, 1.7), y = Math.min(...[-15, 0, 15].map(d => course.groundAt(x, z + d * k)));
      if (Math.abs(treasure.z - z) < 110 || tracks.some(t => t.points.some(q => q.y < y + 24 * k + 5 && Math.hypot(q.x - x, q.z - z) < 17 * k + 7))) continue;
      grow('SeaArch', x, y - .6, z, k, { ry: Math.PI / 2 + between(-.5, .5), tint: [1, 1, 1] });
    }
    const plants = reefModel ? new PlantPool({ parent: scene, own, model: reefModel, clock, items: garden, range: 330, name: 'SeaGarden' }).begin(along(0)) : null;
    instanced(scene, own(new THREE.PlaneGeometry(1.2, 1, 1, 8).translate(0, .5, 0)), animate(own(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide })), clock,
      `float kh = position.y; float kp = float(gl_InstanceID) * 1.37;
       transformed.x += sin(clock * 1.05 + kp + kh * 2.6) * .9 * kh * kh;
       transformed.z += cos(clock * .8 + kp) * .35 * kh * kh;`), kelp, 'Kelp', false);
    const coralMaterial = own(new THREE.MeshStandardMaterial({ roughness: .75, flatShading: true }));
    instanced(scene, own(new THREE.SphereGeometry(1, 8, 6)), coralMaterial, brain, 'BrainCoral');
    instanced(scene, own(new THREE.CylinderGeometry(.32, .45, 1, 6).translate(0, .5, 0)), coralMaterial, tubes, 'TubeCoral');
    instanced(scene, own(new THREE.ConeGeometry(1, 1, 5).translate(0, .5, 0)), coralMaterial, fans, 'FanCoral');
    instanced(scene, own(new THREE.IcosahedronGeometry(1, 0)), own(new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true })), rocks, 'Rocks');

    /* ---- 水母 ---- */
    const jellies = Array.from({ length: Math.round(THREE.MathUtils.clamp(length / 22, 40, 300)) }, () => {
      const p = along(random()), side = random() < .5 ? -1 : 1;
      const x = p.x + side * between(7, 60), z = p.z + between(-20, 20), s = between(1.1, 3), low = course.groundAt(x, z) + 4.6 * s, over = course.toLane(x, z) < 3 + 1.6 * s ? p.y + 9 + 4.6 * s : 0;   // 在軌道正上方的要飄高一點
      return { x, y: Math.max(low, over) + between(0, 20), z, s, ry: random() * TAU, colour: pick(JELLY_COLOURS) };
    });
    instanced(scene, ...SEA_LIFE.jellyBell(own, clock), jellies, 'JellyBells', false);
    instanced(scene, ...SEA_LIFE.jellyTentacles(own, clock), jellies, 'JellyTentacles', false);

    /* ---- 魚群 ---- */
    const schoolCount = Math.round(THREE.MathUtils.clamp(length / 85, 12, 60)), perSchool = 22;
    const lift = (c, r, room) => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.y = Math.max(c.y, course.groundAt(c.x + r * Math.cos(a), c.z + r * Math.sin(a)) + room); } return c; };   // 繞圈時不要碰到海床
    const schools = Array.from({ length: schoolCount }, (_, k) => {
      const p = along((k + .2 + .6 * random()) / schoolCount), side = random() < .5 ? -1 : 1;
      const [a, b] = pick(FISH_COLOURS), size = between(.9, 2.1);
      return {
        anchor: new THREE.Vector3(p.x + side * between(12, 36), p.y + between(12, 24), p.z),   // 會從軌道上方游過去，所以要夠高
        radius: between(9, 22), speed: between(.16, .32) * (random() < .5 ? -1 : 1), phase: random() * TAU,
        fish: Array.from({ length: perSchool }, () => ({
          offset: new THREE.Vector3(between(-3.5, 3.5), between(-1.8, 1.8), between(-5, 5)).multiplyScalar(size * 1.3),
          wobble: random() * TAU, scale: size * between(.8, 1.15), colour: random() < .5 ? a : b
        }))
      };
    });
    const fish = new THREE.InstancedMesh(...SEA_LIFE.fish(own, clock), schoolCount * perSchool);
    fish.name = 'FishSchools';
    fish.frustumCulled = false;
    for (const s of schools) lift(s.anchor, s.radius, 10);
    { const c = new THREE.Color(); let i = 0; for (const s of schools) for (const f of s.fish) fish.setColorAt(i++, c.set(f.colour)); }
    scene.add(fish);

    /* ---- 鯨魚 ---- */
    const whaleCount = Math.round(THREE.MathUtils.clamp(length / 600, 2, 10));
    const whales = Array.from({ length: whaleCount }, (_, k) => {
      const p = along((k + .3 + .4 * random()) / whaleCount), side = random() < .5 ? -1 : 1;
      return { centre: new THREE.Vector3(p.x + side * between(40, 65), p.y + between(16, 34), p.z), radius: between(70, 100),
        speed: between(.045, .065) * (random() < .5 ? -1 : 1), phase: random() * TAU, scale: between(1.25, 1.7) };
    });
    for (const w of whales) lift(w.centre, w.radius, 18);
    const whaleModel = world.store.cache.get('RR_Blue-Whale');
    if (whaleModel) whales.forEach((w, k) => {
      w.actor = makeWhale(whaleModel, own); scene.add(w.actor.root);
      if (k % 3 === 0) { w.calf = makeWhale(whaleModel, own); scene.add(w.calf.root); }   // 帶著小鯨魚的媽媽
    });
    const whaleMesh = whaleModel ? null : new THREE.InstancedMesh(whaleGeometry(own), animate(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, flatShading: true, side: THREE.DoubleSide })), clock,
      'float wp = float(gl_InstanceID) * 2.1; float tail = smoothstep(0., -12.5, position.z); transformed.y += sin(clock * 1.25 + wp) * 1.7 * tail * tail;'), whales.length);
    if (whaleMesh) { whaleMesh.name = 'Whales'; whaleMesh.frustumCulled = false; scene.add(whaleMesh); }

    /* ---- 伴游：海豚一段一段地來（鯊魚追車時躲開），海龜遇到一兩次 ---- */
    const dolphinModel = world.store.cache.get(DOLPHIN_ID), turtleModel = world.store.cache.get(TURTLE_ID);
    const chase = sharkAt(L) * L, plan = visitPlan(L, random, { quiet: [[chase - 30, chase + 440]] }), spots = L < 1400 ? [L * .6] : [L * .035, L * .6];
    const escorts = new SeaEscorts(scene, own, dolphinModel, turtleModel, { plan, spots, course });
    const cached = id => world.store.cache.get(id), ring = ringFinder({ course, random, avoid: [{ x: treasure.x, z: treasure.z, r: treasure.r }] });
    const friends = new SeaFriends({ scene, own, course, random, ring, dolphin: dolphinModel, turtle: turtleModel, bottlenose: cached(BOTTLENOSE_ID), shark: cached(SHARK_ID), clownfish: cached(CLOWNFISH_ID) });
    const reef = new SeaSchools({ scene, own, course, random, ring, clock, models: cached });

    /* ---- 螃蟹、龍蝦、章魚：圍在寶箱旁邊，還有沉船前後的海床上 ---- */
    const { chest } = treasure, crabSpots = [], floorSpots = { Lobster: [], Octopus: [] }, kinds = ['Octopus', 'Lobster'], taken = [];
    const around = (a, r) => ({ x: chest.x + Math.cos(a) * r, z: chest.z + Math.sin(a) * r });   // 寶箱四周；都面向軌道
    [[2.4, 6.6], [.4, 7], [4.2, 7.2], [5.4, 6.4]].forEach(([a, r], i) => { const p = around(a, r); crabSpots.push({ ...p, face: -chest.side * Math.PI / 2 + between(-.6, .6), scale: 8 + i }); taken.push(p); });
    [[1.4, 7.4], [3.3, 7.6]].forEach(([a, r], i) => { const scale = i ? 5 : 6; let p = around(a, r); if (course.toLane(p.x, p.z) < 2.4 + scale * .6) p = around(4.8, 12);   // 太靠近車道就換到寶箱前面
      floorSpots[kinds[i]].push({ ...p, face: -chest.side * Math.PI / 2 + between(-.4, .4), scale }); taken.push(p); });
    const beach = (gap, size) => {   // 體型越大離軌道越遠，螯和觸手才不會伸到車道上
       for (let tries = 0; tries < 30; tries++) { const p = along(clamp(WRECK.u + between(-.11, .16), .03, .6)), s = random() < .5 ? -1 : 1, x = p.x + s * between(5, 34), z = p.z; if (course.toLane(x, z) > 2.4 + size * .6 && !treasure.near(x, z, 3) && !taken.some(c => Math.hypot(c.x - x, c.z - z) < gap)) { taken.push({ x, z }); return { x, z, face: -s * Math.PI / 2 + between(-.8, .8) }; } } return null; };
    for (let i = 0; i < 10; i++) { const scale = between(9, 14), p = beach(7, scale * .6); if (p) crabSpots.push({ ...p, scale }); }
    for (let i = 0; i < 14; i++) { const scale = i % 2 ? between(6, 9) : between(7, 11), p = beach(9, scale); if (p) floorSpots[kinds[i % 2]].push({ ...p, scale }); }
    const floor = seaFloorAnimals({ scene, own, course, clock, model: cached(SEA_ANIMALS_ID), spots: floorSpots });
    const crabs = cached(CRAB_ID) ? new SeaCrabs({ scene, own, course, model: cached(CRAB_ID), spots: crabSpots }) : null;
    const dolphins = dolphinModel ? null : new Escorts(scene, ...SEA_LIFE.dolphin(own, clock),
      [{ side: 0, up: 2.6, ahead: 4, ph: 0, k: 0, scale: 1.5 }, { side: 3, up: 1.7, ahead: -3, ph: 1.7, k: 1, play: 1.3, scale: 1.35 }, { side: -.6, up: 1.9, ahead: -9, ph: 3.1, k: 2.4, play: 1.5, scale: 1.2 }], 'Dolphins');
    const turtles = turtleModel ? null : new Escorts(scene, ...SEA_LIFE.turtle(own, clock),
      [{ side: 8.5, up: -1.2, ahead: 2, ph: .5, scale: 1.7 }], 'SeaTurtles');

    /* ---- 每格畫面 ---- */
    const m = new THREE.Matrix4(), eye = new THREE.Vector3(), spot = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), wiggle = new THREE.Vector3(), size = new THREE.Vector3();
    const place = (mesh, i, position, heading, scale) => {
      m.identity();
      m.lookAt(eye.copy(position).add(heading), position, UP);
      m.scale(size.setScalar(scale));
      m.setPosition(position);
      mesh.setMatrixAt(i, m);
    };
    function update(seconds, views) {
      let i = 0;
      for (const s of schools) {
        const a = seconds * s.speed + s.phase;
        at.set(s.anchor.x + s.radius * Math.cos(a), s.anchor.y + s.radius * .22 * Math.sin(2 * a), s.anchor.z + s.radius * Math.sin(a));
        dir.set(-Math.sin(a), .44 * Math.cos(2 * a), Math.cos(a)).multiplyScalar(Math.sign(s.speed)).normalize();
        for (const f of s.fish) {
          wiggle.set(Math.sin(seconds * 1.3 + f.wobble) * .5, Math.sin(seconds * .9 + f.wobble * 2) * .3, Math.cos(seconds * 1.1 + f.wobble) * .5);
          place(fish, i++, spot.copy(at).add(f.offset).add(wiggle), dir, f.scale);
        }
      }
      fish.instanceMatrix.needsUpdate = true;
      whales.forEach((w, k) => {
        const a = seconds * w.speed + w.phase;
        at.set(w.centre.x + w.radius * Math.cos(a), w.centre.y + 6 * Math.sin(a * 2.3), w.centre.z + w.radius * Math.sin(a));
        dir.set(-Math.sin(a), .1 * Math.cos(a * 2.3), Math.cos(a)).multiplyScalar(Math.sign(w.speed)).normalize();
        if (whaleMesh) { place(whaleMesh, k, at, dir, w.scale); return; }
        // 霧裡看不到的就不算；游一段、滑一段，轉彎時身體往內側傾
        const seen = !views.length || views.some(v => v.camera && v.camera.position.distanceToSquared(at) < 430 * 430);
        w.actor.root.visible = seen;
        if (w.calf) w.calf.root.visible = seen;
        if (!seen) return;
        const t = seconds * .8 + w.phase * 3, glide = .5 + .5 * Math.sin(seconds * .21 + w.phase), lean = -.2 * Math.sign(w.speed);
        w.actor.place(at, dir, w.scale, lean);
        w.actor.pose([['Swim', t, 1 - glide * .6], ['Idle', t, glide * .6]]);
        if (!w.calf) return;
        side.set(dir.z, 0, -dir.x).multiplyScalar(-Math.sign(w.speed));   // 小鯨魚游在外側、媽媽的鰭旁邊
        spot.copy(at).addScaledVector(side, 11 * w.scale + 1.5 * Math.sin(seconds * .4 + w.phase)).addScaledVector(dir, 2 * w.scale + 3 * Math.sin(seconds * .27));
        spot.y += 2 * Math.sin(seconds * .5 + w.phase);
        w.calf.place(spot, dir, w.scale * .4, lean + .15 * Math.sin(seconds * .6));
        w.calf.pose([['Swim', seconds * 1.5 + w.phase, 1]]);
      });
      if (whaleMesh) whaleMesh.instanceMatrix.needsUpdate = true;
      plants?.follow(views); escorts.update(seconds, views); friends.update(seconds, views); reef.update(seconds, views); crabs?.update(seconds, views);
      dolphins?.update(seconds, views, (e, t, _, m) => companionAt(plan, e, m, t));
      turtles?.update(seconds, views, (e, t, _, m) => { const o = meetAt(spots, m); return o && { ...o, fwd: 1, turn: 0, climb: .06 * Math.cos(t * .8) }; });
    }
    update(0, []);

    return {
      palette: ['#7fe3d4', '#ffd39a', '#a8c5ff'],
      sky: { clock, pixelRatio, show, prepare: async () => {} },
      life: {
        friends, reef, crabs, floor, course,
        ready: Promise.resolve(),
        reset() {},
        warmTextures() {},
        update(seconds, views, reducedMotion) { update(reducedMotion ? seconds * .3 : seconds, views); },
        dispose() {}
      }
    };
  }
};
