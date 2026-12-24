/* 礦車競速 — 「恐龍時代」的恐龍模型（來源與授權見 assets/models/CREDITS.md）
   - 伴飛翼龍：每台車左右各一隻，拍翅、滑翔，過一陣子就張嘴叫三聲（pteroCue 通知頁面放叫聲）
   - 地標雷龍：站在軌道旁的巨大雷龍，脖子伸到軌道上方，車子從牠脖子底下鑽過去；車子靠近時先仰頭長鳴，再低頭看
   - 長頸龍、暴龍、三角龍、劍龍、棘龍、迅猛龍：在軌道兩旁的地上走走停停
   長頸龍、暴龍有骨架；三角龍、劍龍、棘龍、迅猛龍沒有骨架，腳步寫在頂點程式裡，一次畫一整群。
   所有模型頭朝 +z、原點在腳底的地面。生物圖鑑（rr-bestiary.js）共用這裡的材質與動作 */
import * as THREE from 'three';
import { rigged } from './rr-whale.js?v=rr42';
import { TAU, UP } from './rr-rift-kit.js?v=rr42';
import { plantFeet } from './rr-feet.js?v=rr42';
import { companionAt } from './rr-companions.js?v=rr42';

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
export const makeTRex = (model, own, clips = null) => plantFeet(rigged(model, own, { name: 'TRex', radius: 9, centre: [0, 3, 0], tune: skin(.2), clips: clips && [...new Set([...clips, 'TRex_Idle'])] }), [['thighL', 'shinL', 'footL'], ['thighR', 'shinR', 'footR']], { rest: 'TRex_Idle' });   // 腳踩在地上，不會沉下去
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
  return herdParts(model, kind + (far ? 'Far' : ''), own).map(([g, m]) => { skin(.2)(m); return [g, striding(m, clock, HERD_KINDS[kind])]; });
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

/* ---------- 腳下的影子：柔和的黑色圓片（異次元沒有真的陰影，沒有它動物會像浮在地上）。回傳 [形狀, 材質] ---------- */
export function blobShadows(own) {
  const m = own(new THREE.MeshBasicMaterial({ color: '#1a1208', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vBlob;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBlob = position.xz;');
    shader.fragmentShader = 'varying vec2 vBlob;\n' + shader.fragmentShader.replace('#include <color_fragment>', 'float blob = 1. - smoothstep(.12, 1., length(vBlob)); diffuseColor.rgb = diffuse; diffuseColor.a = .5 * blob;');
  };
  m.customProgramCacheKey = () => 'blob';
  return [own(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), m];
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
const WINGMEN = [{ side: 1, up: 9.4, ahead: 9, ph: 0, k: 0, over: 11, scale: 1.55 }, { side: 6, up: 11.5, ahead: 1, ph: 2.1, k: 3, over: 13, scale: 1.75 }];   // 走位見 rr-companions.js
/* 第 k 隻在第 t 秒的動作：拍翅 ↔ 滑翔，輪到牠就邊飛邊叫（拍子對得上，不會跳） */
export function pteroPose(t, k = 0) {
  const u = (((t - k * BEAT * 6) % CALL_EVERY) + CALL_EVERY) % CALL_EVERY;
  if (u < CALL_LONG) return { list: [['FlyCall', u, 1, false]], call: u };
  const glide = smoothstep(u, 5.2, 6) * (1 - smoothstep(u, 9.6, 10.6));
  return { list: [['Fly', u, 1 - glide], ['Glide', t, glide]], call: -1 };
}
export class PteroEscorts {
  constructor(scene, model, own, plan, maxViews = 3) {   // plan：什麼時候來（visitPlan）
    this.plan = plan;
    this.slots = Array.from({ length: maxViews }, () => WINGMEN.map(() => { const a = makePterosaur(model, own); a.root.visible = false; scene.add(a.root); return { a, last: -1 }; }));
    this.p = {}; this.q = {}; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.side = new THREE.Vector3();
  }
  update(seconds, views) {
    const { p, q, pos, dir, side } = this;
    this.slots.forEach((slot, v) => {
      const view = views[v], track = view?.riftTrack;
      slot.forEach((s, k) => {
        const e = WINGMEN[k], t = seconds, o = track ? companionAt(this.plan, e, view.motion.distance - track.start, t) : null;
        s.a.root.visible = !!o;
        if (!o) { s.last = -1; return; }
        const d = view.motion.distance + o.ahead;
        track.sample(d - 1.5, p); track.sample(d + 1.5, q);
        dir.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize(); side.set(dir.z, 0, -dir.x).normalize();
        pos.set((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2).addScaledVector(side, o.side).addScaledVector(UP, o.up - e.scale);
        dir.multiplyScalar(o.fwd).addScaledVector(side, o.turn); dir.y += o.climb; dir.normalize();
        s.a.place(pos, dir, e.scale * Math.max(.01, o.grow), -o.roll * 1.3);
        const now = pteroPose(t, k); s.a.pose(now.list);
        if (now.call >= 0 && s.last >= 0 && now.call > s.last && now.call - s.last < .5) CALL_AT.forEach((c, i) => { if (s.last < c && now.call >= c) pteroCue.fn?.(view, i); });
        s.last = now.call < 0 ? 0 : now.call;
      });
    });
  }
}

/* ---------- 地標雷龍 ----------
   在霸王龍追車之後找一個位置：低頭時頭在軌道上方、身體和腳離軌道夠遠。腳下的地面會墊平，最後回傳每格更新用的東西 */
const SPINE = ['Pelvis', 'Chest', 'Neck1', 'Neck2', 'Neck3', 'Neck4', 'Neck5', 'Neck6', 'Neck7', 'Neck8', 'Head', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'ArmUpper.L', 'ArmUpper.R', 'Hand.L', 'Hand.R', 'Thigh.L', 'Thigh.R', 'Foot.L', 'Foot.R'];
const GIRTH = { Pelvis: 2.3, Chest: 2.1, Neck1: 1.5, Neck2: 1.25, Neck3: 1.05, Tail1: 1.6, Tail2: 1.2 };
const safe = name => THREE.PropertyBinding.sanitizeNodeName(name);
/* 霸王龍從異次元的幾成開始追（rr-trex-chase.js）：整段大約跑 435 公尺；路線短的話一進來就追，才不會和雷龍撞在一起 */
export const chaseAt = length => length < 1400 ? .05 : .36;
/* 一串點（x、y、z 連著放）裡離某個位置最近的距離平方：這裡要比幾千萬次，所以用最省的寫法 */
function nearest(dots, x, y, z) {
  let best = Infinity;
  for (let i = 0; i < dots.length; i += 3) { const dx = dots[i] - x, dy = dots[i + 1] - y, dz = dots[i + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q < best) best = q; }
  return best;
}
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
  const spots = Array.from({ length: 13 }, (_, i) => clamp(chaseAt(course.length) + 745 / course.length, .64, .88) + i * .02).filter(u => u <= .92).map(u => course.along(u).z).filter((z, i, a) => z > course.rex.z + 165 || i === a.length - 1).map((z, i) => ({ z, bad: spread(z) + twist(z) + i })).sort((a, b) => a.bad - b.bad).slice(0, 5);
  for (const { z, bad } of spots) for (const flip of [1, -1]) {
    const near = paths.map(path => path.filter(p => Math.abs(p.z - z) < 170));
    const dots = Float64Array.from(near.flat().flatMap(p => [p.x, p.y, p.z]));
    const here = near.map(path => path.reduce((a, p) => Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a)), xs = here.map(p => p.x);
    const edge = flip > 0 ? Math.max(...xs) : Math.min(...xs), middle = xs.reduce((a, b) => a + b) / xs.length;
    for (const gap of [9, 12, 15, 19, 24]) for (const S of [2.2, 1.9, 1.6]) for (const turn of [.35, .1]) {
      const x = edge + flip * gap, g = course.groundAt(x, z), yaw = Math.atan2(-flip, 0) + flip * -turn;   // 面向軌道，臉稍微轉向開過來的車子
      const cs = Math.cos(yaw), sn = Math.sin(yaw); let free = Infinity;
      for (const b of shape) {
        const X = x + S * (b.p.x * cs + b.p.z * sn), Y = g + S * b.p.y, Z = z + S * (b.p.z * cs - b.p.x * sn);
        const q = nearest(dots, X, Y, Z), d = Math.sqrt(q) - b.r * S; if (d < free) free = d;
        if (free < 1.5) break;
      }
      const hx = x + S * (nose.x * cs + nose.z * sn), hz = z + S * (nose.z * cs - nose.x * sn);
      const score = Math.min(free, 4.5) * 10 - Math.abs(hx - middle) * .7 + S * 4 - bad * .1;
      if (!best || score > best.score) best = { score, free, x, z, g, S, yaw, flip, hx, hz };
    }
  }
  const { x, z, S, yaw } = best;
  // 四隻腳踩的地方整平
  let sum = 0; for (let a = 0; a < 12; a++) sum += course.groundAt(x + Math.cos(a / 12 * TAU) * 2.5 * S, z + Math.sin(a / 12 * TAU) * 2.5 * S) / 12;
  course.flats.push({ x, z, r: 4.2 * S, y: sum }); best.y = sum - .02 * S;
  const shadow = new THREE.Mesh(...blobShadows(own)); shadow.position.set(x, sum + .14, z); shadow.rotation.y = yaw; shadow.scale.set(3.1 * S, 1, 5.2 * S); shadow.name = 'GiantShadow'; scene.add(shadow);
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
   軌道兩旁每隔一段放一群，沿著和軌道平行的長圓形路線（兩段直線＋兩個半圓）走走停停，所以大部分時間都在軌道旁邊 */
const ORDER = ['Sauropod', 'Triceratops', 'Stegosaurus', 'TRex', 'Velociraptor', 'Sauropod', 'Spinosaurus', 'Triceratops'];
const GROUP = {   // s 比真實大一點，坐在車上才有魄力；r：半圓的半徑；h：直線的一半長；off：離最近的軌道幾公尺；wide：身體半寬
  Sauropod: { n: 2, s: [1.75, 2.2], r: [17, 21], h: [24, 34], off: [11, 19], gap: 32, walk: 26, rest: 12, wide: 4.4 },
  TRex: { n: 1, s: [1.9, 2.3], r: [10, 13], h: [20, 30], off: [8, 14], gap: 0, walk: 17, rest: 7, wide: 3.8 },
  Triceratops: { n: 4, s: [1.8, 2.25], r: [12, 15], h: [20, 30], off: [7.5, 13], gap: 21, walk: 22, rest: 9, wide: 3.4 },
  Stegosaurus: { n: 3, s: [1.8, 2.25], r: [12, 15], h: [18, 28], off: [7.5, 13], gap: 22, walk: 18, rest: 11, wide: 3.1 },
  Spinosaurus: { n: 2, s: [1.7, 2], r: [15, 18], h: [22, 30], off: [8, 14], gap: 31, walk: 20, rest: 9, wide: 3.6 },
  Velociraptor: { n: 7, s: [2.9, 3.5], r: [9, 11], h: [22, 32], off: [6.5, 10], gap: 9, walk: 24, rest: 5, wide: 1.8 }
};
const LONG = { Sauropod: 7, TRex: 4.6, Triceratops: 4, Stegosaurus: 4.2, Spinosaurus: 5.4, Velociraptor: .85 };   // 影子的半長（縮放 1）
const STAND = { TRex: [1, 0, 2], Triceratops: [2, 21, 1.9], Spinosaurus: [1, 0, 1.75], Velociraptor: [4, 7, 3], Stegosaurus: [2, 22, 1.9], Sauropod: [1, 0, 1.55] };   // 站在軌道之間的：幾隻、前後隔幾公尺、多大
const HIDES = ['#ffffff', '#e8f0d8', '#ffe9cf', '#dff0f0', '#f4e4e0'];
/* 點 (x, z) 到長圓形中間那條線段的距離（路線 = 距離剛好等於半徑的地方） */
export function ringDistance(ring, x, z) {
  const dx = x - ring.x, dz = z - ring.z, a = clamp(dx * ring.ax + dz * ring.az, -ring.h, ring.h);
  return Math.hypot(dx - a * ring.ax, dz - a * ring.az);
}
export class DinoHerds {
  constructor({ scene, own, course, random, clock, cache, avoid = [] }) {
    this.course = course; this.beasts = []; this.rings = []; this.stands = [];   // rings：每一群走的長圓形 { x, z, ax, az（長軸方向）, h, radius, wide }，植物要讓開
    this.kinds = new Map(); this.p = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.e = new THREE.Vector3(); this.s = new THREE.Vector3(); this.side = new THREE.Vector3(); this.up = new THREE.Vector3();
    const between = (a, b) => a + (b - a) * random(), model = { Sauropod: cache.get(SAUROPOD_ID), TRex: cache.get(TREX_ID) }, herd = cache.get(HERD_ID);
    const order = ORDER.filter(k => model[k] || (herd && HERD_KINDS[k])), slots = order.length ? Math.round(clamp(course.length / 58, 9, 46)) : 0;
    const start = Math.floor(random() * order.length); let left = random() < .5 ? 1 : -1; const most = { Sauropod: 12, TRex: 5 }, used = {};
    for (let i = 0; i < slots; i++) {
      const kind = order[(start + i) % order.length], G = GROUP[kind], s0 = between(...G.s); left = -left;
      let centre = null; const spare = G.gap * .42 + G.wide;
      for (let tries = 0; tries < 14 && !centre; tries++) {   // 整個圈都要離軌道夠遠，也不要走進地標、別群的圈裡
        const p = course.along((i + .2 + .6 * random()) / slots), radius = between(...G.r), h = between(...G.h), room = radius + spare + between(...G.off) - G.wide, z = p.z + between(-15, 15);
        const lean = (course.centre(z + 25) - course.centre(z - 25)) / 50, ax = lean / Math.hypot(1, lean), az = 1 / Math.hypot(1, lean), long = h + radius + spare, wide = radius + spare;
        let x = p.x + left * (course.half + room); for (let n = 0; n < 40; n++) { let near = Infinity; for (let a = -1; a <= 1; a += .25) near = Math.min(near, course.toLane(x + a * h * ax, z + a * h * az)); if (near >= room) break; x += left * 2; }
        const ring = { x, z, ax, az, h, radius, wide: spare, long };
        if (avoid.every(a => ringDistance(ring, a.x, a.z) > a.r + wide) && this.rings.every(a => Math.abs(a.z - z) > a.long + long || Math.abs(a.x - x) > a.radius + a.wide + wide + 8)) centre = ring;
        else if (tries % 2) left = -left;
      }
      if (!centre) continue;
      this.rings.push(centre);
      const turn = random() < .5 ? 1 : -1, phase = random() * TAU, since = random() * 40;
      for (let k = 0; k < G.n; k++) {
        if ((used[kind] = (used[kind] || 0) + 1) > (most[kind] || 99)) break;
        const s = s0 * between(.86, 1.1) * (kind === 'Sauropod' && k === 1 ? .6 : 1), radius = centre.radius + (k % 2 ? 1 : -1) * (k ? Math.min(G.gap * between(.24, .42), centre.radius - 5) : 0);   // 第二隻長頸龍是小的
        this.beasts.push({ kind, ring: centre, radius, turn, start: phase / TAU * (4 * centre.h + TAU * radius) - k * G.gap * (G.n > 4 ? .55 : .8), s, since: since + k * between(.6, 1.6), walk: G.walk, rest: G.rest, odd: random() * 30, colour: HIDES[Math.floor(random() * HIDES.length)] });
      }
    }
    /* 站在兩條軌道之間的草地上（車子從身邊擦過）：面向開過來的車子，暴龍會吼、長頸龍會低頭吃草 */
    const near = order.filter(k => STAND[k]); let turn = Math.floor(random() * 6);
    for (const m of course.meadows) for (const side of [-1, 1]) {
      if (!near.length || course.tracks.length < 2) break;
      const kind = near[turn++ % near.length], [n, step, size] = STAND[kind], z0 = m.z + side * between(4, 14);
      for (let k = 0; k < n; k++) {
        const z = z0 + (k - (n - 1) / 2) * step, sway = kind === 'Velociraptor' ? (k % 2 ? 2.6 : -2.6) : 0, x = course.centre(z) + side * course.gapAt(z) / 2 + sway, s = size * between(.92, 1.08), r = LONG[kind] * s;
        if (course.toLane(x, z) < GROUP[kind].wide * .85 + 4.2 || avoid.some(a => Math.hypot(a.x - x, a.z - z) < a.r + r)) continue;
        const lean = (course.centre(z + 8) - course.centre(z - 8)) / 16, face = Math.atan2(-lean, -1) + between(-.26, .26);
        this.stands.push({ x, z, r }); this.beasts.push({ kind, still: { x, z, dx: Math.sin(face), dz: Math.cos(face) }, s, since: random() * 15, odd: random() * 30, colour: HIDES[Math.floor(random() * HIDES.length)] });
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
    for (const [kind, K] of this.kinds) for (const far of [false, true]) {
      if (far && !herd.root.getObjectByName(kind + 'Far')) continue;
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(K.list.length * 2), 2); gait.setUsage(THREE.DynamicDrawUsage);
      const meshes = herdLook(herd, kind, own, clock, far).map(([g, mat]) => {
        const shape = own(new THREE.BufferGeometry()); shape.setIndex(g.index); for (const [n, a] of Object.entries(g.attributes)) shape.setAttribute(n, a); shape.setAttribute('gait', gait);
        const mesh = new THREE.InstancedMesh(shape, mat, K.list.length); mesh.name = kind + (far ? 'Far' : ''); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return mesh;
      });
      K.sets.push({ far, gait, meshes, n: 0 });
    }
    const shadow = this.shadow = new THREE.InstancedMesh(...blobShadows(own), Math.max(1, this.beasts.length)); shadow.name = 'DinoShadows'; shadow.frustumCulled = false; shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(shadow);
  }
  /* 某一隻現在在哪裡：this.p 位置、this.dir 方向（跟著坡度） */
  locate(b, seconds) {
    if (b.still) {
      const { x, z, dx, dz } = b.still; this.p.set(x, 0, z); this.dir.set(dx, 0, dz); this.settle(b);
      return { gone: 0, on: 0, rest: (seconds + b.since) % 15 };
    }
    const w = amble(seconds + b.since, b.walk, b.rest), gone = w.far * b.pace, { p, dir } = this, { x, z, ax, az, h } = b.ring, r = b.radius, half = 2 * h + Math.PI * r;
    /* 沿著長圓形走了幾公尺 → 位置與方向（u 沿長軸、v 沿短軸）；後半圈和前半圈對稱 */
    let q = ((b.start + gone) % (2 * half) + 2 * half) % (2 * half); const flip = q >= half ? -1 : 1; if (flip < 0) q -= half;
    const t = Math.max(0, q - 2 * h) / r, u = flip * (q < 2 * h ? q - h : h + r * Math.sin(t)), v = flip * r * Math.cos(t), du = flip * Math.cos(t), dv = -flip * Math.sin(t), k = b.turn;   // k：順時針或逆時針
    p.set(x + u * k * ax + v * az, 0, z + u * k * az - v * ax); dir.set(du * k * ax + dv * az, 0, du * k * az - dv * ax);
    this.settle(b);
    return { ...w, gone };
  }
  /* 站到地面上，身體跟著坡度傾斜 */
  settle(b) {
    const { course, p, dir } = this, long = 2.6 * b.s, up = course.groundAt(p.x + dir.x * long, p.z + dir.z * long), down = course.groundAt(p.x - dir.x * long, p.z - dir.z * long);
    p.y = (up + down) / 2 - .03 * b.s; dir.y = (up - down) / 2 / long; dir.normalize();
  }
  update(seconds, views) {
    const { p, dir, m, e, s } = this, cams = views.filter(v => v.camera).map(v => v.camera.position);
    const range = () => { let d = Infinity; for (const c of cams) d = Math.min(d, c.distanceToSquared(p)); return cams.length ? Math.sqrt(d) : 0; };
    for (const K of this.kinds.values()) for (const S of K.sets) S.n = 0;
    let dark = 0; const { side, up } = this;
    const cast = b => {   // 影子貼著坡面，長的方向和身體一樣
      const wide = GROUP[b.kind].wide * 1.05 * b.s / GROUP[b.kind].s[0], long = LONG[b.kind] * b.s; side.set(dir.z, 0, -dir.x).normalize(); const y = this.course.groundAt(p.x + side.x * wide, p.z + side.z * wide), y2 = this.course.groundAt(p.x - side.x * wide, p.z - side.z * wide);
      side.multiplyScalar(2 * wide).setY(y - y2).normalize(); up.crossVectors(dir, side).normalize();
      m.makeBasis(e.copy(side).multiplyScalar(wide), up, s.copy(dir).multiplyScalar(long)); m.setPosition(p.x, p.y + .14, p.z); this.shadow.setMatrixAt(dark++, m);
    };
    for (const b of this.beasts) {
      const w = this.locate(b, seconds), d = range();
      if (b.actor) {
        b.actor.root.visible = d < 640; if (d >= 640) continue; if (d < 260) cast(b);
        b.actor.place(p, dir, b.s);
        const idle = seconds * .8 + b.odd;
        if (b.kind === 'TRex') {   // 停下來就吼一聲
          const r = smoothstep(w.rest, .2, .7) * (1 - smoothstep(w.rest, 2.6, 3.1)); b.actor.pose([['TRex_Walk', w.gone / (TREX_PACE * b.s), w.on], ['TRex_Idle', idle, (1 - w.on) * (1 - r)], ['TRex_Attack', (w.rest - .2) * .7, (1 - w.on) * r, false]]);
        } else {                   // 停下來低頭吃草，再抬頭
          const g = smoothstep(w.rest, .2, .8) * (1 - smoothstep(w.rest, 10, 10.6)); b.actor.pose([['Walk', w.gone / (SAUROPOD_PACE * b.s), w.on], ['Idle', idle, (1 - w.on) * (1 - g)], ['Graze', w.rest - .4, (1 - w.on) * g, false]]);
        }
        continue;
      }
      const K = this.kinds.get(b.kind), far = d > (b.kind === 'Velociraptor' ? 75 : 150), S = K.sets[far && K.sets.length > 1 ? 1 : 0], fade = b.kind === 'Velociraptor' ? 1 - smoothstep(d, 360, 420) : 1;
      if (d > 700 || fade <= 0) continue; if (d < 260) cast(b);
      m.identity(); m.lookAt(e.copy(p).add(dir), p, UP); m.scale(s.setScalar(b.s * fade)); m.setPosition(p);
      for (const mesh of S.meshes) mesh.setMatrixAt(S.n, m);
      S.gait.setXY(S.n++, w.gone / (b.s * HERD_KINDS[b.kind].step * .7) + b.odd, w.on);
    }
    this.shadow.count = dark; this.shadow.visible = dark > 0; this.shadow.instanceMatrix.needsUpdate = true;
    for (const K of this.kinds.values()) for (const S of K.sets) { S.gait.needsUpdate = true; for (const mesh of S.meshes) { mesh.count = S.n; mesh.visible = S.n > 0; mesh.instanceMatrix.needsUpdate = true; } }
  }
}
