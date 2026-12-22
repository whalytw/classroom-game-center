/* 礦車競速 — 「深海」的海豚與海龜（Meshy 模型＋自製動作，來源與授權見 assets/models/CREDITS.md）
   - SeaEscorts：伴游。每台車右邊三隻海豚、左邊一隻海龜，一路跟著；海豚輪流轉圈、朝礦車點頭，海龜會轉頭看人
   - SeaFriends：軌道附近自由游的海豚群與海龜
   動作都由「現在第幾秒」直接算出，每台裝置看到的都一樣。模型頭朝 +z、原點在身體中央；生物圖鑑（rr-bestiary.js）共用 */
import * as THREE from 'three';
import { rigged } from './rr-whale.js?v=rr32';
import { TAU, UP } from './rr-rift-kit.js?v=rr32';

export const DOLPHIN_ID = 'RR_Dolphin', TURTLE_ID = 'RR_Sea-Turtle';
const { clamp, smoothstep } = THREE.MathUtils;
const wrap = (t, n) => ((t % n) + n) % n;
/* 海底光線暗，提亮一點，花紋才看得清楚 */
const skin = (roughness, glow) => m => { m.metalness = 0; m.metalnessMap = null; m.roughness = roughness; m.roughnessMap = null; m.side = THREE.FrontSide; m.emissive.set('#d5efff'); m.emissiveMap = m.map; m.emissiveIntensity = glow; };
export const makeDolphin = (model, own) => rigged(model, own, { name: 'Dolphin', radius: 2.4, tune: skin(.4, .3) });
export const makeTurtle = (model, own) => rigged(model, own, { name: 'SeaTurtle', radius: 1.6, tune: skin(.6, .34) });

/* 海豚：24 秒一輪 — 轉一圈（和擺尾同拍，直接接上）→ 游 → 朝左邊點頭 → 游 → 滑行 → 游。k：第幾隻，錯開時間 */
const DOLPHIN_ROUND = 24;
export function dolphinPose(t, k = 0) {
  const u = wrap(t + k * 8, DOLPHIN_ROUND);
  if (u < 2.4) return [['Spin', u, 1, false]];
  const greet = smoothstep(u, 9.6, 10.1) * (1 - smoothstep(u, 13.1, 13.6)), glide = smoothstep(u, 17, 18) * (1 - smoothstep(u, 20.6, 21.8));
  return [['Swim', u, 1 - greet - glide], ['Greet', u - 9.6, greet, false], ['Glide', u, glide]];
}
/* 海龜：26 秒一輪 — 划五下 → 滑行 → 轉頭看人（頭尾和滑行同一個姿勢）→ 滑行 → 再划 */
const TURTLE_ROUND = 26;
export function turtlePose(t, k = 0) {
  const u = wrap(t + k * 9, TURTLE_ROUND), glide = smoothstep(u, 12.2, 13.4) * (1 - smoothstep(u, 21, 22.2));
  if (u >= 15 && u < 20) return [['Look', u - 15, 1, false]];
  return [['Swim', u, 1 - glide], ['Glide', u - 15, glide]];
}

/* ---------- 伴游 ---------- */
const DOLPHINS = [{ side: -7.5, up: 2.4, ahead: 6, ph: 0, scale: 1.8 }, { side: -11, up: .8, ahead: -.5, ph: 1.7, scale: 1.6 }, { side: -7, up: -1, ahead: -6.5, ph: 3.1, scale: 1.45 }];
const TURTLES = [{ side: 8.5, up: .4, ahead: 4.5, ph: .5, scale: 3.1 }];
const dolphinDrift = (e, t) => ({ side: e.side + .8 * Math.sin(t * .5 + e.ph), up: e.up + 1.5 * Math.sin(t * 1.3 + e.ph), ahead: e.ahead + 2.6 * Math.sin(t * .35 + e.ph), pitch: .28 * Math.cos(t * 1.3 + e.ph), roll: .12 * Math.cos(t * .5 + e.ph) });
const turtleDrift = (e, t) => ({ side: e.side + .5 * Math.sin(t * .3 + e.ph), up: e.up + .7 * Math.sin(t * .6 + e.ph), ahead: e.ahead + 1.8 * Math.sin(t * .25 + e.ph), pitch: .1 * Math.cos(t * .6 + e.ph), roll: .1 * Math.cos(t * .3 + e.ph) });
export class SeaEscorts {
  constructor(scene, own, dolphin, turtle, maxViews = 3) {
    const crew = [...(dolphin ? DOLPHINS.map((e, k) => ({ e, k, make: () => makeDolphin(dolphin, own), drift: dolphinDrift, pose: dolphinPose })) : []),
      ...(turtle ? TURTLES.map((e, k) => ({ e, k, make: () => makeTurtle(turtle, own), drift: turtleDrift, pose: turtlePose })) : [])];
    this.slots = Array.from({ length: maxViews }, () => crew.map(c => { const actor = c.make(); actor.root.visible = false; scene.add(actor.root); return { ...c, actor }; }));
    this.p = {}; this.q = {}; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3();
  }
  update(seconds, views) {
    const { p, q, pos, dir, side } = this;
    this.slots.forEach((slot, v) => {
      const view = views[v], track = view?.riftTrack;
      for (const { e, k, actor, drift, pose } of slot) {
        actor.root.visible = !!track;
        if (!track) continue;
        const o = drift(e, seconds), d = view.motion.distance + o.ahead;
        track.sample(d - 1.5, p); track.sample(d + 1.5, q);
        dir.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize(); side.set(dir.z, 0, -dir.x).normalize();
        pos.set((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2).addScaledVector(side, o.side).addScaledVector(UP, o.up);
        dir.y += o.pitch; dir.normalize();
        actor.place(pos, dir, e.scale, o.roll); actor.pose(pose(seconds, k + v * .35));
      }
    });
  }
}

/* ---------- 自由游的海豚群與海龜：繞著大圈游，圈子離每條軌道都夠遠 ---------- */
const SEE = 300;   // 比這更遠就在霧裡，不必算
export class SeaFriends {
  constructor({ scene, own, course, random, dolphin, turtle, avoid = [] }) {
    this.list = []; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3(); this.at = new THREE.Vector3();
    const between = (a, b) => a + (b - a) * random(), points = course.tracks.flatMap(t => Array.from({ length: Math.floor(t.length / 5) }, (_, i) => { const q = {}; t.sample(t.start + i * 5, q); return { x: q.x, y: q.y, z: q.z }; }));
    const ring = (u, side, up, radius, rise, gap) => {   // 找一個不會碰到軌道、海床和沉船的圈子
      for (let tries = 0; tries < 60; tries++) {
        const p = course.along(clamp(u + between(-.07, .07), .04, .95)), r = between(...radius), s = random() < .5 ? -1 : 1, c = { x: p.x + s * (between(...side) + r), y: p.y + between(...up), z: p.z, r, rise };
        if (avoid.some(a => Math.hypot(a.x - c.x, a.z - c.z) < a.r + r)) continue;
        let ok = true;
        for (let i = 0; ok && i < 16; i++) { const a = i / 16 * TAU, x = c.x + r * Math.cos(a), z = c.z + r * Math.sin(a); ok = c.y - rise > course.groundAt(x, z) + 5 && points.every(q => Math.abs(q.z - z) > gap || (q.x - x) ** 2 + (q.y - c.y) ** 2 + (q.z - z) ** 2 > gap * gap); }
        if (ok) return c;
      }
      return null;
    };
    const add = (c, actor, kind, extra) => { actor.root.visible = false; scene.add(actor.root); this.list.push({ c, actor, kind, turn: extra.turn, phase: extra.phase, speed: extra.speed, scale: extra.scale, k: extra.k, out: extra.out || 0, up: extra.up || 0 }); };
    const pods = dolphin ? Math.round(clamp(course.length / 550, 1, 6)) : 0, slow = turtle ? Math.round(clamp(course.length / 260, 2, 12)) : 0;
    for (let i = 0; i < pods; i++) {
      const c = ring((i + .5) / pods, [4, 26], [-4, 16], [18, 30], 4, 12); if (!c) continue;
      const turn = random() < .5 ? 1 : -1, phase = random() * TAU, scale = between(1.7, 2.1);
      for (let k = 0; k < 3; k++) add(c, makeDolphin(dolphin, own), 'dolphin', { turn, phase: phase - turn * k * 5.5 / c.r, speed: 8.5, scale: scale * (k === 2 ? .62 : 1 - k * .08), k: k + i * .4, out: (k % 2 ? 2.6 : -1) * (k ? 1 : 0), up: k * -.9 });   // 第三隻是小海豚
    }
    for (let i = 0; i < slow; i++) {
      const c = ring((i + .5) / slow, [3, 16], [-14, 6], [14, 26], 2, 10); if (!c) continue;
      add(c, makeTurtle(turtle, own), 'turtle', { turn: random() < .5 ? 1 : -1, phase: random() * TAU, speed: 2.6, scale: between(2.6, 3.8), k: random() * 3 });
    }
  }
  /* 某一隻現在在哪裡：this.pos 位置、this.dir 方向 */
  locate(b, seconds) {
    const { c } = b, a = b.phase + b.turn * seconds * b.speed / c.r, r = c.r + b.out, w = b.kind === 'dolphin' ? 3 : 2, { pos, dir } = this;
    pos.set(c.x + r * Math.cos(a), c.y + b.up + c.rise * Math.sin(a * w), c.z + r * Math.sin(a));
    return dir.set(-Math.sin(a) * b.turn, c.rise * w / r * Math.cos(a * w) * b.turn, Math.cos(a) * b.turn).normalize();
  }
  update(seconds, views) {
    const cams = views.filter(v => v.camera).map(v => v.camera.position);
    for (const b of this.list) {
      this.locate(b, seconds);
      const seen = !cams.length || cams.some(c => c.distanceToSquared(this.pos) < SEE * SEE);
      b.actor.root.visible = seen; if (!seen) continue;
      b.actor.place(this.pos, this.dir, b.scale, (b.kind === 'dolphin' ? -.32 : -.16) * b.turn);   // 轉彎時身體往內側傾
      b.actor.pose((b.kind === 'dolphin' ? dolphinPose : turtlePose)(seconds, b.k));
    }
  }
}
