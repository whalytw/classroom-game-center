/* 礦車競速 — 地球賽道路邊的動物（Grab3D 低面數動物，CC0，破損處由本專案修復，見 assets/models/CREDITS.md）
   21 種放在同一個檔、共用一張貼圖（land-animals.glb）；每種有近看版（約 2,300 面）與遠看版（約 480 面，名字加 Far）。
   一群是一組 InstancedMesh，位置固定，只依鏡頭距離切換近看／遠看／不畫；轉頭、甩尾寫在頂點程式裡。模型頭朝 +z、腳踩 y=0；生物圖鑑共用 */
import * as THREE from 'three';

export const LAND_ANIMALS_ID = 'RR_Land-Animals';
/* n：一群幾隻；off：離軌道多遠；gap：彼此隔多遠；size：[寬, 高, 長] 公尺；up：站直的動物（整隻左右輕晃，不轉頭） */
export const LAND_KINDS = {
  Cow: { name: '乳牛', n: [3, 7], off: [13, 34], gap: 3, size: [1, 1.77, 3] },
  Sheep: { name: '綿羊', n: [4, 8], off: [11, 32], gap: 2, size: [.69, 1.35, 1.9] },
  RedDeer: { name: '紅鹿', n: [2, 5], off: [14, 36], gap: 3.2, size: [1.39, 2.9, 2.67] },
  Deer: { name: '白尾鹿', n: [2, 6], off: [12, 34], gap: 2.6, size: [.8, 2.3, 2.11] },
  Reindeer: { name: '馴鹿', n: [3, 7], off: [12, 34], gap: 2.8, size: [1.16, 2.4, 2.32] },
  Camel: { name: '駱駝', n: [3, 6], off: [14, 36], gap: 4, size: [1.08, 3, 4.18] },
  Penguin: { name: '企鵝', n: [6, 11], off: [10, 26], gap: 1.1, size: [.83, 1.5, .7], up: true },
  Horse: { name: '馬', n: [2, 5], off: [13, 34], gap: 3.2, size: [.72, 2.52, 3] },
  Pig: { name: '豬', n: [3, 6], off: [10, 24], gap: 2, size: [1.2, 1.15, 1.9] },
  Donkey: { name: '驢', n: [2, 4], off: [11, 28], gap: 2.8, size: [1.65, 2.44, 2.4] },
  Chicken: { name: '母雞', n: [5, 9], off: [8.5, 16], gap: 1.1, size: [.42, .95, .85] },
  Bear: { name: '棕熊', n: [1, 2], off: [15, 34], gap: 4, size: [1.16, 1.74, 2.8] },
  Fox: { name: '狐狸', n: [1, 3], off: [9, 20], gap: 2.4, size: [1.5, 1.19, 1.23] },
  Moose: { name: '駝鹿', n: [1, 3], off: [15, 36], gap: 4, size: [1.99, 3.1, 3.25] },
  Wolf: { name: '狼', n: [3, 5], off: [13, 30], gap: 2.6, size: [1.36, 1.62, 2.1] },
  Duck: { name: '綠頭鴨', n: [5, 9], off: [8.5, 16], gap: 1.2, size: [.44, .8, 1.05] },
  Swan: { name: '天鵝', n: [2, 5], off: [9, 20], gap: 2, size: [.64, 1.55, 1.6] },
  Capybara: { name: '水豚', n: [3, 7], off: [9, 22], gap: 1.7, size: [.78, 1.33, 1.7] },
  PolarBear: { name: '北極熊', n: [1, 3], off: [14, 32], gap: 4, size: [2.1, 1.77, 3] },
  Seal: { name: '海豹', n: [3, 7], off: [10, 24], gap: 2.4, size: [.89, .77, 2.2], up: true },
  ArcticWolf: { name: '北極狼', n: [2, 5], off: [13, 30], gap: 2.6, size: [.67, 1.46, 2.1] }
};

/* 背景先載好；載不到回傳 null，風景改用程式產生的動物 */
const waiting = new WeakMap();
export function loadLandAnimals(store) {
  if (!waiting.has(store)) waiting.set(store, store.load([LAND_ANIMALS_ID]).then(() => store.get(LAND_ANIMALS_ID)).catch(e => { console.warn('路邊動物模型沒有載入', e); waiting.delete(store); return null; }));
  return waiting.get(store);
}

/* 轉頭：脖子以前、腿以上的部分繞脖子左右看、上下點；尾端輕甩。look＝(身長一半, 身高, 站直的?, 0) */
const MOTION = `{ float id = float(gl_InstanceID) * 2.399 + modelMatrix[3].x; vec3 q = position; float H = look.y, B = look.x;
  if (look.z > .5) { float s = q.y / H; transformed.x += sin(landTime * 1.5 + id) * .055 * H * s * s; transformed.z += sin(landTime * .9 + id * 1.7) * .03 * H * s * s; }
  else { float w = smoothstep(.22 * B, .62 * B, q.z) * smoothstep(.3 * H, .52 * H, q.y);
    float busy = smoothstep(-.2, .6, sin(landTime * .23 + id)), a = w * .42 * sin(landTime * .7 + id) * busy, b = w * (.07 * sin(landTime * 1.1 + id * 1.3) + .13 * busy * max(0., sin(landTime * .31 + id * 2.)));
    vec3 n = vec3(0., .62 * H, .3 * B), v = q - n; v = vec3(v.x * cos(a) + v.z * sin(a), v.y, v.z * cos(a) - v.x * sin(a)); v = vec3(v.x, v.y * cos(b) - v.z * sin(b), v.z * cos(b) + v.y * sin(b));
    transformed = n + v; float t = smoothstep(-.78 * B, -B, q.z); transformed.x += t * .05 * H * sin(landTime * 2.3 + id); } }`;
/* 某一種的 [形狀, 材質]；far＝遠看版；模型沒載到時回傳 null */
export function landLook(model, kind, own, clock, far = false) {
  let mesh = null; model?.root.getObjectByName(kind + (far ? 'Far' : ''))?.traverse(n => { if (n.isMesh) mesh ??= n; });
  if (!mesh) return null;
  const K = LAND_KINDS[kind], m = own(new THREE.MeshLambertMaterial({ map: mesh.material.map, side: THREE.DoubleSide })), look = { value: new THREE.Vector4(K.size[2] / 2, K.size[1], K.up ? 1 : 0, 0) };
  m.onBeforeCompile = s => {
    s.uniforms.landTime = clock; s.uniforms.look = look;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float landTime; uniform vec4 look;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + MOTION);
  };
  m.customProgramCacheKey = () => 'rr-land-animal-1';
  return [mesh.geometry, m];
}

/* herds = [{ kind, x, z, list: [{ x, y, z, yaw, s }] }]：放進世界，回傳依鏡頭切換近看／遠看的函式 */
export function placeHerds(world, model, herds, own, clock) {
  const looks = new Map(), made = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  const get = (kind, far) => { const k = kind + far; if (!looks.has(k)) looks.set(k, landLook(model, kind, own, clock, far)); return looks.get(k); };
  for (const h of herds) {
    const look = [get(h.kind, false), get(h.kind, true)]; if (!look[0] || !look[1] || !h.list.length) continue;
    const group = new THREE.Group(); group.name = 'herd:' + h.kind; group.position.set(h.x, h.list[0].y, h.z);
    const [near, far] = look.map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, h.list.length); h.list.forEach((a, i) => o.setMatrixAt(i, m4.compose(p.set(a.x - h.x, a.y - h.list[0].y, a.z - h.z), q.setFromAxisAngle(up, a.yaw), s.setScalar(a.s)))); o.computeBoundingSphere(); o.boundingSphere.radius += .6; group.add(o); own({ dispose: () => o.dispose() }); return o; });
    near.castShadow = true; far.visible = false;
    world.group.add(group); group.updateMatrixWorld(true); group.userData.frozen = true; group.updateMatrixWorld = () => {};   // 不會移動，不必每幀重算
    world.cullGroups.push({ group, x: h.x, z: h.z, radius: 14, kind: 'dress' }); made.push({ x: h.x, z: h.z, near, far });
  }
  return {
    count: made.reduce((n, h) => n + h.near.count, 0),
    visibility(camera, detail = 1) {
      for (const h of made) { const d = Math.hypot(camera.position.x - h.x, camera.position.z - h.z); h.near.visible = d < 52 * detail; h.far.visible = !h.near.visible && d < 260 * detail; }
    }
  };
}
