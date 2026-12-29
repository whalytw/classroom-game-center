/* 滾球迷宮 — 方塊守衛的畫面：方塊動物（Kenney Cube Pets，CC0，assets/guards）沿路線漫步，視野用半透明的綠、黃、紅標示。
   makeGuards(lv, G, o) 回傳 update(dt, 球, 時間)。o：{ theme 主題, dark 描線色, tone 顏色轉換, turn() 導覽時鏡頭傾斜幾成 }。沒有球（大螢幕的地圖）時守衛站在起點，不畫視野。 */
import * as THREE from 'three';
import { GLTFLoader } from '../../railway/vendor/GLTFLoader.js?v=tm20';
import { GUARD_R } from './tm-levels.js?v=tm20';
import { GUARD } from './tm-guard.js?v=tm20';
/* 每個主題兩種動物，同一關的守衛輪流用 */
export const PETS = { wood: ['beaver', 'dog'], sky: ['parrot', 'bee'], neon: ['chick', 'koala'], candy: ['pig', 'bunny'], ice: ['penguin', 'polar'], sea: ['crab', 'fish'], egypt: ['lion', 'cat'], volcano: ['tiger', 'hog'], forest: ['fox', 'deer'], dino: ['elephant', 'giraffe'], desk: ['dog', 'cat'], sakura: ['panda', 'monkey'] };
export const PET_NAMES = { beaver: '海狸', dog: '小狗', parrot: '鸚鵡', bee: '蜜蜂', chick: '小雞', koala: '無尾熊', pig: '小豬', bunny: '兔子', penguin: '企鵝', polar: '北極熊', crab: '螃蟹', fish: '小魚', lion: '獅子', cat: '小貓', tiger: '老虎', hog: '山豬', fox: '狐狸', deer: '小鹿', elephant: '大象', giraffe: '長頸鹿', panda: '貓熊', monkey: '猴子' };
export const HUES = { g: '#2fd667', y: '#ffd21a', r: '#ff3040' }, LEAN = .42, NOSE = .62, PET_K = GUARD_R * 2 / 1.25;   // LEAN 俯視時往畫面上方傾斜多少（弧度），NOSE 臉往上抬多少，正上方才看得到臉；PET_K 模型縮小倍率（模型寬 1.25）
export const petPick = { id: '', act: '' };   // 檢視工具用：指定動物、指定動作
const loader = new GLTFLoader(), files = new Map();
export const petFile = id => { if (!files.has(id)) { const p = loader.loadAsync(new URL(`../assets/guards/${id}.glb?v=tm20`, import.meta.url).href); p.catch(() => files.delete(id)); files.set(id, p); } return files.get(id); };
export const petOf = (theme, q, i) => { if (petPick.id) return petPick.id; const L = PETS[theme] || PETS.wood; return L[(q.pet + i) % L.length]; };
/* 先把這一關的動物下載好，畫面和縮圖一出來就看得到（下載失敗也照樣開始） */
export const petsReady = (lv, theme) => Promise.allSettled(lv.guards.map((q, i) => petFile(petOf(theme, q, i))));

/* 驚嘆號與暈頭轉向的圖 */
const sign = draw => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const plate = (t, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); m.renderOrder = 9; m.visible = false; return m; };
const starPath = (g, x, y, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .48 : r; g[k ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); };

export function makeGuards(lv, G, o) {
  const N = GUARD.rays, list = lv.guards.map((q, i) => {
    const p = q.line, at = new THREE.Group(), lean = new THREE.Group(), yaw = new THREE.Group(), nose = new THREE.Group(), id = petOf(o.theme, q, i), s0 = Math.round(q.s0 * (p.length - 1)), a = p[Math.min(s0, p.length - 2)], b = p[Math.min(s0, p.length - 2) + 1];
    G.add(at); at.add(lean); lean.add(yaw); yaw.add(nose); at.position.set(...p[s0], 0); yaw.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) + (q.way > 0 ? 0 : Math.PI);
    const shade = new THREE.Mesh(new THREE.CircleGeometry(GUARD_R * 1.25, 28), new THREE.MeshBasicMaterial({ color: '#1a1030', transparent: true, opacity: .3, depthWrite: false })); shade.position.set(.04, -.05, .012); shade.renderOrder = 2; at.add(shade);
    // 視野：從守衛的位置張開的扇形，被牆擋住的地方跟著變短
    const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setIndex(Array.from({ length: N - 1 }, (_, k) => [0, k + 1, k + 2]).flat());
    const cone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: HUES.g, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide })); cone.frustumCulled = false; cone.renderOrder = 2; cone.visible = false; G.add(cone);
    const edge = new THREE.LineLoop(g.clone().setIndex(null), new THREE.LineBasicMaterial({ color: HUES.g, transparent: true, opacity: .9, depthWrite: false })); edge.geometry.setAttribute('position', pos); edge.frustumCulled = false; edge.renderOrder = 2; edge.visible = false; G.add(edge);
    const bang = plate(sign(c => { c.lineJoin = c.lineCap = 'round'; for (const [w, k] of [[30, '#3b1020'], [16, '#ffffff'], [0, '#ff3040']]) { c.fillStyle = c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(48, 12); c.lineTo(80, 12); c.lineTo(72, 78); c.lineTo(56, 78); c.closePath(); if (w) c.stroke(); c.fill(); c.beginPath(); c.arc(64, 103, 12, 0, 7); if (w) c.stroke(); c.fill(); } }), .62);
    const daze = plate(sign(c => { for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3, x = 64 + 42 * Math.cos(a), y = 64 + 42 * Math.sin(a); starPath(c, x, y, 19); c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = '#5a3a00'; c.stroke(); c.fillStyle = '#ffd93b'; c.fill(); } }), .6); at.add(bang, daze);
    const me = { at, lean, nose, yaw, shade, cone, edge, bang, daze, pos, id, mats: [], t: 0, tone: '' };
    petFile(id).then(f => {
      if (!at.parent) return; const m = f.scene.clone(true), box = new THREE.Group(), skins = [], rim = new THREE.MeshBasicMaterial({ color: o.dark, side: THREE.BackSide }); rim.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed += normalize(normal) * .045;\n#include <project_vertex>'); }; me.mats.push(rim); m.traverse(k => { if (k.isMesh) { k.material = k.material.clone(); me.mats.push(k.material); k.frustumCulled = false; if (o.outline) skins.push(k); } }); for (const k of skins) { const h = new THREE.Mesh(k.geometry, rim); h.frustumCulled = false; k.add(h); }
      box.add(m); box.scale.setScalar(PET_K); box.matrixAutoUpdate = true; box.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); nose.add(box);   // 模型的 +z（臉）轉到行進方向、+y 朝向鏡頭
      me.mix = new THREE.AnimationMixer(m); me.act = Object.fromEntries(f.animations.map(a => [a.name, me.mix.clipAction(a)])); me.play = (n, k = 1) => { const a = me.act[n] || me.act.idle; if (!a) return; a.timeScale = k; if (a === me.on) return; a.reset().setEffectiveWeight(1).fadeIn(.12).play(); me.on?.fadeOut(.12); me.on = a; }; me.play('idle');
    }).catch(e => console.warn('守衛模型載入失敗', id, e));
    return me;
  });
  return (dt, ball) => list.forEach((me, i) => {
    const q = ball?.guards[i], k = 1 - (o.turn?.() || 0), h = o.head?.() || 0, back = .08 * k, dizzy = !!q?.dizzy; me.lean.rotation.set(-LEAN * k, 0, h, 'ZXY'); me.bang.rotation.z = me.daze.rotation.z = h; me.nose.rotation.y = -NOSE * k; me.lean.position.set(back * Math.sin(h), -back * Math.cos(h), GUARD_R * (Math.sin(LEAN * k) + Math.sin(NOSE * k))); me.mix?.update(dt);
    if (!q) return; me.at.position.set(q.x, q.y, 0); me.t = q.mode === me.mode && dizzy === me.dz ? me.t + dt : 0; me.mode = q.mode; me.dz = dizzy;
    me.yaw.rotation.z = q.dir - h + (dizzy && q.calm > 0 ? Math.sin(me.t * 9) * .35 : 0);
    if (me.play && petPick.act) me.play(petPick.act); else if (me.play) { if (q.mode === 'charge' || (q.mode === 'slow' && q.v > 1)) me.play('run', .8 + q.v * .25); else if (q.mode === 'alert' || q.calm > 0) me.play('idle', q.mode === 'alert' ? 3 : 1); else if (q.v > .02) me.play('walk', .55 + q.v * .5); else me.play('idle'); }
    for (const m of me.mats) if (m.transparent !== dizzy) { m.transparent = dizzy; m.opacity = dizzy ? .48 : 1; m.needsUpdate = true; } me.shade.material.opacity = dizzy ? .15 : .3;
    const hue = q.hue, on = !!hue; me.cone.visible = me.edge.visible = on; if (on) { if (hue !== me.tone) { me.tone = hue; me.cone.material.color.set(HUES[hue]); me.edge.material.color.set(HUES[hue]); } me.cone.material.opacity = hue === 'g' ? .32 : .36 + .1 * Math.sin(me.t * 14); const A = me.pos.array; A[0] = q.x; A[1] = q.y; A[2] = .02; for (let r = 0; r < N; r++) { const a = q.dir + (r / (N - 1) * 2 - 1) * GUARD.fov, d = q.rays[r]; A[r * 3 + 3] = q.x + Math.cos(a) * d; A[r * 3 + 4] = q.y + Math.sin(a) * d; A[r * 3 + 5] = .02; } me.pos.needsUpdate = true; }
    const up = q.mode === 'alert' ? Math.min(1, me.t * 7) : 0; me.bang.visible = up > 0; me.bang.scale.setScalar(Math.max(.01, up * (1 + .35 * Math.sin(Math.min(1, me.t * 3.5) * Math.PI)))); me.bang.position.set(-.56 * Math.sin(h), .56 * Math.cos(h), .7);
    me.daze.visible = dizzy; me.daze.position.set(-.26 * Math.sin(h), .26 * Math.cos(h), .75); me.daze.rotation.z = me.t * 5; me.daze.scale.setScalar(q.calm > 0 ? 1 : .7);
  });
}
