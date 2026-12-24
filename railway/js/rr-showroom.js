/* 礦車競速 — 選角的立體展示台
   動物站在自己的礦車裡，在會轉的圓台上打招呼：換一隻就從天上掉下來、彈一下、跟你說一句牠的叫聲。
   手指左右拖曳可以轉圈看，點一下牠會再打招呼（跳一跳、跳舞、轉一圈輪流）。
   另開一個小 WebGL 畫布，借用主畫面已經載好的模型（AssetStore）；只有選角畫面打開時才畫，比賽開始就整個收掉。
   圓台、燈泡、放射光背景都由程式產生，沒有使用外部素材。 */
import * as THREE from 'three';
import { Post, GRADES } from './rr-post.js?v=rr42';
import { Kit } from './rr-parts.js?v=rr42';
import { DriverActor } from './rr-ride.js?v=rr42';
import { VEHICLES } from './rr-scene.js?v=rr42';
import { createStandingDriver } from '../engine/drivers.js?v=23';
import { finishSmile } from '../engine/celebration.js?v=30';

const { clamp, lerp, smoothstep } = THREE.MathUtils, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const QUIET = { curve: 0, acc: 0, hop: 0, air: 0, landed: 0 };
/* 每隻動物：背景的主色、打招呼說的話 */
export const HELLO = {
  Beaver: ['#d98c45', '咔滋咔滋！'], Bee: ['#ffc21f', '嗡嗡～'], Bunny: ['#ff8fbf', '蹦蹦！'], Cat: ['#ff9552', '喵～'], Caterpillar: ['#6fd14c', '扭呀扭～'], Chick: ['#ffd93b', '啾啾！'], Cow: ['#6db3ff', '哞～'], Crab: ['#ff6a55', '喀喀！'],
  Deer: ['#c98b4e', '呦呦～'], Dog: ['#e9a45c', '汪汪！'], Elephant: ['#7fa9ec', '叭嗚～'], Fish: ['#35bdf5', '啵啵啵～'], Fox: ['#ff7f2e', '嗷嗚～'], Giraffe: ['#ffc83a', '嗨～上面！'], Hog: ['#c0805a', '哼哼！'], Koala: ['#8fb0cf', '呼嚕～'],
  Lion: ['#ffab1f', '吼！'], Monkey: ['#cf8a4a', '吱吱！'], Panda: ['#79d68a', '嗯～嗯～'], Parrot: ['#ff5252', '你好！你好！'], Penguin: ['#58aeff', '嘎嘎！'], Pig: ['#ff8cba', '齁齁～'], Polar: ['#8fd4ff', '嗷～'], Tiger: ['#ff8f2b', '吼嗚！']
};
export const helloOf = id => HELLO[/CubePet_([A-Za-z]+)/.exec(id || '')?.[1]] || ['#58aeff', '嗨！'];

/* 放射光背景：中間亮、往外變深，光芒慢慢轉 */
function backdrop(uniforms) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, .999, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uTint; uniform float uTime, uAspect, uPop;
      void main() {
        vec2 p = (vP - vec2(0., .08)) * vec2(uAspect, 1.); float r = length(p), a = atan(p.y, p.x);
        float ray = smoothstep(-.12, .12, sin(a * 11. + uTime * .22)), soft = smoothstep(.12, .5, r);
        vec3 deep = uTint * uTint * .16 + vec3(.012, .025, .075), c = mix(uTint * .95, deep, smoothstep(.05, 1.25, r));
        c = mix(c, c * 1.34 + uTint * .05, ray * soft * (1. - smoothstep(.9, 1.7, r) * .5));
        float ring = exp(-pow((r - uPop * 1.9) * 9., 2.)) * (1. - uPop); c += (uTint + .35) * ring * .8;
        vec2 dots = fract(vec2(p.x + p.y, p.x - p.y) * 9.) - .5; c *= 1. + .07 * step(length(dots), .3) * smoothstep(.55, 1.4, r);
        c *= mix(.42, 1., smoothstep(-1.05, -.15, vP.y)); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = -10; return m;
}
/* 圓台：下面兩層固定的底座（一圈跑馬燈），上面會轉的台面鋪一小段鐵軌 */
function platform() {
  const base = new Kit(), top = new Kit(), navy = '#1c2c52', blue = '#2b4a86', gold = '#b8862c', cream = '#fff0c4';
  base.tube(0, -1.5, 0, 4.5, 4.3, .5, navy, 56); base.tube(0, -1.02, 0, 4.34, 4.34, .1, gold, 56); base.tube(0, -.95, 0, 3.75, 3.6, .55, blue, 56); base.tube(0, -.42, 0, 3.66, 3.66, .1, gold, 56);
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU; base.tube(Math.cos(a) * 4.06, -.93, Math.sin(a) * 4.06, .085, .06, .11, i % 2 ? cream : '#ffd25a', 7, 1 + i); }
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU, m = new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * 3.69, -.72, Math.sin(a) * 3.69); base.place(m, () => base.box(0, 0, 0, .05, .2, .52, i % 2 ? '#7fe3ff' : '#ff9ad5', -1)); }
  top.tube(0, -.33, 0, 3.2, 3.2, .13, '#b8862c', 48); top.tube(0, -.2, 0, 3.02, 2.98, .03, '#3d5c96', 48); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; if (i % 2) top.tube(Math.cos(a) * 2.72, -.172, Math.sin(a) * 2.72, .07, .07, .02, '#8fb6ff', 6); }
  for (let i = 0; i < 9; i++) top.box(0, -.18, (i - 4) * .6, 1.75, .09, .27, '#7a4a28'); for (const s of [-1, 1]) { top.box(s * .52, -.09, 0, .1, .09, 5.6, '#cfd8e6'); top.box(s * .52, -.12, 0, .2, .04, 5.6, '#8f9bb0'); }
  return { base, top };
}
const WAVE = 1.9;

export class Showroom {
  constructor(store, { lite = false } = {}) {
    this.store = store; this.lite = lite;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'rj-demo3d';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setPixelRatio(Math.min(lite ? 1 : 1.75, window.devicePixelRatio || 1)); r.shadowMap.enabled = !lite; r.shadowMap.type = THREE.PCFShadowMap;
    const scene = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1.4, .1, 80);
    this.u = { uTint: { value: new THREE.Color('#58aeff') }, uTime: { value: 0 }, uAspect: { value: 1.4 }, uPop: { value: 1 } }; scene.add(backdrop(this.u));
    scene.add(new THREE.HemisphereLight('#eaf2ff', '#6a5a86', 1.5));
    const key = new THREE.DirectionalLight('#fff3dc', 2.6); key.position.set(4.5, 9, 8); key.castShadow = !lite; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 26 }); scene.add(key);
    this.rims = [-1, 1].map(s => { const l = new THREE.DirectionalLight('#ffffff', 1.7); l.position.set(s * 7, 4, -7); scene.add(l); return l; });
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = s => { s.uniforms.uTime = this.u.uTime; s.vertexShader = 'attribute float glow; varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); s.fragmentShader = 'uniform float uTime; varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (abs(vGlow) > .5) totalEmissiveRadiance += diffuseColor.rgb * (vGlow < 0. ? .8 : .25 + 1.5 * pow(.5 + .5 * sin(vGlow * 1.142 - uTime * 4.), 4.));'); };
    const { base, top } = platform(), solid = k => { const m = new THREE.Mesh(k.geometry(), mat); m.receiveShadow = true; return m; }; scene.add(solid(base)); this.table = new THREE.Group(); this.table.add(solid(top)); scene.add(this.table);
    // 亮片：換角色時往外噴
    const n = 90, at = new Float32Array(n * 3), dir = [], tint = []; const c = new THREE.Color(); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = .35 + Math.random(); dir.push(Math.cos(a) * 3.6 * k, 2.2 + Math.random() * 4.4, Math.sin(a) * 3.6 * k); c.set(['#ffd34d', '#ffffff', '#7fe3ff', '#ff9ad5', '#a8ff8f'][i % 5]); tint.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('dir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); this.uBurst = { value: 9 }; this.uSize = { value: 10 };
    this.sparks = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: this.uBurst, size: this.uSize }, vertexShader: 'attribute vec3 dir; attribute vec3 color; varying vec3 vC; varying float vA; uniform float t, size; void main() { vC = color; float k = 1. - exp(-t * 2.6); vec3 p = vec3(dir.x * k, .5 + dir.y * k - 2.1 * t * t, dir.z * k); vA = 1. - smoothstep(.7, 1.35, t); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = size * (.5 + fract(dir.x * 7.3)) / -v.z * vA; }', fragmentShader: 'varying vec3 vC; varying float vA; void main() { vec2 p = abs(gl_PointCoord - .5); if (p.x + p.y > .5) discard; gl_FragColor = vec4(vC, vA);\n#include <colorspace_fragment>\n}' })); this.sparks.frustumCulled = false; scene.add(this.sparks);
    this.tint = new THREE.Color('#58aeff'); this.yaw = .5; this.spin = 0; this.t = 0; this.since = 99; this.greeting = 9; this.trick = 0; this.last = 0; this.raf = 0; this.ticket = 0; this.id = null; this.leaving = null;
  }
  /* box：展示台的區塊；onSay(文字)：打招呼時要顯示的話 */
  attach(box, onSay = () => {}) {
    this.box = box; this.onSay = onSay; box.prepend(this.canvas); let from = null, moved = 0; const c = this.canvas; c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { from = e.clientX; moved = 0; this.held = true; try { c.setPointerCapture(e.pointerId); } catch { /* 略過 */ } });
    c.addEventListener('pointermove', e => { if (from === null) return; const d = e.clientX - from; from = e.clientX; moved += Math.abs(d); this.yaw += d * .011; this.spin = clamp(d * .5, -7, 7); });
    const up = () => { if (from === null) return; from = null; this.held = false; if (moved < 8) this.greet(); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  /* 換一隻動物（vehicle：0～2 哪一款礦車）；回傳 false = 途中又換了別隻，或載入失敗 */
  async show(id, vehicle = 1) {
    if (id === this.id && vehicle === this.vehicle) { this.greet(); return true; }
    const ticket = ++this.ticket; this.box?.classList.add('busy');
    try { await this.store.load([id, VEHICLES[vehicle]]); } catch (e) { console.warn('選角模型載入失敗', e); if (ticket === this.ticket) this.box?.classList.remove('busy'); return false; }
    if (ticket !== this.ticket || this.gone) return false;
    this.box?.classList.remove('busy'); this.leaving?.root.removeFromParent(); this.leaving = this.now ? { root: this.now.root, t: 0 } : null;
    const name = VEHICLES[vehicle] || VEHICLES[1], root = new THREE.Group(), cart = this.store.get(name).root.clone(true), asset = this.store.get(id), driver = createStandingDriver(asset.root, name, { id, staticClip: asset.animations?.find(c => c.name === 'static') });
    const { min, max } = driver.userData.driver.bounds; driver.position.y = clamp(1.35 - (max[1] - min[1]), 0, .32) * .35;   // 小動物墊高一點，臉才看得清楚
    cart.add(driver); cart.updateMatrixWorld(true); const rig = { driver, smile: null }; try { rig.smile = finishSmile({ ownedGeometry: [], ownedMaterials: [] }, driver); rig.smile.visible = true; } catch { /* 沒有笑容也沒關係 */ }
    const actor = new DriverActor(rig, asset.animations); cart.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.add(cart); this.table.add(root);
    this.now = { root, cart, driver, actor }; this.id = id; this.vehicle = vehicle; this.since = 0; this.landed = false; this.yaw = .42 + Math.round((this.yaw - .42) / TAU) * TAU; this.spin = 0; this.tint.set(helloOf(id)[0]);
    if (calm) { this.since = 3; this.landed = true; this.onSay(helloOf(id)[1]); }
    return true;
  }
  /* 打招呼：跳一跳、跳舞、轉一圈輪流 */
  greet() { if (!this.now || this.since < .6) return; this.trick = (this.trick + 1) % 3; this.greeting = 0; this.onSay(helloOf(this.id)[1]); if (this.trick === 1) this.dance = 2.4; else this.now.actor.play('gesture-positive', 1.7); }
  start() { if (!this.raf && !this.gone) { this.last = performance.now(); if (this.landed) this.uBurst.value = 9;   // 重新打開時，不要留著上次的彩紙
    this.raf = requestAnimationFrame(t => this.frame(t)); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  frame(now) { this.raf = 0; if (this.gone || !this.box?.isConnected || !this.box.offsetParent) return; this.raf = requestAnimationFrame(t => this.frame(t)); this.step(Math.min(.1, Math.max(0, (now - this.last) / 1000))); this.last = now; }
  step(dt) {
    const w = this.box.clientWidth, h = this.box.clientHeight, r = this.renderer, soft = k => 1 - Math.exp(-dt * k); if (w < 10 || h < 10) return;
    const ratio = r.getPixelRatio(); if (this.canvas.width !== Math.floor(w * ratio) || this.canvas.height !== Math.floor(h * ratio)) { r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.u.uAspect.value = w / h; this.uSize.value = h * .42 * ratio; }
    this.t += dt; this.since += dt; this.greeting += dt; this.uBurst.value += dt; this.u.uTime.value = this.t; this.u.uTint.value.lerp(this.tint, soft(6)); for (const l of this.rims) l.color.copy(this.u.uTint.value).lerp(new THREE.Color('#ffffff'), .35);
    // 剛出場先面向鏡頭，之後慢慢轉；拖曳放開會順著轉一下
    if (!this.held) { this.spin = lerp(this.spin, calm || this.since < 3.4 || this.greeting < WAVE + .5 ? 0 : .5, soft(1.6)); this.yaw += this.spin * dt; }
    if (this.greeting < 1.1 && this.trick === 2 && !calm) this.yaw += dt * TAU / 1.1 * 1.0;
    this.table.rotation.y = this.yaw;
    if (this.leaving) { const l = this.leaving, k = (l.t += dt) / .24; if (k >= 1) { l.root.removeFromParent(); this.leaving = null; } else { l.root.position.y = k * k * 5; l.root.rotation.y = k * 5; l.root.scale.setScalar(1 - k * .85); } }
    const n = this.now;
    if (n) {
      const u = clamp((this.since - .12) / .62, 0, 1), fall = u < .5 ? 1 - (u / .5) ** 2 : 0, hop = u >= .5 ? Math.sin((u - .5) / .5 * Math.PI) * .5 : 0, squash = u >= .5 && u < .72 ? Math.sin((u - .5) / .22 * Math.PI) * .16 : 0;
      n.root.visible = this.since > .12; n.root.position.y = fall * 8 + hop; n.root.scale.set(1 + squash * .6, 1 - squash, 1 + squash * .6);
      if (!this.landed && u >= .5) { this.landed = true; this.uBurst.value = 0; this.pop = 0; n.actor.play('gesture-positive', 2); this.greeting = .001; this.trick = 0; this.onSay(helloOf(this.id)[1]); this.onLand?.(); }
      this.dance = (this.dance || 0) - dt; n.actor.update(dt, { ride: QUIET, speed: 0, tier: 0, moving: false, finished: this.dance > 0, side: 0, chased: 0 });
      // 打招呼時左右搖擺、輕輕跳
      const k = this.greeting < WAVE && !calm ? Math.sin(this.greeting / WAVE * Math.PI) : 0; n.cart.rotation.z = Math.sin(this.greeting * 11) * .055 * k; n.driver.rotation.z = Math.sin(this.greeting * 11 + .5) * .17 * k; n.cart.position.y = Math.abs(Math.sin(this.greeting * 5.5)) * .1 * k;
    }
    this.pop = Math.min(1, (this.pop ?? 1) + dt * 1.25); this.u.uPop.value = this.pop;
    // 鏡頭：出場時從近處拉開；直的畫面離遠一點
    const cam = this.camera, away = 12.2 * Math.max(1, 1.12 / cam.aspect) * (1 - .16 * (1 - smoothstep(this.since, .3, 1.7))), bob = calm ? 0 : Math.sin(this.t * .5) * .12; cam.position.set(Math.sin(bob) * away, 3.1 + bob, Math.cos(bob) * away); cam.lookAt(0, .92, 0);
    r.render(this.scene, cam); if (!this.lite) (this.post ??= new Post(r)).render([{ grade: GRADES.showroom }]);
  }
  dispose() { this.gone = true; this.stop(); this.post?.release?.(); this.canvas.remove(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
