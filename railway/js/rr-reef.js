/* 礦車競速 — 「深海」成群的魚、遠方的大型動物、大水母，和海床上的龍蝦與章魚（來源見 assets/models/CREDITS.md）
   sea-pack.glb：Quaternius「Animated Fish Bundle」的靜止外形，顏色寫在頂點上。sea-animals.glb：Grab3D 五種動物，共用一張貼圖，各有遠看版（名字加 Far）。
   動作都寫在頂點程式裡。
   一群是一個 InstancedMesh：每格只移動整群的位置，太遠或看不到的整群不畫。模型頭朝 +z、原點在身體中央；生物圖鑑共用 */
import * as THREE from 'three';
import { TAU, animate, instanced } from './rr-rift-kit.js?v=rr41';

export const SEA_PACK_ID = 'RR_Sea-Pack', SEA_ANIMALS_ID = 'RR_Sea-Animals';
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
  Orca: { from: SEA_ANIMALS_ID, motion: tail({ long: 7, axis: 'y', rate: 3.4, swing: .1 }), scale: [1.1, 1.5], group: 5, spread: [13, 5, 15], side: [48, 88], up: [2, 20], radius: [30, 50], rise: 6, gap: 38, speed: 8, every: 800, wave: 4 },
  Humpback: { from: SEA_ANIMALS_ID, motion: tail({ long: 14, axis: 'y', rate: 1.2, swing: .1 }), scale: [1.6, 2.3], group: 2, spread: [24, 8, 28], side: [90, 135], up: [16, 38], radius: [60, 90], rise: 6, gap: 72, speed: 4, every: 1200 },
  Jellyfish: { from: SEA_ANIMALS_ID, scale: [6, 11], group: 1, spread: [0, 0, 0], side: [12, 28], up: [-1, 9], radius: [5, 9], rise: 2.4, gap: 14, speed: .7, every: 480, upright: true,
    motion: `{ float id = modelMatrix[3].x * .37 + float(gl_InstanceID); float s = clock * 1.7 + id, bell = smoothstep(.05, .3, position.y), low = smoothstep(.12, -.5, position.y);
  transformed.xz *= 1. + bell * .13 * sin(s) + low * .05 * sin(s - 1.2); transformed.y += .035 * sin(s + 1.6); transformed.xz += low * low * .16 * vec2(sin(clock * .8 + id + position.y * 5.), cos(clock * .65 + id + position.y * 4.)); }` }
};
/* 海床上的動物：站在原地，只有螯、觸鬚、腕足在動。模型長 1 公尺、腳踩 y=0 */
export const FLOOR_KINDS = {
  Lobster: { from: SEA_ANIMALS_ID, motion: `{ float id = float(gl_InstanceID) * 2.1, side = sign(position.x), claw = smoothstep(.1, .42, position.z), tail = smoothstep(-.12, -.5, position.z);
  transformed.y += claw * (.035 + .045 * sin(clock * 1.1 + id + side * 1.3)); transformed.x += claw * side * .035 * sin(clock * .8 + id); transformed.y += tail * .05 * max(0., sin(clock * 1.9 + id)); }` },
  Octopus: { from: SEA_ANIMALS_ID, motion: `{ float id = float(gl_InstanceID) * 1.7, r = length(position.xz), arm = smoothstep(.16, .5, r), head = smoothstep(.12, .3, position.y), a = atan(position.z, position.x);
  transformed *= 1. + head * .045 * sin(clock * 1.2 + id); transformed.y += arm * .05 * (1. + sin(clock * 1.4 + id + a * 4. - r * 9.)); transformed.xz += arm * .045 * vec2(-position.z, position.x) / max(r, .01) * sin(clock * .9 + id + a * 3. - r * 7.); }` }
};
/* 某一種的 [形狀, 材質]；模型沒載到時回傳 null */
const shape = (model, name) => { let mesh = null; model?.root.getObjectByName(name)?.traverse(n => { if (n.isMesh) mesh ??= n; }); return mesh; };
export function packLook(model, kind, own, clock) {
  const mesh = shape(model, kind), K = PACK[kind] || FLOOR_KINDS[kind];
  if (!mesh) return null;
  const material = own(mesh.material.clone()); material.side = THREE.DoubleSide; material.metalness = 0;
  return [mesh.geometry, animate(material, clock, K.motion, { body: `totalEmissiveRadiance += ${K.from ? 'diffuseColor' : 'vColor'}.rgb * .22;` })];   // 海底光線暗，提亮一點
}

export class SeaSchools {
  constructor({ scene, own, course, random, ring, clock, models }) {   // models(id)：拿已經載好的模型
    this.list = []; this.eye = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.up = new THREE.Vector3(0, 1, 0);
    const between = (a, b) => a + (b - a) * random();
    for (const [kind, K] of Object.entries(PACK)) {
      const model = models(K.from || SEA_PACK_ID), look = packLook(model, kind, own, clock); if (!look) continue;
      const far = K.from ? shape(model, kind + 'Far')?.geometry : null;
      const count = Math.round(THREE.MathUtils.clamp(course.length / K.every, 1, 24));
      for (let i = 0; i < count; i++) {
        const c = ring((i + .15 + .7 * random()) / count, K.side, K.up, K.radius, K.rise, K.gap); if (!c) continue;
        const size = between(...K.scale), items = Array.from({ length: K.group }, (_, k) => {   // 隨機放在橢圓球裡，分布比方塊自然
          const a = random() * TAU, h = between(-1, 1), r = Math.cbrt(random()), w = Math.sqrt(1 - h * h) * r;
          return { x: Math.cos(a) * w * K.spread[0] * (k ? 1 : .2), y: h * r * K.spread[1], z: Math.sin(a) * w * K.spread[2], s: size * between(.8, 1.12), rz: between(-.08, .08), ry: between(-.1, .1), colour: '#ffffff' };
        });
        const mesh = instanced(scene, look[0], look[1], items, 'School' + kind); mesh.boundingSphere.radius += size;
        this.list.push({ kind, mesh, near: look[0], far, c, turn: random() < .5 ? 1 : -1, phase: random() * TAU, speed: K.speed * between(.85, 1.15), wave: K.wave || 2, level: K.upright ? 0 : 1 });
      }
    }
  }
  update(seconds, views) {
    const cams = views.filter(v => v.camera).map(v => v.camera.position), { m, eye, up } = this;
    for (const { mesh, near, far, c, turn, phase, speed, wave, level } of this.list) {
      const a = phase + turn * seconds * speed / c.r, p = mesh.position.set(c.x + c.r * Math.cos(a), c.y + c.rise * Math.sin(a * wave), c.z + c.r * Math.sin(a));
      mesh.visible = !cams.length || cams.some(q => q.distanceToSquared(p) < 380 * 380); if (!mesh.visible) continue;
      if (far) mesh.geometry = cams.length && cams.every(q => q.distanceToSquared(p) > 85 * 85) ? far : near;
      eye.set(p.x - Math.sin(a) * turn, p.y + level * c.rise * wave / c.r * Math.cos(a * wave) * turn, p.z + Math.cos(a) * turn);
      mesh.quaternion.setFromRotationMatrix(m.lookAt(eye, p, up));
    }
  }
}

/* 海床上的龍蝦與章魚：spots = { Lobster: [{ x, z, y（不寫就站在海床上，跟著坡度傾斜）, face, scale }], Octopus: […] } */
export function seaFloorAnimals({ scene, own, course, clock, model, spots }) {
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), lean = new THREE.Quaternion(), made = [];
  for (const [kind, list] of Object.entries(spots)) {
    const look = list.length ? packLook(model, kind, own, clock) : null; if (!look) continue;
    const items = list.map(s => {
      const q = new THREE.Quaternion().setFromAxisAngle(up, s.face); if (s.y !== undefined) return { ...s, s: s.scale, q };
      const h = (x, z) => course.surfaceAt(x, z), d = s.scale * .35, y = h(s.x, s.z);
      n.set(h(s.x - d, s.z) - h(s.x + d, s.z), d * 2, h(s.x, s.z - d) - h(s.x, s.z + d)).normalize();
      return { ...s, y: y - .03 * s.scale, s: s.scale, q: q.premultiply(lean.setFromUnitVectors(up, n)) };
    });
    const mesh = instanced(scene, look[0], look[1], items, 'Floor' + kind); mesh.boundingSphere.radius += 2; made.push(mesh);
  }
  return made;
}
