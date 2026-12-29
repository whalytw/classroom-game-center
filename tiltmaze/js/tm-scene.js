/* 滾球迷宮 — 3D 畫面：12 種主題 × 5 種畫風、20 種球、中繼站與終點。
   座標與關卡相同（x 右、y 上、z 朝鏡頭），鏡頭固定在正上方。牆的影子只算一次，平板比較順。
   牆是沿著折線拉出來的帶子，直的、斜的、彎的都用同一套。
   色鉛筆、粉彩、卡通、油畫的貼圖用程式一筆一筆畫（自製，.dev/tm-pencil.html），寫實的貼圖由自製 Blender 材質烘焙；模型全部用程式產生。 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from '../../railway/vendor/BufferGeometryUtils.js';
import { BALL_R, HOLE_R, WALL, PORTAL_R, DECK } from './tm-levels.js?v=tm19';
import { makeGears } from './tm-gears.js?v=tm19';
import { petsReady } from './tm-guard-view.js?v=tm19';

const asset = p => new URL(`../assets/${p}?v=tm19`, import.meta.url).href;
/* floor、abyss 用貼圖；其餘是顏色：cap 牆頂（兩色＝條紋）、wall 牆側、ink 外框線、body 地板側面與洞壁、deck 高架橋、leaf 被風吹起來的東西 */
export const THEMES = {
  wood: { name: '木工坊', cap: '#d98b4a', wall: '#b56a35', ink: '#5b3420', body: '#a8693d', deck: '#8fd0c4', leaf: ['#f7d8a2', '#eab974'], abyssZ: -4 },
  sky: { name: '天空遺跡', cap: '#93d465', wall: '#6aae4b', ink: '#3d6340', body: '#c4a27a', deck: '#a9c9ff', leaf: ['#b9e58d', '#ffffff'], abyssZ: -9 },
  neon: { name: '霓虹太空站', cap: '#6ff3ee', wall: '#4b46a8', ink: '#231c5c', body: '#3c3590', deck: '#c78bf0', leaf: ['#ffe98a', '#ff9fd0'], abyssZ: -8, glow: 1 },
  candy: { name: '糖果王國', cap: ['#ff6f9c', '#fffafa'], wall: '#f79ab8', ink: '#a8435f', body: '#d28a5c', deck: '#9be8d2', leaf: ['#ffd36a', '#b9a2f5'], abyssZ: -4 },
  ice: { name: '冰雪世界', cap: '#ffffff', wall: '#9ed2f2', ink: '#3a76ad', body: '#6fb0de', deck: '#ffd9a0', leaf: ['#ffffff', '#d9f1ff'], abyssZ: -6, start: '#0a63d8' },
  sea: { name: '海底神殿', cap: '#ffd166', wall: '#33b0a5', ink: '#17646a', body: '#43a39c', deck: '#ffb79a', leaf: ['#ffffff', '#c9f5f2'], abyssZ: -6 },
  egypt: { name: '古埃及', cap: ['#4a7fd0', '#ffd45c'], wall: '#d99a4e', ink: '#7a4822', body: '#c17f42', deck: '#9adfc9', leaf: ['#fde0a0', '#f3c36d'], abyssZ: -4.5 },
  volcano: { name: '火山熔岩', cap: '#ffa042', wall: '#a35a5f', ink: '#4a2532', body: '#7d4a56', deck: '#ffdc7a', leaf: ['#ffd069', '#ff7a4d'], abyssZ: -5, glow: 1 },
  forest: { name: '童話森林', cap: '#c98f5c', wall: '#93613c', ink: '#4c3221', body: '#8f6a45', deck: '#ffcf9e', leaf: ['#a5d885', '#ffb84d'], abyssZ: -4 },
  dino: { name: '恐龍樂園', cap: '#fff7e4', wall: '#dcc49a', ink: '#6a4f36', body: '#b98a58', deck: '#a5dcf0', leaf: ['#7cc46a', '#d5ec8f'], abyssZ: -4.5 },
  desk: { name: '文具世界', cap: '#ffcb3d', wall: '#f0a03c', ink: '#3d4270', body: '#c9d2ea', deck: '#b9ecd0', leaf: ['#ffffff', '#ffc0d6'], abyssZ: -4 },
  sakura: { name: '櫻花庭園', cap: '#f2705c', wall: '#cc4a47', ink: '#6b2a36', body: '#b98068', deck: '#cfe39a', leaf: ['#ffc4d6', '#ffe3ec'], abyssZ: -5 }
};
const WALL_H = .5;
/* 畫風（老師在設定頁選，全班相同）：dir 貼圖資料夾、paint 牆和裝飾共用的筆觸、ink 外框線粗細（0＝沒有）、wob 線條抖動、scrib 圖示上的筆觸、tone 把主題顏色調成這種畫風 */
export const STYLES = {
  pencil: { name: '色鉛筆', dir: '', paint: 'pencil', ink: 1, wob: 1, scrib: 1 },
  real: { name: '寫實', dir: 'real/', ink: 0, wob: 0, scrib: 0, tone: c => sat(c, .92).multiplyScalar(.8) },
  photo: { name: '照片', dir: 'photo/', ink: 0, wob: 0, scrib: 0, tone: c => sat(c, .95).multiplyScalar(.78) },
  pastel: { name: '粉彩', dir: 'pastel/', paint: 'paint', ink: .8, wob: 1.3, scrib: .6, tone: c => sat(c, .9).lerp(new THREE.Color('#fff8f2'), .2), inkTone: c => sat(c, .8).lerp(new THREE.Color('#d8c4c8'), .42) },
  toon: { name: '卡通', dir: 'toon/', paint: 'paint', ink: 1.35, wob: 0, scrib: 0, tone: c => sat(c, 1.2), inkTone: c => c.multiplyScalar(.45), toon: 1 },
  oil: { name: '油畫', dir: 'oil/', paint: 'paint', ink: .7, wob: 1.8, scrib: 1.6, tone: c => sat(c, 1.12).multiplyScalar(.96), inkTone: c => c.multiplyScalar(.75) }
};
export const STYLE_IDS = Object.keys(STYLES);
const sat = (c, k) => { const g = c.r * .3 + c.g * .59 + c.b * .11; c.r = Math.max(0, g + (c.r - g) * k); c.g = Math.max(0, g + (c.g - g) * k); c.b = Math.max(0, g + (c.b - g) * k); return c; };
/* 寫實畫風的材質：wall／cap／body 有寫顏色的用顏色，沒寫的用貼圖；cap 是牆頭壓條寬度（0＝沒有） */
const REAL = {
  wood: { deck: '#79c7f0', cap: 0, tint: '#a08874', rim: '#3b2012', sun: ['#ffdfb8', 3], hemi: ['#ffe9cf', '#6b4a30', 1.5], grain: 1 },
  sky: { deck: '#8fc4ff', cap: .15, tint: '#ffffff', rim: '#6d5c3c', sun: ['#fff0d2', 2.9], hemi: ['#dcecff', '#a89a78', 1.7] },
  neon: { deck: '#c79bff', cap: .05, capColor: '#35e4ff', wallColor: '#18204a', bodyColor: '#141a33', tint: '#ffffff', rim: '#ff2f6d', glow: 1, sun: ['#c4d4ff', 1.5], hemi: ['#7488d8', '#30205a', 1.5] },
  candy: { deck: '#8ff0e0', cap: 0, stripe: ['#ff3b6b', '#fffafa'], tint: '#f4e4ec', rim: '#7a3f22', sun: ['#fff4ea', 2.5], hemi: ['#fff0f6', '#d8a090', 1.7] },
  ice: { deck: '#ffd08a', cap: .11, capColor: '#ffffff', tint: '#c8d8ea', rim: '#1f5f96', sun: ['#fff6ec', 2.5], hemi: ['#e4f2ff', '#6fa4cc', 1.6], rough: .25 },
  sea: { deck: '#ffb08c', cap: .08, tint: '#c8dcdc', rim: '#0d4a55', sun: ['#ffffff', 2.6], hemi: ['#e0fbff', '#4a8c90', 1.6] },
  egypt: { deck: '#7fdccb', cap: .09, capStripe: ['#1b4fa0', '#ffc83d'], tint: '#c8ac90', rim: '#5b3513', sun: ['#ffe2b0', 3], hemi: ['#fff0d0', '#a87a48', 1.4] },
  volcano: { deck: '#ffd06a', cap: .1, capGlow: 1, bodyGlow: 1, tint: '#ffe0d0', rim: '#ff5a14', glow: 1, sun: ['#ffe4d0', 2.7], hemi: ['#ffdcc8', '#7a3020', 1.7] },
  forest: { deck: '#ffc48a', cap: .09, tint: '#d8dcc8', rim: '#3a2a18', sun: ['#fff2d4', 2.9], hemi: ['#eaf6dc', '#5a6a3c', 1.6], grain: 1 },
  dino: { deck: '#8fd4f0', cap: .1, tint: '#dcdcc4', rim: '#5a4028', sun: ['#fff0cc', 2.9], hemi: ['#f2f6dc', '#7a7040', 1.5] },
  desk: { deck: '#a6e4c4', cap: .05, tint: '#e0d8d0', rim: '#4a4e60', sun: ['#fff6e8', 2.5], hemi: ['#f0f4ff', '#a0907c', 1.6], grain: 1 },
  sakura: { deck: '#c4dc8c', cap: .08, tint: '#ffffff', rim: '#3c2420', sun: ['#fff2e4', 2.7], hemi: ['#fff0f0', '#8a9a90', 1.6], grain: 1 }
};
/* 照片畫風：像用微距鏡頭拍一座真的桌上迷宮。和「寫實」共用流程，另外加上：表面凹凸（-h 貼圖）、柔和陰影、牆角暗部、攝影棚反光、失焦的實景背景、底片色調與暗角
   bump 各部位的凹凸深度（格）、coat 亮漆、shine 各部位的粗糙度、sun／hemi 光線、ev 曝光 */
const PHOTO = Object.fromEntries(Object.entries({
  wood: { bump: { floor: .006, wall: .008 }, shine: { floor: .42, wall: .34 }, sun: ['#ffe0b8', 3.1], hemi: ['#cfdcf2', '#5a4028', .55] },
  sky: { cap: .1, metal: 1, bump: { floor: .008, wall: .006, cap: .003 }, shine: { floor: .6, wall: .45, cap: .3 }, sun: ['#fff0d6', 3.3], hemi: ['#cfe2ff', '#9a8c70', .75] },
  neon: { ev: 1.18, wallColor: 0, bodyColor: 0, coat: 1, bump: { floor: .004, wall: .002 }, shine: { floor: .36, wall: .16 }, sun: ['#aebcff', 1.7], hemi: ['#5f74d8', '#5a1a6a', .9] },
  candy: { coat: 1, bump: { floor: .016 }, shine: { floor: .8, wall: .16 }, sun: ['#fff2e2', 3], hemi: ['#ffeaf2', '#d09a88', .75] },
  ice: { capColor: 0, coat: .6, rough: 0, bump: { floor: .006, wall: .008, cap: .02 }, shine: { floor: .3, wall: .16, cap: .9 }, sun: ['#fff0dc', 2.9], hemi: ['#cfe4ff', '#5c92bc', .8] },
  sea: { bump: { floor: .014, wall: .014, cap: .012 }, shine: { floor: .85, wall: .4, cap: .55 }, sun: ['#eafff8', 3], hemi: ['#b8f0f0', '#3a7c80', .8] },
  egypt: { bump: { floor: .014, wall: .02 }, shine: { floor: .85, wall: .85, cap: .28 }, sun: ['#ffdca6', 3.6], hemi: ['#c8d6f0', '#a07040', .55] },
  volcano: { bump: { floor: .014, wall: .035 }, shine: { floor: .75, wall: .6 }, sun: ['#ffd9c0', 2.9], hemi: ['#d8b8b8', '#c03a10', .8] },
  forest: { bump: { floor: .016, wall: .05, cap: .05 }, shine: { floor: .9, wall: .85, cap: .9 }, sun: ['#fff0c8', 3.4], hemi: ['#cfe6c8', '#4a5a30', .65] },
  dino: { bump: { floor: .016, wall: .02, cap: .05 }, shine: { floor: .9, wall: .75, cap: .9 }, sun: ['#fff0c6', 3.4], hemi: ['#d4e6d0', '#6a6034', .65] },
  desk: { ev: 1.12, coat: .8, bump: { floor: .006, wall: .003, cap: .005 }, shine: { floor: .92, wall: .28, cap: .45 }, sun: ['#fff2de', 2.7], hemi: ['#dde6f8', '#a89078', .7] },
  sakura: { coat: 1, bump: { floor: .016, wall: .002, cap: .006 }, shine: { floor: .9, wall: .2, cap: .4 }, sun: ['#fff0e0', 3.1], hemi: ['#dfe6f4', '#7a8a80', .7] }
}).map(([id, o]) => [id, { ...REAL[id], tint: '#ffffff', photo: 1, ...o }]));
const PARTS = { wood: 'floor wall body', sky: 'floor wall cap body', neon: 'floor wall body', candy: 'floor body', egypt: 'floor wall body' };   // 其他主題四個部位都有貼圖
export const THEME_IDS = Object.keys(THEMES);
/* 名稱、粗糙度、金屬、清漆、自發光 */
/* 名稱、粗糙度、金屬感、亮漆、自體發光、材質（滾動與撞牆的聲音、痕跡） */
export const BALLS = [['鋼珠', .2, .35, .6, .12, 'metal'], ['黃金球', .22, .35, .6, .18, 'metal'], ['玻璃彈珠', .08, 0, 1, .1, 'glass'], ['水晶球', .08, 0, 1, .2, 'glass'], ['木球', .45, 0, .4, .05, 'wood'], ['籃球', .65, 0, 0, .05, 'rubber'], ['足球', .4, 0, .3, .05, 'rubber'], ['網球', .9, 0, 0, .05, 'rubber'], ['棒球', .6, 0, 0, .05, 'wood'], ['黑八撞球', .08, 0, 1, .05, 'glass'],
  ['保齡球', .1, 0, 1, .15, 'wood'], ['地球', .45, 0, .3, .12, 'wood'], ['月球', .9, 0, 0, .1, 'wood'], ['太陽', .8, 0, 0, .9, 'soft'], ['西瓜', .35, 0, .4, .08, 'rubber'], ['棒棒糖', .15, 0, 1, .1, 'glass'], ['雪球', .9, 0, 0, .15, 'soft'], ['熔岩球', .7, 0, 0, .7, 'wood'], ['微笑球', .25, 0, .7, .12, 'rubber'], ['經緯球', .3, 0, .6, .1, 'metal'],
  // 收藏球（21～30）：達成條件才拿得到，見 tm-album.js
  ['彩虹球', .2, 0, .9, .14, 'glass'], ['星空球', .2, 0, .9, .3, 'glass'], ['恐龍蛋', .7, 0, .2, .08, 'wood'], ['埃及寶球', .3, .25, .6, .14, 'metal'], ['甜甜圈球', .35, 0, .6, .1, 'rubber'], ['閃電球', .25, 0, .8, .4, 'metal'], ['冰晶球', .08, 0, 1, .22, 'glass'], ['櫻花球', .4, 0, .5, .12, 'soft'], ['齒輪球', .3, .4, .5, .12, 'metal'], ['馬戲球', .3, 0, .7, .12, 'rubber']];
export const thumb = (id, style = 'pencil') => asset(`thumbs/${typeof id === 'number' ? 'ball' + (id + 1) : (STYLES[style]?.dir || '') + id}.jpg`);

export const ballTexture = i => texture(`balls/${i + 1}.jpg`);
const loader = new THREE.TextureLoader(), texCache = new Map();
function texture(name, raw) {
  if (!texCache.has(name)) texCache.set(name, loader.loadAsync(asset(name)).then(t => { t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }).catch(e => { texCache.delete(name); console.warn('貼圖載入失敗', name, e); return null; }));
  return texCache.get(name);
}
function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let SK = 1;   // 目前畫風的筆觸強度（圖示、條紋用）
function stripes([a, b]) { const t = canvasTex(64, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b; g.fillRect(s / 2, 0, s / 2, s); scribble(g, s, .5); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/* 在畫好的圖上疊幾筆深淺不同的色鉛筆（只疊在有顏色的地方） */
function scribble(g, s, k = 1) { if (!SK) return; k *= Math.min(1, SK); g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round'; for (let i = 0; i < s * .55; i++) { const x = hash(i, 1) * s * 1.2 - s * .1, y = hash(i, 2) * s * 1.2 - s * .1, l = s * (.05 + hash(i, 3) * .09); g.strokeStyle = i % 5 < 3 ? `rgba(255,255,255,${.26 * k})` : `rgba(50,30,60,${.12 * k})`; g.lineWidth = s * (.005 + hash(i, 4) * .007) * (SK > 1 ? 2.4 : 1); g.beginPath(); g.moveTo(x - l, y + l * .8); g.lineTo(x + l, y - l * .8); g.stroke(); } g.restore(); }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/* 只留 position、normal、uv、color，不用索引，才能全部合併成一個模型 */
function flat(geo, uv, tint = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, U = new Float32Array(n * 2), C = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [a, b] = uv ? uv(p.getX(i), p.getY(i), p.getZ(i)) : [0, 0]; U[i * 2] = a; U[i * 2 + 1] = b; }
  if (tint.isColor) for (let i = 0; i < n; i++) tint.toArray(C, i * 3); else C.fill(tint);
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', p); o.setAttribute('normal', g.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return o;
}

/* 沿著一條折線做出固定寬度的帶子（牆、壓條、深淵邊線）：兩端多出 ext，轉折處斜接 */
function edgesOf(p, half, ext) {
  const L = [], R = [], n = p.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < n; i++) {
    const u = dir(p[Math.max(0, i - 1)], p[Math.max(1, i)]), v = dir(p[Math.min(n - 2, i)], p[Math.min(n - 1, i + 1)]), nx = -(u[1] + v[1]), ny = u[0] + v[0], l = Math.hypot(nx, ny) || 1, k = half / Math.max(.5, l / 2), e = i === 0 ? -ext : i === n - 1 ? ext : 0, x = p[i][0] + u[0] * e, y = p[i][1] + u[1] * e;
    L.push([x + nx / l * k, y + ny / l * k]); R.push([x - nx / l * k, y - ny / l * k]);
  }
  return [L, R];
}
function outline(p, half, ext) {
  const [L, R] = edgesOf(p, half, ext), s = new THREE.Shape(); [...R, ...L.reverse()].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s;
}
/* 拿掉幾乎在同一直線上的點：看起來一樣，平板少畫很多三角形 */
function thin(p, tol = .007) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = l < .01 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((p[i][0] - a[0]) * (b[1] - a[1]) - (p[i][1] - a[1]) * (b[0] - a[0])) / l; if (d > m) { m = d; k = i; } } return m <= tol ? [a, b] : [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)]; }
/* 手繪感：線條切成小段、每點偏一點點 */
function wobble(p, k = .0065, step = .3) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); for (let j = 1; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n, e = i === p.length - 1 && j === n ? 0 : (hash(x * 3.1, y * 2.3) - .5) * 2 * k; o.push([x - (b[1] - a[1]) / (l || 1) * e, y + (b[0] - a[0]) / (l || 1) * e]); } } return o; }
const strip = (p, w, z, ext = w / 2) => new THREE.ShapeGeometry(outline(p, w / 2, ext)).translate(0, 0, z);
const ribbon = (p, width, z0, z1, b = .028, ext = WALL / 2, seg = 1) => new THREE.ExtrudeGeometry(outline(p, width / 2 - b, ext - b), { depth: z1 - z0 - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 1 }).translate(0, 0, z0 + b);
/* 橋的護欄：一段一段的四邊形，高度跟著中線走。牆身、外框線、牆頭用同一種切法，上下坡時才不會互相穿插 */
function bridgeRail(p, width, ext, h, z0, z1) {
  const [L, R] = edgesOf(p, width / 2, ext), Z = p.map(q => h(q[0], q[1])), v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), P = (q, i, z) => [q[i][0], q[i][1], Z[i] + z], n = p.length - 1;
  for (let i = 0; i < n; i++) { quad(P(R, i, z1), P(R, i + 1, z1), P(L, i + 1, z1), P(L, i, z1)); if (z0 !== z1) { quad(P(R, i, z0), P(R, i + 1, z0), P(R, i + 1, z1), P(R, i, z1)); quad(P(L, i + 1, z0), P(L, i, z0), P(L, i, z1), P(L, i + 1, z1)); } }
  if (z0 !== z1) { quad(P(L, 0, z0), P(R, 0, z0), P(R, 0, z1), P(L, 0, z1)); quad(P(R, n, z0), P(L, n, z0), P(L, n, z1), P(R, n, z1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
/* 沿著折線走了多遠：條紋和木紋才會順著彎道 */
function along(p) {
  const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return (x, y) => { let m = 1e9, r = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], l = S[i] - S[i - 1], ux = (p[i][0] - a[0]) / l, uy = (p[i][1] - a[1]) / l, t = (x - a[0]) * ux + (y - a[1]) * uy, c = Math.max(0, Math.min(l, t)), d = Math.hypot(x - a[0] - ux * c, y - a[1] - uy * c); if (d < m) { m = d; r = S[i - 1] + (i === 1 ? Math.min(t, l) : i === p.length - 1 ? Math.max(t, 0) : c); } } return r; };
}
/* 傳送點：同一對同顏色、同圖案（顏色分不清楚時也認得出來） */
export const PORTALS = [['#a855ff', '紫色'], ['#ff8a1f', '橘色']];

/* 坡道：低處暗、高處亮，中間一階一階的防滑條；最上面一條粗線＝到平面了 */
function rampTex(deck, line) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), lo = new THREE.Color(deck).multiplyScalar(.42), hi = new THREE.Color(deck).lerp(new THREE.Color('#ffffff'), .5), N = 9, st = k => '#' + lo.clone().lerp(hi, k).getHexString();
  for (let i = 0; i < N; i++) { const y = 512 - (i + 1) * 512 / N, h = 512 / N, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, st(Math.min(1, (i + 1.1) / N))); q.addColorStop(1, st(i / N * .86)); g.fillStyle = q; g.fillRect(0, y, 128, h + 1); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, y, 128, 5); g.fillStyle = line; g.globalAlpha = .75; g.fillRect(0, y + h - 6, 128, 6); g.globalAlpha = 1; }
  g.fillStyle = line; g.fillRect(0, 0, 128, 11); g.fillRect(0, 501, 128, 11); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
/* 照片畫風：牆的邊角磨圓（法線平滑）、靠近地板的地方暗一點 */
function round(g, on) {
  if (!on) return g; const uv = g.attributes.uv, col = g.attributes.color, o = toCreasedNormals(g, 1.05), p = o.attributes.position; o.setAttribute('uv', uv); o.setAttribute('color', col); for (let i = 0; i < p.count; i++) { const k = .55 + .45 * Math.min(1, Math.max(0, (p.getZ(i) + .02) / .3)); col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k); } return o;
}
/* 照片畫風的材質：凹凸、亮漆，地板再乘上牆角的暗部 */
function photoMat(map, { ao, coat, ...o }, RT) {
  const h = map?.userData?.h, M = coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial, m = new M({ map, vertexColors: true, roughness: h ? .5 : .72, ...o, ...(coat ? { clearcoat: coat, clearcoatRoughness: .07 } : {}) }); if (h) { m.bumpMap = h; m.bumpScale = (map.userData.b ?? RT.bump[map.userData.k] ?? RT.bump.wall ?? .01) * 3; }
  if (ao) { m.aoMap = ao; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.directDiffuse *= mix(1., ambientOcclusion, .55); reflectedLight.directSpecular *= ambientOcclusion;'); }; } return m;
}
/* 牆角的暗部：把牆畫成黑線，縮小再放大幾次變模糊，貼在地板上（任何平板都能用，不靠濾鏡） */
function cornerShade(lv) {
  const W = lv.w + 2, H = lv.h + 2, k = Math.min(64, 1024 / Math.max(W, H)), mk = q => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(W * k * q)); c.height = Math.max(2, Math.round(H * k * q)); return c; }, draw = w => { const c = mk(1), g = c.getContext('2d'); g.setTransform(k, 0, 0, -k, k, c.height - k); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000'; for (const s of lv.walls) { g.beginPath(); s.p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); } return c; };
  const soft = (c, n) => { const L = [c]; for (let i = 1; i <= n; i++) { const d = mk(1 / 2 ** i), g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(L[i - 1], 0, 0, d.width, d.height); L.push(d); } for (let i = n; i > 0; i--) { const d = mk(1 / 2 ** (i - 1)), g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(L[i], 0, 0, d.width, d.height); L[i - 1] = d; } return L[0]; };
  const out = mk(1), g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.globalAlpha = .62; g.drawImage(soft(draw(WALL + .06), 3), 0, 0); g.globalAlpha = .6; g.drawImage(soft(draw(WALL + .2), 5), 0, 0); const t = new THREE.CanvasTexture(out); t.channel = 1; return t;
}
let ramp3 = null; const toonRamp = () => { if (!ramp3) { ramp3 = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat); ramp3.minFilter = ramp3.magFilter = THREE.NearestFilter; ramp3.needsUpdate = true; } return ramp3; };
/* 這一點是不是在坡道旁邊（護欄要跟著坡度升高） */
const near2 = (K, x, y) => { let d = 1e9, e = 1e9; const c = (q, p) => p.reduce((m, v) => Math.min(m, Math.hypot(v[0] - x, v[1] - y)), q); K.ramps.forEach(r => { d = c(d, [r.c]); }); K.cells.forEach(r => { e = c(e, [r.c]); }); return d < e; };

/* 遠方背景：中間一塊和平常俯視時一樣大，四周再接兩圈，鏡頭斜著看時才不會露出邊緣 */
function backdrop() {
  const N = 5, pos = [], uv = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(i + a - N / 2, j + b - N / 2, 0); uv.push(i + a - 2, j + b - 2); }   // 圖連續鋪；照片畫風的圖不能無縫接，用鏡射接（MirroredRepeat）
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}

export class View {
  constructor(canvas, { quality = 1.5, style = 'pencil', keep = false } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep }); this.style = STYLES[style] ? style : 'pencil';
    this.maxRatio = quality; r.setPixelRatio(Math.min(devicePixelRatio || 1, quality));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NoToneMapping;   // 平塗的顏色要跟畫的一樣
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1.6, 0.5, 60);
    this.sun = new THREE.DirectionalLight('#fff4e2', 1.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    this.hemi = new THREE.HemisphereLight('#f3f0ff', '#c9b8d4', 2.35); this.hemi.position.set(0, 0, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.eye = { tilt: 0, ang: 0, zoom: 1, x: 0, y: 0 }; this.eyeV = { tilt: 0, ang: 0, zoom: 0, x: 0, y: 0 }; this.want = { tilt: 0, ang: 0, zoom: 1 }; this.spin = 0; this.free = false; this.texts = []; this.tray = 0;   // tray：視角按鈕那一側要讓出的像素（正負和 side 相同）
    this.top = 0; this.side = 0; this.low = 0;   // 上方工具列、旁邊（正＝右、負＝左）或下方搖桿要讓出的像素
    this.maze = null; this.old = null; this.org = { x: 0, y: 0 }; this.pan = { x: 0, y: 0 }; this.mix = 1; this.rig = null; this.tour = null; this.ticket = 0; this.t = 0; this.slow = 0; this.fps = 60;
    this.scene.environment = this.envs = this.makeEnv();
    this.scene.environmentIntensity = 0.35;
    this.makeBall();
  }
  /* 給金屬球、玻璃球反射用的簡單攝影棚 */
  makeEnv() {
    const s = new THREE.Scene(), box = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#7f8896'); box('#ffffff', 9, -4, 4, 6, 4, 4); box('#cfe0ff', 5, 5, -2, 5, 3, 3); box('#3a3f4a', 1, 0, 0, -6, 14, 14);
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
  }
  /* 照片畫風的反光：大型柔光箱、窗戶、暗的四周，亮漆和金屬才有真的倒影 */
  photoEnv() {
    if (this.envp) return this.envp; const s = new THREE.Scene(), box = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#3c4048'); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) box('#fff3df', 9, -5.2 + i * 1.9, 3 + j * 1.9, 5.6, 1.65, 1.65); box('#cfe0ff', 5, 6, -1.5, 3.5, 2.2, 6); box('#ffffff', 2.4, 0, -7, 4, 9, 1.4); box('#8f98a8', 1, 0, 0, 9, 7, 7); box('#2a2420', 1, 0, 0, -6, 16, 16);
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(s, .012).texture; p.dispose(); return this.envp = t;
  }
  /* 底片：四周微暗、一點點顆粒。直接貼在畫面上，不管鏡頭怎麼轉 */
  film() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 p; void main() { float v = smoothstep(.55, 1.55, length(p * vec2(1., .92))) * .4, n = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); float g = abs(n - .5) * .05, a = 1. - (1. - g) * (1. - v); gl_FragColor = vec4(vec3(step(.5, n) * g * (1. - v) / max(a, .0001)), a); }' })); m.frustumCulled = false; m.renderOrder = 1000; this.scene.add(m); return m;
  }
  makeBall() {
    const g = new THREE.SphereGeometry(BALL_R, 40, 28).rotateX(Math.PI / 2);
    this.ball = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ envMapIntensity: 3 })); this.ball.rotation.set(-0.5, 0.35, 0.3);
    const radial = stops => canvasTex(128, (c, s) => { const q = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([a, b]) => q.addColorStop(a, b)); c.fillStyle = q; c.fillRect(0, 0, s, s); });
    const plane = (size, map) => new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    this.shade = plane(BALL_R * 2.5, radial([[0, 'rgba(24,12,36,.6)'], [.7, 'rgba(24,12,36,.52)'], [.82, 'rgba(24,12,36,.3)'], [1, 'rgba(24,12,36,0)']]));   // 邊緣只留一點點柔邊，影子貼著球底，球才不會像浮著
    this.halo = plane(BALL_R * 3.5, radial([[0, 'rgba(255,255,255,.9)'], [.56, 'rgba(255,255,255,.85)'], [.66, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']])); this.halo.material.opacity = .6;
    this.ballInk = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.09, 32, 20), new THREE.MeshBasicMaterial({ color: '#2f2440', side: THREE.BackSide })); this.ball.add(this.ballInk);   // 球的外框線
    this.shade.renderOrder = 2; this.halo.renderOrder = 3;
    this.scene.add(this.shade, this.halo, this.ball); this.ball.visible = this.shade.visible = this.halo.visible = false;
  }
  async setBall(i) {
    const b = BALLS[i] || BALLS[0]; this.ballId = BALLS[i] ? i : 0; this.ballMat = b[5]; const map = await texture(`balls/${(BALLS[i] ? i : 0) + 1}.jpg`), m = this.ball.material;
    Object.assign(m, { map, roughness: b[1], metalness: b[2], clearcoat: b[3], clearcoatRoughness: .08, emissiveMap: map, emissiveIntensity: b[4] }); m.emissive.set('#fff'); this.glossBall(); m.needsUpdate = true;
  }
  glossBall() { const m = this.ball.material, b = BALLS[this.ballId] || BALLS[0]; m.envMapIntensity = this.photo ? 1.7 : 3; m.emissiveIntensity = b[4] * (this.photo ? .45 : 1); }
  /* 換關卡或主題：整個迷宮重建。at：{ x, y } 新迷宮先放在旁邊，舊的留著，等轉場動畫把鏡頭移過去後再呼叫 settle() */
  async setLevel(lv, id, at = null) {
    if (!THEMES[id]) id = 'wood'; const sty = STYLES[this.style], RT = this.style === 'real' ? REAL[id] : this.style === 'photo' ? PHOTO[id] : null, PH = !!RT?.photo, D = sty.dir;
    const tone = (c, f = sty.tone) => { const k = new THREE.Color(c); return '#' + (f ? f(k) : k).getHexString(); }, src = THEMES[id], th = { ...src, cap: Array.isArray(src.cap) ? src.cap.map(c => tone(c)) : tone(src.cap), wall: tone(src.wall), body: tone(src.body), deck: RT ? RT.deck : tone(src.deck), leaf: src.leaf.map(c => tone(c)), ink: RT ? RT.rim : tone(src.ink, sty.inkTone) };
    const my = ++this.ticket, part = async k => { if (!PH) return texture(`tex/${D}${id}-${k}.jpg`); if (k === 'abyss') { const t = await texture(`tex/${D}${id}-abyss.jpg`); if (t) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t; } if (!(PARTS[id] || 'floor wall cap body').includes(k)) return null; const [t, h] = await Promise.all([texture(`tex/${D}${id}-${k}.jpg`), texture(`tex/${D}${id}-${k}-h.jpg`, true)]); if (t) t.userData = { h, k }; return t; }, [floor, abyss, pencil, wallT, capT, bodyT] = await Promise.all([part('floor'), part('abyss'), RT ? null : texture(`tex/${D}${sty.paint}.jpg`), RT && !RT.wallColor && !RT.stripe ? part('wall') : null, RT && RT.cap && !RT.capColor && !RT.capStripe ? part('cap') : null, RT && !RT.bodyColor ? part('body') : null, petsReady(lv, id)]), patches = {}; if (PH) await Promise.all(['ice', 'sand'].filter(k => lv[k].length).map(async k => { const [t, h] = await Promise.all([texture(`tex/photo/gear-${k}.jpg`), texture(`tex/photo/gear-${k}-h.jpg`, true)]); if (t) { t.userData = { h, b: k === 'ice' ? .006 : .03 }; patches[k] = t; } }));
    if (my !== this.ticket) return false; SK = sty.scrib; this.r.toneMapping = PH ? THREE.ACESFilmicToneMapping : RT ? THREE.NeutralToneMapping : THREE.NoToneMapping; this.r.toneMappingExposure = PH ? RT.ev || 1 : 1; this.photo = PH; this.scene.environment = PH ? this.photoEnv() : this.envs; this.scene.environmentIntensity = PH ? .62 : .35; const soft = PH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; if (this.r.shadowMap.type !== soft) { this.r.shadowMap.type = soft; this.ball.material.needsUpdate = true; } this.sun.shadow.radius = PH ? 3.2 : 1; if (PH && !this.filmed) this.filmed = this.film(); if (this.filmed) this.filmed.visible = PH; this.halo.material.opacity = PH ? .22 : .6; this.glossBall(); this.ballInk.visible = sty.ink >= .7;
    if (RT) { this.sun.color.set(RT.sun[0]); this.sun.intensity = RT.sun[1]; this.hemi.color.set(RT.hemi[0]); this.hemi.groundColor.set(RT.hemi[1]); this.hemi.intensity = RT.hemi[2]; } else { this.sun.color.set('#fff4e2'); this.sun.intensity = 1.6; this.hemi.color.set('#f3f0ff'); this.hemi.groundColor.set('#c9b8d4'); this.hemi.intensity = 2.35; }
    if (at && this.maze) { this.old = { maze: this.maze, lv: this.lv }; this.abyss.visible = false; this.maze = null; } else this.clear(); this.org = at && this.old ? at : { x: 0, y: 0 };
    this.lv = lv; this.themeId = id; this.th = th;
    const G = this.maze = new THREE.Group(), ox = -lv.w / 2, oy = -lv.h / 2; G.position.set(ox + this.org.x, oy + this.org.y, 0);
    const add = (geos, mat, cast, receive) => { if (!geos.length) return null; const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat); m.castShadow = !!cast; m.receiveShadow = !!receive; m.matrixAutoUpdate = true; G.add(m); geos.forEach(g => geos.length > 1 && g.dispose()); return m; };
    const lam = (map, o = {}) => PH ? photoMat(map, o, RT) : RT ? new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .75, ...o }) : sty.toon ? new THREE.MeshToonMaterial({ map, vertexColors: true, gradientMap: toonRamp(), ...o }) : new THREE.MeshLambertMaterial({ map, vertexColors: true, ...o }), wob = (p, k = .0065) => sty.wob ? wobble(p, k * sty.wob) : p, IW = sty.ink || 1, ink = o => new THREE.MeshBasicMaterial({ color: th.ink, ...o }), pen = (X, Y) => [X / 3, Y / 3], striped = RT ? !!RT.capStripe : Array.isArray(th.cap), wallMat = () => RT ? lam(RT.stripe ? stripes(RT.stripe) : wallT, { color: RT.wallColor || '#fff', roughness: PH ? RT.shine.wall : RT.stripe || RT.rough ? .25 : .7, ...(PH ? { coat: RT.coat } : {}) }) : lam(pencil), sideMat = () => RT ? RT.bodyGlow ? new THREE.MeshBasicMaterial({ map: bodyT, vertexColors: true }) : lam(bodyT, RT.bodyColor ? { color: RT.bodyColor } : {}) : lam(pencil, { color: th.body }), capW = RT ? RT.cap : WALL * (.8 - .18 * IW), capMat = () => RT ? RT.capGlow ? new THREE.MeshBasicMaterial({ map: capT }) : RT.capColor && RT.glow ? new THREE.MeshBasicMaterial({ color: RT.capColor }) : lam(RT.capStripe ? stripes(RT.capStripe) : capT, { color: RT.capColor || '#fff', roughness: PH ? RT.shine.cap ?? .5 : .8, ...(RT.metal ? { metalness: 1 } : {}) }) : th.glow ? new THREE.MeshBasicMaterial({ map: pencil, color: th.cap }) : lam(striped ? stripes(th.cap) : pencil, { color: striped ? '#fff' : th.cap });
    // 地板：看起來是一整片，沒有格線；有洞的地方真的挖穿。側面只做看得到的（深淵邊、洞內、外圍）
    const tops = [], rims = [], edges = [], key = (a, b) => [a, b].map(p => p.map(v => Math.round(v * 200)).join()).sort().join('|');
    const pair = (p, f) => p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) f(a, b); });
    const ccw = P => P.reduce((m, a, i) => { const b = P[(i + 1) % P.length]; return m + a[0] * b[1] - a[1] * b[0]; }, 0) < 0 ? [...P].reverse() : P;
    const skirt = (cells, z1, z0, k) => {   // 一群格子的外側面（兩格共用的邊不做），加上洞的內壁
      const n = new Map(), v = [], put = (a, b) => v.push(a[0], a[1], z1, a[0], a[1], z0, b[0], b[1], z0, a[0], a[1], z1, b[0], b[1], z0, b[0], b[1], z1); for (const c of cells) pair(c.poly, (a, b) => n.set(key(a, b), (n.get(key(a, b)) || 0) + 1));
      for (const c of cells) { pair(ccw(c.poly), (a, b) => { if (n.get(key(a, b)) < 2) put(a, b); }); for (const [x, y] of c.holes || []) pair(Array.from({ length: 48 }, (_, i) => [x + HOLE_R * Math.cos(-i * Math.PI / 24), y + HOLE_R * Math.sin(-i * Math.PI / 24)]), put); }
      if (!v.length) return []; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return [flat(g, (X, Y, Z) => [(X + Y) / 4, Z / 4], k)];
    };
    const face = poly => new THREE.Shape(ccw(poly).map(p => new THREE.Vector2(...p)));
    const sunk = new Set(lv.belts.map(c => c.poly));   // 輸送帶的格子不鋪地板
    for (const { poly, holes: hs } of lv.cells) {
      if (sunk.has(poly)) continue;
      const s = face(poly);
      for (const [hx, hy] of hs) { s.holes.push(new THREE.Path(Array.from({ length: 48 }, (_, i) => new THREE.Vector2(hx + HOLE_R * Math.cos(-i * Math.PI / 24 - .03), hy + HOLE_R * Math.sin(-i * Math.PI / 24 - .03)))));   // 頭尾不可以重複同一點（absarc 會），否則切三角形會失敗，洞只剩黑圈沒有挖穿
        rims.push(flat(new THREE.RingGeometry(HOLE_R - .004, HOLE_R + .012 + .022 * IW, 56).translate(hx, hy, .006))); }   // 洞口用正圓，不加手繪抖動
      tops.push(flat(new THREE.ShapeGeometry(s, 48), PH ? (X, Y) => [X / 5, Y / 5] : (X, Y) => [X / 6, Y / 6]));
    }
    const sides = skirt(lv.cells, 0, -1.5, .8);
    for (const p of lv.lips) edges.push(flat(strip(wob(thin(p)), .034 * IW, .006, .01)));
    if (PH) for (const g of tops) { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + 1) / (lv.w + 2); u[i * 2 + 1] = (p.getY(i) + 1) / (lv.h + 2); } g.setAttribute('uv1', new THREE.BufferAttribute(u, 2)); }
    add(tops, lam(floor, PH ? { roughness: RT.shine.floor, ao: cornerShade(lv) } : RT?.rough ? { roughness: RT.rough } : {}), false, true);
    add(sides, sideMat(), false, true);
    add([...rims, ...edges], ink());
    // 牆：牆頂底色是外框線的深色，上面疊一條稍窄的亮色，俯視就像描了邊
    const walls = [], caps = [], tops3 = [], feet = [], paintTop = (g, c, k) => { const n = g.attributes.normal, C = g.attributes.color, a = new THREE.Color(c); for (let i = 0; i < n.count; i++) if (n.getZ(i) > .5) C.setXYZ(i, 0, 0, 0); else C.setXYZ(i, a.r * k, a.g * k, a.b * k); return g; };
    lv.walls.map(k => ({ outer: k.outer, p: thin(k.p) })).forEach((k, i) => {
      const z1 = WALL_H + (k.outer ? .1 : 0) - i % 7 * .0012, w = wob(k.p), s = striped || RT?.stripe || RT?.grain ? along(k.p) : null, [x, y] = k.p[0];   // 高度差一點點，牆頭交疊處才不會閃爍
      if (RT) { const u = PH ? 2.5 : 4; walls.push(round(flat(ribbon(k.p, WALL, k.outer ? -.12 : -.02, z1, PH ? .034 : undefined, undefined, PH ? 3 : 1), RT.stripe ? (X, Y, Z) => [(s(X, Y) + Z) * 1.7, 0] : RT.grain ? (X, Y, Z) => [(s(X, Y) + x + y) / u, (Z + x + (X * .7 - Y * .7) * (PH ? 1 : 0)) / u] : (X, Y, Z) => [(X + Y * .3) / u, (Y + Z) / u], .9 + hash(x, y) * .16), PH)); if (capW) caps.push(flat(strip(k.p, capW, z1 + .008), striped ? (X, Y) => [s(X, Y) * 1.8, 0] : (X, Y) => [X / 4, Y / 4])); return; }
      walls.push(paintTop(flat(ribbon(k.p, WALL, k.outer ? -.12 : -.02, z1), (X, Y, Z) => [(X + Y * .3) / 3, (Y + Z) / 3]), th.wall, .94 + hash(x, y) * .1));
      tops3.push(flat(strip(w, WALL, z1 + .003))); caps.push(flat(strip(w, capW, z1 + .012), striped ? (X, Y) => [s(X, Y) * 1.8, Y] : pen)); if (!k.outer) feet.push(flat(strip(w, WALL + .05, .008)));
    });
    add(walls, wallMat(), true, true); add(tops3, ink()); add(feet, ink({ transparent: true, opacity: .55, depthWrite: false })); add(caps, capMat(), false, true);
    const deco = decorate(id, lv, th, PH ? c => tone(c, k => sat(k, id === 'wood' ? 1 : 1.55).multiplyScalar(.74)) : tone, sty.ink, PH && id === 'wood' && ['#e8c070', '#d99a6a', '#d5d9de', '#e8c070', '#cfa050', '#c4c9d0']); add(deco.lit, lam(PH ? null : pencil, PH ? id === 'wood' ? { metalness: 1, roughness: .3 } : { roughness: .38, coat: ['candy', 'neon', 'desk', 'dino'].includes(id) ? .9 : 0 } : RT ? { roughness: .5 } : {}), !!RT, true); add(deco.glow, new THREE.MeshBasicMaterial({ vertexColors: true })); add(deco.hull, ink({ side: THREE.BackSide }));
    // 深淵與外圍
    const am = new THREE.Mesh(backdrop(), new THREE.MeshBasicMaterial({ map: abyss, color: RT ? RT.tint : '#fff', toneMapped: !PH })); am.position.set(-ox, -oy, th.abyssZ); this.abyss = am; G.add(am);
    // 立體路線：高架橋、坡道、護欄；球在橋下時整座橋變透明
    this.deckMats = []; this.deckA = 1;
    if (lv.deck) {
      const K = lv.deck, H = (x, y) => lv.onRamp(x, y) ? lv.rampAt(x, y)[0] : DECK, tops2 = [], sides2 = [], rail = [], railCap = [], ramps = [], solid = m => { m.transparent = false; this.deckMats.push(m); return m; }, lift = (g, k = 0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + lv.rampAt(p.getX(i), p.getY(i))[0] + k); g.computeVertexNormals(); return g; };
      K.cells.forEach(c => tops2.push(flat(new THREE.ShapeGeometry(face(c.poly)).translate(0, 0, DECK), pen))); sides2.push(...skirt(K.cells, DECK, DECK - .1, .9));
      for (const { c, poly } of K.ramps) {   // 坡道切成細條，坡面才會平順
        const q = poly.length, P = [c, ...poly], pos = []; const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < q; i++) for (let k = 0; k < 6; k++) { const a = P[1 + i], b = P[1 + (i + 1) % q], a0 = at(c, a, k / 6), a1 = at(c, a, (k + 1) / 6), b0 = at(c, b, k / 6), b1 = at(c, b, (k + 1) / 6); for (const v of k ? [a0, a1, b1, a0, b1, b0] : [a0, a1, b1]) pos.push(v[0], v[1], 0); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); ramps.push(flat(lift(g, .004), (X, Y) => { const [z, ux, uy] = lv.rampAt(X, Y); return [(X * -uy + Y * ux) / 2, z / DECK]; }));
      }
      const fine = p => p.flatMap((a, i) => i ? [1, 2, 3, 4].map(k => [p[i - 1][0] + (a[0] - p[i - 1][0]) * k / 4, p[i - 1][1] + (a[1] - p[i - 1][1]) * k / 4]) : [a]);
      const inkTop = [];
      K.walls.forEach((k, i) => {
        const p = fine(k.p), s = striped ? along(p) : null, M = p[p.length >> 1], slope = K.ramps.some(r => r.poly.some(v => Math.hypot(v[0] - M[0], v[1] - M[1]) < .72)), hAt = (x, y) => slope && near2(K, x, y) ? lv.rampAt(x, y)[0] : DECK;
        if (RT) { const sr = RT.stripe || RT.grain || striped ? along(p) : null; rail.push(flat(bridgeRail(p, WALL * .92, WALL / 2, hAt, -.1, .24 - i % 5 * .0012), RT.stripe ? (X, Y, Z) => [(sr(X, Y) + Z) * 1.7, 0] : RT.grain ? (X, Y, Z) => [sr(X, Y) / 4, (Z + k.p[0][0]) / 4] : (X, Y, Z) => [(X + Y * .3) / 4, (Y + Z) / 4], 1.08)); if (capW) railCap.push(flat(bridgeRail(p, capW, capW / 2, hAt, .25, .25), striped ? (X, Y) => [sr(X, Y) * 1.8, 0] : (X, Y) => [X / 4, Y / 4])); return; }
        rail.push(paintTop(flat(bridgeRail(p, WALL * .92, WALL / 2, hAt, -.1, .24 - i % 5 * .0012), (X, Y, Z) => [(X + Y * .3) / 3, (Y + Z) / 3]), th.wall, 1.05));
        inkTop.push(flat(bridgeRail(p, WALL * .92, WALL / 2, hAt, .246, .246))); railCap.push(flat(bridgeRail(p, capW * .92, capW * .46, hAt, .258, .258), striped ? (X, Y) => [s(X, Y) * 1.8, Y] : pen));
      });
      const up = m => { if (m) m.renderOrder = 5; return m; };
      up(add(tops2, solid(lam(RT ? floor : pencil, { color: RT ? new THREE.Color(th.deck).multiplyScalar(RT.glow ? 2 : 1.12) : th.deck, side: THREE.DoubleSide })), true, true));   // 橋面用不同顏色，一眼看得出是上層
      up(add(ramps, solid(lam(rampTex(th.deck, th.ink), { side: THREE.DoubleSide })), true, true));   // 坡道：由暗到亮的一階階防滑條，和平坦的橋面分得出來
      up(add(sides2, solid(lam(RT ? bodyT : pencil, { color: RT?.bodyColor || new THREE.Color(th.deck).multiplyScalar(.7) })), true, true));
      up(add(rail, solid(wallMat()), true, true)); up(add(inkTop, solid(ink()))); up(add(railCap, solid(capMat()), false, true));
      // 沒有護欄的橋邊：黃黑警示條；橋尾和坡道有箭頭
      up(add(K.open.map(o => flat(new THREE.ShapeGeometry(outline(o.p.map(([x, y]) => [x - o.d[0] * .07, y - o.d[1] * .07]), .05, -.08)).translate(0, 0, DECK + .012), (X, Y) => [(X * -o.d[1] + Y * o.d[0]) * 3, 0])), solid(new THREE.MeshBasicMaterial({ map: stripes(['#ffd21f', '#15171c']), vertexColors: true }))));
      const arrow = (x, y, dx, dy, z, tilt) => { const p = this.pad(x, y, .3, false); this.paint(p, c => { if (!tilt) { c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[44, '#ffffff'], [26, '#ff5548']]) { c.strokeStyle = c.fillStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(40, 128); c.lineTo(128, 128); c.stroke(); c.lineWidth = w - 12; c.beginPath(); c.moveTo(136, 84); c.lineTo(182, 128); c.lineTo(136, 172); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(222, 62); c.lineTo(222, 194); c.stroke(); } return; }   // 橋尾：紅色「往下掉」箭頭，和坡道的黃色箭頭不同
         c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[46, th.ink], [24, '#ffe14d']]) { c.strokeStyle = s; c.lineWidth = w; for (const k of [70, 140]) { c.beginPath(); c.moveTo(k, 60); c.lineTo(k + 56, 128); c.lineTo(k, 196); c.stroke(); } } }); const m = p.mesh; m.rotation.z = Math.atan2(dy, dx); m.position.z = z; if (tilt) { m.updateMatrix(); m.geometry.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.geometry = m.geometry.toNonIndexed(); const q = m.geometry.attributes.position; for (let j = 0; j < q.count; j++) q.setZ(j, lv.rampAt(q.getX(j), q.getY(j))[0] + .02); } this.deckPads.push(m); m.renderOrder = 6; };
      this.deckPads = []; for (const r of K.ramps) { const [, dx, dy] = lv.rampAt(...r.c); arrow(...r.c, dx, dy, 0, true); }
      const o = K.open.find(q => q.main), m = o.p.length % 2 ? o.p[o.p.length >> 1] : [(o.p[o.p.length / 2 - 1][0] + o.p[o.p.length / 2][0]) / 2, (o.p[o.p.length / 2 - 1][1] + o.p[o.p.length / 2][1]) / 2]; arrow(m[0] - o.d[0] * .42, m[1] - o.d[1] * .42, ...o.d, DECK + .014);
    } else this.deckPads = [];
    // 電風扇：立起來的立扇，從正上方看；風是一團團小雲，帶著葉子、花瓣或雪花往前飄
    this.fans = lv.fans.map(f => {
      const G2 = new THREE.Group(), body = [], hull = [], C = c => new THREE.Color(c), put = (g, c, x, y, z, k = .022) => { g.computeBoundingSphere(); const q = 1 + k / g.boundingSphere.radius; hull.push(flat(g.clone().scale(q, q, q).translate(x, y, z))); body.push(flat(g.translate(x, y, z), pen, C(c))); };
      put(new THREE.CylinderGeometry(.17, .19, .07, 28).rotateX(Math.PI / 2), '#ffd45c', -.13, 0, WALL_H + .06); put(new THREE.CapsuleGeometry(.085, .16, 6, 16).rotateZ(Math.PI / 2), '#ff8f7a', -.17, 0, WALL_H + .34);
      const cage = [], cg = (g, x) => cage.push(flat(g.rotateY(Math.PI / 2).translate(x, 0, WALL_H + .34))); cg(new THREE.TorusGeometry(.32, .024, 8, 40), .06); hull.push(flat(new THREE.TorusGeometry(.32, .044, 8, 40).rotateY(Math.PI / 2).translate(.06, 0, WALL_H + .34)));
      for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; for (const e of [1, -1]) { const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(.06, .32 * Math.cos(a), .32 * Math.sin(a)), new THREE.Vector3(.06 + e * .15, .25 * Math.cos(a), .25 * Math.sin(a)), new THREE.Vector3(.06 + e * .165, .04 * Math.cos(a), .04 * Math.sin(a))); cage.push(flat(new THREE.TubeGeometry(c, 5, .008, 4).translate(0, 0, WALL_H + .34))); } }
      const one = (geos, mat, to = G2) => { const m = new THREE.Mesh(mergeGeometries(geos), mat); to.add(m); return m; }; one(body, lam(pencil)).castShadow = true; if (sty.ink) one(hull, ink({ side: THREE.BackSide })); one(cage, new THREE.MeshBasicMaterial({ color: '#f4f7ff' })).castShadow = true;
      const blades = new THREE.Group(), bl = []; for (let k = 0; k < 3; k++) { const q = new THREE.Shape(); q.moveTo(0, -.03); q.bezierCurveTo(.08, -.13, .22, -.13, .26, -.02); q.bezierCurveTo(.24, .07, .1, .06, 0, .03); bl.push(flat(new THREE.ExtrudeGeometry(q, { depth: .016, bevelEnabled: false, curveSegments: 8 }).rotateX(.95).rotateZ(k * Math.PI * 2 / 3).rotateY(Math.PI / 2), null, C(['#4fb4f5', '#ff8f7a', '#ffd45c'][k]))); } bl.push(flat(new THREE.SphereGeometry(.055, 14, 10), null, C('#ffd45c')));
      one(bl, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), blades); blades.position.set(.06, 0, WALL_H + .34); G2.add(blades); G2.position.set(f.at[0] - f.d[0] * .06, f.at[1] - f.d[1] * .06, 0); G2.rotation.z = Math.atan2(f.d[1], f.d[0]); G.add(G2);
      return { blades, f };
    });
    this.makeWind(lv.fans, th);
    this.live = null; this.texts = []; this.gears = makeGears(lv, { id, turn: () => { const T = this.tour?.tilt || 0; return T + this.eye.tilt * (1 - T); }, head: () => this.eye.ang, up: m => { this.texts.push(m); m.rotation.z = this.eye.ang; }, G, flat, strip, ribbon, face, lam, ink, tone, canvasTex, scribble, merge: mergeGeometries, map: pencil, patches, th, line: IW, outline: !!sty.ink, pad: (...a) => this.pad(...a), paint: (...a) => this.paint(...a), wake: () => { this.r.shadowMap.needsUpdate = true; } });   // live：正在玩的球（門、平台、星星的狀態）
    this.kit = { flat, lam, ink, tone, map: pencil, th, id, outline: sty.ink, real: !!RT, ink0: th.ink };   // 慶祝與轉場動畫用同一套材質（tm-show-kit.js）
    // 傳送點
    this.ports = lv.portals.flatMap((pr, i) => pr.map(([x, y, l]) => this.portal(x, y, i, l))); this.bursts = [];
    // 起點、中繼站、終點
    this.pads = lv.stations.map(([x, y, l]) => { const p = this.pad(x, y, .37, true, l ? DECK : 0); p.key = ''; if (l) { p.mesh.renderOrder = 6; this.deckPads.push(p.mesh); p.base.renderOrder = 5; this.deckMats.push(p.base.material); } return p; }); this.texts.push(...this.pads.map(p => p.mesh));
    const st = this.pad(...lv.start, .36, false); this.paint(st, c => { for (const [r, w, col] of [[112, 26, th.ink], [112, 14, th.start || '#4fd8ff'], [82, 6, th.ink]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } });
    this.goal = this.pad(...lv.goal, .44, false); this.goal.mesh.visible = false; this.goalT = -1;
    this.paint(this.goal, c => { const disc = (r, k) => { c.fillStyle = k; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill(); }; disc(126, th.ink); disc(117, '#4be08c'); disc(92, th.ink); c.save(); c.beginPath(); c.arc(128, 128, 85, 0, 7); c.clip(); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#3b3350'; c.fillRect(38 + i * 30, 38 + j * 30, 30, 30); } c.restore(); });
    this.aim(); this.scene.background = new THREE.Color('#0b1020'); this.scene.add(G); this.w = 0;
    return true;
  }
  /* 影子的範圍：平常剛好蓋住迷宮；轉場時新舊兩張都要有影子 */
  aim() {
    const lv = this.lv, O = this.old, R0 = Math.hypot(lv.w, lv.h) / 2 + .8, far = O ? Math.hypot(this.org.x, this.org.y) / 2 : 0, R = O ? far + Math.max(R0, Math.hypot(O.lv.w, O.lv.h) / 2 + .8) : R0, k = O ? 2.6 : 1, x = this.org.x / 2, y = this.org.y / 2, c = this.sun.shadow.camera;
    this.sun.position.set(x - 3.2 * k, y + 4 * k, 8.5 * k); this.sun.target.position.set(x, y, 0); this.sun.target.updateMatrixWorld(); Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 18 * k }); c.updateProjectionMatrix(); this.r.shadowMap.needsUpdate = true;
  }
  /* 轉場結束：丟掉舊迷宮，新迷宮移回正中央（畫面看起來完全沒動） */
  settle() {
    const o = this.org; this.pan = { x: 0, y: 0 }; this.mix = 1; if (!this.old) return; this.drop(this.old.maze); this.old = null; this.maze.position.x -= o.x; this.maze.position.y -= o.y; this.org = { x: 0, y: 0 }; this.aim(); this.w = 0;
  }
  /* 風：每台風扇 6 團小雲、4 片小東西，全部放在同一個模型裡，每格只改位置和透明度 */
  makeWind(fans, th) {
    this.wind = null; if (!fans.length) return; const N = 10, n = fans.length * N, g = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(n * 8), at = (k, c) => new THREE.BufferAttribute(new Float32Array(n * 4 * c), c).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); const u = i % N < 6 ? 0 : .5; uv.set([u, 0, u + .5, 0, u + .5, 1, u, 1], i * 8); }
    g.setIndex(idx); g.setAttribute('position', at(0, 3)); g.setAttribute('color', at(1, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const t = canvasTex(256, (c, s) => {   // 左半：小雲；右半：葉子形狀（顏色由主題決定）
      c.save(); c.beginPath(); c.rect(0, 0, 128, 256); c.clip(); c.translate(64, 128); c.scale(.5, 1); const cloud = k => { for (const [x, y, r] of [[-46, 14, 40], [-8, -18, 52], [40, -4, 46], [6, 32, 46], [-30, -14, 38]]) { c.beginPath(); c.arc(x * 1.15, y * 1.15, r + k, 0, 7); c.fill(); } }; c.fillStyle = '#7fa8cf'; cloud(5); c.fillStyle = '#ffffff'; cloud(-3); c.strokeStyle = '#bcd8ee'; c.lineWidth = 7; c.lineCap = 'round'; for (const [x, y, r, a] of [[-8, -16, 30, .4], [36, 4, 24, .2]]) { c.beginPath(); c.arc(x, y, r, a, a + 2); c.stroke(); } c.restore();
      c.save(); c.translate(192, 128); c.scale(.5, 1); c.beginPath(); c.moveTo(-96, 20); c.quadraticCurveTo(-20, -90, 96, -20); c.quadraticCurveTo(30, 80, -96, 20); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = th.ink; c.lineWidth = 12; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 7; c.beginPath(); c.moveTo(-80, 16); c.quadraticCurveTo(0, -14, 70, -14); c.stroke(); c.restore();
    });
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; this.maze.add(m); this.wind = { m, fans, N, col: th.leaf.map(c => new THREE.Color(c)) }; this.blow(0);
  }
  blow() {
    const W = this.wind; if (!W) return; const P = W.m.geometry.attributes.position, C = W.m.geometry.attributes.color, T = this.t;
    W.fans.forEach((f, q) => { for (let i = 0; i < W.N; i++) {
      const puff = i < 6, h = hash(i + 1, q + 3), k = puff ? (T * (.62 + h * .12) + i / 6) % 1 : (T * (.75 + h * .3) + h * 7) % 1, L = f.len - .1, d = .2 + k * (L - .3), side = ((i * .382 + h) % 1 - .5) * (.34 + k * .3) + Math.sin(T * 5 + i * 2) * .03, x = f.at[0] + f.d[0] * d - f.d[1] * side, y = f.at[1] + f.d[1] * d + f.d[0] * side;
      const r = puff ? .07 + .13 * Math.sqrt(k) + .012 * Math.sin(T * 9 + i) : .085, a = puff ? Math.sin(i * 2 + T * 1.2) * .4 : T * (5 + h * 3) + i, flip = puff ? 1 : .45 + .55 * Math.abs(Math.sin(T * 6 + i)), al = Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.6) * (puff ? .88 : 1), c = puff ? null : W.col[i % W.col.length], j = (q * W.N + i) * 4, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], n) => { v *= flip; P.setXYZ(j + n, x + u * ca - v * sa, y + u * sa + v * ca, puff ? .3 : .42); C.setXYZW(j + n, c ? c.r : 1, c ? c.g : 1, c ? c.b : 1, al); });
    } }); P.needsUpdate = C.needsUpdate = true;
  }
  portal(x, y, i, l = 0) {
    const [col] = PORTALS[i % PORTALS.length], ring = this.pad(x, y, PORTAL_R + .1, false), spin = this.pad(x, y, PORTAL_R, false); spin.mesh.position.z = l ? DECK + .02 : .009; ring.mesh.position.z = l ? DECK + .015 : .007; if (l) ring.mesh.renderOrder = 6, spin.mesh.renderOrder = 7;
    this.paint(ring, c => { c.fillStyle = '#2b2050'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 20; c.beginPath(); c.arc(128, 128, 109, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 99, 0, 7); c.stroke(); });
    this.paint(spin, c => { const n = i % 2 ? 3 : 2; c.lineCap = 'round'; for (let k = 0; k < n; k++) for (const [w, s] of [[30, col], [9, '#fff']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (let t = 0; t <= 30; t++) { const a = k * Math.PI * 2 / n + t * .115, r = 12 + t * 3.1; c[t ? 'lineTo' : 'moveTo'](128 + r * Math.cos(a), 128 + r * Math.sin(a)); } c.stroke(); } });
    return { x, y, l, ring, spin, col };
  }
  /* 傳送點剛用過、還不能再用時變暗；at：鎖住的那一個（null＝都可以用） */
  lockPortal(at) { this.ports?.forEach(p => { p.off = !!at && p.x === at[0] && p.y === at[1] && p.l === (at[2] || 0); }); this.tintPorts(); }
  tintPorts() { this.ports?.forEach(p => { p.ring.mesh.material.opacity = p.spin.mesh.material.opacity = (p.off ? .35 : 1) * (p.l ? this.deckA : 1); }); }
  /* 進出傳送點時的光圈 */
  burst(x, y, i, l = 0) { if (!this.maze) return; const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), new THREE.MeshBasicMaterial({ color: PORTALS[i % PORTALS.length][0], transparent: true, depthWrite: false })); m.position.set(x, y, (l ? DECK : 0) + .07); m.renderOrder = 8; this.maze.add(m); this.bursts.push({ m, t: 0 }); }
  pad(x, y, r, base = true, z = 0) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), this.photo ? new THREE.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, color: '#dedad4', roughness: .75, clearcoat: .25, clearcoatRoughness: .3, envMapIntensity: .6 }) : new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); mesh.receiveShadow = this.photo; mesh.position.set(x, y, z + (base ? .034 : .006)); mesh.renderOrder = 1; this.maze.add(mesh);
    let foot = null; if (base) { const b = foot = new THREE.Mesh(new THREE.CylinderGeometry(r * .95, r, .03, 40).rotateX(Math.PI / 2), this.photo ? new THREE.MeshStandardMaterial({ color: '#d2a85c', metalness: 1, roughness: .3 }) : new THREE.MeshBasicMaterial({ color: '#3b3350' })); b.position.set(x, y, z + .015); b.receiveShadow = true; this.maze.add(b); }
    return { mesh, c, map, base: foot };
  }
  paint(p, draw) { const g = p.c.getContext('2d'); g.clearRect(0, 0, 256, 256); draw(g); scribble(g, 256); p.map.needsUpdate = true; }
  /* st：'on'｜'done'｜'wait'；left：還要等幾秒 */
  station(i, st, left = 0) {
    const p = this.pads?.[i], sec = Math.ceil(left), key = st + (st === 'wait' ? sec : ''); if (!p || p.key === key) return; p.key = key;
    this.paint(p, g => {
      const col = { on: '#ffcb3d', done: '#5cdc86', wait: '#a9a6b8' }[st], disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
      const dark = '#3b3350'; disc(126, dark); disc(116, col); disc(92, dark); disc(86, { on: '#fff3c4', done: '#e2fbe6', wait: '#dddbe6' }[st]); g.fillStyle = g.strokeStyle = dark; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (st === 'done') { g.lineWidth = 22; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(86, 132); g.lineTo(116, 162); g.lineTo(172, 98); g.stroke(); }
      else { g.font = `900 ${st === 'wait' ? 104 : 140}px system-ui, sans-serif`; g.fillText(st === 'wait' ? sec : '?', 128, 136); }
      if (st === 'wait') { g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 116, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / 15); g.stroke(); }
    });
  }
  showGoal(on, now = false) { if (!this.goal) return; if (on && this.goalT < 0) this.goalT = now ? 9 : 0; if (!on) this.goalT = -1; this.goal.mesh.visible = on; }
  /* b：{ x, y, h 離下層的高度, l 樓層, z 往洞裡掉的深度, s 大小 }；dx, dy：這一格畫面移動的距離（用來滾動貼圖） */
  setBallAt(b, dx = 0, dy = 0) {
    if (!this.lv) return; const X = b.x - this.lv.w / 2 + this.org.x, Y = b.y - this.lv.h / 2 + this.org.y, z = b.z || 0, h = b.h || 0, g = b.l ? h : 0, s = b.s ?? 1, d = Math.hypot(dx, dy);
    this.ball.visible = s > .01; this.ball.position.set(X, Y, BALL_R + h - z); this.below = !b.l && h < .3 && !!this.lv.deck && [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([a, c]) => this.lv.onDeck(b.x + a, b.y + c)); this.ball.scale.setScalar(s); this.shade.visible = this.halo.visible = !z && s > .5;
    this.shade.position.set(X + BALL_R * .3, Y - BALL_R * .36, g + .05); this.shade.scale.setScalar(1 + (h - g) * .5); this.shade.material.opacity = 1 / (1 + (h - g) * 1.6); this.halo.position.set(X, Y, g + .055);
    if (d > 1e-5) this.ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-dy / d, dx / d, 0), d / BALL_R));
  }
  /* 球滾到橋下時橋變透明，看得到球；離開後恢復 */
  fade(dt) {
    if (!this.deckMats.length) return; const to = this.below ? .32 : 1, was = this.deckA; if (was === to) return; this.deckA = to > was ? Math.min(to, was + dt * 4) : Math.max(to, was - dt * 4); const see = this.deckA < 1;
    this.deckMats.forEach(m => { if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.opacity = this.deckA; }); this.deckPads.forEach(m => { m.material.opacity = this.deckA; }); this.tintPorts();
  }
  /* 鏡頭：Z 高度、vis 畫面上下看到幾格 */
  frameOf(lv, w, h) { const H = h - this.top - this.low; return { Z: Math.max(9, lv.w * 1.55), vis: Math.max((lv.h + .6) / (H / h), (lv.w + .85) / (this.room(w) / h)) }; }   // 整個迷宮剛好放進工具列以下的範圍
  room(w) { return w - Math.abs(this.side) - Math.abs(this.tray); }
  /* ---- 學生自己選的視角 ----
     want 想要的樣子、eye 目前的樣子：tilt 傾斜幾成（0＝俯角 90 度、1＝45 度）、ang 地圖轉了多少、zoom 放大倍率、x y 放大時鏡頭對準哪裡。
     每一項都用彈簧慢慢靠過去（起步、停下都是漸進的），所以中途改變主意也不會頓。free：可以用自己的視角；導覽、轉場、慶祝時先回到俯視 */
  get heading() { return this.eye.ang; }
  setDip(deg) { this.want.tilt = (90 - deg) / 45; }
  setZoom(z) { this.want.zoom = Math.min(2, Math.max(1, z)); }
  turnBy(a) { this.want.ang += a; }
  faceFront() { this.want.ang = 0; const E = this.eye; E.ang -= Math.round(E.ang / (Math.PI * 2)) * Math.PI * 2; }
  ease(k, to, T, dt) {   // 臨界阻尼彈簧
    const E = this.eye, V = this.eyeV, w = 2 / T, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = E[k] - to, t = (V[k] + w * d) * dt; V[k] = (V[k] - w * t) * e; E[k] = to + (d + t) * e; if (Math.abs(E[k] - to) < 1e-4 && Math.abs(V[k]) < 1e-3) { E[k] = to; V[k] = 0; }
  }
  steer(dt) {
    const E = this.eye, on = this.free && !this.old && !this.rig, W = this.want, full = Math.PI * 2, was = [E.tilt, E.ang, E.zoom, E.x, E.y]; dt = Math.min(.05, dt); if (!(dt > 0)) return; if (on && this.spin) W.ang += this.spin * 1.7 * dt;
    this.ease('tilt', on ? W.tilt : 0, .32, dt); this.ease('ang', on ? W.ang : Math.round(E.ang / full) * full, on ? .16 : .3, dt); this.ease('zoom', on ? W.zoom : 1, .2, dt); if (!on && !(E.ang % full)) E.ang = 0;
    let x = 0, y = 0; if (E.zoom > 1.001 && this.base) {   // 放大後跟著球走；到了迷宮邊緣就停住，不多看外面
      const c = this.frame, u = Math.sin(E.ang), v = -Math.cos(E.ang), se = Math.cos(E.tilt * Math.PI / 4), pad = .6 * Math.min(1, (E.zoom - 1) * 4), P = this.points(); let hx = 0, hy = 0; for (const [X, Y] of P) { hx = Math.max(hx, Math.abs(Y * u - X * v)); hy = Math.max(hy, Math.abs(X * u + Y * v)); }
      const mx = Math.max(0, hx + pad - this.base * c.rx / 2 / E.zoom), my = Math.max(0, hy + pad - this.base * c.ry / 2 / E.zoom / se), b = this.ball.position, r = Math.min(mx, Math.max(-mx, b.y * u - b.x * v)), q = Math.min(my, Math.max(-my, b.x * u + b.y * v)); x = -r * v + q * u; y = r * u + q * v;
    }
    this.ease('x', x, .2, dt); this.ease('y', y, .2, dt); if ([E.tilt, E.ang, E.zoom, E.x, E.y].some((n, i) => n !== was[i])) { this.w = 0; this.texts.forEach(m => { m.rotation.z = E.ang; }); }
  }
  points() { const lv = this.lv; if (this.pts?.lv !== lv) this.pts = { lv, P: lv.cells.flatMap(q => q.poly).map(([X, Y]) => [X - lv.w / 2, Y - lv.h / 2]) }; return this.pts.P; }
  /* 從某個方向、某個俯角看，整個迷宮要放進畫面需要多大的視角 */
  need(ang, tilt, Z, w, h, H) {
    const u = Math.sin(ang), v = -Math.cos(ang), el = Math.PI / 2 - tilt * Math.PI / 4, ce = Math.cos(el), se = Math.sin(el), kh = h / H, kw = h / this.room(w); let m = 0;
    for (const [X, Y] of this.points()) { const r = X * u + Y * v, a = Math.abs(Y * u - X * v) * kw; for (const z of [-.3, .6]) { const d = Z - r * ce - z * se; m = Math.max(m, Math.abs(z * ce - r * se) / d * kh, a / d); } } return m * 2 * (Z - .5) * 1.03;
  }
  /* pan：轉場時鏡頭移到哪裡、mix：新舊兩關的鏡頭各佔幾成；rig：慶祝動畫的特寫 { x, y, vis, k 拉近幾成 } */
  fit() {
    const el = this.r.domElement, w = el.clientWidth, h = el.clientHeight, G = this.rig, key = [h, this.top, this.side, this.low, this.tray].join(); if (!w || !h || !this.lv || (!this.old && !G && !this.tour && w === this.w && key === this.fitKey)) return;
    if (w !== this.sw || h !== this.sh || this.pr !== this.r.getPixelRatio()) { this.sw = w; this.sh = h; this.pr = this.r.getPixelRatio(); this.r.setSize(w, h, false); } this.w = G ? -1 : w; this.hh = h; this.fitKey = key;
    const c = this.cam, E = this.eye, T = this.tour, H = h - this.top - this.low, F = this.frameOf(this.lv, w, h), O = this.old && this.frameOf(this.old.lv, w, h), mix = (a, b, k) => a + (b - a) * k; let { Z, vis } = F, { x, y } = this.pan; this.frame = { rx: this.room(w) / h, ry: H / h };
    if (E.tilt || E.ang) vis *= this.need(E.ang, E.tilt, Z, w, h, H) / this.need(0, 0, Z, w, h, H); if (O) { Z = mix(O.Z, Z, this.mix); vis = mix(O.vis, vis, this.mix); }
    if (G) { x = mix(x, G.x, G.k); y = mix(y, G.y, G.k); vis = mix(vis, G.vis / (H / h), G.k); } this.look = { x, y, Z, vis }; this.base = vis; const tilt = (T?.tilt || 0) + E.tilt * (1 - (T?.tilt || 0)), ang = (T?.ang || 0) + E.ang; x += E.x; y += E.y;
    if (T) { /* 開場導覽：下降時就放寬到「轉到哪個方向都放得進畫面」，繞圈時固定不變，不縮放 */ const k = [this.lv.n, this.lv.w, this.lv.h, this.lv.cells.length, w, h, this.side, this.tray, H].join(); if (this.wide?.key !== k) this.wide = { key: k, v: Math.max(F.vis, ...Array.from({ length: 48 }, (_, i) => this.need(i * Math.PI / 24, 1, F.Z, w, h, H))) }; vis = mix(vis, this.wide.v, T.tilt); }
    c.aspect = w / h; c.fov = 2 * Math.atan(vis / E.zoom / 2 / (Z - .5)) * 180 / Math.PI;
    /* 對準地板上的一點，離它的距離一直和俯視時相同 */
    if (tilt || ang) { const e = Math.PI / 2 - tilt * Math.PI / 4, ce = Math.cos(e), se = Math.sin(e), ca = Math.sin(ang), sa = -Math.cos(ang); c.position.set(x + Z * ce * ca, y + Z * ce * sa, Z * se); c.up.set(-se * ca, -se * sa, ce); c.near = tilt ? 2 : .5; c.far = tilt ? 160 : 60; } else { c.position.set(x, y, Z); c.up.set(0, 1, 0); c.near = .5; c.far = 60; }
    c.lookAt(x, y, 0); c.setViewOffset(w, h, (this.side + this.tray) / 2, (this.low - this.top) / 2, w, h); c.updateProjectionMatrix();
    const k = (Z - this.th.abyssZ) / (Z - .5) * this.base * 1.35, a = Math.max(1.6, w / h); this.abyss.scale.set(k * a, k * a / 1.6, 1);
  }
  setTour(t) { this.tour = t; this.w = 0; }
  render(dt) {
    if (!this.lv) return; this.steer(dt); this.fit(); this.t += dt;
    if (this.goalT >= 0) { this.goalT += dt; const k = Math.min(1, this.goalT / .6); this.goal.mesh.scale.setScalar((k < 1 ? k * (1 + Math.sin(k * Math.PI) * .5) : 1) + Math.sin(this.t * 4) * .035); }
    this.fans.forEach(f => { f.blades.rotation.x -= dt * 11; }); this.blow(dt); this.fade(dt); this.gears.update(dt, this.live, this.t);
    this.ports.forEach(p => { p.spin.mesh.rotation.z -= dt * (p.off ? .6 : 3); });
    this.bursts = this.bursts.filter(b => { b.t += dt; const k = b.t / .45; if (k >= 1) { this.maze.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; } b.m.scale.setScalar(.2 + k * .7); b.m.material.opacity = 1 - k; return true; });
    const L = this.look || { x: 0, y: 0 }; this.abyss.position.x = this.lv.w / 2 - this.org.x + L.x + Math.sin(this.t * .13) * .35; this.abyss.position.y = this.lv.h / 2 - this.org.y + L.y + Math.cos(this.t * .1) * .3;   // 遠方的背景跟著鏡頭走，轉場時才接得起來
    if (this.zoomBall) { const q = this.zoomBall === 'guard' && this.live?.guards[0], p = q ? { x: q.x - this.lv.w / 2 + this.org.x, y: q.y - this.lv.h / 2 + this.org.y } : this.ball.position; this.cam.position.set(p.x, p.y, 9); this.cam.fov = 7; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); this.w = 0; }
    const jolt = this.jolt || 0; if (jolt) this.cam.position.x += jolt; this.r.render(this.scene, this.cam); if (jolt) this.cam.position.x -= jolt;   // 用力撞牆時輕輕震一下（tm-fx.js）
    // 平板跑不動時自動降低解析度
    if (dt > 0 && dt < .5) { this.fps += (1 / dt - this.fps) * .04; if (this.fps < 38 && ++this.slow > 90) { this.slow = 0; const p = this.r.getPixelRatio(); if (p > .75) { this.r.setPixelRatio(Math.max(.75, p - .25)); this.w = 0; } } else if (this.fps >= 38) this.slow = 0; }
  }
  clear() { this.drop(this.maze); this.drop(this.old?.maze); this.maze = this.old = null; this.pan = { x: 0, y: 0 }; this.mix = 1; }
  drop(g) { if (!g) return; this.scene.remove(g); g.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) { if (m.map?.isCanvasTexture) m.map.dispose(); m.dispose(); } }); }
}

/* 迷宮外圍的裝飾；顏色寫在頂點上，合併成一個模型。hull：放大一點點的背面，看起來就是深色外框線 */
function decorate(id, lv, th, tone, inkW, metals) {
  const lit = [], glow = [], hull = [], C = c => new THREE.Color(tone(c)), put = (g, c, x, y, z, to = lit, line = .03) => { line *= inkW; if (line) { g.computeBoundingSphere(); const k = 1 + line / g.boundingSphere.radius; hull.push(flat(g.clone().scale(k, k, k).translate(x, y, z - .015))); } to.push(flat(g.translate(x, y, z), (X, Y) => [X / 2, Y / 2], C(c))); };
  const cyl = (r, h, n = r < .12 ? 10 : 16, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2), ball = (r, d = 2) => new THREE.IcosahedronGeometry(r, r < .12 ? 1 : Math.min(d, 2)), box = (x, y, z, a = 0) => new THREE.BoxGeometry(x, y, z).rotateZ(a), torus = (r, t) => new THREE.TorusGeometry(r, t, 6, 24), egg = (rx, ry, rz, a = 0) => new THREE.SphereGeometry(1, Math.max(rx, ry) < .15 ? 8 : 12, Math.max(rx, ry) < .15 ? 6 : 8).scale(rx, ry, rz).rotateZ(a), pyr = (r, h) => new THREE.ConeGeometry(r, h, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4);
  const cz = WALL_H + .1, V = lv.walls.filter(k => k.outer).flatMap(k => k.p), corners = [[0, 0], [lv.w, 0], [0, lv.h], [lv.w, lv.h]].map(([x, y]) => V.reduce((m, p) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < m[0] ? [d, p] : m; }, [.75, null])[1]).filter(Boolean);
  const sides = [], clear = (x, y) => V.every(p => Math.hypot(p[0] - x, p[1] - y) > .62);   // 沿著迷宮左右兩側的外形擺，不碰到外牆
  for (const s of [-1, 1]) for (let i = 0; i < Math.floor(lv.h); i++) { const y = i + .5 + hash(i, s) * .4 - .2; let x = s < 0 ? -.42 : lv.w + .42; while (Math.abs(x - lv.w / 2) > 1 && clear(x - s * .1, y) && !lv.isFloor(x - s * .5, y)) x -= s * .1; sides.push([x + s * hash(s, i) * .25, y, i, s]); }
  const half = sides.filter((_, i) => i % 2 === 0), pal = metals || ['#ff8ab0', '#ffd766', '#7fe0c6', '#ad9bff', '#ffb070', '#8fd3ff'], coral = ['#ff8f80', '#ffb3d6', '#c793ff', '#ffc56e'], at = (x, y, a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d];
  const tree = (x, y, z, s, c) => { put(cyl(.09 * s, .4), '#a8754a', x, y, z - .3, lit, 0); for (let i = 0; i < 9; i++) { const [X, Y] = i ? at(x, y, i * .785, .25 * s) : [x, y]; put(ball(.2 * s * (.9 + hash(i, x) * .25)), c[i % c.length], X, Y, z + (i ? 0 : .16)); } };
  const flower = (x, y, z, r, c, mid = '#ffd766') => { for (let k = 0; k < 5; k++) put(egg(r * .55, r * .42, .03, k * 1.257), c, ...at(x, y, k * 1.257, r * .62), z, lit, .02); put(ball(r * .3), mid, x, y, z + .05, lit, .015); };
  ({
    wood() { corners.forEach(([x, y]) => put(cyl(.13, .06), '#ffd766', x, y, cz + .03)); half.forEach(([x, y, i]) => { const r = .3 + hash(i, x) * .1, c = pal[(i * 2 + 1) % 6]; for (let k = 0; k < 10; k++) put(box(.15, .12, .1, k * .628), c, ...at(x, y, k * .628, r * 1.05), -.9); put(torus(r * .76, r * .24), c, x, y, -.88); }); },
    sky() { half.forEach(([x, y], k) => { put(cyl(.5, .2, 14), '#a5dc72', x, y, -2); put(cyl(.25, .8, 9, .42), '#c9a982', x, y, -2.5); tree(x, y, -1.7, .95, k % 2 ? ['#ff9fc2', '#ffc4d9'] : ['#6cbf58', '#93d670']); }); },
    neon() { corners.forEach(([x, y]) => { put(box(.26, .26, .7), '#6a5fd0', x, y, .28); put(cyl(.08, .04), '#ff8ac4', x, y, .66, glow); }); half.forEach(([x, y], i) => { put(egg(.38, .38, .1), '#8f86ea', x, y, -1.4); put(torus(.29, .03), i % 2 ? '#6ff3ee' : '#ff8ac4', x, y, -1.3, glow, 0); put(ball(.15), '#bff6ff', x, y, -1.28, glow, .02); }); },
    candy() { corners.forEach(([x, y], i) => put(ball(.2, 3), pal[i], x, y, cz + .06)); sides.forEach(([x, y], i) => { if (i % 2) { put(cyl(.34, .4, 28, .24), pal[i % 6], x, y, -1.3); put(cyl(.1, .04), '#fffafa', x, y, -1.08, lit, .015); } else { put(ball(.3, 3), '#fff4f7', x, y, -1.3); put(torus(.2, .05), pal[i % 6], x, y, -1.05, lit, 0); } }); },
    ice() { corners.forEach(([x, y]) => put(ball(.19, 3), '#ffffff', x, y, cz)); sides.forEach(([x, y], i) => { if (i % 3 === 1) { put(ball(.26, 3), '#ffffff', x, y, -1.4); put(ball(.17, 3), '#ffffff', x, y + .22, -1.2); put(new THREE.ConeGeometry(.04, .16, 8), '#ffa552', x, y + .36, -1.03, lit, .015); } else for (let k = 0; k < 5; k++) { const a = k * 1.3 + i; put(new THREE.ConeGeometry(.13, .9, 6).rotateX(Math.PI / 2).rotateX(-Math.sin(a) * .7).rotateY(Math.cos(a) * .7), k % 2 ? '#b5e2fb' : '#e6f8ff', ...at(x, y, a, .17), -1.4); } }); },
    sea() { corners.forEach(([x, y]) => put(ball(.17, 3), '#fff3ea', x, y, cz + .08)); sides.forEach(([x, y], i) => { for (let k = 0; k < 11; k++) { const q = .095 * Math.sqrt(k); put(ball(.085 + hash(k, i) * .05, 1), coral[i % 4], ...at(x, y, k * 2.4, q), -1.4 + .2 * Math.cos(q * 4)); } }); },
    egypt() { corners.forEach(([x, y]) => { put(box(.28, .28, .75), '#e8b072', x, y, .3); put(pyr(.2, .2), '#ffd45c', x, y, .78); }); half.forEach(([x, y]) => { put(pyr(.52, .7), '#ffd58a', x, y, -1.2); put(pyr(.15, .2), '#ffc04a', x, y, -.92); }); },
    volcano() { corners.forEach(([x, y]) => put(ball(.22, 0), '#8a5560', x, y, cz)); sides.forEach(([x, y], i) => { const s = .26 + hash(i, y) * .14; put(cyl(s, .6, 11, s * .55), '#9a626b', x, y, -1.3); put(cyl(s * .42, .05), '#ffb347', x, y, -.99, glow, .02); }); },
    forest() { corners.forEach(([x, y]) => { put(cyl(.17, .1), '#a8754a', x, y, cz); put(cyl(.12, .04), '#ffe1ae', x, y, cz + .06, lit, .012); }); sides.forEach(([x, y, i], k) => { if (k % 3 === 0) { put(cyl(.1, .4), '#fff3dc', x, y, -1.3); put(egg(.32, .32, .2), '#f2695c', x, y, -1.05); for (let q = 0; q < 6; q++) put(cyl(.05 + q % 2 * .02, .03), '#ffffff', ...at(x, y, q * 1.05, .17 + q % 2 * .03), -.87, lit, 0); put(cyl(.07, .03), '#ffffff', x, y, -.83, lit, 0); } else if (k % 3 === 1) tree(x, y, -1.4, 1.05, ['#5fae5a', '#86cf72']); else { flower(x - .12, y, -1.2, .19, '#ffffff'); flower(x + .16, y + .2, -1.2, .15, '#ffb3d1'); } }); },
    dino() { corners.forEach(([x, y]) => { for (const a of [.8, 2.4]) put(ball(.13, 2), '#fff7e4', ...at(x, y, a, .09), cz + .03); }); sides.forEach(([x, y, i], k) => { if (k % 3 === 0) { const a = hash(i, 5) * 2 - 1; put(egg(.24, .32, .24, a), ['#fff3d6', '#cdeccb', '#d6e6ff'][k / 3 % 3], x, y, -1.2); for (let q = 0; q < 5; q++) put(egg(.055, .055, .02), ['#ff9f7a', '#6cb65b', '#7fa8e6'][k / 3 % 3], ...at(x, y, q * 1.3, .05 + q * .03), -.955, lit, 0); } else if (k % 3 === 1) { put(cyl(.09, .7), '#b07f4e', x, y, -1.6, lit, 0); for (let q = 0; q < 8; q++) put(egg(.27, .085, .04, q * .785), q % 2 ? '#6cc25e' : '#93d86e', ...at(x, y, q * .785, .25), -1.15); put(ball(.09), '#d99a4e', x, y, -1.05); } else { for (const e of [-1, 1]) { put(ball(.11), '#fff7e4', x - .22, y + e * .08, -1.2); put(ball(.11), '#fff7e4', x + .22, y + e * .08, -1.2); } put(cyl(.075, .42).rotateY(Math.PI / 2), '#fff7e4', x, y, -1.17); } }); },
    desk() { corners.forEach(([x, y], i) => { put(cyl(.15, .12, 24, .12), pal[i], x, y, cz + .06); put(cyl(.08, .1), pal[i], x, y, cz + .16, lit, .015); }); sides.forEach(([x, y, i, s], k) => { const c = pal[k % 6]; if (k % 3 === 0) { put(box(.17, .62, .15), c, x, y, -1.1); put(box(.17, .12, .16), '#ffb0c4', x, y - .36, -1.1); put(new THREE.ConeGeometry(.1, .22, 6), '#ffe9c8', x, y + .42, -1.1); put(new THREE.ConeGeometry(.035, .08, 6), '#3d4270', x, y + .5, -1.04, lit, 0); } else if (k % 3 === 1) { put(box(.42, .28, .2, .3), '#ffffff', x, y, -1.1); put(box(.24, .29, .21, .3), '#6fa8f0', x - .1, y - .03, -1.1, lit, .02); } else { put(torus(.24, .06), c, x, y, -1.1); put(torus(.13, .03), '#ffffff', x, y, -1.1, lit, 0); } }); },
    sakura() { corners.forEach(([x, y]) => { put(ball(.19, 3), '#ffe3a8', x, y, cz + .05); put(cyl(.1, .05), '#c24a48', x, y, cz + .24, lit, .015); }); sides.forEach(([x, y], k) => { if (k % 3 === 0) tree(x, y, -1.4, 1.1, ['#ffb3cc', '#ffd2e0', '#ff9dbd']); else if (k % 3 === 1) { put(cyl(.3, .04), '#7cc487', x, y, -1.4); flower(x + .05, y + .03, -1.3, .17, '#ffc4d6'); } else { put(cyl(.2, .5, 6), '#b9b4c4', x, y, -1.6); put(new THREE.ConeGeometry(.34, .22, 6).rotateX(Math.PI / 2), '#8d88a0', x, y, -1.2); put(ball(.07), '#d8d4e2', x, y, -1.06, lit, .015); } }); }
  })[id]?.();
  return { lit, glow, hull };
}
