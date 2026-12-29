/* 滾球迷宮 — 大螢幕的闖關賽道（限時闖關、分組對抗）。
   個人：S 形賽道，從第一名往回看得到 10 關；每顆球就是學生自己的球，照「過了幾關＋這一關點亮幾站」往前，第一名太前面時整條賽道往後捲。
   左下角的等候區：開始時是起跑區，之後放落後第一名超過 10 關的人。前三名戴金、銀、銅皇冠；人愈多球愈小。
   分組：每隊一條跑道，大球是全隊平均，小球是隊員。背景、賽道用這一局的主題和畫風。 */
import { thumb } from './tm-scene.js?v=tm19';
import { LOOK, texUrl, petUrl, mix } from './tm-skin.js?v=tm19';
import { bitImage } from './tm-show-kit.js?v=tm19';
import { TEAMS, seatColour } from './tm-common.js?v=tm19';
const pics = new Map(), pic = u => { let i = pics.get(u); if (!i) { i = new Image(); i.src = u; pics.set(u, i); } return i; }, ok = i => i.complete && i.naturalWidth > 0;
const ready = us => Promise.all(us.map(u => pic(u).decode().catch(() => {}))), clamp = (v, a, b) => v < a ? a : v > b ? b : v, FONT = '"Arial Black", "Microsoft JhengHei", sans-serif', TAU = Math.PI * 2;
export const progress = p => p ? (p.cl || 0) + (p.nd ? Math.min(1, p.lit / p.nd) * .88 : 0) : 0;

const SHOW = 10, METAL = [['#ffd23f', '#6b4300', '#ff5d6c'], ['#e8eef7', '#46536a', '#5aa9ff'], ['#e8955a', '#5a2a0c', '#ffe08a']];   // 看得到幾關；皇冠的顏色：面、邊、寶石

export class Track {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.balls = new Map(); this.big = new Map(); this.bits = []; this.cam = 0; this.t = 0; this.w = this.h = 0; this.back = null; this.raf = 0; this.last = 0; this.key = ''; this.teams = null; this.list = []; this.sprites = new Map(); }
  /* list：[{ seat, rank, p }]（名次順序）；teams：分組時的隊伍名次表；theme、style 外觀；tag 換一局就重來 */
  set({ list, teams = null, theme, style, tag }) {
    if (tag !== this.tag) { this.tag = tag; this.balls.clear(); this.big.clear(); this.bits = []; this.cam = 0; this.first = true; }
    this.list = list; this.teams = teams; this.theme = theme; this.style = style; this.layout(); this.place(); this.first = false;
  }
  start() { if (this.raf) return; this.last = 0; const f = now => { this.raf = requestAnimationFrame(f); if (this.c.offsetParent === null || now - this.last < 30) return; const dt = Math.min(.1, (now - (this.last || now)) / 1000); this.last = now; this.draw(dt); }; this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  /* ---------- 版面 ---------- */
  layout() {
    const w = this.c.clientWidth, h = this.c.clientHeight; if (!w || !h) return; const n = this.list.length, T = this.teams?.length || 0, lanes = n > 32 ? 4 : n > 10 ? 3 : 2, L0 = Math.max(2, Math.min(lanes, Math.floor(h / 3.12 * .72 * .94 / 32))), key = [w, h, L0, T, this.theme, this.style].join(); if (key === this.key) return;
    const flip = this.w === w && this.h === h; this.key = key; this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, 1.5); this.c.width = w * this.dpr; this.c.height = h * this.dpr; this.sprites.clear();
    if (T) { const oy = this.oy = Math.min(40, h * .055), lh = this.lh = (h - oy) / T; this.x0 = clamp(w * .27, 150, 210); this.one = lh < 105; this.D = lh * .5; this.d = this.one ? lh * .36 : Math.min(38, lh * .25); this.LV = Math.max(170, (w - this.x0) / 5); this.len = w - this.x0; this.lead = this.D * .8; }
    else {
      const R = 3, rh = this.rh = h / (R + .12), tw = this.tw = rh * .72; this.L = L0; this.d = Math.min(tw / L0 * .94, 62); this.pts = []; const r = rh / 2, xa = r + tw / 2 + 16, xb = w - xa, pw = clamp(w * .25, 150, 340); this.pen = { x: 10, y: h - rh * .56 - tw / 2, w: pw, h: tw }; let s = 0, px, py;
      const add = (x, y) => { if (this.pts.length) s += Math.hypot(x - px, y - py); px = x; py = y; this.pts.push([x, y, s]); };
      for (let i = 0; i < R; i++) { const y = h - rh * (i + .56), go = i % 2 === 0, a = i ? go ? xa : xb : pw + 10, b = go ? xb : xa; for (let k = 0; k <= 24; k++) add(a + (b - a) * k / 24, y); if (i < R - 1) for (let k = 1; k < 14; k++) { const q = k / 14 * Math.PI; add(b + (go ? 1 : -1) * Math.sin(q) * r, y - r + Math.cos(q) * r); } else add(go ? w - 10 : 10, y); }
      this.len = s; this.lead = this.d * .6; this.LV = (s - this.lead) / (SHOW + .55);
    }
    const id = ++this.ticket || (this.ticket = 1); ready([texUrl(this.theme, 'floor', this.style), texUrl(this.theme, 'abyss', this.style), petUrl(this.theme)]).then(() => { if (id === this.ticket) { const old = this.back; this.back = this.paint(); this.old = flip ? old : null; this.mix = 0; } });
  }
  /* 沿著賽道走 s 的位置：[x, y, 往前的方向 dx, dy] */
  at(s) { const P = this.pts; let a = 0, b = P.length - 1; if (s <= 0) b = 1; else if (s >= this.len) a = b - 1; else while (b - a > 1) { const m = (a + b) >> 1; if (P[m][2] <= s) a = m; else b = m; } const A = P[a], B = P[b], l = B[2] - A[2] || 1, k = (s - A[2]) / l; return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, (B[0] - A[0]) / l, (B[1] - A[1]) / l]; }
  /* 不會動的部分：背景、賽道、小裝飾。只在大小或主題改變時畫一次 */
  paint() {
    const { w, h, dpr, theme, style } = this, L = LOOK[theme], c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = g.lineCap = 'round';
    const A = pic(texUrl(theme, 'abyss', style)), F = pic(texUrl(theme, 'floor', style)); if (ok(A)) { const k = Math.max(w / A.width, h / A.height); g.drawImage(A, (w - A.width * k) / 2, (h - A.height * k) / 2, A.width * k, A.height * k); } g.fillStyle = 'rgba(10,8,26,.34)'; g.fillRect(0, 0, w, h);
    let fill = L.c; if (ok(F)) { fill = g.createPattern(F, 'repeat'); fill.setTransform(new DOMMatrix().scale(.5)); } const edge = this.edge = mix(L.d, '#100818', .35);
    const lane = path => { g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 9; g.strokeStyle = edge; path(18); g.restore(); g.strokeStyle = L.a; path(12); g.strokeStyle = edge; path(4); g.strokeStyle = fill; path(0); };
    if (this.teams) this.teams.forEach((_, i) => { const y = this.oy + this.lh * (i + .5), H = this.lh * .84; const box = k => { g.fillStyle = g.strokeStyle; g.beginPath(); g.roundRect(-30, y - H / 2 - k / 2, w + 60, H + k, 14); g.fill(); }; g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 6; g.strokeStyle = edge; box(12); g.restore(); g.strokeStyle = L.a; box(8); g.strokeStyle = edge; box(3); g.strokeStyle = fill; box(0); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.setLineDash([14, 16]); g.beginPath(); g.moveTo(this.x0, y + H * .06); g.lineTo(w, y + H * .06); g.stroke(); g.setLineDash([]); });
    else lane(k => { g.lineWidth = this.tw + k; g.beginPath(); this.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); });
    if (!this.teams) { const p = this.pen, box = (k, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(p.x - k, p.y - k, p.w + k * 2, p.h + k * 2, 18 + k); g.fill(); }; g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 9; box(9, edge); g.restore(); box(6, L.a); box(2, edge); box(0, fill); box(0, 'rgba(14,10,32,.42)'); }
    return c;
  }
  /* 每顆球的目標位置：照進度排隊，同樣進度的一排排往後站，才不會疊在一起 */
  place() {
    if (!this.w) return; const queue = (list, d, L) => { const end = Array(L).fill(1e9), mid = (L - 1) / 2; for (const e of [...list].sort((a, b) => progress(b.p) - progress(a.p) || (a.rank || 999) - (b.rank || 999) || a.seat - b.seat)) { const u = progress(e.p) * this.LV; let best = 0, v = -1e9; for (let k = 0; k < L; k++) { const q = Math.min(u, end[k] - d) - Math.abs(k - mid) * .1; if (q > v) { v = q; best = k; } } const to = Math.min(u, end[best] - d); end[best] = to; this.move(e, to, best - mid); } };
    const seen = new Set(this.list.map(e => e.seat)); for (const k of this.balls.keys()) if (!seen.has(k)) this.balls.delete(k);
    if (this.teams) { this.teams.forEach((t, i) => { queue(t.members.map(e => ({ ...e, team: t.team, row: i })), this.d * 1.02, this.one ? 1 : 2); const u = t.members.reduce((a, e) => a + progress(e.p), 0) / t.members.length * this.LV; let b = this.big.get(t.team); if (!b) this.big.set(t.team, b = { u, y: i }); b.to = u; b.row = i; b.t = t; }); this.top = Math.max(0, ...[...this.big.values()].map(b => b.to)); this.goal = Math.max(0, this.top - this.len * .56 + this.lead); }
    else { queue(this.list, this.d * 1.02, this.L); this.top = Math.max(0, ...this.list.map(e => progress(e.p))) * this.LV; this.goal = Math.max(0, this.top - SHOW * this.LV); this.crowd(); }
    if (this.first) this.cam = this.goal;
  }
  /* 等候區：還沒出發、或落後第一名超過 10 關的人，愈前面的愈靠近出口（右邊）。人多就再縮小，一定全部放得下 */
  crowd() {
    const P = this.pen, W = P.w - 12, H = P.h - 34, L = [...this.balls.values()].filter(b => { b.pen = b.to < this.goal - 1 || !progress(b.e.p); return b.pen; }).sort((a, b) => b.to - a.to || a.e.seat - b.e.seat); this.penN = L.length; if (!L.length) return;
    let d = Math.min(this.d, H); while (d > 8 && Math.floor(W / d) * Math.floor(H / d) < L.length) d -= .5; const rows = Math.floor(H / d); L.forEach((b, i) => { b.px = P.x + P.w - 6 - d * (Math.floor(i / rows) + .5); b.py = P.y + 28 + H / rows * (i % rows + .5); b.pd = d * .96; });
  }
  move(e, to, lane) { let b = this.balls.get(e.seat); if (!b) this.balls.set(e.seat, b = { u: this.first ? to : Math.min(to, 0) - 60, lane, row: e.row, hop: 0 }); const up = (e.p?.cl || 0) - (b.e?.p?.cl || 0); if (b.e && up > 0) b.party = .9; if (b.e && to > b.to + 6) b.hop = 1; b.e = e; b.to = to; b.toLane = lane; b.toRow = e.row; }

  /* ---------- 每格 ---------- */
  sprite(i, d) {
    const u = thumb(i || 0), im = pic(u); if (!ok(im)) return null; const k = i + '|' + Math.round(d); let c = this.sprites.get(k); if (c) return c; const q = Math.ceil(d * this.dpr); c = document.createElement('canvas'); c.width = c.height = q; const g = c.getContext('2d'); g.beginPath(); g.arc(q / 2, q / 2, q / 2, 0, 7); g.clip(); g.drawImage(im, -q * .01, -q * .01, q * 1.02, q * 1.02); this.sprites.set(k, c); return c;
  }
  ball(x, y, d, e, rot, ring, big) {
    const g = this.g; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + d * .07, y + d * .16, d * .5, d * .44, 0, 0, TAU); g.fill();
    g.fillStyle = ring; g.beginPath(); g.arc(x, y, d * .5, 0, TAU); g.fill(); const s = this.sprite(e.p?.b, d * .86); if (s) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(s, -d * .43, -d * .43, d * .86, d * .86); g.restore(); }
    const f = Math.max(12, d * (big ? .34 : .46)), t = String(e.seat); g.font = `900 ${f}px ${FONT}`; const w = Math.max(f * 1.25, g.measureText(t).width + f * .5); g.fillStyle = '#fff'; g.strokeStyle = '#1a1226'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(x - w / 2, y - f * .56 + d * .14, w, f * 1.16, f * .5); g.fill(); g.stroke(); g.fillStyle = '#1a1226'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + d * .14 + f * .05);
  }
  crown(x, y, s, k = 0, tilt = 0) { const g = this.g, [face, line, gem] = METAL[k]; g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s); g.fillStyle = face; g.strokeStyle = line; g.lineWidth = .09; g.lineJoin = 'round'; g.beginPath(); for (const p of [[-.5, .3], [-.6, -.28], [-.26, .02], [0, -.46], [.26, .02], [.6, -.28], [.5, .3]]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke(); g.fillStyle = gem; g.beginPath(); g.arc(0, .12, .1, 0, 7); g.fill(); g.restore(); }
  flag(x, y, dx, dy, half, n) {   // 過關線：橫過賽道的黑白格，旁邊一塊關卡牌
    const g = this.g, L = LOOK[this.theme]; const rows = this.teams ? this.teams.map((_, i) => [this.oy + this.lh * (i + .5), this.lh * .42]) : [[y, half]]; for (const [cy, H] of rows) { g.save(); g.translate(x, cy); g.rotate(Math.atan2(dy, dx)); const N = this.teams ? Math.max(6, Math.round(H / 7) * 2) : 8, k = H * 2 / N; g.globalAlpha = this.teams ? .75 : 1; for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : this.edge; g.fillRect(-k + j * k, -H + i * k, k, k); } g.restore(); }
    const t = n ? `過第 ${n} 關` : '起點', f = this.teams ? 14 : clamp(this.rh * .13, 14, 22); g.font = `900 ${f}px ${FONT}`; const w = g.measureText(t).width + f * 1.3, X = clamp(x, w / 2 + 4, this.w - w / 2 - 4), Y = this.teams ? this.oy * .36 : y - half - f * .62; g.fillStyle = this.edge; g.strokeStyle = L.c; g.lineWidth = 2.5; g.beginPath(); g.roundRect(X - w / 2, Y - f * .78, w, f * 1.56, f * .7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X, Y + 1);
  }
  spray(x, y) { const L = LOOK[this.theme]; for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 170; this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: a, vr: (Math.random() - .5) * 12, t: 0, s: 12 + Math.random() * 12, im: pic(bitImage(i % 3 ? L.bit : 'star', L.pal[i % L.pal.length], L.d)) }); } }
  draw(dt) {
    this.layout(); const g = this.g, { w, h } = this; if (!this.back || !w) return; this.t += dt; const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (this.old && this.mix < 1) { this.mix += dt / 1.2; g.drawImage(this.old, 0, 0, this.c.width, this.c.height); g.globalAlpha = Math.min(1, this.mix); } g.drawImage(this.back, 0, 0); g.globalAlpha = 1; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.lineJoin = 'round';
    this.cam = ease(this.cam, this.goal || 0, 1.1); const S = u => this.lead + u - this.cam, late = new Map(), far = new Map();
    const n0 = Math.max(0, Math.floor((this.cam - this.lead) / this.LV)), n1 = Math.ceil((this.cam + this.len) / this.LV); for (let n = n0; n <= n1; n++) { const s = S(n * this.LV); if (s < 0 || s > this.len) continue; if (this.teams) this.flag(this.x0 + s, h / 2, 1, 0, h / 2, n); else { const [x, y, dx, dy] = this.at(s); this.flag(x, y, dx, dy, this.tw / 2, n); } }
    const all = [...this.balls.values()].sort((a, b) => (b.e.rank || 999) - (a.e.rank || 999));
    for (const b of all) {
      const d = this.d, to = b.to - b.u, was = b.u, v = clamp(Math.abs(to) * 1.6, 26, this.LV * 1.1); b.u = Math.abs(to) < v * dt ? b.to : b.u + Math.sign(to) * v * dt; b.lane = ease(b.lane, b.toLane, 4); if (b.toRow !== undefined) b.row = ease(b.row ?? b.toRow, b.toRow, 3); b.rot = (b.rot || 0) + (b.u - was) / (d / 2); b.hop = Math.max(0, b.hop - dt * 1.4);
      const s = S(b.u); if (this.teams && s > this.len - d * .4) { const k = b.e.row; if (!far.has(k)) far.set(k, []); far.get(k).push(b.e.seat); b.party = 0; continue; } if (this.teams && s < d * .3) { const k = b.e.row; if (!late.has(k)) late.set(k, []); late.get(k).push(b.e.seat); continue; } let x, y, size = d; if (this.teams) { x = this.x0 + s; y = this.oy + this.lh * (b.row + .5) + this.lh * (this.one ? .22 : .2 + b.lane * .27 + .02); } else {
        if (!b.pen && s < 0) b.u = this.cam - this.lead; const [X, Y, dx, dy] = this.at(Math.max(0, s)); x = X - dy * b.lane * this.tw / this.L; y = Y + dx * b.lane * this.tw / this.L; b.in = b.in === undefined ? +!!b.pen : ease(b.in, +!!b.pen, 3.2);
        if (b.pen) { b.qx = b.qx === undefined ? b.px : ease(b.qx, b.px, 5); b.qy = b.qy === undefined ? b.py : ease(b.qy, b.py, 5); } if (b.in > .004 && b.qx !== undefined) { x += (b.qx - x) * b.in; y += (b.qy - y) * b.in; size = d + (b.pd - d) * b.in; }
      }
      const j = Math.sin(Math.min(1, b.hop) * Math.PI) * d * .3, lead = !this.teams && b.e.rank && b.e.rank <= 3 && b.e.p?.cl, col = this.teams ? TEAMS[b.e.team][1] : lead ? ['#ffd23f', '#e3ebf5', '#f0a05a'][b.e.rank - 1] : seatColour(b.e.seat); if (b.party) { b.party -= dt; if (b.party <= 0) { b.party = 0; this.spray(x, y); } }
      this.ball(x, y - j, size, b.e, b.rot, col); if (lead) this.crown(x + size * .25, y - j - size * .47, size * .46, b.e.rank - 1, .38 + Math.sin(this.t * 3 + b.e.rank) * .06);
    }
    if (!this.teams && this.pen) { const p = this.pen, t = this.goal > 1 ? this.penN ? `追趕中 ${this.penN} 人` : '大家都在前 10 關' : this.penN ? `起跑區 ${this.penN} 人` : '全部出發了'; g.font = '800 15px "Microsoft JhengHei", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b0'; g.fillText(t, p.x + 12, p.y + 15); }
    if (this.teams) for (const b of this.big.values()) {
      const to = b.to - b.u, was = b.u; b.u += clamp(to * 1.4 * dt, -this.LV * dt, this.LV * dt); b.y = ease(b.y, b.row, 3); b.rot = (b.rot || 0) + (b.u - was) / (this.D / 2); const s = clamp(S(b.u), this.D * .55, this.len - this.D), x = this.x0 + s, y = this.oy + this.lh * (b.y + .5) - this.lh * (this.one ? .13 : .16), [name, col] = TEAMS[b.t.team], D = this.D;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + D * .06, y + D * .12, D * .5, D * .46, 0, 0, TAU); g.fill(); g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, D / 2, 0, TAU); g.clip(); g.fillStyle = col; g.fillRect(-D, -D, D * 2, D * 2); g.rotate(b.rot); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(-D, -D * .1, D * 2, D * .2); g.restore(); const q = g.createRadialGradient(x - D * .16, y - D * .2, 1, x, y, D * .52); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.35, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(20,8,30,.4)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, D / 2, 0, TAU); g.fill(); g.strokeStyle = '#1a1226'; g.lineWidth = 2.5; g.stroke();
      g.font = `900 ${D * .4}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = D * .09; g.strokeStyle = '#1a1226'; g.fillStyle = '#fff'; g.strokeText(b.t.avg.toFixed(1), x, y + 1); g.fillText(b.t.avg.toFixed(1), x, y + 1); if (b.t.rank === 1 && b.t.cl) this.crown(x, y - D * .56 + Math.sin(this.t * 4) * 2, D * .5);
      const Y = this.oy + this.lh * (b.y + .5), H = this.lh * .84, f = Math.min(30, this.lh * .27); g.fillStyle = 'rgba(14,10,32,.88)'; g.beginPath(); g.roundRect(4, Y - H / 2, this.x0 - 12, H, 12); g.fill(); g.fillStyle = col; g.fillRect(4, Y - H / 2 + 8, 8, H - 16); g.textAlign = 'left'; g.font = `900 ${f}px ${FONT}`; g.fillText(`${b.t.rank && b.t.rank < 4 && b.t.cl ? ['🥇', '🥈', '🥉'][b.t.rank - 1] : ''}${name}`, 20, Y - H * .2); g.fillStyle = '#fff'; g.font = `900 ${f * .82}px ${FONT}`; g.fillText(`平均 ${b.t.avg.toFixed(2)} 關`, 20, Y + H * .24); if (this.x0 > 150 && this.lh > 105) { g.fillStyle = '#b9c6e4'; g.font = `700 ${f * .55}px "Microsoft JhengHei", sans-serif`; g.fillText(`共 ${b.t.cl} 關　⭐${b.t.gem}`, 20, Y + H * .02); }
    }
    for (const [k, l] of late) { l.sort((a, b) => a - b); const t = `◀ 後面還有 ${l.length} 人：${l.slice(0, 12).join('、')}${l.length > 12 ? '…' : ''} 號`; g.font = '800 15px "Microsoft JhengHei", sans-serif'; const W = g.measureText(t).width + 20, x = this.x0 + 2, y = this.oy + this.lh * (k + .5) + this.lh * .28; g.fillStyle = 'rgba(14,10,32,.85)'; g.beginPath(); g.roundRect(x, y - 13, W, 26, 13); g.fill(); g.fillStyle = '#ffe9b0'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 10, y + 1); }
    for (const [k, l] of far) { l.sort((a, b) => a - b); const t = `前面 ${l.length} 人：${l.slice(0, 6).join('、')}${l.length > 6 ? '…' : ''} 號 ▶`; g.font = '800 15px "Microsoft JhengHei", sans-serif'; const W = g.measureText(t).width + 20, x = w - W - 6, y = this.oy + this.lh * (k + .5) - this.lh * .24; g.fillStyle = 'rgba(14,10,32,.85)'; g.beginPath(); g.roundRect(x, y - 13, W, 26, 13); g.fill(); g.fillStyle = '#b8f5c8'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 10, y + 1); }
    const P = pic(petUrl(this.theme)); if (!this.teams && ok(P)) { const [x, y] = this.at(this.len), s = this.rh * .44, j = Math.abs(Math.sin(this.t * 3.2)) * 6; g.drawImage(P, w - s - 4, y - s * .5 - j, s, s); }
    this.bits = this.bits.filter(b => { b.t += dt; if (b.t > 1.3) return false; b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; g.save(); g.globalAlpha = Math.min(1, (1.3 - b.t) * 2); g.translate(b.x, b.y); g.rotate(b.r); if (ok(b.im)) g.drawImage(b.im, -b.s / 2, -b.s / 2, b.s, b.s); g.restore(); return true; });
  }
}
