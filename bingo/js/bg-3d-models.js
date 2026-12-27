/* 賓果連線 — 3D 角色模型（Quaternius CC0、Grab3D CC0 動物、恐龍、人物、植物與場景、Meshy 母雞、藍鯨、鬥牛士與布幔、本專案自製的紅龍與景物，見 assets/models/CREDITS.md）
   - preloadModels()：頁面開啟後在背景載入全部模型（約 12 MB，一次一個；恐龍排最後），開獎時直接用
   - loadFor(id, v)：人物與新動畫的景物只在「播到那支動畫」時才載入（對照表 NEEDS）；每輪一開始就知道下一支是什麼，選號與答題時先載好
   - makeActor(name, opts)：複製一隻（含骨架），自動置中、腳踩 y=0、面向 +z、縮放到指定高度或長度
   - actor.pose(clip, t)：用「時間」直接指定動作畫格（不累加 delta），全班每台裝置畫面一致
   - 模型還沒載好或載入失敗時 makeActor 回傳 null，各場景改用原本程式產生的動物 */
import { THREE } from './bg-3d.js?v=bg32';
import { GLTFLoader } from '../../railway/vendor/GLTFLoader.js';
import { addSway, swayOf } from './bg-sway.js?v=bg32';
import { feetOf } from './bg-impact.js?v=bg32';

// 恐龍（Grab3D）放在最後：檔案較大，等其他動物都載好再載
export const MODEL_NAMES = ['hen', 'duck', 'tabby', 'blackbull', 'holstein', 'alien', 'bunny', 'puppy', 'kitten', 'hamster', 'redpanda', 'penguin', 'clownfish', 'clownschool', 'bluewhale', 'panda', 'matador', 'muleta', 'grex', 'spino', 'stego', 'trice', 'brachio', 'raptor', 'ptero', 'digsite'];
/* 播到才載入的模型：動畫 → 三種演出各需要哪些。場景用到新模型時，這裡要跟著加 */
const each3 = l => [l, l, l];
/* 植物：18 種放在同一個檔 plants.glb、共用一張貼圖（只下載一次）。這裡是「名稱 → 檔案裡的物件」，用法和其他模型一樣 */
export const PLANTS = { sakura: 'Sakura', spookytree: 'SpookyTree', braincoral: 'BrainCoral', pinkcoral: 'PinkCoral', fancoral: 'FanCoral', tablecoral: 'TableCoral', monstera: 'Monstera', appletree: 'AppleTree', sunflower: 'Sunflower', pumpkins: 'Pumpkins', corn: 'Corn', willow: 'Willow', magictree: 'MagicTree', crystals: 'Crystals', toadstool: 'Toadstool', xmastree: 'XmasTree', poinsettia: 'Poinsettia', cactus: 'Cactus' };
const REEF = ['braincoral', 'pinkcoral', 'fancoral', 'tablecoral'];
export const NEEDS = {
  slot: [[], ['dj'], []], balls: [[], [], ['astronaut']], gacha: [[], ['child', 'appletree'], ['tabbycat']], dice: [[], [], ['king']], scratch: [[], ['pirate', 'parrot', 'rowboat'], ['child']],
  stick: [[], ['grandpa'], ['lady', 'child', 'grandpa']], octopus: [[...REEF, 'kraken'], [...REEF, 'kraken'], [...REEF, 'kraken']], cat: [['tabbycat', 'monstera'], ['goat', 'monstera'], ['monstera']], bull: [[], [], ['farmer', 'cactus']],
  pizza: [['chef'], ['chefw'], []], sword: [['samurai'], ['ninja'], ['kunoichi', 'sakura']], dive: [['swimm'], ['swimw'], []],
  ufo: each3(['greyalien', 'farmer', 'corn']), hen: each3(['farmerw', 'appletree', 'sunflower', 'pumpkins']), rocket: [['astronaut'], ['astronaut'], ['astronaut', 'greyalien']], dinopark: [[], ['explorer'], []],
  magic: [['wizard'], ['wizard'], ['inventor']], dinoegg: [[], [], ['raptorrig']], claw: [[], [...REEF, 'fisherman'], []], whale: [['fisherman', 'rowboat'], ['fisherman', 'rowboat'], [...REEF]], firework: [['child', 'lady', 'grandpa', 'willow'], ['snowkid', 'cedar', 'townhouse'], ['child', 'lady', 'grandpa']],
  santa: [['santa', 'toymaker', 'elf', 'elfgirl', 'xmastree', 'poinsettia'], ['santa', 'reindeer', 'townhouse', 'cedar', 'snowkid'], ['santa', 'elf', 'elfgirl', 'cedar', 'townhouse', 'snowkid']],
  pirate: [['pirate', 'parrot'], ['pirate', 'kraken', 'parrot'], ['mimic', 'skeleton', 'pirate']],
  kingdom: [['wizard', 'babydragon', 'magictree', 'crystals'], ['witch', 'witchhouse', 'spookytree', 'toadstool'], ['knight', 'king', 'inferno']]
};
export const LAZY_NAMES = [...new Set(Object.values(NEEDS).flat(2))];
const BASE = new URL('../assets/models/', import.meta.url);
const cache = new Map();     // name → { scene, clips: Map(短名→clip) } 或 null（失敗）
let allPromise = null;

/* 平滑法線：這些 CC0 模型原本每一面各自打光，近看有明顯稜面。把同一個位置、夾角小於 angle 的面平均起來，真正的稜角保留 */
const FACETED = new Set(['alien', 'bunny', 'panda']);
function smoothNormals(geo, angle = 58) {
  const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count, at = i => (idx ? idx.getX(i) : i), cosA = Math.cos(angle * Math.PI / 180);
  geo.computeBoundingBox(); const q = 1e5 / (geo.boundingBox.getSize(new THREE.Vector3()).length() || 1), key = i => Math.round(p.getX(i) * q) + ',' + Math.round(p.getY(i) * q) + ',' + Math.round(p.getZ(i) * q);
  const at3 = new Map(), own = Array.from({ length: p.count }, () => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    const v = [at(i), at(i + 1), at(i + 2)]; a.fromBufferAttribute(p, v[0]); b.fromBufferAttribute(p, v[1]); c.fromBufferAttribute(p, v[2]);
    const f = b.clone().sub(a).cross(c.clone().sub(a)); if (f.lengthSq() === 0) continue;
    const face = { f, u: f.clone().normalize() };
    for (const k of v) { own[k].add(f); const s = key(k); if (!at3.has(s)) at3.set(s, []); at3.get(s).push(face); }
  }
  const N = new Float32Array(p.count * 3), sum = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const o = own[i].normalize(); sum.set(0, 0, 0); for (const x of at3.get(key(i)) || []) if (x.u.dot(o) > cosA) sum.add(x.f); (sum.lengthSq() ? sum : o).normalize(); const w = sum.lengthSq() ? sum : o; N.set([w.x, w.y, w.z], i * 3); }
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}

/* 補裂口：暴龍的皮沿貼圖接縫分成很多片，兩側頂點的骨頭權重不同，一動就被扯開。
   把半徑 rel（佔全長比例）內的頂點權重依距離平均、重複 n 次，相鄰的兩片就會一起動 */
const TORN = { grex: [0.022, 3] };
export function sealSkin(geo, rel, n) {
  const p = geo.attributes.position, N = p.count, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight; geo.computeBoundingBox();
  const r = geo.boundingBox.getSize(new THREE.Vector3()).length() * rel, grid = new Map(), cell = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791, g = i => [Math.floor(p.getX(i) / r), Math.floor(p.getY(i) / r), Math.floor(p.getZ(i) / r)];
  for (let i = 0; i < N; i++) { const k = cell(...g(i)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  const near = [], bones = 1 + Math.max(...si.array);
  for (let i = 0; i < N; i++) {
    const [a, b, c] = g(i), l = new Map(), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) for (const j of grid.get(cell(a + u, b + v, c + w)) || []) { const d = Math.hypot(p.getX(j) - x, p.getY(j) - y, p.getZ(j) - z) / r; if (d < 1) l.set(j, (1 - d * d) ** 2); }
    near.push([...l]);
  }
  let W = new Float32Array(N * bones); for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) W[i * bones + si.getComponent(i, c)] += sw.getComponent(i, c);
  for (let q = 0; q < n; q++) { const T = new Float32Array(N * bones); for (let i = 0; i < N; i++) { let sum = 0; for (const [j, k] of near[i]) { sum += k; for (let b = 0; b < bones; b++) T[i * bones + b] += W[j * bones + b] * k; } for (let b = 0; b < bones; b++) T[i * bones + b] /= sum; } W = T; }
  const I = new Uint16Array(N * 4), O = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const top = Array.from({ length: bones }, (_, b) => [W[i * bones + b], b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = top.reduce((a, t) => a + t[0], 0) || 1; top.forEach(([w, b], c) => { I[i * 4 + c] = b; O[i * 4 + c] = w / sum; }); }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(O, 4));
}

let garden = null;   // plants.glb（18 種植物共用）
function load(name) {
  if (cache.has(name)) return Promise.resolve(cache.get(name));
  const loader = new GLTFLoader();
  if (PLANTS[name]) return (garden ??= loader.loadAsync(new URL('plants.glb?v=bg32', BASE).href)).then(g => {
    const scene = g.scene.getObjectByName(PLANTS[name]); scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.side = THREE.DoubleSide; } });
    const rec = { scene, clips: new Map(), total: 0 }; cache.set(name, rec); return rec;
  }).catch(e => { garden = null; console.warn('植物模型載入失敗，改用程式產生的版本：', name, e); cache.set(name, null); return null; });
  return loader.loadAsync(new URL(name + '.glb?v=bg32', BASE).href).then(g => {
    const clips = new Map();
    for (const c of g.animations) { const short = c.name.replace(/^.*\|/, ''); if (!clips.has(short)) clips.set(short, c); }
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; if (TORN[name] && o.isSkinnedMesh) sealSkin(o.geometry, ...TORN[name]); if (FACETED.has(name)) { smoothNormals(o.geometry); for (const m of [].concat(o.material)) m.flatShading = false; } } });
    try { addSway(name, g.scene); } catch (e) { console.warn('衣襬與頭髮的擺動沒有加上：', name, e); }
    const rec = { scene: g.scene, clips, total: g.animations.length };
    cache.set(name, rec); return rec;
  }).catch(e => { console.warn('動物模型載入失敗，改用程式產生的版本：', name, e); cache.set(name, null); return null; });
}

/* 載入一個模型（同一個只下載一次；失敗回傳 null）。角色圖鑑點到哪個就先載哪個 */
const jobs = new Map();
export function loadModel(name) { if (!jobs.has(name)) jobs.set(name, load(name)); return jobs.get(name); }
/* 載入某支動畫某種演出需要的人物與景物；網路斷過、上次沒載到的會再試一次 */
export function loadFor(id, v) {
  return Promise.all((NEEDS[id]?.[v] || []).map(n => { if (cache.get(n) === null) { cache.delete(n); jobs.delete(n); } return loadModel(n); }));
}

/* 背景載入全部（一次一個，不和開獎畫面搶頻寬太兇） */
export function preloadModels() {
  if (!allPromise) allPromise = MODEL_NAMES.reduce((p, n) => p.then(() => loadModel(n)), Promise.resolve()).then(() => modelsReady());
  return allPromise;
}
export const modelsReady = () => MODEL_NAMES.every(n => cache.has(n));
export const hasModel = name => !!cache.get(name);

/* 複製含骨架的模型（等同 three.js SkeletonUtils.clone） */
function cloneSkinned(src) {
  const clone = src.clone(true), s2c = new Map(), c2s = new Map();
  (function walk(a, b) { s2c.set(a, b); c2s.set(b, a); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]); })(src, clone);
  clone.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sm = c2s.get(o);
    o.skeleton = sm.skeleton.clone();
    o.bindMatrix.copy(sm.bindMatrix);
    o.skeleton.bones = sm.skeleton.bones.map(b => s2c.get(b));
    o.bind(o.skeleton, o.bindMatrix);
  });
  return clone;
}

/* 沒有骨架的小動物（opts.pet）：動作用程式做，整隻呼吸、蹦跳、壓扁、歪頭。
   u＝這個動作演到幾分之幾（0～1）；回傳 [離地高度（佔身高）, 高度倍率, 左右傾斜, 轉身, 前後傾] */
const TAU = Math.PI * 2, hump = u => Math.sin(Math.PI * u), hopAt = u => {   // 蹲下 → 跳起 → 落地壓扁
  if (u < .2) return [0, 1 - .16 * hump(u / .2 * .5), 0, 0, 0];
  if (u < .75) { const v = (u - .2) / .55; return [.45 * 4 * v * (1 - v), 1 + .1 * hump(v) - .16 * Math.max(0, 1 - v * 6), 0, 0, -.16 * Math.cos(Math.PI * v)]; }
  const v = (u - .75) / .25; return [0, 1 - .2 * hump(v) * (1 - v * .5), 0, 0, 0];
};
const PET_CLIPS = {
  Idle: [2.4, u => [0, 1 + .022 * Math.sin(u * TAU), .03 * Math.sin(u * TAU), .1 * Math.sin(u * TAU), 0]],
  Jump: [.9, hopAt], Jump_Idle: [.6, u => [.1 * hump(u), 1 + .07 * Math.cos(u * TAU), .06 * Math.sin(u * TAU), 0, -.06]],
  Yes: [1, u => { const v = u * 2 % 1; return [.16 * hump(v), 1 + .1 * (hump(v) - .5), 0, 0, .1 * Math.sin(u * TAU * 2)]; }],
  Wave: [1.6, u => { const v = u * 4 % 1; return [.2 * hump(v), 1 + .12 * (hump(v) - .5), .14 * Math.sin(u * TAU * 2), .35 * Math.sin(u * TAU), 0]; }],
  Duck: [1.1, u => { const d = Math.min(1, u * 5) * (1 - Math.max(0, u - .8) * 5); return [0, 1 - .28 * d, .02 * d * Math.sin(u * 60), 0, .1 * d]; }],
  Walk: [.8, u => { const v = u * 2 % 1; return [.12 * hump(v), 1 + .06 * (hump(v) - .5), .07 * Math.sin(u * TAU), 0, 0]; }]
};
function petMotion(A, holder, tall) {
  A.clips = Object.keys(PET_CLIPS); A.dur = c => PET_CLIPS[c]?.[0] || 1;
  A.blend = list => {
    const s = [0, 0, 0, 0, 0]; let sum = 0;
    for (const [c, t, w, loop = true] of list) { const p = PET_CLIPS[c]; if (!p || w <= 0) continue; const u = t / p[0], r = p[1](loop ? ((u % 1) + 1) % 1 : Math.min(Math.max(u, 0), 1)); r.forEach((v, i) => { s[i] += v * w; }); sum += w; }
    if (!sum) return A;
    const [up, high, roll, turn, tip] = s.map(v => v / sum), wide = 1 / Math.sqrt(high);   // 壓扁時變胖，體積看起來不變
    holder.position.y = up * tall; holder.scale.set(wide, high, wide); holder.rotation.set(tip, turn, roll);
    return A;
  };
}

/* 在場景裡種一棵：高 height 公尺，放在 (x, y, z)，轉 ry。回傳 root；模型沒載到回傳 null（呼叫的地方改用程式產生的） */
export function plant(S, name, height, x, y, z, ry = 0) {
  const A = makeActor(name, { height }); if (!A) return null;
  A.root.position.set(x, y, z); A.root.rotation.y = ry; S.add(A.root); return A.root;
}
const _box = new THREE.Box3(), _v = new THREE.Vector3();
/* opts：height（目標身高）或 length（目標身長，取 x/z 較長邊）、yaw（模型本身朝向修正）、
   tint：{ 材質名: 顏色或 'hide' }（會複製該材質，不影響別隻；'hide' 把那部分藏起來）、rest：量尺寸時用的動作（預設 Idle）
   pet：true＝沒有骨架的小動物，動作用上面的 PET_CLIPS
   origin：true＝不要重新置中，保留模型自己的原點（手上拿的東西、要繞身體轉的人）；scale：直接指定倍率 */
export function makeActor(name, opts = {}) {
  const rec = cache.get(name);
  if (!rec) return null;
  const model = cloneSkinned(rec.scene);
  if (opts.tint) model.traverse(o => {
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const out = ms.map(m => { const c = opts.tint[m.name]; if (!c) return m; const m2 = m.clone(); if (c === 'hide') m2.visible = false; else m2.color = new THREE.Color(c); return m2; });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  model.traverse(o => { o.userData.keepRes = true; });
  const yawFix = new THREE.Group(), holder = new THREE.Group(); holder.add(model); yawFix.add(holder);
  const root = new THREE.Group(); root.add(yawFix);
  const mixer = new THREE.AnimationMixer(model), actions = new Map();
  const act = clip => {
    if (!actions.has(clip)) {
      const c = rec.clips.get(clip); if (!c) return null;
      const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); actions.set(clip, a);
    }
    return actions.get(clip);
  };
  const clipNames = [...rec.clips.keys()];
  const A = {
    root, model, clips: clipNames,
    dur: clip => rec.clips.get(clip)?.duration || 1,
    /* 單一動作；loop=false 時停在最後一格 */
    pose(clip, t, loop = true) { return A.blend([[clip, t, 1, loop]]); },
    /* 多個動作加權混合：[[clip, t, weight, loop], ...] */
    blend(list) {
      actions.forEach(a => a.setEffectiveWeight(0));
      for (const [clip, t, w, loop = true] of list) {
        const a = act(clip); if (!a || w <= 0) continue;
        const d = a.getClip().duration;
        a.time = loop ? ((t % d) + d) % d : Math.min(Math.max(t, 0), d - 1e-4);
        a.setEffectiveWeight(w);
      }
      mixer.update(0);
      return A;
    },
  };
  // 依靜止姿勢量大小：置中、腳踩地、縮放到目標尺寸
  A.pose(opts.rest || (rec.clips.has('Idle') ? 'Idle' : clipNames[0]), opts.restT || 0);
  root.updateMatrixWorld(true);
  _box.makeEmpty(); model.traverse(o => { if (o.isMesh) { o.computeBoundingBox?.(); _box.union(o.isSkinnedMesh ? o.boundingBox.clone().applyMatrix4(o.matrixWorld) : new THREE.Box3().setFromObject(o)); } });
  const size = _box.getSize(_v), sc = opts.height ? opts.height / size.y : opts.length ? opts.length / Math.max(size.x, size.z) : opts.scale || 1;
  const c = _box.getCenter(new THREE.Vector3());
  if (!opts.origin) model.position.set(-c.x, -_box.min.y, -c.z);
  yawFix.scale.setScalar(sc); yawFix.rotation.y = opts.yaw || 0;
  A.size = size.clone().multiplyScalar(sc);
  A.sway = root.userData.sway = swayOf(root);   // 頭髮、衣襬的擺動器（沒有就是 null）
  root.userData.feet = feetOf(root, model, name, A.size);   // 腳骨：著地時發出腳步聲
  if (opts.pet && !clipNames.length) { petMotion(A, holder, size.y); A.pose('Idle', 0); }
  return A;
}

/* 把模型某個動作畫格「烤」成不含骨架的靜態網格（給 InstancedMesh 大量複製用，例如魚群）
   回傳 [{ geometry, material, name }]，座標已置中、縮放、套好 yaw；結果會快取共用 */
const bakeCache = new Map();
export function bakeParts(name, opts = {}) {
  const key = name + JSON.stringify(opts);
  if (bakeCache.has(key)) return bakeCache.get(key);
  const A = makeActor(name, opts);
  if (!A) return null;
  if (opts.clip) A.pose(opts.clip, opts.t || 0);
  A.root.updateMatrixWorld(true);
  const parts = [], v = new THREE.Vector3(), inv = new THREE.Matrix4().copy(A.root.matrixWorld).invert(), nm = new THREE.Matrix3();
  A.root.traverse(o => {
    if (!o.isMesh) return;
    const src = o.geometry, pos = src.attributes.position, nor = src.attributes.normal;
    const g = new THREE.BufferGeometry(), P = new Float32Array(pos.count * 3);
    const toRoot = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(toRoot); P.set([v.x, v.y, v.z], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv);
    if (src.index) g.setIndex(src.index);
    g.computeVertexNormals();
    for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.userData.keepRes = true;
    parts.push({ geometry: g, material: o.material, name: [].concat(o.material)[0]?.name || '' });
  });
  bakeCache.set(key, parts);
  return parts;
}

/* 依序找第一個存在的動作名稱（不同模型的動作名稱不一樣），都沒有就站著；連 Idle 都沒有才用第一個（不挑「倒下」） */
export const clipOf = (A, ...names) => [...names, 'Idle'].find(n => A.clips.includes(n)) || A.clips.find(n => !/Death/.test(n)) || A.clips[0];
