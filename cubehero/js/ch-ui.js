/* 畫面上的文字：對話氣泡、名牌、傷害數字、縮圖、音效 */
import { topAt } from './ch-physics.js?v=ch3';
import { WATER, liftAt } from './ch-map.js?v=ch3';
const LINES = {
  start: ['枯掉的田好可憐，我們出發吧！', '巨能水晶，等我們來！'], '01': ['村口的菜園都枯了……', '先從簡單的小屋開始吧。'], '07': ['聽說風車頂上有小屋。', '風車還在轉，太好了。'], 12: ['蘋果園要一層一層往上爬。', '好香的蘋果！'], 23: ['麥子全都枯掉了……', '夕陽好漂亮，可是田好乾。'], 35: ['抓緊時間，等木筏靠岸！', '水車還在轉，水好清。'],
  mob: ['前面有史萊姆，要不要打？', '牠在閒逛，先不要吵牠。'], near: ['來吧！', '看我的厲害！'], low: ['好痛……先找帳篷休息！', '體力快不夠了！'], hay: ['稻草堆！跳上去會彈很高喔。'], lift: ['等升降台下來再上去。'], raft: ['木筏會漂回來，等一下再跳。'],
  high: ['哇，這裡好高！', '風好大，站穩了！'], deep: ['下面好暗，小心腳步。'], water: ['噗通！水好冰！', '掉進水裡了……'], house: ['這裡有小屋，進去挑戰看看！', '這題我會不會呢？'], portal: ['傳送點！要去下一張地圖嗎？'], tent: ['帳篷！在這裡休息一下。'], win: ['打贏了！', '贏了，繼續前進！'], level: ['我變強了！'], faint: ['頭好暈……'], coin: ['金幣存起來，以後買裝備。'], idle: ['休息一下也不錯。', '接下來要往哪裡走？'],
  right: ['答對了，太棒了！', '數學就是我的力量！'], wrong: ['差一點點，再想想。', '沒關係，等一下換一題。'], cloud: ['那朵雲上面好像有東西……', '要是會飛就好了。'], feather: ['風之羽毛！集滿就能飛？'], wing: ['我會飛了！去雲上看看！'], sky: ['雲上面真的有秘密！', '從這裡看得到整片田。'], chest: ['是寶箱！'], back: ['以前去過的地圖，說不定也有秘密。'], mate: ['有同伴來了！', '一起加油吧！'], lazy: ['去小屋看看吧！', '答題的經驗值多很多喔。']
}, HOT = new Set(['low', 'near', 'faint', 'water', 'right', 'wrong', 'feather', 'wing', 'chest']);
export class Talk {
  constructor(box) { this.b = document.createElement('div'); this.b.className = 'bub'; this.b.hidden = true; box.append(this.b); this.t = 0; this.gap = 0; this.last = {}; this.said = new Map(); }
  /* 一般的話至少隔 12 秒（原型調短，方便看效果；正式版 25 秒），危險提醒隔 5 秒；同一句 60 秒內不重複 */
  say(k, now) { const hot = HOT.has(k); if (now < this.gap + (hot ? 5 : 12) || now < (this.last[k] ?? -99) + (hot ? 9 : 40)) return; const l = LINES[k].filter(s => now > (this.said.get(s) ?? -99) + 60); if (!l.length) return; const s = l[Math.floor(Math.random() * l.length)]; this.said.set(s, now); this.last[k] = this.gap = now; this.b.textContent = s; this.b.classList.toggle('hot', hot); this.b.hidden = false; this.t = 2.8; this.w = this.b.offsetWidth; }
  put(x, y, dt, W) { if (this.t <= 0) return; this.t -= dt; if (this.t <= 0) { this.b.hidden = true; return; } const l = Math.max(8, Math.min(W - this.w - 8, x - this.w / 2)); this.b.style.transform = `translate(${l}px,${Math.max(110, y)}px) translateY(-100%)`; }
}
export class Pops {
  constructor(box) { this.box = box; this.l = []; }
  add(x, y, text, cls = '') { const e = document.createElement('div'); e.className = 'dm ' + cls; e.textContent = text; this.box.append(e); this.l.push({ e, x: x + (Math.random() - .5) * .4, y, t: 0 }); }
  update(dt, proj) { this.l = this.l.filter(p => { p.t += dt; if (p.t > .95) { p.e.remove(); return false; } const [a, b] = proj(p.x, p.y + 1.1 * (1 - (1 - Math.min(1, p.t * 2)) ** 2)), k = p.t < .1 ? 1.5 - p.t * 5 : 1; p.e.style.transform = `translate(${a}px,${b}px) translate(-50%,-50%) scale(${k})`; p.e.style.opacity = p.t > .65 ? (0.95 - p.t) / .3 : 1; return true; }); }
}
export class Tags {
  constructor(box, n) { this.e = Array.from({ length: n }, () => { const d = document.createElement('div'); d.className = 'nm'; d.innerHTML = '<span></span><div class="bar"><i></i></div>'; box.append(d); return { d, s: d.firstChild, b: d.lastChild, i: d.lastChild.firstChild }; }); }
  update(ms, hs, proj, W) { ms.forEach((m, k) => { const t = this.e[k], [x, y] = proj(m.x, m.y + hs[k] + .25), on = m.hp > 0 && x > -60 && x < W + 60 && m.z > -.9; t.d.hidden = !on; if (!on) return; const s = `Lv ${m.lv} 史萊姆`; if (t.s.textContent !== s) t.s.textContent = s; t.b.hidden = m.hp >= m.max; t.i.style.width = 100 * m.hp / m.max + '%'; t.d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }); }
}
/* 把整張地圖畫進畫布：m 地圖、box [x, y, 寬, 高]；seen 有給就只畫走過的格子 */
export function sketch(c, m, [bx, by, bw, bh], { seen, p, mobs = [], mates = [], shut, open, wing } = {}) {
  const y0 = -11, y1 = Math.max(...m.cloud.map(l => l[2])) + 6, k = Math.min(bw / (m.x1 - m.x0), bh / (y1 - y0)), ox = bx + (bw - (m.x1 - m.x0) * k) / 2, oy = by + (bh - (y1 - y0) * k) / 2, X = v => ox + (v - m.x0) * k, Y = v => oy + (y1 - v) * k, u = Math.max(1, bw / 720); c.save(); c.beginPath();
  if (seen) for (const s of seen) { const [i, j] = s.split(',').map(Number); c.rect(X(i * 4) - .5, Y(j * 4 + 4) - .5, 4 * k + 1, 4 * k + 1); } else c.rect(bx, by, bw, bh); c.clip(); c.fillStyle = '#bfe6fa'; c.fillRect(bx, by, bw, bh); c.fillStyle = '#3aa5e0'; for (const [a, b] of m.water) c.fillRect(X(a), Y(WATER), (b - a) * k, 9999);
  for (const g of m.ground) { c.fillStyle = '#a4683c'; c.beginPath(); c.moveTo(X(g[0]), Y(g[2])); c.lineTo(X(g[1]) + .6, Y(g[3])); c.lineTo(X(g[1]) + .6, Y(-20)); c.lineTo(X(g[0]), Y(-20)); c.fill(); c.strokeStyle = '#4faf2c'; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(X(g[0]), Y(g[2])); c.lineTo(X(g[1]), Y(g[3])); c.stroke(); }
  for (const l of [...m.ledge, ...m.lift.map(l => l.dx ? [l.x0, l.x1 + l.dx, l.y] : [l.x0, l.x1, (l.a + l.b) / 2])]) { c.fillStyle = '#4f8f36'; c.fillRect(X(l[0]), Y(l[2]), (l[1] - l[0]) * k, 5 * u); } for (const l of m.cloud) { c.fillStyle = wing ? '#ffffff' : '#ffffff90'; c.beginPath(); c.roundRect(X(l[0]), Y(l[2]), (l[1] - l[0]) * k, 8 * u, 4 * u); c.fill(); }
  m.house.forEach((h, i) => { const a = X(h.x), b = Y(h.y), d = 8 * u; c.fillStyle = shut?.has(i) ? '#9aa39a' : '#ffcf5c'; c.strokeStyle = '#6a3d14'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(a - d, b - d); c.lineTo(a, b - 2.1 * d); c.lineTo(a + d, b - d); c.lineTo(a + d, b); c.lineTo(a - d, b); c.closePath(); c.fill(); c.stroke(); }); for (const [x, y] of m.tent) { const a = X(x), b = Y(y), d = 7 * u; c.fillStyle = '#ff6a48'; c.beginPath(); c.moveTo(a - d, b); c.lineTo(a, b - 1.8 * d); c.lineTo(a + d, b); c.fill(); }
  c.strokeStyle = '#0a93b8'; c.lineWidth = 3.4 * u; for (const [x, y] of m.portal) { c.beginPath(); c.arc(X(x), Y(y) - 8 * u, 6 * u, 0, 7); c.stroke(); } if (wing && !open) { const [x, y] = m.secret.chest; c.fillStyle = '#c9781f'; c.fillRect(X(x) - 6 * u, Y(y) - 9 * u, 12 * u, 9 * u); } c.fillStyle = '#ee3a3a'; for (const q of mobs) if (q.hp > 0) { c.beginPath(); c.arc(X(q.x), Y(q.y) - 4 * u, 3.6 * u, 0, 7); c.fill(); } c.restore();
  for (const a of mates) { c.fillStyle = '#4aa8ff'; c.strokeStyle = '#fff'; c.lineWidth = 2.4 * u; c.beginPath(); c.arc(X(a.x), Y(a.y) - 6 * u, 6 * u, 0, 7); c.fill(); c.stroke(); }
  if (p) { c.fillStyle = '#ffe14d'; c.strokeStyle = '#2a2238'; c.lineWidth = 3 * u; c.beginPath(); c.arc(X(p.x), Y(p.y) - 6 * u, 7 * u, 0, 7); c.fill(); c.stroke(); }
}
/* 右上角的地圖：只畫走過的區域 */
export class Mini {
  constructor(c) { this.c = c; this.x = c.getContext('2d'); this.seen = new Set(); }
  look(x, y, w, h) { for (let i = Math.floor((x - w / 2) / 4); i <= Math.floor((x + w / 2) / 4); i++) for (let j = Math.floor((y - h / 2) / 4); j <= Math.floor((y + h / 2) / 4); j++) this.seen.add(i + ',' + j); }
  draw(m, o) { const { width: w, height: h } = this.c; this.x.clearRect(0, 0, w, h); sketch(this.x, m, [0, 0, w, h], { ...o, seen: this.seen }); }
}
/* 簡單合成音效，不需要音檔 */
let ac; export const sfx = { on: true, wake() { try { ac ??= new AudioContext(); ac.resume(); } catch { /* 沒有聲音也能玩 */ } } };
const beep = (f0, f1, d, v = .12, type = 'sine', at = 0) => { if (!ac || !sfx.on) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
export const snd = { jump: () => beep(300, 620, .16, .1), land: () => beep(170, 70, .1, .16, 'triangle'), bounce: () => beep(180, 900, .32, .13), coin: () => { beep(1180, 1180, .07, .06, 'square'); beep(1570, 1570, .16, .06, 'square', .07); }, sword: () => beep(900, 220, .1, .05, 'sawtooth'), bow: () => beep(520, 210, .12, .09, 'triangle'), hit: () => beep(240, 90, .12, .16, 'square'), ouch: () => beep(330, 120, .2, .12, 'square'), pop: () => beep(420, 1250, .15, .11), splash: () => beep(700, 100, .4, .12, 'triangle'), level: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, f, .16, .09, 'triangle', i * .1)), right: () => [784, 988, 1175].forEach((f, i) => beep(f, f, .2, .1, 'triangle', i * .09)), wrong: () => beep(260, 180, .3, .1, 'triangle'), door: () => beep(300, 420, .14, .08, 'triangle'), warp: () => beep(220, 1500, .55, .1), wing: () => beep(420, 700, .18, .06), chest: () => [392, 523, 659, 1046].forEach((f, i) => beep(f, f, .22, .09, 'triangle', i * .11)), tent: () => [659, 880].forEach((f, i) => beep(f, f, .16, .08, 'sine', i * .11)) };
/* 腳下最近的地面高度，用來畫落點影子 */
export const under = (m, x, y, t, wing) => { let b = -99; for (const g of m.ground) if (x >= g[0] && x <= g[1] && topAt(g, x) <= y + .4) b = Math.max(b, topAt(g, x)); for (const l of wing ? [...m.ledge, ...m.cloud] : m.ledge) if (x > l[0] && x < l[1] && l[2] <= y + .1) b = Math.max(b, l[2]); for (const l of m.lift) { const [a, c, h] = liftAt(l, t); if (x > a && x < c && h <= y + .1) b = Math.max(b, h); } return b; };
/* 小屋門上的牌子：單元、難度、經驗值；答完或倒數時改字 */
export class Signs {
  constructor(box) { this.box = box; this.e = []; }
  set(m) { for (const e of this.e) e.remove(); this.m = m; this.e = m.house.map(() => { const d = document.createElement('div'); d.className = 'sign'; d.hidden = true; this.box.append(d); return d; }); }
  update(p, text, proj, W) { this.m.house.forEach((h, i) => { const e = this.e[i], near = Math.abs(h.x - p.x) < 9 && Math.abs(h.y - p.y) < 8, [x, y] = near ? proj(h.x, h.y + (h.high ? 6.5 : 4.7)) : [0, 0]; e.hidden = !near || x < -90 || x > W + 90; if (e.hidden) return; const [t, c] = text(i); if (e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; } e.className = 'sign ' + c; e.style.transform = `translate(${x}px,${Math.max(8, y)}px) translate(-50%,-50%)`; }); }
}
