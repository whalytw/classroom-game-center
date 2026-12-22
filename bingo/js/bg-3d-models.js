/* 賓果連線 — 3D 動物模型（Quaternius CC0、Grab3D CC0 恐龍、Meshy 母雞與藍鯨，見 assets/models/CREDITS.md）
   - preloadModels()：頁面開啟後在背景載入全部模型（約 9.2 MB，一次一個；恐龍排最後），開獎時直接用
   - makeActor(name, opts)：複製一隻（含骨架），自動置中、腳踩 y=0、面向 +z、縮放到指定高度或長度
   - actor.pose(clip, t)：用「時間」直接指定動作畫格（不累加 delta），全班每台裝置畫面一致
   - 模型還沒載好或載入失敗時 makeActor 回傳 null，各場景改用原本程式產生的動物 */
import { THREE } from './bg-3d.js?v=bg14';
import { GLTFLoader } from '../../railway/vendor/GLTFLoader.js';

// 恐龍（Grab3D）放在最後：檔案較大，等其他動物都載好再載
export const MODEL_NAMES = ['hen', 'chicken', 'cat', 'bull', 'dino', 'trex', 'cow', 'alien', 'bunny', 'bluewhale', 'panda', 'fish', 'grex', 'spino', 'stego', 'trice', 'brachio', 'raptor', 'ptero', 'digsite'];
const BASE = new URL('../assets/models/', import.meta.url);
const cache = new Map();     // name → { scene, clips: Map(短名→clip) } 或 null（失敗）
let allPromise = null;

function load(name) {
  if (cache.has(name)) return Promise.resolve(cache.get(name));
  const loader = new GLTFLoader();
  return loader.loadAsync(new URL(name + '.glb?v=bg14', BASE).href).then(g => {
    const clips = new Map();
    for (const c of g.animations) { const short = c.name.replace(/^.*\|/, ''); if (!clips.has(short)) clips.set(short, c); }
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false; } });
    const rec = { scene: g.scene, clips, total: g.animations.length };
    cache.set(name, rec); return rec;
  }).catch(e => { console.warn('動物模型載入失敗，改用程式產生的版本：', name, e); cache.set(name, null); return null; });
}

/* 載入一個模型（同一個只下載一次；失敗回傳 null）。角色圖鑑點到哪個就先載哪個 */
const jobs = new Map();
export function loadModel(name) { if (!jobs.has(name)) jobs.set(name, load(name)); return jobs.get(name); }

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

const _box = new THREE.Box3(), _v = new THREE.Vector3();
/* opts：height（目標身高）或 length（目標身長，取 x/z 較長邊）、yaw（模型本身朝向修正）、
   tint：{ 材質名: 顏色或 'hide' }（會複製該材質，不影響別隻；'hide' 把那部分藏起來）、rest：量尺寸時用的動作（預設 Idle） */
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
  const yawFix = new THREE.Group(); yawFix.add(model);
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
  const size = _box.getSize(_v), sc = opts.height ? opts.height / size.y : opts.length ? opts.length / Math.max(size.x, size.z) : 1;
  const c = _box.getCenter(new THREE.Vector3());
  model.position.set(-c.x, -_box.min.y, -c.z);
  yawFix.scale.setScalar(sc); yawFix.rotation.y = opts.yaw || 0;
  A.size = size.clone().multiplyScalar(sc);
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
