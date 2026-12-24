/* 礦車競速 — 「深海」的大白鯊追車（模型與動作見 assets/models/CREDITS.md）
   車子離開沉船不久（路線短的話，一進來就開始）：
     一、低沉的心跳聲，大白鯊從旁邊的深水裡繞出來，左右擺著身體越追越近
     二、鏡頭轉到車子前方往回看：牠張著大嘴追在車子後面，兩次撲上來咬，都差一點點
     三、追不上了，牠轉身往上游走；鏡頭轉回車後
   每條車道各自計時、各有一隻；畫某一台車的畫面時只看得到自己那一隻（focus）。介面和霸王龍追車（rr-trex-chase.js）相同。
   位置都由「第幾秒、車子走到哪裡」算出來，所以重新整理、倒轉、暫停都對得上 */
import * as THREE from 'three';
import { makeShark, SHARK_ID } from './rr-sealife.js?v=rr42';
import { sharkAt } from './rr-deepsea.js?v=rr42';
import { puffs } from './rr-dino-land.js?v=rr42';
import { curve } from './rr-companions.js?v=rr42';

/* 通知頁面放音效：fn(車道, 'near' | 'burst' | 'snap' | 'give') */
export const sharkCue = { fn: null };

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const SIZE = 3.3, BEAT = .8, STOP = 11.2, END = 16.5;   // SIZE：身長 5 公尺 × 3.3；BEAT：Chase 一輪幾秒，撲咬（Snap）剛好兩輪
const BITES = [4.8, 8], SHUT = .82;                     // 第幾秒撲上來（BEAT 的整數倍，動作才接得上）；撲上來後幾秒咬下去
/* [秒, 身體中央在車子後方幾公尺（鼻尖還要往前 8 公尺）, 離軌道中線幾公尺, 離軌道多高] */
const WAY = curve([[0, 84, 52, 12], [1.2, 66, 34, 7], [2.4, 46, 9, 4.4], [3.2, 35, -5, 3.6], [4.1, 25, 3, 3.4], [4.9, 18, .6, 3.3], [5.62, 10.1, 0, 3], [6.4, 17, 3.4, 3.5], [7.2, 20, -3.2, 3.6], [8.1, 17, -.4, 3.3], [8.82, 9.9, 0, 3], [9.7, 16, 2.6, 3.6], [11.2, 23, 1, 4], [12.6, 34, 13, 8], [14.2, 50, 36, 17], [16.5, 76, 70, 28]]);
const SAND = new THREE.Color('#b7a684'), FOAM = new THREE.Color('#d8f6ff'), rnd = i => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
const _p = {}, _q = {}, _w = [], _w2 = [], _eye = new THREE.Vector3(), _look = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();

export function sharkChase(rift, own) {
  const model = rift.world.store?.cache.get(SHARK_ID), land = rift.scene.userData.land;
  if (!model?.animations?.some(c => c.name === 'Snap') || !land) return null;
  const tracks = [...rift.tracks.values()], per = new Map(), CHASE_AT = sharkAt(tracks[0].length);
  for (const [rig, track] of rift.tracks) {
    const shark = makeShark(model, own), spray = puffs(own, 150, 'SharkWake'), all = new THREE.Group();
    all.name = 'SharkChase'; all.visible = false; all.add(shark.root, spray.mesh); rift.scene.add(all);
    per.set(rig, { rig, track, shark, spray, all, phase: 0, t0: 0, w: 0, seen: 0, cues: new Set(), trail: [], drop: 0 });
  }
  const at = (st, d) => {
    st.track.sample(st.rig.departure + d - 2, _p); st.track.sample(st.rig.departure + d + 2, _q);
    const fwd = new THREE.Vector3(_q.x - _p.x, 0, _q.z - _p.z).normalize();
    return { pos: new THREE.Vector3((_p.x + _q.x) / 2, (_p.y + _q.y) / 2, (_p.z + _q.z) / 2), fwd, slope: (_q.y - _p.y) / 4, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  };
  /* 從外側的深水繞進來；中間那條從右手邊 */
  const sideOf = (st, d) => { const mid = tracks[Math.floor(tracks.length / 2)]; if (st.track === mid) return 1; const f = at(st, d); mid.sample(st.rig.departure + d, _p); return _a.set(f.pos.x - _p.x, 0, f.pos.z - _p.z).dot(f.right) > 0 ? 1 : -1; };
  const cue = (st, lane, name, key = name) => { if (st.cues.has(key)) return false; st.cues.add(key); sharkCue.fn?.(lane, name); return true; };
  const reset = st => { st.phase = 0; st.w = 0; st.cues.clear(); st.trail.length = 0; st.all.visible = false; };
  /* 第 t 秒牠在哪裡；不會鑽進沙裡 */
  const place = (st, t, d, w, out) => { WAY(t, w); const f = at(st, d - w[0]); out.copy(f.pos).addScaledVector(f.right, w[1] * st.sgn); out.y += w[2]; out.y = Math.max(out.y, land.groundAt(out.x, out.z) + 3); return f; };

  function draw(st, lane, seconds) {
    const t = seconds - st.t0, speed = Math.max(12, (lane.speed || 0) / 3.6), { shark, spray } = st;
    const f = place(st, t, st.d, _w, _a); place(st, t + .12, st.d + speed * .12, _w2, _b);
    _dir.subVectors(_b, _a); const turn = (_w2[1] - _w[1]) / .12 * st.sgn;
    _dir.normalize().lerp(_look.copy(f.fwd).setY(f.slope), smoothstep(8 - Math.abs(_w[1]), 0, 6) * .45).normalize();
    shark.place(_a, _dir, SIZE, clamp(-turn * .03, -.5, .5));
    let snap = 0, u = 0;
    BITES.forEach((b, k) => { const age = t - b; if (age >= 0 && age < BEAT * 2) { snap = 1; u = age; } if (age > SHUT && cue(st, lane, 'snap', 'bite' + k)) lane.fx?.shake(.24, .55); });
    const calm = smoothstep(t, STOP + .4, STOP + 1.6);
    shark.pose(snap ? [['Snap', u, 1, false]] : [['Chase', t, 1 - calm], ['Swim', t * 1.4, calm]]);
    /* 尾巴後面的水泡，貼近海床時捲起沙子 */
    if (seconds - st.drop > .07) {
      st.drop = seconds; const low = _a.y - land.groundAt(_a.x, _a.z);
      st.trail.push({ x: _a.x - _dir.x * 7, y: _a.y - _dir.y * 7, z: _a.z - _dir.z * 7, g: _a.y - low, sand: 1 - smoothstep(low, 4, 8), t: seconds, i: Math.floor(seconds * 14) }); if (st.trail.length > 22) st.trail.shift();
    }
    spray.begin(seconds);
    for (const s of st.trail) {
      const age = seconds - s.t; if (age > 1.5 || age < 0) continue;
      for (let i = 0; i < 3; i++) { const k = s.i * 3 + i, a = rnd(k) * 6.283, r = .5 + 1.6 * rnd(k + 9); spray.add(s.x + Math.cos(a) * r, s.y + (rnd(k + 5) - .5) * 2.4 + 2.2 * age, s.z + Math.sin(a) * r, .16 + .3 * rnd(k + 2), FOAM, .55 * (1 - age / 1.5), rnd(k + 3)); }
      if (s.sand > .05) for (let i = 0; i < 2; i++) { const k = s.i * 5 + i, a = rnd(k + 40) * 6.283, r = 1 + 3 * rnd(k + 41) * Math.min(1, age * 2); spray.add(s.x + Math.cos(a) * r, s.g + .5 + 1.1 * age, s.z + Math.sin(a) * r, 1 + 2 * age, SAND, .4 * s.sand * Math.min(1, age * 6) * (1 - age / 1.5), rnd(k + 43)); }
    }
    spray.end();
    st.w = smoothstep(t, .9, 2.5) * (1 - smoothstep(t, STOP + .9, STOP + 2.6));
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
          st.phase = 1; st.t0 = seconds; st.sgn = sideOf(st, st.d);
        }
        if (st.phase !== 1) continue;
        const t = seconds - st.t0;
        if (t < -.5 || t > END) { st.phase = 4; st.w = 0; st.all.visible = false; continue; }
        cue(st, lane, 'near');
        if (t > 1.7 && cue(st, lane, 'burst')) lane.fx?.shake(.12, .9);
        if (t > STOP + .9) cue(st, lane, 'give');
        if (st.seen > 0) { st.seen--; draw(st, lane, seconds); }   // 沒有人在看的車道不必算骨架
      }
    },
    focus(view) { for (const st of per.values()) { const mine = st.rig === view.rig; st.all.visible = mine && st.phase === 1; if (mine) st.seen = 3; } },
    /* 鏡頭：繞到車子前方，壓低往回看。回傳 false = 照平常的跟車鏡頭 */
    shot(view, desired, look) {
      const st = per.get(view.rig); if (!st || st.phase !== 1 || st.w <= .001 || rift.reducedMotion) return false;
      const d = view.distance ?? st.d, f = at(st, d), w = st.w, slim = 1 - smoothstep(view.camera?.aspect || 1.6, .6, 1.3), s = st.sgn, join = smoothstep(w, 0, .12);   // slim：大螢幕分割成窄長的格子時，鏡頭更靠近正前方
      const turn = Math.PI * (1 - w) + lerp(.4, .12, slim) * w, r = lerp(16.8, lerp(8.6, 13, slim), w);
      _eye.copy(f.pos).addScaledVector(f.fwd, Math.cos(turn) * r).addScaledVector(f.right, -s * Math.sin(turn) * r);
      _eye.y = Math.max(_eye.y + lerp(6.4, 2.9, w) + 3 * Math.sin(Math.PI * w), land.groundAt(_eye.x, _eye.z) + 1.9);
      const back = at(st, d - 10 * w * w + 9 * (1 - w)); _look.copy(back.pos); _look.y += lerp(1.6, 3.1, w * w);
      desired.lerp(_eye, join); look.lerp(_look, join); return true;
    },
    get state() { return [...per.values()].map(s => ({ phase: s.phase, w: s.w, sgn: s.sgn })); },
    reset() { for (const st of per.values()) reset(st); }
  };
}
