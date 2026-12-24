/* 賓果連線 — 開獎動畫（第三階段 之二）：魔術帽、抓娃娃機、貓咪推杯子、披薩師傅、外星飛碟、跳水選手、章魚舉牌、武俠劍客
   介面和 bg-anims.js 相同：{ name, icon, ready, dur(k), cues(k), draw(c, t, nums, ctx) }；畫面只由經過的秒數 t 決定。 */
import { W, H, clamp, lerp, seg, outCubic, inQuad, outBack, outBounce, spread, hashN, FONT, COMIC, txt, poly, ellipse, ink, rrect, burst, ball, shade, speedLines, puff, tag, PALETTE, rowX, bell, numText } from './bg-draw.js?v=bg21';

const TAIL = 2.6;
const endCues = (k, last) => [[last + 1.2, 'fanfare']];

/* 號碼牌（白板＋粗字），給兔子、章魚、劍客用 */
function sign(c, x, y, w, h, n, rot = 0, col = '#fff') {
  c.save(); c.translate(x, y); c.rotate(rot);
  rrect(c, -w / 2, -h / 2, w, h, 14); ink(c, col, 6);
  const s = String(n);
  txt(c, s, 0, 2, Math.min(h * 0.72, (w * (s.length >= 3 ? 0.9 : 1.1)) / s.length * 1.15), { fill: '#141414' });
  c.restore();
}

/* ======================================================================
   魔術帽：舞台聚光燈，魔術棒敲帽子「叮」，兔子舉著號碼牌跳出來，蹦蹦跳到台前站好
   ====================================================================== */
export const magic = {
  name: '魔術帽', icon: '🎩', ready: true,
  pops: k => (k === 1 ? [4.6] : spread(k, 3.0, 9.6)),
  dur(k) { return this.pops(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.2, 'drum']];
    this.pops(k).forEach(e => q.push([e - 0.75, 'whoosh'], [e - 0.5, 'sparkle'], [e, 'pop'], [e + 0.05, 'reveal'], [e + 0.45, 'boing'], [e + 0.85, 'boing']));
    const L = this.pops(k)[k - 1];
    return q.concat([[L + 1.2, 'fanfare'], [L + 1.3, 'clap']]);
  },
  draw(c, t, nums) {
    const k = nums.length, ps = this.pops(k), last = ps[k - 1];
    // 舞台：深紫背景、紅布幕、地板
    c.fillStyle = '#1a0b2e'; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = 0.35; c.beginPath(); c.moveTo(700, 0); c.lineTo(900, 0); c.lineTo(1250, 860); c.lineTo(350, 860); c.closePath(); c.fillStyle = '#fff6c8'; c.fill(); c.restore();
    for (let s = 0; s < 2; s++) {
      const x0 = s ? W : 0, dir = s ? -1 : 1;
      for (let j = 0; j < 5; j++) { const x = x0 + dir * (j * 50 + 20); c.fillStyle = j % 2 ? '#a8102a' : '#c8173a'; c.beginPath(); c.moveTo(x - 30, 0); c.quadraticCurveTo(x + dir * 40 + Math.sin(t + j) * 6, 450, x - 30 + dir * 20, 860); c.lineTo(x + 30, 860); c.quadraticCurveTo(x + dir * 60, 450, x + 30, 0); c.closePath(); c.fill(); }
    }
    c.fillStyle = '#c8173a'; c.fillRect(0, 0, W, 60); for (let x = 0; x < W; x += 80) { c.beginPath(); c.arc(x + 40, 60, 40, 0, Math.PI); c.fill(); } c.fillStyle = '#e8b33c'; c.fillRect(0, 0, W, 10);
    c.fillStyle = '#6b3d16'; c.fillRect(0, 820, W, 80); c.fillStyle = '#8a5326'; c.fillRect(0, 820, W, 12);
    // 小桌子＋帽子
    const HX = 800, HY = 560;
    rrect(c, HX - 130, HY + 70, 260, 26, 8); ink(c, '#3a2a5a', 5); c.fillStyle = '#3a2a5a'; c.fillRect(HX - 14, HY + 96, 28, 724 - HY); rrect(c, HX - 80, 800, 160, 22, 8); ink(c, '#3a2a5a', 5);
    const jump = ps.reduce((m, e) => Math.max(m, bell(seg(t, e - 0.15, e + 0.2))), 0);
    // 兔子們
    const sc = k <= 4 ? 1 : 0.85;
    nums.forEach((n, i) => {
      const e = ps[i];
      if (t < e - 0.05) return;
      const nL = Math.ceil(k / 2), tx = i < nL ? rowX(i, nL, 380, 520, 250) : rowX(i - nL, k - nL, 1220, 520, 250), ty = 820;
      const up = outBack(seg(t, e - 0.05, e + 0.3)), hop = seg(t, e + 0.35, e + 1.15);
      let x, y;
      if (hop <= 0) { x = HX; y = HY + 40 - up * 190; }
      else { const h1 = Math.min(1, hop * 2), h2 = Math.max(0, hop * 2 - 1); const mid = lerp(HX, tx, 0.5); x = hop < 0.5 ? lerp(HX, mid, h1) : lerp(mid, tx, h2); const base = hop < 0.5 ? lerp(HY - 150, (HY + ty) / 2, h1) : lerp((HY + ty) / 2, ty, h2); y = base - Math.sin((hop < 0.5 ? h1 : h2) * Math.PI) * 150; }
      // 回到地上後輕輕跳
      if (hop >= 1) y = ty - Math.abs(Math.sin(t * 4 + i)) * 12;
      c.save();
      if (hop <= 0) { c.beginPath(); c.rect(0, 0, W, HY + 40); c.clip(); }
      rabbit(c, x, y, sc, n, hop >= 1 ? Math.sin(t * 3 + i) * 0.06 : 0);
      c.restore();
    });
    // 帽身（蓋住還在裡面的兔子下半身）
    c.save(); c.translate(HX, HY + 70); c.scale(1 + jump * 0.12, 1 - jump * 0.1);
    rrect(c, -95, -150, 190, 150, 10); ink(c, '#1d1d24', 6); c.fillStyle = '#c8173a'; c.fillRect(-95, -50, 190, 26);
    ellipse(c, 0, -2, 150, 22); ink(c, '#1d1d24', 6);
    ellipse(c, 0, -150, 95, 18); ink(c, '#0a0a0f', 5);
    c.restore();
    // 戴白手套的手＋魔術棒：每次從右上方伸過來敲一下帽子
    const tap = ps.reduce((m, e) => Math.max(m, bell(seg(t, e - 0.8, e - 0.2))), 0);
    if (tap > 0) {
      const hx = lerp(W + 120, HX + 330, tap), hy = lerp(120, 300, tap);
      c.save(); c.translate(hx, hy); c.rotate(-0.55 - tap * 0.25);
      rrect(c, -260, -10, 250, 20, 8); ink(c, '#141414', 4, '#000'); c.fillStyle = '#fff'; c.fillRect(-260, -10, 40, 20);
      ellipse(c, 10, 0, 46, 38); ink(c, '#fff', 5); ellipse(c, -10, -30, 18, 14); ink(c, '#fff', 4);
      c.restore();
      if (tap > 0.85) for (let j = 0; j < 8; j++) { const a = j * 0.8 + t * 3; burst(c, HX + Math.cos(a) * 120, HY - 90 + Math.sin(a) * 60, 22, 9, 4, '#ffe600', a, 0); }
    }
    if (t > last + 1.2) { const p = seg(t, last + 1.2, last + 1.6); txt(c, '鏘鏘～！', 800, 200, 130 * outBack(p), { fill: '#ffe600', stroke: '#6a0d2a', lw: 16 }); }
  }
};
function rabbit(c, x, y, s, n, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  // y 是腳底
  ellipse(c, 0, -70, 58, 72); ink(c, '#fff', 6);
  ellipse(c, -30, -6, 26, 12); ink(c, '#fff', 5); ellipse(c, 30, -6, 26, 12); ink(c, '#fff', 5);
  // 耳朵
  [[-24, -0.15], [24, 0.15]].forEach(([dx, r]) => { c.save(); c.translate(dx, -200); c.rotate(r); ellipse(c, 0, -60, 20, 62); ink(c, '#fff', 5); ellipse(c, 0, -58, 9, 44); c.fillStyle = '#ffb3c6'; c.fill(); c.restore(); });
  c.beginPath(); c.arc(0, -170, 56, 0, Math.PI * 2); ink(c, '#fff', 6);
  c.beginPath(); c.arc(-20, -178, 8, 0, Math.PI * 2); c.arc(20, -178, 8, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
  ellipse(c, 0, -160, 9, 6); c.fillStyle = '#ff7aa0'; c.fill();
  c.beginPath(); c.moveTo(-10, -148); c.quadraticCurveTo(0, -140, 0, -150); c.quadraticCurveTo(0, -140, 10, -148); c.lineWidth = 3; c.strokeStyle = '#141414'; c.stroke();
  ellipse(c, -34, -158, 10, 6); ellipse(c, 34, -158, 10, 6); c.fillStyle = 'rgba(255,150,180,.7)'; c.fill();
  // 手舉牌
  c.lineWidth = 12; c.strokeStyle = '#fff'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-44, -100); c.lineTo(-70, -250); c.moveTo(44, -100); c.lineTo(70, -250); c.stroke();
  c.lineWidth = 5; c.strokeStyle = '#141414';
  sign(c, 0, -300, 190, 120, n, 0);
  c.restore();
}

/* ======================================================================
   抓娃娃機：爪子移過去、往下抓、夾起娃娃、送到出口；掉進獎品區後亮出號碼
   ====================================================================== */
export const claw = {
  name: '抓娃娃機', icon: '🧸', ready: true,
  drops: k => (k === 1 ? [4.8] : spread(k, 3.2, 9.8)),
  dur(k) { return this.drops(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.2, 'beep']];
    this.drops(k).forEach(e => q.push([e - 1.7, 'beep'], [e - 1.3, 'whoosh'], [e - 1.05, 'kachunk'], [e - 0.6, 'whoosh'], [e - 0.15, 'plop'], [e, 'reveal']));
    const L = this.drops(k)[k - 1];
    return q.concat([[L + 1.1, 'coins'], [L + 1.3, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, ds = this.drops(k), last = ds[k - 1];
    // 背景：遊樂場霓虹
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2b0f4c'); g.addColorStop(1, '#0f2b4c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { c.fillStyle = `hsla(${(i * 47 + t * 60) % 360},90%,65%,${0.3 + 0.3 * Math.sin(t * 4 + i)})`; c.beginPath(); c.arc(30 + i * 54, 24, 9, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(30 + i * 54, 876, 9, 0, Math.PI * 2); c.fill(); }
    // 機台
    const GX = 120, GY = 90, GW = 880, GH = 520, FLOOR = GY + GH - 20, CHX = GX + 110;
    rrect(c, GX - 30, GY - 70, GW + 60, 70, 20); ink(c, '#ff4d9d', 7); txt(c, '★ 號碼娃娃機 ★', GX + GW / 2, GY - 35, 46, { fill: '#fff', stroke: '#7a0c3a', lw: 8 });
    rrect(c, GX - 30, GY, GW + 60, GH + 230, 0); ink(c, '#ff4d9d', 7);
    c.fillStyle = '#bfe8ff'; c.fillRect(GX, GY, GW, GH);
    // 娃娃堆
    const R = (i, j) => hashN(i * 7 + 3, j);
    for (let j = 0; j < 22; j++) { const x = GX + 230 + R(j, 1) * (GW - 280), y = FLOOR - 30 - R(j, 2) * 90; plush(c, x, y, 52, PALETTE[j % PALETTE.length], R(j, 3) - 0.5); }
    // 出口洞
    c.fillStyle = '#2a1238'; c.fillRect(CHX - 90, GY + GH - 160, 180, 160); c.lineWidth = 6; c.strokeStyle = '#141414'; c.strokeRect(CHX - 90, GY + GH - 160, 180, 160);
    // 爪子動作
    let cx = CHX, cy = GY + 70, open = 1, held = -1;
    ds.forEach((e, i) => {
      const s = e - 1.7; if (t < s) return;
      const tx = GX + 300 + hashN(i, 5) * (GW - 400);
      const u1 = seg(t, s, s + 0.4), u2 = seg(t, s + 0.4, s + 0.65), u3 = seg(t, s + 0.65, s + 0.8), u4 = seg(t, s + 0.8, s + 1.1), u5 = seg(t, s + 1.1, s + 1.5), u6 = seg(t, s + 1.5, s + 1.65);
      if (t >= e + 0.1) return;
      cx = lerp(lerp(CHX, tx, outCubic(u1)), CHX, outCubic(u5));
      cy = GY + 70 + (FLOOR - 130 - GY - 70) * (u2 - u4);
      open = u3 < 1 ? 1 - u3 : u6;
      if (u3 >= 1 && u6 < 0.5) held = i;
    });
    c.fillStyle = '#9aa3b5'; c.fillRect(GX, GY + 10, GW, 16); rrect(c, cx - 40, GY + 6, 80, 26, 6); ink(c, '#5c6477', 4);
    c.lineWidth = 6; c.strokeStyle = '#5c6477'; c.beginPath(); c.moveTo(cx, GY + 30); c.lineTo(cx, cy); c.stroke();
    if (held >= 0) plush(c, cx, cy + 92, 52, PALETTE[(held * 3 + 1) % PALETTE.length], 0, true);
    rrect(c, cx - 34, cy - 10, 68, 40, 10); ink(c, '#c4cad6', 5);
    [-1, 1].forEach(d => { c.save(); c.translate(cx + d * 24, cy + 26); c.rotate(d * (0.15 + open * 0.55)); c.beginPath(); c.moveTo(0, 0); c.lineTo(d * 18, 60); c.lineTo(0, 100); c.lineWidth = 10; c.strokeStyle = '#8e96a8'; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore(); });
    // 玻璃反光
    c.save(); c.globalAlpha = 0.25; poly(c, [[GX + 60, GY], [GX + 180, GY], [GX + 40, GY + GH], [GX - 80 + 0, GY + GH]]); c.fillStyle = '#fff'; c.fill(); c.restore();
    c.lineWidth = 7; c.strokeStyle = '#141414'; c.strokeRect(GX, GY, GW, GH);
    // 下半身：搖桿、投幣、出貨口
    rrect(c, GX + 500, GY + GH + 50, 300, 120, 16); ink(c, '#ffd23f', 6);
    const jx = Math.sin(t * 6) * 0.4; c.save(); c.translate(GX + 580, GY + GH + 90); c.rotate(jx); c.fillStyle = '#555'; c.fillRect(-6, -70, 12, 70); c.beginPath(); c.arc(0, -74, 24, 0, Math.PI * 2); ink(c, '#e63946', 5); c.restore();
    c.beginPath(); c.arc(GX + 720, GY + GH + 90, 30, 0, Math.PI * 2); ink(c, '#29c26a', 5);
    rrect(c, CHX - 90, GY + GH + 40, 180, 140, 12); ink(c, '#2a1238', 6); txt(c, 'PUSH', CHX, GY + GH + 150, 28, { fill: '#ff9ed1' });
    // 獎品區（右邊）：掉下來的娃娃亮出號碼
    rrect(c, 1080, 70, 460, 760, 30); ink(c, 'rgba(255,255,255,.1)', 5, '#ff9ed1');
    txt(c, '獎品區', 1310, 120, 44, { fill: '#ff9ed1' });
    nums.forEach((n, i) => {
      const e = ds[i]; if (t < e) return;
      const slotY = 160 + (i + 0.5) * (640 / k), r = Math.min(110, 640 / k * (k >= 4 ? 0.46 : 0.42));
      const u = seg(t, e, e + 0.45);
      const x = lerp(CHX + 40, 1220, outCubic(u)), y = lerp(GY + GH + 110, slotY, outCubic(u)) - Math.sin(u * Math.PI) * 140;
      if (k < 4) plush(c, x - 30, y, r * 0.62, PALETTE[(i * 3 + 1) % PALETTE.length], 0, true);
      ball(c, k < 4 ? x + r * 1.25 : x + 90 * outCubic(u), y, r * (k < 4 ? 0.98 : 1.05), n, PALETTE[(i * 3 + 1) % PALETTE.length]);
    });
    if (t > last + 1.1) { const p = seg(t, last + 1.1, last + 1.5); burst(c, 560, 380, 260 * outBack(p), 190 * outBack(p), 14, '#ffe600', 0.2, 7); txt(c, '全部抓到！', 560, 380, 76 * outBack(p), { fill: '#e8215f' }); }
  }
};
/* 圓滾滾的娃娃（耳朵、眼睛、腮紅） */
function plush(c, x, y, r, col, rot = 0, happy = false) {
  c.save(); c.translate(x, y); c.rotate(rot);
  [-1, 1].forEach(d => { c.beginPath(); c.arc(d * r * 0.62, -r * 0.78, r * 0.32, 0, Math.PI * 2); ink(c, col, Math.max(3, r * 0.08)); });
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); ink(c, col, Math.max(3, r * 0.08));
  ellipse(c, 0, r * 0.3, r * 0.45, r * 0.32); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  c.fillStyle = '#141414';
  if (happy) { c.lineWidth = r * 0.08; c.strokeStyle = '#141414'; [-1, 1].forEach(d => { c.beginPath(); c.arc(d * r * 0.34, -r * 0.08, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }); }
  else [-1, 1].forEach(d => { c.beginPath(); c.arc(d * r * 0.34, -r * 0.12, r * 0.11, 0, Math.PI * 2); c.fill(); });
  c.beginPath(); c.arc(0, r * 0.2, r * 0.08, 0, Math.PI * 2); c.fill();
  c.restore();
}

/* ======================================================================
   貓咪推杯子：貓沿著桌子走，盯著鏡頭，把杯子一個個推下桌，「鏘！」碎掉，號碼跳出來
   ====================================================================== */
export const cat = {
  name: '貓咪推杯子', icon: '🐱', ready: true,
  smash: k => (k === 1 ? [5.0] : spread(k, 3.4, 9.8)),
  dur(k) { return this.smash(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.4, 'meow']];
    this.smash(k).forEach(e => q.push([e - 1.0, 'tick'], [e - 0.75, 'scrape'], [e - 0.5, 'whoosh'], [e, 'shatter'], [e + 0.08, 'reveal']));
    const L = this.smash(k)[k - 1];
    return q.concat([[L + 0.9, 'meow'], [L + 1.4, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, sm = this.smash(k), last = sm[k - 1];
    // 客廳：壁紙、窗戶、木地板、桌子
    c.fillStyle = '#ffe9c7'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 80) { c.fillStyle = 'rgba(230,150,90,.18)'; c.fillRect(x, 0, 30, 620); }
    rrect(c, 1180, 60, 300, 230, 10); ink(c, '#bde6ff', 8, '#8a5a2b'); c.fillStyle = '#8a5a2b'; c.fillRect(1325, 60, 10, 230); c.fillRect(1180, 170, 300, 10);
    c.fillStyle = '#c98a4b'; c.fillRect(0, 620, W, 280); for (let x = 0; x < W; x += 160) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x, 620, 4, 280); }
    const TY = 430;
    rrect(c, 60, TY, 1480, 34, 8); ink(c, '#8a5a2b', 6, '#4a2c10');
    [[110], [1490]].forEach(([x]) => { c.fillStyle = '#7a4c20'; c.fillRect(x - 15, TY + 34, 30, 590 - TY); });
    const cupX = i => rowX(i, k, 900, 1060, 300);
    // 貓的位置：走到每個杯子左邊
    let px = -200, paw = 0, look = 0;
    sm.forEach((e, i) => {
      const prev = i ? cupX(i - 1) - 170 : -260, arrive = i ? sm[i - 1] + 0.1 : 0.3;
      const u = seg(t, arrive, e - 1.0);
      if (t >= arrive) px = lerp(prev, cupX(i) - 170, outCubic(u));
      look = Math.max(look, bell(seg(t, e - 1.05, e - 0.6)));
      paw = Math.max(paw, bell(seg(t, e - 0.75, e - 0.35)));
    });
    if (t > last + 0.2) { px = lerp(cupX(k - 1) - 170, cupX(k - 1) - 60, outCubic(seg(t, last + 0.2, last + 0.8))); look = seg(t, last + 0.6, last + 0.9); }
    // 杯子
    nums.forEach((n, i) => {
      const e = sm[i], x0 = cupX(i), col = PALETTE[(i * 3 + 5) % PALETTE.length];
      const slide = seg(t, e - 0.6, e - 0.45), fall = seg(t, e - 0.45, e);
      if (t < e) {
        const x = x0 + slide * 70 + fall * 90, y = TY - fall * fall * -380 + 0, r = fall * 4;
        mug(c, x, y, r, col);
      } else {
        // 碎片噴開
        const u = seg(t, e, e + 0.8);
        if (u < 1) for (let j = 0; j < 10; j++) { const a = -Math.PI * (0.1 + 0.8 * hashN(j, i)), sp = 200 + hashN(i, j) * 200; c.save(); c.translate(x0 + 160 + Math.cos(a) * sp * u, 820 + Math.sin(a) * sp * u + u * u * 300); c.rotate(u * 8 + j); poly(c, [[-16, -10], [18, -6], [4, 16]]); ink(c, j % 2 ? col : '#fff', 3); c.restore(); }
        const p = seg(t, e, e + 0.4);
        if (p < 1) burst(c, x0 + 160, 790, 160 * p + 40, 100 * p + 30, 10, '#fff', 0, 5);
        const fx = rowX(i, k, 800, 1400, 290);
        const m = seg(t, e + 0.4, e + 0.9);
        tag(c, lerp(x0 + 160, fx, outCubic(m)), lerp(770, 760, m), k <= 3 ? 92 : 76, n, seg(t, e, e + 0.35), '#ffe600');
        if (p < 1) txt(c, '鏘！', x0 + 220, 680, 70 * outBack(Math.min(1, p * 2)), { fill: '#fff', stroke: '#141414', lw: 10, rot: 0.15 });
      }
    });
    catDraw(c, px, TY, paw, look, t);
    if (t > last + 0.9) { const p = seg(t, last + 0.9, last + 1.3); burst(c, px + 120, TY - 420, 120 * outBack(p), 90 * outBack(p), 10, '#fff', 0, 6); txt(c, '喵～', px + 120, TY - 420, 54 * outBack(p), { fill: '#141414' }); }
  }
};
function mug(c, x, y, rot, col) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(1.4, 1.4);
  c.beginPath(); c.arc(56, -60, 24, -Math.PI / 2, Math.PI / 2); c.lineWidth = 12; c.strokeStyle = '#141414'; c.stroke(); c.lineWidth = 6; c.strokeStyle = col; c.stroke();
  rrect(c, -48, -110, 96, 110, 12); ink(c, col, 6);
  txt(c, '?', 0, -55, 52, { fill: '#fff', stroke: '#141414', lw: 6 });
  c.restore();
}
function catDraw(c, x, floorY, paw, look, t) {
  c.save(); c.translate(x, floorY); c.scale(1.3, 1.3);
  // 尾巴
  c.beginPath(); c.moveTo(-90, -60); c.quadraticCurveTo(-190, -80 + Math.sin(t * 3) * 30, -150, -200); c.lineWidth = 26; c.strokeStyle = '#141414'; c.lineCap = 'round'; c.stroke(); c.lineWidth = 16; c.strokeStyle = '#ff9b3d'; c.stroke();
  ellipse(c, -10, -70, 110, 70); ink(c, '#ff9b3d', 7);
  [-50, -10, 30].forEach(dx => { c.beginPath(); c.moveTo(dx, -138); c.quadraticCurveTo(dx + 10, -110, dx, -90); c.lineWidth = 8; c.strokeStyle = '#d96a10'; c.stroke(); });
  // 腳
  [-70, -30].forEach(dx => { ellipse(c, dx, -8, 22, 14); ink(c, '#ff9b3d', 5); });
  // 伸出去的前爪
  c.save(); c.translate(70, -70); c.rotate(-0.3 + paw * 0.4);
  rrect(c, 0, -18, 60 + paw * 90, 36, 18); ink(c, '#ff9b3d', 6);
  c.restore();
  // 頭（盯著鏡頭時轉正）
  c.save(); c.translate(90, -150);
  [-1, 1].forEach(d => { poly(c, [[d * 30, -50], [d * 70, -110], [d * 80, -30]]); ink(c, '#ff9b3d', 6); });
  c.beginPath(); c.arc(0, 0, 80, 0, Math.PI * 2); ink(c, '#ff9b3d', 7);
  ellipse(c, 0, 36, 46, 30); c.fillStyle = '#fff3e0'; c.fill();
  const ex = lerp(12, 0, look);
  [-30, 30].forEach(dx => { ellipse(c, dx + ex, -8, 18, 22); ink(c, '#fff8c0', 4); ellipse(c, dx + ex * 1.4, -6, look > 0.5 ? 5 : 9, 18); c.fillStyle = '#141414'; c.fill(); });
  // 半閉眼（壞笑）
  if (look > 0.5) [-30, 30].forEach(dx => { c.fillStyle = '#ff9b3d'; c.fillRect(dx - 20, -32, 40, 20); c.beginPath(); c.moveTo(dx - 20, -12); c.lineTo(dx + 20, -12); c.lineWidth = 4; c.strokeStyle = '#141414'; c.stroke(); });
  poly(c, [[-8, 22], [8, 22], [0, 32]]); ink(c, '#ff6b8a', 0);
  c.beginPath(); c.moveTo(0, 32); c.quadraticCurveTo(-10, 46, -22, 38); c.moveTo(0, 32); c.quadraticCurveTo(10, 46, 22, 38); c.lineWidth = 4; c.strokeStyle = '#141414'; c.stroke();
  c.lineWidth = 3; [-1, 1].forEach(d => { for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(d * 40, 28 + j * 8); c.lineTo(d * 100, 20 + j * 14); c.stroke(); } });
  c.restore();
  c.restore();
}

/* ======================================================================
   披薩師傅：留八字鬍的師傅把麵皮拋上天轉轉轉，落下變成寫著號碼的披薩，送進上方的披薩盒；最後一塊麵皮蓋在他臉上
   ====================================================================== */
export const pizza = {
  name: '披薩師傅', icon: '🍕', ready: true,
  lands: k => (k === 1 ? [4.6] : spread(k, 3.0, 9.6)),
  dur(k) { return this.lands(k)[k - 1] + TAIL + 0.2; },
  cues(k) {
    const q = [[0.2, 'ole']];
    this.lands(k).forEach(e => q.push([e - 1.3, 'whoosh'], [e - 1.0, 'spin'], [e, 'splat'], [e + 0.05, 'reveal'], [e + 0.6, 'whoosh']));
    const L = this.lands(k)[k - 1];
    return q.concat([[L + 1.25, 'splat'], [L + 1.5, 'boing'], [L + 1.7, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, ls = this.lands(k), last = ls[k - 1];
    // 廚房：磁磚牆、磚窯
    c.fillStyle = '#fff6e8'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < 640; y += 60) for (let x = (y / 60) % 2 ? -30 : 0; x < W; x += 60) { c.strokeStyle = 'rgba(200,120,60,.18)'; c.lineWidth = 2; c.strokeRect(x, y, 60, 60); }
    c.fillStyle = '#c04a2a'; c.beginPath(); c.moveTo(1180, 640); c.lineTo(1180, 420); c.quadraticCurveTo(1350, 260, 1520, 420); c.lineTo(1520, 640); c.closePath(); c.fill();
    c.fillStyle = '#2a0f05'; c.beginPath(); c.moveTo(1270, 640); c.lineTo(1270, 520); c.quadraticCurveTo(1350, 450, 1430, 520); c.lineTo(1430, 640); c.closePath(); c.fill();
    for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(255,${120 + j * 30},40,${0.6 + 0.3 * Math.sin(t * 9 + j)})`; c.beginPath(); c.arc(1310 + j * 30, 625 - Math.abs(Math.sin(t * 6 + j)) * 30, 16, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#9b6a3c'; c.fillRect(0, 640, W, 260); c.fillStyle = '#b5834f'; c.fillRect(0, 640, W, 16);
    // 上方的披薩盒
    const box = i => [rowX(i, k, 990, 980, 260), 140];
    const bw = Math.min(240, 980 / k - 22), bh = bw / 2;
    nums.forEach((_, i) => { const [x, y] = box(i); rrect(c, x - bw / 2, y - 30, bw, bh, 10); ink(c, '#f2d3a0', 5, '#7a4c20'); poly(c, [[x - bw / 2, y - 30], [x + bw / 2, y - 30], [x + bw * 0.42, y - 30 - bh * 0.66], [x - bw * 0.42, y - 30 - bh * 0.66]]); ink(c, '#e8c48a', 5, '#7a4c20'); txt(c, 'PIZZA', x, y - 30 - bh * 0.33, bw * 0.125, { fill: '#c0392b' }); });
    // 師傅
    const CX = 360, CY = 720;
    let toss = 0; ls.forEach(e => { toss = Math.max(toss, bell(seg(t, e - 1.5, e - 1.1)), bell(seg(t, e - 0.15, e + 0.15)) * 0.5); });
    const faceHit = seg(t, last + 1.25, last + 1.35);
    c.save(); c.translate(CX, CY);
    rrect(c, -130, -200, 260, 220, 60); ink(c, '#fff', 7);
    c.fillStyle = '#e63946'; c.fillRect(-130, -200, 260, 24);
    [-1, 1].forEach(d => { c.beginPath(); c.moveTo(d * 110, -170); c.lineTo(d * (150 + toss * 10), -300 - toss * 60); c.lineWidth = 40; c.strokeStyle = '#141414'; c.lineCap = 'round'; c.stroke(); c.lineWidth = 30; c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.arc(d * (150 + toss * 10), -310 - toss * 60, 24, 0, Math.PI * 2); ink(c, '#ffd3a8', 5); });
    c.beginPath(); c.arc(0, -290, 95, 0, Math.PI * 2); ink(c, '#ffd3a8', 7);
    // 廚師帽
    c.beginPath(); c.arc(-50, -420, 55, 0, Math.PI * 2); c.arc(50, -420, 55, 0, Math.PI * 2); c.arc(0, -450, 65, 0, Math.PI * 2); ink(c, '#fff', 6); rrect(c, -80, -400, 160, 60, 8); ink(c, '#fff', 6);
    // 臉
    if (faceHit <= 0) {
      [-34, 34].forEach(dx => { c.beginPath(); c.arc(dx, -305, 11, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); });
      ellipse(c, 0, -275, 22, 16); ink(c, '#f4a582', 4);
      c.beginPath(); c.moveTo(0, -258); c.bezierCurveTo(-30, -270, -60, -260, -78, -230 + Math.sin(t * 6) * 4); c.bezierCurveTo(-50, -245, -25, -245, 0, -248); c.bezierCurveTo(25, -245, 50, -245, 78, -230 + Math.sin(t * 6) * 4); c.bezierCurveTo(60, -260, 30, -270, 0, -258); ink(c, '#4a2c10', 3);
      c.beginPath(); c.arc(0, -232, 24, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = 5; c.strokeStyle = '#141414'; c.stroke();
    }
    c.restore();
    // 披薩：拋上去（白麵皮旋轉）→ 落下變披薩 → 飛進盒子
    nums.forEach((n, i) => {
      const e = ls[i], s = e - 1.4;
      if (t < s) return;
      const [bx, by] = box(i);
      const air = seg(t, s, e), toBox = seg(t, e + 0.55, e + 1.0);
      let x = CX, y, rx = 150, ry = 46, spin = 0;
      if (air < 1) { y = CY - 320 - Math.sin(air * Math.PI) * 330; spin = air * 22; ry = 46 * Math.abs(Math.cos(spin)) + 8; }
      else y = lerp(CY - 320, CY - 470, outCubic(seg(t, e, e + 0.3)));
      if (toBox > 0) { x = lerp(CX, bx, outCubic(toBox)); y = lerp(CY - 470, by + 20, outCubic(toBox)) - Math.sin(toBox * Math.PI) * 80; }
      const cooked = t >= e, flat = cooked ? lerp(0.3, 1, outBack(seg(t, e, e + 0.3))) : 0;
      const r2 = cooked ? lerp(135, Math.min(110, bw * 0.46), toBox) : rx;
      if (!cooked) { ellipse(c, x, y, rx, ry); ink(c, '#fbe3b0', 6, '#b58040'); if (air > 0.05 && air < 0.95) speedLines(c, x, y, 160, 230, 14, i + 3, 0.35); return; }
      c.save(); c.translate(x, y); c.scale(1, flat);
      c.beginPath(); c.arc(0, 0, r2, 0, Math.PI * 2); ink(c, '#e8b45a', 6, '#8a5a1e');
      c.beginPath(); c.arc(0, 0, r2 * 0.86, 0, Math.PI * 2); c.fillStyle = '#d6402a'; c.fill();
      for (let j = 0; j < 14; j++) { const a = j * 2.4, rr = r2 * (0.2 + 0.6 * hashN(j, 2)); ellipse(c, Math.cos(a) * rr, Math.sin(a) * rr, r2 * 0.14, r2 * 0.1, a); c.fillStyle = '#fff1b0'; c.fill(); }
      [[0.55, 0.3], [-0.5, 0.4], [0.1, -0.6], [-0.3, -0.45], [0.5, -0.4]].forEach(([a, b]) => { c.beginPath(); c.arc(a * r2, b * r2, r2 * 0.1, 0, Math.PI * 2); c.fillStyle = '#9b1d1d'; c.fill(); });
      const s2 = String(n);
      txt(c, s2, 0, 4, r2 * (s2.length >= 3 ? 0.62 : 0.9), { fill: '#fff', stroke: '#5a1a0a', lw: r2 * 0.12 });
      c.restore();
      if (t < e + 0.4) txt(c, '啪！', x + 190, y - 30, 60 * outBack(seg(t, e, e + 0.25)), { fill: '#fff', stroke: '#141414', lw: 9 });
    });
    // 結尾：一張多的麵皮從天而降，蓋住師傅的臉
    if (t > last + 0.8) {
      const u = seg(t, last + 0.8, last + 1.3), fx = CX, fy = lerp(-120, CY - 300, inQuad(u));
      ellipse(c, fx, fy, faceHit > 0 ? 130 : 120, faceHit > 0 ? 110 : 40); ink(c, '#fbe3b0', 6, '#b58040');
      if (faceHit > 0) { [-34, 34].forEach(dx => { c.beginPath(); c.arc(fx + dx, fy - 10, 12, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); }); txt(c, '噗！', fx + 220, fy - 60, 80 * outBack(seg(t, last + 1.3, last + 1.6)), { fill: '#ffe600', stroke: '#141414', lw: 12, rot: 0.2 }); }
    }
  }
};

/* ======================================================================
   外星飛碟：農場夜空，飛碟飛到定點、打下光束，送下發光的號碼球；最後順便把牛吸走「哞？！」
   ====================================================================== */
export const ufo = {
  name: '外星飛碟', icon: '🛸', ready: true,
  lands: k => (k === 1 ? [4.6] : spread(k, 3.2, 9.6)),
  dur(k) { return this.lands(k)[k - 1] + TAIL + 0.3; },
  cues(k) {
    const q = [[0.3, 'whistle']];
    this.lands(k).forEach(e => q.push([e - 1.2, 'whoosh'], [e - 0.6, 'laser'], [e - 0.3, 'beep'], [e, 'plop'], [e + 0.05, 'reveal']));
    const L = this.lands(k)[k - 1];
    return q.concat([[L + 1.0, 'laser'], [L + 1.4, 'meow'], [L + 1.8, 'fanfare']]);
  },
  pos(t, k) {
    const ls = this.lands(k), gx = i => rowX(i, k, 860, 1240, 280);
    let x = -300;
    ls.forEach((e, i) => { const from = i ? gx(i - 1) : -300; if (t >= e - 1.25) x = lerp(from, gx(i), outCubic(seg(t, e - 1.25, e - 0.65))); });
    const L = ls[k - 1]; if (t > L + 0.4) x = lerp(gx(k - 1), 200, outCubic(seg(t, L + 0.4, L + 1.0)));
    return [x, 190 + Math.sin(t * 2.2) * 12];
  },
  draw(c, t, nums) {
    const k = nums.length, ls = this.lands(k), last = ls[k - 1];
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070a24'); g.addColorStop(0.75, '#1e2a5e'); g.addColorStop(1, '#2b3d6b'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) { c.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t + i * 1.7)); c.fillStyle = '#fff'; c.fillRect(hashN(i, 11) * W, hashN(i, 12) * 520, 2.5, 2.5); }
    c.globalAlpha = 1;
    // 山丘、穀倉、圍欄
    c.fillStyle = '#16301f'; c.beginPath(); c.moveTo(0, 640); c.quadraticCurveTo(400, 520, 800, 620); c.quadraticCurveTo(1200, 540, W, 630); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#1f4a2b'; c.fillRect(0, 700, W, 200);
    poly(c, [[1360, 700], [1360, 560], [1440, 500], [1520, 560], [1520, 700]]); ink(c, '#7a1f1f', 5, '#2a0808'); c.fillStyle = '#ffd27a'; c.fillRect(1420, 600, 40, 40);
    c.fillStyle = '#8a6a4a'; for (let x = 0; x < W; x += 90) c.fillRect(x, 690, 10, 60); c.fillRect(0, 705, W, 8); c.fillRect(0, 728, W, 8);
    // 牛（最後被吸走）
    const cowUp = seg(t, last + 1.0, last + 1.9);
    cow(c, 200, 790 - inQuad(cowUp) * 600, cowUp * 4, 1 - seg(t, last + 1.6, last + 1.9));
    const [ux, uy] = this.pos(t, k);
    // 光束
    let beam = 0; ls.forEach(e => { beam = Math.max(beam, bell(seg(t, e - 0.7, e + 0.35))); });
    beam = Math.max(beam, bell(seg(t, last + 0.95, last + 1.95)));
    if (beam > 0) { c.save(); c.globalAlpha = 0.45 * beam; const bg = c.createLinearGradient(0, uy, 0, 820); bg.addColorStop(0, '#b6ffda'); bg.addColorStop(1, 'rgba(120,255,180,.1)'); c.fillStyle = bg; poly(c, [[ux - 60, uy + 30], [ux + 60, uy + 30], [ux + 170, 820], [ux - 170, 820]]); c.fill(); c.restore(); }
    // 號碼球從光束裡降落，著地後留在地上
    nums.forEach((n, i) => {
      const e = ls[i]; if (t < e - 0.55) return;
      const gx = rowX(i, k, 860, 1240, 280), u = seg(t, e - 0.55, e), r = k <= 3 ? 100 : 78;
      const y = lerp(220, 790 - r, outBounce(u));
      c.save(); c.shadowColor = '#5dff9d'; c.shadowBlur = 40 * (1 - seg(t, e, e + 1.2)) + 12;
      ball(c, gx, y, r, n, '#22c55e');
      c.restore();
    });
    // 飛碟本體
    c.save(); c.translate(ux, uy); c.rotate(Math.sin(t * 1.7) * 0.05); c.scale(1.3, 1.3);
    c.beginPath(); c.arc(0, -30, 80, Math.PI, 0); ink(c, 'rgba(170,230,255,.75)', 5);
    // 外星人
    c.beginPath(); c.arc(0, -50, 34, 0, Math.PI * 2); ink(c, '#7ee86a', 4);
    ellipse(c, -13, -54, 10, 14, -0.4); ellipse(c, 13, -54, 10, 14, 0.4); c.fillStyle = '#141414'; c.fill();
    [-1, 1].forEach(d => { c.beginPath(); c.moveTo(d * 14, -82); c.lineTo(d * 26, -112); c.lineWidth = 4; c.strokeStyle = '#141414'; c.stroke(); c.beginPath(); c.arc(d * 26, -116, 7, 0, Math.PI * 2); ink(c, '#ffe600', 3); });
    ellipse(c, 0, 0, 200, 46); ink(c, '#b9c3d6', 6);
    ellipse(c, 0, 14, 120, 22); ink(c, '#7b879e', 4);
    for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2 + t * 3, lx = Math.cos(a) * 165; if (Math.sin(a) < 0) continue; c.beginPath(); c.arc(lx, 8 + Math.sin(a) * 18, 11, 0, Math.PI * 2); c.fillStyle = `hsl(${(j * 50 + t * 120) % 360},100%,60%)`; c.fill(); }
    c.restore();
    if (cowUp > 0 && cowUp < 1) txt(c, '哞？！', 320, 520, 70, { fill: '#fff', stroke: '#141414', lw: 10, rot: -0.15 });
    if (t > last + 1.8) { const p = seg(t, last + 1.8, last + 2.2); txt(c, '外星快遞 送達！', 860, 470, 84 * outBack(p), { fill: '#7cff9a', stroke: '#0b2a14', lw: 12 }); }
  }
};
function cow(c, x, y, rot, a) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.scale(0.9, 0.9);
  [-60, -30, 30, 60].forEach(dx => { c.fillStyle = '#141414'; c.fillRect(dx - 8, 20, 16, 50); });
  ellipse(c, 0, 0, 95, 55); ink(c, '#fff', 6);
  ellipse(c, -30, -10, 26, 20); c.fillStyle = '#141414'; c.fill(); ellipse(c, 40, 15, 20, 15); c.fill();
  c.beginPath(); c.arc(-100, -30, 40, 0, Math.PI * 2); ink(c, '#fff', 6);
  ellipse(c, -120, -12, 26, 18); ink(c, '#ffb3c6', 4);
  c.beginPath(); c.arc(-95, -42, 6, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
  c.restore();
}

/* ======================================================================
   跳水選手：跳台上蹦一下、空中翻轉、入水「嘩！」，評審動物們舉牌＝號碼；最後一跳是肚子先落水「啪！」
   ====================================================================== */
export const dive = {
  name: '跳水選手', icon: '🤿', ready: true,
  scores: k => (k === 1 ? [5.0] : spread(k, 3.4, 9.8)),
  dur(k) { return this.scores(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.2, 'whistle']];
    this.scores(k).forEach((e, i) => { const flop = i === k - 1; q.push([e - 1.9, 'boing'], [e - 1.6, 'whoosh'], [e - 0.75, flop ? 'splat' : 'splash'], [e - 0.1, 'pop'], [e, 'reveal']); });
    return q.concat([[this.scores(k)[k - 1] + 0.6, 'clap'], [this.scores(k)[k - 1] + 1.2, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, sc = this.scores(k), last = sc[k - 1];
    // 室內泳池
    c.fillStyle = '#dff3ff'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 120) { c.fillStyle = 'rgba(0,120,200,.06)'; c.fillRect(x, 0, 60, 520); }
    c.fillStyle = '#1a8fd6'; c.fillRect(0, 520, W, 380);
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 560 + i * 60, W, 4); }
    for (let i = 0; i < 20; i++) { c.save(); c.globalAlpha = 0.25; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); const x = hashN(i, 2) * W, y = 540 + hashN(i, 3) * 340; c.moveTo(x, y); c.quadraticCurveTo(x + 30, y - 10 + Math.sin(t * 2 + i) * 6, x + 60, y); c.stroke(); c.restore(); }
    // 跳台
    c.fillStyle = '#c9cfd8'; c.fillRect(120, 220, 60, 300); c.fillRect(260, 220, 60, 300); rrect(c, 100, 200, 300, 30, 6); ink(c, '#eef2f7', 5, '#5c6477');
    txt(c, '10M', 220, 300, 40, { fill: '#5c6477' });
    // 選手
    const ENTRY = 640;
    sc.forEach((e, i) => {
      const s = e - 2.1, flop = i === k - 1;
      if (t < s || t > e - 0.6) return;
      const bounce = seg(t, s, s + 0.4), air = seg(t, s + 0.45, e - 0.75);
      let x = 330, y = 200, rot = 0;
      if (air <= 0) y = 200 - Math.sin(bounce * Math.PI * 2) * 18;
      else { x = lerp(330, ENTRY, air); y = 200 - Math.sin(air * Math.PI * 0.75) * 260 + air * air * 340; rot = flop ? lerp(0, -Math.PI / 2, air) : air * Math.PI * 4.5; }
      if (t > e - 0.75) return;
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(1.5, 1.5);
      diver(c, PALETTE[(i * 3 + 2) % PALETTE.length], flop && air > 0.6);
      c.restore();
      if (air > 0.1 && air < 0.9 && !flop) speedLines(c, x, y, 70, 120, 10, i + 1, 0.25);
    });
    // 水花
    sc.forEach((e, i) => {
      const u = seg(t, e - 0.75, e + 0.3), flop = i === k - 1; if (u <= 0 || u >= 1) return;
      for (let j = 0; j < 16; j++) { const a = -Math.PI * (0.15 + 0.7 * j / 15), sp = (flop ? 340 : 260) * (0.6 + hashN(j, i) * 0.6); c.beginPath(); c.arc(ENTRY + Math.cos(a) * sp * u, 520 + Math.sin(a) * sp * u * 1.3 + u * u * 300, 14 * (1 - u) + 4, 0, Math.PI * 2); c.fillStyle = '#e8f8ff'; c.fill(); }
      if (flop) txt(c, '啪！', ENTRY + 80, 400, 110 * outBack(Math.min(1, u * 3)), { fill: '#ffe600', stroke: '#d62828', lw: 14, rot: -0.15 });
      else txt(c, '嘩！', ENTRY + 70, 420, 70 * outBack(Math.min(1, u * 3)), { fill: '#fff', stroke: '#1a6fb0', lw: 10 });
    });
    // 評審席
    const JX = i => rowX(i, k, 1120, 840, 210);
    rrect(c, 700, 720, 880, 180, 20); ink(c, '#2a3a5c', 6);
    txt(c, '評 審 席', 1140, 860, 34, { fill: '#9fb8e6' });
    nums.forEach((n, i) => {
      const e = sc[i], x = JX(i), raise = outBack(seg(t, e - 0.1, e + 0.3)), sh = Math.sin(t * 3 + i) * 3;
      judge(c, x, 700 + sh, i);
      if (raise > 0) { c.fillStyle = '#8a5a2b'; c.fillRect(x - 6, 690 - raise * 140, 12, raise * 140); sign(c, x, 640 - raise * 160, k <= 3 ? 190 : 160, k <= 3 ? 140 : 120, n, Math.sin(t * 2 + i) * 0.05); }
    });
    if (t > last + 0.5) { const p = seg(t, last + 0.5, last + 0.9); txt(c, '這也算？！', 400, 120, 80 * outBack(p), { fill: '#d62828', stroke: '#fff', lw: 12, rot: -0.08 }); }
  }
};
function diver(c, col, flat) {
  // 以身體中心為原點，頭朝上
  c.beginPath(); c.arc(0, -70, 30, 0, Math.PI * 2); ink(c, '#ffd3a8', 5);
  c.beginPath(); c.arc(0, -80, 30, Math.PI, 0); ink(c, col, 4);
  rrect(c, -24, -40, 48, 80, 20); ink(c, col, 5);
  c.lineWidth = 14; c.strokeStyle = '#ffd3a8'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-14, 36); c.lineTo(-16, 90); c.moveTo(14, 36); c.lineTo(16, 90); c.stroke();
  c.beginPath(); if (flat) { c.moveTo(-20, -30); c.lineTo(-70, -20); c.moveTo(20, -30); c.lineTo(70, -20); } else { c.moveTo(-20, -30); c.lineTo(-30, -110); c.moveTo(20, -30); c.lineTo(30, -110); } c.stroke();
  if (flat) { c.beginPath(); c.arc(-10, -74, 5, 0, Math.PI * 2); c.arc(10, -74, 5, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); c.beginPath(); c.arc(0, -56, 8, 0, Math.PI * 2); c.fill(); }
}
function judge(c, x, y, i) {
  const kinds = [['#fff', '#141414'], ['#7ee86a', '#3a8a2a'], ['#ffb36b', '#8a4a10'], ['#c9a7ff', '#5a3aa0'], ['#9fd8ff', '#2a6fa0']];
  const [face, ear] = kinds[i % kinds.length];
  c.save(); c.translate(x, y);
  rrect(c, -60, -10, 120, 60, 18); ink(c, '#3a4a6c', 5);
  [-1, 1].forEach(d => { c.beginPath(); c.arc(d * 42, -100, 22, 0, Math.PI * 2); ink(c, ear, 5); });
  c.beginPath(); c.arc(0, -66, 58, 0, Math.PI * 2); ink(c, face, 6);
  [-20, 20].forEach(dx => { c.beginPath(); c.arc(dx, -72, 8, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); });
  ellipse(c, 0, -46, 12, 8); c.fillStyle = '#141414'; c.fill();
  // 眼鏡
  c.lineWidth = 4; c.strokeStyle = '#141414'; c.beginPath(); c.arc(-20, -72, 16, 0, Math.PI * 2); c.moveTo(36, -72); c.arc(20, -72, 16, 0, Math.PI * 2); c.moveTo(-4, -72); c.lineTo(4, -72); c.stroke();
  c.restore();
}

/* ======================================================================
   章魚舉牌：海底的粉紅章魚，觸手一隻隻從身後伸出來舉起號碼牌（翻面亮出號碼）；最後害羞噴墨
   ====================================================================== */
export const octopus = {
  name: '章魚舉牌', icon: '🐙', ready: true,
  flips: k => (k === 1 ? [4.4] : spread(k, 2.8, 9.6)),
  dur(k) { return this.flips(k)[k - 1] + TAIL + 0.2; },
  cues(k) {
    const q = [[0.2, 'bubble'], [0.5, 'bubble'], [0.9, 'bubble']];
    this.flips(k).forEach(e => q.push([e - 0.9, 'bubble'], [e - 0.7, 'whoosh'], [e - 0.25, 'tick'], [e, 'reveal']));
    const L = this.flips(k)[k - 1];
    return q.concat([[L + 1.0, 'splat'], [L + 1.4, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, fl = this.flips(k), last = fl[k - 1];
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f8fb8'); g.addColorStop(1, '#063a62'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { c.save(); c.globalAlpha = 0.08; c.fillStyle = '#fff'; c.beginPath(); const x = i * 260 + Math.sin(t * 0.5 + i) * 40; c.moveTo(x, 0); c.lineTo(x + 80, 0); c.lineTo(x + 220, H); c.lineTo(x + 100, H); c.fill(); c.restore(); }
    c.fillStyle = '#e6c88a'; c.beginPath(); c.moveTo(0, 820); c.quadraticCurveTo(800, 760, W, 820); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    for (let i = 0; i < 9; i++) { const x = 60 + i * 190; c.beginPath(); c.moveTo(x, 840); for (let y = 0; y < 6; y++) c.quadraticCurveTo(x + (y % 2 ? 30 : -30) + Math.sin(t * 1.5 + i + y) * 10, 820 - y * 40 - 20, x, 820 - (y + 1) * 40); c.lineWidth = 12; c.strokeStyle = '#2f9e5a'; c.stroke(); }
    for (let i = 0; i < 18; i++) { const u = (t * 0.25 + hashN(i, 4)) % 1; c.beginPath(); c.arc(hashN(i, 5) * W + Math.sin(u * 10 + i) * 14, H - u * (H + 40), 6 + hashN(i, 6) * 10, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke(); }
    const OX = 800, OY = 600, R0 = 470;
    const spot = i => { const a = k === 1 ? -Math.PI / 2 : lerp(-Math.PI * 0.94, -Math.PI * 0.06, i / (k - 1)); return [OX + Math.cos(a) * R0 * 1.25, OY + Math.sin(a) * R0 * 0.82]; };
    // 舉牌的觸手（畫在身體後面）
    nums.forEach((n, i) => {
      const e = fl[i]; if (t < e - 0.8) return;
      const u = outBack(seg(t, e - 0.8, e - 0.25), 1.2), [sx, sy] = spot(i);
      const x = lerp(OX + (i - (k - 1) / 2) * 60, sx, u), y = lerp(OY + 40, sy + 70, u) + Math.sin(t * 2.5 + i) * 8;
      c.beginPath(); c.moveTo(OX + (i - (k - 1) / 2) * 50, OY); c.bezierCurveTo(OX + (x - OX) * 0.2, y + 220, x + Math.sin(t * 3 + i) * 40, y + 160, x, y);
      c.lineWidth = 50; c.strokeStyle = '#141414'; c.lineCap = 'round'; c.stroke(); c.lineWidth = 40; c.strokeStyle = '#ff6fa0'; c.stroke();
      const f = seg(t, e - 0.25, e + 0.05), flip = Math.cos(f * Math.PI);
      const w = k <= 3 ? 220 : 180, h = k <= 3 ? 160 : 130;
      c.save(); c.translate(x, y - h / 2 - 10); c.scale(Math.max(0.05, Math.abs(flip)), 1);
      if (flip > 0) { rrect(c, -w / 2, -h / 2, w, h, 14); ink(c, '#ffe9a8', 6); txt(c, '？', 0, 0, h * 0.6, { fill: '#c9a24a' }); }
      else sign(c, 0, 0, w, h, n, 0);
      c.restore();
      c.beginPath(); c.arc(x, y, 30, 0, Math.PI * 2); ink(c, '#ff6fa0', 5);
    });
    // 身體與頭
    const squash = 1 + Math.sin(t * 2) * 0.03, blush = seg(t, last + 1.0, last + 1.4);
    for (let j = 0; j < 6; j++) { const a = Math.PI * (0.1 + j * 0.16); c.beginPath(); c.moveTo(OX + Math.cos(a) * 120, OY + 80); c.quadraticCurveTo(OX + Math.cos(a) * 260, OY + 200, OX + Math.cos(a) * 300 + Math.sin(t * 2 + j) * 30, OY + 210); c.lineWidth = 46; c.strokeStyle = '#141414'; c.lineCap = 'round'; c.stroke(); c.lineWidth = 36; c.strokeStyle = '#ff6fa0'; c.stroke(); }
    c.save(); c.translate(OX, OY); c.scale(1 / squash, squash);
    ellipse(c, 0, -40, 170, 160); ink(c, '#ff6fa0', 8);
    [[-80, -110, 22], [70, -140, 16], [100, -60, 12]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#ff9ec0'; c.fill(); });
    [-55, 55].forEach(dx => { c.beginPath(); c.arc(dx, -20, 34, 0, Math.PI * 2); ink(c, '#fff', 5); c.beginPath(); c.arc(dx + 6, -16, 16, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); });
    ellipse(c, -100, 30, 30, 14); ellipse(c, 100, 30, 30, 14); c.fillStyle = `rgba(255,60,120,${0.4 + blush * 0.5})`; c.fill();
    ellipse(c, 0, 50, 22, 26); ink(c, '#c43c70', 5);
    c.restore();
    // 結尾：噴墨（害羞）
    if (t > last + 1.0) {
      const u = seg(t, last + 1.0, last + 1.7);
      for (let j = 0; j < 12; j++) { const a = Math.PI * (0.2 + 0.6 * hashN(j, 3)), r = 80 + u * (200 + hashN(j, 4) * 200); c.save(); c.globalAlpha = 0.85 * (1 - seg(t, last + 2.0, last + 2.6)); c.beginPath(); c.arc(OX + Math.cos(a) * r, OY + 60 + Math.sin(a) * r * 0.6, 40 + u * 50, 0, Math.PI * 2); c.fillStyle = '#1a1030'; c.fill(); c.restore(); }
      const p = seg(t, last + 1.1, last + 1.5); txt(c, '人家會害羞啦～', OX, OY + 230, 58 * outBack(p), { fill: '#fff', stroke: '#c43c70', lw: 10 });
    }
  }
};

/* ======================================================================
   武俠劍客：夕陽竹林，木板從兩邊飛來，劍光一閃「唰！」，木板一分為二，上方卷軸展開寫著號碼；最後自己的斗笠也被劈成兩半
   ====================================================================== */
export const sword = {
  name: '武俠劍客', icon: '🗡️', ready: true,
  cuts: k => (k === 1 ? [4.8] : spread(k, 3.0, 9.6)),
  dur(k) { return this.cuts(k)[k - 1] + TAIL + 0.3; },
  cues(k) {
    const q = [[0.2, 'whoosh']];
    this.cuts(k).forEach(e => q.push([e - 0.9, 'whoosh'], [e - 0.12, 'slash'], [e + 0.05, 'crack'], [e + 0.2, 'reveal']));
    const L = this.cuts(k)[k - 1];
    return q.concat([[L + 1.0, 'slash'], [L + 1.3, 'bonk'], [L + 1.7, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, cs = this.cuts(k), last = cs[k - 1];
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff7b3a'); g.addColorStop(0.6, '#ffc37a'); g.addColorStop(1, '#f6e1b0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.beginPath(); c.arc(800, 470, 220, 0, Math.PI * 2); c.fillStyle = 'rgba(255,240,200,.75)'; c.fill();
    // 竹子
    for (let i = 0; i < 14; i++) { const x = (i * 131) % W + (i % 2) * 40, w = 18 + hashN(i, 1) * 14, sw = Math.sin(t * 0.8 + i) * 6; c.fillStyle = i % 3 ? 'rgba(40,60,30,.55)' : 'rgba(30,45,25,.8)'; c.beginPath(); c.moveTo(x, H); c.lineTo(x + sw, 0); c.lineTo(x + sw + w, 0); c.lineTo(x + w, H); c.fill(); for (let y = 80; y < H; y += 140) c.fillRect(x + sw * (1 - y / H) - 2, y, w + 4, 6); }
    // 飄落的葉子
    for (let i = 0; i < 12; i++) { const u = (t * 0.15 + hashN(i, 5)) % 1; c.save(); c.translate(hashN(i, 6) * W + Math.sin(u * 12 + i) * 50, u * H); c.rotate(u * 9 + i); ellipse(c, 0, 0, 16, 6); c.fillStyle = '#4a6b2a'; c.fill(); c.restore(); }
    c.fillStyle = '#5a3d25'; c.fillRect(0, 840, W, 60);
    // 上方卷軸
    const scrollX = i => rowX(i, k, 800, 1380, 270);
    nums.forEach((n, i) => {
      const e = cs[i], u = outCubic(seg(t, e + 0.1, e + 0.55)); if (u <= 0) return;
      const x = scrollX(i), w = k <= 3 ? 200 : 170, h = 230 * u;
      c.fillStyle = '#5a3d25'; c.fillRect(x - w / 2 - 14, 30, w + 28, 16);
      c.fillStyle = '#f3e6c4'; c.fillRect(x - w / 2, 46, w, h); c.lineWidth = 4; c.strokeStyle = '#8a6a3a'; c.strokeRect(x - w / 2, 46, w, h);
      c.fillStyle = '#5a3d25'; c.fillRect(x - w / 2 - 14, 46 + h, w + 28, 16);
      if (u > 0.6) { c.save(); c.globalAlpha = seg(u, 0.6, 1); const s = String(n); txt(c, s, x, 46 + h * 0.48, s.length >= 3 ? 82 : 120, { fill: '#141414' }); c.fillStyle = '#c0281c'; c.fillRect(x + w / 2 - 44, 46 + h - 52, 32, 32); txt(c, '令', x + w / 2 - 28, 46 + h - 36, 22, { fill: '#fff' }); c.restore(); }
    });
    // 劍客（剪影）
    let pose = 0; cs.forEach(e => { pose = Math.max(pose, bell(seg(t, e - 0.2, e + 0.5))); });
    const hatCut = seg(t, last + 1.0, last + 1.6);
    swordsman(c, 800, 840, pose, t, hatCut);
    // 飛來的木板 → 被劈開
    nums.forEach((n, i) => {
      const e = cs[i], from = i % 2 ? 1 : -1;
      const u = seg(t, e - 0.9, e - 0.1); if (u <= 0) return;
      const tx = 800 + from * -10, ty = 380;
      if (t < e - 0.1) { const x = lerp(800 + from * 950, tx, u), y = lerp(560, ty, u) - Math.sin(u * Math.PI) * 220; c.save(); c.translate(x, y); c.rotate(u * 7 * from); plank(c, 0); c.restore(); return; }
      const sp = seg(t, e - 0.1, e + 0.8);
      if (sp < 1) [-1, 1].forEach(d => { c.save(); c.globalAlpha = 1 - seg(sp, 0.6, 1); c.translate(tx + d * sp * 260, ty + sp * sp * 380 * (d > 0 ? 1.1 : 0.9)); c.rotate(d * sp * 1.6); plank(c, d); c.restore(); });
      // 劍光
      const fl = seg(t, e - 0.14, e + 0.12);
      if (fl > 0 && fl < 1) { c.save(); c.globalAlpha = 1 - fl; c.translate(tx, ty); c.rotate(-0.35); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 520 * outCubic(fl) + 60, 10 * (1 - fl) + 2, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
      if (sp > 0 && sp < 0.7) txt(c, '唰！', tx + from * 260, ty - 120, 80 * outBack(Math.min(1, sp * 3)), { fill: '#fff', stroke: '#8a1010', lw: 12, rot: from * 0.12 });
    });
    if (t > last + 1.6) { const p = seg(t, last + 1.6, last + 2.0); txt(c, '……失手了', 1200, 560, 80 * outBack(p), { fill: '#fff', stroke: '#141414', lw: 9 }); }
  }
};
function plank(c, half) {
  // half: 0 整塊；-1 左半；1 右半
  c.save(); c.scale(1.35, 1.35);
  if (half) { c.beginPath(); c.moveTo(0, -200); c.lineTo(half * 400, -200); c.lineTo(half * 400, 200); c.lineTo(0, 200); c.closePath(); c.rotate(0); c.clip(); }
  rrect(c, -110, -60, 220, 120, 10); ink(c, '#c8904a', 6, '#5a3d10');
  c.strokeStyle = 'rgba(90,61,16,.35)'; c.lineWidth = 3; for (let y = -40; y <= 40; y += 20) { c.beginPath(); c.moveTo(-100, y); c.quadraticCurveTo(0, y + 8, 100, y); c.stroke(); }
  txt(c, '？', 0, 0, 70, { fill: '#5a3d10' });
  c.restore();
}
function swordsman(c, x, y, pose, t, hatCut) {
  c.save(); c.translate(x, y); c.scale(1.35, 1.35);
  const K = '#1b1410';
  // 長袍
  poly(c, [[-70, 0], [70, 0], [40, -220], [-40, -220]]); ink(c, K, 0);
  // 飄動的衣擺與頭帶
  c.beginPath(); c.moveTo(-30, -300); c.quadraticCurveTo(-120, -310 + Math.sin(t * 5) * 14, -190, -280 + Math.sin(t * 4) * 20); c.lineWidth = 10; c.strokeStyle = '#a01010'; c.stroke();
  // 頭
  c.beginPath(); c.arc(0, -270, 40, 0, Math.PI * 2); c.fillStyle = K; c.fill();
  // 斗笠（最後被劈成兩半往兩邊掉）
  [-1, 1].forEach(d => { c.save(); c.translate(d * hatCut * 120, hatCut * hatCut * 280); c.rotate(d * hatCut * 1.2); c.beginPath(); c.moveTo(0, -350); c.lineTo(d * 110, -290); c.lineTo(0, -290); c.closePath(); c.fillStyle = '#8a6a3a'; c.fill(); c.lineWidth = 4; c.strokeStyle = K; c.stroke(); c.restore(); });
  if (hatCut > 0.4) { c.fillStyle = K; for (let j = 0; j < 7; j++) { c.save(); c.translate(-30 + j * 10, -300); c.rotate(-0.3 + j * 0.1); c.fillRect(-3, -34, 6, 34); c.restore(); } }
  // 手臂與劍：pose 0＝收劍，1＝揮出
  c.save(); c.translate(20, -200); c.rotate(lerp(0.9, -2.2, pose));
  c.lineWidth = 22; c.strokeStyle = K; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 110); c.stroke();
  c.fillStyle = '#e6edf5'; c.fillRect(-5, 110, 10, 240); c.fillStyle = '#c9a24a'; c.fillRect(-20, 104, 40, 10);
  c.restore();
  c.restore();
}
