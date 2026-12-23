/* 礦車競速 — 植物、岩石、珊瑚模型（Grab3D 低面數自然景物，CC0，破損處由本專案修復，見 assets/models/CREDITS.md）
   三個檔：plants.glb（地球賽道）、sea-plants.glb（深海）、rift-plants.glb（天空之城、恐龍時代、糖果王國），各共用一張貼圖。
   每種有近看版（貼圖，約 900～1,700 面）；多數另有遠看版（名字加 Far：約 60～400 面、只有頂點顏色）。模型站在 y=0；生物圖鑑共用。
   幾千棵的做法：遠看版由 rr-landscape.js 烘成一格一塊；鏡頭附近的換成近看版，由下面的 PlantPool 每次重排（一種植物只畫一次）。 */
import * as THREE from 'three';

export const PLANTS_ID = 'RR_Plants', SEA_PLANTS_ID = 'RR_Sea-Plants', RIFT_PLANTS_ID = 'RR_Rift-Plants';
/* size：[寬, 高, 長] 公尺；sway：搖擺量；small：矮的，離鏡頭 28 公尺內才換近看版（其餘 56 公尺）；
   stand：沒有遠看版的，遠處用 rr-landscape.js 裡程式產生的哪一個、放大幾倍、染什麼顏色；模型載不到時也用它。
   圖鑑編號（植物-01…）照這裡的順序，新增的一律加在最後面 */
export const PLANTS = {
  Oak: { name: '橡樹', size: [7.12, 6.43, 6.92], sway: .5, stand: ['round', 1.05, '#7fbf6a'], where: '森林、丘陵、田園、鄉村、湖畔' },
  Autumn: { name: '秋樹', size: [5.33, 6, 5.02], sway: .5, stand: ['round', 1, '#e2803c'], where: '森林、丘陵、田園、鄉村、火山' },
  Maple: { name: '楓樹', size: [7.72, 5.41, 6.55], sway: .45, stand: ['round', .9, '#d9604a'], where: '森林、丘陵' },
  Cherry: { name: '櫻花樹', size: [6.79, 5.38, 6.11], sway: .45, stand: ['bushy', .85, '#ffb3cf'], where: '鄉村、湖畔' },
  Pine: { name: '松樹', size: [4.24, 7.02, 4.05], sway: .35, stand: ['pine', 1.08, '#4c8c68'], where: '森林、丘陵、雪地' },
  Spruce: { name: '雲杉', size: [3.75, 8.4, 3.75], sway: .35, stand: ['pine', 1.28, '#3f8060'], where: '森林、丘陵' },
  SnowPine: { name: '雪松', size: [4.09, 6.8, 3.91], sway: .3, stand: ['snowpine', 1.12, '#4f9474'], where: '雪地' },
  Cypress: { name: '絲柏', size: [1.7, 8.21, 1.79], sway: .7, stand: ['poplar', 1, '#4c8c68'], where: '田園、鄉村' },
  Birch: { name: '白樺', size: [3.55, 7.62, 3.28], sway: .7, stand: ['poplar', .92, '#8cc26a'], where: '森林、田園、湖畔' },
  Willow: { name: '垂柳', size: [5.73, 6.2, 5.52], sway: .8, stand: ['bushy', 1, '#a9cb7a'], where: '湖畔' },
  Cactus: { name: '仙人掌', size: [1.89, 4.3, 1.25], sway: 0, stand: ['cactus', 1.3, '#3f8f6a'], where: '沙漠' },
  Palm: { name: '棕櫚樹', size: [6.17, 6.22, 6.06], sway: .7, stand: ['palm', 1.2, '#6fb865'], where: '沙漠' },
  DeadTree: { name: '枯樹', size: [3.86, 5.2, 3.17], sway: .15, stand: ['snag', 1.3, '#ffffff'], where: '沙漠、火山' },
  Bush: { name: '灌木', size: [2.13, 1.77, 2.03], sway: .12, small: true, stand: ['shrub', 1.3, '#83c268'], where: '森林、丘陵、田園、鄉村、湖畔' },
  Berry: { name: '莓果叢', size: [1.34, 1.37, 1.29], sway: .25, small: true, stand: ['shrub', .85, '#5fa052'], where: '森林、鄉村、雪地' },
  Tulip: { name: '鬱金香', size: [1.64, .83, 1.68], sway: .3, small: true, stand: ['flowers', .72, '#ff6a78'], where: '田園、鄉村' },
  Lavender: { name: '薰衣草', size: [2.3, .83, 1.65], sway: .25, small: true, stand: ['flowers', .85, '#a68bea'], where: '丘陵、鄉村、湖畔' },
  Daisy: { name: '雛菊', size: [2.29, .56, 1.84], sway: .2, small: true, stand: ['flowers', .85, '#ffd65c'], where: '丘陵、田園、湖畔' },
  Poppy: { name: '虞美人', size: [1.2, .92, 1.1], sway: .35, small: true, stand: ['flowers', .6, '#f0563c'], where: '丘陵、田園' },
  Grass: { name: '草叢', size: [1.02, .59, 1.21], sway: .35, small: true, stand: ['tuft', .9, '#8fc26a'], where: '每種地形' },
  Cattail: { name: '香蒲', size: [2.21, 2.3, 1.81], sway: .6, small: true, stand: ['reed', 1.1, '#7fb45a'], where: '湖畔' },
  Boulder: { name: '巨石', size: [5.01, 1.67, 2.2], sway: 0, small: true, stand: ['boulder', 1, '#c9c4b8'], where: '丘陵' },
  Stones: { name: '小石頭', size: [2.3, .41, 1.31], sway: 0, small: true, stand: ['rock', .8, '#c9c4b8'], where: '每種地形' },
  LavaRock: { name: '熔岩石', size: [2.79, 1.52, 2.27], sway: 0, small: true, stand: ['ember', 1.2, '#ffffff'], where: '火山' },
  Prickly: { name: '仙人掌果', size: [1.48, 1.89, .91], sway: 0, small: true, stand: ['cactus', .55, '#6fae5a'], where: '沙漠' },
  Barrel: { name: '金鯱仙人掌', size: [1.18, .99, .91], sway: 0, small: true, stand: ['shrub', .7, '#6fae5a'], where: '沙漠' },
  Sunflower: { name: '向日葵', size: [2.49, 2.3, 1.5], sway: .35, small: true, stand: ['sunflower', 1, '#ffffff'], where: '田園、鄉村' },
  Pumpkins: { name: '南瓜田', size: [3.4, .83, 2.54], sway: 0, small: true, stand: ['pumpkins', 1, '#ffffff'], where: '田園、鄉村' },
  Toadstool: { name: '紅蘑菇', size: [1.6, .87, 1.42], sway: 0, small: true, stand: ['toadstool', 1, '#ffffff'], where: '森林' },
  MossLog: { name: '苔蘚倒木', size: [4.2, 1.87, 1.87], sway: 0, small: true, stand: ['boulder', .8, '#8a7a52'], where: '森林' },
  GoldOre: { name: '金礦石', size: [2.6, 1.85, 2.28], sway: 0, small: true, stand: ['rock', 1.6, '#d8c070'], where: '丘陵、沙漠、火山' },
  CopperOre: { name: '銅礦石', size: [2.6, 1.38, 1.99], sway: 0, small: true, stand: ['rock', 1.5, '#cf9a78'], where: '丘陵、沙漠' },
  CrystalOre: { name: '水晶礦石', size: [2.79, 1.87, 2.43], sway: 0, small: true, stand: ['rock', 1.5, '#b49adf'], where: '雪地、火山' },
  StoneArch: { name: '天然石拱', size: [23.97, 18.5, 8.61], sway: 0, stand: null, where: '沙漠、丘陵、火山的地標' },
  Mesa: { name: '平頂山', size: [32.81, 18.16, 27.63], sway: 0, stand: null, where: '沙漠的地標' },
  Iceberg: { name: '冰山', size: [19.79, 16.16, 15.42], sway: 0, stand: null, where: '雪地的地標' },
  RedCoral: { pack: SEA_PLANTS_ID, name: '紅珊瑚', size: [3.74, 3.18, 2.99], sway: 0, where: '異次元「深海」' },
  PinkCoral: { pack: SEA_PLANTS_ID, name: '粉紅珊瑚', size: [4.07, 3, 3.62], sway: 0, where: '異次元「深海」' },
  FanCoral: { pack: SEA_PLANTS_ID, name: '紫扇珊瑚', size: [3.59, 3.6, 2.36], sway: .06, where: '異次元「深海」' },
  TableCoral: { pack: SEA_PLANTS_ID, name: '桌珊瑚', size: [3.8, 2.14, 4.52], sway: 0, where: '異次元「深海」' },
  BrainCoral: { pack: SEA_PLANTS_ID, name: '腦珊瑚', size: [3.98, 2.37, 3.78], sway: 0, where: '異次元「深海」' },
  Kelp: { pack: SEA_PLANTS_ID, name: '海帶', size: [3.18, 10.85, 3.67], sway: 1.3, where: '異次元「深海」' },
  Seaweed: { pack: SEA_PLANTS_ID, name: '海藻', size: [1.42, 3.39, 1.41], sway: .4, where: '異次元「深海」' },
  GlowPlant: { pack: SEA_PLANTS_ID, name: '發光海草', size: [1.6, 2.8, 1.59], sway: .3, glow: .55, where: '異次元「深海」' },
  SeaArch: { pack: SEA_PLANTS_ID, name: '海底石拱', size: [30, 22.92, 12.95], sway: 0, where: '異次元「深海」的地標' },
  Shells: { pack: SEA_PLANTS_ID, name: '貝殼', size: [2.59, .46, 1.77], sway: 0, where: '異次元「深海」' },
  Baobab: { pack: RIFT_PLANTS_ID, name: '猴麵包樹', size: [7.62, 7.6, 7.01], sway: .3, glow: .1, where: '異次元「天空之城」' },
  MagicTree: { pack: RIFT_PLANTS_ID, name: '魔法樹', size: [5.34, 7.4, 5.3], sway: .4, glow: .12, where: '異次元「天空之城」' },
  FairyTree: { pack: RIFT_PLANTS_ID, name: '精靈樹屋', size: [6.95, 8.41, 6.67], sway: .2, glow: .1, where: '異次元「天空之城」' },
  GlowShroom: { pack: RIFT_PLANTS_ID, name: '發光蘑菇', size: [3.2, 2.33, 2.67], sway: 0, glow: .35, where: '異次元「天空之城」' },
  Crystals: { pack: RIFT_PLANTS_ID, name: '水晶叢', size: [4, 3.39, 2.85], sway: 0, glow: .3, where: '異次元「天空之城」' },
  JungleTree: { pack: RIFT_PLANTS_ID, name: '雨林樹', size: [11.53, 15.01, 10.46], sway: .6, glow: .3, where: '異次元「恐龍時代」' },
  GiantShroom: { pack: RIFT_PLANTS_ID, name: '大蘑菇', size: [6.91, 7.01, 6.9], sway: 0, glow: .1, where: '異次元「糖果王國」' }
};
export const NEAR_BIG = 56, NEAR_SMALL = 28;
export const nearRange = kind => PLANTS[kind]?.small ? NEAR_SMALL : NEAR_BIG;

/* 地球賽道的植物：背景先載好；載不到回傳 null，風景改用程式產生的 */
const waiting = new WeakMap();
export function loadPlants(store) {
  if (!waiting.has(store)) waiting.set(store, store.load([PLANTS_ID]).then(() => store.get(PLANTS_ID)).catch(e => { console.warn('植物模型沒有載入', e); waiting.delete(store); return null; }));
  return waiting.get(store);
}
const meshOf = (model, name) => { let mesh = null; model?.root.getObjectByName(name)?.traverse(n => { if (n.isMesh) mesh ??= n; }); return mesh; };

/* 遠看版變成 rr-landscape.js 烘地景用的小模型格式；沒有遠看版回傳 null。葉子攤平的（thin）正反面都放，從背後看才不會消失 */
const THIN = new Set(['DeadTree', 'Prickly', 'Willow']);
export function farProto(model, kind) {
  const g = meshOf(model, kind + 'Far')?.geometry; if (!g?.attributes.color) return null;
  const { position: P, normal: N, color: C } = g.attributes, K = PLANTS[kind], out = { p: [], n: [], c: [], t: [], w: [], i: [...g.index.array] };
  for (let i = 0; i < P.count; i++) {
    out.p.push(P.getX(i), P.getY(i), P.getZ(i)); out.n.push(N.getX(i), N.getY(i), N.getZ(i)); out.c.push(C.getX(i), C.getY(i), C.getZ(i));
    out.t.push(1); out.w.push(K.sway * THREE.MathUtils.smoothstep(P.getY(i) / K.size[1], .2, 1));
  }
  if (THIN.has(kind)) for (let k = 0, m = out.i.length; k < m; k += 3) out.i.push(out.i[k], out.i[k + 2], out.i[k + 1]);
  return out;
}

/* 搖擺：和 rr-landscape.js 烘好的遠景同一條公式，換成近看版時位置才對得上；深海的（sea）慢而大 */
const PROJECT = `vec4 mvPosition = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition; float plantScale = length(instanceMatrix[1].xyz);
  #else
    float plantScale = 1.;
  #endif
  { float q = smoothstep(.2, 1., position.y / plantLook.y); vec3 w = mvPosition.xyz;
    if (plantLook.z > .5) { float s = plantLook.x * plantScale * q * q; mvPosition.x += s * sin(plantTime * 1.05 + w.x * .3 + position.y * .28); mvPosition.z += s * .5 * cos(plantTime * .8 + w.z * .3 + position.y * .2); }
    else { float s = plantLook.x * plantScale * q * .17; mvPosition.x += s * sin(plantTime * 1.3 + w.x * .11 + w.z * .07); mvPosition.z += s * .7 * sin(plantTime * 1.05 + w.z * .13 + 1.7); } }
  mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`;
/* 某一種的 [形狀, 材質]；far＝遠看版；沒有就回傳 null */
export function plantLook(model, kind, own, clock, far = false) {
  const mesh = meshOf(model, kind + (far ? 'Far' : '')), K = PLANTS[kind]; if (!mesh) return null;
  const sea = K.pack === SEA_PLANTS_ID, glow = K.glow || (sea ? .16 : 0), look = { value: new THREE.Vector4(K.sway, K.size[1], sea ? 1 : 0, 0) };
  const m = own(new THREE.MeshLambertMaterial({ map: far ? null : mesh.material.map, vertexColors: far, side: THREE.DoubleSide }));
  m.onBeforeCompile = s => {
    s.uniforms.plantTime = clock; s.uniforms.plantLook = look; s.uniforms.plantGlow = { value: glow };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float plantTime; uniform vec4 plantLook;').replace('#include <project_vertex>', PROJECT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float plantGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * plantGlow;');
  };
  m.customProgramCacheKey = () => 'rr-plant-1';
  return [mesh.geometry, m];
}

/* 一群植物：每次依鏡頭位置重排，近的用近看版、遠的用遠看版（range＝0：遠的不畫，由烘好的地景負責），鏡頭後面的不排。
   items：[{ kind, x, y, z, ry, s, sy, rx, rz, gx, gz（跟著坡度斜）, tint: [r, g, b] }] */
export class PlantPool {
  constructor({ parent, own, model, clock, items, range = 0, name = 'Plants' }) {
    const kinds = [...new Set(items.map(i => i.kind))].filter(k => meshOf(model, k)); items = items.filter(i => kinds.includes(i.kind));
    Object.assign(this, { parent, range, name, count: items.length, last: null });
    const n = items.length; this.X = new Float32Array(n); this.Z = new Float32Array(n); this.R = new Float32Array(n); this.B = new Float32Array(n); this.K = new Uint8Array(n); this.M = new Float32Array(n * 16); this.C = new Float32Array(n * 3).fill(1);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
    items.forEach((it, i) => {
      m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.rx || 0, it.ry || 0, it.rz || 0)), s.set(it.s, it.s * (it.sy ?? 1), it.s));
      if (it.gx || it.gz) for (let j = 0; j < 12; j += 4) m.elements[j + 1] += it.gx * m.elements[j] + it.gz * m.elements[j + 2];
      m.toArray(this.M, i * 16); if (it.tint) this.C.set(it.tint, i * 3);
      this.X[i] = it.seat?.x ?? it.x; this.Z[i] = it.seat?.z ?? it.z; this.R[i] = nearRange(it.kind) * (range ? Math.max(1, Math.max(...PLANTS[it.kind].size) * it.s / 11) : 1); this.K[i] = kinds.indexOf(it.kind); this.B[i] = 8 + Math.max(...PLANTS[it.kind].size) * it.s;
    });
    this.slots = kinds.flatMap(k => [plantLook(model, k, own, clock), range ? plantLook(model, k, own, clock, true) : null]).map((look, i) => look && { look, mesh: null, n: 0, cap: 0, name: name + ':' + kinds[i >> 1] + (i % 2 ? 'Far' : '') });
    own({ dispose: () => { for (const o of this.slots) o?.mesh?.dispose(); } });
  }
  /* 畫得下 n 個；不夠就換大一點的 */
  room(o, n) {
    if (o.cap >= n) return;
    const cap = Math.max(16, n * 2), mesh = new THREE.InstancedMesh(...o.look, cap), old = o.mesh; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.name = o.name; mesh.matrixAutoUpdate = false;
    if (old) { mesh.instanceMatrix.array.set(old.instanceMatrix.array); mesh.instanceColor.array.set(old.instanceColor.array); old.removeFromParent(); old.dispose(); }
    this.parent.add(mesh); mesh.updateMatrixWorld(true); o.mesh = mesh; o.cap = cap;
  }
  /* eyes：[{ x, z, dx, dz }]，dx、dz 是鏡頭朝向（水平）；cx、cz（可不寫）是近看範圍的中心 */
  arrange(eyes, detail = 1) {
    const { X, Z, R, B, K, M, C, slots, range } = this, far = range * detail;
    for (const o of slots) if (o) o.n = 0;
    for (let i = 0; i < X.length; i++) {
      let d = Infinity, seen = false;
      for (const e of eyes) { const x = X[i] - e.x, z = Z[i] - e.z, u = X[i] - (e.cx ?? e.x), v = Z[i] - (e.cz ?? e.z); d = Math.min(d, Math.sqrt(u * u + v * v)); if (x * e.dx + z * e.dz > -B[i]) seen = true; }
      if (!seen) continue;
      const near = d < R[i] * detail, o = near ? slots[K[i] * 2] : d < far ? slots[K[i] * 2 + 1] : null; if (!o) continue;
      if (o.n >= o.cap) this.room(o, o.n + 1);
      const a = o.mesh.instanceMatrix.array, c = o.mesh.instanceColor.array; for (let j = 0; j < 16; j++) a[o.n * 16 + j] = M[i * 16 + j]; for (let j = 0; j < 3; j++) c[o.n * 3 + j] = C[i * 3 + j];
      o.n++;
    }
    for (const o of slots) if (o?.mesh) {
      o.mesh.visible = o.n > 0; o.mesh.count = o.n; if (!o.n) continue;
      for (const [b, w] of [[o.mesh.instanceMatrix, 16], [o.mesh.instanceColor, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, o.n * w); b.needsUpdate = true; }
    }
  }
  /* 異次元用：每格呼叫，views 是各畫面；鏡頭移動或轉動夠多才重排。還沒有人進來時維持在入口（從傳送門看得到） */
  follow(views, detail = 1) {
    const eyes = views.filter(v => v.camera && v.riftTrack).map(v => eyeOf(v.camera)), L = this.last;
    if (L && L.length === eyes.length && eyes.every((e, i) => Math.hypot(e.x - L[i].x, e.z - L[i].z) < 3 && e.dx * L[i].dx + e.dz * L[i].dz > .97)) return;
    if (eyes.length) { this.last = eyes; this.arrange(eyes, detail); }
  }
  /* 先排好入口附近的（軌道往 +z 走） */
  begin(p) { this.arrange([{ x: p.x, z: p.z, dx: 0, dz: 1 }]); return this; }
}
const _d = new THREE.Vector3();
export function eyeOf(camera) { camera.getWorldDirection(_d); const l = Math.hypot(_d.x, _d.z) || 1, x = camera.matrixWorld.elements[12], z = camera.matrixWorld.elements[14]; return { x, z, dx: _d.x / l, dz: _d.z / l }; }
