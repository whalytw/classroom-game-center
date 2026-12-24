/* 礦車競速 — 繪圖瘦身（平板流暢用，畫面完全不變）
   平板最慢的不是算遊戲，是一件一件把東西交給顯示晶片。這裡省掉兩種白工：
   1. 同一個模型分散在好幾個區塊時，繪圖引擎每畫一塊就要把頂點資料重新接一次（一格多達三百多次）。
      給每一塊自己的「外殼」（頂點資料照樣共用，不多佔記憶體），接一次就記住。
   2. 幾十份內容一模一樣的材質，每換一份就重新設定一次；合併成一份，連續畫的時候不用再設定。 */
import * as THREE from 'three';

/* 共用同一份頂點資料的外殼。釋放時只放掉自己的接線，不能動到別人還在用的資料 */
function shell(g) {
  const s = new THREE.BufferGeometry();
  s.name = g.name; s.index = g.index; s.attributes = g.attributes; s.groups = g.groups; s.drawRange = g.drawRange; s.userData = g.userData;
  s.boundingBox = g.boundingBox; s.boundingSphere = g.boundingSphere;
  s.dispose = () => { s.index = null; s.attributes = {}; THREE.BufferGeometry.prototype.dispose.call(s); };
  return s;
}
export function ownBindings(root, owned, cullGroups = []) {
  const uses = new Map(), meshes = [], grass = new Map(cullGroups.filter(c => c.nearGeometry).map(c => [c.group, c]));
  const slots = o => { const l = o.userData.sceneryLOD, g = grass.get(o); return l ? (l.merged ? ['nearGeometry'] : ['nearGeometry', 'farGeometry', 'tinyGeometry']).filter(k => l[k]).map(k => [l, k]) : g ? [[g, 'nearGeometry'], [g, 'farGeometry']] : [[o, 'geometry']]; };
  root.traverse(o => {
    if (!o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.morphTexture) return;
    meshes.push(o); for (const [at, key] of slots(o)) uses.set(at[key], (uses.get(at[key]) || 0) + 1);
  });
  let n = 0;
  for (const o of meshes) for (const [at, key] of slots(o)) {
    const g = at[key]; if (!g || uses.get(g) < 2) continue;
    const s = shell(g); owned.push(s); n++;
    if (o.geometry === g) o.geometry = s;
    at[key] = s;
  }
  return n;
}

/* 內容相同的材質合併成一份。只動「頂點自己帶顏色、沒有貼圖、沒有客製程式、不發光」的那種：其他的可能之後會個別調整 */
const PLAIN = ['type', 'side', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'depthTest', 'blending', 'flatShading', 'fog', 'toneMapped', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'shadowSide', 'visible', 'wireframe', 'envMapIntensity', 'dithering'];
export function shareMaterials(root) {
  const kept = new Map(), swap = new Map(); let n = 0;
  const pick = m => {
    if (!m?.isMeshStandardMaterial || m.isMeshPhysicalMaterial || !m.vertexColors || m.emissive.getHex() || Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey') || Object.values(m).some(v => v?.isTexture)) return m;
    if (swap.has(m)) return swap.get(m);
    const key = PLAIN.map(k => m[k]).join() + m.color.getHex() + ',' + Math.round(m.roughness * 50) + ',' + Math.round(m.metalness * 50);
    if (!kept.has(key)) kept.set(key, m); else n++;
    swap.set(m, kept.get(key)); return kept.get(key);
  };
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
    const l = o.userData.sceneryLOD; if (l) for (const k of ['nearMaterial', 'farMaterial']) l[k] = Array.isArray(l[k]) ? l[k].map(pick) : pick(l[k]);
  });
  return n;
}

/* 3. 沒有「共用頂點」的模型（每個三角形各帶三個頂點）：把完全相同的頂點併成一個，畫出來一模一樣，頂點運算少一半以上。
   直接改原本的模型，所以同一個模型只會做一次；每一格都會改形狀的（vertices 標成動態）不動 */
export function weld(g) {
  const names = Object.keys(g.attributes).filter(n => !g.attributes[n].isInstancedBufferAttribute), P = g.attributes.position;
  if (g.index || !P || P.count < 12 || Object.keys(g.morphAttributes).length || g.drawRange.start || Number.isFinite(g.drawRange.count)) return 0;
  if (names.some(n => { const a = g.attributes[n]; return a.isInterleavedBufferAttribute || a.count !== P.count || a.usage !== THREE.StaticDrawUsage; })) return 0;
  const n = P.count, bits = names.map(k => { const { array: a } = g.attributes[k], b = a.byteOffset % 4 || a.byteLength % 4 ? null : new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4); return b || Uint32Array.from(a); }), wide = bits.map(b => b.length / n);
  if (wide.some(w => w % 1)) return 0;
  const size = 1 << Math.ceil(Math.log2(n * 2)), table = new Int32Array(size).fill(-1), index = new Uint32Array(n), first = []; let kept = 0;
  const same = (i, j) => { for (let k = 0; k < bits.length; k++) { const w = wide[k], b = bits[k]; for (let q = 0; q < w; q++) if (b[i * w + q] !== b[j * w + q]) return false; } return true; };
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let k = 0; k < bits.length; k++) { const w = wide[k], b = bits[k]; for (let q = 0; q < w; q++) h = Math.imul(h ^ b[i * w + q], 16777619) ^ (h >>> 13); }
    let s = (h ^ h >>> 15) & size - 1; while (table[s] >= 0 && !same(first[table[s]], i)) s = s + 1 & size - 1;
    if (table[s] < 0) { table[s] = kept++; first.push(i); }
    index[i] = table[s];
  }
  if (kept > n * .8) return 0;
  for (const k of names) {
    const a = g.attributes[k], w = a.itemSize, out = new a.array.constructor(kept * w);
    for (let v = 0; v < kept; v++) for (let q = 0; q < w; q++) out[v * w + q] = a.array[first[v] * w + q];
    const b = new a.constructor(out, w, a.normalized); b.name = a.name; g.setAttribute(k, b);
  }
  g.setIndex(new THREE.BufferAttribute(kept > 65535 ? index : Uint16Array.from(index), 1));
  return n - kept;
}
export function weldAll(root) {
  const seen = new Set(); let saved = 0;
  const one = g => { if (g && !seen.has(g)) { seen.add(g); saved += weld(g); } };
  root.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; one(o.geometry); const l = o.userData.sceneryLOD; if (l) { one(l.nearGeometry); one(l.farGeometry); } });
  return saved;
}
/* 透明又雙面的平面：引擎預設分兩次畫、每一格都重算兩次著色設定。平面只看得到一面，一次畫完就好 */
export function singlePass(root, names) {
  root.traverse(o => { if (o.isMesh && names.test(o.name)) for (const m of [o.material].flat()) m.forceSinglePass = true; });
}

/* 4. 一大批很細的東西（花田、麥田）原本只要有一棵在近處，整批都用細的模型。
   依位置切成幾小批，各自依遠近換模型 */
export function splitBatches(world, limit = 24000) {
  const M = new THREE.Matrix4(), C = new THREE.Color(), size = g => (g.index ? g.index.count : g.attributes.position.count) / 3; let made = 0;
  for (const item of [...world.cullGroups]) {
    if (item.kind !== 'scenery' || !item.bounds) continue;
    const parts = item.group.children, n = parts[0]?.count, tris = parts.reduce((t, m) => t + size(m.userData.sceneryLOD?.nearGeometry || m.geometry), 0), pieces = Math.min(6, Math.floor(n / 4), Math.ceil(n * tris / limit));
    if (pieces < 2 || parts.some(m => !m.isInstancedMesh || m.count !== n || !m.userData.sceneryLOD || m.customDepthMaterial || Object.values(m.geometry.attributes).some(a => a.isInstancedBufferAttribute))) continue;
    const b = item.bounds, axis = b.max.x - b.min.x > b.max.z - b.min.z ? 12 : 14, order = Array.from({ length: n }, (_, i) => i), at = parts[0].instanceMatrix.array; order.sort((i, j) => at[i * 16 + axis] - at[j * 16 + axis]);
    for (let k = 0; k < pieces; k++) {
      const list = order.slice(Math.round(k * n / pieces), Math.round((k + 1) * n / pieces)), group = new THREE.Group(), box = new THREE.Box3(); group.name = item.group.name + '/' + k;
      for (const m of parts) {
        const o = new THREE.InstancedMesh(m.geometry, m.material, list.length); o.name = m.name; o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.renderOrder = m.renderOrder;
        list.forEach((i, j) => { m.getMatrixAt(i, M); o.setMatrixAt(j, M); if (m.instanceColor) { m.getColorAt(i, C); o.setColorAt(j, C); } });
        o.userData = { ...m.userData, sceneryLOD: { ...m.userData.sceneryLOD } }; o.computeBoundingSphere(); o.computeBoundingBox(); box.union(o.boundingBox); group.add(o);
      }
      const c = box.getCenter(new THREE.Vector3()), r = Math.hypot(box.max.x - c.x, box.max.z - c.z);
      item.group.parent.add(group); world.cullGroups.push({ ...item, group, bounds: box, x: c.x, z: c.z, radius: r }); made++;
    }
    item.group.removeFromParent(); for (const m of parts) m.dispose(); world.cullGroups.splice(world.cullGroups.indexOf(item), 1);
  }
  return made;
}

/* 5. 異次元：三條軌道在同一段的枕木是同一種模型，合成一批畫（一格少畫十幾次） */
export function mergeTies(rift) {
  const rows = new Map(); let n = 0;
  for (const c of rift.chunks || []) { const m = c.group.children.find(o => o.isInstancedMesh); if (!m) continue; const k = Math.round(c.centre / 4); if (!rows.has(k)) rows.set(k, []); rows.get(k).push({ m, group: c.group }); }
  for (const list of rows.values()) {
    const a = list[0].m; if (list.length < 2 || list.some(({ m }) => m.geometry !== a.geometry || m.material !== a.material || !m.instanceColor !== !a.instanceColor)) continue;
    const all = rift.own(new THREE.InstancedMesh(a.geometry, a.material, list.reduce((t, e) => t + e.m.count, 0))); let at = 0; all.name = a.name; all.castShadow = a.castShadow; all.receiveShadow = a.receiveShadow;
    if (a.instanceColor) all.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(all.count * 3), 3);
    for (const { m } of list) { all.instanceMatrix.array.set(m.instanceMatrix.array.subarray(0, m.count * 16), at * 16); if (m.instanceColor) all.instanceColor.array.set(m.instanceColor.array.subarray(0, m.count * 3), at * 3); at += m.count; m.removeFromParent(); }
    all.computeBoundingSphere(); list[0].group.add(all); n += list.length - 1;
  }
  return n;
}
