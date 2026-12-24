/* 礦車競速 — 異次元的光影
   接地影：車子底下的枕木和鐵軌變暗，看得出車子壓在軌道上（每種畫質都有，幾乎不花時間）。
   即時陰影：平板畫質選「高」時，該異次元的主光投下真正的影子，只算車子附近一小塊。 */
import * as THREE from 'three';

const RADIUS = 46, MAP = 1024, FAR = 260, TOP = new THREE.Vector3(0, 1, 0);
const CASTERS = 400;   // 一次畫太多顆的東西（草、珊瑚、落石）不投影

export class RiftLight {
  constructor(rift) {
    this.rift = rift; this.on = false; this.carts = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0));
    let key = null; for (const o of rift.scene.children) if (o.isDirectionalLight && (!key || o.intensity > key.intensity)) key = o;
    this.key = key;
    if (key) {
      this.dir = key.position.clone().sub(key.target.position).normalize(); this.X = new THREE.Vector3().crossVectors(TOP, this.dir).normalize(); this.Y = new THREE.Vector3().crossVectors(this.dir, this.X);
      if (!key.target.parent) rift.scene.add(key.target);
      const s = key.shadow, c = s.camera; s.mapSize.set(MAP, MAP); c.left = c.bottom = -RADIUS; c.right = c.top = RADIUS; c.near = 1; c.far = FAR; c.updateProjectionMatrix(); s.bias = -.0008; s.normalBias = .07; s.intensity = .8;
    }
    const seen = new Set();
    for (const { group } of rift.chunks) for (const o of group.children) if (!seen.has(o.material)) { seen.add(o.material); this.ground(o.material); }
  }
  /* 枕木、鐵軌：離車子越近越暗 */
  ground(material) {
    const carts = { value: this.carts };
    material.onBeforeCompile = s => {
      s.uniforms.rrCarts = carts;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRR;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rrP = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nrrP = instanceMatrix * rrP;\n#endif\nvRR = (modelMatrix * rrP).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRR; uniform vec4 rrCarts[3];')
        .replace('#include <opaque_fragment>', 'float rrDark = 0.; for (int i = 0; i < 3; i++) rrDark = max(rrDark, rrCarts[i].w * (1. - smoothstep(.7, 2.3, distance(vRR, rrCarts[i].xyz)))); outgoingLight *= 1. - .68 * rrDark;\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'rr-rift-ground'; material.needsUpdate = true;
  }
  /* 開關即時陰影（換畫質時也會叫） */
  shadows(on) {
    if (!this.key || on === this.on) return;
    this.on = this.key.castShadow = on;
    this.rift.scene.traverse(o => {
      if (!o.isMesh || o.userData.rrShadow) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; o.userData.rrShadow = true;
      if (!m?.isMeshStandardMaterial && !m?.isMeshLambertMaterial && !m?.isMeshPhongMaterial) return;
      if (o.castShadow) return;   // 礦車自己已經設好
      o.receiveShadow = true; o.castShadow = !m.transparent && !(o.isInstancedMesh && o.count > CASTERS);
    });
  }
  /* 畫這台車的畫面之前 */
  focus(view, lanes) {
    this.carts.forEach((c, i) => { const l = lanes[i], on = l?.present && l.riftTrack && l.rift === this.rift; if (on) { const p = l.rig.root.position; c.set(p.x, p.y - .2, p.z, 1); } else c.w = 0; });
    if (!this.on) return;
    const texel = RADIUS * 2 / MAP, t = this.key.target.position.copy(view.rig.root.position), a = Math.round(t.dot(this.X) / texel) * texel, b = Math.round(t.dot(this.Y) / texel) * texel, d = t.dot(this.dir);
    t.copy(this.X).multiplyScalar(a).addScaledVector(this.Y, b).addScaledVector(this.dir, d); this.key.position.copy(t).addScaledVector(this.dir, FAR * .55);
    this.key.updateMatrixWorld(); this.key.target.updateMatrixWorld();
  }
}
