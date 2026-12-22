/* 礦車競速 — 藍鯨（Meshy 模型＋自製骨架與動作，見 assets/models/CREDITS.md）
   模型長 25 公尺、頭朝 +z、原點在身體中央；動作：Idle（漂浮）、Swim（游泳）、Blow（噴氣）、TailSlap（拍尾）、Breach（躍出）
   makeWhale(model, own)：複製一隻（共用網格與貼圖，各自有骨架）；沒有模型時回傳 null，由呼叫的地方改用程式產生的鯨魚
   pose([[動作, 秒, 比重], …])：直接指定畫格，不累加時間，所以每台裝置看到的都一樣 */
import * as THREE from 'three';

export const BLOWHOLE = new THREE.Vector3(0, 1.8, 5.75);   // 噴氣孔的位置（模型座標）
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eye = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

export const makeWhale = (model, own) => rigged(model, own, { name: 'BlueWhale', radius: 16, tune(m) {
  // 海底光線暗，提亮一點；一律用透明材質，淡入時才不必重新編譯
  m.metalness = 0; m.metalnessMap = null; m.roughness = .62; m.roughnessMap = null; m.side = THREE.FrontSide; m.transparent = true;
  m.emissive.set('#bfe6ff'); m.emissiveMap = m.map; m.emissiveIntensity = .22;
} });

/* 有骨架的動物共用：name 名字、radius 比最大的動作再大一點的半徑（看不到時就不畫）、centre 球心、tune(材質)、clips 只用到的動作（不寫＝全部） */
export function rigged(model, own, { name, radius, centre = [0, 0, 0], tune, clips = null }) {
  if (!model?.animations?.length) return null;
  const root = model.root.clone(true), twin = new Map();
  (function walk(a, b) { twin.set(a, b); a.children.forEach((c, i) => walk(c, b.children[i])); })(model.root, root);
  const materials = [];
  for (const [a, b] of twin) if (a.isSkinnedMesh) {
    b.skeleton = own(new THREE.Skeleton(a.skeleton.bones.map(bone => twin.get(bone)), a.skeleton.boneInverses));
    b.bindMatrix.copy(a.bindMatrix); b.bind(b.skeleton, b.bindMatrix);
    b.boundingSphere = new THREE.Sphere(new THREE.Vector3(...centre), radius);
    const m = b.material = own(a.material.clone()); tune(m);
    materials.push(m);
  }
  const mixer = new THREE.AnimationMixer(root), actions = new Map();
  for (const clip of model.animations) if (!clips || clips.includes(clip.name)) { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); actions.set(clip.name, a); }
  const holder = new THREE.Group(); holder.name = name; holder.add(root);
  return {
    root: holder,
    pose(list) {
      for (const a of actions.values()) a.setEffectiveWeight(0);
      for (const [name, t, w = 1, loop = true] of list) {
        const a = actions.get(name), d = a?.getClip().duration;
        if (!a || w <= 0) continue;
        a.time = loop ? ((t % d) + d) % d : THREE.MathUtils.clamp(t, 0, d - 1e-3);
        a.setEffectiveWeight(w);
      }
      mixer.update(0);
    },
    /* 放到某處、朝某個方向游；roll 是側身的角度 */
    place(position, heading, scale, roll = 0) {
      holder.position.copy(position);
      holder.quaternion.setFromRotationMatrix(_m.lookAt(_eye.copy(position).add(heading), position, UP)).multiply(_q.setFromAxisAngle(_z, roll));
      holder.scale.setScalar(scale);
    },
    set opacity(v) { for (const m of materials) m.opacity = v; }
  };
}
