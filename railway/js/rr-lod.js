/* 礦車競速 — 遠處自動換成簡化模型（平板流暢用）
   量測發現鐵軌一公尺就有 764 個三角形，三條軌道加起來佔掉半個畫面的運算量，車站、礦車、農作物也很細，
   但空拍時鏡頭離它們 30～70 公尺，那些細節根本看不到。這裡在讀完模型後自動算一份「合併細碎頂點」的簡化版，
   離鏡頭遠的時候換上，走近再換回原本的模型。不改原版引擎：引擎的 setVisibility 本來就會讀 userData.sceneryLOD。 */
import * as THREE from 'three';
import { splitBatches } from './rr-tune.js?v=rr42';

const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

/* 把靠得很近（同一個 cell 公尺格子）的頂點併成一個，塌掉的三角形丟掉。
   同一格裡法線方向差很多的分開保留，稜角才不會糊掉；貼圖座標、頂點顏色沿用第一個頂點的。 */
export function simplify(geometry, cell, scale = [1, 1, 1], apart = null) {   // apart：這個屬性不同的頂點不可以併（會各自動的部位）
  const src = geometry.attributes, P = src.position, N = src.normal;
  if (!P || !N || geometry.morphAttributes?.position || src.skinIndex) return null;
  const c = scale.map(s => cell / (Math.abs(s) || 1));
  const part = apart && src[apart], cells = new Map(), verts = new Map(), remap = new Uint32Array(P.count), cellOf = new Uint32Array(P.count);
  const sum = [], out = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const ck = `${Math.round(x / c[0])},${Math.round(y / c[1])},${Math.round(z / c[2])}${part ? '|' + part.getX(i) : ''}`;
    let k = cells.get(ck);
    if (k === undefined) { k = sum.length; cells.set(ck, k); sum.push([0, 0, 0, 0]); }
    const s = sum[k]; s[0] += x; s[1] += y; s[2] += z; s[3]++;
    cellOf[i] = k;
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), vk = `${k}|${Math.round(nx)},${Math.round(ny)},${Math.round(nz)}`;
    let v = verts.get(vk);
    if (v === undefined) { v = out.length; verts.set(vk, v); out.push({ first: i, cell: k, n: [0, 0, 0] }); }
    const n = out[v].n; n[0] += nx; n[1] += ny; n[2] += nz;
    remap[i] = v;
  }
  const index = [], count = geometry.index ? geometry.index.count : P.count, at = i => (geometry.index ? geometry.index.getX(i) : i);
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count, materialIndex: 0 }], newGroups = [];
  for (const g of groups) {
    const start = index.length;
    for (let i = g.start; i < Math.min(count, g.start + g.count); i += 3) {
      const a = at(i), b = at(i + 1), d = at(i + 2);
      if (cellOf[a] === cellOf[b] || cellOf[b] === cellOf[d] || cellOf[a] === cellOf[d]) continue;
      index.push(remap[a], remap[b], remap[d]);
    }
    if (index.length > start) newGroups.push({ start, count: index.length - start, materialIndex: g.materialIndex });
  }
  if (index.length < 12) return null;
  const result = new THREE.BufferGeometry(), n = out.length;
  for (const [name, a] of Object.entries(src)) {
    const size = a.itemSize, arr = new Float32Array(n * size), read = ['getX', 'getY', 'getZ', 'getW'];
    for (let v = 0; v < n; v++) for (let j = 0; j < size; j++) arr[v * size + j] = a[read[j]](out[v].first);
    if (name === 'position') for (let v = 0; v < n; v++) { const s = sum[out[v].cell]; for (let j = 0; j < 3; j++) arr[v * 3 + j] = s[j] / s[3]; }
    if (name === 'normal') for (let v = 0; v < n; v++) { const m = out[v].n, l = Math.hypot(...m) || 1; for (let j = 0; j < 3; j++) arr[v * 3 + j] = m[j] / l; }
    result.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  result.setIndex(index);
  if (geometry.groups.length) for (const g of newGroups) result.addGroup(g.start, g.count, g.materialIndex);
  result.computeBoundingBox(); result.computeBoundingSphere();
  return result;
}

/* 鐵軌：把一公尺鐵軌換成「工」字形輪廓拉直的簡單長條（保留原本的材質與貼圖座標） */
function plainRail(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox, w = (max.x - min.x) / 2, cx = (max.x + min.x) / 2, h = max.y - min.y, y0 = min.y;
  const outline = [[w, 0], [w, .12], [w * .28, .3], [w * .28, .66], [w * .62, .78], [w * .62, .94], [w * .4, 1], [-w * .4, 1], [-w * .62, .94], [-w * .62, .78], [-w * .28, .66], [-w * .28, .3], [-w, .12], [-w, 0]];
  const P = geometry.attributes.position, src = geometry.attributes, pos = [], extra = {};
  for (const name of Object.keys(src)) if (!['position', 'normal'].includes(name)) extra[name] = [];
  const nearest = (x, y, z) => { let best = 0, d = Infinity; for (let i = 0; i < P.count; i++) { const e = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (e < d) { d = e; best = i; } } return best; };
  const read = ['getX', 'getY', 'getZ', 'getW'];
  const put = (o, z) => { const x = cx + o[0], y = y0 + o[1] * h; pos.push(x, y, z); const i = nearest(x, y, z); for (const k in extra) for (let j = 0; j < src[k].itemSize; j++) extra[k].push(src[k][read[j]](i)); };
  for (let i = 0; i < outline.length - 1; i++) {   // 底面看不到，不畫
    const a = outline[i], b = outline[i + 1];
    put(a, min.z); put(b, min.z); put(a, max.z); put(a, max.z); put(b, min.z); put(b, max.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k], src[k].itemSize));
  g.computeVertexNormals();
  return g;
}

/* 鋪賽道之前：鐵軌改用簡單長條 */
export function lightRails(world) {
  const original = world.prepareRailMaterial.bind(world), id = 'Environment_Rail_RailSection_1m_001';
  world.prepareRailMaterial = () => {
    original();
    const source = world.partsOverrides.get(id);
    source.parts = source.parts.map(part => { const geometry = plainRail(part.geometry); world.ownedGeometry.push(geometry); for (const m of [part.material].flat()) m.metalness = .35; return { ...part, geometry }; });   // 平面的鐵軌太像鏡子會變黑，金屬感調低
  };
}

/* 鋪好之後：替沒有遠景版的物件補一份。cell＝遠看時可以省略的大小（公尺），near＝多近才用原本的模型 */
const RULES = { station: { cell: .16, near: 38 }, bridge: { cell: .16, near: 45 }, tunnel: { cell: .16, near: 45 }, scenery: { cell: .14, near: 42 }, sleepers: null, fasteners: null };
export function addFarModels(world) {
  const cache = new Map(), owned = new Set(world.ownedGeometry);
  const far = (g, cell, worth = .7) => {
    const key = g.uuid + cell;
    if (!cache.has(key)) {
      let r = triangles(g) > (worth > .9 ? 60 : 160) ? simplify(g, cell) : null;
      if (r && triangles(r) > triangles(g) * worth) { r.dispose(); r = null; }   // 省不到三成就不換
      if (r) world.ownedGeometry.push(r);
      cache.set(key, r);
    }
    return cache.get(key);
  };
  for (const item of world.cullGroups) {
    const rule = RULES[item.kind];
    if (item.kind === 'sleepers') for (const m of item.group.children || []) if (m.userData.sceneryLOD) m.userData.sceneryLOD.switchDistance = Math.min(m.userData.sceneryLOD.switchDistance, 40), midSleeper(m, far);   // 枕木：40 公尺外看不出倒角
    if (item.kind === 'track') for (const m of item.group.children || []) { const l = m.userData.sceneryLOD; if (l && triangles(l.farGeometry) > triangles(l.nearGeometry)) { l.farGeometry = l.nearGeometry; l.farMaterial = l.nearMaterial; } }   // 鐵軌已經換成簡單長條，原版的遠看版反而比較細
    if (!rule || !item.group.children?.length) continue;
    let box = null;
    for (const mesh of item.group.children) {
      if (!mesh.isInstancedMesh || owned.has(mesh.geometry)) continue;   // 貼著地形變形過的那種不換
      if (!mesh.userData.sceneryLOD) {
        const g = far(mesh.geometry, rule.cell) || (far(mesh.geometry, .35) && mesh.geometry);   // 遠看版省不到三成的，至少在很遠時換成最粗的
        if (!g) continue;
        mesh.userData.sceneryLOD = { nearGeometry: mesh.geometry, nearMaterial: mesh.material, farGeometry: g, farMaterial: mesh.material, switchDistance: rule.near, far: false };
      }
      if (!item.bounds) { box ??= new THREE.Box3(); box.union(mesh.boundingBox); }
      /* 更遠（TINY 公尺以外）再換一份更粗的：那時 0.35 公尺不到兩個像素 */
      const l = mesh.userData.sceneryLOD, trunk = /Bark/.test([l.nearMaterial].flat()[0].name);
      if ([l.nearMaterial].flat()[0].alphaTest) continue;   // 樹葉是一片一片的，不能併頂點
      if (trunk && triangles(l.farGeometry) > 700) {   // 引擎的樹：遠看版只減了葉子，樹幹還是原本的五千個三角形
        const g = far(l.nearGeometry, .14); if (g) { l.farGeometry = g; l.farMaterial = l.nearMaterial; l.switchDistance = Math.min(l.switchDistance, 50); }
      }
      const tiny = far(l.nearGeometry, trunk ? .24 : .35);
      if (tiny && triangles(tiny) < triangles(l.farGeometry) * .7) l.tinyGeometry = tiny;
    }
    if (box) item.bounds = box;   // 有外框才會用「最近的一角」算距離
  }
  splitBatches(world);
  world.lodMeshes = []; world.tinyMeshes = [];
  for (const item of world.cullGroups) for (const m of item.group.children || []) { const l = m.userData.sceneryLOD; if (!l) continue; world.lodMeshes.push(l); if (l.tinyGeometry) world.tinyMeshes.push([m, l, item]); }
  for (const l of world.lodMeshes) l.base = l.switchDistance;
}
/* 有「每一隻各自的資料」的模型（觀眾）：簡化時先拿掉那些資料，做好再接回去 */
export function simplifyCrowd(g, cell, apart = null) {
  const plain = new THREE.BufferGeometry(); for (const n in g.attributes) if (!g.attributes[n].isInstancedBufferAttribute) plain.setAttribute(n, g.attributes[n]); plain.setIndex(g.index);
  const r = simplify(plain, cell, [1, 1, 1], apart); if (!r || triangles(r) > triangles(g) * .75) return null;
  for (const n in g.attributes) if (g.attributes[n].isInstancedBufferAttribute) r.setAttribute(n, g.attributes[n]);
  return r;
}
/* 枕木：兩公分的倒角併掉，頂點少一半，近看也一樣 */
function midSleeper(m, far) {
  const l = m.userData.sceneryLOD, g = far(l.nearGeometry, .02, .95); if (!g) return;
  if (m.geometry === l.nearGeometry) m.geometry = g; l.nearGeometry = g;
}
/* 引擎判斷完遠近之後，再把很遠的換成最粗的那份 */
const TINY = 110;
export function farther(world, camera, k = 1) {
  const cx = camera.position.x, cz = camera.position.z, far = TINY * Math.max(.7, Math.min(1.1, k));
  for (const [mesh, l, item] of world.tinyMeshes || []) {
    if (!item.group.visible) continue;
    const now = mesh.geometry === l.tinyGeometry, b = item.bounds;
    const d = b ? Math.hypot(Math.max(b.min.x - cx, 0, cx - b.max.x), Math.max(b.min.z - cz, 0, cz - b.max.z)) : Math.hypot(cx - item.x, cz - item.z) - item.radius;
    const want = l.far && d > far - (now ? 6 : 0);
    if (want !== now) mesh.geometry = want ? l.tinyGeometry : l.far ? l.farGeometry : l.nearGeometry;
  }
}
/* 畫質越低，越早換成簡化版 */
export function setDetail(world, k) {
  if (!world?.lodMeshes || world.detail === k) return;
  world.detail = k;
  for (const l of world.lodMeshes) l.switchDistance = l.base * k;
}

/* 礦車、動物、渦輪：離鏡頭超過 dist 公尺換成簡化版 */
const cartCache = new WeakMap(), S = new THREE.Vector3(), W = new THREE.Vector3();
export function cartDetail(rig, camera, dist) {
  const far = W.setFromMatrixPosition(rig.root.matrixWorld).distanceTo(camera.position) > dist * (rig.farNow ? .92 : 1.08);
  if (rig.farNow === far && rig.farDriver === rig.driver) return;
  rig.farNow = far; rig.farDriver = rig.driver;
  rig.root.updateMatrixWorld(true);
  rig.root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
    const near = o.userData.nearGeometry || o.geometry;
    if (triangles(near) < 300) return;
    if (!cartCache.has(near)) {
      S.setFromMatrixScale(o.matrixWorld);
      const r = simplify(near, .07, S.toArray());
      cartCache.set(near, r && triangles(r) < triangles(near) * .75 ? r : null);
      if (r) near.addEventListener('dispose', () => r.dispose());
    }
    const lite = cartCache.get(near);
    if (!lite) return;
    o.userData.nearGeometry = near;
    o.geometry = far ? lite : near;
  });
}
