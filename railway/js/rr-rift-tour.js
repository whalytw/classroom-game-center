/* 礦車競速 — 異次元路線檢視（items.html 的「異次元路線檢視」）
   不必進比賽：借用示範賽道上的一台礦車，直接開進某個異次元，從頭到尾看一遍。
   軌道、風景、收集品、主題大事件、跟車鏡頭都用比賽那一套（RaceRift、RiftPlay、RaceScene.updateCamera），所以看到的就是遊戲裡的樣子。
   比賽裡異次元占全程 65%～95%，所以「異次元路線 L 公里」＝「L ÷ 0.3 公里的比賽」。 */
import * as THREE from 'three';
import { RaceRift } from '../engine/rift-world.js?v=rr40';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';
import { randomGenerator } from '../engine/core.js?v=13.0.0';
import { RIFT_ENVIRONMENTS, RIFT_EXTRAS, loadRiftModels } from './rr-scene.js?v=rr40';
import { GRADES } from './rr-post.js?v=rr40';
import { RiftPlay } from './rr-rift-play.js?v=rr40';
import { cartDetail } from './rr-lod.js?v=rr40';

const { clamp } = THREE.MathUtils;
const RIGHT = new THREE.Vector3(1, 0, 0);
export const TOUR_KM = [2, 3, 4, 5];

export class RiftTour {
  constructor(scene) {
    this.scene = scene;            // RaceScene（已經鋪好示範賽道）
    this.rift = null; this.view = null;
    this.speed = 60; this.paused = false; this.s = 0; this.clock = 0;
    this.yaw = this.pitch = 0; this.zoom = 1; this.seat = false;   // seat：坐在車上看
    this.epoch = 0;
    this._q = new THREE.Quaternion(); this._p = {}; this._at = new THREE.Vector3(); this._up = new THREE.Vector3();
  }
  get length() { return this.view ? this.view.rig.raceLength * (RIFT_EXIT - RIFT_ENTRY) : 0; }
  get ready() { return !!this.view; }

  /* 換主題、換長度、換一組路線都重新建一次；回傳 false = 途中又被換掉了 */
  async load(theme, km, seed) {
    const epoch = ++this.epoch, S = this.scene, world = S.world;
    this.unload();
    await loadRiftModels(S.store, theme);
    if (epoch !== this.epoch) return false;
    // 和真的賽道同一批礦車，只是把「比賽長度」換掉，不必重鋪地球上的賽道
    const raceLength = km * 1000 / (RIFT_EXIT - RIFT_ENTRY), rigs = world.carts.map(rig => Object.create(rig, { raceLength: { value: raceLength } }));
    const stage = Object.create(world, { config: { value: { ...world.config, seed, riftChance: 100 } }, carts: { value: rigs } });
    const view = { rig: rigs[1], camera: new THREE.PerspectiveCamera(64, 1, .12, 12000), present: true, distance: 0, speed: 0, finished: false, riftTrack: null, index: 1,
      quiz: { distance: 0, finished: null, coastTime: 0, caps: [75, 90, 100] }, motion: { distance: 0, odometer: 0, speed: 0 }, state: { distance: 0, speed: 0, elapsed: 0 },
      offset: new THREE.Vector3(), lookOffset: new THREE.Vector3(), snapped: false };
    view.camera.layers.enableAll();
    const rift = new RaceRift(stage, randomGenerator(seed + ':tour'), { environment: RIFT_ENVIRONMENTS[theme], extras: RIFT_EXTRAS[theme] || null, users: new Set([view]) });
    rift.exterior.removeFromParent();   // 地球上的傳送門用不到
    this.pending = rift;
    try {
      S.lightRift(rift);
      await Promise.all([rift.sky.prepare(S.renderer, () => rift.disposed), rift.vessels.ready]);
      if (epoch !== this.epoch) return false;
      rift.vessels.warmTextures(S.renderer);
      rift.draw.result = true; rift.configureRound(); rift.exterior.visible = true;
      rift.play = new RiftPlay(rift, theme, raceLength);
    } catch (e) { if (epoch !== this.epoch) return false; this.unload(); throw e; }
    this.pending = null; this.rift = rift; view.rift = rift; this.view = view;
    const root = view.rig.root;
    this.restore = [root, view.rig.turbo?.root, S.lanes[1].label.sprite, S.lanes[1].fx?.glow.points, S.lanes[1].fx?.smoke.points].filter(Boolean).map(o => [o, o.visible]);
    this.restore.forEach(([o]) => { o.visible = o === root; });
    this.seek(0);
    return true;
  }
  /* 把礦車還給示範賽道，並清掉異次元場景 */
  unload() {
    if (this.view) { this.rift.placeCart(this.view, this.view.rig.track); this.restore.forEach(([o, v]) => { o.visible = v; }); this.view.rig.root.visible = true; }
    this.pending?.dispose(); this.rift?.dispose();
    this.pending = this.rift = this.view = null;
  }
  leave() { this.epoch++; this.unload(); this.scene.snapCameras(); }

  seek(metres) {
    this.s = clamp(metres, 0, Math.max(0, this.length - 1));
    if (!this.view) return;
    this.rift.play.event?.update([], this.clock, this.rift.play);   // 主題大事件重新計時
    this.rift.play.dragon?.reset();
    for (const set of this.rift.play.sets) set.last = null;          // 前面的收集品放回去
    this.view.snapped = false;
  }
  look(dx, dy) { this.yaw = (this.yaw - dx) % (Math.PI * 2); this.pitch = clamp(this.pitch - dy, -1.35, 1.35); }
  recentre() { this.yaw = this.pitch = 0; this.zoom = 1; }

  frame(dt) {
    const { scene: S, view, rift } = this;
    if (!view) return;
    dt = Math.min(dt, .1);
    if (!this.paused) this.clock += dt;
    const speed = this.paused ? 0 : this.speed;
    this.s += speed / 3.6 * dt;
    if (this.s >= this.length - 1) this.seek(0);   // 到出口就從頭再走一遍
    const { rig, camera } = view, d = rig.raceLength * RIFT_ENTRY + this.s;
    view.distance = view.quiz.distance = view.motion.odometer = d;
    view.motion.distance = view.state.distance = rig.departure + d;
    view.speed = speed; view.motion.speed = speed / 3.6;
    const track = rift.tracks.get(rig);
    rift.placeCart(view, track);
    S.world.updateCart(view.motion.distance, d, speed > 1 ? .4 : 0, 0, rig, track);
    this.aim(view, track, dt);
    rift.play.update([view], this.clock);
    rift.updateVisuals([view], this.clock, S.renderer.getPixelRatio());
    cartDetail(rig, camera, 40);
    rift.selectTracks(view); rift.play.focus(view, camera); view.present = true; rift.light.focus(view, [view]); S.weather.dive(rift.play.theme);
    const r = S.renderer, w = S.canvas.clientWidth, h = S.canvas.clientHeight;
    r.setScissorTest(false); r.setViewport(0, 0, w, h);
    r.render(rift.scene, camera);
    S.finishFrame([{ grade: GRADES[rift.play.theme] || GRADES.space }]);
  }

  /* 鏡頭：先照比賽的跟車鏡頭（或坐在車上），再加上滑鼠轉的角度 */
  aim(view, track, dt) {
    const S = this.scene, { camera, rig } = view, w = S.canvas.clientWidth, h = S.canvas.clientHeight;
    camera.aspect = w / Math.max(1, h);
    if (this.seat) {
      const p = rig.sample, cart = rig.root.position, a = track.sample(view.motion.distance + 16, this._p);
      this._up.set(p.upX, p.upY, p.upZ);
      camera.position.copy(cart).addScaledVector(this._up, 3.1); camera.up.copy(this._up);
      camera.lookAt(this._at.set(a.x, a.y, a.z).addScaledVector(this._up, 2.4));
      camera.fov = 68; view.snapped = false;
    } else {
      const mode = S.mode, cam = S.cameraMode; S.mode = 'race'; S.cameraMode = 'chase';
      S.updateCamera(view, dt);
      S.mode = mode; S.cameraMode = cam;
    }
    // 左右繞垂直軸、上下繞鏡頭橫軸，地平線才不會歪
    camera.quaternion.premultiply(this._q.setFromAxisAngle(camera.up, this.yaw)).multiply(this._q.setFromAxisAngle(RIGHT, this.pitch));
    camera.zoom = this.zoom; camera.updateProjectionMatrix();
  }
}
