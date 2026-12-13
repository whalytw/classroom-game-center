/* 數學實驗室 — 3D 吉祥物（平板用）
   mascot.js 在 M.live3d 開啟時，把每個吉祥物包成 <span class="m3d" data-pose="表情">（裡面仍是靜態圖）。
   這裡用一個 WebGL 繪圖器輪流畫出每個位置的角色，再複製到該位置自己的小畫布上——
   所以吉祥物仍跟著原本的版面、CSS 動畫、圖層順序走，3D 失敗時就繼續顯示靜態圖。
   同一個外框（提示列頭像、跳出的吉祥物、待機畫面、總分畫面）沿用同一隻角色，換表情時動作會淡入淡出。 */
import * as THREE from '../vendor/three-mod/three.module.js';
import { GLTFLoader } from '../vendor/three-mod/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/three-mod/SkeletonUtils.js';

const LG = window.LG;
const DIR = 'assets/mascot3d/';

/* 表情 → 動作（once：播幾次後轉成 then 的循環動作） */
const POSE = {
  idle: { clip: 'Idle_A' },
  nervous: { clip: 'Idle_B', speed: 1.5 },
  think: { clip: 'Interact', speed: 0.9 },
  cheer: { clip: 'Waving' },
  happy: { clip: 'Cheering', once: 1, then: 'Idle_A' },
  fever: { clip: 'Ranged_Magic_Spellcasting', once: 3, then: 'Cheering' },
  oops: { clip: 'Hit_A', once: 1, then: 'Idle_A' },
  win: { clip: 'Jump_Full_Long', once: 1, then: 'Cheering' }
};
/* 鏡頭：full 全身（角色高約 2.2～2.75）、face 頭和肩膀（提示列的小頭像） */
const VIEW = {
  full: { y: 1.36, half: 1.52, x: 0.22 },
  face: { y: 1.78, half: 0.98, x: 0.12 }
};
const FOV = 26, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

let R = null, scene = null, cam = null, src = null, clips = {};
let bufW = 0, bufH = 0, last = 0, slowFrames = 0, cap = 60;
const rigs = new Map();     // 外框元素 → 角色
const pool = [];            // 用完的角色（重複使用，免得每次跳出來都重新複製）

class Rig {
  constructor() {
    this.root = SkeletonUtils.clone(src);
    this.root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    this.mixer = new THREE.AnimationMixer(this.root);
    this.cur = null; this.pose = null; this.then = null;
    this.mixer.addEventListener('finished', e => { if (e.action === this.cur && this.then) this.play(this.then, 0, 1, 0.3); });
    this.cv = document.createElement('canvas');
    this.cv.className = 'm3d-cv';
    this.ctx = this.cv.getContext('2d');
  }
  setPose(p) {
    if (p === this.pose) return;
    this.pose = p;
    const d = POSE[p] || POSE.idle;
    this.then = d.once ? d.then : null;
    this.play(d.clip, d.once || 0, d.speed || 1, this.cur ? 0.22 : 0);
  }
  play(name, times, speed, fade) {
    const clip = clips[name];
    if (!clip) return;
    const a = this.mixer.clipAction(clip);
    const prev = this.cur;
    a.reset();
    a.setEffectiveTimeScale(speed);
    a.setEffectiveWeight(1);
    a.setLoop(THREE.LoopRepeat, times > 0 ? times : Infinity);
    a.clampWhenFinished = times > 0;
    if (prev && prev !== a && fade > 0) { a.fadeIn(fade); prev.fadeOut(fade); }
    else if (prev && prev !== a) prev.stop();
    a.play();
    this.cur = a;
  }
  reset() {
    this.mixer.stopAllAction();
    this.cur = null; this.pose = null; this.then = null;
    this.cv.remove();
  }
}

function setupRenderer() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.setPixelRatio(1);
  R.setClearColor(0x000000, 0);
  R.autoClear = false;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x4a4056, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2.5, 5, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe0ff, 1.3); rim.position.set(-4, 3, -3); scene.add(rim);
  cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
}

function stop() {
  failed = true;
  LG.mascot.live3d = false;
  document.querySelectorAll('.m3d.on').forEach(el => el.classList.remove('on'));
  rigs.forEach(r => r.reset()); rigs.clear();
  R = null;
}

function pixelRatio() {
  const q = Number(LG.settings && LG.settings.data.renderScale) || 1;
  return Math.min(window.devicePixelRatio || 1, 2) * Math.min(Math.max(q, 0.5), 1);
}

function draw(rig, el) {
  // 用版面大小（不含 CSS 縮放），CSS 的彈跳縮放會自然套在小畫布上
  const pr = pixelRatio();
  const w = Math.round(el.offsetWidth * pr), h = Math.round(el.offsetHeight * pr);
  if (w < 4 || h < 4) return;
  if (w > bufW || h > bufH) { bufW = Math.max(bufW, w); bufH = Math.max(bufH, h); R.setSize(bufW, bufH, false); }
  const v = rig.view;
  cam.aspect = w / h;
  const dist = v.half / TAN / Math.min(1, cam.aspect);
  cam.position.set(v.x * dist, v.y + 0.12 * dist / 6, dist);
  cam.lookAt(0, v.y, 0);
  cam.updateProjectionMatrix();
  R.setViewport(0, 0, w, h);
  R.setScissor(0, 0, w, h);
  R.setScissorTest(true);
  R.clear();
  scene.add(rig.root);
  R.render(scene, cam);
  scene.remove(rig.root);
  if (rig.cv.width !== w || rig.cv.height !== h) { rig.cv.width = w; rig.cv.height = h; }
  else rig.ctx.clearRect(0, 0, w, h);
  rig.ctx.drawImage(R.domElement, 0, bufH - h, w, h, 0, 0, w, h);
}

function frame(now) {
  if (!R) return;
  requestAnimationFrame(frame);
  const gap = now - last;
  if (gap < 1000 / cap - 3) return;
  const dt = Math.min(gap, 100) / 1000;
  last = now;
  // 平板太吃力時降到每秒 30 張
  if (cap === 60) { slowFrames = gap > 26 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 40) cap = 30; }
  const seen = new Set();
  document.querySelectorAll('.m3d').forEach(el => {
    const box = el.parentElement;
    if (!box || seen.has(box)) return;
    seen.add(box);
    let rig = rigs.get(box);
    if (!rig) {
      rig = pool.pop() || new Rig();
      rig.view = box.classList.contains('ava') ? VIEW.face : VIEW.full;
      rigs.set(box, rig);
    }
    if (rig.cv.parentNode !== el) { el.appendChild(rig.cv); el.classList.add('on'); }
    rig.setPose(el.dataset.pose || 'idle');
    rig.mixer.update(dt);
    if (el.offsetParent !== null) draw(rig, el);
  });
  rigs.forEach((rig, box) => { if (!seen.has(box)) { rigs.delete(box); rig.reset(); pool.push(rig); } });
}

/* 依設定開關：吉祥物開啟且選「冒險者」時才用 3D；第一次需要時才載入角色與動作，失敗就一直用靜態圖 */
let loading = null, failed = false;
function redraw() {
  if (LG.game) new Set(LG.game.zones).forEach(z => { if (z && z.state === 'idle') z.showIdle(); });
}
export function sync() {
  const M = LG.mascot;
  if (!M) return;
  const want = !failed && M.enabled() && M.setId() === 'adv' && new URLSearchParams(location.search).get('m3d') !== '0';
  if (!want) { if (M.live3d) { M.live3d = false; redraw(); } return; }
  if (R) { if (!M.live3d) { M.live3d = true; redraw(); } return; }
  if (!loading) loading = load().finally(() => { loading = null; });
}

async function load() {
  const M = LG.mascot;
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) { failed = true; return; }
    const ch = M.charOf(0);
    const ver = encodeURIComponent(LG.VERSION || '');
    const [gltf, json] = await Promise.all([
      new GLTFLoader().loadAsync(`${DIR}${ch.id}.glb?v=${ver}`),
      fetch(`${DIR}anims.json?v=${ver}`).then(r => { if (!r.ok) throw new Error('anims ' + r.status); return r.json(); })
    ]);
    src = gltf.scene;
    clips = {};
    json.forEach(j => { const c = THREE.AnimationClip.parse(j); clips[c.name] = c; });
    setupRenderer();
    requestAnimationFrame(t => { last = t; frame(t); });
    sync();   // 載入期間設定可能又改了：照目前設定決定要不要顯示
  } catch (e) {
    console.warn('3D 吉祥物無法載入，改用靜態圖', e);
    failed = true;
    R = null;
  }
}
