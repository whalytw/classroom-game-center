/* 礦車競速 — 成績頁的 3D 頒獎典禮
   舞台、台子、獎盃是本專案用 Blender 做的（festival.glb），台下坐滿動物觀眾。依序揭曉第三、第二名，
   小鼓滾奏之後聚光燈打在冠軍身上，鏡頭推近、放煙火，然後三隻動物一起跳舞。
   名字、成績是 HTML 標籤，每一幀跟著台子正面的位置移動。用大螢幕 3D 場景已經載好的模型（AssetStore），
   另開一個 WebGL 畫布，只在成績頁看得到時才畫。 */
import * as THREE from 'three';
import { Post, GRADES } from './rr-post.js?v=rr42';
import { createStandingDriver } from '../engine/drivers.js?v=23';
import { finishSmile } from '../engine/celebration.js?v=30';
import { VEHICLES } from './rr-scene.js?v=rr42';
import { DriverActor } from './rr-ride.js?v=rr42';
import { FESTIVAL_ID, loadFestival, animalCrowd, bulbMaterial, paint, signTexture, Fireworks } from './rr-finish.js?v=rr42';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const PLACES = [   // 名次 → 台子位置、高度、獎盃顏色、獎盃大小
  { x: 0, h: 2.3, colour: '#ffc21f', size: 1.35 },
  { x: -4.05, h: 1.55, colour: '#dfe8f4', size: 1 },
  { x: 4.05, h: 1.05, colour: '#d98a48', size: .9 }
];
/* 典禮時間表（秒）：第三名、第二名、鼓聲、冠軍、結束（成績表出現） */
export const CEREMONY = { third: 1.4, second: 3.4, drum: 5, first: 6.7, end: 13.5 };
const bounce = x => { x = clamp(x, 0, 1); return x < .55 ? (x / .55) ** 2 : 1 - Math.sin((x - .55) / .45 * Math.PI) * .13 * (1 - x) * 2; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 夜空：上深下亮，加幾顆星星 */
function nightSky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 512);
  a.addColorStop(0, '#0a1034'); a.addColorStop(.5, '#2a2b72'); a.addColorStop(.72, '#7b3f92'); a.addColorStop(1, '#1a1c48'); g.fillStyle = a; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) { g.globalAlpha = .3 + Math.random() * .7; g.fillStyle = Math.random() < .2 ? '#ffe9a8' : '#fff'; const s = Math.random() < .1 ? 2.4 : 1.2; g.fillRect(Math.random() * 1024, Math.random() * 300, s, s); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
/* 光束：上窄下寬的錐體，越靠邊越淡 */
function beam(colour, length = 15, wide = 2) {
  const g = new THREE.CylinderGeometry(.16, wide, length, 24, 1, true); g.translate(0, -length / 2, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(colour) }, uA: { value: .3 } },
    vertexShader: 'varying vec3 vN, vP; varying float vY; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vP = normalize(-p.xyz); vY = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec3 vN, vP; varying float vY; void main() { float e = pow(abs(dot(normalize(vN), normalize(vP))), 1.6); gl_FragColor = vec4(uC * uA * e * mix(.12, 1., vY * vY), 1.); }' });
  const b = new THREE.Mesh(g, m); b.renderOrder = 4; return b;
}
const AIM = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
const point = (b, x, y, z) => b.quaternion.setFromUnitVectors(DOWN, AIM.set(x, y, z).sub(b.position).normalize());

export class Podium {
  constructor(store) {
    this.store = store;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'rh-p3d';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const scene = this.scene = new THREE.Scene(); scene.background = nightSky(); scene.backgroundRotation.y = 1.2;
    this.camera = new THREE.PerspectiveCamera(36, 2, .1, 200);
    scene.add(new THREE.HemisphereLight('#c9d4ff', '#5a3f7a', 1.25));
    const sun = this.sun = new THREE.DirectionalLight('#fff1d6', 2.5); sun.position.set(6, 15, 14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -6, near: 1, far: 45 }); scene.add(sun);
    const rim = new THREE.DirectionalLight('#8fa8ff', 1.3); rim.position.set(-8, 7, -9); scene.add(rim);
    this.time = { value: 0 }; this.joy = { value: .15 };
    this.rigs = PLACES.map((p, i) => { const g = new THREE.Group(); g.position.set(p.x, p.h, .2); scene.add(g); return { ...p, g, i }; });
    // 光束：台上兩側四道，加上舞台上方兩道
    this.beams = [[-6.4, .9, 1.2, '#ff9ad5'], [6.4, .9, 1.2, '#8ec8ff'], [-5.7, .9, 3.6, '#ffe08a'], [5.7, .9, 3.6, '#b79bff'], [-5, 8.4, -4.4, '#fff3cf'], [5, 8.4, -4.4, '#fff3cf']].map(([x, y, z, c]) => { const b = beam(c, 17, 2.1); b.position.set(x, y, z); scene.add(b); return b; });
    this.works = new Fireworks(1.7); scene.add(this.works.points);
    this.key = ''; this.t = 0; this.last = 0; this.raf = 0; this.labels = []; this.done = new Set(); this._v = new THREE.Vector3(); this._l = new THREE.Vector3();
    loadFestival(store).then(m => m && this.build(m));
  }
  build(model) {
    const part = n => model.root.getObjectByName(n), scene = this.scene, solid = paint();
    const add = (n, m) => { const o = part(n), x = new THREE.Mesh(o.geometry, m); x.scale.copy(o.scale); scene.add(x); return x; };
    const stage = add('Stage', solid); stage.receiveShadow = stage.castShadow = true;
    add('StageBulbs', bulbMaterial(this.time, '#fff0b0', '#c26a1e'));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(46, 48), new THREE.MeshLambertMaterial({ color: '#4a4c9a' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; scene.add(floor);
    // 名次數字貼在台子正面
    PLACES.forEach((p, i) => { const t = signTexture(String(i + 1), '', 256, 256), n = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); n.position.set(p.x, p.h * .5 - .02, .2 + (i ? 1.79 : 1.88)); scene.add(n); });
    // 獎盃：浮在得獎者頭上慢慢轉
    for (const r of this.rigs) { const o = part('Trophy'), m = new THREE.MeshStandardMaterial({ vertexColors: true, color: r.colour, metalness: .35, roughness: .28, emissive: r.colour, emissiveIntensity: .28 }), c = new THREE.Group(), x = new THREE.Mesh(o.geometry, m); x.scale.copy(o.scale).multiplyScalar(r.size); c.add(x); c.position.y = 3.6; c.visible = false; r.g.add(c); r.trophy = c; }
    // 台下的觀眾：背對鏡頭、面向舞台
    const seats = []; for (let row = 0; row < 3; row++) for (let k = -9 + row % 2 * .5; k <= 9; k += 1) if (Math.random() < .86) { const a = k * .098, d = 12 + row * 1.45; seats.push({ x: Math.sin(a) * d, y: -.55 - row * .1, z: Math.cos(a) * d, yaw: a + Math.PI }); }
    this.crowd = animalCrowd(this.store, seats, this.time, this.joy, 1.15); scene.add(this.crowd.group);
  }
  /* container：頒獎台的區塊（會把畫布放在最底層）；labels：三個標籤元素，依名次 1、2、3 */
  attach(container, labels) {
    if (this.canvas.parentElement !== container) { container.prepend(this.canvas); container.addEventListener('click', () => this.skip()); }
    this.container = container; this.labels = labels;
    container.classList.toggle('ceremony', this.running);
    this.start();
  }
  get running() { return !calm && !!this.key && this.t < CEREMONY.end; }
  /* 點一下跳過典禮，直接看成績表 */
  skip() { if (!this.running) return; this.t = CEREMONY.end; for (const k of ['third', 'second', 'drum', 'first']) this.done.add(k); this.container.classList.remove('ceremony'); }
  /* places：依名次 [{ driver(動物 id), vehicle(0～2) }]，最多三個；沒有的名次留空台。id：哪一場（換場就重播）；play：要不要從頭播典禮 */
  async show(places, id = '', play = true) {
    const who = places.map(p => p ? p.driver + ':' + p.vehicle : '-').join('|'), key = id + '#' + who;
    if (key === this.key) return;
    const again = this.key.split('#')[0] === id && this.key;   // 同一場、只是名次更新：不重播
    this.key = key;
    if (!again) { this.t = play && !calm ? 0 : CEREMONY.end; this.done.clear(); if (this.t) for (const k of ['third', 'second', 'drum', 'first']) this.done.add(k); this.container?.classList.toggle('ceremony', this.running); }
    const ids = places.flatMap((p, i) => p ? [VEHICLES[p.vehicle] || VEHICLES[i], p.driver] : []).filter(Boolean);   // 礦車也要等：剛重新整理時還沒下載完
    try { await this.store.load(ids); } catch (e) { console.warn('頒獎台模型載入失敗', e); }
    if (key !== this.key) return;
    this.rigs.forEach((b, i) => {
      if (b.cart) { b.g.remove(b.cart); b.cart = b.actor = null; }
      const p = places[i];
      if (!p) return;
      try {
        const vehicle = VEHICLES[p.vehicle] || VEHICLES[i], cart = this.store.get(vehicle).root.clone(true);
        if (p.driver) {
          const asset = this.store.get(p.driver), driver = createStandingDriver(asset.root, vehicle, { id: p.driver, staticClip: asset.animations?.find(c => c.name === 'static') });
          cart.add(driver); cart.updateMatrixWorld(true);
          const rig = { driver, smile: null }; try { rig.smile = finishSmile({ ownedGeometry: [], ownedMaterials: [] }, driver); rig.smile.visible = true; } catch { /* 沒有笑容也沒關係 */ }
          b.actor = new DriverActor(rig, asset.animations); driver.position.y = .45;
        }
        cart.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
        b.g.add(cart); b.cart = cart;
      } catch (e) { console.warn('頒獎台', e); }
    });
  }
  start() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); } }
  cue(name, at) { if (this.t >= at && !this.done.has(name)) { this.done.add(name); this.onCue?.(name, this.container); } }
  frame(now) {
    this.raf = 0;
    const box = this.container;
    if (!box || !box.isConnected || !box.offsetParent) return;   // 成績頁收起來就停
    this.raf = requestAnimationFrame(t => this.frame(t));
    this.step(Math.min(.1, Math.max(0, (now - this.last) / 1000))); this.last = now;
  }
  step(dt) {
    const box = this.container, w = box.clientWidth, h = box.clientHeight, r = this.renderer, was = this.running;
    if (w < 10 || h < 10) return;
    if (this.canvas.width !== Math.round(w * r.getPixelRatio()) || this.canvas.height !== Math.round(h * r.getPixelRatio())) { r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.t += dt; const t = this.t, C = CEREMONY; this.time.value = (this.time.value + dt) % 1000;
    this.cue('third', C.third); this.cue('second', C.second); this.cue('drum', C.drum); this.cue('first', C.first);
    if (was && !this.running) box.classList.remove('ceremony');
    this.joy.value = lerp(this.joy.value, t > C.first ? 1 : t > C.drum ? .08 : t > C.third ? .5 : .15, 1 - Math.exp(-dt * 4));
    // 得獎者從天而降，彈一下；獎盃接著出現
    const at = [C.first, C.second, C.third];
    this.rigs.forEach((b, i) => {
      const u = t - at[i], shown = u > 0;
      if (b.cart) {
        b.cart.visible = shown;
        const land = bounce(u / .75); b.cart.position.y = (1 - land) * 9; b.cart.rotation.y = lerp(-1.6, i ? b.x > 0 ? -.32 : .32 : Math.sin(t * .8) * .22, smoothstep(u, 0, .7));
        b.actor?.update(dt, { ride: QUIET, speed: 0, tier: 0, moving: false, finished: true, side: 0, chased: 0 });
      }
      if (b.trophy) { const k = smoothstep(u, .8, 1.4); b.trophy.visible = !!b.cart && k > 0; b.trophy.scale.setScalar(Math.max(.001, k * (1 + .5 * Math.sin(k * Math.PI)))); b.trophy.position.y = 3.55 + .12 * Math.sin(t * 2 + i); b.trophy.rotation.y = t * 1.5 + i; }
    });
    // 光束：平常左右掃，鼓聲時亂掃，揭曉時全部打在那個人身上
    const hero = t > C.first ? 0 : t > C.drum ? -1 : t > C.second ? 1 : t > C.third ? 2 : -1, H = PLACES[hero];
    this.sun.intensity = lerp(this.sun.intensity, t > C.drum - .2 && t < C.first ? .7 : 2.5, 1 - Math.exp(-dt * 6));
    this.beams.forEach((b, i) => {
      const v = t > C.drum && t < C.first ? 5 : .9, a = t * v + i * 2.1, focus = H && (hero || t < C.end) ? .85 : 0;
      point(b, lerp(Math.sin(a) * 6, H?.x || 0, focus), lerp(3 + Math.cos(a * .7) * 4, (H?.h || 0) + 1.6, focus), lerp(2 + Math.cos(a) * 3, .2, focus));
      b.material.uniforms.uA.value = (i > 3 ? .34 : .2) * (t > C.drum ? 1.25 : 1);
    });
    // 煙火：冠軍揭曉時連放，之後每隔一陣子一發
    if (t > C.first && !calm) { this.fire = (this.fire ?? 0) - dt; if (this.fire <= 0) { this.fire = t < C.first + 6 ? .38 : 2.4 + Math.random() * 2; const s = Math.random() < .5 ? -1 : 1; this.works.burst(s * (7 + Math.random() * 14), 8 + Math.random() * 7, -12 - Math.random() * 8, 4 + Math.random() * 3.5, 0); } }
    this.shot(t, C); this.works.update(dt, h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))));
    r.render(this.scene, this.camera);
    if (this.glow !== false) (this.post ??= new Post(r)).render([{ grade: GRADES.podium }]);   // 燈泡、煙火的光暈
    // 標籤跟著台子正面；太擠時左右兩塊往外讓，不壓到中間那塊
    let midX = 0, midW = 0;
    this.labels.forEach((el, i) => {
      const b = this.rigs[i];
      if (!el || !b) return;
      this._v.set(b.x, -.02, 2.4).project(this.camera);
      const half = el.offsetWidth / 2 + 6, full = el.offsetHeight + 12, off = Math.abs(this._v.x) > 1.02;   // 台子出鏡就不顯示名牌
      let x = (this._v.x + 1) / 2 * w;
      if (!i) { x = clamp(x, half, w - half); midX = x; midW = half; } else if (!off) x = clamp(b.x < 0 ? Math.min(x, midX - midW - half) : Math.max(x, midX + midW + half), half, w - half);
      el.style.left = x + 'px';
      el.style.top = Math.min((1 - this._v.y) / 2 * h, h - full) + 'px';
      el.style.opacity = !off && t > at[i] + .7 && (i === 0 || t < C.drum || t > C.first + 4.2) ? 1 : 0;
    });
  }
  /* 鏡頭：開場從高處降下來 → 看第三、第二名 → 鼓聲時往中間推 → 冠軍特寫 → 拉回全景慢慢擺 */
  shot(t, C) {
    const cam = this.camera, narrow = Math.max(1, 1.75 / cam.aspect), k = smoothstep(t, 0, 1.6), sway = Math.sin(t * .22) * .2;
    const P = this._v.set(Math.sin(sway) * 22 * narrow, 5.4, Math.cos(sway) * 22 * narrow), L = this._l.set(0, 2.6, 0);
    if (t < C.end + 1.5 && !calm) {
      const mix = (x, y, z, lx, ly, lz, f) => { P.x = lerp(P.x, x, f); P.y = lerp(P.y, y, f); P.z = lerp(P.z, z, f); L.x = lerp(L.x, lx, f); L.y = lerp(L.y, ly, f); L.z = lerp(L.z, lz, f); };
      mix(0, 13, 30, 0, 4, 0, 1 - k);
      mix(6.4, 3.4, 11, 4, 2.4, 0, smoothstep(t, C.third - .5, C.third + .2) * (1 - smoothstep(t, C.second - .6, C.second + .1)));
      mix(-6.4, 3.9, 11, -4, 2.9, 0, smoothstep(t, C.second - .6, C.second + .1) * (1 - smoothstep(t, C.drum - .3, C.drum + .5)));
      const push = smoothstep(t, C.drum, C.first), hold = 1 - smoothstep(t, C.first + 3.2, C.first + 5); mix(Math.sin((t - C.first) * .5) * 4 * smoothstep(t, C.first, C.first + 1), 4.7, lerp(16, 11.2, push) * Math.min(narrow, 1.15), 0, 4.4, 0, smoothstep(t, C.drum - .3, C.drum + .5) * hold);
    }
    const shake = t > C.first + .4 && t < C.first + 1 ? (C.first + 1 - t) * .16 : 0;
    cam.position.set(P.x + (Math.random() - .5) * shake, P.y + (Math.random() - .5) * shake, P.z); cam.lookAt(L);
  }
}
const QUIET = { curve: 0, acc: 0, hop: 0, air: 0, landed: 0 };
