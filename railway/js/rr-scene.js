/* 礦車競速（Classroom Game Center 版）— 3D 場景
   把 math-railway-race 的引擎（engine/ 資料夾，原封不動複製）包成一個元件：
   - 平板：一個鏡頭跟著中間車道（自己的車），左右車道是最接近自己的兩位同學
   - 大螢幕：三格分割畫面，各跟一條車道（轉播前三名）
   3D 模型、貼圖從 math-railway-race 的 GitHub Pages 網站載入（同一個網域，不必複製 90 MB 的模型）。 */
import * as THREE from 'three';
import { AssetStore, RailWorld, createAtmosphere } from '../engine/world.js?v=30';
import { anchorCamera, partitionViewports } from '../engine/presentation.js?v=13.0.0';
import { clamp, lerp, randomGenerator } from '../engine/core.js?v=13.0.0';
import { randomMix } from '../engine/biome-blend.js?v=13.0.0';

/* ---------- 模型來源 ---------- */
const ASSET_BASE = (() => {
  const q = new URLSearchParams(location.search).get('assets');
  if (q) return q.endsWith('/') ? q : q + '/';
  if (location.hostname === 'whalytw.github.io') return '/math-railway-race/';
  return 'https://whalytw.github.io/math-railway-race/';
})();
export const assetUrl = p => new URL(p, new URL(ASSET_BASE, location.href)).href;

let manifestPromise = null;
export function loadManifest() {
  if (!manifestPromise) manifestPromise = fetch(new URL('../asset-manifest.json?v=rr1', import.meta.url)).then(r => {
    if (!r.ok) throw new Error('找不到 3D 模型清單（asset-manifest.json）。');
    return r.json();
  }).then(m => {
    for (const info of Object.values(m.models)) {
      if (info.url) info.url = assetUrl(info.url);
      if (info.lod?.url) info.lod.url = assetUrl(info.lod.url);
      if (info.preview) info.preview = assetUrl(info.preview);
    }
    return m;
  });
  return manifestPromise;
}

export const VEHICLES = ['Vehicle_Minecart_GoldenOak_001', 'Vehicle_Minecart_AzureLake_001', 'Vehicle_Minecart_RedCopper_001'];
/* 座號 → 動物駕駛（24 種輪流，同一座號每次都是同一隻） */
export function driverForSeat(manifest, seat) {
  const list = manifest.drivers;
  return list[((Number(seat) || 1) * 7 + 3) % list.length];
}
export function driverName(manifest, id) { return manifest.models[id]?.name?.replace(/^方塊/, '') || ''; }

/* 由地圖種子決定地形組合（所有平板、大螢幕算出來都一樣） */
export function mixForSeed(seed) {
  const random = randomGenerator(String(seed) + ':classroom-mix');
  return randomMix(random, 2 + Math.floor(random() * 3));
}

/* 畫質 */
export const QUALITY = {
  lite: { density: 1000, viewDistance: 300, resolution: 0.6 },
  std: { density: 1000, viewDistance: 300, resolution: 0.8 },
  high: { density: 2000, viewDistance: 550, resolution: 1 },
  host: { density: 2000, viewDistance: 550, resolution: 1 }
};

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

/* ---------- 場景 ---------- */
export class RaceScene {
  /* canvas：畫布；opts.views：要畫的車道（平板 [1]，大螢幕 [0,1,2]）；opts.camera：'aerial' | 'chase' */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.viewLanes = opts.views || [1];
    this.cameraMode = opts.camera || 'aerial';
    this.tagScale = opts.tagScale || 1;
    this.world = null; this.views = []; this.lanes = []; this.mapKey = null;
    this.mode = 'preview'; this.clock = 0; this.previewTime = 0;
    this.visibilityElapsed = 100; this.filteredFrame = 1 / 60;
    this.buildEpoch = 0;
    this._v = { desired: new THREE.Vector3(), look: new THREE.Vector3(), eye: new THREE.Vector3(), dir: new THREE.Vector3(), size: new THREE.Vector2() };
  }

  async init(quality = 'std') {
    this.quality = QUALITY[quality] || QUALITY.std;
    this.manifest = await loadManifest();
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor('#b9cebd');
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.atmosphere = createAtmosphere(this.scene, renderer);
    this.store = new AssetStore(this.manifest);
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onError?.(new Error('3D 畫面中斷（記憶體不足）。請重新整理，或請老師把畫質調成「省電」。')); });
    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement || this.canvas);
    return this;
  }

  setQuality(quality) { this.quality = QUALITY[quality] || this.quality; }

  /* map：{ seed, length(km), elevation(m) }；drivers：三條車道的動物 */
  async build(map, drivers, onProgress = () => {}) {
    const epoch = ++this.buildEpoch;
    const q = this.quality;
    const biomeMix = mixForSeed(map.seed);
    const config = {
      biomeMix, biomeA: biomeMix[0].biome, biomeB: biomeMix[1]?.biome || biomeMix[0].biome,
      routeMode: 'straight', turns: 1, length: map.length, stations: 3, elevationLimit: map.elevation,
      fleet: VEHICLES.map((vehicle, i) => ({ vehicle, driver: drivers[i] || drivers[1] || this.manifest.drivers[i] })),
      vehicle: VEHICLES[1], driver: drivers[1],
      playable: true, riftChance: 0, cameraDrone: false, droneShadow: false, airshowPlane: false, planeShadow: false, cloudRide: false, cloudShadow: false,
      density: q.density, viewDistance: q.viewDistance, resolution: q.resolution,
      shadows: false, sceneryShadows: false, shadowQuality: 'near', features: true, skyline: true, sleeperFilter: true, sleeperSpacing: 0.75,
      seed: String(map.seed)
    };
    const next = new RailWorld(this.scene, this.store, config);
    next.group.visible = false;
    try {
      await next.build((p, text) => { if (epoch === this.buildEpoch) onProgress(p, text); });
    } catch (e) { next.dispose(); throw e; }
    if (epoch !== this.buildEpoch) { next.dispose(); return false; }
    if (this.world) this.world.dispose();
    this.world = next;
    this.mapKey = mapKey(map);
    this.lanes = next.carts.map((rig, i) => {
      const tag = makeTag();
      tag.sprite.position.set(0, 4.3, 0);
      tag.sprite.scale.set(5.2 * this.tagScale, 2.08 * this.tagScale, 1);
      tag.sprite.visible = false;
      rig.root.add(tag.sprite);
      next.ownedTextures.push(tag.texture); next.ownedMaterials.push(tag.material);
      return { rig, index: i, driverId: drivers[i], present: i === 1, distance: 0, speed: 0, tier: 0, finished: false, coast: 0, label: tag };
    });
    this.views = this.viewLanes.map(lane => ({
      lane, camera: new THREE.PerspectiveCamera(57, 1, 0.12, 18000),
      offset: new THREE.Vector3(), lookOffset: new THREE.Vector3(), smoothLook: new THREE.Vector3(), snapped: false, viewport: null
    }));
    next.group.visible = true;
    this.renderer.renderLists.dispose();
    this.atmosphere.setShadowProfile(next.shadowProfile);
    this.atmosphere.setTerrainHaze(next.skyColor());
    for (const l of this.lanes) this.placeLane(l, 0);
    this.resize();
    this.snapCameras();
    return true;
  }

  get raceLength() { return this.world ? this.world.config.length * 1000 : 0; }
  snapCameras() { for (const v of this.views) v.snapped = false; this.visibilityElapsed = 100; }

  async setLaneDriver(index, id) {
    const lane = this.lanes[index];
    if (!lane || !id || lane.driverId === id) return;
    lane.driverId = id;
    const world = this.world;
    await this.store.load([id]);
    if (world !== this.world || lane.driverId !== id || world.disposed) return;
    world.attachDriver(id, lane.rig);
  }

  /* state：{ present, distance(m), speed(km/h), tier, finished, coast(s), tag:{title, sub, colour} } */
  setLane(index, state) {
    const lane = this.lanes[index];
    if (!lane) return;
    const { tag: t, ...rest } = state;
    Object.assign(lane, rest);
    const show = !!lane.present;
    lane.rig.root.visible = show;
    if (t && show) { drawTag(lane.label, t.title, t.sub || '', t.colour || '#ffd34d'); lane.label.sprite.visible = true; }
    else if (t === null || !show) lane.label.sprite.visible = false;
  }

  placeLane(lane, elapsed) {
    const { rig } = lane, world = this.world;
    const d = clamp(lane.distance, 0, rig.track.length - 2);
    world.updateCart(d, d, lane.speed > 1 ? 0.4 : 0, 0, rig);
    if (rig.turbo) {
      const tier = lane.present && !lane.finished ? lane.tier : 0;
      if (tier && tier !== lane._tier) rig.turbo.setTier(tier);
      if (Boolean(tier) !== Boolean(lane._tier)) rig.turbo.setEnabled(tier > 0, elapsed);
      lane._tier = tier;
      if (!lane.present) rig.turbo.root.visible = false;
      else rig.turbo.update(elapsed, true);
    }
    const k = this.tagScale * (this.cameraMode === 'aerial' && this.mode !== 'preview' ? 1.8 : 1);
    lane.label.sprite.scale.set(5.2 * k, 2.08 * k, 1);
    lane.label.sprite.position.y = 3.6 + 0.6 * k;
    if (rig.smile) {
      rig.smile.visible = !!lane.finished;
      rig.driver.position.y = lane.finished ? 0.45 * THREE.MathUtils.smoothstep(lane.coast || 0, 0, 1.2) : 0;
    }
  }

  resize() {
    if (!this.renderer || !this.world) return;
    const el = this.canvas, w = Math.max(50, el.clientWidth), h = Math.max(50, el.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, this.quality.resolution * (window.devicePixelRatio > 1.5 ? 1.25 : 1));
    if (pr !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(this._v.size);
    const ports = partitionViewports(this._v.size.x, this._v.size.y, this.renderer.getPixelRatio(), this.views.length, 0);
    this.views.forEach((v, i) => { v.viewport = ports[i]; v.camera.aspect = ports[i].width / ports[i].height; v.camera.updateProjectionMatrix(); });
    this.visibilityElapsed = 100;
  }

  /* 依畫面空間把分割畫面的位置（CSS 像素）回傳，讓頁面在上面疊名牌 */
  viewRects() { return this.views.map(v => v.viewport); }

  frame(dt) {
    if (!this.world) return;
    const realDt = dt;
    dt = Math.min(dt, 0.1);
    this.clock += dt;
    if (this.mode === 'preview') this.previewTime += dt;
    for (const lane of this.lanes) this.placeLane(lane, this.clock);
    this.filteredFrame = lerp(this.filteredFrame, clamp(realDt, 1 / 144, 1 / 20), 0.1);
    const mainSpeed = (this.lanes[this.views[0]?.lane]?.speed || 0) / 3.6;
    this.world.updateEnvironment(dt, this.mode === 'race' ? mainSpeed : 0, this.filteredFrame);
    this.visibilityElapsed += dt;
    this.render(dt);
  }

  updateCamera(view, dt) {
    const { camera } = view, lane = this.lanes[view.lane], rig = lane.rig, world = this.world;
    const V = this._v, cart = rig.root.position, p = rig.sample, d = clamp(lane.distance, 0, rig.track.length - 2);
    let fov;
    const preview = this.mode === 'preview';
    if (preview) {
      // 等待時：慢慢繞著自己的車轉
      const angle = p.yaw + 0.6 + this.previewTime * 0.12, dist = 11;
      V.desired.set(cart.x - Math.sin(angle) * dist, cart.y + 3.6, cart.z - Math.cos(angle) * dist);
      V.look.set(cart.x, cart.y + 1.5, cart.z);
      fov = 52;
    } else if (this.cameraMode === 'aerial') {
      // 空拍：高一點、後退一點，左右兩條車道（各 24 公尺外）剛好進畫面；畫面越寬就拉得越近
      const aspect = Math.max(0.5, camera.aspect || 1.6), vfov = aspect < 1.3 ? 78 : 60;   // 直式畫面用廣角
      const halfTan = Math.tan(THREE.MathUtils.degToRad(vfov / 2)) * aspect;
      const back = clamp(36 / halfTan / 1.18, 25, 56), up = back * 0.62;
      V.desired.set(cart.x - p.tx * back, cart.y + up, cart.z - p.tz * back);
      const ahead = rig.track.sample(d + 12);
      V.look.set(ahead.x, ahead.y - 1, ahead.z);
      fov = vfov;
    } else {
      const arrival = lane.finished;
      const turn = arrival ? THREE.MathUtils.smoothstep(lane.coast || 0, 0, 4) : 0;
      const angle = p.yaw + Math.PI * turn, dist = lerp(18, 5.8, turn);
      V.desired.set(cart.x - Math.sin(angle) * dist, cart.y + lerp(3.6 + Math.sin(0.2) * dist * 0.8, 2.7, turn), cart.z - Math.cos(angle) * dist);
      const ahead = rig.track.sample(d + 8);
      V.look.set(ahead.x, ahead.y + 1.4, ahead.z);
      V.eye.set(cart.x + p.upX * 1.6, cart.y + p.upY * 1.6, cart.z + p.upZ * 1.6);
      if (arrival) V.look.lerp(V.eye, turn);
      const structure = world.structureAt(d, 17, rig);
      if (structure && !arrival) {
        const behind = rig.track.sample(d - 7.5), ahead2 = rig.track.sample(d + 5);
        V.desired.set(behind.x, behind.y + 2.28, behind.z);
        V.look.set(ahead2.x, ahead2.y + 1.3, ahead2.z);
      }
      fov = 57 + Math.min(6, Math.abs(lane.speed / 3.6) * 0.13) + (structure && !arrival ? 7 : 0);
    }
    const terrainY = world.heightAt(V.desired.x, V.desired.z);
    V.desired.y = Math.max(V.desired.y, terrainY + 2);
    const reset = !view.snapped, blend = reset ? 1 : 1 - Math.exp(-dt * 6);
    anchorCamera(camera, cart, V.desired, V.look, view.offset, view.lookOffset, dt, reset, preview ? 3 : 6);
    camera.fov = lerp(camera.fov, fov, blend); camera.far = 18000; camera.updateProjectionMatrix();
    view.snapped = true;
  }

  applyEnvironment(view) {
    const lane = this.lanes[view.lane], rig = lane.rig, world = this.world, scene = this.scene;
    const far = world.config.viewDistance * (this.cameraMode === 'aerial' && this.mode !== 'preview' ? 1.3 : 1);
    scene.fog.near = far * 0.36; scene.fog.far = far;
    const inside = this.mode === 'race' && this.cameraMode !== 'aerial' ? world.tunnelFactor(lane.distance - 7.5, rig) : 0;
    scene.fog.near = lerp(scene.fog.near, 3, inside); scene.fog.far = lerp(scene.fog.far, 68, inside);
    this.atmosphere.update(view.camera, rig.root.position, false, inside);
    this.atmosphere.sun.updateMatrixWorld();
    this.atmosphere.sky.updateMatrixWorld();
  }

  render(dt) {
    const r = this.renderer, world = this.world, split = this.views.length > 1;
    const updateVis = split || this.visibilityElapsed > 0.18;
    for (const v of this.views) this.updateCamera(v, dt);
    this.scene.updateMatrixWorld();
    r.setScissorTest(split);
    for (const v of this.views) {
      const { x, y, width, height } = v.viewport;
      r.setViewport(x, y, width, height);
      if (split) r.setScissor(x, y, width, height);
      this.applyEnvironment(v);
      world.updateTrackFilter(this.mode === 'race' ? (this.lanes[v.lane].speed || 0) / 3.6 : 0, this.filteredFrame);
      const far = world.config.viewDistance * (this.cameraMode === 'aerial' && this.mode !== 'preview' ? 1.3 : 1);
      if (updateVis) world.setVisibility(v.camera, far, false);
      r.render(this.scene, v.camera);
    }
    if (split) r.setScissorTest(false);
    if (updateVis) this.visibilityElapsed = 0;
  }

  dispose() { this.world?.dispose(); this.world = null; }
}

export const mapKey = m => `${m.seed}|${m.length}|${m.elevation}`;
