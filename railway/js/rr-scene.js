/* 礦車競速（Classroom Game Center 版）— 3D 場景
   把 math-railway-race 的引擎（engine/ 資料夾，原封不動複製）包成一個元件，畫法照原版 app.js：
   - 環形競速：三圈螺旋軌道，三台車在相鄰的三圈上並排（有彎道、跨線高架橋）；也可選直線競速
   - 異次元（傳送門、太空軌道）、雙翼飛機表演、橋隧、遠山雲層、地形比例、場景物件數都照原版設定
   - 平板：一個鏡頭跟著中間車道（自己的車），左右車道是最接近自己的兩位同學
   - 大螢幕：三格分割畫面，各跟一條車道（轉播前三名）
   3D 模型、貼圖從 math-railway-race 的 GitHub Pages 網站載入（同一個網域，不必複製 90 MB 的模型）。 */
import * as THREE from 'three';
import { AssetStore, RailWorld, createAtmosphere } from '../engine/world.js?v=rr42';
import { anchorCamera, partitionViewports } from '../engine/presentation.js?v=13.0.0';
import { clamp, lerp, randomGenerator } from '../engine/core.js?v=13.0.0';
import { randomMix } from '../engine/biome-blend.js?v=13.0.0';
import { RaceRift } from '../engine/rift-world.js?v=rr42';
import { inRift } from '../engine/rift-rules.js?v=30';
import { takeChores } from './rr-rift-land.js?v=rr42';
import { deepSeaEnvironment } from './rr-deepsea.js?v=rr42';
import { candyEnvironment, CASTLE_ID } from './rr-candy.js?v=rr42';
import { dinoEnvironment, REX_ID } from './rr-dino.js?v=rr42';
import { DINO_MODELS } from './rr-dinosaurs.js?v=rr42';
import { DOLPHIN_ID, TURTLE_ID, BOTTLENOSE_ID, SHARK_ID, CLOWNFISH_ID, CRAB_ID } from './rr-sealife.js?v=rr42';
import { SEA_PACK_ID, SEA_ANIMALS_ID } from './rr-reef.js?v=rr42';
import { skyEnvironment } from './rr-sky.js?v=rr42';
import { spaceLandmark } from './rr-space-landmark.js?v=rr42';
import { CartFx } from './rr-fx.js?v=rr42';
import { Ride, DriverActor } from './rr-ride.js?v=rr42';
import { RiftPlay } from './rr-rift-play.js?v=rr42';
import { useTerrainCache, terrainKey } from './rr-terrain-cache.js?v=rr42';
import { addJetFlames, tuneJetFlames } from './rr-jet.js?v=rr42';
import { dressLandscape, freezeStatic } from './rr-landscape.js?v=rr42';
import { BALLOON_ID, loadBalloons } from './rr-balloons.js?v=rr42';
import { LAND_ANIMALS_ID, loadLandAnimals } from './rr-land-animals.js?v=rr42';
import { DRAGON_ID } from './rr-dragon.js?v=rr42';
import { FESTIVAL_ID, FinishLine, loadFestival, clearFinish } from './rr-finish.js?v=rr42';
import { PLANTS_ID, SEA_PLANTS_ID, RIFT_PLANTS_ID, loadPlants } from './rr-plants.js?v=rr42';
import { SKY_BEASTS_ID } from './rr-sky-isles.js?v=rr42';
import { CANDY_FOODS_ID } from './rr-candy-foods.js?v=rr42';
import { balanceBiomes } from './rr-biomes.js?v=rr42';
import { enrichGround, useBallast } from './rr-ground.js?v=rr42';
import { Weather } from './rr-weather.js?v=rr42';
import { Stations } from './rr-stations.js?v=rr42';
import { Horizon } from './rr-horizon.js?v=rr42';
import { Post, GRADES } from './rr-post.js?v=rr42';
import { RiftLight } from './rr-rift-light.js?v=rr42';
import { lightRails, addFarModels, setDetail, cartDetail, farther } from './rr-lod.js?v=rr42';
import { Pace, LEVELS, GRADED, patchToneMapping } from './rr-pace.js?v=rr42';
import { mergeFar } from './rr-merge.js?v=rr42';
import { Warmer } from './rr-warm.js?v=rr42';
import { ownBindings, shareMaterials, weldAll, singlePass, mergeTies } from './rr-tune.js?v=rr42';

/* 異次元主題 → 場景（空的 = 原版宇宙） */
export const RIFT_ENVIRONMENTS = { space: null, deepsea: deepSeaEnvironment, candy: candyEnvironment, dino: dinoEnvironment, sky: skyEnvironment };
export const RIFT_EXTRAS = { space: spaceLandmark };
export const RIFT_MODELS = { deepsea: ['RR_Shipwreck', 'RR_Blue-Whale', DOLPHIN_ID, TURTLE_ID, BOTTLENOSE_ID, SHARK_ID, CLOWNFISH_ID, CRAB_ID, SEA_PACK_ID, SEA_ANIMALS_ID, SEA_PLANTS_ID], space: ['RR_Battleship'], sky: ['RR_Sky-Islands', SKY_BEASTS_ID, BALLOON_ID, DRAGON_ID, RIFT_PLANTS_ID], candy: [CASTLE_ID, CANDY_FOODS_ID, RIFT_PLANTS_ID], dino: [...DINO_MODELS, REX_ID, RIFT_PLANTS_ID] };   // 恐龍、沉船、藍鯨、海豚、海龜、戰艦、浮空島、熱氣球、獄炎魔龍、糖果與食物：要進那個異次元時才下載
/* 載不到的就跳過（場景會用程式產生的代替） */
export const loadRiftModels = (store, theme) => Promise.all((RIFT_MODELS[theme] || []).map(id => store.load([id]).catch(e => console.warn('異次元模型沒有載入', id, e))));
import { Airshow } from '../engine/airshow.js?v=30';

/* ---------- 模型來源 ---------- */
const ASSET_BASE = (() => {
  const q = new URLSearchParams(location.search).get('assets');
  if (q) return q.endsWith('/') ? q : q + '/';
  if (location.hostname === 'whalytw.github.io') return '/math-railway-race/';
  return 'https://whalytw.github.io/math-railway-race/';
})();
export const assetUrl = p => new URL(p, new URL(ASSET_BASE, location.href)).href;
globalThis.RR_ASSET_BASE = assetUrl('./');   // 異次元的材質、太空船模型也從這裡讀

/* 素材離線快取：註冊 railway/sw.js，素材清單版本換了就換一份快取（網址加 ?nocache=1 可關掉） */
let cacheAsked = false;
export function enableAssetCache(version) {
  if (cacheAsked || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  cacheAsked = true;
  if (new URLSearchParams(location.search).has('nocache')) { navigator.serviceWorker.getRegistrations().then(l => l.forEach(r => r.unregister())).catch(() => {}); return; }
  const url = new URL('../sw.js', import.meta.url);
  url.searchParams.set('v', String(version || 1)); url.searchParams.set('base', assetUrl('./'));
  navigator.serviceWorker.register(url.href, { scope: new URL('../', import.meta.url).pathname }).catch(e => console.warn('素材快取沒有啟用', e));
  navigator.storage?.persist?.().catch(() => {});   // 請瀏覽器不要自動清掉
}

let manifestPromise = null;
export function loadManifest() {
  if (!manifestPromise) manifestPromise = fetch(new URL('../asset-manifest.json?v=rr42', import.meta.url)).then(r => {
    if (!r.ok) throw new Error('找不到 3D 模型清單（asset-manifest.json）。');
    return r.json();
  }).then(m => {
    for (const info of Object.values(m.models)) {
      if (info.url) info.url = assetUrl(info.url);
      if (info.lod?.url) info.lod.url = assetUrl(info.lod.url);
      if (info.preview) info.preview = assetUrl(info.preview);
    }
    for (const id of m.drivers || []) if (m.models[id]) m.models[id].preview = new URL('../assets/portraits/' + id + '.webp', import.meta.url).href;   // 動物頭像：用自己拍的清楚版（原本只有 64 像素）
    return m;
  });
  return manifestPromise;
}

export const VEHICLES = ['Vehicle_Minecart_GoldenOak_001', 'Vehicle_Minecart_AzureLake_001', 'Vehicle_Minecart_RedCopper_001'];
/* 沒選動物的同學：依座號固定一隻（24 種輪流） */
export function driverForSeat(manifest, seat) {
  const list = manifest?.drivers;
  if (!list?.length) return null;
  return list[((Number(seat) || 1) * 7 + 3) % list.length];
}
/* rrPos 裡的 drv（動物編號）→ 模型代號；沒有就依座號 */
export function driverOf(manifest, p) {
  if (!manifest?.drivers) return null;
  const i = Number(p?.drv);
  return Number.isInteger(i) && i >= 0 && i < manifest.drivers.length ? manifest.drivers[i] : driverForSeat(manifest, p?.seat);
}
export function driverName(manifest, id) { return manifest?.models?.[id]?.name?.replace(/^方塊/, '') || ''; }

/* 由地圖種子決定地形組合（所有平板、大螢幕算出來都一樣） */
export function mixForSeed(seed) {
  const random = randomGenerator(String(seed) + ':classroom-mix');
  return randomMix(random, 2 + Math.floor(random() * 3));
}

/* ---------- 車頂名牌 ---------- */
function makeTag() {
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 10;
  return { canvas, texture, material, sprite, text: '' };
}
function drawTag(tag, title, sub, colour) {
  const key = title + '|' + sub + '|' + colour;
  if (tag.text === key) return;
  tag.text = key;
  const g = tag.canvas.getContext('2d'), w = tag.canvas.width, h = tag.canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(12,22,38,.82)';
  g.beginPath(); g.roundRect(6, 6, w - 12, h - 30, 26); g.fill();
  g.beginPath(); g.moveTo(w / 2 - 16, h - 25); g.lineTo(w / 2 + 16, h - 25); g.lineTo(w / 2, h - 4); g.closePath(); g.fill();
  g.lineWidth = 6; g.strokeStyle = colour;
  g.beginPath(); g.roundRect(6, 6, w - 12, h - 30, 26); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = '800 52px "Microsoft JhengHei","Noto Sans TC",sans-serif';
  g.fillText(title, w / 2, sub ? 40 : 55);
  if (sub) { g.fillStyle = colour; g.font = '700 28px "Microsoft JhengHei","Noto Sans TC",sans-serif'; g.fillText(sub, w / 2, 80); }
  tag.texture.needsUpdate = true;
}

const UP = new THREE.Vector3(0, 1, 0), EXPOSURE = 1.05;
const LOW = { detail: .5, view: .75, res: 1, fx: .4, post: false };   // 「低」畫質（解析度另外減半）
const v4 = p => ({ x: p.x, y: p.y, width: p.width, height: p.height });
const SLOW = 3;   // 衝線慢動作幾秒

/* ---------- 場景 ---------- */
export class RaceScene {
  /* canvas：畫布；opts.views：要畫的車道（平板 [1]，大螢幕 [0,1,2]）；opts.camera：'aerial' | 'chase' */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.viewLanes = opts.views || [1];
    this.cameraMode = opts.camera || 'aerial';
    this.tagScale = opts.tagScale || 1;
    this.world = null; this.views = []; this.lanes = [];
    this.mode = 'preview'; this.clock = 0; this.previewTime = 0; this.raceSeconds = 0;
    this.visibilityElapsed = 100; this.filteredFrame = 1 / 60;
    this.buildEpoch = 0; this.resolution = 0.75; this.roundId = null;
    this.roundRandom = Math.random;
    this.aerialSpan = 32;
    this.fxLanes = opts.fx || [];          // 哪幾條車道要答題特效（平板：自己的車）
    this.quality = opts.quality || 'mid';  // 畫質：auto / high / mid / low
    this.autoSlow = 0; this.pace = new Pace(() => this.applyPace());   // 「自動」畫質的等級（rr-pace.js）
    this._v = { desired: new THREE.Vector3(), look: new THREE.Vector3(), eye: new THREE.Vector3(), dir: new THREE.Vector3(),
      portal: new THREE.Vector3(), portalLook: new THREE.Vector3(), size: new THREE.Vector2() };
  }

  async init() {
    this.manifest = await loadManifest();
    enableAssetCache(this.manifest.version);
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = EXPOSURE;
    patchToneMapping(); renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search);   // 檢查編譯結果會逼瀏覽器停下來等，平常不檢查
    this.warmer = new Warmer(renderer);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // 真正的開關是太陽的 castShadow（見 shadows）
    renderer.setClearColor('#b9cebd');
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.atmosphere = createAtmosphere(this.scene, renderer);
    this.weather = new Weather(this); this.weather.level = this.fxLevel;   // 天色與天氣
    this.store = new AssetStore(this.manifest);
    for (const id of [...Object.values(RIFT_MODELS).flat(), LAND_ANIMALS_ID, PLANTS_ID, FESTIVAL_ID]) this.manifest.models[id] ??= { url: new URL(`../assets/models/${id.slice(3).toLowerCase()}.glb?v=3`, import.meta.url).href };
    for (const load of [loadPlants, loadBalloons, loadLandAnimals]) load(this.store).then(m => { if (m) for (const p of m.parts) if (p.material.map) renderer.initTexture(p.material.map); });   // 地球賽道旁的植物、熱氣球與動物：先載好，貼圖先送進顯示卡
    loadFestival(this.store);   // 大型終點與頒獎舞台
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onError?.(new Error('3D 畫面中斷（記憶體不足）。請重新整理，或請老師把「場景物件數」調低。')); });
    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement || this.canvas);
    return this;
  }

  /* 渲染解析度（老師的設定；不用重鋪賽道） */
  setResolution(r) { this.resolution = Number(r) || 0.75; this.resize(); }
  /* 平板自己的畫質：high = 至少原尺寸、mid = 老師設定、low = 一半解析度＋看近一點＋粒子少、auto = 從老師設定開始，跑不動就一級一級降（見 rr-pace.js） */
  setQuality(q) {
    this.quality = ['auto', 'high', 'mid', 'low'].includes(q) ? q : 'auto';
    this.postTired = this.postKeep = false; this.postTrial = null; this.autoSlow = this.postSlow = 0;
    for (const rift of this.rifts?.values() || []) rift.light?.shadows(this.shadows);
    this.pace.reset(2); this.applyPace();
  }
  /* 這一級畫質的內容：高、中、低固定，自動看 rr-pace.js 現在在哪一級 */
  get tier() { return this.quality === 'auto' ? this.pace.now : this.quality === 'low' ? LOW : LEVELS[0]; }
  applyPace() {
    if (this.weather) { this.weather.level = this.fxLevel; this.world?.horizon?.setLevel(this.fxLevel); }
    for (const l of this.lanes) if (l.fx) l.fx.level = this.fxLevel;
    setDetail(this.world, this.detail);
    if (!this.postActive) this.post?.release();
    this.resize(); this.onPace?.(this.pace.level);
  }
  /* 光暈與調色：跑不動（連續 3 秒低於約 38 FPS）先關掉試 3 秒；真的變快就不再開，沒變快（問題不在光暈）就打開，之後不再試 */
  setPost(on) { this.postOn = on !== false; this.postTired = this.postKeep = false; this.postTrial = null; if (!this.postOn) this.post?.release(); }
  get postActive() { return this.postOn !== false && !this.postTired && this.tier.post; }
  finishFrame(list) { if (this.postActive) (this.post ??= new Post(this.renderer)).render(list); }
  gradeFor(view) { return GRADES[view.riftTrack ? view.riftTheme || 'space' : this.weather.name] || GRADES.day; }
  gradeOf(view) {
    const g = this.gradeFor(view);
    const boost = view.fx && !view.fx.reduced && !view.shot && this.mode === 'race' && !view.finished && view.present ? Math.min(1, (view.tier || 0) / 4) * clamp(((view.speed || 0) - 62) / 40, 0, 1) : 0;
    view.rush = lerp(view.rush || 0, boost, .06);
    return { viewport: v4(view.viewport), grade: !view.riftTrack && view.inTunnel > .5 ? GRADES.tunnel : g, rush: view.rush };
  }
  /* 天色：day／dawn／dusk／night／rain（見 rr-weather.js 的 skyFor） */
  setSky(name) { this.skyName = name; this.weather?.set(name); }
  /* 平板：自己的車在哪條車道（分組競賽時就是自己那一組的車道），鏡頭與答題特效跟著它 */
  setFocus(i) {
    if (this.viewLanes.length === 1 && this.viewLanes[0] === i && this.fxLanes.length === 1 && this.fxLanes[0] === i) return;
    this.viewLanes = [i]; this.fxLanes = [i];
    if (!this.world) return;
    for (const l of this.lanes) if (l.fx && l.index !== i) { l.fx.dispose(); l.fx = null; }
    const lane = this.lanes[i];
    if (!lane) return;
    lane.fx ??= new CartFx(lane.rig, this.fxLevel);
    this.views = [lane];
    this.resize(); this.snapCameras();
  }
  /* 大螢幕導播：暫時只畫某幾條車道（特寫時一條佔滿畫面），之後再換回三格 */
  setViews(list) {
    if (!this.world || list.join() === this.views.map(v => v.index).join()) return;
    this.viewLanes = list.slice();
    this.views = list.map(i => this.lanes[i]).filter(Boolean);
    this.resize();
  }
  /* 特寫鏡頭：'side' 從側面跟拍、'front' 在車前倒退拍、'orbit' 繞著車轉；null 回到一般鏡頭 */
  setShot(i, shot) {
    const lane = this.lanes[i];
    if (!lane || lane.shot === shot) return;
    lane.shot = shot; lane.shotTime = 0; lane.snapped = false;
  }
  /* 「高」畫質才開太陽陰影。物件的投影標記一律先設好，所以隨時可以開關，不必重鋪賽道 */
  get shadows() { return this.quality === 'high'; }
  get fxLevel() { return this.tier.fx; }
  /* 模型細緻度：多近才用細緻模型（1 = 標準） */
  get detail() { return this.quality === 'high' ? 1.35 : this.tier.detail; }
  get pixelRes() {
    const r = this.resolution;
    if (this.quality === 'high') return Math.max(r, 1);
    if (this.quality === 'low') return Math.min(r, .5);
    if (this.quality === 'auto') return Math.max(.4, r * this.tier.res);
    return r;
  }
  get fps() { return 1 / this.filteredFrame; }
  /* 「自動」：交給 rr-pace.js。「中」（大螢幕）：跑不動時先試著關光暈。「高」：連續 4 秒不到 28 FPS 就通知頁面（onSlow）改回自動 */
  autoQuality(dt) {
    if (document.hidden) return;
    if (this.quality === 'auto') { this.pace.update(dt); return; }
    if (dt > .5) return;
    const fps = this.fps;
    if (this.quality === 'high') {
      this.autoSlow = fps < 28 ? this.autoSlow + dt : 0;
      if (this.autoSlow > 4) { this.autoSlow = 0; this.onSlow?.(); }
      return;
    }
    if (this.quality !== 'mid' || this.postOn === false || this.postKeep) return;
    if (this.postTrial) {
      if ((this.postTrial.left -= dt) > 0) return;
      if (fps < this.postTrial.fps * 1.12) { this.postTired = false; this.postKeep = true; }
      this.postTrial = null;
    } else if (!this.postTired) {
      this.postSlow = fps < 38 ? (this.postSlow || 0) + dt : 0;
      if (this.postSlow > 3) { this.postSlow = 0; this.postTired = true; this.postTrial = { left: 3, fps }; }
    }
  }

  /* map：rr-common 的 mapOf(設定)；drivers：三條車道的動物；perf：大螢幕可覆寫物件數與可視距離 */
  async build(map, drivers, onProgress = () => {}, perf = {}) {
    const epoch = ++this.buildEpoch;
    const biomeMix = map.mix?.length ? map.mix : mixForSeed(map.seed);
    const loop = map.route !== 'straight';
    const config = {
      biomeMix, biomeA: biomeMix[0].biome, biomeB: biomeMix[1]?.biome || biomeMix[0].biome,
      routeMode: loop ? 'loop' : 'straight', turns: loop ? 3 : 1, length: map.length, stations: map.stations || 3, elevationLimit: map.elevation,
      fleet: VEHICLES.map((vehicle, i) => ({ vehicle, driver: drivers[i] || drivers[1] || this.manifest.drivers[i] })),
      vehicle: VEHICLES[1], driver: drivers[1],
      playable: true, riftChance: map.rift || 0,
      cameraDrone: false, droneShadow: false, airshowPlane: !!map.airshow, planeShadow: false, cloudRide: false, cloudShadow: false,
      density: perf.density ?? map.density, viewDistance: perf.view ?? map.view, resolution: this.resolution,
      shadows: true, sceneryShadows: true, shadowQuality: 'near', features: map.features !== false, skyline: map.skyline !== false,
      sleeperFilter: true, sleeperSpacing: 0.75, seed: String(map.seed)
    };
    const next = new RailWorld(this.scene, this.store, config);
    balanceBiomes(next);   // 地景照軌道長度分配
    clearFinish(next);
    next.group.visible = false;
    lightRails(next); useBallast(next);
    const terrain = useTerrainCache(next, terrainKey(config, this.manifest.version));   // 同一張地圖第二次起直接讀存好的地面
    try {
      const say = (p, text) => { if (epoch === this.buildEpoch) onProgress(p, text); };
      await next.build((p, text) => say(p * .95, p < 1 ? text : '種樹種花、放牛放羊…'));
      try { enrichGround(next); } catch (e) { console.warn('地面細節沒有套用', e); }
      for (const o of next.group.children) if (o.isSprite && o.scale.x === 9.6) o.position.y += 3.6;   // 車站的站名看板原本和跟車鏡頭一樣高，經過時會遮住整個畫面：抬到鏡頭上方
      if (epoch === this.buildEpoch) await dressLandscape(next).catch(e => console.warn('豐富地景失敗，改用原本的地景', e));
      const festival = await Promise.race([loadFestival(this.store), new Promise(r => setTimeout(r, 9000, null))]);
      if (festival && epoch === this.buildEpoch) try { next.finish = new FinishLine(next, this.store); } catch (e) { console.warn('大型終點蓋不起來，改用原本的拱門', e); }
      if (festival && epoch === this.buildEpoch) try { next.halts = new Stations(next, this.store); } catch (e) { console.warn('車站沒有加上候車的動物', e); }
      if (config.skyline && epoch === this.buildEpoch) try { next.horizon = new Horizon(next, this.weather.noise); } catch (e) { console.warn('遠景沒有套用，改用原本的遠山', e); }
      if (epoch === this.buildEpoch) { addFarModels(next); await this.slim(next); }
      say(1, '旅程準備就緒');
    } catch (e) { next.finish?.dispose(); next.halts?.dispose(); next.dispose(); throw e; }
    if (epoch !== this.buildEpoch) { next.finish?.dispose(); next.halts?.dispose(); next.dispose(); return false; }
    this.terrainCached = terrain.hit;
    for (const l of this.lanes) l.fx?.dispose();
    this.dropGhost();
    if (this.world) { this.world.finish?.dispose(); this.world.halts?.dispose(); this.world.dispose(); }
    this.world = next;
    this.roundId = null;

    setDetail(next, this.detail); freezeStatic(next);
    addJetFlames(next);   // JET 4、5 的火焰
    // 每場比賽用同一個「場次亂數」：所有平板、大螢幕抽到的異次元、飛機表演都一樣
    const random = () => this.roundRandom();
    this.lanes = next.carts.map((rig, i) => {
      const tag = makeTag();
      tag.sprite.position.set(0, 4.3, 0);
      tag.sprite.scale.set(5.2 * this.tagScale, 2.08 * this.tagScale, 1);
      tag.sprite.visible = false;
      rig.root.add(tag.sprite);
      next.ownedTextures.push(tag.texture); next.ownedMaterials.push(tag.material);
      const camera = new THREE.PerspectiveCamera(57, 1, 0.12, 18000);
      camera.layers.enable(i + 1);
      return {
        index: i, rig, camera, label: tag, driverId: drivers[i],
        present: i === 1, distance: 0, speed: 0, tier: 0, finished: false, coast: 0,
        // 原版引擎（異次元、飛機表演）讀的欄位
        quiz: { distance: 0, finished: null, coastTime: 0, caps: [75, 90, 100] },
        state: { distance: rig.departure, speed: 0, elapsed: 0 },
        motion: { distance: rig.departure, odometer: 0, speed: 0 },
        offset: new THREE.Vector3(), lookOffset: new THREE.Vector3(), smoothLook: new THREE.Vector3(),
        snapped: false, viewport: { x: 0, y: 0, width: 1, height: 1 }, riftTrack: null,
        rift: null, riftTheme: null,  // 這條車道這場要進的異次元（每位學生各自抽）
        fx: this.fxLanes.includes(i) ? new CartFx(rig, this.fxLevel) : null
      };
    });
    // 每種異次元一個場景，用到才建立；原版引擎（飛機表演）讀 world.rift 時看的是這個總管
    const rifts = this.rifts = new Map();
    next.rift = config.riftChance > 0 ? {
      inside: view => !!view.rift?.inside(view),
      clearance: (x, y, z, pad) => { let v = y; for (const r of rifts.values()) v = Math.max(v, r.clearance(x, y, z, pad)); return v; },
      draw: { get result() { return [...rifts.values()].some(r => r.draw.result && r.users.size > 0); } },
      blocksFlight: () => false,
      dispose: () => { for (const r of rifts.values()) r.dispose(); rifts.clear(); }
    } : null;
    this.prepareQueue = Promise.resolve();
    next.airshow = config.airshowPlane ? new Airshow(next, random) : null;
    this.views = this.viewLanes.map(i => this.lanes[i]);
    next.group.visible = true;
    this.renderer.renderLists.dispose();
    this.atmosphere.setShadowProfile(next.shadowProfile);
    this.atmosphere.setTerrainHaze(next.skyColor()); this.weather.bind(next);
    for (const l of this.lanes) this.placeLane(l, 0);
    this.resize();
    this.snapCameras();
    await this.warmWorld(next, p => { if (epoch === this.buildEpoch) onProgress(1, '最後準備… ' + Math.round(p * 100) + '%'); }).catch(e => console.warn('沒有預先準備', e));
    return epoch === this.buildEpoch;
  }

  /* 趁載入畫面還在，先把地球這邊會用到的貼圖、著色程式、模型送進顯示卡，比賽中才不會第一次看到就頓一下（rr-warm.js） */
  async warmWorld(world, onProgress) {
    this.scene.updateMatrixWorld(); this.applyEnvironment(this.views[0]);
    await this.warmer.run(this.scene, { portal: !!world.rift, ms: 30, alive: () => world === this.world && !world.disposed, onProgress });
  }

  /* 省繪圖指令與頂點運算，畫面不變（rr-tune.js） */
  async slim(world) {
    weldAll(world.group); shareMaterials(world.group); singlePass(world.group, /^CartContactShadow$/);
    world.afterVisibility = camera => farther(world, camera, this.detail);
    await mergeFar(world, () => new Promise(r => setTimeout(r, 0))).catch(e => console.warn('遠景沒有合併，改用原本的畫法', e));
    if (world.disposed) return;
    ownBindings(world.group, world.ownedGeometry, world.cullGroups);
  }
  /* 放棄正在鋪的賽道（老師又改回現在這張） */
  cancelBuild() { this.buildEpoch++; }
  get raceLength() { return this.world ? this.world.config.length * 1000 : 0; }
  get loop() { return this.world?.config.routeMode === 'loop'; }
  snapCameras() { for (const v of this.views) v.snapped = false; this.visibilityElapsed = 100; }

  /* 一場比賽開始：收起上一場的傳送門。誰進哪個異次元由 setLaneRift 個別指定 */
  async startRound(rid) {
    const world = this.world;
    if (!world || this.roundId === rid) return;
    this.roundId = rid;
    this.roundRandom = randomGenerator(world.config.seed + ':round:' + rid);
    world.airshow?.reset();
    this.resetRifts();
  }
  /* 回到準備狀態：收起傳送門 */
  endRound() {
    this.resetRifts();
    this.roundId = null;
  }
  resetRifts() {
    for (const lane of this.lanes) { this.assignRift(lane, null); lane.riftTheme = null; }
    for (const rift of this.rifts?.values() || []) { rift.exterior.visible = false; rift.portals?.reset(); rift.draw.result = false; rift.roundId = null; }
  }
  get riftThisRound() { return this.lanes.some(l => l.riftTheme); }

  /* 這條車道這場進哪個異次元（null = 不進）。平板：三條車道都跟自己一樣；大螢幕：各跟各的學生 */
  setLaneRift(index, theme) {
    const lane = this.lanes[index];
    if (!lane) return;
    theme = this.world?.rift && Object.hasOwn(RIFT_ENVIRONMENTS, theme) ? theme : null;
    if (lane.riftTheme === theme) return;
    lane.riftTheme = theme;
    this.assignRift(lane, null);
    if (!theme) return;
    const round = this.roundId;
    this.riftScene(theme).then(rift => {
      if (rift && lane.riftTheme === theme && this.roundId === round) this.assignRift(lane, rift);
    }).catch(err => console.warn('異次元預備失敗', err));
  }
  setAllRift(theme) { this.lanes.forEach((_, i) => this.setLaneRift(i, theme)); }

  assignRift(lane, rift) {
    const old = lane.rift;
    if (old === rift) return;
    if (old) { old.placeCart(lane, lane.rig.track); old.users.delete(lane); }
    lane.rift = rift;
    if (rift) rift.users.add(lane);
  }

  /* 建好異次元場景並裝上光影（異次元不受地球的天色影響，一律用原本的環境光） */
  lightRift(rift, chores = null) {
    takeChores(); rift.build(); const todo = takeChores(); if (chores) chores.push(...todo); else for (const work of todo) work();   // 地面的斜度與顏色：比賽中分次補（riftScene），其他時候馬上做完
    rift.scene.environment = this.weather.dayEnv; rift.light = new RiftLight(rift); rift.light.shadows(this.shadows);
    try { mergeTies(rift); weldAll(rift.scene); const shells = []; ownBindings(rift.scene, shells); shells.forEach(rift.own); } catch (e) { console.warn('異次元沒有瘦身', e); }   // 省繪圖指令（rr-tune.js）
  }
  /* 異次元場景很佔顯示卡記憶體：平板只留最近兩個（大螢幕四個），再久以前的丟掉，不然連玩幾場會越來越慢 */
  trimRifts(now) {
    for (const [theme, rift] of [...this.rifts]) {
      if (this.rifts.size <= this.viewLanes.length + 1) return;
      if (rift === now || rift.users.size || this.lanes.some(l => l.riftTheme === theme)) continue;
      this.rifts.delete(theme); rift.dispose();
    }
  }
  /* 某個主題的異次元場景：第一次用到時建立並預備（一次只預備一個，避免同時塞爆顯示卡） */
  async riftScene(theme) {
    const world = this.world;
    if (!world?.rift) return null;
    let rift = this.rifts.get(theme);
    if (!rift) {
      rift = new RaceRift(world, () => this.roundRandom(), { environment: RIFT_ENVIRONMENTS[theme], extras: RIFT_EXTRAS[theme] || null, users: new Set() });
    }
    this.rifts.delete(theme); this.rifts.set(theme, rift); this.trimRifts(rift);
    if (!rift.prepared) {
      rift.preparing ??= this.prepareQueue = this.prepareQueue.catch(() => {}).then(async () => {
        await loadRiftModels(this.store, theme);
        if (world !== this.world || rift.disposed) return;
        const alive = () => world === this.world && !rift.disposed, chores = [];
        if (!rift.scene) this.lightRift(rift, chores);
        for (const work of chores) { await new Promise(r => setTimeout(r, 0)); if (!alive()) return; work(); }
        await Promise.all([rift.sky.prepare(this.renderer, () => rift.disposed), rift.vessels.ready]);
        if (!alive()) return;
        rift.vessels.reset(randomGenerator(world.config.seed + ':rift-loading'), true);
        rift.play = new RiftPlay(rift, theme, this.raceLength);   // 收集品、主題大事件
        rift.scene.updateMatrixWorld(); rift.scene.matrixWorldAutoUpdate = false;
        await this.warmer.run(rift.scene, { extra: this.lanes.flatMap(l => [l.rig.root, l.rig.turbo?.root]), alive });   // 比賽進行中慢慢準備，每一格只做一點點（rr-warm.js）
        rift.prepared = alive();
      });
      await rift.preparing;
    }
    if (world !== this.world || rift.disposed || !rift.prepared) return null;
    if (!rift.play || rift.play.length !== this.raceLength) rift.play = new RiftPlay(rift, theme, this.raceLength);   // 收集品、主題大事件
    if (rift.roundId !== this.roundId) {
      rift.roundId = this.roundId;
      rift.exterior.visible = false;
      rift.portals?.reset();
      rift.draw.result = true;
      rift.configureRound();
    }
    return rift;
  }

  async setLaneDriver(index, id) {   // 換動物後 cartDetail 會自己重算
    const lane = this.lanes[index];
    if (!lane || !id || lane.driverId === id) return;
    lane.driverId = id;
    const world = this.world;
    await this.store.load([id]);
    if (world !== this.world || lane.driverId !== id || world.disposed) return;
    world.attachDriver(id, lane.rig);
  }

  /* state：{ present, distance(m，比賽里程), speed(km/h), tier, finished, coast(s), tag:{title, sub, colour} } */
  setLane(index, state) {
    const lane = this.lanes[index];
    if (!lane) return;
    const { tag: t, ...rest } = state;
    Object.assign(lane, rest);
    const show = !!lane.present;
    lane.rig.root.visible = show;
    if (t?.title) lane.title = t.title;
    if (t && show) { drawTag(lane.label, t.title, t.sub || '', t.colour || '#ffd34d'); lane.label.sprite.visible = true; }
    else if (t === null || !show) lane.label.sprite.visible = false;
  }

  placeLane(lane, elapsed, dt = 0) {
    const { rig } = lane, world = this.world;
    const d = this.shownDistance(lane, Math.max(0, lane.distance || 0));
    const racing = this.mode === 'race';
    lane.quiz.distance = d;
    lane.quiz.finished = lane.finished ? 1 : null;
    lane.quiz.coastTime = lane.coast || 0;
    lane.motion.odometer = d;
    lane.motion.distance = lane.state.distance = rig.departure + d;
    lane.motion.speed = lane.state.speed = (lane.speed || 0) / 3.6;
    lane.state.elapsed = elapsed;
    const rift = racing ? lane.rift : null;
    const track = rift ? rift.routeFor(lane) : rig.track;
    lane.rift?.placeCart(lane, track);
    const ride = lane.ride ??= new Ride(), going = racing && (lane.speed || 0) > 1;
    ride.update(dt, lane.motion.speed, track, lane.motion.distance, going);
    world.updateCart(lane.motion.distance, d, lane.speed > 1 ? 0.4 : 0, ride.y, rig, track);
    ride.apply(rig.root);
    if (rig.driver && lane.actor?.holder !== rig.driver) lane.actor = new DriverActor(rig, this.store.cache.get(rig.driver.userData.driver?.id || lane.driverId)?.animations);
    if (rig.turbo) {
      const tier = lane.present && !lane.finished ? lane.tier : 0;
      if (tier && tier !== lane._tier) rig.turbo.setTier(tier);
      if (Boolean(tier) !== Boolean(lane._tier)) rig.turbo.setEnabled(tier > 0, elapsed);
      lane._tier = tier;
      if (!lane.present) rig.turbo.root.visible = false;
      else { rig.turbo.update(elapsed, true); tuneJetFlames(rig.turbo, tier, elapsed); }
    }
    const k = this.tagScale * (this.cameraMode === 'aerial' && this.mode !== 'preview' ? 1.8 : 1);
    lane.label.sprite.scale.set(5.2 * k, 2.08 * k, 1);
    lane.label.sprite.position.y = 3.6 + 0.6 * k;
    if (rig.smile) {
      rig.smile.visible = !!lane.finished;
      rig.driver.position.y = lane.finished ? 0.45 * THREE.MathUtils.smoothstep(lane.coast || 0, 0, 1.2) : 0;
    }
    if (dt && lane.present) lane.actor?.update(dt, { ride, speed: lane.motion.speed, tier: lane.tier, moving: going, finished: !!lane.finished && racing, side: this.neighbourSide(lane), chased: lane.chased || 0 });
  }

  /* 畫面上的里程：平常就是真正的里程；衝線特寫時把剛剛那一刻用慢動作重播一次，再追上現在 */
  shownDistance(lane, d) {
    const L = this.raceLength, hist = lane.hist ??= [];
    if (!lane.finished) lane.finClock = null;
    else if (lane.finClock == null) { lane.finClock = this.clock; lane.finFrom = hist.length ? Math.min(hist[hist.length - 1][1], L) : L; }
    if (lane.finished && lane.still) d = lane.finFrom + (L + 17 - lane.finFrom) * (1 - Math.exp((lane.finClock - this.clock) / 1.1));   // 別人的車只知道到終點了：從畫面上的位置自己滑過終點停下來
    if (this.mode !== 'race') { hist.length = 0; lane.finale = null; return d; }
    const last = hist[hist.length - 1];
    if (last && (d < last[1] - 5 || d > last[1] + 60)) hist.length = 0;
    hist.push([this.clock, d]);
    while (hist.length > 2 && hist[0][0] < this.clock - 6) hist.shift();
    if (lane.askFinish) {   // 要播衝線特寫：等車子真的壓過終點線
      const cross = hist.find(h => h[1] >= L - .5), ask = lane.askFinish;
      if (cross) { lane.askFinish = null; lane.finale = { at: Math.max(hist[0][0], cross[0] - .55), t: 0, last: this.clock, next: ask.next }; lane.shot = null; this.setShot(lane.index, 'finish'); }
      else if (this.clock - ask.at > 2.5) lane.askFinish = null;
    }
    const f = lane.finale;
    if (!f) return d;
    f.at += (f.t < SLOW ? .3 : 1.7) * (this.clock - f.last); f.t += this.clock - f.last; f.last = this.clock;
    if (f.at >= this.clock) { lane.finale = null; if (lane.shot === 'finish') this.setShot(lane.index, f.next); return d; }
    let i = hist.length - 1; while (i > 0 && hist[i - 1][0] > f.at) i--;
    const b = hist[i], a = hist[Math.max(0, i - 1)], k = b[0] > a[0] ? clamp((f.at - a[0]) / (b[0] - a[0]), 0, 1) : 1;
    return lerp(a[1], b[1], k);
  }
  /* 那條車道的時間流速：衝線慢動作時小於 1 */
  timeScale(lane) { const f = lane.finale; return f ? (f.t < SLOW ? .3 : 1.7) : 1; }
  /* 衝線特寫：鏡頭在終點線後面往回看，倒回衝線前半秒、慢動作衝過終點門；next：播完換哪個鏡頭（null＝一般） */
  finishShot(i, next = null) {
    const lane = this.lanes[i];
    if (!lane || this.mode !== 'race' || !lane.hist?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    lane.askFinish = { next, at: this.clock };
    return true;
  }
  /* 超車特寫（平板）：真的並排時拍兩台車同框，不然拍自己車頭（動物在歡呼）；兩秒就切回來 */
  passShot(i, other) {
    const lane = this.lanes[i], r = this.lanes[other], w = this.world;
    if (!lane || lane.riftTrack || lane.shot || lane.finished || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const p = lane.rig.root.position, s = lane.rig.sample;
    if (w.structureAt(lane.motion.distance, 45, lane.rig) || (w.stationPasses || []).some(q => Math.hypot(q.x - p.x, q.z - p.z) < 75)) return false;   // 橋、隧道、車站旁邊會擋住
    let side = Math.random() < .5 ? 1 : -1, near = false;
    if (r?.present && !r.riftTrack) { const q = r.rig.root.position, dx = q.x - p.x, dz = q.z - p.z, across = dx * s.nx + dz * s.nz; near = Math.abs(across) < 40 && Math.abs(dx * s.tx + dz * s.tz) < 12; if (near) side = Math.sign(across) || 1; }
    lane.pass = { r, side, near }; this.setShot(i, 'pass');
    return true;
  }
  /* 旁邊有沒有並排的車：1 在自己的左邊（+x）、-1 在右邊、0 沒有 */
  neighbourSide(lane) {
    const p = lane.rig.root.position, s = lane.rig.sample;
    let best = 0, near = 45;
    for (const o of this.lanes) {
      if (o === lane || !o.present || !!o.riftTrack !== !!lane.riftTrack) continue;
      const q = o.rig.root.position, dx = q.x - p.x, dz = q.z - p.z, gap = Math.hypot(dx, dz);
      if (gap < near && Math.abs(dx * s.tx + dz * s.tz) < 14) { near = gap; best = Math.sign(dx * s.nx + dz * s.nz); }
    }
    return best;
  }

  resize() {
    if (!this.renderer || !this.world) return;
    const el = this.canvas, w = Math.max(50, el.clientWidth), h = Math.max(50, el.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, this.pixelRes);
    if (pr !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(this._v.size);
    const ports = partitionViewports(this._v.size.x, this._v.size.y, this.renderer.getPixelRatio(), this.views.length, 0);
    this.views.forEach((v, i) => { v.viewport = ports[i]; v.camera.aspect = ports[i].width / ports[i].height; v.camera.updateProjectionMatrix(); });
    this.visibilityElapsed = 100;
  }

  /* 分割畫面的位置（CSS 像素），讓頁面在上面疊名牌 */
  viewRects() { return this.views.map(v => v.viewport); }

  /* raceSeconds：出發後幾秒（異次元、飛機表演用） */
  frame(dt, raceSeconds = 0) {
    if (!this.world) return;
    const realDt = dt;
    dt = Math.min(dt, 0.1);
    this.clock += dt;
    const at = Math.max(0, raceSeconds);
    if (at < this.raceSeconds - 1) this.world.airshow?.reset();   // 比賽時間歸零（結束、清除紀錄）：飛機全部收掉，連排隊中的也不飛
    this.raceSeconds = at; this.countdown = raceSeconds < 0 ? -raceSeconds : 0;
    if (this.mode === 'preview') this.previewTime += dt;
    for (const lane of this.lanes) {
      this.placeLane(lane, this.clock, dt);
      if (lane.ride.landed && lane.present && this.views.includes(lane)) { lane.fx?.shake(.09 * lane.ride.landed, .35); this.onLand?.(lane, lane.ride.landed); }
    }
    const eye = this.views[0]; this.world.finish?.update(dt, this.lanes, this.mode === 'race', (eye?.viewport.height || 600) / (2 * Math.tan(THREE.MathUtils.degToRad((eye?.camera.fov || 57) / 2))));
    this.world.halts?.update(dt, this.lanes, this.views, this.mode === 'race');
    for (const lane of this.lanes) if (lane.fx) {
      const cam = lane.camera, scale = (lane.viewport.height || 600) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
      lane.fx.update(dt, { speed: lane.present ? lane.speed || 0 : 0, tier: lane.present ? lane.tier || 0 : 0, streak: lane.streak || 0, finished: !!lane.finished || this.mode !== 'race', scale, curve: lane.ride.curve, landed: lane.ride.landed });
    }
    if (this.mode === 'race') {
      for (const rift of this.rifts.values()) rift.updateRace(this.lanes);
      this.world.airshow?.updateRace(this.lanes.filter(l => l.present), this.raceSeconds);
    }
    this.afterPlace?.(this.raceSeconds);
    for (const lane of this.lanes) if (lane.shot) lane.label.sprite.visible = false;   // 特寫時不要名牌擋畫面
    this.placeGhost();
    this.filteredFrame = lerp(this.filteredFrame, clamp(realDt, 1 / 144, 1 / 20), 0.1);
    this.autoQuality(realDt);
    const mainSpeed = (this.views[0]?.speed || 0) / 3.6;
    this.world.updateEnvironment(dt, this.mode === 'race' ? mainSpeed : 0, this.filteredFrame);
    this.world.dressing?.update(this.clock); this.weather.update(dt, this.clock);
    this.visibilityElapsed += dt;
    this.render(dt);
  }

  /* 空拍時左右車道離自己多遠（環形軌道各圈間距會變） */
  neighbourSpan(view, p) {
    const cart = view.rig.root.position;
    let span = 0;
    for (const other of this.lanes) {
      if (other === view || !other.present || other.riftTrack) continue;
      const o = other.rig.root.position;
      if (Math.hypot(o.x - cart.x, o.z - cart.z) > 160) continue;
      span = Math.max(span, Math.abs((o.x - cart.x) * p.nx + (o.z - cart.z) * p.nz));
    }
    return span || 30;
  }

  updateCamera(view, dt) {
    if (this.pilot) { this.pilot(view.camera, dt); return; }   // 檢視工具自己擺鏡頭
    const { camera, rig } = view, world = this.world;
    const V = this._v, cart = rig.root.position, p = rig.sample, along = view.motion.distance;
    const preview = this.mode === 'preview';
    let fov;
    V.eye.set(cart.x + p.tx3 * 0.35 + p.upX * 1.6, cart.y + p.ty * 0.35 + p.upY * 1.6, cart.z + p.tz3 * 0.35 + p.upZ * 1.6);
    if (view.riftTrack) {
      // 異次元裡：照原版跟在車後上方
      const behind = view.riftTrack.sample(along - 17), ahead = view.riftTrack.sample(along + 14);
      V.desired.set(behind.x + 4.8 * p.upX, behind.y + 6.5 * p.upY, behind.z + 4.8 * p.upZ);
      V.look.set(ahead.x, ahead.y, ahead.z).lerp(cart, .31);
      V.look.x += p.upX * 1.65; V.look.y += p.upY * 1.65; V.look.z += p.upZ * 1.65;
      if (!view.rift?.reducedMotion) camera.up.set(p.upX * .34, .66 + p.upY * .34, p.upZ * .34).normalize();
      const chased = !!view.rift?.play?.dragon?.shot(view, V.desired, V.look);
      view.chased = lerp(view.chased || 0, chased ? 1 : 0, 1 - Math.exp(-dt * 3));
      if (chased) camera.up.copy(UP);   // 魔龍來襲、霸王龍追車：鏡頭轉到車前往回看
      fov = 64; camera.far = 12000;
    } else if (view.shot && !preview) {
      // 導播特寫（大螢幕）
      view.shotTime = (view.shotTime || 0) + dt;
      const st = view.shotTime, nx = p.nx, nz = p.nz;
      if (view.shot === 'finish') {   // 衝線：站在終點線後面，低低地看著車子穿過終點門衝過來
        const slim = (camera.aspect || 1.6) < 1, line = rig.track.sample(Math.max(rig.departure + this.raceLength + 21 - Math.min(5, st * 1.6), along + 8.5), {});   // 車子衝過來之後，鏡頭在車前面倒退著拍
        V.desired.set(line.x + line.nx * (slim ? 2.6 : 4.4), line.y + 1.9 + st * .5, line.z + line.nz * (slim ? 2.6 : 4.4));
        V.look.set(cart.x, cart.y + 3.1, cart.z);
        fov = slim ? 66 : 54;
      } else if (view.shot === 'pass') {
        const { r, side, near } = view.pass, a = near ? 3 - st * 2 : 6.6 - st * .9, b = near ? -5.6 : 2.3;
        V.desired.set(cart.x + p.tx * a + nx * side * b, cart.y + (near ? 2.4 : 1.75), cart.z + p.tz * a + nz * side * b);
        V.look.set(cart.x, cart.y + 1.75, cart.z);
        if (near) { const q = r.rig.root.position; V.look.x = lerp(cart.x, q.x, .25); V.look.z = lerp(cart.z, q.z, .25); }
        fov = near ? 58 : 50;
        if (st > 2 || view.finished) this.setShot(view.index, null);
      } else if (view.shot === 'cheer') {   // 完賽慶祝：在車前面左右慢慢擺，背景是終點門、看台和煙火
        const a = p.yaw + .42 * Math.sin(st * .32 + .5), dist = (camera.aspect || 1.6) < 1 ? 9.5 : 7.6;
        V.desired.set(cart.x + Math.sin(a) * dist, cart.y + 1.9 + .25 * Math.sin(st * .5), cart.z + Math.cos(a) * dist);
        V.look.set(cart.x, cart.y + 2.5, cart.z);
        fov = 55;
      } else if (view.shot === 'side') {
        const side = 7.5 - Math.min(2, st * .5), slide = 4 - st * 1.6;   // 慢慢靠近、從車頭滑到車尾
        V.desired.set(cart.x + nx * side + p.tx * slide, cart.y + 2.2, cart.z + nz * side + p.tz * slide);
        V.look.set(cart.x + p.tx * 1.5, cart.y + 1.3, cart.z + p.tz * 1.5);
        fov = 48;
      } else if (view.shot === 'front') {
        const ahead = rig.track.sample(along + 9 - Math.min(3, st * .8));
        V.desired.set(ahead.x + nx * 2.2, ahead.y + 2.1, ahead.z + nz * 2.2);
        V.look.set(cart.x, cart.y + 1.4, cart.z);
        fov = 50;
      } else {
        const angle = p.yaw + 1.2 + st * .45, dist = 7.5;
        V.desired.set(cart.x - Math.sin(angle) * dist, cart.y + 3, cart.z - Math.cos(angle) * dist);
        V.look.set(cart.x, cart.y + 1.3, cart.z);
        fov = 50;
      }
      camera.far = 18000;
    } else if (preview) {
      // 等待時：慢慢繞著自己的車轉
      const angle = p.yaw + 0.6 + this.previewTime * 0.12, dist = 11;
      V.desired.set(cart.x - Math.sin(angle) * dist, cart.y + 3.6, cart.z - Math.cos(angle) * dist);
      V.look.set(cart.x, cart.y + 1.5, cart.z);
      fov = 52; camera.far = 18000;
    } else if (this.cameraMode === 'aerial') {
      // 空拍：高一點、後退一點，讓左右兩條車道進畫面；畫面越寬就拉得越近
      this.aerialSpan = lerp(this.aerialSpan, clamp(this.neighbourSpan(view, p), 20, 70), 1 - Math.exp(-dt * 0.8));
      const aspect = Math.max(0.5, camera.aspect || 1.6), vfov = aspect < 1.3 ? 78 : 60;   // 直式畫面用廣角
      const halfTan = Math.tan(THREE.MathUtils.degToRad(vfov / 2)) * aspect;
      const back = clamp((this.aerialSpan + 12) / halfTan / 1.18, 25, 70), up = back * 0.62;
      V.desired.set(cart.x - p.tx * back, cart.y + up, cart.z - p.tz * back);
      const ahead = rig.track.sample(along + 12);
      V.look.set(ahead.x, ahead.y - 1, ahead.z);
      fov = vfov; camera.far = 18000;
    } else {
      // 近景：原版的追車鏡頭
      const arrival = view.finished;
      const turn = arrival ? THREE.MathUtils.smoothstep(view.coast || 0, 0, 4) : 0;
      const angle = p.yaw + Math.PI * turn, dist = lerp(18, 5.8, turn);
      V.desired.set(cart.x - Math.sin(angle) * dist, cart.y + lerp(3.6 + Math.sin(0.2) * dist * 0.8, 2.7, turn), cart.z - Math.cos(angle) * dist);
      const ahead = rig.track.sample(along + 8);
      V.look.set(ahead.x, ahead.y + 1.4, ahead.z);
      if (arrival) V.look.lerp(V.eye, turn);
      fov = 57 + Math.min(6, Math.abs(view.motion.speed) * 0.13);
      const structure = world.structureAt(along, 17, rig);
      if (structure && !arrival) {
        const behind = rig.track.sample(along - 7.5), ahead2 = rig.track.sample(along + 5);
        V.desired.set(behind.x, behind.y + 2.28, behind.z);
        V.look.set(ahead2.x, ahead2.y + 1.3, ahead2.z);
        fov = 64;
      }
      camera.far = 18000;
    }
    if (!view.riftTrack) view.chased = 0;
    if (!view.riftTrack && !preview && !view.shot) { if (this.cameraMode !== 'aerial' && !view.finished) world.finish?.duck(V.desired, view); this.stageShots(view, dt, p, cart); }
    if (!view.riftTrack) {
      const terrainY = world.heightAt(V.desired.x, V.desired.z);
      V.desired.y = Math.max(V.desired.y, terrainY + 2);
    }
    // 接近傳送門：照原版把鏡頭拉到車後，穿過門時畫面才接得上
    const portalBlend = this.mode === 'race' ? (view.rift?.cameraBlend(view) ?? 0) : 0;
    if (portalBlend > 0) {
      const track = view.riftTrack ?? rig.track;
      const behind = track.sample(along - 17), ahead = track.sample(along + 12);
      V.portal.set(behind.x, behind.y + 5.8, behind.z);
      V.portalLook.set(ahead.x, ahead.y + 1.7, ahead.z);
      V.desired.lerp(V.portal, portalBlend);
      V.look.lerp(V.portalLook, portalBlend);
      camera.up.lerp(UP, portalBlend).normalize();
      fov = lerp(fov, 62, portalBlend);
    }
    if (view.fx && !preview) fov += view.fx.fovBoost;
    const reset = !view.snapped, blend = reset ? 1 : 1 - Math.exp(-dt * 6);
    anchorCamera(camera, cart, V.desired, V.look, view.offset, view.lookOffset, dt, reset, preview ? 3 : view.riftTrack ? 10 : 6);
    const rush = view.fx && !view.fx.reduced && !view.finished && !preview && (view.riftTrack || this.cameraMode === 'chase') ? clamp(((view.speed || 0) - 85) / 40, 0, 1) * .013 : 0;   // 很快的時候鏡頭細細地抖
    const shake = Math.max(rush, view.fx?.shakeAmount || 0);   // 答錯、恐龍吼叫：鏡頭晃一下
    const ride = view.ride, plain = !preview && !view.shot && !view.finished && !view.fx?.reduced;
    if (plain && ride) camera.rotateZ(clamp(ride.curve * .0042, -.045, .045) * (view.riftTrack || this.cameraMode === 'chase' ? 1 : .45) * (1 - (view.chased || 0)));   // 過彎時地平線微微傾斜
    if (shake) camera.position.set(camera.position.x + (Math.random() - .5) * shake * 2, camera.position.y + (Math.random() - .5) * shake * 2, camera.position.z + (Math.random() - .5) * shake * 2);
    camera.fov = lerp(camera.fov, fov, blend); camera.updateProjectionMatrix();
    view.snapped = true;
  }

  /* 起點月台在軌道的哪一邊（1 左、-1 右）：鏡頭從另一邊繞 */
  platformSide(view, p) {
    const w = this.world, s = w.stationPasses?.reduce((a, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d < a[0] ? [d, q] : a; }, [90, null])[1];
    if (!s) return 1;
    return w.route.lanes ? (s.turnIndex === 0 ? -1 : 1) : s.turnIndex ? 1 : w.stations[s.index]?.platformSide ?? 1;
  }
  /* 起跑前繞車一圈：在一般鏡頭上再混一個鏡頭 */
  stageShots(view, dt, p, cart) {
    const V = this._v, E = V.eye2 ??= new THREE.Vector3(), K = V.look2 ??= new THREE.Vector3();
    if (this.countdown > 0 && !view.fx?.reduced) {   // 倒數時從車頭正面繞到車尾，GO 的時候剛好就定位
      const k = THREE.MathUtils.smoothstep(this.countdown, .4, 4.2), side = view.sweep ??= this.platformSide(view, p), a = p.yaw - side * Math.PI * (1 - k) + (k > .999 ? Math.sin(this.clock * .25) * .3 : 0), r = lerp(14, 7.2, k);
      E.set(cart.x + Math.sin(a) * r, cart.y + lerp(4.4, 1.7, k), cart.z + Math.cos(a) * r); K.set(cart.x, cart.y + 1.5, cart.z);
      const w = THREE.MathUtils.smoothstep(this.countdown, 0, 1.6);
      V.desired.lerp(E, w); V.look.lerp(K, w);
    }
  }

  farFor() { return this.world.config.viewDistance * (this.cameraMode === 'aerial' && this.mode !== 'preview' ? 1.3 : 1) * this.tier.view; }

  applyEnvironment(view, camera = view.camera) {
    const rig = view.rig, world = this.world, scene = this.scene;
    const far = this.farFor();
    scene.fog.near = far * 0.36; scene.fog.far = far;
    const inside = this.mode === 'race' && this.cameraMode !== 'aerial' ? world.tunnelFactor(view.motion.distance - 7.5, rig) : 0;
    scene.fog.near = lerp(scene.fog.near, 3, inside); scene.fog.far = lerp(scene.fog.far, 68, inside);
    this.atmosphere.update(camera, rig.root.position, this.shadows, inside);
    this.weather.apply(view, camera, inside); view.inTunnel = inside;
    this.atmosphere.sun.updateMatrixWorld();
    this.atmosphere.sky.updateMatrixWorld();
  }

  render(dt) {
    const r = this.renderer, world = this.world, split = this.views.length > 1;
    const racing = this.mode === 'race';
    const updateVis = split || this.visibilityElapsed > 0.18;
    const seconds = this.raceSeconds;
    // 飛行時間不可以是負的（對時微調時可能倒退一點點），否則每一格都出錯、畫面停住
    for (const f of world.airshow?.flights || []) if (f.plan && !f.preparing && seconds < f.startsAt) f.clear();
    if (this.views.some(v => !v.riftTrack)) world.airshow?.draw(seconds, r.domElement.height);
    for (const v of this.views) this.updateCamera(v, dt);
    if (updateVis) for (const l of this.lanes) if (l.present) cartDetail(l.rig, this.views.reduce((a, b) => (a.camera.position.distanceToSquared(l.rig.root.position) < b.camera.position.distanceToSquared(l.rig.root.position) ? a : b)).camera, 24 * this.detail);
    if (racing) for (const rift of this.rifts.values()) { if (rift.active) rift.play?.update(this.lanes, seconds); rift.updateVisuals(this.lanes, seconds, r.getPixelRatio()); }
    if (split) world.dressing?.split?.(this.views.filter(v => !v.riftTrack).map(v => v.camera), this.detail);
    r.setScissorTest(split);
    const portalWidth = Math.max(...this.views.map(v => v.viewport.width));
    let matricesReady = false;
    for (const [index, v] of this.views.entries()) {
      const rift = racing ? v.rift : null;
      const renderView = rift?.cameraFor(v) ?? { camera: v.camera, space: false };
      const { camera, space } = renderView;
      const configure = (cam, inSpace, gate = null) => {
        if (inSpace) { rift.selectTracks(v); rift.play?.focus(v, cam); rift.light?.focus(v, this.lanes); this.weather.dive(v.riftTheme); return; }
        if (!matricesReady) { this.scene.updateMatrixWorld(); matricesReady = true; }
        this.applyEnvironment(v, cam);
        world.finish?.focus(v);
        world.updateTrackFilter(this.mode === 'race' ? v.motion.speed : 0, this.filteredFrame);
        world.farViews = this.views.length; if (split || updateVis || renderView.link) { world.setVisibility(cam, this.farFor(), false, gate); world.dressing?.visibility(cam, this.detail, this.views.length); }
      };
      const portalUniforms = rift?.drawPortal(r, renderView, index, portalWidth, innerHeight, seconds, (cam, inSpace, gate) => configure(cam, inSpace, gate));
      const { x, y, width, height } = v.viewport;
      r.setViewport(x, y, width, height);
      if (split) r.setScissor(x, y, width, height);
      configure(camera, space);
      r.toneMappingExposure = EXPOSURE + (this.postActive || this.gradeFor(v).sat <= 1 ? 0 : GRADED);   // 光暈關著時，調色改在材質裡做
      try { r.render(space ? rift.scene : this.scene, camera); }
      finally {
        if (portalUniforms) { portalUniforms.previewReady.value = 0; portalUniforms.previewMap.value = null; }
      }
    }
    if (split) r.setScissorTest(false);
    this.finishFrame(this.views.map(v => this.gradeOf(v)));
    if (updateVis) this.visibilityElapsed = 0;
  }

  /* ---------- 幽靈車：自己上一場的半透明礦車（平板用，跟在自己的軌道上） ----------
     distance：幽靈車在比賽裡跑到幾公尺（null＝不顯示） */
  setGhost(distance) { this.ghostD = distance; }
  dropGhost() {
    if (!this.ghost) return;
    this.ghost.removeFromParent();
    this.ghostTag?.texture.dispose(); this.ghostTag?.material.dispose();
    this.ghost = null; this.ghostKey = null;
  }
  buildGhost(lane) {
    this.dropGhost();
    this.ghostMat ??= new THREE.MeshStandardMaterial({ color: '#c8f4ff', emissive: '#4fc3ff', emissiveIntensity: 1.1, roughness: .5, transparent: true, opacity: .5, depthWrite: false });
    const g = lane.rig.root.clone(true), drop = [];
    g.traverse(o => { if (o !== g && (!o.visible || o.isSprite || o.isPoints || o.name === 'CartLamp')) drop.push(o); });   // 車頭燈是加亮的薄片，換成幽靈材質會變成一片灰
    drop.forEach(o => o.removeFromParent());
    g.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = o.receiveShadow = false; o.renderOrder = 4; } });
    const tag = this.ghostTag = makeTag();
    drawTag(tag, '👻 上一場', '', '#8fe3ff');
    tag.sprite.position.set(0, 3.6, 0); tag.sprite.scale.set(4.2, 1.68, 1);
    tag.material.opacity = .85;
    g.add(tag.sprite);
    g.name = 'Ghost';
    this.ghost = g; this.ghostKey = lane.index + ':' + lane.driverId;
  }
  /* 把物件放到某條車道軌道上第 d 公尺（車道現在在地球就放地球、在異次元就放異次元；不同世界回傳 false） */
  trackPose(lane, d, obj, lift = 0) {
    if (!this.world || !lane?.rig) return false;
    const inside = !!lane.riftTrack, here = !!lane.rift?.active && inRift(d, this.raceLength);
    if (inside !== here) return false;
    const track = inside ? lane.riftTrack : lane.rig.track, parent = inside ? lane.rift.scene : this.world.group;
    if (obj.parent !== parent) parent.add(obj);
    const at = lane.rig.departure + d, p = track.sample(at, {}), a = track.sample(at + 1, {}), b = track.sample(at - 1, {});
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, h = Math.hypot(dx, dz);
    obj.quaternion.setFromEuler(new THREE.Euler(-Math.atan2(dy, h), Math.atan2(dx, dz), inside ? p.roll || 0 : 0, 'YXZ'));
    obj.position.set(p.x, p.y, p.z);
    if (lift) obj.position.add(new THREE.Vector3(0, lift, 0).applyQuaternion(obj.quaternion));
    return true;
  }
  placeGhost() {
    const lane = this.lanes[this.viewLanes[0]], d = this.ghostD;
    const show = this.mode === 'race' && d != null && lane?.present && this.world;
    if (!show) { if (this.ghost) this.ghost.visible = false; return; }
    if (this.ghostKey !== lane.index + ':' + lane.driverId) this.buildGhost(lane);
    // 幽靈車要和自己在同一個世界（都在地球，或都在同一個異次元）才畫
    const meInside = !!lane.riftTrack, ghostInside = !!lane.rift?.active && inRift(d, this.raceLength);
    if (meInside !== ghostInside) { this.ghost.visible = false; return; }
    const track = meInside ? lane.riftTrack : lane.rig.track, parent = meInside ? lane.rift.scene : this.world.group;
    if (this.ghost.parent !== parent) parent.add(this.ghost);
    const at = lane.rig.departure + d, p = track.sample(at, {}), a = track.sample(at + 1, {}), b = track.sample(at - 1, {});
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, h = Math.hypot(dx, dz);
    this.ghost.quaternion.setFromEuler(new THREE.Euler(-Math.atan2(dy, h), Math.atan2(dx, dz), meInside ? p.roll || 0 : 0, 'YXZ'));
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.ghost.quaternion);
    this.ghost.position.set(p.x, p.y, p.z).addScaledVector(up, .381);
    this.ghost.visible = true;
    // 和自己的車疊在一起時淡一點，才看得到自己
    this.ghostMat.opacity = .5 * clamp(Math.abs(d - (lane.distance || 0)) / 8, .25, 1);
    this.ghostTag.sprite.visible = Math.abs(d - (lane.distance || 0)) > 4;
    this.ghost.updateMatrixWorld(true);
  }

  dispose() { this.dropGhost(); this.world?.finish?.dispose(); this.world?.halts?.dispose(); this.world?.dispose(); this.world = null; }
}
