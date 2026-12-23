/* 礦車競速 — 「深海」成群的魚與遠方的大型動物（Quaternius「Animated Fish Bundle」，CC0，見 assets/models/CREDITS.md）
   七種靜止外形放在同一個小檔（sea-pack.glb，顏色寫在頂點上），擺尾與拍翅寫在頂點程式裡。
   一群是一個 InstancedMesh：每格只移動整群的位置，太遠或看不到的整群不畫。模型頭朝 +z、原點在身體中央；生物圖鑑共用 */
import * as THREE from 'three';
import { TAU, animate, instanced } from './rr-rift-kit.js?v=rr33';

export const SEA_PACK_ID = 'RR_Sea-Pack';
const f = v => v.toFixed(4);
/* 擺尾：long 身長、axis 往哪個方向擺、rate 快慢、swing 尾端擺多遠（身長的比例） */
const tail = ({ long, axis, rate, swing }) => `{ float id = float(gl_InstanceID) * 1.618; float t = smoothstep(${f(long * .22)}, ${f(-long * .5)}, position.z);
  transformed.${axis} += sin(clock * ${f(rate)} + id + position.z * ${f(3 / long)}) * ${f(long * swing)} * t * t; }`;
/* 小魚群：每一隻自己再輕輕飄 */
const drift = s => `{ float w = float(gl_InstanceID) * 2.4; transformed += vec3(sin(clock * 1.3 + w), sin(clock * .9 + w * 2.) * .6, cos(clock * 1.1 + w)) * ${f(s)}; }`;
const flap = `{ float id = float(gl_InstanceID) * 2.1; float wing = abs(position.x); transformed.y += sin(clock * 1.5 + id - wing * .7) * wing * wing * .17; transformed.x *= 1. - .05 * wing * abs(sin(clock * 1.5 + id - .9));
  float t = max(0., -1.2 - position.z); transformed.x += sin(clock * 1.1 + id - t) * t * .1; }`;
/* scale：遊戲裡的縮放範圍；group：一群幾隻；spread：排開的範圍（公尺）；其餘給 ringFinder */
export const PACK = {
  Salmon: { motion: tail({ long: .9, axis: 'x', rate: 7, swing: .13 }) + drift(.2), scale: [1.9, 2.8], group: 16, spread: [3, 2, 6], side: [5, 11], up: [-2, 8], radius: [9, 16], rise: 2, gap: 8.5, speed: 4.5, every: 260 },
  BlueTang: { motion: tail({ long: .3, axis: 'x', rate: 8, swing: .12 }) + drift(.08), scale: [5, 7], group: 18, spread: [2.6, 1.8, 3.6], side: [4, 9], up: [-1, 6], radius: [6, 11], rise: 1.5, gap: 7.5, speed: 2.8, every: 260 },
  Clown: { motion: tail({ long: .11, axis: 'x', rate: 10, swing: .12 }) + drift(.03), scale: [11, 15], group: 14, spread: [2.4, 1.6, 3], side: [4, 8], up: [-1, 5], radius: [5, 9], rise: 1.2, gap: 7, speed: 2.2, every: 330 },
  Manta: { motion: flap, scale: [1.8, 2.8], group: 2, spread: [7, 3, 6], side: [4, 14], up: [3, 11], radius: [14, 26], rise: 3, gap: 15, speed: 4.5, every: 420 },
  Shark: { motion: tail({ long: 4, axis: 'x', rate: 3.2, swing: .1 }), scale: [1.5, 2.1], group: 4, spread: [14, 5, 14], side: [60, 110], up: [-10, 14], radius: [30, 46], rise: 5, gap: 45, speed: 5.5, every: 900 },
  Dolphin: { motion: tail({ long: 2.6, axis: 'y', rate: 5.4, swing: .1 }), scale: [1.8, 2.4], group: 7, spread: [10, 4, 12], side: [55, 100], up: [4, 24], radius: [30, 50], rise: 7, gap: 42, speed: 9, every: 900 },
  Whale: { motion: tail({ long: 14, axis: 'y', rate: 1.2, swing: .1 }), scale: [1.6, 2.4], group: 2, spread: [22, 8, 26], side: [100, 150], up: [20, 44], radius: [60, 90], rise: 6, gap: 80, speed: 4, every: 1400 }
};
/* 某一種的 [形狀, 材質]；模型沒載到時回傳 null */
export function packLook(model, kind, own, clock) {
  let mesh = null; model?.root.updateMatrixWorld(true); model?.root.getObjectByName(kind)?.traverse(n => { if (n.isMesh) mesh ??= n; });
  if (!mesh) return null;
  const material = own(mesh.material.clone()); material.side = THREE.DoubleSide; material.metalness = 0;
  return [mesh.geometry, animate(material, clock, PACK[kind].motion, { body: 'totalEmissiveRadiance += vColor.rgb * .22;' })];   // 海底光線暗，提亮一點
}

export class SeaSchools {
  constructor({ scene, own, course, random, ring, clock, model }) {
    this.list = []; this.eye = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.up = new THREE.Vector3(0, 1, 0);
    const between = (a, b) => a + (b - a) * random();
    for (const [kind, K] of Object.entries(PACK)) {
      const look = packLook(model, kind, own, clock); if (!look) continue;
      const count = Math.round(THREE.MathUtils.clamp(course.length / K.every, 1, 24));
      for (let i = 0; i < count; i++) {
        const c = ring((i + .15 + .7 * random()) / count, K.side, K.up, K.radius, K.rise, K.gap); if (!c) continue;
        const size = between(...K.scale), items = Array.from({ length: K.group }, (_, k) => {   // 隨機放在橢圓球裡，分布比方塊自然
          const a = random() * TAU, h = between(-1, 1), r = Math.cbrt(random()), w = Math.sqrt(1 - h * h) * r;
          return { x: Math.cos(a) * w * K.spread[0] * (k ? 1 : .2), y: h * r * K.spread[1], z: Math.sin(a) * w * K.spread[2], s: size * between(.8, 1.12), rz: between(-.08, .08), ry: between(-.1, .1), colour: '#ffffff' };
        });
        const mesh = instanced(scene, look[0], look[1], items, 'School' + kind); mesh.boundingSphere.radius += size;
        this.list.push({ kind, mesh, c, turn: random() < .5 ? 1 : -1, phase: random() * TAU, speed: K.speed * between(.85, 1.15), wave: kind === 'Dolphin' ? 4 : 2 });
      }
    }
  }
  update(seconds, views) {
    const cams = views.filter(v => v.camera).map(v => v.camera.position), { m, eye, up } = this;
    for (const { mesh, c, turn, phase, speed, wave } of this.list) {
      const a = phase + turn * seconds * speed / c.r, p = mesh.position.set(c.x + c.r * Math.cos(a), c.y + c.rise * Math.sin(a * wave), c.z + c.r * Math.sin(a));
      mesh.visible = !cams.length || cams.some(q => q.distanceToSquared(p) < 380 * 380); if (!mesh.visible) continue;
      eye.set(p.x - Math.sin(a) * turn, p.y + c.rise * wave / c.r * Math.cos(a * wave) * turn, p.z + Math.cos(a) * turn);
      mesh.quaternion.setFromRotationMatrix(m.lookAt(eye, p, up));
    }
  }
}
