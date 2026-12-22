/* 礦車競速 — 分組競賽的道具卡
   ITEMS：二十種道具的名稱、圖示、說明、目標；drawItem：依名次抽卡（落後的組比較容易抽到強的；幸運草只抽幫自己隊的）；pickTarget：出手時決定打誰
   ItemFx：道具在 3D 場景裡的樣子（平板、大螢幕共用）。要畫什麼全部由 TeamRace 的 visual／flights 時間線決定，
           所以每台機器看到的一樣，重新整理也接得上。 */
import * as THREE from 'three';
import { Pool } from './rr-fx.js?v=rr31';
import { ITEM_SHOW, PEEL_AHEAD } from './rr-lane.js?v=rr31';

export const ITEMS = {
  mushroom: { icon: '🍄', name: '火箭蘑菇', desc: '從目前速度再快 15 km/h，持續 3 秒', aim: 'self' },
  star: { icon: '⭐', name: '無敵星星', desc: '8 秒內不怕答錯、不怕任何攻擊；還能解凍、解除降級、壓過黏液和香蕉皮', aim: 'self' },
  magnet: { icon: '🧲', name: '磁力拖拉', desc: '拉住前一隊：自己加速、對方減速', aim: 'ahead' },
  shield: { icon: '🛡️', name: '能量護盾', desc: '第一次被攻擊時自動啟動，3 秒內什麼攻擊都擋下；擋不住閃電', aim: 'self' },
  rewind: { icon: '⏪', name: '時光倒轉', desc: '答錯的減速一筆勾銷', aim: 'self' },
  banana: { icon: '🍌', name: '香蕉皮', desc: '丟到後面那隊前方 100 公尺處，礦車壓到就打滑，掉 15 km/h', aim: 'behind' },
  shell: { icon: '🐢', name: '追蹤龜殼', desc: '打中前一隊，翻車停 2 秒', aim: 'ahead' },
  lightning: { icon: '⚡', name: '閃電', desc: '其他兩隊 6 秒最高 60 km/h', aim: 'others' },
  ink: { icon: '🦑', name: '墨魚汁', desc: '隨機挑別隊的一個人，三團墨汁噴在他的題目區，遮住 5 秒', aim: 'player' },
  freeze: { icon: '🧊', name: '冰凍光線', desc: '隨機一隊變冰塊：5 秒內每秒掉 15 km/h', aim: 'random' },
  ghost: { icon: '👻', name: '幽靈卡', desc: '隨機偷走一隊 10～15% 的加速秒數（先偷最高 JET 等級的），其中一半變成自己隊的', aim: 'random' },
  slime: { icon: '🟢', name: '黏黏卡', desc: '隨機一隊前方 150 公尺掉下 5～8 灘黏液，壓到掉 5 km/h、纏住 1.5 秒', aim: 'random' },
  eagle: { icon: '🦅', name: '老鷹卡', desc: '老鷹飛到別隊某個人的畫面上，隨機叼走他的一張道具卡', aim: 'holder' },
  curse: { icon: '😈', name: '降級卡', desc: '隨機詛咒一隊 10 秒：JET 等級降一級，加速秒數照樣消耗', aim: 'random' },
  charge: { icon: '🔋', name: '充電卡', desc: '自己隊的加速秒數立刻 +15 秒', aim: 'self' },
  warp: { icon: '🌀', name: '蟲洞卡', desc: '整隊穿過蟲洞，往前傳送 80～120 公尺；出手時是第一名只傳一半', aim: 'self' },
  hint: { icon: '💡', name: '提示卡', desc: '你的題目刪掉兩個錯誤選項（最少留兩個）；正在作答就刪這一題，不然留給下一題', aim: 'self' },
  double: { icon: '🎁', name: '雙倍卡', desc: '接下來 20 秒內，全隊答對拿到的加速秒數加倍', aim: 'self' },
  lucky: { icon: '🍀', name: '幸運草', desc: '你抽到的下一張卡，一定是「幫自己隊」的卡', aim: 'self' },
  mirror: { icon: '🪞', name: '反射鏡', desc: '下一次被攻擊時，把攻擊彈回給出手的那隊；擋不住閃電，彈回去的不會再被反射', aim: 'self' }
};
/* 道具說明頁 */
const AIM_TEXT = { self: '自己用', ahead: '打前一隊', behind: '打後一隊', others: '打其他兩隊', random: '隨機打一隊', holder: '隨機找一人', player: '隨機找一人' };
export function itemGuide() {
  const card = ([id, I]) => `<div class="rj-gcard ${I.aim === 'self' ? 'self' : 'atk'}" data-item="${id}"><i>${I.icon}</i><div><b>${I.name}</b><em>${AIM_TEXT[I.aim]}</em><p>${I.desc}</p></div></div>`;
  const all = Object.entries(ITEMS), part = (title, list) => `<h3>${title}</h3><div class="rj-gcards">${list.map(card).join('')}</div>`;
  return part('🛡️ 幫自己隊', all.filter(([, I]) => I.aim === 'self')) + part('🎯 對付別隊', all.filter(([, I]) => I.aim !== 'self'));
}
/* 抽卡機率（權重）：第一名多拿防守、陷害後面的卡；最後一名多拿衝刺、追趕的卡 */
const WEIGHTS = {
  first: { banana: 20, shield: 18, rewind: 11, slime: 12, curse: 8, eagle: 7, ink: 9, mushroom: 9, star: 7, freeze: 6, shell: 5, mirror: 12, charge: 7, hint: 8, double: 6, lucky: 4, warp: 3 },
  middle: { mushroom: 13, shell: 13, magnet: 11, freeze: 10, ink: 10, slime: 10, ghost: 9, eagle: 8, curse: 8, banana: 8, shield: 6, rewind: 6, star: 5, lightning: 2, charge: 9, warp: 8, hint: 7, double: 7, mirror: 7, lucky: 5 },
  last: { mushroom: 17, magnet: 15, ghost: 15, shell: 13, star: 11, curse: 10, freeze: 9, eagle: 7, lightning: 7, ink: 5, rewind: 4, shield: 4, warp: 13, charge: 11, double: 8, hint: 7, lucky: 5, mirror: 4 }
};
/* good：幸運草發動中，只抽「幫自己隊」的卡（不會再抽到幸運草） */
export function drawItem(rank, teams, random = Math.random, good = false) {
  let w = rank <= 1 ? WEIGHTS.first : rank >= teams ? WEIGHTS.last : WEIGHTS.middle;
  if (good) w = Object.fromEntries(Object.entries(w).filter(([k]) => ITEMS[k].aim === 'self' && k !== 'lucky'));
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (const [k, v] of Object.entries(w)) { r -= v; if (r < 0) return k; }
  return 'mushroom';
}
/* ranked：三組依名次排好 [{ g }]；回傳目標組別（自己用的道具回傳 null） */
export function pickTarget(it, g, ranked, random = Math.random) {
  const aim = ITEMS[it]?.aim, i = ranked.findIndex(e => e.g === g);
  if (aim === 'self' || aim === 'others' || i < 0) return null;
  if (aim === 'random') {   // 隨機一隊（還在跑的優先）
    const others = ranked.filter(e => e.g !== g), live = others.filter(e => e.fin == null);
    const pool = live.length ? live : others;
    return pool.length ? pool[Math.floor(random() * pool.length)].g : null;
  }
  const ahead = ranked[i - 1], behind = ranked[i + 1];
  if (aim === 'behind') return (behind || ahead)?.g ?? null;
  return (ahead || behind)?.g ?? null;   // 第一名丟「前一隊」的道具就打第二名
}

/* 老鷹卡（手上有卡的人）、墨魚汁（作答過的人）：從別隊（還在跑的優先）的人裡面隨機挑一位；沒有人就回傳 null */
export function pickHolder(g, ranked, holders, random = Math.random) {
  const others = holders.filter(h => h.g !== g), live = others.filter(h => ranked.some(e => e.g === h.g && e.fin == null));
  return live.length ? live[Math.floor(random() * live.length)] : null;
}

/* ---------- 3D 樣子 ---------- */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
/* 閃電：一條主幹加幾條分岔 */
const boltTexture = () => canvasTexture(128, 512, g => {
  const line = (x, y, dx, n, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); const out = []; for (let i = 0; i < n; i++) { x += dx + rnd(-13, 13); y += 30; x = Math.min(116, Math.max(12, x)); g.lineTo(x, y); out.push([x, y]); } g.stroke(); return out; };
  g.lineJoin = 'round'; g.shadowColor = '#7fc4ff'; g.shadowBlur = 22; g.strokeStyle = '#ffffff';
  const main = line(64, 0, 0, 17, 9); for (const i of [4, 8, 11]) line(...main[i], Math.random() < .5 ? -7 : 7, 4, 4);
});
export const emojiTexture = ch => canvasTexture(128, 128, g => { g.font = '100px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70); });
const x2Texture = () => canvasTexture(128, 128, g => {   // 雙倍時間：車頂的 ×2
  g.font = '900 78px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const l = g.createLinearGradient(0, 30, 0, 100); l.addColorStop(0, '#fff7c0'); l.addColorStop(1, '#ffa000');
  g.lineWidth = 12; g.strokeStyle = '#3a2200'; g.strokeText('×2', 64, 68); g.shadowColor = '#ffb000'; g.shadowBlur = 16; g.fillStyle = l; g.fillText('×2', 64, 68);
});
const portalTexture = () => canvasTexture(256, 256, g => {   // 蟲洞：三條旋臂
  g.translate(128, 128); g.lineCap = 'round'; g.shadowColor = '#7a3dff'; g.shadowBlur = 20;
  for (let arm = 0; arm < 3; arm++) { g.beginPath(); for (let s = 0; s <= 60; s++) { const k = s / 60, a = arm * TAU / 3 + k * 5, r = 8 + k * 112; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.lineWidth = 16 - arm * 2; g.strokeStyle = ['#b45cff', '#56e0ff', '#ff6af0'][arm]; g.stroke(); }
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 64); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(-64, -64, 128, 128);
});
const glowTexture = () => canvasTexture(128, 128, g => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.3, 'rgba(255,255,255,.65)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });
const circleTexture = () => canvasTexture(512, 512, g => {   // 降級卡：魔法陣
  g.translate(256, 256); g.strokeStyle = g.fillStyle = '#e0a0ff'; g.shadowColor = '#a012ff'; g.shadowBlur = 18; g.lineWidth = 7;
  for (const r of [240, 224, 150]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
  for (const off of [0, Math.PI / 3]) { g.beginPath(); for (let i = 0; i < 3; i++) g.lineTo(Math.cos(off + i * TAU / 3) * 224, Math.sin(off + i * TAU / 3) * 224); g.closePath(); g.stroke(); }
  g.font = '900 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.fillText('ΔΨΩ∞ΣλφπΘ∂Ξθ'[i], 0, -187); g.restore(); }
});
const clockTexture = () => canvasTexture(256, 256, g => {   // 時光倒轉：鐘面
  g.translate(128, 128); g.strokeStyle = '#bfeaff'; g.shadowColor = '#4d8dff'; g.shadowBlur = 12; g.lineCap = 'round'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 114, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12); g.lineWidth = i % 3 ? 5 : 10; g.beginPath(); g.moveTo(0, -100); g.lineTo(0, i % 3 ? -88 : -78); g.stroke(); g.restore(); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -82); g.moveTo(0, 0); g.lineTo(46, 22); g.stroke();
});
/* 護盾（六角格能量罩）、無敵（七彩光罩）、冰塊：邊緣會發亮的小著色器 */
const SHELL_V = `varying vec3 vN, vE, vP; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FRES = `varying vec3 vN, vE, vP; uniform float uTime, uAlpha, uHit; float fres() { return pow(1. - abs(dot(normalize(vN), normalize(vE))), 1.8); }
vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }`;
const SHIELD_F = FRES + `float hexEdge(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.) * .5; p = abs(mod(p, 1.) - .5); return abs(max(p.x * 1.5 + p.y, p.y * 2.) - 1.); }
void main() { vec3 d = normalize(vP); vec2 uv = vec2(atan(d.x, d.z) * 2.6, asin(clamp(d.y, -1., 1.)) * 3.2); float e = 1. - smoothstep(0., .13, hexEdge(uv));
  float w = 1. - smoothstep(0., .35, abs(fract(uTime * .45) * 2.6 - 1.3 - d.y)); float a = fres() * .95 + e * (.3 + w * .8 + uHit) + uHit * .35;
  gl_FragColor = vec4(mix(vec3(.16, .7, 1.), vec3(.85, 1., 1.), clamp(e * .6 + uHit, 0., 1.)), a * uAlpha); }`;
const STAR_F = FRES + `void main() { float f = fres(); float b = .5 + .5 * sin(vP.y * 5. - uTime * 9.); gl_FragColor = vec4(hue(fract(vP.y * .22 + vP.z * .1 + uTime * .9)) + f * .35, (f * 1.05 + .13 + b * .12) * uAlpha); }`;
const ICE_F = FRES + `void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float k = .5 + .5 * dot(n, normalize(vec3(.4, .8, .3))); float f = fres(); float s = pow(max(0., sin(vP.x * 3. + vP.y * 4. + vP.z * 2.5)), 18.);
  gl_FragColor = vec4(mix(vec3(.35, .74, 1.), vec3(.94, 1., 1.), clamp(k * .7 + f * .5 + s, 0., 1.)), (.42 + k * .2 + f * .4 + s * .3) * uAlpha); }`;
const shellMat = (frag, add) => new THREE.ShaderMaterial({ vertexShader: SHELL_V, fragmentShader: frag, transparent: true, depthWrite: false, side: add ? THREE.DoubleSide : THREE.FrontSide,
  blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uHit: { value: 0 } } });
const SLIME_POOL = 24, PEEL_POOL = 9, RINGS = 4;
const RAINBOW = ['#ff4d6d', '#ff9f1a', '#ffe14d', '#5be37d', '#3fa9ff', '#c86bff'];
/* 每種道具飛行時拖的光尾 */
const TRAIL = { shell: ['#ff3b30', '#ffb03b'], banana: ['#ffd93b', '#fff6b0'], freeze: ['#7fe3ff', '#ffffff'], ink: ['#7a3cc0', '#3a1a66'], lightning: ['#ffe14d', '#bfe6ff'], ghost: ['#b28cff', '#eadfff'],
  slime: ['#57e03c', '#d3ff7a'], eagle: ['#ffb347', '#fff1d0'], curse: ['#a012ff', '#ff4df0'], magnet: ['#ff3d7f', '#5a7bff'] };

export class ItemFx {
  constructor(scene) {
    this.scene = scene;              // RaceScene
    this.rigs = new Map();           // rig → 這台車身上的道具物件
    this.flying = new Map();         // 飛行中道具的物件
    const ring = new THREE.RingGeometry(.8, 1, 48), flat = new THREE.PlaneGeometry(1, 1); ring.rotateX(-Math.PI / 2); flat.rotateX(-Math.PI / 2);
    const flame = new THREE.ConeGeometry(.9, 4, 14, 1, true); flame.rotateX(-Math.PI / 2); flame.translate(0, 0, -2);   // 底在原點、尖端朝後
    this.geo = {
      bubble: new THREE.SphereGeometry(2.6, 32, 20), ice: new THREE.IcosahedronGeometry(1, 1), spike: new THREE.ConeGeometry(.42, 2.1, 5), flame, ring, flat, plane: new THREE.PlaneGeometry(1, 1),
      shell: new THREE.SphereGeometry(.7, 16, 12), band: new THREE.TorusGeometry(.72, .12, 6, 20), banana: new THREE.TorusGeometry(.6, .18, 8, 16, Math.PI * .9),
      shard: new THREE.OctahedronGeometry(.8), beam: new THREE.CylinderGeometry(.12, .12, 1, 8, 1, true),
      slime: new THREE.SphereGeometry(1.8, 18, 12),
      petal: new THREE.TorusGeometry(1.15, .3, 7, 10, Math.PI / 2), stub: new THREE.CylinderGeometry(.14, .2, .5, 7)   // 軌道上的香蕉皮：四片皮＋蒂頭
    };
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const spr = (map, o = {}) => new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...o });
    this.mat = {
      flame: new THREE.MeshBasicMaterial({ color: '#ff5a0a', opacity: .7, side: THREE.DoubleSide, ...add }), core: new THREE.MeshBasicMaterial({ color: '#ffe9a0', opacity: .95, side: THREE.DoubleSide, ...add }),
      shell: new THREE.MeshStandardMaterial({ color: '#e82a2a', emissive: '#7a0808', roughness: .35 }), band: new THREE.MeshStandardMaterial({ color: '#ffffff' }),
      banana: new THREE.MeshStandardMaterial({ color: '#ffd93b', emissive: '#6b5200', roughness: .6 }), stub: new THREE.MeshStandardMaterial({ color: '#7a5a1e', roughness: .8 }), shard: new THREE.MeshBasicMaterial({ color: '#8fe6ff' }), ink: new THREE.MeshBasicMaterial({ color: '#1b1024' }),
      beam: new THREE.MeshBasicMaterial({ color: '#c06bff', opacity: .8, side: THREE.DoubleSide, ...add }),
      ring: new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, ...add }),
      circle: new THREE.MeshBasicMaterial({ map: circleTexture(), side: THREE.DoubleSide, ...add }), clock: new THREE.MeshBasicMaterial({ map: clockTexture(), side: THREE.DoubleSide, ...add }),
      bolts: [0, 1, 2].map(() => spr(boltTexture(), { blending: THREE.AdditiveBlending })), glow: spr(glowTexture(), { blending: THREE.AdditiveBlending }),
      ghost: spr(emojiTexture('👻')), eagle: spr(emojiTexture('🦅')), curse: spr(emojiTexture('😈')), star: spr(emojiTexture('⭐')), peel: spr(emojiTexture('🍌')),
      portal: new THREE.MeshBasicMaterial({ map: portalTexture(), side: THREE.DoubleSide, ...add }), badge: spr(null),
      icons: { charge: emojiTexture('🔋'), hint: emojiTexture('💡'), lucky: emojiTexture('🍀'), warp: emojiTexture('🌀'), mirror: emojiTexture('🪞'), x2: x2Texture() },
      slime: new THREE.MeshStandardMaterial({ color: '#57e03c', emissive: '#2fae1c', emissiveIntensity: .6, roughness: .18, metalness: 0 })
    };
    this.slimes = [];   // 軌道上的黏液（共用一池）
    this.peels = [];    // 軌道上的香蕉皮
    this.probe = new THREE.Object3D();
    this.purple = new Map();   // 原本的車身材質 → 發紫光的複本
    this.trail = new Pool(420, true); this.trail.points.name = 'ItemTrail';   // 飛行道具的光尾（世界座標）
  }
  /* 降級卡：整台車身閃紫光（on＝false 時換回原本的材質） */
  curseBody(k, root, on, t) {
    if (!on) {
      if (k.cursed.size) { for (const [mesh, mat] of k.cursed) mesh.material = mat; k.cursed.clear(); }
      return;
    }
    const swap = m => {
      if (!m?.isMeshStandardMaterial && !m?.isMeshPhongMaterial && !m?.isMeshLambertMaterial) return m;
      if (m.userData.curseOf) return m;
      let c = this.purple.get(m);
      if (!c) { c = m.clone(); c.userData = { curseOf: true }; c.emissive.set('#a012ff'); c.emissiveMap = null; this.purple.set(m, c); }
      return c;
    };
    root.traverse(o => {
      if (!o.isMesh || k.cursed.has(o)) return;
      const next = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      if (Array.isArray(next) ? next.every((m, i) => m === o.material[i]) : next === o.material) return;
      k.cursed.set(o, o.material); o.material = next;
    });
    const glow = .25 + .95 * Math.pow(.5 + .5 * Math.sin(t * 8), 2);   // 一明一暗
    for (const c of this.purple.values()) c.emissiveIntensity = glow;
  }
  slimeMesh(i) {
    let o = this.slimes[i];
    if (!o) {
      o = new THREE.Mesh(this.geo.slime, this.mat.slime.clone()); o.name = 'ItemSlime'; o.castShadow = false;
      o.material.transparent = true; o.renderOrder = 3;
      this.slimes[i] = o;
    }
    return o;
  }
  /* 軌道上的黏液：掉下來（0.5 秒）、被壓到後扁掉消失 */
  updateSlimes(sim, t, lanes) {
    let n = 0;
    for (let g = 0; g < 3 && n < SLIME_POOL; g++) {
      const lane = lanes[g], cart = sim.carts[g];
      if (!lane?.present || !cart?.slimes?.length) continue;
      for (const s of cart.slimes) {
        if (n >= SLIME_POOL) break;
        if (t < s.at || (s.hit !== null && t > s.hit + .6)) continue;
        const o = this.slimeMesh(n);
        if (!this.scene.trackPose(lane, s.d, o, .15)) continue;
        n++;
        const fall = 1 - smooth(s.at, s.at + .5, t);
        o.translateY(fall * 12);
        const wob = 1 + Math.sin(t * 6 + s.d) * .06;
        if (s.hit !== null && t >= s.hit) {
          const p = (t - s.hit) / .6;
          o.scale.set(1 + p * 1.4, Math.max(.05, .55 * (1 - p)), 1 + p * 1.4);
          o.material.opacity = 1 - p;
        } else { o.scale.set(wob, .55 / wob, wob); o.material.opacity = 1; }
        o.visible = true;
        o.updateMatrixWorld(true);
      }
    }
    for (let i = n; i < this.slimes.length; i++) this.slimes[i].visible = false;
  }
  /* 軌道上的香蕉皮：落地後輕輕晃，被壓到就彈起來飛走 */
  updatePeels(sim, t, lanes) {
    let n = 0;
    for (let g = 0; g < 3; g++) for (const s of (lanes[g]?.present && sim.carts[g]?.peels) || []) {
      if (n >= PEEL_POOL) break;
      if (t < s.at || (s.hit !== null && t > s.hit + .8)) continue;
      let o = this.peels[n];
      if (!o) {
        o = this.peels[n] = new THREE.Group(); o.name = 'ItemPeel';
        for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(this.geo.petal, this.mat.banana); m.rotation.y = i * TAU / 4 + .4; m.scale.set(1.25, .85, 1); o.add(m); }
        const stub = new THREE.Mesh(this.geo.stub, this.mat.stub); stub.position.y = 1.2; o.add(stub);
        const mark = o.userData.mark = new THREE.Sprite(this.mat.peel); mark.scale.set(3.4, 3.4, 1); o.add(mark);   // 浮在上方的 🍌，遠遠就看得到
      }
      if (!this.scene.trackPose(lanes[g], s.d, o, .1)) continue;
      n++;
      const hit = s.hit !== null && t >= s.hit ? (t - s.hit) / .8 : 0, land = Math.max(0, 1 - (t - s.at) / .4);
      o.translateY(hit ? Math.sin(hit * Math.PI) * 6 : land * land * 5);
      o.rotateY(t * (hit ? 14 : 0) + s.d); if (hit) o.rotateX(hit * 9);
      o.scale.setScalar((1.25 + Math.sin(t * 7) * .06) * (hit ? 1 - hit * .8 : 1));
      o.userData.mark.visible = !hit; o.userData.mark.position.y = 5 + Math.sin(t * 4) * .4;
      o.visible = true;
      o.updateMatrixWorld(true);
    }
    for (let i = n; i < this.peels.length; i++) this.peels[i].visible = false;
  }
  kit(rig) {
    let k = this.rigs.get(rig);
    if (k) return k;
    const put = o => { o.visible = false; o.renderOrder = 7; o.frustumCulled = false; rig.root.add(o); return o; };
    const m = (g, mat, name) => { const o = new THREE.Mesh(g, mat); o.name = name; return put(o); }, s = (mat, x, y = x) => { const o = new THREE.Sprite(mat); o.scale.set(x, y, 1); return put(o); };
    k = { base: rig.root.scale.x, cursed: new Map(), last: {}, acc: {}, hits: new Set(), pool: new Pool(230, true), own: [] };
    const own = mat => { k.own.push(mat); return mat; };
    rig.root.add(k.pool.points);
    k.shield = m(this.geo.bubble, own(shellMat(SHIELD_F, true)), 'ItemShield'); k.star = m(this.geo.bubble, own(shellMat(STAR_F, true)), 'ItemStar');
    k.shield.position.y = k.star.position.y = 1.2;
    k.iceMat = own(shellMat(ICE_F, false)); k.ice = put(new THREE.Group());
    const block = new THREE.Mesh(this.geo.ice, k.iceMat); block.scale.set(2.05, 1.95, 2.8); k.ice.add(block);
    for (const [x, y, z, rx, rz, h] of [[-1.5, 1.1, 1, .3, .7, 1], [1.5, 1, 1.2, .35, -.75, .9], [-1.4, 1, -1.5, -.5, .6, .95], [1.4, 1.2, -1.3, -.4, -.6, 1.1], [0, 1.9, .3, .1, .1, 1.1], [-.2, .3, 2.6, 1.2, .1, .8]]) {
      const p = new THREE.Mesh(this.geo.spike, k.iceMat); p.position.set(x, y, z); p.rotation.set(rx, 0, rz); p.scale.setScalar(h); k.ice.add(p);
    }
    k.ice.position.y = 1.2; k.ice.children.forEach(o => { o.renderOrder = 7; o.frustumCulled = false; });
    k.flames = [-.85, .85].flatMap(x => [[this.mat.flame, 1], [this.mat.core, .5]].map(([mat, w]) => { const o = m(this.geo.flame, mat, 'ItemFlame'); o.position.set(x, .9, -1.9); o.userData.w = w; return o; }));
    k.bolts = this.mat.bolts.map(mat => { const o = s(mat, 5, 26); o.position.y = 13; return o; });
    k.rings = Array.from({ length: RINGS }, () => m(this.geo.ring, own(this.mat.ring.clone()), 'ItemRing'));
    k.circle = m(this.geo.flat, own(this.mat.circle.clone()), 'ItemCircle'); k.circle.position.y = .25;
    k.clock = m(this.geo.plane, own(this.mat.clock.clone()), 'ItemClock'); k.clock.position.y = 4.4;
    k.flash = s(own(this.mat.glow.clone()), 8); k.flash.position.y = 1.2;
    k.ghosts = [0, 1, 2].map(i => s(own(this.mat.ghost.clone()), 3.4 - i * .7));
    k.stars = [0, 1, 2, 3, 4].map(() => s(this.mat.star, 1.1));
    k.eagle = s(own(this.mat.eagle.clone()), 6); k.curse = s(own(this.mat.curse.clone()), 2.6);
    k.portal = m(this.geo.flat, own(this.mat.portal.clone()), 'ItemPortal'); k.portal.position.y = .3;
    k.badge = s(own(this.mat.badge.clone()), 2);   // 頭上的小圖示（充電、提示、幸運草、蟲洞、×2、反射鏡）
    k.all = [k.shield, k.star, k.ice, ...k.flames, ...k.bolts, ...k.rings, k.circle, k.clock, k.flash, ...k.ghosts, ...k.stars, k.eagle, k.curse, k.portal, k.badge];
    this.rigs.set(rig, k);
    return k;
  }
  /* 換地圖時舊的車沒了：清掉 */
  prune() {
    const live = new Set(this.scene.lanes.map(l => l.rig));
    for (const [rig, k] of this.rigs) if (!live.has(rig)) { this.curseBody(k, rig.root, false); k.own.forEach(m => m.dispose()); k.pool.dispose(); this.rigs.delete(rig); }
    for (const c of this.purple.values()) c.dispose();
    this.purple.clear();
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
    for (const o of [...this.slimes, ...this.peels, this.probe]) o.removeFromParent();
  }

  /* 比賽結束或不是分組：全部收起來 */
  clear() {
    if (!this.live) return;
    this.live = false; this.lastT = null;
    for (const [rig, k] of this.rigs) { for (const o of k.all) o.visible = false; k.pool.count = 0; k.pool.update(0, 1); k.last = {}; k.hits.clear(); k.iced = false; this.curseBody(k, rig.root, false); rig.root.scale.setScalar(k.base); }
    this.trail.count = 0; this.trail.update(0, 1);
    for (const [key, o] of this.flying) { o.removeFromParent(); this.flying.delete(key); }
    for (const o of [...this.slimes, ...this.peels]) o.visible = false;
  }
  /* 從車子中間往四面八方噴一把光點 */
  spray(k, n, colours, v, size, life, opt = {}) {
    n = Math.round(n * (this.scene.fxLevel ?? 1));
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), e = rnd(-.2, 1), c = rgb(colours[i % colours.length]), s = rnd(v * .4, v), h = Math.sqrt(Math.max(0, 1 - e * e));
      k.pool.emit(Math.cos(a) * .8, opt.y ?? 1.2, Math.sin(a) * 1.2, Math.cos(a) * h * s, e * s, Math.sin(a) * h * s, rnd(life * .5, life), rnd(size * .6, size), size * .1, c[0], c[1], c[2], 1, opt.g ?? 5, 1.4);
    }
  }
  rate(k, key, n, dt, fn) { k.acc[key] = (k.acc[key] || 0) + n * dt * (this.scene.fxLevel ?? 1); while (k.acc[key] >= 1) { k.acc[key]--; fn(); } }
  /* sim：TeamRace；t：出發後幾秒；lanes 的第 g 條就是第 g 組 */
  update(sim, t) {
    const lanes = this.scene.lanes;
    if (!sim || !lanes.length) { this.clear(); return; }
    this.live = true;
    const dt = this.lastT == null || t < this.lastT ? 0 : Math.min(.1, t - this.lastT); this.lastT = t;
    if ([...this.rigs.keys()].some(r => !lanes.some(l => l.rig === r))) this.prune();
    const view = this.scene.views[0], px = view ? (view.viewport.height || 600) / (2 * Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2))) : 600;
    for (let g = 0; g < 3; g++) if (lanes[g]) this.updateCart(sim, t, dt, lanes[g], g, px);
    this.updateFlights(sim, t, dt, lanes);
    if (this.trail.points.parent !== this.scene.scene) this.scene.scene.add(this.trail.points);
    this.trail.update(dt, px); this.trail.points.visible = this.trail.count > 0;
    this.updateSlimes(sim, t, lanes);
    this.updatePeels(sim, t, lanes);
  }
  updateCart(sim, t, dt, lane, g, px) {
    const k = this.kit(lane.rig), root = lane.rig.root, here = lane.present;
    const on = kind => here ? sim.visual[g].find(v => v.kind === kind && v.at <= t && t < v.until) : null;
    const shield = on('shield'), guard = on('guard'), pop = on('pop'), blocked = on('blocked'), star = on('star'), boost = on('boost'), freeze = on('freeze');
    const slip = here ? sim.carts[g].peels.find(s => s.hit !== null && !s.ignored && s.hit <= t && t < s.hit + ITEM_SHOW.slip) : null;
    const bolt = on('lightning'), shell = on('shell'), banana = slip ? { at: slip.hit, until: slip.hit + ITEM_SHOW.slip } : null, pull = on('pull'), magnet = on('magnet'), rewind = on('rewind'), slime = on('slime'), ink = on('ink');
    const ghosted = on('ghosted'), steal = on('steal'), eagle = on('eagle') || on('eaglemiss'), curse = on('curse');
    const charge = on('charge'), warp = on('warp'), hint = on('hint'), lucky = on('lucky'), double = on('double'), mirror = on('mirror'), reflect = on('reflect');
    const began = (kind, v) => { if (!v || k.last[kind] === v.at) return false; k.last[kind] = v.at; return t - v.at < .6; };
    const sh = k.shield.material.uniforms, st = k.star.material.uniforms;
    sh.uTime.value = st.uTime.value = t;
    /* 打中的瞬間：噴光點 */
    const BURST = [['shell', shell, 90, ['#ff3b30', '#ffb03b', '#fff0a0'], 17, 1.5, 1.1], ['banana', banana, 46, ['#ffd93b', '#fff6b0'], 11, .9, .9], ['freeze', freeze, 60, ['#7fe3ff', '#ffffff'], 12, .9, 1.2],
      ['lightning', bolt, 70, ['#ffe14d', '#bfe6ff', '#ffffff'], 16, .9, .9], ['boost', boost, 60, ['#ff7a1a', '#ffe27a'], 13, 1.2, .9], ['star', star, 80, RAINBOW, 13, 1.1, 1.4, 2],
      ['pop', pop, 55, ['#35c8ff', '#c8f7ff'], 14, .9, .9], ['blocked', blocked, 55, ['#ffd21f', '#ffffff'], 14, .9, .9], ['curse', curse, 60, ['#a012ff', '#ff4df0'], 11, 1.3, 1.2, -2],
      ['slime', slime, 34, ['#57e03c', '#d3ff7a'], 9, .9, .9], ['ink', ink, 34, ['#7a3cc0', '#c9a6ff'], 10, 1, .9], ['steal', steal, 40, ['#ffe14d', '#c9a6ff'], 9, .8, 1.2, -3], ['shield', shield, 40, ['#35c8ff', '#c8f7ff'], 8, .8, .9, 0]];
    for (const [kind, v, n, colours, speed, size, life, grav] of BURST) if (began(kind, v)) this.spray(k, n, colours, speed, size, life, { g: grav });
    if (began('eagle', eagle)) k.claw = eagle.at + .9;
    if (k.claw && t > k.claw) { if (t < k.claw + .4) this.spray(k, 40, ['#ffb347', '#fff1d0', '#c08a4a'], 9, .9, 1.2, { y: 2.4 }); k.claw = 0; }
    if (k.iced && !freeze) this.spray(k, 70, ['#9fe9ff', '#ffffff'], 15, 1, 1);   // 解凍：碎冰
    k.iced = !!freeze;
    for (const s of sim.carts[g]?.slimes || []) {   // 壓到黏液：濺起來
      const key = s.at + ':' + s.d;
      if (s.hit === null || s.hit > t || t - s.hit > .3 || k.hits.has(key)) continue;
      k.hits.add(key); this.spray(k, 24, s.ignored ? ['#ffe14d', '#ffffff'] : ['#57e03c', '#d3ff7a'], 8, .9, .7, { y: .3, g: 9 });
    }
    /* 持續噴的光點：emit(x, y, z, vx, vy, vz, 壽命, 起始大小, 結束大小, r, g, b, a, 重力, 阻力) */
    const pool = k.pool;
    if (star) this.rate(k, 'star', 34, dt, () => { const c = rgb(RAINBOW[Math.floor(Math.random() * 6)]), a = rnd(0, TAU); pool.emit(Math.cos(a) * 2.2, rnd(.2, 3), Math.sin(a) * 2.6, 0, rnd(.5, 2), -rnd(3, 8), rnd(.5, 1), rnd(.5, 1), .1, c[0], c[1], c[2], 1); });
    if (boost) this.rate(k, 'boost', 85, dt, () => { const y = Math.random(); pool.emit(rnd(-1.1, 1.1), rnd(.5, 1.3), -2.6, rnd(-1, 1), rnd(-.3, 1.4), -rnd(9, 18), rnd(.3, .7), rnd(1.2, 2.2), .2, 1, .25 + y * .55, .03 + y * .15, 1, -1.5, 1); });
    if (curse) this.rate(k, 'curse', 30, dt, () => { const a = rnd(0, TAU); pool.emit(Math.cos(a) * 2.2, .1, Math.sin(a) * 2.6, 0, rnd(2, 4.5), 0, rnd(.7, 1.2), rnd(.7, 1.3), .1, .65, Math.random() * .25, 1, .9, 0, .4); });
    if (freeze) this.rate(k, 'ice', 16, dt, () => pool.emit(rnd(-2, 2), rnd(1, 3.4), rnd(-2.4, 2.4), 0, -rnd(.4, 1.2), -rnd(.5, 2), rnd(.7, 1.3), rnd(.25, .6), .1, .8, .96, 1, 1));
    if (bolt) this.rate(k, 'zap', 26, dt, () => { const a = rnd(0, TAU); pool.emit(Math.cos(a) * 1.6, rnd(.2, 2), Math.sin(a) * 2, Math.cos(a) * 4, rnd(-1, 4), Math.sin(a) * 4, rnd(.12, .3), rnd(.4, .9), .1, .75, .9, 1, 1); });
    if (magnet || pull) this.rate(k, 'mag', 50, dt, () => { const a = rnd(0, TAU), red = Math.random() < .5; pool.emit(Math.cos(a) * 3, 1.2 + Math.sin(a) * 2, rnd(-2, 2), -Math.cos(a) * 3, -Math.sin(a) * 2, magnet ? 9 : -9, rnd(.3, .6), rnd(.6, 1), .1, red ? 1 : .3, .3, red ? .5 : 1, 1); });
    if (rewind) this.rate(k, 'rew', 60, dt, () => { const a = rnd(0, TAU); pool.emit(Math.cos(a) * 5, 1.4 + rnd(-.5, 2.5), Math.sin(a) * 5, -Math.cos(a) * 8 + Math.sin(a) * 6, 0, -Math.sin(a) * 8 - Math.cos(a) * 6, .6, rnd(.6, 1), .2, .45, .75, 1, 1); });
    if (ghosted) this.rate(k, 'gh', 34, dt, () => pool.emit(rnd(-1.4, 1.4), 1, rnd(-2, 2), rnd(-.6, .6), rnd(5, 10), 0, rnd(.5, 1), rnd(.5, .9), .1, 1, .85, .3, 1));
    pool.update(dt, px); pool.points.visible = pool.count > 0;

    // 護盾：待命時淡淡一層六角格；第一次被攻擊時亮起來，3 秒內慢慢消失，擋到東西會震一下
    k.shield.visible = !!(shield || guard);
    if (k.shield.visible) {
      const hit = pop ? Math.max(0, 1 - (t - pop.at) / .5) : 0, grow = shield && !guard ? smooth(shield.at, shield.at + .35, t) : 1;
      k.shield.scale.setScalar(Math.max(.05, grow) * (1 + (guard ? .08 : Math.sin(t * 3) * .03) + hit * .25));
      sh.uAlpha.value = guard ? .35 + .75 * (1 - (t - guard.at) / (guard.until - guard.at)) : .5 + (shield ? 1 - smooth(shield.at, shield.at + 1, t) : 0) * .5; sh.uHit.value = hit;
    }
    // 無敵星星：七彩光罩＋繞著車轉的星星（翻車、打滑時變成頭暈的星星）
    k.star.visible = !!star;
    if (star) { k.star.scale.setScalar((1.04 + Math.sin(t * 9) * .05) * smooth(star.at, star.at + .25, t) + .01); st.uAlpha.value = star.until - t < 1.5 ? .45 + .55 * Math.abs(Math.sin(t * 10)) : 1; }   // 快結束時閃爍
    const dizzy = banana || shell;
    k.stars.forEach((s, i) => {
      s.visible = !!(star || dizzy);
      if (!s.visible) return;
      const a = t * (star ? 3.4 : 7) + i * TAU / 5, r = star ? 3 : 1.5;
      s.position.set(Math.cos(a) * r, star ? 1.5 + Math.sin(t * 4 + i) * .8 : 3.5 + Math.sin(a) * .15, Math.sin(a) * r); s.scale.setScalar(star ? 1.15 : .8);
    });
    // 火箭蘑菇：兩道大火焰
    for (const f of k.flames) {
      f.visible = !!boost;
      if (!boost) continue;
      const w = f.userData.w, a = smooth(boost.at, boost.at + .15, t) * (1 - smooth(boost.until - .35, boost.until, t));
      f.scale.set((w + .12 * Math.sin(t * 43)) * .95, (w + .12 * Math.sin(t * 37)) * .95, a * (1.35 + .3 * Math.sin(t * 31)) * (w < 1 ? .7 : 1) + .01);
    }
    // 冰塊：整台變冰塊，直到 5 秒結束或用無敵星星解凍；快結束時抖動
    k.ice.visible = !!freeze;
    if (freeze) { const s = smooth(freeze.at, freeze.at + .22, t); k.ice.scale.setScalar(.3 + .7 * s + .12 * Math.sin(s * Math.PI)); k.ice.rotation.z = freeze.until - t < .8 ? Math.sin(t * 70) * .05 : 0; }
    // 閃電：三條輪流閃
    k.bolts.forEach((b, i) => { b.visible = !!bolt && t < bolt.at + .75 && Math.floor((t - bolt.at) * 18) % 3 === i; });
    // 降級卡：車身閃紫光、腳下魔法陣、車頂小惡魔
    this.curseBody(k, root, !!curse, t);
    k.curse.visible = k.circle.visible = !!curse;
    if (curse) {
      const fade = smooth(curse.at, curse.at + .3, t) * (1 - smooth(curse.until - .4, curse.until, t));
      k.curse.position.set(Math.sin(t * 2.2) * 1.1, 3.9 + Math.sin(t * 3.1) * .3, 0); k.curse.material.opacity = fade;
      const s = 9 * (1 + .6 * (1 - smooth(curse.at, curse.at + .5, t))); k.circle.scale.set(s, 1, s); k.circle.rotation.y = t * 1.4; k.circle.material.opacity = fade * (.75 + .25 * Math.sin(t * 8));
    }
    // 時光倒轉：車頂的大時鐘倒著轉
    k.clock.visible = !!rewind;
    if (rewind) { const p = (t - rewind.at) / (rewind.until - rewind.at); k.clock.rotation.set(0, Math.PI, -p * p * 22); k.clock.scale.setScalar(5 * smooth(0, .15, p) * (1 + smooth(.85, 1, p) * .8) + .01); k.clock.material.opacity = 1 - smooth(.85, 1, p); }
    // 老鷹：俯衝到車上，叼了卡片往上飛走
    k.eagle.visible = !!eagle;
    if (eagle) {
      const p = (t - eagle.at) / (eagle.until - eagle.at), down = Math.min(1, p / .4), up = Math.max(0, (p - .4) / .6);
      k.eagle.position.set((1 - down) * 9 - up * 10, 2.8 + (1 - down) * (1 - down) * 11 + up * 10, 0);
      k.eagle.scale.set(6.5, 6.5 * (.78 + .22 * Math.sin(t * 22)), 1); k.eagle.material.opacity = 1 - smooth(.8, 1, p);
    }
    // 幽靈：被偷的車上三隻幽靈繞著飛走；偷到的車上幽靈帶著光點飄下來
    const gh = ghosted || steal;
    k.ghosts.forEach((s, i) => {
      s.visible = !!gh && (i === 0 || !!ghosted);
      if (!s.visible) return;
      const p = (t - gh.at) / (gh.until - gh.at), a = p * 7 + i * TAU / 3, r = ghosted ? 2.4 - p * 1.4 : .8;
      s.position.set(Math.cos(a) * r, ghosted ? 1.6 + p * 8 : 9 - p * 6.5, Math.sin(a) * r * (ghosted ? 1 : .4)); s.material.opacity = Math.sin(Math.min(1, p) * Math.PI) * .95;
    });

    /* 震波：地上往外擴的光圈；中間一團閃光 */
    // 新卡：出手瞬間噴光點、持續的光點、頭上的小圖示、蟲洞漩渦
    for (const [kind, v, n, colours, speed, size, life, grav] of [['charge', charge, 60, ['#7dff4d', '#e8ff5a', '#ffffff'], 12, 1, 1, -3], ['warp', warp, 90, ['#9a6bff', '#7fe9ff', '#ffffff'], 16, 1.1, 1],
      ['hint', hint, 30, ['#fff3a0', '#ffd84d'], 8, .8, .9], ['lucky', lucky, 40, ['#5be37d', '#ffe14d'], 9, .9, 1.1, -2], ['double', double, 60, ['#ffd21f', '#ff8be0', '#ffffff'], 12, 1, 1.2],
      ['mirror', mirror, 40, ['#d8f3ff', '#7fd4ff'], 9, .9, .9], ['reflect', reflect, 80, ['#ffffff', '#9fe0ff', '#5fc8ff'], 17, 1.1, .9]]) if (began(kind, v)) this.spray(k, n, colours, speed, size, life, { g: grav });
    if (warp && t - warp.at < 1.2) this.rate(k, 'warp', 90, dt, () => { const a = rnd(0, TAU), r = rnd(1.5, 3.5); pool.emit(Math.cos(a) * r, rnd(.2, 2.5), Math.sin(a) * r, -Math.sin(a) * 6 - Math.cos(a) * 3, rnd(-.5, 1), Math.cos(a) * 6 - Math.sin(a) * 3, rnd(.4, .8), rnd(.6, 1.2), .1, .6 + Math.random() * .4, .5, 1, 1, 0, .6); });
    if (charge && t - charge.at < 1.4) this.rate(k, 'chg', 50, dt, () => pool.emit(rnd(-1.6, 1.6), rnd(0, .6), rnd(-2, 2), 0, rnd(4, 8), 0, rnd(.5, .9), rnd(.5, 1), .1, .5, 1, .3, 1, 0, .5));
    if (double) this.rate(k, 'dbl', 10, dt, () => pool.emit(rnd(-1.6, 1.6), rnd(.5, 2.5), rnd(-2.2, 2.2), 0, rnd(1, 2.5), -rnd(1, 3), rnd(.6, 1), rnd(.4, .8), .1, 1, .8, .2, 1, 0, .4));
    k.portal.visible = !!(warp && t - warp.at < 1.6);
    if (k.portal.visible) { const p = (t - warp.at) / 1.6, s = 10 * Math.sin(Math.min(1, p) * Math.PI) + .01; k.portal.scale.set(s, 1, s); k.portal.rotation.y = -t * 6; }
    const flick = [charge, hint, lucky, warp, reflect].filter(v => v && t - v.at < 1.6).sort((a, b) => b.at - a.at)[0];
    const badge = flick ? (flick.kind === 'reflect' ? 'mirror' : flick.kind) : double ? 'x2' : mirror ? 'mirror' : null, bm = k.badge.material;
    k.badge.visible = !!badge;
    if (badge) {
      if (bm.map !== this.mat.icons[badge]) { bm.map = this.mat.icons[badge]; bm.needsUpdate = true; }
      if (flick) { const p = (t - flick.at) / 1.6; k.badge.position.set(0, 3.2 + p * 3, 0); k.badge.scale.setScalar(3.2 * smooth(0, .15, p) * (1 + .15 * Math.sin(t * 12)) + .01); bm.opacity = 1 - smooth(.75, 1, p); }
      else if (badge === 'x2') { k.badge.position.set(2.7, 2.3 + Math.sin(t * 3) * .25, 0); k.badge.scale.setScalar(2.4 + .2 * Math.sin(t * 6)); bm.opacity = double.until - t < 3 ? .5 + .5 * Math.abs(Math.sin(t * 8)) : 1; }
      else { const a = t * 1.6; k.badge.position.set(Math.cos(a) * 2.6, 2.2 + Math.sin(t * 2.3) * .3, Math.sin(a) * 3); k.badge.scale.setScalar(1.9); bm.opacity = .95; }
    }
    const waves = [[charge, '#7dff4d', 7], [warp, '#b45cff', 10], [double, '#ffd21f', 8], [reflect, '#bfe9ff', 10], [mirror, '#9fdcff', 6], [shell, '#ffb03b', 11], [bolt, '#bfe6ff', 12], [freeze, '#9fe9ff', 8], [boost, '#ff9f1a', 7], [star, '#ffe14d', 9], [pop, '#5fd8ff', 8], [blocked, '#ffd21f', 8], [curse, '#c04dff', 8], [banana, '#ffe14d', 6], [magnet, '#ff5d9a', 7], [pull, '#7fa0ff', 7], [rewind, '#7fb4ff', 8], [slime, '#7dff4d', 5], [steal, '#ffd34d', 5]]
      .filter(([v]) => v && t - v.at < 1.1).sort((a, b) => b[0].at - a[0].at);
    k.rings.forEach((r, i) => {
      const w = waves[i >> 1], p = w ? (t - w[0].at - (i & 1) * .16) / .75 : 1;
      r.visible = p > 0 && p < 1;
      if (!r.visible) return;
      const s = 1 + (1 - Math.pow(1 - p, 3)) * w[2];
      r.position.y = .25 + (i & 1) * .5; r.scale.set(s, 1, s); r.material.color.set(w[1]); r.material.opacity = (1 - p) * .95;
    });
    const w = waves[0], fp = w ? (t - w[0].at) / .42 : 1;
    k.flash.visible = fp < 1;
    if (fp < 1) { k.flash.material.color.set(w[1]); k.flash.material.opacity = (1 - fp) * .95; k.flash.scale.setScalar(5 + fp * w[2] * 1.1); }

    // 車身動作：閃電縮小、龜殼炸飛翻車、香蕉打滑轉圈、磁力搖晃
    const shrink = bolt ? 1 - .42 * smooth(bolt.at, bolt.at + .4, t) * (1 - smooth(bolt.until - .5, bolt.until, t)) : 1, squash = boost ? .06 * Math.sin(t * 45) * Math.max(0, 1 - (t - boost.at) / .8) : 0;
    root.scale.set(k.base * shrink * (1 - squash), k.base * shrink * (1 + squash), k.base * shrink * (1 + squash));
    if (shell) { const p = Math.min(1, t - shell.at); root.position.y += Math.sin(p * Math.PI) * 2.6; root.rotateX(-TAU * smooth(0, .95, p)); root.rotateZ(Math.sin(p * Math.PI) * .35); }
    if (banana) root.rotateY(TAU * 2 * smooth(banana.at, banana.at + 1.3, t));
    if (pull) root.rotateZ(Math.sin((t - pull.at) * 30) * .1 * (1 - (t - pull.at) / 1.2));
    if (freeze) root.position.y += Math.sin(t * 60) * .025;   // 冷到發抖
  }
  updateFlights(sim, t, dt, lanes) {
    const keep = new Set(), V = this._v ??= { a: new THREE.Vector3(), b: new THREE.Vector3(), p: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
    const level = this.scene.fxLevel ?? 1, T = this.trail;
    sim.flights.forEach((f, i) => {
      if (t < f.launch || t > f.at) return;
      const A = lanes[f.from], B = lanes[f.to];
      if (!A?.present || !B?.present || A.riftTrack || B.riftTrack) return;   // 有人在異次元就不畫飛行
      const key = i + ':' + f.it;
      keep.add(key);
      let o = this.flying.get(key);
      if (!o) { o = this.projectile(f.it); this.scene.scene.add(o); this.flying.set(key, o); }
      A.rig.root.getWorldPosition(V.a); B.rig.root.getWorldPosition(V.b);
      if (f.it === 'banana' && this.scene.trackPose(B, (B.distance || 0) + PEEL_AHEAD, this.probe)) { this.probe.updateWorldMatrix(true, false); this.probe.getWorldPosition(V.b); V.b.y -= 1; }   // 飛到對方前方的落點
      const p = (t - f.launch) / Math.max(.01, f.at - f.launch), [c1, c2] = (TRAIL[f.it] || ['#ffffff', '#ffffff']).map(rgb);
      if (f.it === 'magnet') {   // 磁力：兩台車之間一道光束，光點沿著光束跑
        const len = V.a.distanceTo(V.b), w = 1.6 + Math.sin(t * 30) * .7;
        o.position.copy(V.a).lerp(V.b, .5); o.position.y += 1.4;
        o.scale.set(w, len, w); o.quaternion.setFromUnitVectors(V.up, V.p.copy(V.b).sub(V.a).normalize());
        for (let n = 160 * dt * level; n > 0; n--) { const c = Math.random() < .5 ? c1 : c2; V.p.copy(V.b).lerp(V.a, Math.random()); T.emit(V.p.x + rnd(-.6, .6), V.p.y + 1.4 + rnd(-.6, .6), V.p.z + rnd(-.6, .6), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(.2, .45), rnd(.8, 1.6), .1, c[0], c[1], c[2], 1); }
        return;
      }
      o.position.copy(V.a).lerp(V.b, f.it === 'eagle' ? p : p * p * .35 + p * .65);   // 越飛越快
      o.position.y += 1 + Math.sin(p * Math.PI) * (f.it === 'banana' ? 9 : f.it === 'slime' ? 8 : f.it === 'curse' || f.it === 'ghost' ? 5 : 3.5);
      if (f.it === 'ghost' || f.it === 'curse') { o.position.x += Math.sin(t * 9) * 1.3; o.position.y += Math.cos(t * 7) * .6; }
      o.rotation.set(t * 9, t * 13, 0);
      o.userData.halo?.scale.setScalar(4.6 + Math.sin(t * 26) * .9);
      for (let n = 120 * dt * level; n > 0; n--) { const c = Math.random() < .55 ? c1 : c2; T.emit(o.position.x + rnd(-.3, .3), o.position.y + rnd(-.3, .3), o.position.z + rnd(-.3, .3), rnd(-1.4, 1.4), rnd(-1, 1.6), rnd(-1.4, 1.4), rnd(.35, .8), rnd(1, 2), .1, c[0], c[1], c[2], .95, 0, .6); }
    });
    for (const [key, o] of this.flying) if (!keep.has(key)) { o.userData.halo?.material.dispose(); o.removeFromParent(); this.flying.delete(key); }
  }
  projectile(it) {
    const g = new THREE.Group(), mesh = (geo, mat, s = 1) => { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(s); g.add(m); return m; }, spr = (mat, x, y = x) => { const s = new THREE.Sprite(mat); s.scale.set(x, y, 1); g.add(s); };
    if (it === 'magnet') mesh(this.geo.beam, this.mat.beam);
    else {
      const halo = g.userData.halo = new THREE.Sprite(this.mat.glow.clone()); halo.material.color.set((TRAIL[it] || ['#ffffff'])[0]); halo.material.opacity = .85; g.add(halo);
      if (it === 'shell') { mesh(this.geo.shell, this.mat.shell, 1.5); mesh(this.geo.band, this.mat.band, 1.5).rotation.x = Math.PI / 2; }
      else if (it === 'banana') mesh(this.geo.banana, this.mat.banana, 1.6);
      else if (it === 'lightning') spr(this.mat.bolts[0], 2.4, 8);
      else if (it === 'ink') mesh(this.geo.shell, this.mat.ink, 1.4);
      else if (it === 'ghost') spr(this.mat.ghost, 4);
      else if (it === 'eagle') spr(this.mat.eagle, 6);
      else if (it === 'curse') spr(this.mat.curse, 3.4);
      else if (it === 'slime') mesh(this.geo.slime, this.mat.slime);
      else mesh(this.geo.shard, this.mat.shard, 1.3);
    }
    g.traverse(o => { o.frustumCulled = false; });
    g.name = 'ItemFlight';
    return g;
  }
}
