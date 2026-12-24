/* 礦車競速 — 「恐龍時代」的霸王龍追車（模型與動作見 assets/models/CREDITS.md）
   車子走到異次元的三成多時（路線短的話，一進來就開始）：
     一、後面傳來腳步聲，霸王龍從樹林裡衝出來
     二、鏡頭轉到車子前方往回看：牠張著大嘴追在車子後面，兩次撲上來咬，都差一點點
     三、追不上了，牠停下來仰頭大吼；鏡頭轉回車後
   每條車道各自計時、各有一隻；畫某一台車的畫面時只看得到自己那一隻（focus）。介面和獄炎魔龍（rr-dragon.js）相同。
   位置都由「第幾秒、車子走到哪裡」算出來，所以重新整理、倒轉、暫停都對得上 */
import * as THREE from 'three';
import { REX } from './rr-dino-land.js?v=rr39';
import { makeTRex, chaseAt, blobShadows, TREX_ID } from './rr-dinosaurs.js?v=rr39';
import { puffs } from './rr-dino-land.js?v=rr39';

/* 通知頁面放音效：fn(車道, 'near' | 'burst' | 'step' | 'snap' | 'give') */
export const trexCue = { fn: null };

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const SIZE = 2.6, STRIDE = 15, STOP = 11.2, END = 17.5, CYCLE = .7;   // STRIDE：跑一輪（左右各一步）幾公尺；CYCLE：TRex_Chase 一輪幾秒
const FORE = new THREE.Vector3(0, 0, 1), LIFT = .55;   // 奔跑時身體抬高一點，膝蓋才不會彎得太厲害
const BITES = [5.1, 8.1];   // 大約第幾秒撲上來（會對齊腳步）

/* 平滑曲線：keys = [[秒, 值]…] */
function path(keys) {
  const n = keys.length, m = keys.map((k, i) => i === 0 || i === n - 1 ? 0 : (keys[i + 1][1] - keys[i - 1][1]) / (keys[i + 1][0] - keys[i - 1][0]));
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * keys[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * keys[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}
/* 相對於車子：腳在車子後方幾公尺（牠的頭還要往前 15 公尺）、離軌道中線多遠 */
const BEHIND = path([[0, 74], [1.3, 60], [2.6, 43], [4, 31], [5.6, 19.8], [6.7, 24.5], [7.6, 23], [8.7, 18.8], [9.8, 21.5], [11.2, 25]]);
const ASIDE = path([[0, 40], [1.3, 21], [2.6, 4.5], [3.8, 0], [5.6, .5], [7.4, -.8], [8.8, .4], [11.2, 0]]);
const DUST = new THREE.Color('#b08e64'), LEAF = new THREE.Color('#5f7d34'), rnd = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
const _p = {}, _q = {}, _eye = new THREE.Vector3(), _look = new THREE.Vector3(), _a = new THREE.Vector3(), _dir = new THREE.Vector3();

export function trexChase(rift, own) {
  const model = rift.world.store?.cache.get(TREX_ID), land = rift.scene.userData.land;
  if (!model?.animations?.some(c => c.name === 'TRex_Chase') || !land) return null;
  const tracks = [...rift.tracks.values()], per = new Map(), CHASE_AT = chaseAt(land.length);
  for (const [rig, track] of rift.tracks) {
    const rex = makeTRex(model, own, ['TRex_Chase', 'TRex_Snap', 'TRex_Attack', 'TRex_Idle']), dust = puffs(own, 200, 'ChaseDust'), all = new THREE.Group(), shade = new THREE.Mesh(...blobShadows(own));
    all.name = 'TRexChase'; all.visible = false; shade.renderOrder = 1; all.add(rex.root, dust.mesh, shade); rift.scene.add(all);
    per.set(rig, { rig, track, rex, dust, all, shade, phase: 0, t0: 0, w: 0, seen: 0, cues: new Set(), steps: [], lastStep: null, stopAt: null });
  }
  const at = (st, d) => {
    st.track.sample(st.rig.departure + d - 2, _p); st.track.sample(st.rig.departure + d + 2, _q);
    const fwd = new THREE.Vector3(_q.x - _p.x, 0, _q.z - _p.z).normalize();
    return { pos: new THREE.Vector3((_p.x + _q.x) / 2, (_p.y + _q.y) / 2, (_p.z + _q.z) / 2), fwd, slope: (_q.y - _p.y) / 4, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  };
  /* 從外側的樹林衝出來（不必穿過別人的軌道）；中間那條從右手邊 */
  const sideOf = (st, d) => { const mid = tracks[Math.floor(tracks.length / 2)]; if (st.track === mid) return 1; const f = at(st, d); mid.sample(st.rig.departure + d, _p); return _a.set(f.pos.x - _p.x, 0, f.pos.z - _p.z).dot(f.right) > 0 ? 1 : -1; };
  const cue = (st, lane, name, key = name) => { if (st.cues.has(key)) return false; st.cues.add(key); trexCue.fn?.(lane, name); return true; };
  const reset = st => { st.phase = 0; st.w = 0; st.cues.clear(); st.steps.length = 0; st.lastStep = st.stopAt = null; st.all.visible = false; };

  /* 第 t 秒牠在哪裡：里程（沿著軌道）、腳步走到第幾輪 */
  const where = (st, t, speed) => {
    if (t < STOP) return st.d - BEHIND(t);
    st.stopAt ??= { d: st.d - BEHIND(t), v: Math.max(speed, 6) };
    return st.stopAt.d + st.stopAt.v * .7 * (1 - Math.exp(-(t - STOP) / .7));   // 煞車
  };
  function draw(st, lane, seconds) {
    const t = seconds - st.t0, speed = (lane.speed || 0) / 3.6, D = where(st, t, speed), f = at(st, D), { rex, dust } = st;
    const side = ASIDE(t) * st.sgn, turn = (ASIDE(t + .15) - ASIDE(t - .15)) / .3 * st.sgn;
    _a.copy(f.pos).addScaledVector(f.right, side); const g = land.groundAt(_a.x, _a.z), edge = smoothstep(Math.abs(side), 1.5, 5);
    _a.y = lerp(f.pos.y - .12, g, edge) + LIFT * (1 - smoothstep(t, STOP, STOP + .8));   // 跑在軌道上：腳踩在枕木上
    _dir.copy(f.fwd).addScaledVector(f.right, turn / Math.max(speed, 14)); _dir.y = f.slope * .8; _dir.normalize();
    rex.place(_a, _dir, SIZE, 0);
    st.shade.position.set(_a.x + f.fwd.x * 1.5, lerp(f.pos.y + .06, g + .14, edge), _a.z + f.fwd.z * 1.5); st.shade.scale.set(1.9 * SIZE, 1, 4.2 * SIZE); st.shade.quaternion.setFromUnitVectors(FORE, _eye.set(f.fwd.x, f.slope, f.fwd.z).normalize());   // 腳下的影子
    /* 腳底的高度：軌道中間踩枕木，兩旁是路基的斜坡，再外面是草地 */
    rex.ground = (x, z) => { const o = Math.abs((x - f.pos.x) * f.right.x + (z - f.pos.z) * f.right.z), along = (x - f.pos.x) * f.fwd.x + (z - f.pos.z) * f.fwd.z, top = f.pos.y + along * f.slope - .02, low = land.groundAt(x, z); return o >= 4.3 ? low : Math.max(low, lerp(top, Math.min(top - .28, low), smoothstep(o, 1.9, 4.3))); };
    const beat = (D - st.from) / STRIDE + t * .32, time = beat * CYCLE;   // 幾輪腳步；撲咬的動作剛好是兩輪，和跑步同一個拍子
    let snap = 0;
    BITES.forEach((b, k) => {
      if (t < b) return; const key = 'bite' + k; st[key] ??= Math.ceil(beat / 2) * 2;
      const u = beat - st[key]; if (u < 0 || u > 2) return;
      snap = Math.max(snap, smoothstep(u, 0, .25) * (1 - smoothstep(u, 1.75, 2)));
      if (u > .85 && t < STOP + .3 && cue(st, lane, 'snap', key)) lane.fx?.shake(.2, .5);
    });
    const still = smoothstep(t, STOP + .5, STOP + 1.25), roar = still * (1 - smoothstep(t, STOP + 4.1, STOP + 4.7));
    rex.pose([['TRex_Chase', time, (1 - still) * (1 - snap)], ['TRex_Snap', time, (1 - still) * snap], ['TRex_Attack', (t - STOP - .6) * .55, roar, false], ['TRex_Idle', t, still * (1 - roar)]]);
    /* 每踩一步：揚起塵土、地面一震 */
    const step = Math.floor(beat * 2);
    if (st.lastStep !== null && step > st.lastStep && still < .5) {
      const foot = step % 2 ? 1 : -1;
      st.steps.push({ x: _a.x + f.right.x * foot * 2.3, y: _a.y, z: _a.z + f.right.z * foot * 2.3, t: seconds, i: step, wood: edge }); if (st.steps.length > 16) st.steps.shift();
      if (t > .8) { trexCue.fn?.(lane, 'step'); lane.fx?.shake(.075 * (1 - smoothstep(BEHIND(t), 30, 70)), .22); }
    }
    st.lastStep = step;
    dust.begin(seconds);
    for (const s of st.steps) {
      const age = seconds - s.t; if (age > 1.7 || age < 0) continue;
      for (let i = 0; i < 7; i++) { const k = s.i * 7 + i, a = rnd(k) * 6.283, r = (.6 + 2.6 * rnd(k + 9)) * (1 - Math.exp(-age * 3)) + .5; dust.add(s.x + Math.cos(a) * r, s.y + .4 + (.7 + 1.5 * rnd(k + 5)) * age, s.z + Math.sin(a) * r, .8 + 1.9 * age, DUST, .52 * Math.min(1, age * 9) * (1 - age / 1.7) ** 1.3, rnd(k + 3)); }
      if (s.wood > .6) for (let i = 0; i < 9; i++) { const k = s.i * 11 + i, a = rnd(k + 60) * 6.283, v = 4 + 6 * rnd(k + 70); dust.add(s.x + Math.cos(a) * v * age, s.y + 3 + 7 * rnd(k + 80) + (2 - 5 * age) * age, s.z + Math.sin(a) * v * age, .35 + .4 * rnd(k + 90), LEAF, .95 * (1 - age / 1.7), rnd(k + 95)); }
    }
    dust.end();
    st.w = smoothstep(t, .55, 2.1) * (1 - smoothstep(t, STOP + 1.7, STOP + 3.3));
    /* 短路線又開很快時，追車還沒演完就要鑽進巨大骸骨了：鏡頭先轉回車後，才看得到張開的大嘴 */
    const mouth = land.rex ? land.rex.z - REX.front - at(st, st.d).pos.z : 1e9; if (mouth > -REX.front - REX.back) st.w *= smoothstep(mouth, 45, 125);
  }

  return {
    update(lanes, seconds, progress) {
      for (const st of per.values()) {
        const lane = lanes.find(l => l.rig === st.rig), p = lane ? progress(lane) : -1;
        if (!lane || !lane.riftTrack || p < 0 || p > 1) { reset(st); continue; }
        st.d = lane.distance || 0;
        if (st.phase === 0) {
          if (p < CHASE_AT) continue;
          if (p > CHASE_AT + .06) { st.phase = 4; continue; }   // 中途接上：已經過了
          st.phase = 1; st.t0 = seconds; st.sgn = sideOf(st, st.d); st.from = st.d - BEHIND(0); st.bite0 = st.bite1 = null;
        }
        if (st.phase !== 1) continue;
        const t = seconds - st.t0;
        if (t < -.5 || t > END) { st.phase = 4; st.w = 0; st.all.visible = false; continue; }
        if (cue(st, lane, 'near')) lane.fx?.shake(.05, 1);
        if (t > 1.5 && cue(st, lane, 'burst')) lane.fx?.shake(.2, 1.2);
        if (t > STOP + .9) cue(st, lane, 'give');
        if (st.seen > 0) { st.seen--; draw(st, lane, seconds); } else if (t >= STOP) where(st, t, (lane.speed || 0) / 3.6);   // 沒有人在看的車道不必算骨架
      }
    },
    focus(view) { for (const st of per.values()) { const mine = st.rig === view.rig; st.all.visible = mine && st.phase === 1; if (mine) st.seen = 3; } },
    /* 鏡頭：繞到車子前方，壓低往回看。回傳 false = 照平常的跟車鏡頭 */
    shot(view, desired, look) {
      const st = per.get(view.rig); if (!st || st.phase !== 1 || st.w <= .001 || rift.reducedMotion) return false;
      const d = view.distance ?? st.d, f = at(st, d), w = st.w, slim = 1 - smoothstep(view.camera?.aspect || 1.6, .6, 1.3), s = st.sgn, join = smoothstep(w, 0, .12);   // slim：大螢幕分割成窄長的格子時，鏡頭更靠近正前方
      const turn = Math.PI * (1 - w) + lerp(.36, .12, slim) * w, r = lerp(16.8, lerp(9.6, 13.5, slim), w);
      _eye.copy(f.pos).addScaledVector(f.fwd, Math.cos(turn) * r).addScaledVector(f.right, -s * Math.sin(turn) * r);
      _eye.y = Math.max(_eye.y + lerp(6.4, 3.3, w) + 3 * Math.sin(Math.PI * w), land.groundAt(_eye.x, _eye.z) + 2.2);
      const back = at(st, d - 13 * w * w + 9 * (1 - w)); _look.copy(back.pos); _look.y += lerp(1.6, 5, w * w);
      desired.lerp(_eye, join); look.lerp(_look, join); return true;
    },
    get state() { return [...per.values()].map(s => ({ phase: s.phase, w: s.w, sgn: s.sgn })); },
    reset() { for (const st of per.values()) reset(st); }
  };
}
