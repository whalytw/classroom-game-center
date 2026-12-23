/* 礦車競速 — 「恐龍時代」的恐龍模型（來源與授權見 assets/models/CREDITS.md）
   - 伴飛翼龍：每台車左右各一隻，拍翅、滑翔，過一陣子就張嘴叫三聲（pteroCue 通知頁面放叫聲）
   - 地標雷龍：站在軌道旁的巨大雷龍，脖子伸到軌道上方，車子從牠脖子底下鑽過去；車子靠近時先仰頭長鳴，再低頭看
   - 長頸龍、暴龍、三角龍、劍龍、棘龍、迅猛龍：在軌道兩旁的地上走走停停
   長頸龍、暴龍有骨架；三角龍、劍龍、棘龍、迅猛龍沒有骨架，腳步寫在頂點程式裡，一次畫一整群。
   所有模型頭朝 +z、原點在腳底的地面。生物圖鑑（rr-bestiary.js）共用這裡的材質與動作 */
import * as THREE from 'three';
import { rigged } from './rr-whale.js?v=rr34';
import { TAU, UP } from './rr-rift-kit.js?v=rr34';

export const PTERO_ID = 'RR_Pterosaur', BRONTO_ID = 'RR_Brontosaurus', SAUROPOD_ID = 'RR_Sauropod', TREX_ID = 'RR_TRex', HERD_ID = 'RR_Dino-Herd';
export const DINO_MODELS = [PTERO_ID, BRONTO_ID, SAUROPOD_ID, TREX_ID, HERD_ID];
const { clamp, smoothstep } = THREE.MathUtils;

/* ---------- 有骨架的四種 ---------- */
const skin = (glow, colour = '#ffffff', side = THREE.FrontSide) => m => {
  m.metalness = 0; m.metalnessMap = null; m.roughness = .72; m.roughnessMap = null; m.side = side; m.color.set(colour);
  m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = glow;   // 背光面也看得清楚花紋
};
export const makePterosaur = (model, own) => rigged(model, own, { name: 'Pterosaur', radius: 4.6, centre: [0, .9, 0], tune: skin(.16) });
export const makeBrontosaurus = (model, own) => rigged(model, own, { name: 'Brontosaurus', radius: 14, centre: [0, 8, 0], tune: skin(.14) });
export const makeSauropod = (model, own, colour) => rigged(model, own, { name: 'Sauropod', radius: 11, centre: [0, 5, 0], tune: skin(.12, colour) });
export const makeTRex = (model, own) => rigged(model, own, { name: 'TRex', radius: 9, centre: [0, 3, 0], tune: skin(.2) });
export const SAUROPOD_PACE = 1.196, TREX_PACE = 3;   // 走路動作用原本速度播時，每秒前進幾公尺（縮放 1）

/* ---------- 沒有骨架的四種：腳步寫在頂點程式裡 ----------
   split：前腳與後腳的分界（z）；front／back：腳的中心（z）；reach：腳的前後範圍；hip：腿從多高開始動；step：一步擺多遠；biped：兩隻腳走路 */
export const HERD_KINDS = {
  Triceratops: { name: '三角龍', split: .3, front: 1.75, back: -1.05, reach: 1.15, hip: 1.45, step: .62, lift: .34, neck: 2.2, tail: -2.2, pace: 1.5 },
  Stegosaurus: { name: '劍龍', split: 1.3, front: 2.45, back: .1, reach: .95, hip: 1.35, step: .58, lift: .3, neck: 2.8, tail: -.9, pace: 1.3 },
  Spinosaurus: { name: '棘龍', split: 1.8, front: 3.5, back: -.2, reach: 1, hip: 1.45, step: .75, lift: .35, neck: 4.3, tail: -1.2, pace: 1.9 },
  Velociraptor: { name: '迅猛龍', split: -9, front: .1, back: .1, reach: .45, hip: .46, step: .3, lift: .13, neck: 9, tail: -.2, pace: 2.1, biped: true }
};
const f = v => (Math.round(v * 1000) / 1000).toFixed(3);
/* gait（每一隻一組）：x = 腳步走到哪裡（弧度）、y = 走路的幅度（0 站著～1 走路） */
function striding(material, clock, k) {
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.vertexShader = 'uniform float clock; attribute vec2 gait;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float id = float(gl_InstanceID) * 1.7; float isFront = step(${f(k.split)}, position.z); float mid = isFront > .5 ? ${f(k.front)} : ${f(k.back)};
        float leg = smoothstep(${f(k.hip)}, ${f(k.hip * .35)}, position.y) * smoothstep(${f(k.reach * 1.35)}, ${f(k.reach * .9)}, abs(position.z - mid));
        float ph = gait.x + (position.x > 0. ? 0. : 3.14159) ${k.biped ? '' : '+ isFront * 1.5708'};
        transformed.z += sin(ph) * leg * gait.y * ${f(k.step)};
        transformed.y += max(0., cos(ph)) * leg * gait.y * ${f(k.lift)} + sin(clock * 1.5 + id) * smoothstep(${f(k.hip)}, ${f(k.hip * 2.2)}, position.y) * ${f(k.hip * .02)};
        float tl = max(0., ${f(k.tail)} - position.z); transformed.x += sin(clock * 1.3 + id - tl * .5) * tl * tl * ${f(k.biped ? .22 : .025)};
        float nk = max(0., position.z - ${f(k.neck)}); transformed.x += sin(clock * .7 + id * 2.) * nk * .13; transformed.y += sin(clock * .9 + id) * nk * .09; }`);
  };
  material.customProgramCacheKey = () => 'stride' + JSON.stringify(k);
  return material;
}
/* 模型包裡某個名字的零件 → [[形狀, 材質], …]（材質只調一次，之後共用） */
const packed = new WeakMap();
function herdParts(model, node, own) {
  const out = []; model.root.updateMatrixWorld(true);
  model.root.getObjectByName(node)?.traverse(m => {
    if (!m.isMesh) return;
    let g = packed.get(m);
    if (!g) {   // 壓縮過的座標先展開，著色器裡的公尺數才對
      g = m.geometry.clone(); const P = m.geometry.attributes.position, a = new Float32Array(P.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3);
      g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeBoundingBox(); packed.set(m, g);
    }
    out.push([g, own(m.material.clone())]);
  });
  return out;
}
export function herdLook(model, kind, own, clock, far = false) {
  return herdParts(model, kind + (far ? 'Far' : ''), own).map(([g, m]) => { skin(.2)(m); if (kind === 'Velociraptor') m.side = THREE.DoubleSide; return [g, striding(m, clock, HERD_KINDS[kind])]; });
}
/* 遠方盤旋的翼龍：伴飛翼龍的減面版，翅膀在頂點程式裡拍 */
export function flockLook(model, own, clock) {
  return herdParts(model, 'PteroFar', own).map(([g, m]) => {
    skin(.12)(m); m.side = THREE.DoubleSide;
    m.onBeforeCompile = shader => { shader.uniforms.clock = clock; shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float wing = max(0., abs(position.x) - .3); transformed.y += sin(clock * 4.6 + float(gl_InstanceID) * 1.71 - wing * .35) * wing * .42;'); };
    m.customProgramCacheKey = () => 'pteroflock';
    return [g, m];
  });
}

/* ---------- 走走停停：走 walk 秒、停 rest 秒，起步與停下都是慢慢來。回傳 { far：走了幾「秒」、on：0～1 走路的程度、rest：停了幾秒 } ---------- */
const RAMP = 1.2;
export function amble(t, walk, rest) {
  const P = walk + rest, n = Math.floor(t / P), m = t - n * P, full = walk - RAMP;
  const far = m < RAMP ? m * m / 2 / RAMP : m < walk - RAMP ? m - RAMP / 2 : m < walk ? full - (walk - m) ** 2 / 2 / RAMP : full;
  return { far: n * full + far, on: clamp(Math.min(m, walk - m) / RAMP, 0, 1), rest: m - walk, turn: n };
}

/* ---------- 伴飛翼龍 ---------- */
export const pteroCue = { fn: null };   // fn(車道, 第幾聲 0～2)：頁面收到就放叫聲
const BEAT = 1.2, CALL_EVERY = BEAT * 11, CALL_LONG = 3.6, CALL_AT = [.47, 1.33, 2.2];   // 拍一下 1.2 秒；13.2 秒叫一輪；三聲在動作的第幾秒
const WINGMEN = [{ side: -9.5, up: 5.2, ahead: 9, ph: 0, scale: 1.55 }, { side: 10.5, up: 7, ahead: 4, ph: 2.1, scale: 1.75 }];
/* 第 k 隻在第 t 秒的動作：拍翅 ↔ 滑翔，輪到牠就邊飛邊叫（拍子對得上，不會跳） */
export function pteroPose(t, k = 0) {
  const u = (((t - k * BEAT * 6) % CALL_EVERY) + CALL_EVERY) % CALL_EVERY;
  if (u < CALL_LONG) return { list: [['FlyCall', u, 1, false]], call: u };
  const glide = smoothstep(u, 5.2, 6) * (1 - smoothstep(u, 9.6, 10.6));
  return { list: [['Fly', u, 1 - glide], ['Glide', t, glide]], call: -1 };
}
export class PteroEscorts {
  constructor(scene, model, own, maxViews = 3) {
    this.slots = Array.from({ length: maxViews }, () => WINGMEN.map(() => { const a = makePterosaur(model, own); a.root.visible = false; scene.add(a.root); return { a, last: -1 }; }));
    this.p = {}; this.q = {}; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3();
  }
  update(seconds, views) {
    const { p, q, pos, dir, side } = this;
    this.slots.forEach((slot, v) => {
      const view = views[v], track = view?.riftTrack;
      slot.forEach((s, k) => {
        s.a.root.visible = !!track;
        if (!track) { s.last = -1; return; }
        const e = WINGMEN[k], t = seconds, d = view.motion.distance + e.ahead + 4 * Math.sin(t * .3 + e.ph);
        track.sample(d - 1.5, p); track.sample(d + 1.5, q);
        dir.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize(); side.set(dir.z, 0, -dir.x).normalize();
        pos.set((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2).addScaledVector(side, e.side + 1.4 * Math.sin(t * .4 + e.ph)).addScaledVector(UP, e.up + 1.3 * Math.sin(t * .9 + e.ph) - e.scale);
        dir.y += .1 * Math.cos(t * .9 + e.ph); dir.normalize();
        s.a.place(pos, dir, e.scale, -.28 * Math.cos(t * .4 + e.ph) - .05 * Math.sign(e.side));
        const now = pteroPose(t, k); s.a.pose(now.list);
        if (now.call >= 0 && s.last >= 0 && now.call > s.last && now.call - s.last < .5) CALL_AT.forEach((c, i) => { if (s.last < c && now.call >= c) pteroCue.fn?.(view, i); });
        s.last = now.call < 0 ? 0 : now.call;
      });
    });
  }
}

/* ---------- 地標雷龍 ----------
   先挑三條軌道靠得最近的幾個地方，再從中找一個位置：脖子要在每條軌道上方、身體和腳離軌道夠遠。
   地面不夠高就在牠腳下堆一座小丘，最後回傳每格更新用的東西 */
const REST = 9;   // 低頭時頭的高度（模型公尺）
const SPINE = ['Pelvis', 'Chest', 'Neck1', 'Neck2', 'Neck3', 'Neck4', 'Neck5', 'Neck6', 'Neck7', 'Neck8', 'Head', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'ArmUpper.L', 'ArmUpper.R', 'Hand.L', 'Hand.R', 'Thigh.L', 'Thigh.R', 'Foot.L', 'Foot.R'];
const GIRTH = { Pelvis: 2.3, Chest: 2.1, Neck1: 1.5, Neck2: 1.25, Neck3: 1.05, Tail1: 1.6, Tail2: 1.2 };
const safe = name => THREE.PropertyBinding.sanitizeNodeName(name);
export function brontoLandmark(scene, own, course, model) {
  const actor = makeBrontosaurus(model, own), root = actor.root; scene.add(root); root.name = 'GiantBrontosaurus';
  const v = new THREE.Vector3(), nose = new THREE.Vector3();
  /* 各種姿勢下每根骨頭的位置（模型座標）；相鄰兩根中間再補一點 */
  const shape = [['Idle', 0], ['Idle', 2.6], ['Idle', 6.1], ['LookDown', 1.5], ['LookDown', 3], ['Call', 2]].flatMap(([clip, t]) => {
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1); actor.pose([[clip, t, 1, false]]); root.updateMatrixWorld(true);
    const at = SPINE.map(n => ({ n, p: root.getObjectByName(safe(n)).getWorldPosition(new THREE.Vector3()), r: GIRTH[n] || .8 }));
    if (clip === 'LookDown' && t === 3) nose.copy(at.find(a => a.n === 'Head').p);
    return at.flatMap((a, i) => i && i < 17 && i !== 11 ? [a, { p: a.p.clone().lerp(at[i - 1].p, .5), r: Math.max(a.r, at[i - 1].r) }] : [a]);
  });
  const paths = course.tracks.map(t => { const out = [], q = {}; for (let m = 0; m <= t.length; m += 3) { t.sample(t.start + m, q); out.push(new THREE.Vector3(q.x, q.y + 1.8, q.z)); } return out; });
  let best = null;
  /* 三條軌道在 z 這裡散得多開（左右＋上下） */
  const spread = z => { const at = paths.map(path => path.reduce((a, p) => Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a)), xs = at.map(p => p.x), ys = at.map(p => p.y); return Math.max(...xs) - Math.min(...xs) + 1.5 * (Math.max(...ys) - Math.min(...ys)); };
  /* 軌道到 z 之前的 200 公尺有多彎：迴圈、陡坡會讓人看不到前面的雷龍 */
  const twist = z => paths.reduce((sum, path) => { const i = path.findIndex(p => p.z >= z); if (i < 67) return sum + 200; const part = path.slice(i - 67, i), ys = part.map(p => p.y); return sum + 200 - (path[i].z - part[0].z) + .7 * (Math.max(...ys) - Math.min(...ys)); }, 0) / paths.length;
  const spots = Array.from({ length: 27 }, (_, i) => .36 + i * .02).map(u => course.along(u).z).map((z, i) => ({ z, bad: spread(z) + twist(z) + 40 * Math.abs(i * .02 - .22) })).sort((a, b) => a.bad - b.bad).slice(0, 5);
  for (const { z, bad } of spots) for (const flip of [1, -1]) {
    const near = paths.map(path => path.filter(p => Math.abs(p.z - z) < 170));
    const here = near.map(path => path.reduce((a, p) => Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a)), top = Math.max(...here.map(p => p.y)), xs = here.map(p => p.x);
    const edge = flip > 0 ? Math.max(...xs) : Math.min(...xs), middle = xs.reduce((a, b) => a + b) / xs.length;
    const hill = Math.min(...near.map(path => path.reduce((a, p) => Math.abs(p.z - z) < 70 ? Math.min(a, p.y) : a, Infinity))) - 27;   // 小丘最高到最低那條軌道底下 25 公尺
    for (const gap of [26, 34, 42, 52]) for (const lift of [7, 12, 18]) for (const turn of [.35, .1]) {
      const x = edge + flip * gap, g = Math.max(course.groundAt(x, z), hill), S = clamp((top + lift - g) / REST, 3.6, 8.5), yaw = Math.atan2(-flip, 0) + flip * -turn;   // 面向軌道，臉稍微轉向開過來的車子
      const cs = Math.cos(yaw), sn = Math.sin(yaw); let free = Infinity;
      for (const b of shape) {
        const X = x + S * (b.p.x * cs + b.p.z * sn), Y = g + S * b.p.y, Z = z + S * (b.p.z * cs - b.p.x * sn);
        for (const path of near) for (const p of path) { const d = Math.hypot(p.x - X, p.y - Y, p.z - Z) - b.r * S; if (d < free) free = d; }
        if (free < 1.5) break;
      }
      const hx = x + S * (nose.x * cs + nose.z * sn), hz = z + S * (nose.z * cs - nose.x * sn);
      const score = Math.min(free, 6) * 10 - Math.abs(hx - middle) * .5 - S * 3 - bad * .1;
      if (!best || score > best.score) best = { score, free, x, z, g, S, yaw, flip, hx, hz };
    }
  }
  const { x, z, S, yaw } = best;
  // 四隻腳踩的地方墊到一樣高
  let high = best.g; for (let a = 0; a < 12; a++) high = Math.max(high, course.groundAt(x + Math.cos(a / 12 * TAU) * 2.5 * S, z + Math.sin(a / 12 * TAU) * 2.5 * S));
  course.bumps.push({ x, z, rx: 4.5 * S, rz: 4.5 * S, y: high }); best.y = course.groundAt(x, z) - .02 * S;
  root.position.set(x, best.y, z); root.rotation.set(0, yaw, 0); root.scale.setScalar(S);
  /* 每條軌道走到牠的頭底下是第幾公尺（沿著軌道量，有迴圈也準） */
  const under = new Map(course.tracks.map((t, k) => [t, t.start + 3 * Math.max(0, paths[k].findIndex(p => p.z >= best.hz))]));
  const ahead = view => (under.get(view.riftTrack) ?? -1e9) - view.motion.distance;
  return {
    root, site: best,
    ahead,   // 這台車沿著軌道離牠還有幾公尺（過了是負的）：平板用來決定什麼時候放字卡與叫聲
    /* 仰頭長鳴、低頭看都照「車子離牠還有幾公尺」決定，所以重新整理、倒轉都對得上 */
    update(seconds, views) {
      let call = -1, bend = 0, close = !views.length;
      for (const view of views) {
        if (!view.riftTrack) continue;
        const to = ahead(view);
        if (view.camera && view.camera.position.distanceToSquared(v.set(x, best.y, z)) < 1050 * 1050) close = true;
        if (to > 215 && to < 305) call = Math.max(call, (305 - to) / 90 * 4);
        bend = Math.max(bend, smoothstep(-to, -225, -115) * (1 - smoothstep(-to, 25, 90)));
      }
      root.visible = close; if (!close) return;
      const w = smoothstep(bend, 0, .12), c = call < 0 ? 0 : smoothstep(call, 0, .5) * (1 - smoothstep(call, 3.5, 4));
      actor.pose([['Idle', seconds * .7, Math.max(0, 1 - w - c)], ['LookDown', bend * 2.75 + .22 * Math.sin(seconds * 1.1) * bend, w], ['Call', call, Math.min(c, 1 - w), false]]);
    }
  };
}

/* ---------- 地上的恐龍 ----------
   軌道兩旁每隔一段放一群，同一群繞同一個大圈走，走走停停 */
const ORDER = ['Sauropod', 'Triceratops', 'Stegosaurus', 'TRex', 'Velociraptor', 'Sauropod', 'Spinosaurus', 'Triceratops'];
const GROUP = {   // 軌道離地約 40 公尺，所以放得比真的大，從車上才看得清楚
  Sauropod: { n: 2, s: [2.1, 2.8], r: [48, 75], off: [50, 85], gap: 46, walk: 26, rest: 12 },
  TRex: { n: 1, s: [2.8, 3.5], r: [40, 60], off: [34, 55], gap: 0, walk: 17, rest: 7 },
  Triceratops: { n: 4, s: [2.7, 3.4], r: [42, 62], off: [32, 58], gap: 30, walk: 22, rest: 9 },
  Stegosaurus: { n: 3, s: [2.7, 3.4], r: [40, 58], off: [32, 58], gap: 33, walk: 18, rest: 11 },
  Spinosaurus: { n: 2, s: [2.3, 2.8], r: [42, 60], off: [34, 60], gap: 46, walk: 20, rest: 9 },
  Velociraptor: { n: 7, s: [5.2, 6.4], r: [36, 50], off: [24, 42], gap: 14, walk: 24, rest: 5 }
};
const HIDES = ['#ffffff', '#e8f0d8', '#ffe9cf', '#dff0f0', '#f4e4e0'];
export class DinoHerds {
  constructor({ scene, own, course, random, clock, cache, avoid = [] }) {
    this.course = course; this.beasts = []; this.kinds = new Map(); this.p = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.e = new THREE.Vector3(); this.s = new THREE.Vector3();
    const between = (a, b) => a + (b - a) * random(), model = { Sauropod: cache.get(SAUROPOD_ID), TRex: cache.get(TREX_ID) }, herd = cache.get(HERD_ID);
    const order = ORDER.filter(k => model[k] || (herd && HERD_KINDS[k])), slots = order.length ? Math.round(clamp(course.length / 62, 9, 30)) : 0;
    const start = Math.floor(random() * order.length); let left = random() < .5 ? 1 : -1; const most = { Sauropod: 10, TRex: 4 }, used = {};
    for (let i = 0; i < slots; i++) {
      const kind = order[(start + i) % order.length], G = GROUP[kind], s0 = between(...G.s); left = -left;
      let centre = null;
      for (let tries = 0; tries < 12 && !centre; tries++) {   // 不要走進地標的腳底下
        const p = course.along((i + .2 + .6 * random()) / slots), radius = between(...G.r), x = p.x + left * (between(...G.off) + radius * .55), z = p.z + between(-25, 25);
        if (avoid.every(a => Math.hypot(a.x - x, a.z - z) > a.r + radius + 14)) centre = { x, z, radius };
        else if (tries % 2) left = -left;
      }
      if (!centre) continue;
      const turn = random() < .5 ? 1 : -1, phase = random() * TAU, since = random() * 40;
      for (let k = 0; k < G.n; k++) {
        if ((used[kind] = (used[kind] || 0) + 1) > (most[kind] || 99)) break;
        const s = s0 * between(.86, 1.1) * (kind === 'Sauropod' && k === 1 ? .6 : 1), radius = centre.radius + (k % 2 ? 1 : -1) * (k ? G.gap * between(.28, .42) : 0);   // 第二隻長頸龍是小的
        this.beasts.push({ kind, x: centre.x, z: centre.z, radius, turn, phase: phase - turn * k * G.gap / centre.radius * (G.n > 4 ? .55 : .8), s, since: since + k * between(.6, 1.6), walk: G.walk, rest: G.rest, odd: random() * 30, colour: HIDES[Math.floor(random() * HIDES.length)] });
      }
    }
    for (const b of this.beasts) {
      if (model[b.kind]) {
        b.actor = b.kind === 'TRex' ? makeTRex(model.TRex, own) : makeSauropod(model.Sauropod, own, b.colour);
        b.pace = (b.kind === 'TRex' ? TREX_PACE * .85 : SAUROPOD_PACE * 1.05) * b.s; scene.add(b.actor.root); continue;
      }
      b.pace = HERD_KINDS[b.kind].pace * Math.sqrt(b.s) * 1.1;
      if (!this.kinds.has(b.kind)) this.kinds.set(b.kind, { list: [], sets: [] });
      this.kinds.get(b.kind).list.push(b);
    }
    for (const [kind, K] of this.kinds) for (const far of kind === 'Velociraptor' ? [false] : [false, true]) {
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(K.list.length * 2), 2); gait.setUsage(THREE.DynamicDrawUsage);
      const meshes = herdLook(herd, kind, own, clock, far).map(([g, mat]) => {
        const shape = own(new THREE.BufferGeometry()); shape.setIndex(g.index); for (const [n, a] of Object.entries(g.attributes)) shape.setAttribute(n, a); shape.setAttribute('gait', gait);
        const mesh = new THREE.InstancedMesh(shape, mat, K.list.length); mesh.name = kind + (far ? 'Far' : ''); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return mesh;
      });
      K.sets.push({ far, gait, meshes, n: 0 });
    }
  }
  /* 某一隻現在在哪裡：this.p 位置、this.dir 方向（跟著坡度） */
  locate(b, seconds) {
    const w = amble(seconds + b.since, b.walk, b.rest), gone = w.far * b.pace, a = b.phase + b.turn * gone / b.radius, { course, p, dir } = this;
    p.set(b.x + b.radius * Math.cos(a), 0, b.z + b.radius * Math.sin(a)); dir.set(-Math.sin(a) * b.turn, 0, Math.cos(a) * b.turn);
    const long = 2.6 * b.s, up = course.groundAt(p.x + dir.x * long, p.z + dir.z * long), down = course.groundAt(p.x - dir.x * long, p.z - dir.z * long);
    p.y = (up + down) / 2 - .12 * b.s; dir.y = (up - down) / 2 / long; dir.normalize();
    return { ...w, gone };
  }
  update(seconds, views) {
    const { p, dir, m, e, s } = this, cams = views.filter(v => v.camera).map(v => v.camera.position);
    const range = () => { let d = Infinity; for (const c of cams) d = Math.min(d, c.distanceToSquared(p)); return cams.length ? Math.sqrt(d) : 0; };
    for (const K of this.kinds.values()) for (const S of K.sets) S.n = 0;
    for (const b of this.beasts) {
      const w = this.locate(b, seconds), d = range();
      if (b.actor) {
        b.actor.root.visible = d < 640; if (d >= 640) continue;
        b.actor.place(p, dir, b.s);
        const idle = seconds * .8 + b.odd;
        if (b.kind === 'TRex') {   // 停下來就吼一聲
          const r = smoothstep(w.rest, .2, .7) * (1 - smoothstep(w.rest, 2.6, 3.1)); b.actor.pose([['TRex_Walk', w.gone / (TREX_PACE * b.s), w.on], ['TRex_Idle', idle, (1 - w.on) * (1 - r)], ['TRex_Attack', (w.rest - .2) * .7, (1 - w.on) * r, false]]);
        } else {                   // 停下來低頭吃草，再抬頭
          const g = smoothstep(w.rest, .2, .8) * (1 - smoothstep(w.rest, 10, 10.6)); b.actor.pose([['Walk', w.gone / (SAUROPOD_PACE * b.s), w.on], ['Idle', idle, (1 - w.on) * (1 - g)], ['Graze', w.rest - .4, (1 - w.on) * g, false]]);
        }
        continue;
      }
      const K = this.kinds.get(b.kind), far = d > 210, S = K.sets[far && K.sets.length > 1 ? 1 : 0], fade = b.kind === 'Velociraptor' ? 1 - smoothstep(d, 260, 320) : 1;
      if (d > 700 || fade <= 0) continue;
      m.identity(); m.lookAt(e.copy(p).add(dir), p, UP); m.scale(s.setScalar(b.s * fade)); m.setPosition(p);
      for (const mesh of S.meshes) mesh.setMatrixAt(S.n, m);
      S.gait.setXY(S.n++, w.gone / (b.s * HERD_KINDS[b.kind].step * .7) + b.odd, w.on);
    }
    for (const K of this.kinds.values()) for (const S of K.sets) { S.gait.needsUpdate = true; for (const mesh of S.meshes) { mesh.count = S.n; mesh.visible = S.n > 0; mesh.instanceMatrix.needsUpdate = true; } }
  }
}
