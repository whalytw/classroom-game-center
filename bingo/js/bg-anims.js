/* 賓果連線 — 開獎動畫（大螢幕與平板同步播放同一支）
   每支動畫在 1600×900 的虛擬畫布上用程式畫（不用圖檔）；畫面只由「經過的秒數 t」決定，
   所以大螢幕與每台平板依伺服器時間各自算，畫面一致，中途加入也能從對的地方接著播。
   介面：{ name, icon, ready, dur(k) 秒, cues(k) → [[秒, 音效]], draw(c, t, nums, ctx) }，k = 這輪開幾個號碼 */
import { seeded } from './bg-common.js?v=bg1';
import { sfx } from './bg-audio.js?v=bg1';

export const SUMMARY_MS = 1900;   // 動畫結束後「本輪開出」字卡停留多久
const W = 1600, H = 900;

/* ---------- 小工具 ---------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const outCubic = k => 1 - Math.pow(1 - k, 3);
const inQuad = k => k * k;
const outBack = (k, s = 1.8) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
const outBounce = k => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
const spread = (k, a, b) => (k === 1 ? [(a + b) / 2 + 0.6] : Array.from({ length: k }, (_, i) => a + i * (b - a) / (k - 1)));
const hashN = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const FONT = '"Arial Black", "Microsoft JhengHei", sans-serif';
const COMIC = 'Impact, "Arial Black", "Microsoft JhengHei", sans-serif';

function txt(c, s, x, y, size, o = {}) {
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.scale != null) c.scale(o.scale, o.scale);
  c.font = `${o.weight || 900} ${size}px ${o.font || FONT}`;
  c.textAlign = o.align || 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (o.stroke) { c.lineWidth = o.lw || size * 0.16; c.strokeStyle = o.stroke; c.strokeText(s, 0, 0); }
  c.fillStyle = o.fill || '#fff';
  c.fillText(s, 0, 0);
  c.restore();
}
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
function ellipse(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); }
function ink(c, fill, lw = 6, stroke = '#141414') { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); } }
function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
/* 爆炸星（漫畫對話框） */
function burst(c, x, y, r1, r2, n, fill, rot = 0, lw = 7) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1 * (0.85 + 0.3 * hashN(i, n)); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  poly(c, pts); ink(c, fill, lw);
}
/* 號碼球：彩色外圈、白色圓心、大號碼 */
function ball(c, x, y, r, n, col, o = {}) {
  c.save();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, shade(col, -0.45));
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  if (o.lw !== 0) { c.lineWidth = o.lw || Math.max(2, r * 0.06); c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(); }
  if (n != null) {
    c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    const s = String(n);
    txt(c, s, x, y + r * 0.04, r * (s.length >= 3 ? 0.52 : 0.72), { fill: '#141414' });
  }
  c.restore();
}
function shade(hex, k) {
  const v = parseInt(hex.slice(1), 16), f = x => clamp(Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k), 0, 255);
  return '#' + [f(v >> 16), f((v >> 8) & 255), f(v & 255)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function halftone(c, x0, y0, w, h, col, step, rmax, fade) {
  c.fillStyle = col;
  for (let y = y0; y < y0 + h; y += step) for (let x = x0 + ((y / step) % 2) * step / 2; x < x0 + w; x += step) {
    const r = rmax * (fade ? clamp(fade(x, y)) : 1);
    if (r > 0.4) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  }
}
function speedLines(c, cx, cy, r0, r1, n, seed, alpha, col = '#141414') {
  c.save(); c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = hashN(i, seed) * Math.PI * 2, w = 0.006 + hashN(seed, i) * 0.012;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.lineTo(cx + Math.cos(a - w) * r0, cy + Math.sin(a - w) * r0);
    c.lineTo(cx + Math.cos(a + w) * r0, cy + Math.sin(a + w) * r0);
    c.fill();
  }
  c.restore();
}
function puff(c, x, y, r, col, alpha) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = col;
  [[0, 0, 1], [-0.7, 0.2, 0.7], [0.7, 0.15, 0.75], [0.2, -0.5, 0.65]].forEach(([dx, dy, s]) => { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * s, 0, Math.PI * 2); c.fill(); });
  c.restore();
}
/* 號碼牌（白底圓形、粗黑框）：用在鬥牛、下蛋這些「東西上寫號碼」的場景 */
function tag(c, x, y, r, n, k, col = '#ffe600') {
  const s = outBack(k);
  if (s <= 0) return;
  c.save(); c.translate(x, y); c.scale(s, s);
  burst(c, 0, 0, r * 1.25, r * 1.02, 12, col, 0.2, 6);
  c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); ink(c, '#fff', 6);
  const str = String(n);
  txt(c, str, 0, 2, r * (str.length >= 3 ? 0.72 : 0.98), { fill: '#141414', font: FONT });
  c.restore();
}
const PALETTE = ['#ff4d4d', '#ffb020', '#ffe23a', '#4cd964', '#33b5ff', '#8a6bff', '#ff5fb8', '#22d3c5'];

/* ======================================================================
   1. 拉霸老虎機：拉桿 → 滾輪狂轉 → 一個一個「喀」停下，最後一輪慢動作 → JACKPOT
   ====================================================================== */
const slot = {
  name: '拉霸老虎機', icon: '🎰', ready: true,
  stops: k => (k === 1 ? [6.2] : spread(k, 4.0, 9.5)),
  dur(k) { return this.stops(k)[k - 1] + 2.7; },
  cues(k) {
    const st = this.stops(k), last = st[k - 1], q = [[0.4, 'stomp'], [1.15, 'kachunk'], [1.6, 'spin'], [2.4, 'drum']];
    st.forEach((s, i) => q.push([s, 'ding']));
    for (let x = last - 1.3; x < last - 0.05; x += 0.12 + (x - last + 1.3) * 0.25) q.push([x, 'tick']);
    q.push([last + 0.45, 'fanfare'], [last + 0.7, 'coins']);
    return q;
  },
  draw(c, t, nums, X) {
    const k = nums.length, st = this.stops(k), last = st[k - 1], done = t > last + 0.35;
    // 背景：紫色舞台＋旋轉光芒
    const g = c.createRadialGradient(800, 420, 50, 800, 450, 900);
    g.addColorStop(0, '#6a1b9a'); g.addColorStop(1, '#14021f');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.translate(800, 430); c.rotate(t * 0.25);
    c.fillStyle = 'rgba(255,220,120,.07)';
    for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(1200, -110); c.lineTo(1200, 110); c.fill(); }
    c.restore();
    // 機台掉下來
    const rw = Math.min(230, 1050 / k), gap = 22, mw = rw * k + gap * (k - 1) + 120, mh = 560;
    const drop = (1 - outBounce(seg(t, 0, 1.1))) * -950;
    const mx = 800 - mw / 2 - 40, my = 200 + drop;
    c.save(); c.translate(0, drop === 0 && done ? Math.sin(t * 40) * 3 * Math.max(0, 1 - (t - last - 0.35) * 2) : 0);
    // 機身
    rrect(c, mx, my, mw, mh, 40);
    const bg = c.createLinearGradient(mx, my, mx, my + mh); bg.addColorStop(0, '#e53935'); bg.addColorStop(1, '#8e0000');
    ink(c, bg, 8, '#3a0000');
    rrect(c, mx + 18, my + 18, mw - 36, mh - 36, 28); c.lineWidth = 10; c.strokeStyle = '#ffc94a'; c.stroke();
    // 燈泡：跑馬燈，開完後全部快閃
    const per = 2 * (mw + mh), nb = Math.floor(per / 46);
    for (let i = 0; i < nb; i++) {
      let d = i / nb * per, bx, by;
      if (d < mw) { bx = mx + d; by = my; } else if ((d -= mw) < mh) { bx = mx + mw; by = my + d; } else if ((d -= mh) < mw) { bx = mx + mw - d; by = my + mh; } else { d -= mw; bx = mx; by = my + mh - d; }
      const on = done ? Math.floor(t * 7) % 2 === i % 2 : (i + Math.floor(t * 9)) % 3 === 0;
      c.beginPath(); c.arc(bx, by, 9, 0, Math.PI * 2); c.fillStyle = on ? '#fff7b0' : '#7a4a00'; c.fill();
      if (on) { c.beginPath(); c.arc(bx, by, 18, 0, Math.PI * 2); c.fillStyle = 'rgba(255,240,150,.25)'; c.fill(); }
    }
    // 招牌
    rrect(c, 800 - 260 - 40, my - 70, 520, 110, 30); ink(c, '#ffc94a', 8, '#3a0000');
    txt(c, 'BINGO SLOT', 760, my - 15, 64, { fill: '#c40000', stroke: '#fff', lw: 8, font: COMIC, weight: 400 });
    // 拉桿
    const pull = t < 1.0 ? 0 : t < 1.4 ? outCubic(seg(t, 1.0, 1.4)) : 1 - outBack(seg(t, 1.4, 2.0), 2.5);
    const px = mx + mw + 10, py = my + mh * 0.42, ang = lerp(0.25, 2.35, clamp(pull, -0.15, 1.15));
    rrect(c, px - 6, py - 40, 34, 80, 12); ink(c, '#bbb', 6);
    c.save(); c.translate(px + 12, py); c.rotate(ang);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -230); c.lineWidth = 20; c.strokeStyle = '#141414'; c.stroke(); c.lineWidth = 12; c.strokeStyle = '#d9d9d9'; c.stroke();
    c.beginPath(); c.arc(0, -245, 34, 0, Math.PI * 2); ink(c, '#ff1744', 7);
    c.beginPath(); c.arc(-10, -256, 10, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
    c.restore();
    // 滾輪
    const wy = my + 110, wh = 330, rh = 150, x0 = mx + 60;
    for (let i = 0; i < k; i++) {
      const rx = x0 + i * (rw + gap), stop = st[i], cx = rx + rw / 2, cy = wy + wh / 2;
      rrect(c, rx - 8, wy - 8, rw + 16, wh + 16, 22); ink(c, '#2a0000', 0); c.fillStyle = '#2a0000'; c.fill();
      c.save(); rrect(c, rx, wy, rw, wh, 16); c.clip();
      c.fillStyle = '#fffdf5'; c.fillRect(rx, wy, rw, wh);
      const fs = Math.min(118, rw * 0.55) * (String(nums[i]).length >= 3 ? 0.8 : 1);
      const slow = i === k - 1 && k > 1 ? 1.3 : 0;
      if (t < 1.6) {
        for (let j = -1; j <= 1; j++) txt(c, String(1 + Math.floor(hashN(i, j + 5) * X.max)), cx, cy + j * rh, fs, { fill: j ? '#9b8b8b' : '#c40000' });
      } else if (t < stop - slow) {
        const p = (t - 1.6) * 16, base = Math.floor(p), off = (p - base) * rh;
        c.globalAlpha = 0.55;
        for (let j = -2; j <= 2; j++) {
          const n = 1 + Math.floor(hashN(i * 977 + base - j, 3) * X.max);
          c.save(); c.translate(cx, cy + j * rh + off); c.scale(1, 1.5); txt(c, String(n), 0, 0, fs, { fill: '#c40000' }); c.restore();
        }
        c.globalAlpha = 1;
      } else if (t < stop) {
        // 最後一輪：慢慢一格一格跳，越來越慢
        const u = seg(t, stop - slow, stop), steps = Math.floor(10 * Math.sqrt(u));
        const n = steps >= 9 ? nums[i] : 1 + Math.floor(hashN(i * 31 + steps, 9) * X.max);
        const frac = (10 * Math.sqrt(u)) % 1, off = -rh * (1 - outCubic(clamp(frac * 2.5)));
        txt(c, String(n), cx, cy + off, fs, { fill: '#c40000' });
        txt(c, String(1 + Math.floor(hashN(i * 31 + steps + 1, 9) * X.max)), cx, cy + off - rh, fs, { fill: '#9b8b8b' });
      } else {
        const k2 = seg(t, stop, stop + 0.4), off = -rh * 0.9 * (1 - outBack(k2, 3));
        txt(c, String(nums[i]), cx, cy + off, fs, { fill: '#c40000', stroke: '#fff', lw: 6 });
        txt(c, String(1 + Math.floor(hashN(i, 77) * X.max)), cx, cy + off - rh, fs * 0.9, { fill: '#c9bcbc' });
        txt(c, String(1 + Math.floor(hashN(i, 78) * X.max)), cx, cy + off + rh, fs * 0.9, { fill: '#c9bcbc' });
        const fl = 1 - seg(t, stop, stop + 0.5);
        if (fl > 0) { c.fillStyle = `rgba(255,255,200,${fl * 0.8})`; c.fillRect(rx, wy, rw, wh); }
      }
      // 圓筒的明暗
      const sh = c.createLinearGradient(0, wy, 0, wy + wh);
      sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.28, 'rgba(0,0,0,0)'); sh.addColorStop(0.72, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)');
      c.fillStyle = sh; c.fillRect(rx, wy, rw, wh);
      c.restore();
      if (t >= stop) {
        rrect(c, rx - 4, wy + wh / 2 - rh / 2, rw + 8, rh, 14); c.lineWidth = 7; c.strokeStyle = `hsl(${(t * 300 + i * 60) % 360},100%,60%)`; c.stroke();
      } else if (i === k - 1 && t > stop - 1.3 && t > 1.6) {
        rrect(c, rx - 6, wy - 6, rw + 12, wh + 12, 20); c.lineWidth = 8; c.strokeStyle = Math.floor(t * 10) % 2 ? '#fff' : '#ffeb3b'; c.stroke();
      }
    }
    // 中線
    c.fillStyle = '#ffeb3b';
    poly(c, [[x0 - 34, wy + wh / 2 - 18], [x0 - 10, wy + wh / 2], [x0 - 34, wy + wh / 2 + 18]]); c.fill();
    const xe = x0 + k * (rw + gap) - gap;
    poly(c, [[xe + 34, wy + wh / 2 - 18], [xe + 10, wy + wh / 2], [xe + 34, wy + wh / 2 + 18]]); c.fill();
    // 下方出幣口
    rrect(c, 800 - 40 - 160, my + mh - 90, 320, 56, 20); ink(c, '#2a0000', 5, '#ffc94a');
    c.restore();
    // JACKPOT＋金幣雨
    if (done) {
      const u = t - last - 0.35, R = seeded('coins' + X.seed);
      for (let i = 0; i < 60; i++) {
        const x = R() * W, v = 250 + R() * 350, y0 = -60 - R() * 500, y = y0 + v * u + 300 * u * u, sp = R() * 10;
        if (y > H + 40) continue;
        c.save(); c.translate(x, y); c.scale(Math.cos(u * sp + i), 1);
        c.beginPath(); c.arc(0, 0, 18, 0, Math.PI * 2); ink(c, '#ffd54a', 3, '#8d6200');
        txt(c, '$', 0, 1, 20, { fill: '#8d6200' });
        c.restore();
      }
      txt(c, 'JACKPOT!', 800, 120, 120, { fill: '#ffeb3b', stroke: '#b71c1c', lw: 16, font: COMIC, weight: 400, scale: outBack(seg(u, 0, 0.5)), rot: Math.sin(t * 6) * 0.05 });
    }
  }
};

/* ======================================================================
   2. 彩球搖獎機：吹風、彩球在透明球箱裡翻滾 → 一顆一顆從管子滾出來
   ====================================================================== */
const balls = {
  name: '彩球搖獎機', icon: '🎱', ready: true,
  exits: k => (k === 1 ? [4.4] : spread(k, 3.0, 9.4)),
  TRAVEL: 1.15,
  dur(k) { return this.exits(k)[k - 1] + this.TRAVEL + 1.9; },
  cues(k) {
    const q = [[0.2, 'whoosh'], [1.6, 'whoosh'], [3.0, 'whoosh']];
    for (let x = 0.6; x < this.dur(k) - 1.5; x += 0.37) q.push([x, 'bubble']);
    this.exits(k).forEach(e => { q.push([e, 'pop'], [e + 0.35, 'roll'], [e + this.TRAVEL, 'reveal']); });
    q.push([this.dur(k) - 1.4, 'fanfare']);
    return q;
  },
  draw(c, t, nums, X) {
    const k = nums.length, ex = this.exits(k), TR = this.TRAVEL;
    // 舞台：深藍＋兩道聚光燈
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1b3f'); g.addColorStop(1, '#050b1a');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    [[300, -0.35], [1300, 0.35]].forEach(([x, a], i) => {
      c.save(); c.translate(x, -40); c.rotate(a + Math.sin(t * 0.8 + i * 2) * 0.18);
      const lg = c.createLinearGradient(0, 0, 0, 1000); lg.addColorStop(0, 'rgba(255,255,220,.35)'); lg.addColorStop(1, 'rgba(255,255,220,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(-30, 0); c.lineTo(30, 0); c.lineTo(260, 1000); c.lineTo(-260, 1000); c.fill(); c.restore();
    });
    c.fillStyle = '#0a1430'; c.fillRect(0, 790, W, 110);
    c.fillStyle = 'rgba(80,140,255,.15)'; c.fillRect(0, 790, W, 6);
    // 球箱
    const cx = 520, cy = 400, R = 270, br = 34;
    // 底座
    poly(c, [[cx - 120, cy + R - 20], [cx + 120, cy + R - 20], [cx + 190, 800], [cx - 190, 800]]);
    const sg = c.createLinearGradient(cx - 190, 0, cx + 190, 0); sg.addColorStop(0, '#8d6e1a'); sg.addColorStop(0.5, '#ffd54a'); sg.addColorStop(1, '#8d6e1a');
    ink(c, sg, 6, '#3d2a00');
    txt(c, 'LUCKY', cx, 730, 52, { fill: '#5a3d00', font: COMIC, weight: 400 });
    // 管子路徑：球箱頂 → 往右彎 → 下到右邊的軌道
    const slots = nums.map((_, i) => [1010 + i * 115 + (5 - k) * 57, 744]);
    const path = [[cx, cy - R + 10], [cx, cy - R - 70], [cx + 60, cy - R - 120], [880, cy - R - 120], [940, cy - R - 60], [940, 690], [980, 744]];
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineTo(1560, 744);
    c.lineWidth = 92; c.strokeStyle = 'rgba(160,220,255,.18)'; c.stroke();
    c.lineWidth = 92; c.strokeStyle = 'rgba(200,240,255,.5)'; c.setLineDash([]); c.lineWidth = 4; c.stroke();
    c.beginPath(); c.moveTo(980, 794); c.lineTo(1560, 794); c.lineWidth = 10; c.strokeStyle = '#ffd54a'; c.stroke();
    slots.forEach(([x]) => { c.beginPath(); c.arc(x, 794, 8, 0, Math.PI * 2); c.fillStyle = '#ffd54a'; c.fill(); });
    // 球箱裡的球：一開始堆在底部，吹風後翻滾
    const air = seg(t, 0.3, 1.6) * (1 - 0.35 * seg(t, this.dur(k) - 2.2, this.dur(k) - 1.2));
    const leaving = ex.map(e => seg(t, e - 0.45, e));
    const inside = 26;
    const R2 = seeded('balls' + X.seed);
    const pile = [];
    for (let i = 0; i < inside; i++) { const row = Math.floor(i / 6), col = i % 6; pile.push([cx - 170 + col * 68 + (row % 2) * 30, cy + R - br - 8 - row * 58]); }
    for (let i = 0; i < inside; i++) {
      const p = [R2(), R2(), R2(), R2(), R2()];
      const ang = t * (1.6 + p[0] * 2.4) * (p[1] > 0.5 ? 1 : -1) + p[2] * 6.28;
      const rad = (R - br - 10) * Math.sqrt(Math.abs(Math.sin(t * (1.1 + p[3] * 1.7) + p[4] * 6)));
      let x = lerp(pile[i][0], cx + Math.cos(ang) * rad, air), y = lerp(pile[i][1], cy + Math.sin(ang) * rad * 0.95, air);
      const n = 1 + Math.floor(p[0] * X.max);
      ball(c, x, y, br, nums.includes(n) ? null : n, PALETTE[i % PALETTE.length]);
    }
    // 正在被吸上去的球
    ex.forEach((e, i) => {
      const u = leaving[i];
      if (u <= 0 || u >= 1) return;
      ball(c, lerp(cx + (i % 2 ? 80 : -80), cx, u), lerp(cy + 40, cy - R + br + 6, inQuad(u)), br, null, PALETTE[(i * 3 + 1) % PALETTE.length]);
    });
    // 玻璃罩
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2);
    const gg = c.createRadialGradient(cx - 80, cy - 100, 30, cx, cy, R);
    gg.addColorStop(0, 'rgba(255,255,255,.05)'); gg.addColorStop(0.85, 'rgba(160,220,255,.12)'); gg.addColorStop(1, 'rgba(200,240,255,.45)');
    c.fillStyle = gg; c.fill(); c.lineWidth = 6; c.strokeStyle = 'rgba(220,245,255,.8)'; c.stroke();
    c.beginPath(); c.arc(cx, cy, R - 30, Math.PI * 1.1, Math.PI * 1.45); c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
    // 風的線條
    if (air > 0.3) {
      c.save(); c.globalAlpha = 0.35 * air; c.strokeStyle = '#bfe8ff'; c.lineWidth = 4;
      for (let i = 0; i < 6; i++) { const a = t * 3 + i; c.beginPath(); c.arc(cx, cy + 30, 80 + i * 28, a, a + 0.9); c.stroke(); }
      c.restore();
    }
    // 滾出來的球
    ex.forEach((e, i) => {
      if (t < e) return;
      const u = seg(t, e, e + TR), col = PALETTE[(i * 3 + 1) % PALETTE.length];
      const pts = path.concat([slots[i]]);
      let x, y;
      if (u < 1) {
        // 沿著路徑：越滾越快
        const lens = [], tot = pts.slice(1).reduce((a, p, j) => { const l = Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]); lens.push(l); return a + l; }, 0);
        let d = tot * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
        let j = 0; while (j < lens.length - 1 && d > lens[j]) { d -= lens[j]; j++; }
        const f = clamp(d / lens[j]); x = lerp(pts[j][0], pts[j + 1][0], f); y = lerp(pts[j][1], pts[j + 1][1], f);
        ball(c, x, y, 40, nums[i], col);
      } else {
        // 到位後：先在中間放大亮相，再縮回軌道上
        const v = t - e - TR, big = v < 1.0 ? outBack(seg(v, 0, 0.35)) : 1 - outCubic(seg(v, 1.0, 1.5));
        const [sx, sy] = slots[i];
        ball(c, sx, sy - Math.abs(Math.sin(v * 9)) * 30 * Math.max(0, 1 - v * 1.6), 44, nums[i], col);
        if (big > 0.01) {
          c.save(); c.globalAlpha = clamp(big * 1.4);
          const bx = lerp(sx, 1180, big), by = lerp(sy, 330, big);
          speedLines(c, bx, by, 170 * big, 900, 36, i + 3, 0.25 * big, '#fff');
          ball(c, bx, by, lerp(44, 150, big), nums[i], col, { lw: 6 });
          c.restore();
        }
      }
    });
    txt(c, '幸運彩球', 1180, 90, 66, { fill: '#ffe066', stroke: '#3a1d00', lw: 12 });
  }
};

/* ======================================================================
   3. 鬥牛士（美式漫畫）：牛瞪眼噴氣刮地 → 衝鋒 → 鬥牛士華麗轉身 → 牛撞樹、眼冒金星 → 毬果掉下來
   ====================================================================== */
const bull = {
  name: '鬥牛士', icon: '🐂', ready: true,
  cones: k => (k === 1 ? [6.4] : spread(k, 5.9, 9.9)),
  dur(k) { return this.cones(k)[k - 1] + 1.2 + 1.5; },
  cues(k) {
    const q = [[0.2, 'boing'], [0.65, 'huff'], [0.9, 'scrape'], [1.3, 'huff'], [1.5, 'scrape'], [1.95, 'huff'], [2.1, 'scrape'], [2.7, 'stomp'], [3.0, 'whoosh'], [3.75, 'ole'], [4.42, 'crash'], [5.0, 'boing']];
    this.cones(k).forEach(c0 => q.push([c0 + 0.42, 'bonk'], [c0 + 1.0, 'reveal']));
    q.push([this.dur(k) - 1.3, 'fanfare']);
    return q;
  },
  draw(c, t, nums, X) {
    const k = nums.length, cones = this.cones(k), GY = 770, TX = 1420;
    const shake = t > 4.4 && t < 5.0 ? (1 - seg(t, 4.4, 5.0)) * 22 : 0;
    c.save();
    if (shake) c.translate(Math.sin(t * 90) * shake, Math.cos(t * 70) * shake * 0.6);
    // 漫畫背景：夕陽、網點、遠山、沙地
    const sky = c.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, '#ff8a3d'); sky.addColorStop(1, '#ffd36b');
    c.fillStyle = sky; c.fillRect(-40, -40, W + 80, GY + 40);
    halftone(c, 0, 0, W, GY, 'rgba(255,90,40,.28)', 26, 9, (x, y) => 1 - y / GY);
    c.fillStyle = '#c75b2a';
    poly(c, [[-40, GY], [-40, 560], [120, 470], [260, 520], [420, 430], [560, 500], [700, GY]]); ink(c, '#c75b2a', 5);
    poly(c, [[600, GY], [760, 520], [900, 560], [1040, 470], [1180, 540], [1300, GY]]); ink(c, '#d9733a', 5);
    c.fillStyle = '#f3c27a'; c.fillRect(-40, GY, W + 80, H - GY + 40);
    c.beginPath(); c.moveTo(-40, GY); c.lineTo(W + 40, GY); c.lineWidth = 6; c.strokeStyle = '#141414'; c.stroke();
    halftone(c, 0, GY + 14, W, H - GY, 'rgba(180,110,40,.35)', 20, 5);
    // 大樹（樹上掛著毬果）
    const sway = t > 4.4 ? Math.sin((t - 4.4) * 14) * 0.06 * Math.max(0, 1 - (t - 4.4) / 2) : Math.sin(t * 1.5) * 0.01;
    c.save(); c.translate(TX, GY); c.rotate(sway);
    poly(c, [[-50, 0], [-34, -360], [34, -360], [56, 0]]); ink(c, '#7a4a1f', 7);
    c.beginPath(); c.moveTo(-10, -60); c.lineTo(-6, -200); c.moveTo(14, -120); c.lineTo(10, -300); c.lineWidth = 4; c.strokeStyle = '#4d2c0e'; c.stroke();
    [[-150, -420, 130], [60, -470, 150], [180, -380, 120], [-40, -560, 130], [-200, -320, 95], [150, -560, 100]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); ink(c, '#2e8b3a', 7); });
    [[-150, -420, 130], [60, -470, 150], [180, -380, 120], [-40, -560, 130]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x - r * 0.25, y - r * 0.3, r * 0.45, 0, Math.PI * 2); c.fillStyle = '#4caf50'; c.fill(); });
    const hang = this.conesAt(k);
    hang.forEach(([hx, hy], i) => { if (t < cones[i]) { const w = Math.sin(t * 3 + i) * 0.1 + (t > 4.4 ? sway * 3 : 0); cone(c, hx, hy, 0.8, w); } });
    c.restore();
    // ---- 角色 ----
    const MX = 760 - 200 * outCubic(seg(t, 3.9, 4.8));
    // 牛的位置與姿勢
    let bx = 250, by = GY, bRot = 0, sit = 0, eye = 1 + seg(t, 0.4, 2.6) * 0.9, red = seg(t, 2.4, 2.8), dizzy = 0, run = 0;
    if (t >= 3.0 && t < 4.42) { const u = seg(t, 3.0, 4.42); bx = lerp(250, TX - 260, inQuad(u)); run = 1; }
    else if (t >= 4.42) {
      const u = seg(t, 4.42, 5.4);
      bx = lerp(TX - 260, TX - 420, outCubic(u)); by = GY - Math.sin(u * Math.PI) * 120; bRot = -0.5 * Math.sin(u * Math.PI);
      sit = seg(t, 5.0, 5.5); dizzy = seg(t, 4.6, 5.2); red = 0; eye = 1.3;
    }
    if (t < 3.0) bx += Math.sin(t * 30) * 2 * seg(t, 1.8, 2.9);
    const scrape = t < 2.6 ? Math.max(0, Math.sin((t - 0.7) * Math.PI / 0.6)) * (t > 0.7 && t < 2.5 ? 1 : 0) : 0;
    // 刮地的塵土、鼻孔噴氣
    [0.9, 1.5, 2.1].forEach(s0 => { const u = seg(t, s0, s0 + 0.8); if (u > 0 && u < 1) for (let j = 0; j < 4; j++) puff(c, bx - 60 - u * 110 - j * 26, GY - 18 - u * 40 - j * 8, 18 + u * 18, '#d9b48a', (1 - u) * 0.9); });
    [0.65, 1.3, 1.95, 2.6].forEach(s0 => { const u = seg(t, s0, s0 + 0.7); if (u > 0 && u < 1 && t < 3.0) { puff(c, bx + 220 + u * 80, GY - 150 + u * 10, 16 + u * 30, '#fff', (1 - u) * 0.9); puff(c, bx + 210 + u * 60, GY - 130 + u * 30, 12 + u * 22, '#fff', (1 - u) * 0.8); } });
    if (run) {
      for (let j = 0; j < 6; j++) { const u = ((t * 3 + j / 6) % 1); puff(c, bx - 120 - u * 260, GY - 20 - u * 30, 22 + u * 26, '#e0c49a', (1 - u) * 0.8); }
      c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#141414'; c.lineWidth = 5;
      for (let j = 0; j < 7; j++) { const y = GY - 40 - j * 34; c.beginPath(); c.moveTo(bx - 160 - (j % 3) * 60, y); c.lineTo(bx - 400 - (j % 2) * 120, y); c.stroke(); }
      c.restore();
    }
    // 鬥牛士：揮布 → 牛衝過來時華麗轉身 → 最後鞠躬
    const spin = seg(t, 3.45, 4.1), bow = seg(t, this.dur(k) - 2.0, this.dur(k) - 1.6);
    matador(c, MX + (t > 3.45 && t < 4.4 ? -40 * Math.sin(spin * Math.PI) : 0), GY, t, spin, bow, t >= 3.0 && t < 4.42 && bx > MX - 300 && bx < MX + 200);
    drawBull(c, bx, by, { t, eye, red, scrape, run, rot: bRot, sit, dizzy });
    // 文字
    if (t > 1.1 && t < 2.5) { const u = seg(t, 1.1, 1.4); burst(c, bx + 260, GY - 330, 110 * outBack(u), 80 * outBack(u), 10, '#fff', 0.3); txt(c, '哼！哼！', bx + 260, GY - 330, 46 * outBack(u), { fill: '#141414' }); }
    if (t > 2.5 && t < 3.1) txt(c, '!!', bx + 150, GY - 330, 140 * outBack(seg(t, 2.5, 2.75)), { fill: '#ff1744', stroke: '#141414', lw: 14, font: COMIC, weight: 400 });
    if (t > 3.7 && t < 5.2) { const u = seg(t, 3.7, 4.0); txt(c, 'OLÉ!', MX - 20, 230, 130 * outBack(u), { fill: '#ffeb3b', stroke: '#b71c1c', lw: 16, font: COMIC, weight: 400, rot: -0.12 }); }
    if (t > 4.42 && t < 6.0) { const u = seg(t, 4.42, 4.7); burst(c, TX - 120, GY - 300, 230 * outBack(u), 150 * outBack(u), 13, '#ffe600', 0.1, 8); txt(c, 'CRASH!', TX - 120, GY - 300, 92 * outBack(u), { fill: '#e8212e', stroke: '#141414', lw: 12, font: COMIC, weight: 400, rot: 0.15 }); }
    // 毬果：一顆一顆掉下來，敲到牛頭（BONK）再彈到地上，亮出號碼
    const head = bullHead(bx, by, sit);
    const slots = nums.map((_, i) => [k === 1 ? 1050 : 700 + i * 760 / (k - 1), GY + 70]);
    cones.forEach((c0, i) => {
      if (t < c0) return;
      const [hx, hy] = hang[i];
      const sx = TX + hx, sy = GY + hy;
      const u1 = seg(t, c0, c0 + 0.42), u2 = seg(t, c0 + 0.42, c0 + 1.0);
      let x, y, rot = 0;
      if (u1 < 1) { x = lerp(sx, head[0], u1); y = lerp(sy, head[1] - 60, inQuad(u1)); rot = u1 * 3; }
      else { x = lerp(head[0], slots[i][0], u2); y = lerp(head[1] - 60, slots[i][1], u2) - Math.sin(u2 * Math.PI) * 200; rot = 3 + u2 * 8; }
      if (u2 >= 1) rot = 0.3;
      cone(c, x, y, 1.15, rot);
      if (u1 >= 1 && u2 < 0.6) { const u = seg(t, c0 + 0.42, c0 + 0.6); burst(c, head[0] + 20, head[1] - 150, 80 * outBack(u), 56 * outBack(u), 9, '#fff', 0.5, 5); txt(c, 'BONK!', head[0] + 20, head[1] - 150, 40 * outBack(u), { fill: '#141414', font: COMIC, weight: 400 }); }
      if (u2 >= 1) tag(c, slots[i][0], slots[i][1] - 170, 70, nums[i], seg(t, c0 + 1.0, c0 + 1.35));
    });
    c.restore();
    // 漫畫格框
    c.lineWidth = 18; c.strokeStyle = '#141414'; c.strokeRect(9, 9, W - 18, H - 18);
  },
  /* 樹上毬果的位置（相對樹幹底部） */
  conesAt(k) { const base = [[-170, -330], [90, -350], [-60, -440], [200, -300], [-230, -250]]; return base.slice(0, k); }
};
function cone(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  ellipse(c, 0, 0, 30, 44); ink(c, '#8a5a2b', 5);
  c.strokeStyle = '#4a2c10'; c.lineWidth = 3;
  for (let j = -2; j <= 2; j++) { c.beginPath(); c.moveTo(-26, j * 15 - 6); c.quadraticCurveTo(0, j * 15 + 8, 26, j * 15 - 6); c.stroke(); }
  c.beginPath(); c.moveTo(0, -44); c.lineTo(0, -60); c.lineWidth = 5; c.stroke();
  c.restore();
}
const bullHead = (bx, by, sit) => [bx + 150 - sit * 10, by - 150 + sit * 40];
function drawBull(c, x, y, o) {
  c.save(); c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  const sit = o.sit || 0, run = o.run ? Math.sin(o.t * 26) : 0;
  // 腿
  const leg = (lx, a, back) => { c.save(); c.translate(lx, -70 + sit * 30); c.rotate(a); rrect(c, -15, 0, 30, back && sit ? 40 : 78 - sit * 30, 10); ink(c, '#4a2810', 6); rrect(c, -17, (back && sit ? 30 : 66 - sit * 30), 34, 16, 5); ink(c, '#2b2b2b', 5); c.restore(); };
  leg(-80, run * 0.5 - sit * 1.2, 1); leg(-40, -run * 0.5 - sit * 1.2, 1);
  // 尾巴
  c.beginPath(); c.moveTo(-125, -110 + sit * 30); c.quadraticCurveTo(-175, -100 + Math.sin(o.t * 8) * 20, -170, -40 + sit * 30); c.lineWidth = 7; c.strokeStyle = '#141414'; c.stroke();
  ellipse(c, -170, -36 + sit * 30, 10, 16); ink(c, '#2b1608', 4);
  // 身體
  ellipse(c, 0, -115 + sit * 35, 140, 78, sit * -0.25); ink(c, '#6b3a17', 7);
  ellipse(c, -20, -95 + sit * 35, 70, 30, sit * -0.25); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
  leg(60, -run * 0.6 + o.scrape * -0.9 + sit * 0.9, 0); leg(98, run * 0.6 + sit * 0.6, 0);
  // 頭
  const [hx, hy] = [150 - sit * 10, -150 + sit * 40];
  c.save(); c.translate(hx, hy); c.rotate(o.run ? 0.35 : o.dizzy ? Math.sin(o.t * 5) * 0.15 : 0);
  // 角
  c.lineCap = 'round';
  [[-1, -30], [1, 30]].forEach(([s, dx]) => { c.beginPath(); c.moveTo(dx * 0.6, -40); c.quadraticCurveTo(dx * 2.2, -70, dx * 1.9, -110); c.lineWidth = 22; c.strokeStyle = '#141414'; c.stroke(); c.lineWidth = 13; c.strokeStyle = '#f5f0dc'; c.stroke(); });
  ellipse(c, 0, 0, 66, 62); ink(c, '#6b3a17', 7);
  ellipse(c, 32, 30, 44, 32); ink(c, '#d9a07a', 6);
  // 鼻孔（噴氣時變大）
  const nos = 1 + 0.6 * Math.max(0, Math.sin(o.t * 9)) * (o.t < 3 ? 1 : 0);
  ellipse(c, 22, 30, 7 * nos, 10 * nos); c.fillStyle = '#141414'; c.fill();
  ellipse(c, 48, 28, 7 * nos, 10 * nos); c.fill();
  // 眼睛：越瞪越大、變紅；撞到後變成漩渦
  [[-24, -14], [22, -20]].forEach(([ex, ey]) => {
    const r = 15 * o.eye;
    c.beginPath(); c.arc(ex, ey, r, 0, Math.PI * 2); ink(c, o.red ? `rgb(255,${Math.round(255 - 170 * o.red)},${Math.round(255 - 200 * o.red)})` : '#fff', 4);
    if (o.dizzy > 0.5) { c.beginPath(); for (let a = 0; a < 12; a += 0.3) c.lineTo(ex + Math.cos(a + o.t * 8) * a * r / 13, ey + Math.sin(a + o.t * 8) * a * r / 13); c.lineWidth = 3; c.strokeStyle = '#141414'; c.stroke(); }
    else { c.beginPath(); c.arc(ex + 4, ey + 2, r * 0.42, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); }
  });
  // 生氣的眉毛
  if (!o.dizzy) { c.beginPath(); c.moveTo(-44, -38 - o.eye * 4); c.lineTo(-8, -28); c.moveTo(4, -34); c.lineTo(42, -48 - o.eye * 4); c.lineWidth = 8; c.strokeStyle = '#141414'; c.stroke(); }
  c.restore();
  // 頭上轉圈的星星
  if (o.dizzy > 0) for (let i = 0; i < 4; i++) {
    const a = o.t * 4 + i * Math.PI / 2;
    c.save(); c.globalAlpha = o.dizzy; burst(c, hx + Math.cos(a) * 80, hy - 100 + Math.sin(a) * 22, 22, 10, 5, '#ffe600', a, 3); c.restore();
  }
  c.restore();
}
function matador(c, x, y, t, spin, bow, dodge) {
  c.save(); c.translate(x, y);
  const sx = Math.cos(spin * Math.PI * 2);
  c.scale(Math.abs(sx) < 0.15 ? 0.15 * Math.sign(sx || 1) : sx, 1);
  if (bow > 0) { c.translate(0, -100); c.rotate(-bow * 0.6); c.translate(0, 100); }
  // 腿（粉紅長襪＋黑鞋）
  [[-22, 0.1], [22, -0.1]].forEach(([lx, a]) => { c.save(); c.translate(lx, -150); c.rotate(dodge ? a * 3 : a); rrect(c, -13, 0, 26, 140, 10); ink(c, '#ff8fb1', 6); rrect(c, -18, 130, 40, 20, 8); ink(c, '#141414', 4); c.restore(); });
  // 身體（金色禮服）
  poly(c, [[-60, -310], [60, -310], [48, -150], [-48, -150]]); ink(c, '#ffc02e', 7);
  c.strokeStyle = '#b97a00'; c.lineWidth = 4;
  for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(0, -290 + j * 36, 10, 0, Math.PI * 2); c.stroke(); }
  rrect(c, -50, -165, 100, 22, 6); ink(c, '#e53935', 5);
  // 頭與帽子
  c.beginPath(); c.arc(0, -350, 44, 0, Math.PI * 2); ink(c, '#f2c39b', 6);
  c.beginPath(); c.arc(16, -356, 5, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
  c.beginPath(); c.moveTo(18, -332); c.quadraticCurveTo(30, -326, 36, -334); c.lineWidth = 4; c.stroke();
  c.beginPath(); c.moveTo(-6, -340); c.quadraticCurveTo(24, -342, 40, -336); c.lineWidth = 5; c.stroke();   // 小鬍子
  ellipse(c, 0, -392, 60, 26); ink(c, '#141414', 4);
  c.beginPath(); c.arc(-40, -392, 18, 0, Math.PI * 2); c.arc(40, -392, 18, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
  // 手臂＋紅布（一直揮動；轉身時甩一圈）
  const wave = Math.sin(t * 5) * 0.25;
  const a = 1.25 + wave * 0.35, hx = -50 - Math.sin(a) * 105, hy = -290 + Math.cos(a) * 105;
  c.save(); c.translate(-50, -290); c.rotate(a); rrect(c, -12, 0, 24, 110, 10); ink(c, '#ffc02e', 6); c.restore();
  // 紅布：上緣掛在手上往左展開，下緣隨風飄
  const pts = [[hx, hy]];
  for (let i = 1; i <= 8; i++) pts.push([hx - i * 26, hy - 6 + Math.sin(t * 7 + i * 0.7) * 10 * (1 + i * 0.12)]);
  for (let i = 8; i >= 0; i--) pts.push([hx - i * 24 + Math.sin(t * 6 + i) * 10, hy + 190 + Math.sin(t * 7 + i * 0.6) * 16 - i * 4]);
  poly(c, pts); ink(c, '#e8132b', 7);
  c.beginPath(); c.arc(hx, hy, 14, 0, Math.PI * 2); ink(c, '#f2c39b', 5);
  c.save(); c.translate(50, -290); c.rotate(0.6 - bow * 1.2); rrect(c, -12, 0, 24, 100, 10); ink(c, '#ffc02e', 6); c.restore();
  c.restore();
}

/* ======================================================================
   4. 母雞下蛋：咯…咯咯…臉越漲越紅 → 「噗！」連下好幾顆號碼蛋 → 累癱
   ====================================================================== */
const hen = {
  name: '母雞下蛋', icon: '🐔', ready: true,
  eggs: k => (k === 1 ? [4.6] : spread(k, 3.6, 9.4)),
  dur(k) { return this.eggs(k)[k - 1] + 2.8; },
  cues(k) {
    const q = [[0.3, 'cluck'], [0.9, 'cluck'], [1.5, 'cluck']];
    this.eggs(k).forEach((e, i) => { q.push([e - 0.95, 'strain'], [e - 0.4, 'cluck'], [e, 'boing'], [e + 0.12, 'pop'], [e + 0.7, 'plop'], [e + 0.75, 'reveal']); });
    q.push([this.dur(k) - 2.0, 'whoosh'], [this.dur(k) - 1.4, 'fanfare']);
    return q;
  },
  draw(c, t, nums, X) {
    const k = nums.length, eggs = this.eggs(k), last = eggs[k - 1], D = this.dur(k);
    // 穀倉：紅色木板牆、窗戶、稻草地
    c.fillStyle = '#b3332b'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 80) { c.fillStyle = x % 160 ? '#a52b24' : '#bd3a31'; c.fillRect(x, 0, 78, 640); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 76, 0, 4, 640); }
    rrect(c, 1180, 90, 280, 220, 10); ink(c, '#8ed0ff', 10, '#f5f0dc');
    c.beginPath(); c.moveTo(1320, 90); c.lineTo(1320, 310); c.moveTo(1180, 200); c.lineTo(1460, 200); c.lineWidth = 10; c.strokeStyle = '#f5f0dc'; c.stroke();
    c.beginPath(); c.arc(1400 + Math.sin(t * 0.3) * 10, 150, 26, 0, Math.PI * 2); c.fillStyle = '#ffe680'; c.fill();
    c.fillStyle = '#e8c56a'; c.fillRect(0, 640, W, 260);
    c.strokeStyle = '#c49a3c'; c.lineWidth = 4;
    const SR = seeded('straw');
    for (let i = 0; i < 120; i++) { const x = SR() * W, y = 650 + SR() * 240, a = SR() * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 10); c.stroke(); }
    // 雞窩
    const cx = 800, cy = 600;
    ellipse(c, cx, cy + 40, 260, 70); ink(c, '#c9952e', 7);
    // 母雞：下蛋前用力（發抖、臉紅），下蛋瞬間跳起來；最後累倒
    let strain = 0, hop = 0, idx = -1;
    eggs.forEach((e, i) => { const s = seg(t, e - 1.0, e); if (t > e - 1.0 && t < e) { strain = s; idx = i; } const h = seg(t, e, e + 0.45); if (h > 0 && h < 1) hop = Math.sin(h * Math.PI); });
    const tired = seg(t, last + 0.9, last + 1.4);
    const level = clamp((eggs.filter(e => t > e).length + strain) / Math.max(1, k));   // 越下越累、越紅
    const jitter = strain * (6 + level * 10);
    const hx = cx + Math.sin(t * 60) * jitter, hy = cy - 40 - hop * 120 + Math.cos(t * 53) * jitter * 0.5;
    drawHen(c, hx, hy, { t, strain, level, tired, hop, idx });
    // 下出來的蛋：從雞屁股後面噴出，拋物線落到前面排成一排
    const slots = nums.map((_, i) => [800 + (i - (k - 1) / 2) * Math.min(250, 1300 / k), 800]);
    eggs.forEach((e, i) => {
      if (t < e + 0.08) return;
      const u = seg(t, e + 0.08, e + 0.7), [ex, ey] = slots[i];
      const x0 = hx - 150, y0 = hy + 40;
      let x = lerp(x0, ex, u), y = lerp(y0, ey, u) - Math.sin(u * Math.PI) * 300, rot = u * 9;
      if (u >= 1) { const w = seg(t, e + 0.7, e + 1.4); rot = Math.sin(w * 14) * 0.3 * (1 - w); }
      egg(c, x, y, rot, nums[i], u >= 1 ? seg(t, e + 0.7, e + 1.0) : 0);
      if (u < 0.5) { const p = seg(t, e + 0.08, e + 0.4); burst(c, x0 + 20, y0 - 60, 120 * outBack(p), 80 * outBack(p), 11, '#fff', 0.4, 6); txt(c, '噗！', x0 + 20, y0 - 60, 64 * outBack(p), { fill: '#e8212e' }); }
    });
    // 文字：咯…咯咯咯…
    if (strain > 0) {
      const s = '咯' + '咯'.repeat(Math.floor(strain * 3)) + '…';
      txt(c, s, hx + 230, hy - 230 - strain * 20, 40 + strain * 30, { fill: '#fff', stroke: '#141414', lw: 10, rot: Math.sin(t * 20) * 0.06 });
    }
    if (t < eggs[0] - 1.0) txt(c, '咕咕～', hx + 210, hy - 220, 46, { fill: '#fff', stroke: '#141414', lw: 10, scale: outBack(seg(t, 0.2, 0.6)) });
    if (tired > 0) {
      txt(c, '累死我了…', hx + 30, 160, 70, { fill: '#fff', stroke: '#141414', lw: 12, scale: outBack(tired) });
      for (let i = 0; i < 6; i++) { const u = (t - last - 0.9) * 0.5 + i * 0.13; c.save(); c.translate(hx - 100 + i * 50 + Math.sin(u * 5 + i) * 40, hy - 200 + u * 120); c.rotate(Math.sin(u * 4 + i)); ellipse(c, 0, 0, 10, 26); ink(c, '#fff', 3); c.restore(); }
    }
  }
};
function egg(c, x, y, rot, n, k) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.moveTo(0, -78); c.bezierCurveTo(52, -78, 66, 20, 60, 38); c.bezierCurveTo(52, 80, -52, 80, -60, 38); c.bezierCurveTo(-66, 20, -52, -78, 0, -78); c.closePath();
  const g = c.createRadialGradient(-20, -30, 10, 0, 0, 90); g.addColorStop(0, '#fffdf2'); g.addColorStop(1, '#f1d9a8');
  ink(c, g, 6);
  c.restore();
  if (k > 0) {
    const s = String(n), sc = outBack(k);
    c.save(); c.translate(x, y + 8); c.scale(sc, sc);
    txt(c, s, 0, 0, s.length >= 3 ? 52 : 70, { fill: '#5a2a12', stroke: '#fff', lw: 8 });
    c.restore();
  }
}
function drawHen(c, x, y, o) {
  c.save(); c.translate(x, y);
  if (o.tired) { c.translate(0, 60 * o.tired); c.rotate(-1.2 * outBack(o.tired, 1.2)); }
  // 尾羽
  [[-0.5, '#f5f5f5'], [-0.2, '#e8e8e8'], [0.1, '#fff']].forEach(([a, col], i) => { c.save(); c.translate(-140, -40); c.rotate(a - 0.6 + Math.sin(o.t * 4 + i) * 0.05); ellipse(c, -40, 0, 70, 26); ink(c, col, 6); c.restore(); });
  // 身體
  ellipse(c, 0, 0, 170, 125); ink(c, '#fff', 7);
  // 翅膀（用力時拍動）
  c.save(); c.translate(-10, 10); c.rotate(-0.2 + Math.sin(o.t * 30) * 0.3 * o.strain + o.hop * -0.8);
  ellipse(c, 0, 0, 90, 55); ink(c, '#f0f0f0', 6);
  c.beginPath(); c.moveTo(-50, 10); c.quadraticCurveTo(0, 40, 60, 14); c.moveTo(-40, -10); c.quadraticCurveTo(0, 18, 64, -6); c.lineWidth = 4; c.strokeStyle = '#bbb'; c.stroke();
  c.restore();
  // 頭
  const hx = 120, hy = -120;
  c.save(); c.translate(hx, hy); c.rotate(o.strain * 0.1);
  // 雞冠
  [[-30, -58, 22], [-6, -72, 26], [20, -62, 22]].forEach(([a, b, r]) => { c.beginPath(); c.arc(a, b, r, 0, Math.PI * 2); ink(c, '#ff2d2d', 5); });
  c.beginPath(); c.arc(0, 0, 70, 0, Math.PI * 2); ink(c, '#fff', 7);
  // 臉紅：越用力越紅（越下越紅）
  const red = clamp(o.strain * 0.7 + o.level * 0.4);
  if (red > 0) { const g = c.createRadialGradient(10, 10, 5, 0, 0, 70); g.addColorStop(0, `rgba(255,40,40,${red * 0.85})`); g.addColorStop(1, `rgba(255,40,40,${red * 0.3})`); c.beginPath(); c.arc(0, 0, 66, 0, Math.PI * 2); c.fillStyle = g; c.fill(); }
  // 嘴、肉垂
  poly(c, [[52, -6], [106, 8], [52, 24]]); ink(c, '#ffb300', 5);
  ellipse(c, 50, 44, 14, 22); ink(c, '#ff2d2d', 4);
  // 眼睛：平常圓眼、用力時擠成 > <、累倒時打叉
  c.lineWidth = 6; c.strokeStyle = '#141414'; c.lineCap = 'round';
  if (o.tired > 0.3) { c.beginPath(); c.moveTo(6, -24); c.lineTo(30, -2); c.moveTo(30, -24); c.lineTo(6, -2); c.stroke(); }
  else if (o.strain > 0.15) { c.beginPath(); c.moveTo(6, -26); c.lineTo(26, -14); c.lineTo(6, -2); c.stroke(); }
  else { c.beginPath(); c.arc(18, -14, 12, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); c.beginPath(); c.arc(22, -18, 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); }
  // 汗珠
  if (o.strain > 0.3) for (let i = 0; i < 3; i++) { const u = (o.t * 2 + i / 3) % 1; c.save(); c.globalAlpha = 1 - u; c.translate(-50 - i * 16, -40 + u * 60); ellipse(c, 0, 0, 8, 12); ink(c, '#7fd3ff', 3, '#2a6f99'); c.restore(); }
  c.restore();
  // 腳（跳起來時看得到）
  if (o.hop > 0.1) [[-30], [30]].forEach(([lx]) => { c.beginPath(); c.moveTo(lx, 110); c.lineTo(lx, 170); c.lineTo(lx - 20, 190); c.moveTo(lx, 170); c.lineTo(lx + 20, 190); c.lineWidth = 8; c.strokeStyle = '#ffb300'; c.stroke(); });
  c.restore();
}

/* ---------- 其他 16 支：設定頁顯示「製作中」 ---------- */
const soon = (name, icon) => ({ name, icon, ready: false });
export const ANIMS = {
  slot, balls, bull, hen,
  gacha: soon('扭蛋機', '🥚'), stick: soon('廟宇籤筒', '🎋'), dice: soon('十面骰子', '🎲'), scratch: soon('刮刮樂', '🪙'),
  rocket: soon('火箭升空', '🚀'), firework: soon('夏日煙火', '🎆'), whale: soon('鯨魚噴水', '🐋'), dinoegg: soon('恐龍蛋孵化', '🦖'),
  magic: soon('魔術帽', '🎩'), claw: soon('抓娃娃機', '🧸'), cat: soon('貓咪推杯子', '🐱'), pizza: soon('披薩師傅', '🍕'),
  ufo: soon('外星飛碟', '🛸'), dive: soon('跳水選手', '🤿'), octopus: soon('章魚舉牌', '🐙'), sword: soon('武俠劍客', '🗡️')
};
export const READY_ANIMS = Object.keys(ANIMS).filter(id => ANIMS[id].ready);
export const animDur = (id, k) => Math.round((ANIMS[id]?.ready ? ANIMS[id] : slot).dur(k) * 1000);
export function pickAnim(list, rnd = Math.random, avoid) {
  let pool = (list && list.length ? list : READY_ANIMS).filter(id => ANIMS[id]?.ready);
  if (!pool.length) pool = READY_ANIMS;
  if (pool.length > 1 && avoid) pool = pool.filter(id => id !== avoid);
  return pool[Math.floor(rnd() * pool.length)];
}

/* ---------- 播放器：全螢幕變暗 → 動畫 → 「本輪開出」字卡 → 淡出 ---------- */
export class DrawShow {
  constructor(parent = document.body) {
    const el = this.el = document.createElement('div');
    el.className = 'bg-show hidden';
    el.innerHTML = '<canvas></canvas><div class="bg-show-title"></div><div class="bg-show-sum"></div>';
    parent.appendChild(el);
    this.canvas = el.querySelector('canvas');
    this.title = el.querySelector('.bg-show-title');
    this.sum = el.querySelector('.bg-show-sum');
    this.cur = null;
    this.raf = 0;
    window.addEventListener('resize', () => this.resize());
  }
  get playing() { return !!this.cur; }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), r = this.el.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.round(r.width * dpr)); this.canvas.height = Math.max(1, Math.round(r.height * dpr));
  }
  /* key：同一輪只播一次；startAt：動畫第 0 秒的時間（伺服器時間，毫秒）；now：取得伺服器時間的函式 */
  play({ key, id, nums, max, startAt, now, title, onEnd }) {
    if (this.cur && this.cur.key === key) return;
    const A = ANIMS[id]?.ready ? ANIMS[id] : slot, k = nums.length;
    const dur = A.dur(k);
    const cues = A.cues(k).sort((a, b) => a[0] - b[0]);
    this.cur = { key, A, nums, max: max || 99, startAt, now, dur, cues, ci: 0, lastT: null, onEnd, seed: key, summed: false };
    this.el.classList.remove('hidden', 'out', 'sumon');
    this.sum.innerHTML = '';
    this.title.innerHTML = title || '';
    this.resize();
    cancelAnimationFrame(this.raf);
    const loop = () => { if (!this.cur) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.cur = null;
    this.el.classList.add('hidden');
  }
  frame() {
    const S = this.cur, t = (S.now() - S.startAt) / 1000;
    const c = this.canvas.getContext('2d'), cw = this.canvas.width, ch = this.canvas.height;
    const s = Math.min(cw / W, ch / H), ox = (cw - W * s) / 2, oy = (ch - H * s) / 2;
    const tt = clamp(t, 0, S.dur);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch);
    c.setTransform(s, 0, 0, s, ox, oy);
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    try { S.A.draw(c, tt, S.nums, { max: S.max, seed: S.seed }); } catch (e) { console.error(e); }
    c.restore();
    this.el.classList.toggle('pre', t < 0);
    // 音效：只播「剛經過」的提示點（中途加入時不會一次全部響）
    while (S.ci < S.cues.length && S.cues[S.ci][0] <= t) {
      if (t - S.cues[S.ci][0] < 0.3) sfx(S.cues[S.ci][1]);
      S.ci++;
    }
    if (t >= S.dur && !S.summed) {
      S.summed = true;
      this.sum.innerHTML = `<small>本輪開出</small><div>${S.nums.map((n, i) => `<b style="--i:${i}">${n}</b>`).join('')}</div>`;
      this.el.classList.add('sumon');
    }
    if (t >= S.dur + SUMMARY_MS / 1000) {
      const done = S.onEnd;
      this.el.classList.add('out');
      cancelAnimationFrame(this.raf);
      this.cur = null;
      setTimeout(() => { if (!this.cur) this.el.classList.add('hidden'); }, 450);
      if (done) done();
    }
  }
}
