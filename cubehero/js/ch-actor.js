/* 會動的東西：方塊動物（內建動作＋壓扁拉長）、武器、史萊姆、箭、煙塵 */
import * as THREE from 'three';
import { gltf, prep, lam } from './ch-world.js?v=ch2';
const S = .6, TURN = .9;   // 模型縮到約 1 個單位高；側面轉一點朝向鏡頭
export const PETS = [['Fox', '狐狸'], ['Bunny', '兔子'], ['Penguin', '企鵝'], ['Cat', '貓'], ['Dog', '狗'], ['Panda', '貓熊'], ['Lion', '獅子'], ['Tiger', '老虎'], ['Koala', '無尾熊'], ['Monkey', '猴子'], ['Pig', '小豬'], ['Polar', '北極熊'], ['Elephant', '大象'], ['Giraffe', '長頸鹿'], ['Deer', '鹿'], ['Cow', '乳牛'], ['Hog', '野豬'], ['Beaver', '河狸'], ['Chick', '小雞'], ['Parrot', '鸚鵡'], ['Bee', '蜜蜂'], ['Caterpillar', '毛毛蟲'], ['Crab', '螃蟹'], ['Fish', '魚']];
const lerp = (a, b, t) => a + (b - a) * t;

export class Pet {
  constructor(scene) { this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body); scene.add(this.g); this.yaw = TURN; this.sq = 0; this.sv = 0; this.swing = 0; this.shoot = 0; this.hurt = 0;
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#123012', transparent: true, opacity: .32, depthWrite: false })); this.blob.renderOrder = 1; scene.add(this.blob); }
  async set(kind) {
    const k = this.kind = kind, src = await gltf(`pets/Animal_CubePet_${kind}_001`); if (this.kind !== k) return; if (this.model) this.body.remove(this.model);
    this.model = prep(src.scene.clone(true)); this.model.scale.setScalar(S); this.body.add(this.model); this.mix = new THREE.AnimationMixer(this.model); this.act = {}; for (const c of src.animations) this.act[c.name] = this.mix.clipAction(c); this.now = null; this.play('idle', 0);
  }
  async arm() {
    const [sword, bow] = await Promise.all(['KayKit_sword_1handed', 'KayKit_bow_withString'].map(async f => prep((await gltf('models/' + f)).scene.clone(true)))); this.sword = new THREE.Group(); this.bow = new THREE.Group(); sword.scale.setScalar(.56); bow.scale.setScalar(.56); bow.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'XYZ'); this.sword.add(sword); this.bow.add(bow); this.g.add(this.sword, this.bow);
    this.arc = new THREE.Mesh(new THREE.RingGeometry(.95, 1.5, 28, 1, -.9, 2), new THREE.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0, side: 2, depthWrite: false })); this.arc.position.set(0, .5, .75); this.g.add(this.arc);
  }
  wings(on) { if (on && !this.wing) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.25, .75, 1.05, .8); s.quadraticCurveTo(.95, .5, .8, .42); s.quadraticCurveTo(.78, .2, .56, .16); s.quadraticCurveTo(.5, -.06, .28, -.08); s.quadraticCurveTo(.1, -.12, 0, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), m = lam('#f4fbff', { emissive: '#8fd8ff', emissiveIntensity: .35 }); this.wing = [1, -1].map(k => { const o = new THREE.Mesh(g, m), h = new THREE.Group(); o.scale.set(k * .8, .8, .8); if (k < 0) o.material = lam('#dff3ff', { emissive: '#8fd8ff', emissiveIntensity: .3, side: 2 }); h.add(o); h.position.set(k * .2, .55, -.42); this.body.add(h); return h; }); } if (this.wing) for (const w of this.wing) w.visible = on; }
  play(n, f = .12) { if (this.now === n || !this.act?.[n]) return; this.act[this.now]?.fadeOut(f); this.act[n].reset().fadeIn(f).play(); this.now = n; }
  hit(kind) { if (kind === 'sword') this.swing = 1; else this.shoot = 1; }
  squash(v) { this.sv += v; }
  update(p, x, y, dt, q, fight, ground, side) {
    const sp = Math.abs(p.vx), run = sp > q.speed * .55; this.play(p.on ? sp > .4 ? run ? 'run' : 'walk' : 'idle' : 'static'); if (this.act) { this.act.run && (this.act.run.timeScale = .55 + sp / 14); this.mix.update(dt); }
    this.yaw = lerp(this.yaw, p.face * TURN, 1 - Math.exp(-dt * 16)); this.g.position.set(x, y, 0); this.body.rotation.y = this.yaw;
    /* 彈簧式壓扁拉長：起跳拉長、落地壓扁 */
    this.sv += (-this.sq * 260 - this.sv * 17) * dt; this.sq += this.sv * dt; const air = p.on ? 0 : Math.max(-.12, Math.min(.16, p.vy * .009)), s = Math.max(.6, Math.min(1.35, 1 + this.sq + air)); this.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.body.rotation.z = p.on ? 0 : -p.face * Math.max(-.22, Math.min(.22, p.vy * .012));
    this.hurt = Math.max(0, this.hurt - dt); this.body.visible = !(this.hurt > 0 && Math.floor(this.hurt * 16) % 2);
    const h = Math.max(0, y - ground); this.blob.position.set(x, ground + .03, 0); this.blob.visible = h < 14; this.blob.scale.setScalar(Math.max(.45, 1 - h * .05)); this.blob.material.opacity = Math.max(.14, .34 - h * .02);
    if (this.wing) { this.flap = (this.flap || 0) + dt * (p.fly ? p.fuel > 0 ? 22 : 5 : 3); const a = Math.sin(this.flap) * (p.fly && p.fuel > 0 ? .75 : .14) - (p.on ? .5 : 0); this.wing[0].rotation.z = a; this.wing[1].rotation.z = -a; }
    if (!this.sword) return; const f = side || p.face, bob = Math.sin(performance.now() / 260) * .04; this.swing = Math.max(0, this.swing - dt / .26); this.shoot = Math.max(0, this.shoot - dt / .3);
    const w = this.swing, a = w ? lerp(1.9, -.5, 1 - (w * w)) : .55; this.sword.visible = fight; this.bow.visible = fight; this.sword.position.set(f * (w ? .62 : .66), .42 + bob, .55); this.sword.rotation.z = f * -(Math.PI / 2 - a); this.arc.material.opacity = w > .1 ? w * .75 : 0; this.arc.rotation.set(0, f < 0 ? Math.PI : 0, lerp(.7, -.35, 1 - w));
    this.bow.position.set(-p.face * .52 + (this.shoot ? f * .9 : 0), .55 - bob, this.shoot ? .5 : -.3); this.bow.rotation.y = f < 0 ? Math.PI : 0; const k = this.shoot ? 1 + .25 * this.shoot : .85; this.bow.scale.setScalar(k);
  }
}

const EYE = new THREE.SphereGeometry(1, 12, 10), EW = lam('#ffffff'), EB = lam('#17131c'), COL = ['#ff6f91', '#7bd34e', '#ffb03a'];
export class Slime {
  constructor(scene, d) {
    this.g = new THREE.Group(); this.b = new THREE.Group(); this.g.add(this.b); const c = lam(COL[d.c], { emissive: COL[d.c], emissiveIntensity: .12 }), r = .5 + d.lv * .03; const add = (m, x, y, z, a, b, e) => { const o = new THREE.Mesh(EYE, m); o.position.set(x * r, y * r, z * r); o.scale.set(a * r, b * r, e * r); this.b.add(o); return o; };
    add(c, 0, .8, 0, 1.06, .84, 1).castShadow = true; add(c, 0, 1.62, 0, .26, .3, .26); this.face = new THREE.Group(); this.lid = [];
    for (const s of [-1, 1]) { add(EW, .16 + s * .32, .98, .83, .19, .23, .12); add(EB, .2 + s * .32, .96, .93, .105, .135, .07); const l = add(EB, .16 + s * .32, 1.26, .86, .2, .045, .06); l.rotation.z = -s * -.38; l.visible = false; this.lid.push(l); } add(EB, .18, .62, .95, .16, .04, .05);
    scene.add(this.g); this.r = r; this.h = r * 1.9; this.pop = 0; this.scene = scene;
  }
  free() { this.scene.remove(this.g); }
  update(m, now, dt) { this.g.visible = m.hp > 0 || this.pop > 0; if (m.hp <= 0) this.pop = Math.max(0, this.pop - dt / .22); const mv = Math.abs(m.vx) > .05, k = Math.sin(now * (mv ? 9 : 2.6) + m.x), hop = mv ? Math.max(0, k) * .16 : 0, s = 1 + k * (mv ? .13 : .045) - (m.flash > 0 ? .22 : 0); this.g.position.set(m.x, m.y + hop, m.z - .1); this.b.scale.set((1 / Math.sqrt(s)) * (m.hp > 0 ? 1 : 1 + (1 - this.pop) * .5), s * (m.hp > 0 ? 1 : this.pop), 1 / Math.sqrt(s)); this.b.rotation.y = m.face * .35; this.b.scale.x *= m.face < 0 ? -1 : 1; if (m.face < 0) this.b.rotation.y = -.35; for (const l of this.lid) l.visible = !!m.mad; }
}

export class Fx {
  constructor(scene) { this.n = 90; this.p = Array.from({ length: this.n }, () => ({ t: 0 })); this.i = 0; this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#fff' }), this.n); this.m.frustumCulled = false; for (let i = 0; i < this.n; i++) this.m.setColorAt(i, new THREE.Color('#fff')); scene.add(this.m); this.M = new THREE.Matrix4(); this.arrows = []; this.scene = scene; }
  puff(x, y, n, col, v = 2, up = 1, r = .13) { for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.28; Object.assign(this.p[i], { x, y, z: .4 + Math.random() * .5, vx: Math.cos(a) * v * (.4 + Math.random()), vy: Math.random() * up * v + .4, r: r * (.6 + Math.random() * .8), t: 1, l: .35 + Math.random() * .3 }); this.m.setColorAt(i, new THREE.Color(col)); } this.m.instanceColor.needsUpdate = true; }
  async arrow(x, y, to, done) { const o = prep((await gltf('models/KayKit_arrow_bow')).scene.clone(true)); o.scale.setScalar(.6); this.scene.add(o); this.arrows.push({ o, x, y, to, done, t: 0 }); }
  update(dt) {
    this.p.forEach((p, i) => { if (p.t > 0) { p.t -= dt / p.l; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy -= 4 * dt; const s = Math.max(0, p.r * Math.sin(Math.min(1, p.t) * Math.PI * .5 + .001)); this.M.makeScale(s, s, s).setPosition(p.x, p.y, p.z); } else this.M.makeScale(0, 0, 0); this.m.setMatrixAt(i, this.M); }); this.m.instanceMatrix.needsUpdate = true;
    this.arrows = this.arrows.filter(a => { const tx = a.to.x, ty = a.to.y + .5, dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy), s = 17 * dt; if (d <= s + .25 || a.t > 1.5) { this.scene.remove(a.o); a.done(); return false; } a.t += dt; a.x += dx / d * s; a.y += dy / d * s; a.o.position.set(a.x, a.y, .5); a.o.lookAt(a.x - dx, a.y - dy, .5); return true; });
  }
}
