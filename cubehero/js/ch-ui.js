/* 畫面上的文字：對話氣泡、名牌、傷害數字、縮圖、音效 */
import { topAt } from './ch-physics.js?v=ch1';
const LINES = {
  start: ['枯掉的田好可憐，我們出發吧！', '聽說風車頂上有小屋。'], mob: ['前面有史萊姆，要不要打？', '牠在閒逛，先不要吵牠。'], near: ['來吧！', '看我的厲害！'], low: ['好痛……先找帳篷休息！', '體力快不夠了！'], hay: ['稻草堆！跳上去會彈很高喔。'], lift: ['等升降台下來再上去。'],
  high: ['哇，這裡好高！', '風好大，站穩了！'], deep: ['下面好暗，小心腳步。'], water: ['噗通！水好冰！', '掉進水裡了……'], house: ['這裡有小屋！題目下一階段開放。'], portal: ['傳送點！下一階段就能去別張地圖。'], tent: ['帳篷！在這裡休息一下。'], win: ['打贏了！', '贏了，繼續前進！'], level: ['我變強了！'], faint: ['頭好暈……'], coin: ['金幣存起來，以後買裝備。'], idle: ['休息一下也不錯。', '接下來要往哪裡走？']
}, HOT = new Set(['low', 'near', 'faint', 'water']);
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
  update(ms, hs, proj, W) { ms.forEach((m, k) => { const t = this.e[k], [x, y] = proj(m.x, m.y + hs[k] + .25), on = m.hp > 0 && x > -60 && x < W + 60; t.d.hidden = !on; if (!on) return; const s = `Lv ${m.lv} 史萊姆`; if (t.s.textContent !== s) t.s.textContent = s; t.b.hidden = m.hp >= m.max; t.i.style.width = 100 * m.hp / m.max + '%'; t.d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }); }
}
/* 地圖縮圖：只畫走過的區域（4×4 一格） */
export class Mini {
  constructor(c, map) { this.c = c; this.x = c.getContext('2d'); this.m = map; this.seen = new Set(); this.y0 = -11; this.y1 = 24; this.k = Math.min(c.width / (map.x1 - map.x0), c.height / (this.y1 - this.y0)); }
  look(x, y, w, h) { for (let i = Math.floor((x - w / 2) / 4); i <= Math.floor((x + w / 2) / 4); i++) for (let j = Math.floor((y - h / 2) / 4); j <= Math.floor((y + h / 2) / 4); j++) this.seen.add(i + ',' + j); }
  draw(p, mobs) {
    const { x: c, m, k } = this, X = v => (v - m.x0) * k, Y = v => (this.y1 - v) * k; c.clearRect(0, 0, this.c.width, this.c.height); c.save(); c.beginPath(); for (const s of this.seen) { const [i, j] = s.split(',').map(Number); c.rect(X(i * 4) - .5, Y(j * 4 + 4) - .5, 4 * k + 1, 4 * k + 1); } c.clip();
    c.fillStyle = '#bfe6fa'; c.fillRect(0, 0, this.c.width, this.c.height); c.fillStyle = '#3aa5e0'; c.fillRect(X(30), Y(m.water), 5 * k, 99); for (const g of m.ground) { c.fillStyle = '#a4683c'; c.beginPath(); c.moveTo(X(g[0]), Y(g[2])); c.lineTo(X(g[1]) + .6, Y(g[3])); c.lineTo(X(g[1]) + .6, Y(-20)); c.lineTo(X(g[0]), Y(-20)); c.fill(); c.strokeStyle = '#4faf2c'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(g[0]), Y(g[2])); c.lineTo(X(g[1]), Y(g[3])); c.stroke(); }
    for (const l of [...m.ledge, ...m.lift.map(l => [l.x0, l.x1, (l.a + l.b) / 2])]) c.fillStyle = '#4f8f36', c.fillRect(X(l[0]), Y(l[2]), (l[1] - l[0]) * k, 6);
    for (const h of m.house) { const a = X(h.x), b = Y(h.y); c.fillStyle = '#ffcf5c'; c.strokeStyle = '#6a3d14'; c.lineWidth = 2; c.beginPath(); c.moveTo(a - 9, b - 9); c.lineTo(a, b - 19); c.lineTo(a + 9, b - 9); c.lineTo(a + 9, b); c.lineTo(a - 9, b); c.closePath(); c.fill(); c.stroke(); } for (const [x, y] of m.tent) { const a = X(x), b = Y(y); c.fillStyle = '#ff7a5c'; c.beginPath(); c.moveTo(a - 8, b); c.lineTo(a, b - 14); c.lineTo(a + 8, b); c.fill(); }
    c.strokeStyle = '#0a93b8'; c.lineWidth = 4; for (const [x, y] of m.portal) { c.beginPath(); c.arc(X(x), Y(y) - 9, 7, 0, 7); c.stroke(); } c.fillStyle = '#ee3a3a'; for (const q of mobs) if (q.hp > 0) { c.beginPath(); c.arc(X(q.x), Y(q.y) - 4, 4, 0, 7); c.fill(); } c.restore();
    c.fillStyle = '#ffe14d'; c.strokeStyle = '#2a2238'; c.lineWidth = 3; c.beginPath(); c.arc(X(p.x), Y(p.y) - 6, 8, 0, 7); c.fill(); c.stroke();
  }
}
/* 簡單合成音效，不需要音檔 */
let ac; export const sfx = { on: true, wake() { try { ac ??= new AudioContext(); ac.resume(); } catch { /* 沒有聲音也能玩 */ } } };
const beep = (f0, f1, d, v = .12, type = 'sine', at = 0) => { if (!ac || !sfx.on) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
export const snd = { jump: () => beep(300, 620, .16, .1), land: () => beep(170, 70, .1, .16, 'triangle'), bounce: () => beep(180, 900, .32, .13), coin: () => { beep(1180, 1180, .07, .06, 'square'); beep(1570, 1570, .16, .06, 'square', .07); }, sword: () => beep(900, 220, .1, .05, 'sawtooth'), bow: () => beep(520, 210, .12, .09, 'triangle'), hit: () => beep(240, 90, .12, .16, 'square'), ouch: () => beep(330, 120, .2, .12, 'square'), pop: () => beep(420, 1250, .15, .11), splash: () => beep(700, 100, .4, .12, 'triangle'), level: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, f, .16, .09, 'triangle', i * .1)), tent: () => [659, 880].forEach((f, i) => beep(f, f, .16, .08, 'sine', i * .11)) };
/* 腳下最近的地面高度，用來畫落點影子 */
export const under = (m, x, y) => { let b = -99; for (const g of m.ground) if (x >= g[0] && x <= g[1]) b = Math.max(b, topAt(g, x) <= y + .4 ? topAt(g, x) : -99); for (const l of m.ledge) if (x > l[0] && x < l[1] && l[2] <= y + .1) b = Math.max(b, l[2]); return b; };
