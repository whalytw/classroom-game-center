/* 礦車競速 — 六款熱氣球（Meshy 模型，見 assets/models/CREDITS.md）
   城堡、日月星辰、彩色拼片、貓頭鷹、彩虹、蒸汽龐克；高 18 公尺，原點在吊籃底部。
   「天空之城」與地球上的賽道共用一個檔案。每顆有近看版（約 3,500 面）與遠看版（約 900 面），依鏡頭距離自動切換 */
import * as THREE from 'three';

export const BALLOON_ID = 'RR_Balloons';
export const BALLOON_KINDS = ['Owl', 'Rainbow', 'Castle', 'Celestial', 'Faceted', 'Steampunk'];
const HEIGHT = 18;

/* 背景先載好；載不到回傳 null，呼叫的地方改用程式產生的熱氣球 */
const waiting = new WeakMap();
export function loadBalloons(store) {
  if (!waiting.has(store)) waiting.set(store, store.load([BALLOON_ID]).then(() => store.get(BALLOON_ID)).catch(e => { console.warn('熱氣球模型沒有載入', e); waiting.delete(store); return null; }));
  return waiting.get(store);
}

export function makeBalloon(model, kind) {
  const near = model.root.getObjectByName(kind), far = model.root.getObjectByName(kind + 'Far');
  if (!near || !far) return null;
  const m = near.material;
  if (!m.userData.tuned) {   // 背光面也看得到圖案
    m.userData.tuned = true; m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .07; m.color.set('#d9d9d9');
    far.material = m;
  }
  const lod = new THREE.LOD(); lod.name = 'Balloon' + kind;
  lod.addLevel(new THREE.Mesh(near.geometry, m), 0); lod.addLevel(new THREE.Mesh(far.geometry, m), 110, .08);
  return lod;
}

/* 一群飄著的熱氣球。items = [{ kind, x, y, z, s（1 = 18 公尺高）, ry, p（相位）, drift（左右飄幾公尺） }] */
export function balloonFleet(parent, model, items, name = 'Balloons') {
  const group = new THREE.Group(); group.name = name; parent.add(group);
  const fleet = items.map(b => ({ ...b, o: makeBalloon(model, b.kind) })).filter(b => b.o);
  for (const b of fleet) { b.o.scale.setScalar(b.s); group.add(b.o); }
  return {
    group, count: fleet.length,
    update(t) {
      for (const b of fleet) {
        const w = b.drift ?? 4;
        b.o.position.set(b.x + Math.sin(t * .05 + b.p) * w, b.y + Math.sin(t * .23 + b.p) * 2.2, b.z + Math.cos(t * .04 + b.p) * w);
        swing(b.o, t, b.p, b.ry + t * .03 * (b.p > 3 ? 1 : -1));
      }
    }
  };
}
/* 隨風輕輕擺：以氣球的重心為支點，吊籃擺得比較明顯 */
export function swing(o, t, p, yaw) { o.rotation.set(.035 * Math.sin(t * .52 + p), yaw, .045 * Math.sin(t * .43 + p * 1.7), 'YXZ'); }
export const balloonRadius = s => HEIGHT * s * .36;
