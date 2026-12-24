/* 礦車競速 — 「深海」有骨架的動物（來源與授權見 assets/models/CREDITS.md）
   Meshy 模型＋自製動作：海豚、海龜；Grab3D（CC0）模型＋自製骨架與動作：瓶鼻海豚、大白鯊、小丑魚、螃蟹
   - SeaEscorts：伴游。三隻調皮的海豚一段一段地來（忽快忽慢、從頭頂跳到另一邊，走位見 rr-companions.js），輪流轉圈、朝礦車點頭；
     海龜慢慢游，車子從牠身邊開過去時牠會轉頭看人，只有一小段
   - SeaFriends：軌道附近自由游的海豚群（兩種輪流）、海龜、大白鯊、小丑魚
   - SeaCrabs：站在寶箱旁與沉船沙丘上的螃蟹
   動作都由「現在第幾秒」直接算出，每台裝置看到的都一樣。模型頭朝 +z、原點在身體中央；生物圖鑑（rr-bestiary.js）共用 */
import * as THREE from 'three';
import { rigged } from './rr-whale.js?v=rr42';
import { TAU, UP } from './rr-rift-kit.js?v=rr42';
import { companionAt, meetAt } from './rr-companions.js?v=rr42';

export const DOLPHIN_ID = 'RR_Dolphin', TURTLE_ID = 'RR_Sea-Turtle', BOTTLENOSE_ID = 'RR_Bottlenose', SHARK_ID = 'RR_Great-White', CLOWNFISH_ID = 'RR_Clownfish', CRAB_ID = 'RR_Crab';
const { clamp, smoothstep } = THREE.MathUtils;
const wrap = (t, n) => ((t % n) + n) % n;
/* 海底光線暗，提亮一點，花紋才看得清楚 */
const skin = (roughness, glow) => m => { m.metalness = 0; m.metalnessMap = null; m.roughness = roughness; m.roughnessMap = null; m.side = THREE.FrontSide; m.emissive.set('#d5efff'); m.emissiveMap = m.map; m.emissiveIntensity = glow; };
export const makeDolphin = (model, own) => rigged(model, own, { name: 'Dolphin', radius: 2.4, tune: skin(.4, .3) });
export const makeTurtle = (model, own) => rigged(model, own, { name: 'SeaTurtle', radius: 1.6, tune: skin(.6, .34) });
export const makeBottlenose = (model, own) => rigged(model, own, { name: 'Bottlenose', radius: 2.4, tune: skin(.4, .26) });
export const makeShark = (model, own) => rigged(model, own, { name: 'GreatWhite', radius: 3.6, tune: skin(.45, .3) });
export const makeClownfish = (model, own) => rigged(model, own, { name: 'Clownfish', radius: .09, tune: skin(.5, .4) });
export const makeCrab = (model, own) => rigged(model, own, { name: 'Crab', radius: .16, centre: [0, .035, 0], tune: m => { skin(.55, .3)(m); m.flatShading = true; } });

/* 海豚：24 秒一輪 — 轉一圈（和擺尾同拍，直接接上）→ 游 → 朝左邊點頭 → 游 → 滑行 → 游。k：第幾隻，錯開時間 */
const DOLPHIN_ROUND = 24;
export function dolphinPose(t, k = 0, facing = 1) {   // facing：0 = 礦車在牠右邊，點頭會背對礦車，改成一般游法
  const u = wrap(t + k * 8, DOLPHIN_ROUND);
  if (u < 2.4) return [['Spin', u, 1, false]];
  const greet = facing * smoothstep(u, 9.6, 10.1) * (1 - smoothstep(u, 13.1, 13.6)), glide = smoothstep(u, 17, 18) * (1 - smoothstep(u, 20.6, 21.8));
  return [['Swim', u, 1 - greet - glide], ['Greet', u - 9.6, greet, false], ['Glide', u, glide]];
}
/* 海龜：26 秒一輪 — 划五下 → 滑行 → 轉頭看人（頭尾和滑行同一個姿勢）→ 滑行 → 再划 */
const TURTLE_ROUND = 26;
export function turtlePose(t, k = 0) {
  const u = wrap(t + k * 9, TURTLE_ROUND), glide = smoothstep(u, 12.2, 13.4) * (1 - smoothstep(u, 21, 22.2));
  if (u >= 15 && u < 20) return [['Look', u - 15, 1, false]];
  return [['Swim', u, 1 - glide], ['Glide', u - 15, glide]];
}

/* 大白鯊：30 秒一輪 — 巡游 → 滑行 → 巡游 → 短衝刺 */
export function sharkPose(t, k = 0) {
  const u = wrap(t + k * 11, 30), glide = smoothstep(u, 9, 10.5) * (1 - smoothstep(u, 16, 17.5)), rush = smoothstep(u, 23, 23.6) * (1 - smoothstep(u, 26, 26.8));
  return [['Swim', u, 1 - glide - rush], ['Glide', u, glide], ['Rush', u, rush]];
}
/* 小丑魚：16 秒一輪 — 搖擺游 → 快速扭身 → 停著划鰭（扭身的頭尾和搖擺同一個姿勢） */
export function clownPose(t, k = 0) {
  const u = wrap(t + k * 5, 16), hover = smoothstep(u, 8, 8.6) * (1 - smoothstep(u, 15.2, 16)), dart = smoothstep(u, 5, 5.15) * (1 - smoothstep(u, 6.45, 6.6));
  return [['Swim', u, 1 - hover - dart], ['Hover', u, hover], ['Dart', u - 5, dart, false]];
}
/* 螃蟹：14 秒一輪 — 往左橫走 → 停 → 舉螯 → 停 → 往右橫走回來 → 停。along：往左走了幾公尺（模型大小，乘上縮放才是遊戲裡的距離） */
export function crabPose(t, k = 0) {
  const u = wrap(t + k * 4.3, 14), go = smoothstep(u, 0, .2) * (1 - smoothstep(u, 3, 3.2)), back = smoothstep(u, 9.2, 9.4) * (1 - smoothstep(u, 12.2, 12.4)), walk = go + back;
  const wave = u >= 5 && u < 8, step = clamp(u, 0, 3.2) - clamp(u - 9.2, 0, 3.2);
  return { along: step * .08 - .128, clips: wave ? [['Wave', u - 5, 1, false]] : [['Walk', step, walk], ['Idle', u - 5, 1 - walk]] };   // Idle 從舉螯的時間點接起
}

/* ---------- 伴游 ---------- */
const DOLPHINS = [{ side: 0, up: 2.6, ahead: 4, ph: 0, k: 0, play: 1.15, scale: 1.8 }, { side: 3, up: 1.7, ahead: -3, ph: 1.7, k: 1, play: 1.35, scale: 1.6 }, { side: -.6, up: 1.9, ahead: -9, ph: 3.1, k: 2.4, play: 1.6, scale: 1.45 }];
const TURTLE_SCALE = 3.1;
export class SeaEscorts {
  /* plan：海豚什麼時候來（visitPlan）；spots：在第幾公尺遇到海龜；course.surfaceAt：不要鑽進沙裡 */
  constructor(scene, own, dolphin, turtle, { plan, spots, course }, maxViews = 3) {
    this.plan = plan; this.spots = spots; this.course = course;
    const add = actor => { actor.root.visible = false; scene.add(actor.root); return actor; };
    this.slots = Array.from({ length: maxViews }, () => ({ pod: dolphin ? DOLPHINS.map(e => ({ e, actor: add(makeDolphin(dolphin, own)) })) : [], turtle: turtle ? add(makeTurtle(turtle, own)) : null }));
    this.p = {}; this.q = {}; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3();
  }
  /* 軌道旁的位置與方向：this.pos、this.dir、this.side */
  beside(track, d, side, up, low) {
    const { p, q, pos, dir } = this;
    track.sample(d - 1.5, p); track.sample(d + 1.5, q);
    dir.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize(); this.side.set(dir.z, 0, -dir.x).normalize();
    pos.set((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2).addScaledVector(this.side, side).addScaledVector(UP, up);
    pos.y = Math.max(pos.y, this.course.surfaceAt(pos.x, pos.z) + low);
  }
  update(seconds, views) {
    const { pos, dir, side } = this;
    this.slots.forEach((slot, v) => {
      const view = views[v], track = view?.riftTrack, metres = track ? view.motion.distance - track.start : 0;
      for (const { e, actor } of slot.pod) {
        const o = track ? companionAt(this.plan, e, metres, seconds + v * 7) : null;
        actor.root.visible = !!o; if (!o) continue;
        this.beside(track, view.motion.distance + o.ahead, o.side, o.up, .75 * e.scale);
        dir.multiplyScalar(o.fwd).addScaledVector(side, o.turn); dir.y += o.climb; dir.normalize();
        actor.place(pos, dir, e.scale * Math.max(.01, o.grow), -o.roll); actor.pose(dolphinPose(seconds + o.tempo, Math.round(e.k) + v * .35, smoothstep(-o.side, 2, 5)));   // 往前衝的時候尾巴擺得比較快
      }
      if (!slot.turtle) return;
      const m = track ? meetAt(this.spots, metres) : null, turtle = slot.turtle;
      turtle.root.visible = !!m; if (!m) return;
      this.beside(track, view.motion.distance + m.ahead, m.side, m.up + .35 * Math.sin(seconds * .8), .7 * TURTLE_SCALE);
      dir.y += .06 * Math.cos(seconds * .8); dir.normalize();
      const still = smoothstep(m.ahead, 44, 60);   // 60～44 公尺前：由划水改成滑行，接著轉頭看礦車
      turtle.place(pos, dir, TURTLE_SCALE * Math.max(.01, m.grow), .08 * Math.sin(seconds * .5) * still);
      turtle.pose(m.look > 0 && m.look < 1 ? [['Look', m.look * 4.98, 1, false]] : [['Swim', seconds, still], ['Glide', 0, 1 - still]]);
    });
  }
}

/* ---------- 自由游的動物：繞著大圈游，圈子離每條軌道都夠遠 ---------- */
/* see：比這更遠就在霧裡（或小到看不見），不必算；wave：繞一圈上下起伏幾次；lean：轉彎時往內側傾多少 */
const SWIMMERS = {
  dolphin: { pose: dolphinPose, see: 300, wave: 3, lean: .32 }, bottlenose: { pose: dolphinPose, see: 300, wave: 3, lean: .32 }, turtle: { pose: turtlePose, see: 300, wave: 2, lean: .16 },
  shark: { pose: sharkPose, see: 330, wave: 1, lean: .22 }, clownfish: { pose: clownPose, see: 130, wave: 2, lean: .1 }
};
/* 找一個不會碰到軌道、海床和沉船的圈子 → ring(第幾段 0～1, 側邊距離, 高度, 半徑, 起伏, 離軌道至少幾公尺)；越找越往外；找不到回傳 null */
export function ringFinder({ course, random, avoid = [] }) {
  const between = (a, b) => a + (b - a) * random(), points = course.tracks.flatMap(t => Array.from({ length: Math.floor(t.length / 5) }, (_, i) => { const q = {}; t.sample(t.start + i * 5, q); return { x: q.x, y: q.y, z: q.z }; }));
  return (u, side, up, radius, rise, gap) => {
    const low = Math.min(5, radius[0] * .45 + 1.4);   // 離海床至少幾公尺（小圈子可以低一點）
    for (let tries = 0; tries < 90; tries++) {
      const p = course.along(clamp(u + between(-.07, .07), .04, .95)), r = between(...radius), s = random() < .5 ? -1 : 1, c = { x: p.x + s * (between(...side) + tries * .3 + r), y: p.y + between(...up), z: p.z, r, rise };
      if (avoid.some(a => Math.hypot(a.x - c.x, a.z - c.z) < a.r + r)) continue;
      let floor = -Infinity; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; floor = Math.max(floor, course.groundAt(c.x + r * Math.cos(a), c.z + r * Math.sin(a))); }
      if (c.y - rise < floor + low) c.y = floor + low + rise + random() * 5;
      const near = points.filter(q => Math.abs(q.z - c.z) < r + gap && Math.abs(q.x - c.x) < r + gap);
      let ok = true;
      for (let i = 0; ok && i < 16; i++) { const a = i / 16 * TAU, x = c.x + r * Math.cos(a), z = c.z + r * Math.sin(a); ok = near.every(q => (q.x - x) ** 2 + (q.y - c.y) ** 2 + (q.z - z) ** 2 > gap * gap); }
      if (ok) return c;
    }
    return null;
  };
}
export class SeaFriends {
  constructor({ scene, own, course, random, ring, dolphin, turtle, bottlenose, shark, clownfish }) {
    this.list = []; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3(); this.at = new THREE.Vector3();
    const between = (a, b) => a + (b - a) * random();
    const add = (c, actor, kind, extra) => { actor.root.visible = false; scene.add(actor.root); this.list.push({ c, actor, kind, turn: extra.turn, phase: extra.phase, speed: extra.speed, scale: extra.scale, k: extra.k, out: extra.out || 0, up: extra.up || 0 }); };
    const pods = dolphin || bottlenose ? Math.round(clamp(course.length / 420, 2, 8)) : 0, slow = turtle ? Math.round(clamp(course.length / 260, 2, 12)) : 0;
    for (let i = 0; i < pods; i++) {
      const c = ring((i + .5) / pods, [4, 26], [-4, 16], [18, 30], 4, 12); if (!c) continue;
      const turn = random() < .5 ? 1 : -1, phase = random() * TAU, scale = between(1.7, 2.1), grey = !dolphin || (bottlenose && i % 2 === 0);   // 兩種海豚輪流
      for (let k = 0; k < 3; k++) add(c, grey ? makeBottlenose(bottlenose, own) : makeDolphin(dolphin, own), grey ? 'bottlenose' : 'dolphin', { turn, phase: phase - turn * k * 5.5 / c.r, speed: 8.5, scale: scale * (k === 2 ? .62 : 1 - k * .08), k: k + i * .4, out: (k % 2 ? 2.6 : -1) * (k ? 1 : 0), up: k * -.9 });   // 第三隻是小海豚
    }
    for (let i = 0; i < slow; i++) {
      const c = ring((i + .5) / slow, [3, 16], [-14, 6], [14, 26], 2, 10); if (!c) continue;
      add(c, makeTurtle(turtle, own), 'turtle', { turn: random() < .5 ? 1 : -1, phase: random() * TAU, speed: 2.6, scale: between(2.6, 3.8), k: random() * 3 });
    }
    const hunters = shark ? Math.round(clamp(course.length / 700, 1, 6)) : 0, homes = clownfish ? Math.round(clamp(course.length / 260, 2, 14)) : 0;
    for (let i = 0; i < hunters; i++) {
      const c = ring((i + .5) / hunters, [6, 14], [-1, 8], [14, 24], 2.5, 10.5); if (!c) continue;
      add(c, makeShark(shark, own), 'shark', { turn: random() < .5 ? 1 : -1, phase: random() * TAU, speed: 6.5, scale: between(1.7, 2.3), k: random() * 3 });
    }
    for (let i = 0; i < homes; i++) {   // 三隻一家，在軌道旁邊的小圈子打轉
      const c = ring((i + .5) / homes, [3.5, 7], [-1, 4], [2.6, 4], .5, 5.5); if (!c) continue;
      const turn = random() < .5 ? 1 : -1, phase = random() * TAU;
      for (let k = 0; k < 3; k++) add(c, makeClownfish(clownfish, own), 'clownfish', { turn, phase: phase + k * 2.1, speed: 1.1, scale: between(14, 19) * (k === 2 ? .7 : 1), k: k * 1.3 + i, out: (k - 1) * .5, up: (k - 1) * .8 });
    }
  }
  /* 某一隻現在在哪裡：this.pos 位置、this.dir 方向 */
  locate(b, seconds) {
    const { c } = b, a = b.phase + b.turn * seconds * b.speed / c.r, r = c.r + b.out, w = SWIMMERS[b.kind].wave, { pos, dir } = this;
    pos.set(c.x + r * Math.cos(a), c.y + b.up + c.rise * Math.sin(a * w), c.z + r * Math.sin(a));
    return dir.set(-Math.sin(a) * b.turn, c.rise * w / r * Math.cos(a * w) * b.turn, Math.cos(a) * b.turn).normalize();
  }
  update(seconds, views) {
    const cams = views.filter(v => v.camera).map(v => v.camera.position);
    for (const b of this.list) {
      this.locate(b, seconds);
      const { see, lean, pose } = SWIMMERS[b.kind], seen = !cams.length || cams.some(c => c.distanceToSquared(this.pos) < see * see);
      b.actor.root.visible = seen; if (!seen) continue;
      b.actor.place(this.pos, this.dir, b.scale, -lean * b.turn);   // 轉彎時身體往內側傾
      b.actor.pose(pose(seconds, b.k));
    }
  }
}

/* ---------- 螃蟹：spots = [{ x, z, y（不寫就站在海床上）, face 面向的角度, scale }] ---------- */
export class SeaCrabs {
  constructor({ scene, own, course, model, spots }) {
    this.course = course; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3();
    this.list = spots.map((s, k) => { const actor = makeCrab(model, own); actor.root.visible = false; scene.add(actor.root); return { ...s, k: k * 1.37, actor }; });
  }
  update(seconds, views) {
    const cams = views.filter(v => v.camera).map(v => v.camera.position);
    for (const c of this.list) {
      const { along, clips } = crabPose(seconds, c.k), d = along * c.scale, dx = Math.sin(c.face), dz = Math.cos(c.face);
      const x = c.x + dz * d, z = c.z - dx * d;   // 橫著走：往自己的左邊（UP × 面向）
      this.pos.set(x, c.y ?? this.course.surfaceAt(x, z), z);
      const seen = !cams.length || cams.some(p => p.distanceToSquared(this.pos) < 150 * 150);
      c.actor.root.visible = seen; if (!seen) continue;
      c.actor.place(this.pos, this.dir.set(dx, 0, dz), c.scale); c.actor.pose(clips);
    }
  }
}
