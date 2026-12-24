/* 礦車競速 — 遠景合併（平板流暢用，看起來不變）
   零散的石頭、房子、樹，每一種在每一塊地各畫一次，一格畫面要下一百多次繪圖指令，但大多在四、五十公尺以外。
   這裡把同一塊地、同一種材質的「遠看版」先排進同一個大模型，遠的一次畫完；
   離鏡頭近的仍用原本的模型單獨畫。引擎決定誰遠誰近，這裡只負責挑出要畫的那些三角形。 */
import * as THREE from 'three';

const CELL = 224;
/* 只留用得到的頂點（引擎的遠看樹葉有一半以上是沒用到的） */
function compact(g) {
  const src = g.index?.array, count = src ? src.length : g.attributes.position.count, map = new Map(), index = new Uint32Array(count), used = [];
  for (let i = 0; i < count; i++) { const k = src ? src[i] : i; let v = map.get(k); if (v === undefined) { v = used.length; map.set(k, v); used.push(k); } index[i] = v; }
  return { index, used };
}
class FarBatch {
  constructor(list, material) {
    this.members = list; this.variants = new Map(); this.last = '';
    let n = 0; const shape = new Map(), of = g => { if (!shape.has(g)) shape.set(g, compact(g)); return shape.get(g); };
    for (const e of list) for (const g of e.levels) n += of(g).used.length * e.mesh.count;
    const tinted = material.vertexColors, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = tinted ? new Uint16Array(n * 4) : null, uv = tinted ? null : new Float32Array(n * 2);
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), box = new THREE.Box3(); let at = 0;
    for (const e of list) {
      e.index = [];
      for (const g of e.levels) {
        const { index, used } = of(g), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, size = index.length, out = new Uint32Array(size * e.mesh.count);
        for (let k = 0; k < e.mesh.count; k++) {
          e.mesh.getMatrixAt(k, m); m.premultiply(e.mesh.matrixWorld); nm.getNormalMatrix(m);
          for (let i = 0; i < size; i++) out[k * size + i] = index[i] + at;
          for (const i of used) {
            v.fromBufferAttribute(P, i).applyMatrix4(m); box.expandByPoint(v); pos[at * 3] = v.x; pos[at * 3 + 1] = v.y; pos[at * 3 + 2] = v.z;
            v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[at * 4] = Math.round(v.x * 127); nor[at * 4 + 1] = Math.round(v.y * 127); nor[at * 4 + 2] = Math.round(v.z * 127);
            if (col) { col[at * 4] = C.getX(i) * 65535; col[at * 4 + 1] = C.getY(i) * 65535; col[at * 4 + 2] = C.getZ(i) * 65535; col[at * 4 + 3] = 65535; }
            else { uv[at * 2] = U.getX(i); uv[at * 2 + 1] = U.getY(i); }
            at++;
          }
        }
        e.index.push(out);
      }
    }
    this.attributes = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true) }; this.small = n <= 65535;
    if (col) this.attributes.color = new THREE.BufferAttribute(col, 4, true); else this.attributes.uv = new THREE.BufferAttribute(uv, 2);
    this.box = box; this.sphere = box.getBoundingSphere(new THREE.Sphere()); this.vertices = n;
    this.mesh = new THREE.Mesh(this.shape(''), material); this.mesh.name = 'FarScenery'; this.mesh.visible = false; this.mesh.castShadow = list[0].mesh.castShadow; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
    this.variants.set('', this.mesh.geometry);   // 第一份空的也要記著，換地圖時才會一起釋放
  }
  shape(key) {
    const g = new THREE.BufferGeometry(); let n = 0; const lists = [];
    for (let i = 0; i < key.length; i++) if (key[i] !== '0') { const e = this.members[i], a = e.index[key[i] - 1] || e.index[0]; lists.push(a); n += a.length; }
    const index = this.small ? new Uint16Array(n) : new Uint32Array(n); let at = 0; for (const a of lists) { index.set(a, at); at += a.length; }
    for (const k in this.attributes) g.setAttribute(k, this.attributes[k]);
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingBox = this.box; g.boundingSphere = this.sphere; return g;
  }
  /* 依引擎剛算好的遠近，換上對應的那一組三角形；最近用過的幾組留著（分割畫面每格有好幾個鏡頭） */
  update(keep) {
    let key = '', any = false;
    for (const e of this.members) {
      const l = e.lod, far = e.group.visible && (!l || l.far); e.mesh.visible = !far; any ||= far;
      key += far ? (l?.tinyGeometry && e.mesh.geometry === l.tinyGeometry ? 2 : 1) : 0;
    }
    this.mesh.visible = any; if (!any || key === this.last) return;
    let g = this.variants.get(key); if (g) this.variants.delete(key); else g = this.shape(key);
    this.variants.set(key, g); this.last = key; this.mesh.geometry = g;
    if (this.variants.size > keep) { const [old, o] = this.variants.entries().next().value; this.variants.delete(old); this.free(o); }
  }
  /* 頂點資料是共用的，丟掉一組時只放掉它自己的索引 */
  free(g) { g.attributes = {}; g.dispose(); }
  dispose() { const all = [...this.variants.values()], last = all.pop(); for (const g of all) this.free(g); last?.dispose(); this.variants.clear(); this.members = []; }
}

export async function mergeFar(world, pause = null) {
  const bins = new Map(), plain = new Map(), made = world.farBatches = [];
  /* 遠看用的材質：和原本同一份貼圖與顏色，只拿掉看不出來的凹凸貼圖 */
  const look = m => { if (!m.normalMap) return m; if (!plain.has(m)) { const c = m.clone(); c.normalMap = null; world.ownedMaterials.push(c); plain.set(m, c); } return plain.get(m); };
  for (const item of world.cullGroups) {
    if (item.kind !== 'scenery') continue;
    for (const mesh of item.group.children) {
      const l = mesh.userData.sceneryLOD, g = l ? l.farGeometry : mesh.geometry, m = l ? l.farMaterial : mesh.material;
      if (!mesh.isInstancedMesh || !mesh.count || mesh.instanceColor || mesh.customDepthMaterial || Array.isArray(m) || m.transparent || Object.hasOwn(m, 'onBeforeCompile') || m.userData.live) continue;
      const need = m.vertexColors ? 'color' : 'uv', levels = l?.tinyGeometry ? [g, l.tinyGeometry] : [g]; if (levels.some(x => !x.attributes.normal || !x.attributes[need] || x.groups.length > 1)) continue;
      const key = Math.floor(item.x / CELL) + ',' + Math.floor(item.z / CELL) + '|' + m.uuid + (mesh.castShadow ? '|s' : ''); if (!bins.has(key)) bins.set(key, { material: look(m), list: [] });
      bins.get(key).list.push({ mesh, group: item.group, lod: l, levels });
    }
  }
  let k = 0;
  for (const { material, list } of bins.values()) {
    if (list.length < 2) continue;
    for (const e of list) e.mesh.updateWorldMatrix(true, false);
    const b = new FarBatch(list, material); world.group.add(b.mesh); world.ownedGeometry.push(b); made.push(b); for (const e of list) if (e.lod) e.lod.merged = true;
    if (pause && ++k % 4 === 0) { await pause(); if (world.disposed) return; }
  }
  world.farViews = 1;
  const see = world.setVisibility.bind(world);
  world.setVisibility = (...a) => { see(...a); world.afterVisibility?.(...a); const keep = 2 + world.farViews * 2; for (const b of made) b.update(keep); };
}
