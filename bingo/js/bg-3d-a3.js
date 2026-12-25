/* 賓果連線 — 3D 開獎動畫（三）：鯨魚噴水、恐龍蛋孵化、魔術帽、抓娃娃機、廚房搗蛋鬼（舊版「貓咪推杯子」） */
import { THREE } from './bg-3d.js?v=bg23';
import {
  clamp, lerp, seg, ease, smooth, bell, rng, noise1, mat, metal, glow, rbox, sphere, capsule, cyl, lathe, mesh, group,
  canvasTex, label, ball, veil, faceNumber, ballTex, ballColor, halo, Particles, Confetti, Debris, sky, stars, ground, lights, spot, beamCone,
  shockRing, track, cutFx, eyes, NUM_FONT, ZH_FONT, clouds as puffs, yawTo
} from './bg-3d-kit.js?v=bg23';
import { makeActor, plant, clipOf } from './bg-3d-models.js?v=bg23';
import { hold } from './bg-3d-cast.js?v=bg23';
import { arcade, palm, fernGeo, leafMat, bearGeo, plushMat, Tube, nest as makeNest, volcanoCone } from './bg-3d-parts.js?v=bg23';

const TAU = Math.PI * 2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cam0 = () => { const c = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 900); c.userData.fov = 40; return c; };
function shot(keys, t0, t1, p0, l0, p1, l1, fov0 = 40, fov1 = fov0, e = 'inOut') {
  const lt = keys.length ? keys[keys.length - 1].t : -1e9;
  t0 = Math.max(t0, lt); if (t1 <= t0 + 0.05) return;
  keys.push({ t: t0, p: p0, l: l0, fov: fov0, cut: keys.length > 0 });
  keys.push({ t: t1, p: p1, l: l1, fov: fov1, e });
}
const rigOf = keys => ({ rig: track(keys), cuts: keys.filter(q => q.cut).map(q => q.t) });
const shadowAll = g => g.traverse(o => { if (o.isMesh) o.castShadow = true; });
const lead = (times, k, want) => (k > 1 ? Math.min(want, times[1] - times[0] - 0.05) : want);
// 蛋形
const eggGeo = (r = 0.3, h = 0.85) => lathe(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * Math.PI, y = -Math.cos(a); return [Math.sin(a) * r * (1 - 0.18 * y), (y + 1) / 2 * h]; }), 40);

/* ======================================================================
   11. 鯨魚噴水：晴天大海 → 鯨魚浮出 → 噴水柱把號碼球送上雲朵 → 尾鰭拍水濺向鏡頭
   ====================================================================== */
const WAVES = `uniform float uT;
float waveH(vec2 p){ return .16*sin(dot(p, vec2(.35,.12))*1.0 + uT*1.3) + .1*sin(dot(p, vec2(-.2,.45))*1.4 + uT*1.7) + .05*sin(dot(p, vec2(.6,-.3))*2.3 + uT*2.4) + .025*sin(dot(p, vec2(-.5,-.7))*4.1 + uT*3.1); }
vec3 waveN(vec2 p){ float e = .05; return normalize(vec3(-(waveH(p + vec2(e,0.)) - waveH(p - vec2(e,0.)))/(2.*e), -(waveH(p + vec2(0.,e)) - waveH(p - vec2(0.,e)))/(2.*e), 1.)); }
`;
export const waveHjs = (x, z, t) => { const p = [x, -z]; const d = (a, b) => p[0] * a + p[1] * b; return 0.16 * Math.sin(d(0.35, 0.12) + t * 1.3) + 0.1 * Math.sin(d(-0.2, 0.45) * 1.4 + t * 1.7) + 0.05 * Math.sin(d(0.6, -0.3) * 2.3 + t * 2.4); };
export function ocean(S, color = '#0b5d8c', U = { value: 0 }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = U;
    sh.vertexShader = WAVES + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = waveN(position.xy);').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.xy, waveH(position.xy));');
  };
  const w = mesh(new THREE.PlaneGeometry(260, 260, 220, 220), m, 0, 0, 0, S, false); w.rotation.x = -Math.PI / 2; w.receiveShadow = true;
  return { w, U };
}
export function makeWhale() {
  // 藍鯨（Meshy 模型＋自製骨架，動作 Idle、Swim、Blow、TailSlap、Breach），面向 +x；沒有就用程式產生的
  const A = makeActor('bluewhale', { length: 9.4, yaw: Math.PI / 2 });
  if (A) {
    const g = new THREE.Group(), body = group(g); body.add(A.root);
    // 海面的光很強，把皮膚壓暗一點才看得出藍灰色與斑點；濕濕亮亮的
    A.model.traverse(o => { if (o.isMesh) { o.material.color.set('#8fb2d2'); o.material.metalness = 0; o.material.metalnessMap = null; o.material.roughnessMap = null; o.material.roughness = 0.48; o.material.envMapIntensity = 0.45; } });
    const hole = A.model.getObjectByName('Blowhole'), tip = A.model.getObjectByName('FlukeTip'), at = o => g.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    g.updateMatrixWorld(true);
    const h = at(hole); A.root.position.set(1.0 - h.x, 0.3 - h.y, 0);   // 噴水孔固定在 x = 1、露出水面
    g.updateMatrixWorld(true);
    return { g, body, tail: group(body), fluke: group(body), fins: [group(body), group(body)], hole, A, blow: at(hole), tailX: at(tip).x };
  }
  const g = new THREE.Group(), body = group(g);
  const blue = mat('#2d6fd2', { r: 0.35, cc: 0.8 }), belly = mat('#eaf2ff', { r: 0.45, cc: 0.5 });
  mesh(sphere(1, 48, 32), blue, 0, 0, 0, body).scale.set(2.4, 1.25, 1.35);
  const bl = mesh(sphere(1, 40, 24), belly, 0.15, -0.28, 0, body); bl.scale.set(2.15, 1.02, 1.22);
  // 下巴的條紋
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.TorusGeometry(1, 0.025, 6, 40, Math.PI * 0.55), mat('#c8d8f0', { r: 0.5 }), 0.9 - i * 0.07, -0.25, 0, body); s.scale.set(1.1, 0.95 - i * 0.04, 1.18 - i * 0.03); s.rotation.set(Math.PI / 2, 0, Math.PI * 0.72); }
  // 尾巴
  const tail = group(body, -2.2, 0.15, 0);
  mesh(capsule(0.42, 1.0, 8, 16), blue, -0.45, 0.1, 0, tail).rotation.z = Math.PI / 2 - 0.25;
  const fluke = group(tail, -1.1, 0.35, 0);
  for (const s of [-1, 1]) { const f = mesh(sphere(0.6, 24, 16), blue, -0.1, 0, s * 0.55, fluke); f.scale.set(0.75, 0.13, 1.05); f.rotation.y = s * 0.45; }
  // 胸鰭
  const fins = [-1, 1].map(s => { const f = group(body, 0.6, -0.55, s * 1.15); const m = mesh(sphere(0.5, 20, 12), blue, -0.25, -0.1, s * 0.25, f); m.scale.set(1.2, 0.15, 0.55); m.rotation.set(s * 0.5, 0, -0.5); return f; });
  // 眼睛、腮紅、笑臉
  const ey = [-1, 1].map(s => { const e = group(body, 1.65, 0.18, s * 0.9); e.rotation.y = s * 0.95; eyes(e, { r: 0.13, gap: 0, y: 0, z: 0 }); return e; });
  for (const s of [-1, 1]) { const c = mesh(sphere(0.16, 16, 10), mat('#ff8fb0', { r: 0.6, t: 0.7 }), 1.75, -0.12, s * 0.95, body, false); c.scale.set(0.6, 0.5, 0.25); c.rotation.y = s * 0.9; }
  const smile = mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 40, Math.PI * 0.42), mat('#123a7a'), 1.55, -0.08, 0, body); smile.rotation.set(Math.PI / 2, 0, -Math.PI * 0.21);
  const hole = mesh(cyl(0.12, 0.1, 0.06, 20), mat('#173a7a'), 0.75, 1.2, 0, body);
  shadowAll(g);
  return { g, body, tail, fluke, fins, hole };
}
export function cloud(parent, x, y, z, s = 1, R = Math.random, o = {}) {
  // 前後三層積雲薄片（前層蓋住落在雲上的東西的下緣，看起來陷在雲裡）
  const g = group(parent, x, y, z);
  puffs(g, [[-0.2 * s, 0.75 * s, -0.55 * s, 4.6 * s], [0.5 * s, 0.55 * s, 0, 3.6 * s], [-0.45 * s, 0.28 * s, 0.62 * s, 3.9 * s]], { order: 1, ...o });
  return g;
}
/* 海鷗：流線身體、黃嘴、黑翼尖，翅膀分內外兩段拍動 */
export function gull(S) {
  const g = group(S), w = mat('#ffffff', { r: 0.6 }), gy = mat('#b8c4d0', { r: 0.6, side: THREE.DoubleSide }), bk = mat('#22262e', { r: 0.6, side: THREE.DoubleSide });
  mesh(lathe([[0.001, -0.3], [0.035, -0.24], [0.075, -0.08], [0.08, 0.05], [0.055, 0.17], [0.05, 0.22], [0.055, 0.26], [0.03, 0.31], [0.001, 0.32]], 16), w, 0, 0, 0, g).rotation.z = -Math.PI / 2;
  mesh(new THREE.ConeGeometry(0.016, 0.09, 8), mat('#ffb52a'), 0.36, 0, 0, g).rotation.z = -Math.PI / 2;
  for (const s of [-1, 1]) mesh(sphere(0.01, 6, 5), bk, 0.285, 0.022, s * 0.043, g, false);
  const poly = (pts, m, p) => { const sh = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))), q = mesh(new THREE.ShapeGeometry(sh), m, 0, 0, 0, p); q.rotation.x = Math.PI / 2; return q; };
  poly([[-0.26, -0.03], [-0.42, -0.09], [-0.42, 0.09], [-0.26, 0.03]], w, g);
  const wl = [-1, 1].map(s => { const a = group(g, 0, 0.03, s * 0.05), b = group(a, 0, 0, s * 0.36); poly([[0.12, 0], [0.16, s * 0.36], [0, s * 0.36], [-0.1, 0]], gy, a); poly([[0.16, 0], [0.02, s * 0.42], [-0.02, s * 0.42], [0, 0]], gy, b); poly([[0.075, s * 0.255], [0.0, s * 0.5], [-0.03, s * 0.46], [-0.012, s * 0.255]], bk, b).position.y = 0.002; return { a, b, s }; });
  return { g, wl };
}
/* 演出變化：0 晴天大海、1 夕陽海面（橘紫天空、暖色海）、2 鯨魚家族（多一隻小鯨魚跟著噴水，結尾躍出水面） */
function whale(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'whale'), last = times[k - 1], V = X.v;
  const S = new THREE.Scene();
  if (V === 1) {
    sky(S, { top: '#2a2060', mid: '#ff8a5a', bot: '#ffd9a0', sun: [0.55, 0.07, -0.8], sunCol: '#ffb070' });
    S.fog = new THREE.Fog('#f0a888', 40, 150);
    lights(S, { key: '#ffb070', keyI: 2.4, keyPos: [9, 5, -8], rim: '#ff9ad5', rimI: 1.4, hemiSky: '#ffb890', hemiGround: '#2a1a3a', hemiI: 0.85, size: 9 });
  } else {
    sky(S, { top: '#1f6fd0', mid: '#8fcaff', bot: '#e8f6ff', sun: [0.5, 0.35, -0.8], sunCol: '#fff6d8' });
    S.fog = new THREE.Fog('#bfe3ff', 40, 150);
    lights(S, { key: '#fff4e0', keyI: 2.6, keyPos: [6, 12, -4], rim: '#bfe0ff', rimI: 1.2, hemiSky: '#bfe4ff', hemiGround: '#0a3a5a', hemiI: 0.9, size: 9 });
  }
  S.userData.envI = 0.7;
  const sea = ocean(S, V === 1 ? '#4a3a72' : '#0b5d8c');
  // 遠方小島
  const isl = group(S, -30, -0.5, -70);
  mesh(sphere(8, 32, 16), mat('#e8d39a', { r: 0.9 }), 0, -5, 0, isl).scale.set(1.6, 1, 1);
  for (let i = 0; i < 5; i++) palm(isl, -5 + i * 2.4, R.range(-2, 2), { y: 2.2 - Math.abs(i - 2) * 0.3, h: 5.2 + (i % 2), bend: 1.4 - i * 0.6, s: 1.1, yaw: i });
  const W = makeWhale(); S.add(W.g);
  // 漁夫坐著小船在旁邊釣魚，尾巴拍下來時嚇得揮手
  const FI = makeActor('fisherman', { height: 1.05, rest: 'Sit' }), BT = FI ? makeActor('rowboat', { length: 3.1 }) : null, boat = FI && BT ? group(S) : null, BP = [-3.1, 3.3];
  if (boat) {
    BT.root.position.y = -0.2; boat.add(BT.root); FI.root.position.set(-0.1, 0.02, 0); FI.root.rotation.y = 0.5; boat.add(FI.root);
    const rod = new THREE.Group(); mesh(cyl(0.006, 0.014, 1.7, 8), mat('#6a4a2a', { r: 0.6 }), 0, 0.75, 0, rod); hold({ A: FI, root: FI.root }, 'R', rod);
  }
  // 鯨魚家族：小鯨魚
  const Wb = V === 2 ? makeWhale() : null;
  if (Wb) { Wb.g.scale.setScalar(0.42); S.add(Wb.g); }
  // 雲朵（號碼球落在雲朵「上面」：球的高度高過雲團，鏡頭從斜上方看，不會被雲擋住）
  const clouds = nums.map((n, i) => { const x = (i - (k - 1) / 2) * Math.min(3.4, 13 / k), y = 6.2 + (i % 2) * 0.5; return { c: cloud(S, x, y, -1.5, 1, R, V === 1 ? { color: '#ffe2c4', shade: '#c8809a' } : {}), x, cy: y }; });
  // 球落上雲朵時，雲後面升起一道小彩虹
  const RB = ['#ff4a4a', '#ff9a2a', '#ffe14a', '#4ad86a', '#3aa8ff', '#9a6aff'];
  const bows = clouds.map(o => { const g = group(S, o.x, o.cy + 0.6, -1.95); RB.forEach((c, j) => mesh(new THREE.TorusGeometry(1.35 - j * 0.07, 0.034, 6, 48, Math.PI), glow(c, 1.6, { t: 0.85, dw: false }), 0, 0, 0, g, false)); g.visible = false; return g; });
  puffs(S, [[-16, 11, -40, 22], [14, 14, -46, 28], [34, 9, -60, 30], [-40, 15, -70, 36], [2, 22, -80, 40], [-4, 6.5, -88, 44]], V === 1 ? { color: '#ffd8b0', shade: '#b0607a' } : {});
  // 海鷗
  const gulls = Array.from({ length: 7 }, () => ({ ...gull(S), r: R.range(6, 12), y: R.range(4.5, 9), ph: R() * TAU, sp: R.range(0.22, 0.34) }));
  // 號碼球
  const balls = nums.map((n, i) => { const b = faceNumber(ball(n, 0.42)); S.add(b); const hl = halo('#fff2c8', 2.0, 0.5); S.add(hl); return { b, hl, T0: times[i], ...clouds[i] }; });
  const BLOW = W.blow || V3(0.75, 1.3, 0), YAW = -0.6, rotY = v => v.clone().applyAxisAngle(V3(0, 1, 0), YAW);
  const TAILW = rotY(V3(W.tailX || -3.6, 0.3, 0));
  const spray = new Particles(V === 2 ? 5600 : 4200, { shape: 'glow', gravity: [0, -9, 0], drag: 0.35, fadeOut: 0.6 });
  const mist = new Particles(800, { shape: 'smoke', add: false, drag: 1.2, grow: 3, opacity: 0.28 });
  balls.forEach(o => {
    const t0 = o.T0 - 1.05;
    const BW = rotY(BLOW);
    for (let j = 0; j < 520; j++) { const a = R() * TAU, r = R() * 0.5; spray.add([BW.x + Math.cos(a) * 0.08, BW.y + 0.65, BW.z + Math.sin(a) * 0.08], [Math.cos(a) * r * 1.6 + 0.5, R.range(8, 12.5), Math.sin(a) * r * 1.6], t0 + R() * 0.55, R.range(0.9, 1.6), R.range(0.035, 0.09), R.pick(['#ffffff', '#cfeaff', '#9fd4ff']), 1.05); }
    mist.burst({ t: t0 + 0.4, n: 60, at: [BW.x, 5.2, BW.z], r: 1.0, speed: [0.3, 1.2], life: [0.9, 1.5], size: [0.35, 0.8], colors: ['#ffffff'], k: 1, spreadT: 0.4, R });
  });
  const surf = t => smooth(seg(t, 0.5, 2.2));
  // 結尾：尾鰭拍水
  const slap = last + 1.0;
  spray.burst({ t: slap, n: 1800, at: [TAILW.x, 0.3, TAILW.z], r: 0.8, dir: [0.35, 1, 0.9], cone: 0.9, speed: [4, 11], life: [0.8, 1.5], size: [0.035, 0.1], colors: ['#ffffff', '#cfeaff', '#8ac8f0'], k: 0.6, R });
  if (V === 2) {
    // 小鯨魚每次也跟著噴一小柱水，躍出／落水各濺一次
    balls.forEach(o => spray.burst({ t: o.T0 - 0.9, n: 120, at: [3.72, 0.7, 3.15], r: 0.1, dir: [0, 1, 0], cone: 0.25, speed: [4, 6.5], life: [0.7, 1.1], size: [0.05, 0.11], colors: ['#ffffff', '#cfeaff'], k: 1.3, R }));
    spray.burst({ t: slap - 0.45, n: 260, at: [3.3, 0.2, 3.1], r: 0.5, dir: [0, 1, 0], cone: 0.8, speed: [2, 6], life: [0.6, 1.2], size: [0.05, 0.12], colors: ['#ffffff', '#cfeaff'], k: 0.7, R });
    spray.burst({ t: slap + 0.85, n: 420, at: [3.3, 0.2, 3.1], r: 0.6, dir: [0, 1, 0], cone: 0.9, speed: [3, 8], life: [0.7, 1.3], size: [0.05, 0.13], colors: ['#ffffff', '#cfeaff'], k: 0.7, R });
  }
  spray.done(); mist.done(); S.add(spray.points, mist.points);
  const drops = new Particles(300, { shape: 'glow', gravity: [0, -1.2, 0], drag: 0.5, depthTest: false, fadeOut: 0.8, opacity: 0.8 });
  S.add(drops.points);
  const ring = shockRing('#ffffff', 1.4); ring.rotation.x = -Math.PI / 2; S.add(ring);
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.3);
  shot(keys, 0, 2.3, [9, 0.8, 9], [0, 0.6, 0], [6, 1.6, 7.5], [0, 1, 0], 38, 36, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.3 > 0.8) W.A ? shot(keys, 2.3, f0, ...(V === 2 ? [[-1.4, 2.6, 10.8], [0.2, 0.5, 0.4], [0.6, 2.3, 9.6], [0.6, 0.5, 0.6]] : [[-1.6, 1.5, 8.6], [-0.5, 0.6, -0.4], [0.4, 1.2, 7.4], [-0.1, 0.6, -0.2]]), 38, 36)   // 側面看整隻藍鯨
    : shot(keys, 2.3, f0, [4.6, 0.7, 3.4], [1.4, 0.7, 1.0], [4.0, 0.9, 2.8], [1.5, 0.6, 1.0], 36, 34);
  balls.forEach((o, i) => {
    const T0 = o.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.6;
    shot(keys, T0 - L, T0 - 0.35, [4.8, 0.9, 4.2], [0.6, 2.2, -0.4], [4.0, 1.3, 5.6], [0.4, 4.8, -0.8], 46, 50, 'in');
    shot(keys, T0 - 0.35, nx, [o.x * 0.85 + 0.5, o.cy + 2.9, 3.8], [o.x, o.cy + 1.35, -1.5], [o.x * 0.85 + 0.4, o.cy + 2.6, 3.2], [o.x, o.cy + 1.5, -1.5], 40, 38, 'out');
  });
  if (V === 2 && W.A) shot(keys, last + 0.6, dur + 0.5, [5.6, 2.6, 11.5], [TAILW.x * 0.25, 1.4, TAILW.z * 0.4], [4.4, 2.2, 10.2], [TAILW.x * 0.3, 1.4, TAILW.z * 0.4], 46, 48, 'in');   // 媽媽拍尾、小鯨魚躍出，兩隻都要入鏡
  else shot(keys, last + 0.6, dur + 0.5, [3.5, 1.8, 6.5], [TAILW.x * 0.6, 1.2, TAILW.z * 0.6], [2.2, 1.2, 5.0], [TAILW.x, 1.0, TAILW.z], 46, 50, 'in');
  const { rig, cuts } = rigOf(keys);
  // 結尾水珠打在鏡頭上（固定在鏡頭前方）
  for (let i = 0; i < 300; i++) drops.add([R.range(-1.2, 1.2), R.range(-0.7, 0.7), -1.5], [0, R.range(-0.05, 0), 0], slap + 0.35 + R() * 0.25, R.range(1.0, 1.8), R.range(0.02, 0.06), '#e8f6ff', 1.1);
  drops.done();
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake + 0.18 * bell(seg(t, slap, slap + 0.5)), hand: 0.04 });
      sea.U.value = t;
      const s = surf(t), bob = waveHjs(0, 0, t) * 0.8;
      W.g.position.set(0, lerp(-2.6, 0.25, s) + bob, 0);
      W.g.rotation.set(0.04 * Math.sin(t * 0.9), YAW + 0.1 * Math.sin(t * 0.3), 0.03 * Math.sin(t * 1.1) - 0.08 * bell(seg(t, slap - 0.6, slap + 0.2)));
      W.tail.rotation.z = 0.25 * Math.sin(t * 2.2) + lerp(0, 1.1, bell(seg(t, slap - 0.7, slap + 0.25)));
      W.fins.forEach((f, i) => { f.rotation.x = (i ? -1 : 1) * 0.25 * Math.sin(t * 3); });
      if (W.A) {
        // 模型：平常慢慢游；每顆球抬頭吸氣、用力噴（Blow 動作 0.8 秒噴出）；結尾高高翹起尾巴拍水（TailSlap 動作 1.55 秒拍到水面）
        const h = times.reduce((a, b) => Math.abs(b - 0.6 - t) < Math.abs(a - 0.6 - t) ? b : a), bt = t - h + 1.85;
        const wt = smooth(seg(t, slap - 1.55, slap - 1.2)) * (1 - smooth(seg(t, slap + 0.7, slap + 1.0))), wb = smooth(seg(bt, 0, 0.35)) * (1 - smooth(seg(bt, 1.5, 1.95))) * (1 - wt);
        W.A.blend([['Swim', t * 0.8, 1 - wt - wb], ['Blow', bt, wb, false], ['TailSlap', t - slap + 1.55, wt, false]]);
      }
      // 噴水時鯨魚縮一下
      const puff = Math.max(0, ...times.map(h => bell(seg(t, h - 1.15, h - 0.85))));
      W.body.scale.set(1 + puff * 0.06, 1 - puff * 0.08, 1 + puff * 0.06);
      balls.forEach(o => {
        const T0 = o.T0, a = T0 - 0.95, on = t >= a;
        o.b.visible = on; o.hl.visible = on && t >= T0;
        if (!on) return;
        const u = seg(t, a, T0), top = o.c.position;
        W.g.updateMatrixWorld(true); const from = W.body.localToWorld(BLOW.clone()); from.y += 0.3;
        const p = new THREE.Vector3().lerpVectors(from, V3(top.x, top.y + 1.42, top.z), ease.inOut(u));
        p.y += bell(u) * 2.6;
        const land = seg(t, T0, T0 + 0.35);
        p.y -= 0.12 * bell(land);
        veil(o.b, t >= o.T0 - 0.05); o.b.position.copy(p); o.b.rotation.set(0, (1 - u) * 14 + 0.12 * Math.sin(t), 0);
        o.hl.position.copy(p); o.hl.material.opacity = 0.12 + bell(seg(t, T0, T0 + 0.8)) * 0.35;
        o.c.scale.set(1 + 0.12 * bell(land), 1 - 0.15 * bell(land), 1 + 0.12 * bell(land));
      });
      balls.forEach((o, i) => { const u = seg(t, o.T0, o.T0 + 0.7), bw = bows[i]; bw.visible = u > 0; if (u > 0) { bw.scale.set(ease.outBack(u, 1.6), ease.outBack(u, 1.6), 1); bw.children.forEach(m => { m.material.opacity = 0.75 * Math.min(1, u * 2); }); } });
      if (boat) {
        const rk = 0.05 + 0.22 * bell(seg(t, slap, slap + 1.6)), sw = Math.max(1 - smooth(seg(t, 1.9, 2.3)), smooth(seg(t, slap - 0.6, slap - 0.3)));
        boat.position.set(BP[0], waveHjs(BP[0], BP[1], t) * 0.8 + 0.1 + 0.35 * bell(seg(t, slap + 0.1, slap + 1.2)), BP[1]); boat.rotation.set(rk * Math.sin(t * 2.3), 0.55 + 0.06 * Math.sin(t * 0.5), rk * Math.sin(t * 1.9 + 1));
        FI.blend([['Rod', t, 1 - sw], ['SitWave', t, sw]]);
      }
      if (Wb) {
        // 小鯨魚：在旁邊游、跟著噴水，最後躍出水面
        const br = bell(seg(t, slap - 0.5, slap + 0.9));
        Wb.g.position.set(3.3 + 0.3 * Math.sin(t * 0.5), lerp(-1.6, 0.12, s) + waveHjs(3, 2, t) * 0.5 + 2.4 * br, 3.1);
        Wb.g.rotation.set(0, YAW + 0.5, 0.05 * Math.sin(t * 1.4) + 1.1 * (0.5 - seg(t, slap - 0.5, slap + 0.9)) * (br > 0 ? 1 : 0));
        if (Wb.A) { const br2 = bell(seg(t, slap - 0.7, slap + 1.1)); Wb.A.blend([['Swim', t * 1.4, 1 - br2], ['Breach', (t - slap + 0.5) / 1.4 * 3, br2, false]]); }
        else Wb.tail.rotation.z = 0.35 * Math.sin(t * 3.2);
      }
      clouds.forEach((c, i) => { c.c.position.y = 6.2 + (i % 2) * 0.5 + 0.08 * Math.sin(t * 0.8 + i); });
      gulls.forEach(g => { const a = g.ph + t * g.sp; g.g.position.set(Math.cos(a) * g.r, g.y + 0.3 * Math.sin(t * 1.3 + g.ph), -6 + Math.sin(a) * g.r * 0.6); g.g.rotation.set(0.25, -a - Math.PI / 2, 0); const gl = smooth(0.5 + 0.9 * Math.sin(t * 0.7 + g.ph)), f = Math.sin(t * 7 + g.ph) * gl; g.wl.forEach(w => { w.a.rotation.x = -w.s * (0.18 + 0.5 * f); w.b.rotation.x = -w.s * (-0.16 + 0.45 * Math.sin(t * 7 + g.ph - 0.9) * gl); }); });
      ring.position.set(TAILW.x, 0.15, TAILW.z); ring.userData.anim(t, slap, 6, 0.8);
      // 水珠跟著鏡頭
      drops.points.position.copy(cam.position); drops.points.quaternion.copy(cam.quaternion);
      spray.update(t); mist.update(t); drops.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.7, exposure: 1.0, vignette: 0.45, sat: 1.12 };
    }
  };
}

/* ======================================================================
   12. 恐龍蛋孵化：叢林火山 → 蛋一顆顆搖晃、裂開，小恐龍抱著號碼球冒出 → 地面震動，恐龍媽媽探頭大吼
   ====================================================================== */
function makeBaby(color) {
  // 沒載到模型時用程式產生的恐龍寶寶
  const g = new THREE.Group(), skin = mat(color, { r: 0.45, cc: 0.6 }), bellyM = mat('#fff3c4', { r: 0.5 });
  mesh(sphere(0.3, 28, 20), skin, 0, 0.3, 0, g).scale.set(1, 1.05, 0.9);
  mesh(sphere(0.2, 20, 14), bellyM, 0, 0.27, 0.13, g).scale.set(1, 1.15, 0.6);
  const head = group(g, 0, 0.72, 0.04);
  mesh(sphere(0.26, 28, 20), skin, 0, 0, 0, head);
  mesh(sphere(0.18, 20, 14), skin, 0, -0.06, 0.18, head).scale.set(1.1, 0.75, 1);
  const ey = eyes(head, { r: 0.07, gap: 0.11, y: 0.07, z: 0.2 });
  for (let i = 0; i < 4; i++) mesh(new THREE.ConeGeometry(0.06, 0.12, 8), mat('#ffb347'), 0, 0.22 - i * 0.12, -0.1 - i * 0.08, head).rotation.x = -0.5 - i * 0.2;
  const arms = [-1, 1].map(s => { const a = group(g, s * 0.2, 0.38, 0.12); mesh(capsule(0.05, 0.14, 4, 8), skin, 0, -0.06, 0.06, a).rotation.x = 1.2; return a; });
  mesh(new THREE.ConeGeometry(0.12, 0.4, 12), skin, 0, 0.15, -0.3, g).rotation.x = -1.9;
  shadowAll(g);
  return { g, head, arms };
}
/* 蛋裡孵出來的生物（演出變化用）：沒有模型時退回程式產生的恐龍寶寶 */
export const HATCH = {
  // 小恐龍：素材庫的寫實恐龍縮小（孵出後從蛋殼裡探出前半身）
  trice: () => makeActor('trice', { length: 0.95, pet: true }), raptor: () => makeActor('raptor', { length: 1.1, pet: true }), stego: () => makeActor('stego', { length: 0.95, pet: true }), brachio: () => makeActor('brachio', { length: 1.05, pet: true }), spino: () => makeActor('spino', { length: 1.1, pet: true }), trex: () => makeActor('grex', { length: 1.3 }),
  duck: () => makeActor('duck', { height: 0.78, pet: true }), tabby: () => makeActor('tabby', { height: 0.8, pet: true }), penguin: () => makeActor('penguin', { height: 0.9, pet: true }), panda: () => makeActor('panda', { height: 0.95 }),
  bunny: () => makeActor('bunny', { height: 0.95, tint: { 'Material.024': 'hide', 'Material.011': 'hide' } }), alien: () => makeActor('alien', { height: 0.9 }),
  cow: () => makeActor('holstein', { height: 0.75 }), fish: () => makeActor('clownfish', { height: 0.5 }),
  puppy: () => makeActor('puppy', { height: 0.8, pet: true }), kitten: () => makeActor('kitten', { height: 0.75, pet: true }), hamster: () => makeActor('hamster', { height: 0.6, pet: true }), redpanda: () => makeActor('redpanda', { height: 0.66, pet: true })
};
export function makeHatchling(kind, color) {
  const A = HATCH[kind]?.(color);
  if (!A) return makeBaby(color);
  const out = ['trice', 'raptor', 'stego', 'brachio', 'spino', 'trex'].includes(kind), g = new THREE.Group(); g.add(A.root); if (out) {
    // 四隻腳的恐龍：整隻往上仰，前半身從蛋殼裡探出來，號碼球在胸前
    const w = group(g, 0, 0.68, -0.02), up = kind === 'trex' ? 0.45 : kind === 'raptor' ? 0.6 : 0.95; g.remove(A.root); A.root.position.set(0, -A.size.y * 0.5, 0); w.add(A.root); w.rotation.x = -up;
    return { g, head: group(g), arms: [group(g), group(g)], A, body: w };
  }
  A.root.position.y = Math.max(0, 0.85 - A.size.y);   // 矮的動物墊高（腳在蛋殼裡看不到），臉才不會被號碼球擋住
  return { g, head: group(g, 0, 0.72, 0.04), arms: [group(g), group(g)], A };
}
/* 恐龍蛋：上下兩半沿同一條「不均勻鋸齒」裂線分開。
   bnd(φ)：裂線在各經度的極角（0＝蛋底、1＝蛋頂），大小不一的尖齒＋整體歪斜＋幾道往上／往下竄的長裂口 */
export function crackLine(R) {
  const N = 34, phis = [], bnd = [];
  const tilt = R.range(0.03, 0.06), tiltA = R() * Math.PI * 2;
  const deep = new Set([Math.floor(R() * N), Math.floor(R() * N), Math.floor(R() * N)]);
  for (let j = 0; j < N; j++) {
    phis.push((j + R.range(-0.3, 0.3)) / N * Math.PI * 2);
    let amp = R.range(0.015, 0.075) * (j % 2 ? -1 : 1);
    if (deep.has(j)) amp = (j % 2 ? -1 : 1) * R.range(0.1, 0.15);   // 長裂口
    bnd.push(0.6 + amp + tilt * Math.sin(phis[j] + tiltA));
  }
  return { phis, bnd };
}
/* 依裂線做殼：part＝'low'（蛋底到裂線）或 'cap'（裂線到蛋頂）；eggR(a)→[半徑, 高度] */
export function eggShell(cl, part, eggR, rows = 12) {
  const { phis, bnd } = cl, N = phis.length, pos = [], uv = [], idx = [], nor = [];
  for (let j = 0; j <= N; j++) {
    const jj = j % N, phi = j === N ? phis[0] + Math.PI * 2 : phis[jj], b = bnd[jj];
    for (let r = 0; r <= rows; r++) {
      const a = part === 'low' ? b * r / rows : b + (1 - b) * r / rows;
      const [rad, h] = eggR(a), [r0, h0] = eggR(Math.max(0, a - 0.004)), [r1, h1] = eggR(Math.min(1, a + 0.004)), nl = Math.hypot(h1 - h0, r1 - r0) || 1, nr = (h1 - h0) / nl, ny = -(r1 - r0) / nl;
      pos.push(rad * Math.sin(phi), h, rad * Math.cos(phi)); uv.push(phi / (Math.PI * 2), a); nor.push(nr * Math.sin(phi), ny, nr * Math.cos(phi));   // 法線照蛋形算，殼面才平滑沒有直條
    }
  }
  for (let j = 0; j < N; j++) for (let r = 0; r < rows; r++) {
    const A = j * (rows + 1) + r, B = A + rows + 1;
    idx.push(A, B, A + 1, B, B + 1, A + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/* 發光裂縫：沿裂線（略往外）的細管，外加幾條分岔小裂紋；回傳 { main, spurs } 方便逐段長出 */
export function crackGlow(cl, eggR, R) {
  const { phis, bnd } = cl, N = phis.length, at = (phi, a, out = 1.008) => { const [rad, h] = eggR(a); return new THREE.Vector3(rad * out * Math.sin(phi), h, rad * out * Math.cos(phi)); };
  const pts = []; for (let j = 0; j <= N; j++) { const jj = j % N; pts.push(at(j === N ? phis[0] + Math.PI * 2 : phis[jj], bnd[jj])); }
  const main = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), N * 4, 0.012, 5, false);
  const spurs = [];
  for (let i = 0; i < 7; i++) {
    const j = Math.floor(R() * N), dir = bnd[j] > 0.6 ? 1 : -1, sp = [];
    let phi = phis[j], a = bnd[j];
    sp.push(at(phi, a)); for (let q = 0; q < 3; q++) { phi += R.range(-0.12, 0.12); a += dir * R.range(0.03, 0.06); sp.push(at(phi, a)); }
    spurs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 8, 0.007, 4, false));
  }
  return { main, spurs };
}

/* 恐龍叢林：黃昏的天空、火山冒煙、棕櫚樹、蕨類、遠方的腕龍與劍龍。三種演出共用（bg-3d-b7.js）；o.clear(x, z)＝這裡不要長蕨類 */
export function jungleStage(R, dur, o = {}) {
  const S = new THREE.Scene();
  sky(S, { top: '#3a6fb0', mid: '#ffb07a', bot: '#ffd9a0', sun: [-0.3, 0.12, -1], sunCol: '#ffcf8a' });
  puffs(S, [[-30, 16, -62, 34], [20, 24, -70, 40], [44, 14, -64, 34], [-6, 28, -76, 38]], { color: '#ffd9b0', shade: '#c07a70' });
  S.fog = new THREE.Fog('#e8b58a', 18, 70);
  const grass = canvasTex(512, 512, (g, w) => { g.fillStyle = '#3d7a2a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${40 + Math.random() * 60},${90 + Math.random() * 70},${20 + Math.random() * 30},.35)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 5); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(14, 14);
  ground(S, '#fff', { mat: mat('#ffffff', { map: grass, r: 0.95, cc: 0 }), r: 60 }); S.userData.grass = grass;
  lights(S, { key: '#ffe0b8', keyI: 2.6, keyPos: [-6, 9, 4], rim: '#ff9a5a', rimI: 1.4, hemiSky: '#ffd9b0', hemiGround: '#2a3a14', hemiI: 0.7, size: 6 });
  // 火山
  const volc = group(S, 8, 0, -38);
  volcanoCone(volc, 16, 17.2, 3);
  mesh(cyl(3, 3, 0.4, 32), glow('#ff5a1a', 3), 0, 17.2, 0, volc, false);
  const vSmoke = new Particles(500, { shape: 'smoke', add: false, drag: 0.3, grow: 4, gravity: [1.2, 0.4, 0], opacity: 0.5 });
  for (let i = 0; i < 500; i++) vSmoke.add([8 + R.range(-1.5, 1.5), 17.5, -38], [R.range(-0.4, 0.4), R.range(1.5, 3), R.range(-0.4, 0.4)], -6 + i * (dur + 6) / 500, R.range(4, 6), R.range(1.5, 3), '#5a5058', 0.9);
  vSmoke.done(); S.add(vSmoke.points);
  // 棕櫚樹、蕨類
  const palms = [[-5, -4], [5.5, -5], [-8, -9], [9, -10], [-3, -12], [2, -15], [-12, -6], [12, -4]].map(([x, z], i) => palm(S, x, z, { h: 5.2 + (i % 3) * 0.5, bend: 0.8 + (i % 2) * 0.5, yaw: i * 1.9 }));
  const fern = new THREE.InstancedMesh(fernGeo(), leafMat(), 60), m4 = new THREE.Matrix4(); fern.castShadow = fern.receiveShadow = true;
  for (let i = 0; i < 60; i++) { let a = R() * TAU, r = R.range(3.5, 12); if (Math.sin(a) * r - 2 > -1.5 && Math.abs(Math.cos(a) * r) < 5) a += Math.PI; const s = R.range(0.8, 1.5) * (o.clear?.(Math.cos(a) * r, Math.sin(a) * r - 2) ? 0.001 : 1); fern.setMatrixAt(i, m4.compose(V3(Math.cos(a) * r, 0, Math.sin(a) * r - 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * TAU, 0)), V3(s, s * R.range(0.8, 1.2), s))); }
  S.add(fern);
  // 背景：遠方的腕龍、劍龍（Grab3D 靜態模型）；沒載到就省略
  [['brachio', -15, -24, 0.7, 10], ['stego', 13, -17, -0.9, 4.2]].forEach(([m, x, z, ry, len]) => { const A = makeActor(m, { length: len }); if (A) { A.root.position.set(x, 0, z); A.root.rotation.y = ry; S.add(A.root); } });
  return { S, palms, vSmoke };
}
/* 演出變化：0 恐龍寶寶、1 動物大集合（每顆蛋孵出不同的動物）、2 暴龍蛋（孵出小暴龍跟著媽媽一起吼，火山爆發） */
function dinoegg(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'dino'), last = times[k - 1], V = X.v;
  const zoo = ['duck', 'tabby', 'bunny', 'panda', 'alien', 'cow', 'fish', 'penguin', 'puppy', 'kitten', 'hamster', 'redpanda'].sort(() => R() - 0.5);
  const { S, palms, vSmoke } = jungleStage(R, dur);
  // 巢
  makeNest(S, 0, 0.2, 0, 1.0 + k * 0.35, 0.35, [1, 0.6, 0.55], { n: 340 });
  mesh(cyl(1.0 + k * 0.35, 1.0 + k * 0.35, 0.1, 40), mat('#8a6a3a', { r: 1 }), 0, 0.06, 0, S).scale.set(1, 1, 0.55);
  const spotsTex = c => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = c; g.globalAlpha = 0.65; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 18, 6 + Math.random() * 12, Math.random() * 3, 0, 7); g.fill(); } });
  const babyCols = ['#5ac85a', '#4aa8ff', '#ff8ac0', '#b48aff', '#ffb347'];
  const H0 = 0.95, dinos = ['trice', 'raptor', 'stego', 'brachio', 'spino'].sort(() => R() - 0.5);
  const eggs = nums.map((n, i) => {
    const x = (i - (k - 1) / 2) * 0.82, z = (i % 2 ? -0.15 : 0.15), g = group(S, x, 0.12, z);
    const egg = group(g), shellC = ['#3a8a5a', '#a0523a', '#5a6aa0', '#8a5aa0', '#a08a3a'][i % 5];
    // 每顆蛋各自一條不均勻鋸齒裂線，上下殼沿裂線咬合
    const eggR = a => { const y = -Math.cos(a * Math.PI); return [Math.sin(a * Math.PI) * 0.32 * (1 - 0.18 * y) + 0.0005, (y + 1) / 2 * H0]; };
    const cl = crackLine(R), shellM = mat('#ffffff', { map: spotsTex(shellC), r: 0.45, cc: 0.5, side: THREE.DoubleSide });
    mesh(eggShell(cl, 'low', eggR), shellM, 0, 0, 0, egg);
    const cg = crackGlow(cl, eggR, R), crackM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.05, 0.28), transparent: true, depthWrite: false });
    const crack = group(egg, 0, 0, 0);
    const crackMain = mesh(cg.main, crackM, 0, 0, 0, crack, false);
    const spurs = cg.spurs.map(sg => mesh(sg, crackM, 0, 0, 0, crack, false));
    const capPivot = H0 * 0.6;
    const cap = group(g, 0, capPivot, 0); mesh(eggShell(cl, 'cap', eggR), shellM, 0, -capPivot, 0, cap);
    const lit = new THREE.PointLight('#ffb040', 0, 2.5, 2); lit.position.set(0, H0 * 0.7, 0.3); g.add(lit);
    const baby = makeHatchling(V === 1 ? zoo[i % zoo.length] : V === 2 ? 'trex' : dinos[i % 5], babyCols[i % 5]); baby.g.scale.setScalar(0.75); g.add(baby.g);
    const b = faceNumber(ball(n, 0.21)); baby.g.add(b); b.position.set(0, baby.body ? 0.36 : 0.42, baby.body ? 0.42 : 0.33);
    return { g, egg, cap, crack, crackM, crackMain, spurs, lit, baby, b, T0: times[i], x, z };
  });
  const shells = new Debris(new THREE.TetrahedronGeometry(0.07), mat('#f4ecd6', { r: 0.5 }), eggs.flatMap(e => Array.from({ length: 10 }, () => ({ p: [e.x, 0.75, e.z], v: [R.range(-1.5, 1.5), R.range(1.5, 3.5), R.range(-1, 1.5)], t0: e.T0, spin: [R.range(-9, 9), R.range(-9, 9), R.range(-9, 9)], floor: 0.15, bounce: 0.3 }))));
  S.add(shells.mesh);
  const sp = new Particles(900, { shape: 'star', gravity: [0, -2.5, 0], drag: 1.3 });
  eggs.forEach(e => sp.burst({ t: e.T0, n: 110, at: [e.x, 0.9, e.z], r: 0.3, speed: [1.2, 3.5], life: [0.5, 1.2], size: [0.03, 0.08], colors: ['#fff1a8', '#ffd34d', '#ffffff'], k: 3, R }));
  // 媽媽腳步揚塵、落葉
  const st1 = last + 0.8, st2 = last + 1.25, roar = last + 1.7;
  const dust = new Particles(500, { shape: 'smoke', add: false, drag: 2, grow: 3, opacity: 0.55 });
  [st1, st2].forEach((s2, j) => dust.burst({ t: s2, n: 120, at: [4.5 + j, 0.1, -3.5 + j * 0.5], r: 0.8, flatY: 0.1, dir: [0, 0.3, 1], cone: 1.5, speed: [1, 3], life: [0.8, 1.6], size: [0.4, 0.8], colors: ['#c8b08a'], k: 1, R }));
  const leaves = new Particles(400, { shape: 'glow', add: false, gravity: [0, -1.5, 0], drag: 1.5, opacity: 0.9 });
  [st1, st2, roar].forEach(s2 => leaves.burst({ t: s2, n: 120, at: [0, 6.5, -6], r: 6, speed: [0.2, 1], life: [2, 3], size: [0.08, 0.16], colors: ['#3f9a3a', '#6aba3a', '#2f7a2a'], k: 1, R }));
  const lava = V === 2 ? new Particles(700, { shape: 'glow', gravity: [0, -7, 0], drag: 0.15 }) : null;
  if (lava) { lava.burst({ t: roar - 0.1, n: 500, at: [8, 17.6, -38], r: 1.5, dir: [0.15, 1, 0], cone: 0.55, speed: [7, 15], life: [1.6, 2.6], size: [0.35, 0.8], colors: ['#ff5a1a', '#ffb02a', '#ff2a0a'], k: 3, R }); lava.burst({ t: st1, n: 200, at: [8, 17.6, -38], r: 1.2, dir: [0, 1, 0], cone: 0.4, speed: [4, 9], life: [1.2, 2], size: [0.3, 0.6], colors: ['#ff5a1a', '#ffb02a'], k: 3, R }); lava.done(); S.add(lava.points); }
  sp.done(); dust.done(); leaves.done(); S.add(sp.points, dust.points, leaves.points);
  // 恐龍媽媽：Grab3D 寫實暴龍（自製骨架）整隻走進來（兩步踩地＋大吼），沒載到就用程式產生的大頭
  const TG = makeActor('grex', { height: 3.6 }), T = TG;
  if (T) S.add(T.root);
  const mom = group(S, 6, 2.4, -1.2); mom.visible = !T;
  const momM = mat('#3f9a4a', { r: 0.4, cc: 0.6 });
  const neck = mesh(capsule(0.9, 3, 8, 20), momM, 1.5, -1.8, -0.5, mom); neck.rotation.z = -0.6;
  const skull = group(mom);
  mesh(sphere(1.2, 32, 24), momM, 0, 0, 0, skull).scale.set(1.2, 0.9, 0.95);
  mesh(sphere(0.9, 28, 20), momM, -1.15, -0.1, 0, skull).scale.set(1.25, 0.7, 0.85);
  const jaw = group(skull, 0.3, -0.45, 0);
  mesh(sphere(0.85, 24, 16), mat('#7ad07a', { r: 0.5 }), -1.2, -0.05, 0, jaw).scale.set(1.35, 0.35, 0.8);
  mesh(sphere(0.6, 20, 14), mat('#c8304a', { r: 0.6 }), -1.1, 0.15, 0, jaw).scale.set(1.3, 0.25, 0.6);
  for (let i = 0; i < 8; i++) { const a = i / 7; for (const yy of [1, -1]) { const tth = mesh(new THREE.ConeGeometry(0.08, 0.22, 8), mat('#fffbe8', { r: 0.3 }), -2.05 + a * 1.2, yy > 0 ? -0.5 : 0.1, Math.sin(a * 3) * 0.45, yy > 0 ? skull : jaw); tth.rotation.z = yy > 0 ? Math.PI : 0; } }
  const mEyes = group(skull, -0.2, 0.55, 0); mEyes.rotation.y = -Math.PI / 2; eyes(mEyes, { r: 0.2, gap: 0.6, z: 0.6 });
  shadowAll(mom);
  const roarRing = shockRing('#ffe0a8', 0.55); S.add(roarRing);
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.25);
  shot(keys, 0, 2.0, [0, 5, 13], [0, 3, -10], [0, 2.4, 6.5], [0, 0.6, 0], 42, 40, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.0 > 0.6) shot(keys, 2.0, f0, [-3.2, 1.2, 3.6], [0, 0.5, 0], [3.2, 1.2, 3.6], [0, 0.5, 0], 38, 38, 'lin');
  eggs.forEach((e, i) => {
    const T0 = e.T0, nx = i < k - 1 ? times[i + 1] - L : st1 - 0.15;
    shot(keys, T0 - L, T0 - 0.1, [e.x + 0.5, 0.75, 2.2], [e.x, 0.55, e.z], [e.x + 0.3, 0.7, 1.75], [e.x, 0.6, e.z], 38, 36, 'lin');
    shot(keys, T0 - 0.1, nx, [e.x - 0.1, 1.1, 2.0], [e.x, 0.95, e.z], [e.x - 0.2, 1.05, 2.3], [e.x, 0.9, e.z], 38, 38, 'out');
  });
  shot(keys, st1 - 0.15, roar - 0.2, [-0.6, 0.6, 3.6], [0, 0.6, 0], [-0.9, 0.7, 4.0], [0, 0.8, 0], 40, 42);
  if (T) shot(keys, roar - 0.2, dur + 0.5, [-0.6, 1.1, 5.2], [2.2, 2.7, -1.6], [-1.0, 0.9, 6.0], [2.4, 2.9, -1.6], 50, 54, 'out');
  else shot(keys, roar - 0.2, dur + 0.5, [-0.5, 1.0, 4.8], [2.2, 1.8, -0.8], [-0.8, 0.9, 5.4], [2.4, 2.0, -0.8], 46, 50, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      const quake = 0.14 * (bell(seg(t, st1, st1 + 0.35)) + bell(seg(t, st2, st2 + 0.35))) + 0.12 * bell(seg(t, roar, roar + 1.0));
      rig(cam, t, { shake: H.shake + quake, hand: 0.03 });
      eggs.forEach(e => {
        const T0 = e.T0, wob = seg(t, T0 - 1.2, T0) * (t < T0 ? 1 : 0);
        e.egg.rotation.z = Math.sin(t * 26) * 0.12 * wob * (0.5 + 0.5 * Math.sin(t * 3)); e.egg.rotation.x = Math.cos(t * 21) * 0.06 * wob;
        e.cap.rotation.copy(e.egg.rotation);
        const grow = ease.out(seg(t, T0 - 0.95, T0 - 0.2));
        e.crackM.opacity = Math.min(1, grow * 3) * (0.75 + 0.25 * Math.sin(t * 40));
        e.crackMain.geometry.setDrawRange(0, Math.floor(e.crackMain.geometry.index.count * grow / 3) * 3);
        e.spurs.forEach((m, j) => { const u = seg(t, T0 - 0.7 + j * 0.06, T0 - 0.25); m.geometry.setDrawRange(0, Math.floor(m.geometry.index.count * u / 3) * 3); });
        e.crack.visible = t > T0 - 0.95 && t < T0 + 0.05;
        e.lit.intensity = t < T0 ? 1.6 * seg(t, T0 - 0.5, T0) : 1.6 * (1 - seg(t, T0, T0 + 0.6));
        const off = seg(t, T0, T0 + 0.7);
        if (off <= 0) { e.cap.visible = true; e.cap.position.set(0, H0 * 0.6, 0).applyEuler(e.egg.rotation); }   // 搖晃時上殼跟著下殼一起轉，裂線不會張開變成黑線
        else { e.cap.visible = off < 1; e.cap.position.set(0.9 * off, H0 * 0.6 + 1.6 * off - 2.4 * off * off, 0.4 * off); e.cap.rotation.z = -off * 4; }
        const pop = ease.outBack(seg(t, T0 - 0.02, T0 + 0.35), 2.2);
        e.baby.g.visible = t >= T0 - 0.02;
        if (e.baby.body) e.baby.body.rotation.z = 0.08 * Math.sin(t * 2.3 + e.x * 4);
        e.baby.g.position.set(0, lerp(0.05, 0.42, pop), 0);
        e.baby.g.scale.setScalar(0.75 * Math.max(0.01, pop));
        e.baby.head.rotation.z = 0.15 * Math.sin(t * 4 + e.x); e.baby.head.rotation.x = -0.1 * bell(seg(t, T0 + 0.1, T0 + 0.4));
        e.baby.arms.forEach((a, j) => { a.rotation.z = (j ? -1 : 1) * 0.25; });
        if (e.baby.A) {
          const A = e.baby.A;
          if (t < T0 + 0.45) A.pose(clipOf(A, 'Jump_Land', 'TRex_Jump', 'Jump'), (t - T0) * 0.8, false);
          else if (t > roar) {
            if (V === 2) A.pose('TRex_Attack', (t - roar) * 0.9, false);   // 小暴龍跟著媽媽一起吼
            else A.pose(clipOf(A, 'Duck', 'HitReact', 'HitRecieve', 'Idle_HitReact_Left', 'No', 'Jump'), (t - roar) * 1.5, false);   // 媽媽一吼，寶寶縮頭（乳牛沒有這類動作，改成嚇得跳一下）
          }
          else if (t < T0 + 2.1) A.pose(clipOf(A, 'Yes', 'TRex_Idle', 'Idle'), t - T0);
          else A.pose(V === 1 ? clipOf(A, 'Dance', 'Wave', 'Idle') : clipOf(A, 'Idle', 'TRex_Idle'), t - T0);
        }
        e.b.rotation.y = 0.12 * Math.sin(t * 2 + e.x);
      });
      palms.forEach((c, i) => { c.rotation.z = 0.05 * Math.sin(t * 0.9 + i) + 0.1 * quake; });
      // 媽媽探頭
      const enter = ease.out(seg(t, st2 + 0.1, roar - 0.1));
      mom.position.set(lerp(9, 3.8, enter), lerp(5.5, 2.4, enter), -1.2);
      mom.rotation.set(0, 0, lerp(-0.35, 0.1, enter) + 0.15 * bell(seg(t, roar, roar + 1.1)));
      jaw.rotation.z = -0.65 * bell(seg(t, roar - 0.05, roar + 1.2));
      if (T) {
        // 從右後方走進來：兩步正好踩在 st1、st2，然後低頭大吼
        const walkIn = seg(t, st1 - 0.9, roar - 0.15);
        T.root.visible = t > st1 - 1.0;   // 走進來之前先藏著，免得開場就露出尾巴
        T.root.position.set(lerp(11, 4.4, ease.out(walkIn)), 0, lerp(-5.5, -2.6, ease.out(walkIn)));
        T.root.rotation.y = -1.05;
        if (t >= roar - 0.15) T.pose('TRex_Attack', (t - (roar - 0.15)) * 0.8, false);
        else if (walkIn > 0) T.pose('TRex_Walk', (t - (st1 - 0.9)) * T.dur('TRex_Walk') / 0.9);
        else T.pose('TRex_Idle', t);
      }
      roarRing.position.set(TG ? 1.45 : T ? 2.6 : 1.7, TG ? 3.0 : T ? 3.4 : 2.1, TG ? -0.9 : T ? -1.8 : -0.6); roarRing.quaternion.copy(cam.quaternion); roarRing.userData.anim(t, roar, 5, 0.6);
      shells.update(t); sp.update(t); dust.update(t); leaves.update(t); vSmoke.update(t); lava?.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: Math.max(cf.zoom, 0.05 * bell(seg(t, roar, roar + 0.4))), dof: t > roar - 0.2 ? 0.25 : 0.7, bloom: 0.8, exposure: 1.0, vignette: 0.55, sat: 1.15, ca: 0.005 * bell(seg(t, roar, roar + 0.6)) };
    }
  };
}

/* ======================================================================
   13. 魔術帽：舞台布幕、聚光燈 → 魔杖點帽子 → 兔子抱著號碼牌蹦出來 → TA-DA!
   ====================================================================== */
function makeRabbit(n) {
  // CC0 兔子模型（拿掉手上的紅蘿蔔，改捧號碼牌）；沒有就用程式產生的
  const A = makeActor('bunny', { height: 1.15, tint: { 'Material.024': 'hide', 'Material.011': 'hide' } });
  if (A) {
    const g = new THREE.Group(); g.add(A.root);
    const card = label(String(n), { w: 512, h: 512, bg: ['#ffffff', '#f0e8ff'], border: '#6a3ad0', bw: 26, radius: 70, fg: '#2a1a6a', size: 300, width: 0.48, lit: true });
    card.position.set(0, 0.5, 0.3); g.add(card);
    return { g, head: group(g, 0, 0.8, 0), ears: [group(g), group(g)], A };
  }
  const g = new THREE.Group(), fur = mat('#fbfbff', { r: 0.7, cc: 0.1, sheen: '#ffffff' }), pink = mat('#ffb0c8', { r: 0.6 });
  mesh(sphere(0.32, 28, 20), fur, 0, 0.32, 0, g).scale.set(1, 1.1, 0.9);
  const head = group(g, 0, 0.78, 0.02);
  mesh(sphere(0.25, 28, 20), fur, 0, 0, 0, head);
  const ears = [-1, 1].map(s => { const e = group(head, s * 0.1, 0.18, -0.02); mesh(capsule(0.065, 0.34, 6, 12), fur, 0, 0.22, 0, e); mesh(capsule(0.035, 0.28, 6, 10), pink, 0, 0.22, 0.04, e); e.rotation.z = -s * 0.15; return e; });
  eyes(head, { r: 0.06, gap: 0.1, y: 0.04, z: 0.2 });
  mesh(sphere(0.04, 12, 8), pink, 0, -0.04, 0.245, head);
  for (const s of [-1, 1]) mesh(sphere(0.07, 12, 8), mat('#ffd0dc', { r: 0.6, t: 0.6 }), s * 0.15, -0.06, 0.18, head, false);
  const card = label(String(n), { w: 512, h: 512, bg: ['#ffffff', '#f0e8ff'], border: '#6a3ad0', bw: 26, radius: 70, fg: '#2a1a6a', size: 300, width: 0.5, lit: true });
  card.position.set(0, 0.42, 0.32); g.add(card);
  for (const s of [-1, 1]) mesh(sphere(0.07, 12, 8), fur, s * 0.2, 0.42, 0.33, g);
  shadowAll(g);
  return { g, head, ears };
}
/* 動物魔術：帽子裡蹦出各種動物，一樣捧著號碼牌 */
function makePerformer(kind, n) {
  const A = HATCH[kind]?.('#5ac85a');
  if (!A) return makeRabbit(n);
  const g = new THREE.Group(), body = group(g); body.add(A.root); body.scale.setScalar(1.2);
  const card = label(String(n), { w: 512, h: 512, bg: ['#ffffff', '#f0e8ff'], border: '#6a3ad0', bw: 26, radius: 70, fg: '#2a1a6a', size: 300, width: 0.48, lit: true });
  card.position.set(0, A.size.z > 0.75 ? 0.42 : 0.55, Math.max(0.42, A.size.z * 0.6 + 0.05)); g.add(card);   // 身體長的動物（乳牛、黃金鼠）牌子要再往前、往下
  return { g, head: group(g, 0, 0.8, 0), ears: [group(g), group(g)], A };
}
/* 撲克牌魔術：帽子裡飛出旋轉的大撲克牌，正面寫號碼 */
function makePlayCard(n, R) {
  const g = new THREE.Group(), c = group(g, 0, 0.5, 0);
  const suit = R.pick(['♠', '♥', '♦', '♣']), red = suit === '♥' || suit === '♦';
  const front = label(String(n), { w: 400, h: 560, bg: '#ffffff', border: red ? '#c8102e' : '#1a1a2a', bw: 16, radius: 40, fg: red ? '#c8102e' : '#1a1a2a', size: 240, width: 0.62, lit: true });
  const back = label(suit, { w: 400, h: 560, bg: ['#2a3aa8', '#1a2470'], border: '#ffffff', bw: 22, radius: 40, fg: '#ffd34d', size: 260, width: 0.62, lit: true });
  back.rotation.y = Math.PI; back.position.z = -0.004;
  [front, back].forEach(m => m.material.color.multiplyScalar(0.72));   // 靠近聚光燈時不要整張發白
  c.add(front, back);
  return { g, head: c, ears: [group(g), group(g)], card: c };
}
/* 魔術舞台：布幕、星形燈牌、羅馬柱與花瓶、前緣燈（blue＝藍色布幕）。三種演出共用（bg-3d-b6.js） */
export function magicStage(o = {}) {
  const S = new THREE.Scene();
  S.background = new THREE.Color('#07040c'); S.fog = new THREE.Fog('#0d0614', 10, 30);
  const boards = canvasTex(1024, 1024, (g, w) => { for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(25, 45%, ${18 + Math.random() * 8}%)`; g.fillRect(0, i * w / 16, w, w / 16 - 3); } g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 16; i++) g.fillRect(0, i * w / 16 + w / 16 - 3, w, 3); });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(3, 3);
  const floor = mesh(new THREE.PlaneGeometry(16, 10), mat('#ffffff', { map: boards, r: 0.25, cc: 1, ccr: 0.08 }), 0, 0, 0, S); floor.rotation.x = -Math.PI / 2;
  lights(S, { key: '#ffd9b8', keyI: 0.5, keyPos: [0, 8, 6], rim: '#8a5aff', rimI: 1.2, hemiSky: '#4a2a6a', hemiGround: '#100608', hemiI: 0.35, shadow: false });
  S.userData.envI = 0.3;
  // 布幕：很多直條圓柱排成波浪
  const curtM = o.blue ? mat('#173a8a', { r: 0.6, sheen: '#5a8aff' }) : mat('#9a0e22', { r: 0.6, sheen: '#ff4060' });
  const curtain = new THREE.InstancedMesh(cyl(0.18, 0.18, 7, 12), curtM, 120), m4 = new THREE.Matrix4();
  let ci = 0;
  for (let i = 0; i < 60; i++) { const x = -8 + i * 0.27; curtain.setMatrixAt(ci++, m4.makeTranslation(x, 3.5, -3.2 + 0.1 * Math.sin(i * 1.7))); }
  for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const x = s * (3.6 + i * 0.16), z = -2.5 + i * 0.03; curtain.setMatrixAt(ci++, m4.makeTranslation(x, 3.5, z + 0.08 * Math.sin(i * 2.1))); }
  curtain.count = ci; S.add(curtain);
  const valance = mesh(rbox(16, 1.0, 0.4, 0.15), curtM, 0, 6.6, -2.2, S);
  const fringe = mesh(rbox(16, 0.12, 0.45, 0.05), metal('#e8b84a', 0.3), 0, 6.08, -2.2, S);
  // 舞台布景：金色星形燈牌、兩側羅馬柱與花瓶、地板星星
  { const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.42 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
    const sg = new THREE.ExtrudeGeometry(star, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 }), gold = metal('#e8b84a', 0.25);
    for (const [x, y, s, r] of [[-3.3, 3.6, 0.55, 0.2], [3.3, 3.6, 0.55, -0.2], [-4.6, 2.3, 0.35, -0.3], [4.6, 2.3, 0.35, 0.3], [0, 4.5, 0.75, 0]]) { const q = mesh(sg, gold, x, y, -2.75, S); q.scale.setScalar(s); q.rotation.z = r; const n = Math.round(10 + s * 14), pts = star.getSpacedPoints(n); for (let i = 0; i < n; i++) mesh(sphere(0.035, 8, 6), glow('#ffe2a0', 2.2), pts[i].x * 0.86 * s, pts[i].y * 0.86 * s, 0.2 * s, group(S, x, y, -2.75), false); }
    for (const s of [-1, 1]) { const c = group(S, s * 3.7, 0, -1.6), st = mat('#efe6f8', { r: 0.5, cc: 0.3 }); mesh(cyl(0.34, 0.38, 0.18, 32), st, 0, 0.09, 0, c); mesh(cyl(0.24, 0.27, 1.25, 28), st, 0, 0.8, 0, c); for (let i = 0; i < 14; i++) mesh(cyl(0.022, 0.026, 1.2, 8), st, Math.cos(i / 14 * TAU) * 0.255, 0.8, Math.sin(i / 14 * TAU) * 0.255, c); mesh(cyl(0.36, 0.28, 0.16, 32), st, 0, 1.5, 0, c); mesh(lathe([[0.001, 0], [0.12, 0], [0.2, 0.16], [0.22, 0.28], [0.12, 0.42], [0.15, 0.5]], 28), gold, 0, 1.58, 0, c); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.08 + 0.016 * i; mesh(sphere(0.085, 12, 9), mat(['#ff4a7a', '#ff9ac0', '#fff0f6', '#b03aff'][i % 4], { r: 0.6, sheen: '#ffffff' }), Math.cos(a) * r, 2.28 - r * 0.7, Math.sin(a) * r, c).scale.y = 0.8; } } }
  // 舞台前緣燈
  for (let i = 0; i < 22; i++) mesh(sphere(0.06, 10, 8), glow('#ffd98a', 3), -7 + i * 0.67, 0.08, 3.2, S, false);
  return S;
}
/* 演出變化：0 兔子魔術、1 動物魔術（每次蹦出不同動物）、2 撲克牌魔術（藍色布幕，飛出旋轉的大撲克牌） */
function magic(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'magic'), last = times[k - 1], V = X.v;
  const zoo = ['tabby', 'duck', 'panda', 'alien', 'penguin', 'cow', 'bunny', 'puppy', 'kitten', 'hamster', 'redpanda'].sort(() => R() - 0.5);
  const S = magicStage({ blue: V === 2 });
  // 桌子與帽子
  const table = group(S, 0, 0, 0);
  mesh(cyl(0.65, 0.65, 0.06, 40), mat('#1a1a22', { r: 0.3, cc: 1 }), 0, 1.0, 0, table);
  mesh(cyl(0.05, 0.08, 1.0, 16), metal('#d9b04a', 0.25), 0, 0.5, 0, table);
  mesh(cyl(0.35, 0.4, 0.04, 30), metal('#d9b04a', 0.25), 0, 0.02, 0, table); mesh(new THREE.TorusGeometry(0.66, 0.025, 10, 56), metal('#e8b84a', 0.22), 0, 1.03, 0, table).rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; mesh(cyl(0.008, 0.016, 0.12, 6), metal('#e8b84a', 0.35), Math.sin(a) * 0.9, 0.48, Math.cos(a) * 0.9, table); }
  const cloth = mesh(cyl(0.72, 0.9, 0.5, 40, true), mat('#3a1a6a', { r: 0.6, sheen: '#a070ff', side: THREE.DoubleSide }), 0, 0.78, 0, table);
  const hat = group(S, 0, 1.03, 0), hatM = mat('#121216', { r: 0.35, cc: 0.6 });
  mesh(cyl(0.62, 0.62, 0.04, 48), hatM, 0, 0.02, 0, hat);
  mesh(cyl(0.38, 0.36, 0.75, 48, true), new THREE.MeshPhysicalMaterial({ color: '#121216', roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide }), 0, 0.4, 0, hat);
  mesh(cyl(0.385, 0.375, 0.12, 48, true), mat('#b0122a', { r: 0.4, side: THREE.DoubleSide }), 0, 0.12, 0, hat);
  mesh(cyl(0.36, 0.36, 0.01, 40), glow('#2a0a4a', 1), 0, 0.76, 0, hat, false);
  const hatGlow = new THREE.PointLight('#b07aff', 0, 3, 2); hatGlow.position.set(0, 1.0, 0); hat.add(hatGlow);
  // 魔杖
  const wand = group(S);
  mesh(cyl(0.025, 0.025, 0.7, 12), mat('#0c0c10', { r: 0.2, cc: 1 }), 0, 0, 0, wand);
  mesh(cyl(0.027, 0.027, 0.1, 12), mat('#ffffff', { r: 0.3 }), 0, 0.33, 0, wand);
  const tip = mesh(sphere(0.04, 12, 8), glow('#fff0c0', 4), 0, 0.39, 0, wand, false);
  // 魔術師：巫師（兔子、動物魔術）、戴高禮帽的發明家（撲克牌魔術），站在桌子後面揮魔杖
  const MG = makeActor(V === 2 ? 'inventor' : 'wizard', { height: V === 2 ? 2.0 : 2.12 });
  if (MG) { MG.root.position.set(1.72, 0, -0.55); MG.root.rotation.y = -0.6; S.add(MG.root); wand.scale.setScalar(0.85); hold({ A: MG, root: MG.root }, 'R', wand); wand.position.set(0, 0.24, 0); const ml = new THREE.PointLight('#ffe6cc', 5, 5, 1.4); ml.position.set(1.3, 2.6, 0.9); S.add(ml); }
  // 聚光燈與光柱
  const spotC = spot(S, '#fff1d8', 30, [0, 6.5, 3], [0, 1, 0], 0.32, { pen: 0.5, shadow: true, dist: 14 });
  const bc = beamCone('#ffeccc', 0.2, 1.8, 6.4, 0.4); bc.position.set(0, 3.3, 1.5); bc.rotation.x = -0.43; S.add(bc);
  const sideBeams = [-1, 1].map(s => { const b = beamCone(s < 0 ? '#ff6ad0' : '#6ab0ff', 0.15, 1.4, 7, 0.35); b.position.set(s * 4.5, 3.6, 1); S.add(b); return b; });
  // 兔子站位（左右台座）
  const slots = nums.map((n, i) => (i % 2 ? 0.98 : -1.05) * (1 + Math.floor(i / 2) * 0.9));
  const rabbits = nums.map((n, i) => { const r = V === 1 ? makePerformer(zoo[i % zoo.length], n) : V === 2 ? makePlayCard(n, R) : makeRabbit(n); S.add(r.g); const ped = mesh(cyl(0.32, 0.36, 0.35, 32), mat('#2a1a4a', { r: 0.3, cc: 1 }), slots[i], 0.175, 0.7, S); mesh(new THREE.TorusGeometry(0.33, 0.02, 8, 32), metal('#e8b84a', 0.25), slots[i], 0.35, 0.7, S).rotation.x = Math.PI / 2; return { ...r, x: slots[i], T0: times[i] }; });
  const smoke = new Particles(1200, { shape: 'smoke', add: false, drag: 1.6, grow: 2.6, opacity: 0.3, gravity: [0, 0.5, 0] });
  const sp = new Particles(2400, { shape: 'star', gravity: [0, -1.5, 0], drag: 1.2 });
  rabbits.forEach(r => {
    smoke.burst({ t: r.T0 - 0.05, n: 110, at: [0, 1.75, -0.15], r: 0.35, dir: [0, 0.3, -0.5], cone: 1.5, speed: [0.8, 2.4], life: [0.6, 1.15], size: [0.22, 0.45], colors: ['#a88aff', '#ff8ad0', '#c8b0ff'], k: 1, R });
    sp.burst({ t: r.T0, n: 160, at: [0, 1.9, 0], r: 0.25, speed: [1.5, 4], life: [0.6, 1.3], size: [0.04, 0.1], colors: ['#ffe27a', '#ff8ad8', '#8ad8ff', '#ffffff'], k: 3, R });
    for (let j = 0; j < 40; j++) { const u = j / 40, a = u * 9; sp.add([0.55 + Math.cos(a) * 0.2 * (1 - u), 2.6 - u * 0.75, Math.sin(a) * 0.2 * (1 - u)], [0, -0.2, 0], r.T0 - 0.95 + u * 0.55, 0.6, 0.07, '#fff1b0', 3); }
  });
  const conf = new Confetti(500);
  conf.burst({ t: last + 0.7, n: 250, at: [-4, 6, 1], dir: [0.6, -0.3, 0.3], cone: 0.7, speed: [3, 7], R });
  conf.burst({ t: last + 0.7, n: 250, at: [4, 6, 1], dir: [-0.6, -0.3, 0.3], cone: 0.7, speed: [3, 7], R });
  smoke.done(); sp.done(); conf.done(); S.add(smoke.points, sp.points, conf.mesh);
  const tada = label('TA-DA!', { w: 1024, h: 300, fg: '#fff3c0', stroke: '#6a1ad0', sw: 26, glow: '#d070ff', width: 3.2, emit: 1.2 }); S.add(tada);
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.2);
  shot(keys, 0, 2.2, [0, 3.2, 10], [0, 2.4, -2], [0, 2.0, 6.2], [0, 1.4, 0], 40, 38, 'out');
  const f0 = times[0] - L;
  if (f0 - 2.2 > 0.6) shot(keys, 2.2, f0, [1.8, 1.5, 2.4], [0, 1.3, 0], [1.4, 1.7, 2.0], [0, 1.4, 0], 36, 34);
  rabbits.forEach((r, i) => {
    const T0 = r.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.6;
    shot(keys, T0 - L, T0 - 0.1, [-1.2, 2.0, 2.5], [0.2, 1.6, 0], [-0.8, 1.8, 2.2], [0.1, 1.5, 0], 38, 36);
    shot(keys, T0 - 0.1, nx, [0, 1.95, 4.1], [0, 2.02, 0], [r.x * 0.5, 1.5, 3.9], [r.x * 0.6, 1.05, 0.5], 38, 38, 'inOut');
  });
  shot(keys, last + 0.6, dur + 0.5, [0, 2.2, 6.8], [0, 1.4, 0], [0, 2.0, 7.6], [0, 1.6, 0], 42, 44);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.03 });
      // 魔杖：每次開獎前畫圈再點帽緣
      let wi = times.findIndex(h => t < h + 0.2); if (wi < 0) wi = k - 1;
      const T0 = times[wi], u = seg(t, T0 - 0.95, T0 - 0.4), tap = bell(seg(t, T0 - 0.5, T0 - 0.3));
      const a = u * TAU * 1.5;
      if (MG) {
        // 每次開獎前 1.35 秒開始施法，T0-0.4 秒魔杖指向帽子；最後謝幕
        const c = smooth(seg(t, T0 - 1.4, T0 - 1.15)) * (1 - smooth(seg(t, T0 + 0.5, T0 + 0.85))), e2 = smooth(seg(t, last + 0.65, last + 0.95)), gr = 1 - smooth(seg(t, 1.6, 2.0));
        MG.blend([['Idle', t, (1 - c) * (1 - e2) * (1 - gr)], [V === 2 ? 'Present' : 'Proud', t, gr * (1 - c), V !== 2], ['Cast', t - T0 + 1.35, c * (1 - e2), false], [V === 2 ? 'Bow' : 'Cheer', t - last - 0.75, e2, V !== 2]]);
      } else wand.position.set(0.55 + Math.cos(a) * 0.2 * (1 - u), 2.6 - u * 0.75 - tap * 0.15, Math.sin(a) * 0.2 * (1 - u));
      if (!MG) wand.rotation.set(0.2, 0, 0.6 + tap * 0.4);
      wand.visible = !!MG || (t > 1.0 && t < last + 0.3);
      tip.material.color.setRGB(1, 0.94, 0.75).multiplyScalar(2 + 4 * tap);
      const sh = bell(seg(t, T0 - 0.45, T0 + 0.05));
      hat.rotation.set(Math.sin(t * 40) * 0.05 * sh, 0, Math.cos(t * 33) * 0.06 * sh);
      hat.position.y = 1.03 + 0.04 * Math.abs(Math.sin(t * 30)) * sh;
      hatGlow.intensity = 8 * Math.max(0, ...times.map(h => bell(seg(t, h - 0.5, h + 0.5))));
      rabbits.forEach(r => {
        const T0 = r.T0, on = t >= T0 - 0.02;
        r.g.visible = on; if (!on) return;
        const up = seg(t, T0, T0 + 0.45), hop = seg(t, T0 + 0.75, T0 + 1.3);
        const hx = lerp(0, r.x, ease.inOut(hop)), hz = lerp(0, 0.7, ease.inOut(hop));
        const hy = hop > 0 ? lerp(1.85, 0.35, hop) + bell(hop) * 0.9 : lerp(1.1, 1.85, ease.outBack(up, 1.8)) + 0.35 * bell(up);
        r.g.position.set(hx, hy, hz);
        const sq = bell(seg(t, T0 + 1.3, T0 + 1.5));
        r.g.scale.set(1 + sq * 0.15, 1 - sq * 0.2, 1 + sq * 0.15);
        r.ears.forEach((e, j) => { e.rotation.z = (j ? -1 : 1) * (0.15 + 0.25 * bell(seg(t, T0 + 0.1, T0 + 0.5)) + 0.05 * Math.sin(t * 5 + j)); });
        r.head.rotation.y = 0.2 * Math.sin(t * 1.5 + r.x);
        if (r.card) {
          // 撲克牌：飛出時快速旋轉、落定後緩緩翻回正面，不壓扁
          r.g.scale.setScalar(1);
          r.card.rotation.set(0.15 * Math.sin(t * 2 + r.x), (1 - ease.out(seg(t, T0, T0 + 1.6))) * TAU * 3, (1 - ease.out(seg(t, T0, T0 + 1.3))) * 0.6);
        }
        if (r.A) {
          const A = r.A;
          if (up < 1) A.pose(clipOf(A, 'Jump'), up * A.dur(clipOf(A, 'Jump')), false);
          else if (hop > 0 && hop < 1) A.pose(clipOf(A, 'Jump_Idle', 'Jump', 'Walk'), t - T0);
          else if (hop >= 1 && t < T0 + 2.6) A.pose(clipOf(A, 'Yes', 'Idle'), t - (T0 + 1.3));
          else if (t > last + 0.7) A.pose(clipOf(A, 'Wave', 'Dance', 'Yes', 'Jump'), t - (last + 0.7));   // 乳牛不會揮手，改成開心地跳
          else A.pose(clipOf(A, 'Idle'), t);
        }
      });
      sideBeams.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (0.3 + 0.25 * Math.sin(t * 0.8 + i)); });
      spotC.intensity = 20 + 10 * Math.max(0, ...times.map(h => bell(seg(t, h, h + 0.8))));
      const tu = ease.outBack(seg(t, last + 0.7, last + 1.1), 2.4);
      tada.visible = t > last + 0.7; tada.position.set(0, 2.85, 0.5); tada.scale.setScalar(Math.max(0.01, tu)); tada.quaternion.copy(cam.quaternion);
      smoke.update(t); sp.update(t); conf.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 1.0, exposure: 1.05, vignette: 0.75, sat: 1.1 };
    }
  };
}

/* ======================================================================
   14. 抓娃娃機：粉紅機台 → 爪子移動、下降、夾起號碼球 → 送到出口掉下 → 出貨口彈出
   ====================================================================== */
/* 演出變化：0 粉紅機台、1 海洋藍機台（娃娃堆裡有小魚）、2 大獎娃娃（金色機台，夾到的是抱著號碼球的動物娃娃） */
export const CLAWP = [
    { bg: '#14081e', main: '#ff5fa8', white: '#fff4fb', side: '#ffd0ec', b0: '#ffb8e0', b1: '#8a5aff', neon: [1, 0.48, 0.82], sign: 'CLAW  ★  CATCH', signBg: '#2a0a3a', plush: ['#ff8ac0', '#8ad8ff', '#ffe27a', '#b48aff', '#8af0b0'] },
    { bg: '#06142a', main: '#2a9cff', white: '#eef8ff', side: '#cfeaff', b0: '#9ae6ff', b1: '#2a4aff', neon: [0.35, 0.85, 1], sign: 'CLAW  ✦  OCEAN', signBg: '#06203a', plush: ['#5ac8ff', '#2a7aff', '#8af0f0', '#ffffff', '#4ae0c0'] },
    { bg: '#1c1004', main: '#ffb21a', white: '#fff8e8', side: '#ffe8b0', b0: '#ffe08a', b1: '#ff6a2a', neon: [1, 0.78, 0.3], sign: 'JACKPOT  ★  DOLL', signBg: '#3a1e04', plush: ['#ff8a5a', '#ffe27a', '#ffb0c8', '#ffd0a0', '#c8a0ff'] }];
/* 抓娃娃機的機台（寬 2.4、深 1.6、內部地板 y＝0.9、頂 3.2，出口在左前角）。演出 0、2 共用（bg-3d-b10.js） */
export function clawMachine(S, P) {
  // 機台：寬 2.4、深 1.6，內部地板 y=0.9
  const Wd = 2.4, D = 1.6, FY = 0.9, TOP = 3.2;
  const pinkM = mat(P.main, { r: 0.3, cc: 1 }), whiteM = mat(P.white, { r: 0.35, cc: 0.8 }), chrome = metal('#e8eef8', 0.15);
  const box = group(S);
  mesh(rbox(Wd + 0.3, FY, D + 0.3, 0.08), pinkM, 0, FY / 2, 0, box);
  mesh(rbox(Wd + 0.3, 0.5, D + 0.3, 0.08), pinkM, 0, TOP + 0.25, 0, box);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(rbox(0.12, TOP - FY, 0.12, 0.04), chrome, x * (Wd / 2 + 0.09), (TOP + FY) / 2, z * (D / 2 + 0.09), box);
  const back = mesh(new THREE.PlaneGeometry(Wd, TOP - FY), mat('#ffffff', { map: canvasTex(512, 512, (g, w) => { const gr = g.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, P.b0); gr.addColorStop(1, P.b1); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 10 + Math.random() * 30, 0, 7); g.fill(); } }), r: 0.6 }), 0, (TOP + FY) / 2, -D / 2, box, false);
  mesh(new THREE.PlaneGeometry(D, TOP - FY), mat(P.side, { r: 0.6 }), -Wd / 2, (TOP + FY) / 2, 0, box, false).rotation.y = Math.PI / 2;
  mesh(new THREE.PlaneGeometry(D, TOP - FY), mat(P.side, { r: 0.6 }), Wd / 2, (TOP + FY) / 2, 0, box, false).rotation.y = -Math.PI / 2;
  const glass = mesh(new THREE.PlaneGeometry(Wd, TOP - FY), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.08, clearcoat: 1, envMapIntensity: 1.5, depthWrite: false }), 0, (TOP + FY) / 2, D / 2, box, false);
  glass.renderOrder = 8;
  const sign = label(P.sign, { w: 1024, h: 200, bg: P.signBg, border: P.main, bw: 14, fg: '#fff1fb', glow: P.main, width: Wd + 0.2, emit: 1.4, radius: 40 });
  sign.position.set(0, TOP + 0.25, D / 2 + 0.16); S.add(sign);
  // 霓虹燈條
  const neon = [];
  for (const [x, y, w, h] of [[0, TOP + 0.02, Wd + 0.3, 0.05], [0, FY - 0.02, Wd + 0.3, 0.05]]) neon.push(mesh(rbox(w, h, 0.05, 0.02), glow('#ff7ad0', 2.5), x, y, D / 2 + 0.16, S, false));
  // 出口（左前角）
  const chute = V3(-Wd / 2 + 0.35, FY, D / 2 - 0.35);
  mesh(cyl(0.3, 0.3, 0.4, 32, true), mat('#ffffff', { r: 0.2, t: 0.35, side: THREE.DoubleSide }), chute.x, FY + 0.2, chute.z, S, false);
  mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 32), chrome, chute.x, FY + 0.4, chute.z, S).rotation.x = Math.PI / 2;
  // 出貨口
  const door = V3(-Wd / 2 + 0.35, 0.35, D / 2 + 0.16);
  mesh(rbox(0.7, 0.5, 0.1, 0.05), mat('#1a0a20', { r: 0.4 }), door.x, door.y, door.z, S);
  const flap = mesh(new THREE.PlaneGeometry(0.62, 0.42), mat('#ffffff', { r: 0.1, t: 0.4, side: THREE.DoubleSide }), door.x, door.y, door.z + 0.06, S, false);
  // 搖桿與按鈕
  const panel = mesh(rbox(1.0, 0.12, 0.45, 0.04), whiteM, 0.5, FY - 0.02, D / 2 + 0.3, S); panel.rotation.x = 0.25;
  const stick = group(S, 0.3, FY + 0.05, D / 2 + 0.32); mesh(cyl(0.025, 0.025, 0.25, 10), chrome, 0, 0.12, 0, stick); mesh(sphere(0.07, 16, 12), mat('#ff3a5a', { r: 0.2, cc: 1 }), 0, 0.26, 0, stick);
  const btn = mesh(cyl(0.08, 0.08, 0.06, 20), mat('#3ad0ff', { r: 0.2, cc: 1, e: '#1a80ff', ei: 0.5 }), 0.75, FY + 0.06, D / 2 + 0.32, S);
  return { Wd, D, FY, TOP, whiteM, chrome, neon, chute, door, flap, stick, btn, sign, box };
}
/* 爪子：滑軌、台車、鋼索、三爪 */
export function clawCrane(S, D = 1.6, Wd = 2.4, TOP = 3.2) {
  const chrome = metal('#e8eef8', 0.15);
  // 爪子：滑軌＋台車＋鋼索＋三爪
  const railY = TOP - 0.08;
  for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) mesh(rbox(Wd, 0.05, 0.05, 0.02), chrome, 0, railY, z, S);
  const bridge = group(S, 0, railY, 0); mesh(rbox(0.08, 0.06, D - 0.2, 0.02), chrome, 0, 0, 0, bridge);
  const cart = group(bridge); mesh(rbox(0.22, 0.12, 0.22, 0.04), mat('#ffd04a', { r: 0.3, cc: 1 }), 0, -0.05, 0, cart);
  const cable = mesh(cyl(0.008, 0.008, 1, 6), chrome, 0, -0.5, 0, cart);
  const head = group(cart); mesh(cyl(0.08, 0.1, 0.12, 20), chrome, 0, 0, 0, head); mesh(sphere(0.06, 14, 10), mat('#ff5fa8', { r: 0.2, cc: 1 }), 0, 0.06, 0, head);
  // 彎爪：沿著號碼球（半徑 0.16）外側彎下去，爪尖勾在球的下半部，合起來也不會插進球裡
  const pc = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.085, -0.05, 0), V3(0.125, -0.15, 0), V3(0.118, -0.25, 0), V3(0.08, -0.33, 0), V3(0.045, -0.365, 0)]), prongG = new Tube(20, 10).update((u, v) => pc.getPoint(u, v), u => lerp(0.02, 0.011, u), V3(0, 0, 1)).geometry;
  const prongs = [0, 1, 2].map(i => { const a = i * TAU / 3, p = group(head, Math.cos(a) * 0.07, -0.05, Math.sin(a) * 0.07); p.rotation.y = -a; mesh(prongG, chrome, 0, 0, 0, p); mesh(sphere(0.022, 12, 8), chrome, 0, 0, 0, p); mesh(sphere(0.02, 10, 8), mat('#ff5fa8', { r: 0.3, cc: 1 }), 0.045, -0.365, 0, p); return p; });
  return { railY, bridge, cart, cable, head, prongs };
}
function claw(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'claw'), last = times[k - 1], V = X.v;
  const P = CLAWP[V];
  const S = new THREE.Scene();
  S.background = new THREE.Color(P.bg); S.fog = new THREE.Fog(P.bg, 10, 30);
  ground(S, '#2a1a3a', { rough: 0.3, cc: 1 });
  lights(S, { key: '#ffe6f6', keyI: 1.6, keyPos: [2, 8, 6], rim: '#7ad8ff', rimI: 1.2, hemiSky: '#ffc8ec', hemiGround: '#1a0a20', hemiI: 0.6, size: 4 });
  S.userData.envI = 0.55;
  arcade(S, P.plush.concat(P.main), P.main);
  const { Wd, D, FY, TOP, whiteM, chrome, neon, chute, door, flap, stick, btn } = clawMachine(S, P);
  // 娃娃堆：絨毛小熊。先隨機撒，再互相推開、避開牆面、出口與上層的號碼球，所以不會疊穿
  const NB = 34, BR = 0.165, homeOf = i => V3((i - (k - 1) / 2) * Math.min(0.45, 1.6 / k) + 0.35, FY + 0.42, i % 2 ? -0.25 : 0.1);
  const bears = Array.from({ length: NB }, (_, i) => V3(R.range(-Wd / 2 + 0.75, Wd / 2 - 0.2), FY + 0.17 + (i > 19 ? 0.26 : 0), R.range(-D / 2 + 0.2, D / 2 - 0.2))), fixed = nums.map((_, i) => homeOf(i)), dv = V3();
  for (let it = 0; it < 90; it++) bears.forEach((p, i) => {
    const push = (q2, min, half) => { dv.subVectors(p, q2); const d = dv.length() || 1e-3; if (d < min) { dv.multiplyScalar((min - d) / d * half); p.add(dv); if (half < 1) q2.sub(dv); } };
    for (let j = i + 1; j < NB; j++) push(bears[j], BR * 1.9, 0.5);
    fixed.forEach(f => push(f, 0.16 + BR, 1));
    p.y = clamp(p.y - 0.004, FY + 0.2, FY + 0.5); p.x = clamp(p.x, -Wd / 2 + (p.z > 0.05 ? 0.86 : 0.2), Wd / 2 - 0.19); p.z = clamp(p.z, -D / 2 + 0.18, D / 2 - 0.18);
  });
  const pile = new THREE.InstancedMesh(bearGeo(), plushMat(), NB), bearQ = new THREE.Quaternion(); pile.castShadow = pile.receiveShadow = true;
  bears.forEach((p, i) => { pile.setMatrixAt(i, new THREE.Matrix4().compose(p, bearQ.setFromEuler(new THREE.Euler(R.range(-0.5, 0.2), R.range(-0.8, 0.8), R.range(-0.4, 0.4))), V3(0.9, 0.9, 0.9))); pile.setColorAt(i, V ? new THREE.Color(R.pick(P.plush)) : new THREE.Color().setHSL(R(), 0.6, 0.68)); });
  S.add(pile);
  // 目標號碼球（在堆上）
  const dollKinds = ['panda', 'duck', 'tabby', 'penguin', 'bunny'].sort(() => R() - 0.5), dolls = [];
  const mystery = ballTex('?', P.main, 512);
  const targets = nums.map((n, i) => {
    const x = (i - (k - 1) / 2) * Math.min(0.45, 1.6 / k) + 0.35, z = (i % 2 ? -0.25 : 0.1);
    let b = ball(n, 0.16), num = b;
    const A = V === 2 ? HATCH[dollKinds[i % 5]]?.() : null;
    if (A) { const g = new THREE.Group(); A.root.scale.setScalar(0.36); A.root.position.y = -0.2; g.add(A.root); const bb = ball(n, 0.12); bb.position.set(0, -0.02, 0.14); g.add(bb); b = g; num = bb; }
    // 在娃娃堆裡、被夾著的時候都是「？」球，掉進機台裡面看不到時才換成號碼
    const real = num.material.map; num.material.map = mystery;
    dolls.push(A);
    b.position.set(x, FY + 0.42, z); S.add(b); return { b, num, real, x, z, T0: times[i], home: V3(x, FY + 0.42, z) };
  });
  S.userData.tex = [mystery, ...targets.map(o => o.real)];
  // 海洋機台：娃娃堆裡躺著幾隻小魚
  const fishes = V === 1 ? [0, 1, 2, 3].map(i => { const A = makeActor('clownfish', { length: 0.36 }); if (!A) return null; A.root.position.set(R.range(-0.6, 1.0), FY + 0.62, R.range(-0.62, -0.5)); A.root.rotation.y = R() * TAU; S.add(A.root); return A; }).filter(Boolean) : [];
  const { railY, bridge, cart, cable, head, prongs } = clawCrane(S);
  const sp = new Particles(800, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  targets.forEach(o => sp.burst({ t: o.T0, n: 100, at: [door.x, door.y + 0.1, door.z + 0.4], r: 0.2, dir: [0.3, 1, 1], cone: 0.9, speed: [1.5, 3.5], life: [0.5, 1.2], size: [0.025, 0.06], colors: ['#ffe27a', '#ff8ad8', '#ffffff'], k: 3, R }));
  const conf = new Confetti(400); conf.burst({ t: last + 0.7, n: 400, at: [0, 3.9, 1.0], dir: [0, 1, 0.4], cone: 0.9, speed: [3, 6], R });
  sp.done(); conf.done(); S.add(sp.points, conf.mesh);
  // 展示架：出貨後號碼球排在機台前的托盤上
  const trayY = 0.72, trayZ = D / 2 + 0.75;
  mesh(rbox(2.2, 0.06, 0.5, 0.03), whiteM, 0.4, trayY - 0.05, trayZ, S);
  const trayX = i => 0.4 + (i - (k - 1) / 2) * Math.min(0.5, 2 / k);
  // 每次抓取的時間表
  const Wn = k > 1 ? Math.min(2.05, times[1] - times[0] - 0.05) : 2.05, q = Wn / 2.05;
  const plan = targets.map(o => { const T0 = o.T0; return { o, a: T0 - 2.05 * q, mv: T0 - 1.65 * q, dn: T0 - 1.35 * q, grab: T0 - 1.2 * q, upE: T0 - 0.85 * q, back: T0 - 0.45 * q, rel: T0 - 0.3 * q, T0 }; });
  const clawAt = t => {
    let st = { x: 0.8, z: 0, drop: 0, close: 0, hold: null };
    for (const p of plan) {
      if (t < p.a) break;
      const tx = p.o.x, tz = p.o.z;
      if (t < p.mv) { const u = ease.inOut(seg(t, p.a, p.mv)); st = { x: lerp(st.x, tx, u), z: lerp(st.z, tz, u), drop: 0, close: 0 }; }
      else if (t < p.dn) st = { x: tx, z: tz, drop: ease.inOut(seg(t, p.mv, p.dn)), close: 0 };
      else if (t < p.grab) st = { x: tx, z: tz, drop: 1, close: seg(t, p.dn, p.grab) };
      else if (t < p.upE) st = { x: tx, z: tz, drop: 1 - ease.inOut(seg(t, p.grab, p.upE)), close: 1, hold: p.o };
      else if (t < p.back) { const u = ease.inOut(seg(t, p.upE, p.back)); st = { x: lerp(tx, chute.x, u), z: lerp(tz, chute.z, u), drop: 0, close: 1, hold: p.o }; }
      else if (t < p.rel) st = { x: chute.x, z: chute.z, drop: 0, close: 1 - seg(t, p.back + 0.05, p.rel), hold: p.o };
      else { const u = ease.inOut(seg(t, p.rel + 0.2, p.rel + 0.8)); st = { x: lerp(chute.x, 0.8, u), z: lerp(chute.z, 0, u), drop: 0, close: 0 }; }
    }
    return st;
  };
  const cam = cam0(), keys = [];
  shot(keys, 0, 1.8, [0.4, 2.2, 6.5], [0.2, 1.9, 0], [0.3, 2.0, 4.6], [0.1, 1.9, 0], 40, 40, 'out');
  plan.forEach((p, i) => {
    const nx = i < k - 1 ? plan[i + 1].a : last + 0.6;
    shot(keys, p.a, p.grab, [p.o.x + 0.9, TOP - 0.2, 1.4], [p.o.x, FY + 0.5, p.o.z], [p.o.x + 0.6, 2.2, 1.3], [p.o.x, FY + 0.4, p.o.z], 40, 36);
    shot(keys, p.grab, p.upE, [p.o.x + 0.3, FY + 0.8, 2.0], [p.o.x, FY + 0.9, p.o.z], [p.o.x + 0.4, FY + 1.25, 2.35], [p.o.x, FY + 1.42, p.o.z], 42, 42, 'inOut'); keys.push({ t: p.rel + 0.08, p: [chute.x + 0.9, FY + 1.15, 2.4], l: [chute.x, FY + 1.1, chute.z], fov: 42, e: 'inOut' });
    // 先看出貨口，球彈出來後鏡頭跟著球到托盤上，停在號碼正前方慢慢推近
    shot(keys, p.rel + 0.08, p.T0 + 0.06, [door.x + 0.9, 0.8, door.z + 1.9], [door.x + 0.15, 0.55, door.z + 0.3], [door.x + 0.85, 0.85, door.z + 1.85], [door.x + 0.2, 0.62, door.z + 0.35], 38, 38, 'lin');
    keys.push({ t: Math.min(p.T0 + 0.5, nx - 0.1), p: [trayX(i) + 0.12, trayY + 0.42, trayZ + 1.75], l: [trayX(i), trayY + 0.16, trayZ], fov: 36, e: 'inOut' }, { t: nx, p: [trayX(i) + 0.04, trayY + 0.36, trayZ + 1.45], l: [trayX(i), trayY + 0.17, trayZ], fov: 35, e: 'lin' });
  });
  shot(keys, last + 0.6, dur + 0.5, [0.9, 1.7, 4.9], [0.2, 1.25, 0.4], [0.4, 1.9, 5.6], [0.15, 1.5, 0.4], 42, 44);
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.02 });
      const st = clawAt(t), len = 0.25 + st.drop * (railY - FY - 0.99);
      bridge.position.x = st.x; cart.position.z = st.z;
      cable.scale.y = len; cable.position.y = -len / 2;
      head.position.y = -len - 0.05; head.rotation.y = 0.15 * Math.sin(t * 2);
      prongs.forEach(p => { p.rotation.z = lerp(0.5, 0.02, st.close); });
      stick.rotation.set(0.25 * Math.sin(t * 7) * (st.drop === 0 && st.close === 0 ? 1 : 0.2), 0, 0.25 * Math.cos(t * 5));
      btn.position.y = FY + 0.06 - 0.03 * Math.max(0, ...plan.map(p => bell(seg(t, p.mv - 0.1, p.mv + 0.15))));
      targets.forEach((o, i) => {
        const p = plan[i], want = t >= p.T0 - 0.06 ? o.real : mystery;
        if (o.num.material.map !== want) o.num.material.map = want;
        o.b.scale.setScalar(1);
        if (t < p.grab) o.b.position.copy(o.home);
        else if (st.hold === o) { o.b.position.set(st.x, railY - len - 0.05 - 0.27, st.z); o.b.rotation.y = t * 0.5; }
        else if (t < p.T0) { const u = seg(t, p.rel, p.T0); o.b.position.set(chute.x, lerp(FY + 0.3, door.y, ease.inQuad(u)), lerp(chute.z, door.z, u)); }
        else { const u = seg(t, p.T0, p.T0 + 0.55); const P = V3(lerp(door.x, trayX(i), ease.inOut(u)), trayY + 0.16 + bell(u) * 0.9 + (u < 1 ? 0 : 0.02 * Math.sin(t * 3 + i)), lerp(door.z + 0.25, trayZ, u)); P.y += 0.05 * u; o.b.position.copy(P); o.b.scale.setScalar(lerp(1, dolls[i] ? 1.12 : 1.28, u)); o.b.rotation.y = (1 - u) * 10 + 0.1 * Math.sin(t * 1.6 + i) + yawTo(cam, P) * 0.8 * u; }
      });
      flap.rotation.x = -1.0 * Math.max(0, ...plan.map(p => bell(seg(t, p.T0 - 0.05, p.T0 + 0.35))));
      neon.forEach((n, i) => n.material.color.setRGB(...P.neon).multiplyScalar(2 + Math.sin(t * 6 + i * 2)));
      dolls.forEach((d, i) => { if (d) d.pose(t > plan[i].T0 + 0.55 ? 'Yes' : 'Idle', t + i); });
      fishes.forEach((A, i) => A.pose(clipOf(A, 'Hover'), t * 0.6 + i));
      sp.update(t); conf.update(t);
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.9, exposure: 1.0, vignette: 0.65, sat: 1.1 };
    }
  };
}

/* ======================================================================
   15. 貓咪推杯子（舊版備用；新版「廚房搗蛋鬼」在 bg-3d-b2.js）：廚房流理台 → 橘貓一個個把杯子推下桌（慢動作）→ 碎裂、號碼球彈出 → 回頭喵一聲
   ====================================================================== */
const PUSHER = { kitty: 1.2, panda: 0.95, grex: 0.95 };
function makeCat(kind = 'kitty') {
  // CC0 模型（面向 +x）；沒有就用程式產生的貓
  const A = makeActor(kind, { height: PUSHER[kind] || 0.85, yaw: Math.PI / 2 });
  if (A) {
    const g = new THREE.Group(); g.add(A.root);
    const head = group(g, 0.3, 0.9, 0), legs = [0, 1, 2, 3].map(() => group(g)), segs = [0, 1, 2, 3, 4, 5].map(() => group(g));
    return { g, head, legs, segs, paw: legs[0], A };
  }
  const g = new THREE.Group();
  const orange = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#f2994a'; c.fillRect(0, 0, w, h); c.fillStyle = '#d06a20'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(i * w / 14 + 10, h / 2, 8, h * 0.45, 0, 0, 7); c.fill(); } });
  const fur = mat('#ffffff', { map: orange, r: 0.75, sheen: '#ffd8a8' }), cream = mat('#fff1dc', { r: 0.8, sheen: '#fff' }), pinkM = mat('#ff9ab0', { r: 0.6 });
  const body = mesh(sphere(0.42, 32, 24), fur, 0, 0.45, 0, g); body.scale.set(1.35, 0.9, 0.85);
  mesh(sphere(0.3, 24, 16), cream, 0.25, 0.38, 0, g).scale.set(1, 0.9, 0.85);
  const head = group(g, 0.55, 0.85, 0);
  mesh(sphere(0.32, 32, 24), fur, 0, 0, 0, head).scale.set(1, 0.92, 1.05);
  mesh(sphere(0.16, 20, 14), cream, 0.2, -0.09, 0, head).scale.set(0.8, 0.7, 1.2);
  mesh(sphere(0.035, 10, 8), pinkM, 0.3, -0.03, 0, head);
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.12, 0.22, 4), fur, -0.02, 0.27, s * 0.16, head); e.rotation.set(s * 0.25, 0, -0.1); mesh(new THREE.ConeGeometry(0.07, 0.14, 4), pinkM, 0.02, 0.26, s * 0.16, head).rotation.set(s * 0.25, 0, -0.1); }
  const ey = group(head, 0.22, 0.06, 0); ey.rotation.y = Math.PI / 2; eyes(ey, { r: 0.075, gap: 0.12, z: 0.03 });
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const w = mesh(cyl(0.004, 0.004, 0.35, 4), mat('#ffffff'), 0.28, -0.08 + j * 0.03, s * 0.15, head, false); w.rotation.set(Math.PI / 2 + s * (0.2 - j * 0.15), 0, 0); }
  const legs = [[0.32, 0.12], [0.32, -0.12], [-0.32, 0.12], [-0.32, -0.12]].map(([x, z]) => { const l = group(g, x, 0.32, z); mesh(capsule(0.08, 0.2, 6, 10), fur, 0, -0.14, 0, l); mesh(sphere(0.09, 14, 10), cream, 0.03, -0.3, 0, l); return l; });
  const tail = group(g, -0.55, 0.55, 0); const segs = [];
  let parent = tail; for (let i = 0; i < 6; i++) { const s = group(parent, i ? 0.13 : 0, i ? 0.02 : 0, 0); mesh(sphere(0.075 - i * 0.004, 12, 8), fur, 0, 0, 0, s); segs.push(s); parent = s; }
  shadowAll(g);
  return { g, head, legs, segs, paw: legs[0] };
}
/* 布景：廚房（三種演出共用）。檯面 y＝CY、前緣 z＝CZ */
export function kitchenStage() {
  const S = new THREE.Scene();
  S.background = new THREE.Color('#f4e6d4');
  const floorTex = canvasTex(512, 512, (g, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#e8e0d4' : '#3a3e4a'; g.fillRect(i * w / 8, j * w / 8, w / 8, w / 8); } });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(5, 5);
  const fl = mesh(new THREE.PlaneGeometry(20, 20), mat('#ffffff', { map: floorTex, r: 0.2, cc: 1, ccr: 0.1 }), 0, 0, 0, S); fl.rotation.x = -Math.PI / 2;
  lights(S, { key: '#fff1d8', keyI: 2.4, keyPos: [-4, 7, 5], rim: '#ffd8a8', rimI: 1.0, hemiSky: '#fff1e0', hemiGround: '#8a7060', hemiI: 0.7, size: 5 });
  // 流理台：檯面 y=1.0，前緣 z=0.4
  const CY = 1.0, CZ = 0.4;
  const wood = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#d8b48a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,80,40,${Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.lineTo(w, y + Math.random() * 10 - 5); g.stroke(); } });
  mesh(rbox(7, 0.08, 1.2, 0.03), mat('#ffffff', { map: wood, r: 0.3, cc: 0.8 }), 0, CY - 0.04, CZ - 0.6, S);
  const cab = mat('#5a8a9a', { r: 0.4, cc: 0.6 });
  mesh(rbox(7, CY - 0.1, 1.1, 0.03), cab, 0, (CY - 0.1) / 2, CZ - 0.62, S);
  for (let i = 0; i < 7; i++) { mesh(rbox(0.92, CY - 0.3, 0.02, 0.01), mat('#6a9aaa', { r: 0.35, cc: 0.8 }), -3 + i, (CY - 0.1) / 2 + 0.02, CZ - 0.06, S); mesh(cyl(0.015, 0.015, 0.18, 8), metal('#d0d4da'), -3 + i + 0.33, CY - 0.32, CZ - 0.02, S).rotation.x = Math.PI / 2; }
  // 牆、磁磚、窗
  const tiles = canvasTex(512, 512, (g, w) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); g.strokeStyle = '#c8d4dc'; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / 8); g.lineTo(w, i * w / 8); g.stroke(); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(4, 1.2);
  mesh(new THREE.PlaneGeometry(10, 1.6), mat('#ffffff', { map: tiles, r: 0.15, cc: 1 }), 0, CY + 0.8, -0.8, S, false);
  mesh(new THREE.PlaneGeometry(10, 3), mat('#ffe8c8', { r: 0.9 }), 0, CY + 3.1, -0.8, S, false);
  const win = group(S, 1.2, CY + 2.0, -0.78);
  mesh(new THREE.PlaneGeometry(1.8, 1.3), glow('#dff2ff', 1.6), 0, 0, 0, win, false);
  for (const [x, y, w, h] of [[0, 0.68, 1.9, 0.08], [0, -0.68, 1.9, 0.08], [0.93, 0, 0.08, 1.44], [-0.93, 0, 0.08, 1.44], [0, 0, 0.05, 1.3], [0, 0, 1.8, 0.05]]) mesh(rbox(w, h, 0.06, 0.02), mat('#ffffff', { r: 0.4 }), x, y, 0.03, win);
  const sunBeam = beamCone('#fff1c8', 0.7, 2.0, 3.5, 0.18); sunBeam.position.set(0.6, CY + 0.9, 0.4); sunBeam.rotation.set(0.55, 0, 0.3); S.add(sunBeam);
  const sunL = spot(S, '#fff1d0', 18, [1.6, 4.5, -0.5], [-0.3, CY, 0.2], 0.6, { pen: 0.8, shadow: true });
  // 盆栽、瓶罐
  if (!plant(S, 'monstera', 0.9, -2.6, CY, -0.35, 0.5)) {
    const pot = group(S, -2.6, CY, -0.3); mesh(cyl(0.18, 0.13, 0.3, 20), mat('#c8603a', { r: 0.7 }), 0, 0.15, 0, pot); for (let i = 0; i < 7; i++) { const l = mesh(sphere(0.2, 12, 8), mat('#3a9a4a', { r: 0.6 }), Math.cos(i) * 0.1, 0.45 + (i % 3) * 0.08, Math.sin(i) * 0.1, pot); l.scale.set(0.4, 1, 0.15); l.rotation.set(Math.sin(i) * 0.4, i, Math.cos(i) * 0.4); }
  }
  for (let i = 0; i < 3; i++) mesh(cyl(0.1, 0.1, 0.35 - i * 0.06, 20), mat(['#ffd04a', '#8ad8ff', '#ff8ab0'][i], { r: 0.2, cc: 1, t: 0.85 }), 2.6 + i * 0.25, CY + 0.17 - i * 0.03, -0.35, S);
  // 吊燈、層板上的盤子與罐子、咖啡機、水果盆、掛著的廚具
  for (const x of [-1.9, 0.1, 2.3]) { const l = group(S, x, CY + 1.75, -0.1); mesh(cyl(0.008, 0.008, 2.2, 6), mat('#2a2a2e'), 0, 1.2, 0, l); mesh(lathe([[0.03, 0.17], [0.06, 0.16], [0.13, 0.08], [0.2, -0.02], [0.205, -0.03], [0.19, -0.03], [0.12, 0.06], [0.03, 0.13]], 32), mat('#e0603a', { r: 0.3, cc: 0.8, side: THREE.DoubleSide }), 0, 0, 0, l); mesh(sphere(0.055, 16, 12), glow('#ffe2a8', 2.4), 0, 0.02, 0, l, false); }
  { const wd = mat('#a8743e', { r: 0.55, cc: 0.3 }), sh = group(S, -1.5, CY + 1.35, -0.66); mesh(rbox(2.3, 0.05, 0.28, 0.015), wd, 0, 0, 0, sh); for (const x of [-0.95, 0.95]) mesh(rbox(0.04, 0.16, 0.22, 0.01), metal('#3a3a40', 0.4), x, -0.09, 0, sh);
    for (let i = 0; i < 5; i++) { const p = mesh(lathe([[0.001, 0], [0.1, 0], [0.15, 0.02], [0.152, 0.026], [0.1, 0.012], [0.001, 0.012]], 36), mat(['#ffffff', '#8ac8e8', '#ffd890', '#ff9a8a', '#ffffff'][i], { r: 0.2, cc: 1, side: THREE.DoubleSide }), -0.95 + i * 0.1, 0.18, -0.02, sh); p.rotation.set(0, 0, -Math.PI / 2 + 0.12); }
    for (let i = 0; i < 4; i++) { const j = group(sh, -0.1 + i * 0.3, 0.025, 0); mesh(cyl(0.085, 0.085, 0.2, 24), mat(['#c8803a', '#e8d8b0', '#7a3a1a', '#d84a3a'][i], { r: 0.7 }), 0, 0.105, 0, j); const gl = mesh(cyl(0.095, 0.095, 0.24, 24), mat('#ffffff', { r: 0.04, cc: 1, t: 0.22 }), 0, 0.12, 0, j, false); gl.material.depthWrite = false; mesh(cyl(0.1, 0.1, 0.05, 24), wd, 0, 0.262, 0, j); } }
  { const cm = group(S, 2.9, CY, -0.38), rd = mat('#c8202e', { r: 0.22, cc: 1 }), ch = metal('#d8dde6', 0.18); mesh(rbox(0.5, 0.1, 0.5, 0.03), ch, 0, 0.05, 0, cm); mesh(rbox(0.48, 0.62, 0.22, 0.05), rd, 0, 0.36, -0.14, cm); mesh(rbox(0.5, 0.2, 0.48, 0.05), rd, 0, 0.62, 0, cm); mesh(cyl(0.05, 0.06, 0.08, 20), ch, 0, 0.49, 0.08, cm); mesh(cyl(0.025, 0.02, 0.2, 10), mat('#1a1a1e'), 0.0, 0.5, 0.2, cm).rotation.x = Math.PI / 2; mesh(cyl(0.045, 0.045, 0.02, 20), mat('#ffffff', { r: 0.3 }), 0.12, 0.64, 0.245, cm).rotation.x = Math.PI / 2; mesh(sphere(0.018, 10, 8), glow('#4aff8a', 2), -0.14, 0.64, 0.245, cm, false); }
  { const fb = group(S, 1.95, CY, -0.42); mesh(lathe([[0.001, 0], [0.09, 0], [0.11, 0.02], [0.2, 0.11], [0.21, 0.13], [0.19, 0.12], [0.1, 0.035], [0.001, 0.03]], 40), mat('#4a90c0', { r: 0.2, cc: 1, side: THREE.DoubleSide }), 0, 0, 0, fb); [['#ff4a3a', -0.08, 0.13, 0.03], ['#ffa02a', 0.06, 0.13, 0.05], ['#8ad04a', 0.0, 0.13, -0.08], ['#ffa02a', -0.01, 0.22, 0]].forEach(([c, x, y, z]) => mesh(sphere(0.075, 20, 14), mat(c, { r: 0.35, cc: 0.6 }), x, y, z, fb)); }
  return { S, CY, CZ };
}
/* 馬克杯（問號圖案、裝著咖啡），底在 y=0、高 0.35；c＝顏色 */
export function makeMug(c) {
  const mtex = canvasTex(512, 256, (cv, w, h) => { cv.fillStyle = c; cv.fillRect(0, 0, w, h); cv.fillStyle = '#ffffff'; cv.beginPath(); cv.arc(w * 0.75, h / 2, 80, 0, 7); cv.fill(); cv.fillStyle = '#222'; cv.font = `900 96px ${NUM_FONT}`; cv.textAlign = 'center'; cv.textBaseline = 'middle'; cv.fillText('?', w * 0.75, h / 2 + 6); });
  const body = new THREE.Group();
  mesh(cyl(0.16, 0.148, 0.3, 48, true), mat('#ffffff', { map: mtex, r: 0.18, cc: 1 }), 0, 0.185, 0, body);
  const gz = mat(c, { r: 0.18, cc: 1 }), wh = mat('#fffaf2', { r: 0.2, cc: 1 });
  mesh(lathe([[0.001, 0], [0.105, 0], [0.115, 0.006], [0.14, 0.02], [0.148, 0.036]], 48), gz, 0, 0, 0, body);
  mesh(lathe([[0.16, 0.334], [0.158, 0.345], [0.151, 0.35], [0.144, 0.344], [0.142, 0.33], [0.135, 0.05], [0.12, 0.03], [0.001, 0.03]], 48), wh, 0, 0, 0, body);
  mesh(cyl(0.139, 0.139, 0.008, 40), mat('#5a2f18', { r: 0.08, cc: 1 }), 0, 0.285, 0, body); mesh(new THREE.TorusGeometry(0.118, 0.012, 8, 40), mat('#c98f5a', { r: 0.5 }), 0, 0.288, 0, body, false).rotation.x = Math.PI / 2;
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.145, 0.28, 0), V3(-0.2, 0.295, 0), V3(-0.255, 0.25, 0), V3(-0.255, 0.15, 0), V3(-0.2, 0.09, 0), V3(-0.14, 0.095, 0)]), 28, 0.02, 12), gz, 0, 0, 0, body);
  return body;
}
/* 演出變化：0 橘貓、1 熊貓（推杯用出拳）、2 小暴龍（用頭撞）；最後的叫聲也跟著換 */
function cat(X) {
  const { nums, times, k, dur } = X, R = rng(X.seed + 'cat'), last = times[k - 1], V = X.v, who = ['kitty', 'panda', 'grex'][V], REACH = [0.55, 0.55, 1.02][V], LIFT = [0.05, 0.05, 0][V];
  const { S, CY, CZ } = kitchenStage();
  // 杯子
  const mugCols = ['#ff6a6a', '#4aa8ff', '#ffd04a', '#6ad08a', '#b48aff'];
  const gap = Math.min(1.1, 4.4 / Math.max(k, 2));
  const mugs = nums.map((n, i) => {
    const x = (i - (k - 1) / 2) * gap, g = group(S, x, CY, CZ - 0.12), c = mugCols[i % 5];
    const body = makeMug(c); g.add(body);
    const b = ball(n, 0.19); S.add(b); b.visible = false;
    return { g, body, b, x, c, T0: times[i] };
  });
  const shardsM = mat('#ffffff', { r: 0.25, cc: 1 });
  const shards = new Debris(new THREE.TetrahedronGeometry(0.06), shardsM, mugs.flatMap(m => Array.from({ length: 22 }, () => ({ p: [m.x, 0.06, CZ + 0.45], v: [R.range(-2, 2), R.range(1, 3), R.range(-1.2, 2)], t0: m.T0 - 0.12, spin: [R.range(-14, 14), R.range(-14, 14), R.range(-14, 14)], floor: 0.02, bounce: 0.3, s: R.range(0.6, 1.6), color: R() < 0.6 ? m.c : '#ffffff' }))));
  S.add(shards.mesh);
  const splash = new Particles(800, { shape: 'glow', add: false, gravity: [0, -8, 0], drag: 0.6, opacity: 0.9 });
  const sp = new Particles(900, { shape: 'star', gravity: [0, -2, 0], drag: 1.3 });
  mugs.forEach(m => {
    splash.burst({ t: m.T0 - 0.12, n: 120, at: [m.x, 0.08, CZ + 0.45], r: 0.1, dir: [0, 1, 0.2], cone: 1.2, speed: [1, 3], life: [0.4, 0.8], size: [0.03, 0.07], colors: ['#6a3a1a', '#8a5a2a'], k: 1, R });
    sp.burst({ t: m.T0, n: 110, at: [m.x, 0.5, CZ + 0.45], r: 0.2, speed: [1.2, 3.2], life: [0.5, 1.1], size: [0.03, 0.08], colors: ['#fff1a8', '#ffffff', '#ffb0c8'], k: 3, R });
  });
  splash.done(); sp.done(); S.add(splash.points, sp.points);
  const C = makeCat(who); C.g.scale.setScalar(0.72); S.add(C.g);
  const meow = label(C.A ? ['喵～', '嗷嗚～', '吼～'][V] : '喵～', { w: 512, h: 256, bg: '#ffffff', border: '#f2994a', bw: 14, radius: 120, fg: '#d06a20', font: ZH_FONT, size: 150, width: 0.8, emit: 1.05 });
  S.add(meow);
  // 時間表：走到杯子旁（T0-1.6 起）→ 伸爪推（T0-0.95）→ 杯子落下（T0-0.7 ~ T0-0.12）
  const catX = t => {
    let x = -3.2;
    mugs.forEach((m, i) => { const a = (i ? mugs[i - 1].T0 - 0.2 : 0.6), b = m.T0 - 1.15; if (t > a) x = lerp(i ? mugs[i - 1].x - REACH : -3.2, m.x - REACH, ease.inOut(seg(t, a, b))); });
    return x;
  };
  const cam = cam0(), keys = [];
  const L = lead(times, k, 1.3);
  shot(keys, 0, 1.8, [0.5, 2.2, 5.0], [0, 1.3, 0], [0, 1.7, 3.6], [-0.8, 1.2, 0], 40, 38, 'out');
  const f0 = times[0] - L;
  if (f0 - 1.8 > 0.6) shot(keys, 1.8, f0, [-1.4, 1.25, 1.9], [-2.0, 1.3, 0], [-0.8, 1.3, 2.1], [-1.2, 1.3, 0], 36, 34, 'lin');
  mugs.forEach((m, i) => {
    const T0 = m.T0, nx = i < k - 1 ? times[i + 1] - L : last + 0.55;
    shot(keys, T0 - L, T0 - 0.72, [m.x + 0.9, CY + 0.35, CZ + 1.3], [m.x - 0.2, CY + 0.35, CZ - 0.1], [m.x + 0.75, CY + 0.3, CZ + 1.15], [m.x - 0.1, CY + 0.3, CZ - 0.1], 38, 36, 'lin');
    shot(keys, T0 - 0.72, T0 - 0.12, [m.x + 0.75, CY + 0.25, CZ + 1.1], [m.x, CY, CZ + 0.3], [m.x + 0.95, 0.25, CZ + 1.35], [m.x, 0.15, CZ + 0.4], 40, 42, 'lin');
    shot(keys, T0 - 0.12, nx, [m.x + 0.2, 0.55, CZ + 1.9], [m.x, 0.4, CZ + 0.45], [m.x + 0.3, 0.7, CZ + 2.1], [m.x, 0.36, CZ + 0.45], 40, 40, 'out');
  });
  const hy = C.A ? 0.38 * (PUSHER[who] / 0.85) : 0.6;   // 結尾特寫對準貓臉高度（模型版比較矮）
  const ex = mugs[k - 1].x - (V === 2 ? 0.75 : 0.3), ez = V === 2 ? 0.75 : 0;
  shot(keys, last + 0.55, dur + 0.5, [ex + 0.1, CY + hy, CZ + 1.5 + ez], [ex, CY + hy, CZ - 0.4], [ex, CY + hy + 0.08, CZ + 1.15 + ez], [ex, CY + hy, CZ - 0.4], 40, 36, 'out');
  const { rig, cuts } = rigOf(keys);
  return {
    scene: S, camera: cam,
    update(t, H) {
      rig(cam, t, { shake: H.shake, hand: 0.025 });
      const x = catX(t), walking = mugs.some((m, i) => t > (i ? mugs[i - 1].T0 - 0.2 : 0.6) && t < m.T0 - 1.15);
      C.g.position.set(x, CY + LIFT, CZ - 0.42);
      C.g.rotation.y = 0;
      C.legs.forEach((l, i) => { l.rotation.z = walking ? 0.5 * Math.sin(t * 12 + (i % 2) * Math.PI + (i > 1 ? Math.PI / 2 : 0)) : 0; });
      // 推：右前腳往前伸
      const push = Math.max(0, ...mugs.map(m => bell(seg(t, m.T0 - 1.05, m.T0 - 0.65))));
      C.paw.rotation.z = walking ? C.paw.rotation.z : -1.2 * push; C.paw.rotation.x = -0.9 * push;
      const look = seg(t, last + 0.5, last + 0.8);
      C.head.rotation.set(0.15 * Math.sin(t * 0.7), lerp(0.55 * push, -1.2, look), 0.12 * Math.sin(t * 1.1) - 0.2 * bell(seg(t, last + 0.8, last + 1.4)));
      if (C.A) {
        // 模型動作：走路 → 撲過去推杯（Bite_Front，身體轉向杯子）→ 最後轉頭看鏡頭得意地扭一扭
        const paw = C.A.clips.includes('Push'), pi = mugs.findIndex(m => t > m.T0 - 1.15 && t < m.T0 - (paw ? 0.35 : 0.6));
        C.A.root.rotation.y = -(V === 2 ? 0.45 : 0.7) * push - (Math.PI / 2) * look * (V === 2 ? 0.8 : 1);
        if (look > 0) { const c = t > last + 0.8 ? clipOf(C.A, 'Dance', 'Wave', 'TRex_Attack') : clipOf(C.A, 'Idle', 'TRex_Idle'); C.A.pose(c, c === 'TRex_Attack' ? t - last - 0.8 : t, c !== 'TRex_Attack'); }
        else if (walking) C.A.pose(clipOf(C.A, 'Walk', 'TRex_Walk'), t * 0.9);
        else if (pi >= 0 && paw) C.A.pose('Push', (t - (mugs[pi].T0 - 1.15)) * 2.5, false);   // 坐著伸出右前腳，把杯子推到桌邊
        else if (pi >= 0) { const pc = clipOf(C.A, 'Bite_Front', 'Punch', 'TRex_Attack'); C.A.pose(pc, (t - (mugs[pi].T0 - 1.15)) * (pc === 'Bite_Front' ? 0.75 : 1.1), false); }
        else C.A.pose(clipOf(C.A, 'Idle', 'TRex_Idle'), t);
      }
      C.segs.forEach((s, i) => { s.rotation.z = 0.35 + 0.2 * Math.sin(t * 2.2 - i * 0.6); s.rotation.y = 0.15 * Math.sin(t * 1.4 - i * 0.5); });
      mugs.forEach(m => {
        const T0 = m.T0, sl = seg(t, T0 - 0.95, T0 - 0.72), fall = seg(t, T0 - 0.72, T0 - 0.12);
        const z0 = CZ - 0.12, zEdge = CZ + 0.05;
        m.g.visible = t < T0 - 0.12;
        if (fall <= 0) { m.g.position.set(m.x, CY, lerp(z0, zEdge, ease.inOut(sl))); m.g.rotation.set(0, 0, 0); }
        else { m.g.position.set(m.x, lerp(CY, 0.15, fall * fall), lerp(zEdge, CZ + 0.45, fall)); m.g.rotation.set(fall * 2.3, fall * 0.6, 0); }
        const on = t >= T0 - 0.05;
        m.b.visible = on;
        if (on) { const tau = t - (T0 - 0.05); m.b.position.set(m.x, 0.19 + 0.75 * Math.abs(Math.sin(tau * Math.PI / 0.5)) * Math.exp(-tau * 2.5), CZ + 0.45); m.b.rotation.set(-0.12, (1 - seg(tau, 0, 0.7)) * 7 + 0.12 * Math.sin(t * 1.5 + m.x) + yawTo(cam, m.b.position), 0); }
      });
      const mu = ease.outBack(seg(t, last + 0.8, last + 1.1), 2.5);
      meow.visible = t > last + 0.8; meow.position.set(x + (who === 'kitty' ? 0.6 : 0.62), CY + hy + (who === 'kitty' ? 0.22 : 0.3), CZ - 0.3); meow.scale.setScalar(Math.max(0.01, mu)); meow.quaternion.copy(cam.quaternion);
      shards.update(t); splash.update(t); sp.update(t);
      // 慢動作的感覺：落下時色差＋暗角加重
      const slow = Math.max(0, ...mugs.map(m => bell(seg(t, m.T0 - 0.72, m.T0 - 0.1))));
      const cf = cutFx(t, cuts);
      return { flash: cf.flash, zoom: cf.zoom, bloom: 0.6, exposure: 1.0, vignette: 0.5 + 0.35 * slow, sat: 1.05 + 0.1 * slow, ca: 0.004 * slow };
    }
  };
}

export const SCENES = { whale, dinoegg, magic, claw, cat };
