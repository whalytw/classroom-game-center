/* 礦車競速 — 地面快取
   長賽道的地面（地形高度、顏色、草地分布）要算很久（10 公里約 15 秒，平板更久），但同一組地圖設定算出來永遠一樣。
   所以第一次算完就存進這台機器的 IndexedDB，下次同一張地圖（重新整理、下一節課、老師改回原設定）直接讀出來。
   只存每個頂點的高度、法線、草量、顏色（約 4 MB 一張圖），x、z 位置與三角形照原版公式重算；最多留 6 張圖。 */
import * as THREE from 'three';
import { createGroundMaterial } from '../engine/ground-cover.js?v=13.0.0';

const FORMAT = 'terrain-2';   // 原版地面程式或這裡的格式改了就換版本，舊的快取自動作廢
const DB = 'cgcRailway', STORE = 'terrain', KEEP = 6;

/* 會影響地面的設定（駕駛、車子、解析度、陰影不影響） */
const SKIP = new Set(['fleet', 'vehicle', 'driver', 'resolution', 'shadows', 'sceneryShadows', 'shadowQuality', 'cameraDrone', 'droneShadow', 'planeShadow', 'cloudShadow', 'cloudRide']);
export function terrainKey(config, manifestVersion) {
  const keep = Object.fromEntries(Object.entries(config).filter(([k]) => !SKIP.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)));
  return FORMAT + '|' + manifestVersion + '|' + JSON.stringify(keep);
}

let dbP = null;
function openDb() {
  if (!dbP) dbP = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('沒有 IndexedDB')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbP;
}
const done = req => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

async function load(key) {
  try {
    const db = await openDb();
    const row = await done(db.transaction(STORE).objectStore(STORE).get(key));
    if (row) save({ ...row, at: Date.now() }, false);   // 記下最近用過，清理時留著
    return row?.data || null;
  } catch { return null; }
}
async function save(row, prune = true) {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite'), store = tx.objectStore(STORE);
    store.put(row);
    if (prune) {
      const rows = await done(store.getAll());
      rows.sort((a, b) => b.at - a.at).slice(KEEP).forEach(r => store.delete(r.key));
    }
  } catch { /* 空間不夠或不支援就不存 */ }
}

/* 把算好的地面壓成 typed array（高度用 Float32 保持原值，其他用 16 位元） */
function capture(world) {
  const g = world.terrainGrid;
  let n = 0;
  for (const t of g.tiles) n += (t.segments + 1) ** 2;
  const y = new Float32Array(n), nor = new Int16Array(n * 3), grass = new Uint16Array(n), col = new Uint16Array(n * 3), segs = new Uint8Array(g.tiles.length);
  let v = 0;
  g.tiles.forEach((t, k) => {
    segs[k] = t.segments;
    const a = t.geometry.attributes, p = a.position.array, q = a.normal.array, s = a.landGrass.array, c = a.color.array, m = p.length / 3;
    for (let i = 0; i < m; i++, v++) {
      y[v] = p[i * 3 + 1];
      for (let j = 0; j < 3; j++) {
        nor[v * 3 + j] = Math.round(Math.max(-1, Math.min(1, q[i * 3 + j])) * 32767);
        col[v * 3 + j] = Math.round(Math.max(0, Math.min(1, c[i * 3 + j])) * 65535);
      }
      grass[v] = Math.round(Math.max(0, Math.min(1, s[i])) * 65535);
    }
  });
  const { d, halfDepth, nx, nz, width, depth } = g;
  return { meta: { d, halfDepth, nx, nz, width, depth, tile: world.terrainTile }, segs, y, nor, grass, col };
}

/* 照原版 buildTerrain 的樣子把網格接回去（同樣的材質、同樣的 terrainGrid、剔除群組） */
function restore(world, data) {
  const { d, halfDepth, nx, nz, width, depth, tile } = data.meta;
  if (data.segs.length !== nx * nz) return false;
  const material = createGroundMaterial(world);
  world.ownedMaterials.push(material);
  world.terrainGrid = { d, halfDepth, nx, nz, width, depth, tiles: [] };
  let v = 0;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const k = iz * nx + ix, segments = data.segs[k], m = (segments + 1) ** 2;
    const x0 = -d + ix * width, z0 = -halfDepth + iz * depth;
    const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), grass = new Float32Array(m), col = new Float32Array(m * 3), indices = [];
    for (let z = 0, i = 0; z <= segments; z++) for (let x = 0; x <= segments; x++, i++, v++) {
      pos[i * 3] = x0 + x / segments * width; pos[i * 3 + 1] = data.y[v]; pos[i * 3 + 2] = z0 + z / segments * depth;
      for (let j = 0; j < 3; j++) { nor[i * 3 + j] = data.nor[v * 3 + j] / 32767; col[i * 3 + j] = data.col[v * 3 + j] / 65535; }
      grass[i] = data.grass[v] / 65535;
    }
    for (let z = 0; z < segments; z++) for (let x = 0; x < segments; x++) {
      const a = z * (segments + 1) + x, b = a + 1, c = a + segments + 1, e = c + 1;
      indices.push(a, c, b, b, c, e);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geometry.setAttribute('landGrass', new THREE.BufferAttribute(grass, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); geometry.setIndex(indices); geometry.computeBoundingSphere();
    world.terrainGrid.tiles[k] = { x0, z0, segments, geometry };
    const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = true;
    world.group.add(mesh); world.ownedGeometry.push(geometry); world.terrainChunks++;
    world.cullGroups.push({ group: mesh, x: x0 + width / 2, z: z0 + depth / 2, radius: tile, kind: 'terrain' });
  }
  return true;
}

/* 把 RailWorld 的 buildTerrain 換成「有快取就讀、沒有就照原版算完再存」。回傳 { hit } 讓頁面知道有沒有用到 */
export function useTerrainCache(world, key) {
  const original = world.buildTerrain.bind(world), info = { hit: false };
  world.buildTerrain = async () => {
    await world.prepareScenery();
    const multi = world.route.turns > 1 || Boolean(world.route.lanes);
    world.terrainTile = multi ? 128 : 192;
    const data = await load(key);
    if (data && data.meta?.tile === world.terrainTile) {
      try { if (restore(world, data)) { info.hit = true; return; } } catch (e) { console.warn('地面快取讀取失敗，改成重新計算', e); }
      for (const m of world.group.children.filter(o => o.isMesh && o.geometry?.attributes?.landGrass)) m.removeFromParent();
      world.terrainGrid = null; world.terrainChunks = 0; world.cullGroups = world.cullGroups.filter(c => c.kind !== 'terrain');
    }
    await original();
    try { save({ key, at: Date.now(), data: capture(world) }); } catch { /* 略過 */ }
  };
  return info;
}
