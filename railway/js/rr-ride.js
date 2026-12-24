/* 礦車競速 — 車身與動物的動態
   Ride：由軌道的彎度、起伏和車速算出「這一刻的感覺」：過彎往內傾、加速抬頭、衝過坡頂時車子騰空、落地下沉、每過一個軌縫抖一下。
         這些數字也給行進聲（rr-cart-sound.js）、鏡頭（rr-scene.js）、火花（rr-fx.js）用，所以聲音和畫面會同步。
   DriverActor：礦車裡的動物：跟著彎道側身、衝刺時壓低、騰空時飄起來、東張西望、回頭看追兵；
         表情動作用模型自己帶的動畫（開心、難過、跳舞）。只改畫面，不影響里程和名次。 */
import * as THREE from 'three';
import { JOINT } from './rr-cart-sound.js?v=rr40';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOP_EVERY = 34;   // 大約每幾個軌縫有一處會讓車子跳起來（要夠快）
const dice = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const GAUGE = .52;   // 軌距的一半（公尺）：傾斜時外側車輪仍要貼著鐵軌

export class Ride {
  constructor() {
    this.curve = 0; this.g = 1; this.air = 0; this.acc = 0; this.hop = 0;      // 給別的模組讀
    this.y = this.vy = 0; this.roll = this.vr = 0; this.pitch = 0; this.jolt = 0; this.leap = null; this.speed = 0;
    this.joint = null; this.wasAir = 0; this.landed = 0; this.at = null;
    this.a = {}; this.b = {}; this.c = {};
  }
  /* dt 秒；v 公尺／秒；track 目前的軌道；s 軌道上的位置；fresh：剛換軌道或跳位置 */
  update(dt, v, track, s, moving) {
    const step = Math.min(dt, .05), D = 6;
    if (this.track !== track || this.at === null || Math.abs(s - this.at) > 40) { this.track = track; this.speed = v; this.wasAir = 0; this.joint = null; this.leap = null; this.air = this.hop = 0; this.curve = 0; this.g = 1; }
    this.at = s;
    if (!(step > 0)) return;
    const a = track.sample(s - D, this.a), b = track.sample(s, this.b), c = track.sample(s + D, this.c);
    const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z, bx = c.x - b.x, by = c.y - b.y, bz = c.z - b.z, ha = Math.hypot(ax, az), hb = Math.hypot(bx, bz);
    let bend = 0, dip = 0;
    if (ha > D * .6 && hb > D * .6 && ha < D * 1.5 && hb < D * 1.5) { bend = Math.atan2(bx * az - bz * ax, ax * bx + az * bz) / D; dip = (Math.atan2(by, hb) - Math.atan2(ay, ha)) / D; }   // 翻滾或接縫的地方不算
    const vv = moving ? v * v : 0, k = 1 - Math.exp(-step * 7);
    this.curve += (clamp(vv * bend, -14, 14) - this.curve) * k;
    this.g += (clamp(1 + vv * dip / 9.81, -1.5, 3.5) - this.g) * k;
    this.acc += (clamp((v - this.speed) / step, -14, 14) - this.acc) * (1 - Math.exp(-step * 5)); this.speed = v;
    // 騰空：衝過坡頂時重力變輕，車子離開鐵軌一點點；回到軌道時「碰」一聲
    const float = moving ? smoothstep(.5 - this.g, 0, .55) : 0, leap = this.leap;
    if (leap) { leap.t += step / leap.dur; if (leap.t >= 1 || !moving) { this.leap = null; this.air = 0; this.wasAir = 1; } }   // 壓到凸起的軌縫：整台車跳起來，畫一道拋物線再落地
    if (this.leap) this.air = Math.max(this.air, Math.min(1, 5 * Math.min(leap.t, 1 - leap.t))); else this.air += (float - this.air) * (1 - Math.exp(-step * (float > this.air ? 5 : 11)));
    this.wasAir = Math.max(this.wasAir - step * 1.2, this.air);
    this.landed = 0;
    if (!this.leap && this.wasAir > .4 && this.air < .16) { this.landed = clamp(this.wasAir * (.6 + .4 * this.g), .4, 1.6); this.wasAir = 0; this.vy -= 1.1 * this.landed; }
    this.hop = Math.max(this.leap ? leap.h * 4 * leap.t * (1 - leap.t) : 0, float > 0 || !leap ? this.air * .3 : 0);
    // 避震：彈簧把車身往回拉，軌縫和重力變化推它一下
    const j = Math.floor(s / JOINT);
    if (moving && this.joint !== null && j !== this.joint) {
      const r = dice(j), k = Math.min(1.25, v / 25);
      this.vy -= (.4 + .35 * r) * k; this.vr += (r - .5) * .22 * k; this.jolt += (.1 + .12 * r) * k;
      if (v > 18 && !this.leap && this.air < .05 && dice(j + .5) < 1 / HOP_EVERY) this.leap = { t: 0, dur: .42 + .006 * v, h: .16 + .0045 * v };
    }
    this.joint = j;
    this.vy += (-175 * this.y - 8.5 * this.vy - (this.g - 1) * 11) * step;
    this.y = clamp(this.y + this.vy * step, -.075, .1);
    const lean = clamp(-this.curve * .0125, -.1, .1);
    this.vr += (70 * (lean - this.roll) - 9 * this.vr) * step; this.roll += this.vr * step;
    this.jolt *= Math.exp(-step * 9);
    this.pitch += (clamp(-this.acc * .013, -.055, .055) - (this.leap ? .06 * Math.cos(Math.PI * this.leap.t) : 0) + .1 * this.jolt - this.pitch) * (1 - Math.exp(-step * 9));
  }
  /* 把動態加到礦車上（引擎的 updateCart 擺好之後呼叫） */
  apply(root) {
    if (calm) return;
    const up = V.set(0, 1, 0).applyQuaternion(root.quaternion);
    root.position.addScaledVector(up, this.hop + Math.abs(Math.sin(this.roll)) * GAUGE);
    root.rotateZ(this.roll); root.rotateX(this.pitch + this.air * -.05);
  }
}
const V = new THREE.Vector3(), STAND = .32;   // 動物站高多少（公尺）

export class DriverActor {
  constructor(rig, clips) {
    this.holder = rig.driver; this.clock = Math.random() * 9;
    const model = this.model = this.holder.children[0], b = this.holder.userData.driver?.bounds || { min: [-.6, 1, -1], max: [.6, 2.4, .3] };
    this.top = b.min[1]; this.tall = b.max[1] - b.min[1];
    const pivot = this.pivot = new THREE.Group();   // 以腳底為中心轉，看起來才像站在車裡
    pivot.name = 'DriverPivot'; pivot.position.set((b.min[0] + b.max[0]) / 2, this.top, (b.min[2] + b.max[2]) / 2);
    this.holder.add(pivot);
    this.holder.updateWorldMatrix(true, true);
    pivot.attach(model);
    const body = model.getObjectByName('body');
    if (body && rig.smile) body.attach(rig.smile);   // 笑容跟著身體動
    this.mixer = new THREE.AnimationMixer(model); this.actions = {};
    for (const name of ['idle', 'gesture-positive', 'gesture-negative', 'dance']) {
      const clip = clips?.find(c => c.name === name);
      if (!clip) continue;
      const act = this.actions[name] = this.mixer.clipAction(clip);
      act.play(); act.setEffectiveWeight(name === 'idle' ? 1 : 0);
    }
    this.weight = { idle: 1 }; this.mood = null; this.moodLeft = 0;
    this.lean = this.duck = this.look = this.rise = this.vRise = 0; this.lookAt = 0; this.nextLook = 2; this.stand = STAND;
  }
  /* 表情：'gesture-positive'、'gesture-negative'、'dance'，持續幾秒 */
  play(name, seconds) { if (this.actions[name]) { this.mood = name; this.moodLeft = seconds; } }

  /* s：{ ride, speed(公尺／秒), tier, moving, finished, side(想看的方向：-1 左、1 右、0 沒有), chased(0～1 被追) } */
  update(dt, s) {
    this.clock += dt;
    const { ride } = s, P = this.pivot, soft = r => 1 - Math.exp(-dt * r);
    this.moodLeft -= dt;
    const want = s.finished ? 'dance' : this.moodLeft > 0 ? this.mood : 'idle';
    for (const [name, act] of Object.entries(this.actions)) {
      const w = this.weight[name] = lerp(this.weight[name] || 0, name === want ? 1 : 0, soft(9));
      act.setEffectiveWeight(w);
      act.setEffectiveTimeScale(name === 'idle' ? 1 + .6 * clamp(s.speed / 30, 0, 1) : name === 'dance' ? .8 : .7);
    }
    this.mixer.update(dt);
    // 站高一點，臉才會露出車斗；開心時跳高、難過時縮下去
    const mood = this.moodLeft > 0 && !s.finished ? this.mood : null;
    this.stand += ((s.finished ? 0 : mood === 'gesture-positive' ? STAND + .2 : mood === 'gesture-negative' ? STAND - .17 : STAND) - this.stand) * soft(mood ? 13 : 5);
    P.position.y = this.top + this.stand;
    if (calm) return;
    // 側身：比車身多傾一些；衝刺時壓低身體，煞車時往前倒
    this.lean += (clamp(-ride.curve * .03, -.3, .3) - this.lean) * soft(5);
    const fast = s.moving ? smoothstep(s.speed, 16, 32) : 0;
    this.duck += ((s.finished ? 0 : .1 * fast + .05 * (s.tier || 0) * .8) - ride.acc * .012 - this.duck) * soft(4);
    // 東張西望：平常每隔幾秒看一下旁邊；有人並排就看他；被追時頻頻回頭
    if (this.clock > this.nextLook) {
      const back = s.chased > .2 && !this.wasBack;
      this.wasBack = back;
      this.lookAt = back ? (Math.random() < .5 ? -1 : 1) * 2.5 : s.chased > .2 ? 0 : s.side && Math.random() < .75 ? s.side * .75 : (Math.random() < .55 ? 0 : (Math.random() - .5) * 1.3);
      this.nextLook = this.clock + (s.chased > .2 ? (back ? .9 : .55) : 1.2 + Math.random() * 2.6);
    }
    this.look += ((s.finished || this.moodLeft > 0 ? 0 : this.lookAt) - this.look) * soft(s.chased > .2 ? 9 : 5);
    const shiver = s.chased > .2 && !s.finished ? Math.sin(this.clock * 47) * .025 * s.chased : 0;
    // 身體比車子慢半拍：騰空時飄起來，落地時壓扁一下
    const lift = ride.hop * .9 + ride.air * .16;
    this.vRise += (120 * (lift - this.rise) - 11 * this.vRise + (ride.landed ? -4.5 * ride.landed / Math.max(dt, .008) * .016 : 0)) * Math.min(dt, .04);
    this.rise += this.vRise * Math.min(dt, .04);
    const squash = clamp(1 + this.vRise * .1 + (this.rise < 0 ? this.rise * 1.2 : 0), .78, 1.16);
    P.position.y = this.top + this.stand + Math.max(-.12, this.rise);
    P.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    P.rotation.set(this.duck, this.look + shiver, this.lean + shiver);
  }
}
