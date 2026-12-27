/* 賓果連線 — 命中瞬間的停格，與腳掌著地的偵測
   停格：刀砍到、頭撞到、東西砸破的那一刻，畫面停住約 0.07 秒再快速追上，力道感會明顯很多。
     warp(t, stops) 把真實時間換成畫面時間：只會變慢、不會變快過頭，所以號碼不會提早露出；音效、配樂、下方號碼托盤照真實時間走。
   腳步：Steps 看每個角色的腳骨，腳掌真的踩到地的那一格才發出聲音，走快走慢、開幾個號碼都對得上。 */
import { THREE } from './bg-3d.js?v=bg32';

/* 各演出的命中時刻。e：相對每個號碼開出的時間、z：相對最後一個號碼、a：從頭算起；[秒, 停多久, 震動強度] */
const S = 0.05, M = 0.075, L = 0.1;
const STOPS = {
  slot: [, , { e: [[0, S, 0.6]] }],
  bull: [{ z: [[1.15, L, 1.6]] }, { e: [[-0.08, M, 1.2]] }, { e: [[-0.1, M, 1.2]] }],
  hen: [, { e: [[0, M, 1]] }, { n: [[[0, S, 0.8]], [[0, S, 0.6]], [[0, M, 0.8]]] }],
  gacha: [, { e: [[-0.72, M, 1.2]] }],
  dice: [, { e: [[-0.62, M, 1.2]] }],
  scratch: [, { z: [[1.7, M, 1]] }],
  rocket: [, , { a: [[4.0, M, 1.4]] }],
  whale: [, { e: [[-0.7, M, 1]] }],
  cat: [{ e: [[-0.1, S, 0.7]] }, { e: [[-0.8, M, 1.2]] }, { e: [[-0.1, S, 0.7]] }],
  pizza: [, { e: [[-1.03, 0.035, 0.35], [-0.69, 0.035, 0.35], [-0.35, 0.035, 0.35]] }, { e: [[-1.38, M, 1.2], [-0.14, S, 0.8]] }],
  ufo: [, , { e: [[0, M, 1.2]] }],
  dive: [, , { e: [[-0.76, S, 0.9]] }],
  dinopark: [, { e: [[-0.08, S, 0.8]] }, { e: [[0, S, 0.8]] }],
  sword: [{ e: [[-1.25, S, 0.6]], z: [[1.62, M, 1]] }, { a0: [[-0.8, L, 1.2]], z: [[1.62, S, 0.6]] }, { e: [[-0.44, S, 0.8]] }],
  pirate: [, { e: [[0, M, 1.2]] }, { z: [[0.9, M, 0.9]] }],
  kingdom: [{ e: [[0, S, 0.8]] }, , { e: [[0, M, 1.4]] }]
};
export function stopsOf(id, v, times) {
  const q = STOPS[id]?.[v]; if (!q) return [];
  const l = [...(q.a || [])]; times.forEach((t, i) => { for (const [d, ...r] of q.e || q.n?.[i % 3] || []) l.push([t + d, ...r]); });
  for (const [d, ...r] of q.a0 || []) l.push([times[0] + d, ...r]); for (const [d, ...r] of q.z || []) l.push([times[times.length - 1] + d, ...r]);
  return l.sort((a, b) => a[0] - b[0]);
}
/* 停格期間留 6% 的速度（完全不動會像當機），之後用停格 4 倍的時間平滑追上 */
export function warp(t, stops) {
  let lag = 0;
  for (const [h, d] of stops) { const u = t - h; if (u <= 0 || u >= d * 5) continue; const top = d * 0.94; if (u < d) lag = Math.max(lag, u * 0.94); else { const k = 1 - (u - d) / (d * 4); lag = Math.max(lag, top * k * k * (3 - 2 * k)); } }
  return t - lag;
}
/* 命中後鏡頭晃一下（弧度），0.3 秒內停住 */
export function kick(cam, t, stops) {
  for (const [h, , f = 1] of stops) { const u = t - h; if (u < 0 || u > 0.3) continue; const a = 0.0065 * f * (1 - u / 0.3) ** 2; cam.rotateX(a * Math.sin(u * 88 + 1.2)); cam.rotateY(a * 0.8 * Math.sin(u * 71)); }
}

/* 有人（或動物）走動、跑步、跳躍的演出，各踩在什麼地面上。沒列的（游泳、太空、飛行）不偵測 */
const GROUND = {
  slot: [, 'stone'], balls: [, 'wood'], bull: ['sand', 'sand', 'sand'], hen: ['grass', 'grass', 'grass'], gacha: [, 'grass', 'stone'], stick: [, 'stone', 'stone'], dice: [, , 'wood'],
  scratch: [, 'sand', { panda: 'wet', child: 'wood' }], rocket: ['stone', , 'sand'], firework: ['grass', 'snow', 'stone'], whale: ['wood', 'wood'], dinoegg: ['grass', 'grass', 'grass'], magic: ['wood', 'wood'],
  cat: ['wood', 'wood', 'wood'], pizza: [, 'stone', 'stone'], ufo: ['grass', 'grass', 'grass'], dive: ['stone', 'stone', 'stone'], dinopark: ['stone', 'sand', 'sand'], sword: ['grass', 'snow', 'grass'],
  santa: ['wood', 'snow', 'snow'], pirate: ['sand', 'wood', 'wood'], kingdom: ['stone', 'stone', 'stone']
};
export const groundOf = (id, v) => { const g = GROUND[id]?.[v]; return g ? n => (typeof g === 'string' ? g : g[n]) : null; };
const FOOT = /^(mixamorig)?(Left|Right)?(F|H)?Foot([LR]|_[LR])?$|^(Front|Back)Foot[LR]$|^foot[LR]$/i, SOFT = new Set(['bunny', 'kitty', 'tabbycat', 'kitten']), HUGE = new Set(['grex', 'trex', 'inferno', 'reddragon']);
/* 角色載入時登記腳骨 */
export function feetOf(root, model, name, size) {
  const bones = []; model.traverse(o => { if (o.isBone && FOOT.test(o.name)) bones.push(o); });
  return bones.length > 1 ? { root, name, bones, big: HUGE.has(name), soft: SOFT.has(name), h: size.y } : null;
}
const P = new THREE.Vector3(), Q = new THREE.Vector3();
export class Steps {
  constructor(scene, camera, ground = () => 'stone') { this.list = []; this.cam = camera; this.t = NaN; if (ground) scene.traverse(o => { const f = o.userData.feet; if (f?.bones && ground(f.name)) this.list.push({ ...f, on: ground(f.name), st: f.bones.map(() => ({ y: 0, hi: 0, v: 0, on: false })) }); }); }
  /* 畫完一格之後呼叫（骨頭位置已算好）；回傳這一格著地的腳：[{ g 音量, pan 左右, big, soft, name }] */
  tick(t) {
    const dt = t - this.t, out = []; this.t = t; const jump = !(dt > 0 && dt < 0.2);
    if (dt === 0) return out;
    for (const a of this.list) {
      let q = a.root, on = true; while (q) { if (!q.visible) { on = false; break; } q = q.parent; }
      const H = a.H || (a.H = a.h * (a.root.getWorldScale(P).y || 1));
      let low = Infinity; const y = a.bones.map(b => { const v = b.matrixWorld.elements[13]; low = Math.min(low, v); return v; });
      a.st.forEach((s, i) => {
        if (jump || !on || !s.on) { s.y = s.hi = y[i]; s.v = 0; s.on = on; return; }
        const v = (y[i] - s.y) / dt / H, drop = (s.hi - y[i]) / H; s.y = y[i]; if (y[i] > s.hi) s.hi = y[i];
        const down = s.v < -0.12 && v > s.v * 0.35; s.fall = Math.min(s.fall || 0, v); s.v = v;
        if (down && drop > 0.03 && y[i] - low < 0.035 * H) {
          s.hi = y[i]; P.setFromMatrixPosition(a.bones[i].matrixWorld); const d = this.cam.getWorldPosition(Q).distanceTo(P); P.project(this.cam);
          const f = Math.min(1, Math.max(0.35, -s.fall / 1.6)), seen = Math.abs(P.x) < 1.25 && P.z < 1 ? 1 : 0.35; s.fall = 0;
          out.push({ g: f * seen * Math.min(1, 7 / Math.max(d, 1)), pan: Math.max(-0.7, Math.min(0.7, P.x * 0.6)), ground: a.on, big: a.big, soft: a.soft, name: a.name, i, y: y[i] / H });
        }
      });
    }
    // 兩腳同時落地（跳起來再落下）算一聲，比較重
    return out.filter((e, i) => { const j = out.findIndex(x => x.name === e.name && Math.abs(x.pan - e.pan) < 0.12); if (j < i) { out[j].g = Math.min(1.3, out[j].g * 1.25); return false; } return true; });
  }
}
