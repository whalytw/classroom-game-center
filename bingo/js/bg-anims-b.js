/* 賓果連線 — 開獎動畫（第三階段 之一）：扭蛋機、廟宇籤筒、十面骰子、刮刮樂、火箭升空、夏日煙火、鯨魚噴水、恐龍蛋孵化
   介面和 bg-anims.js 相同：{ name, icon, ready, dur(k), cues(k), draw(c, t, nums, ctx) }；畫面只由經過的秒數 t 決定。 */
import { W, H, clamp, lerp, seg, outCubic, inQuad, outBack, outBounce, spread, hashN, FONT, COMIC, txt, poly, ellipse, ink, rrect, burst, ball, shade, speedLines, puff, tag, PALETTE, seeded, rowX, bell, numText } from './bg-draw.js?v=bg12';

/* 共用：最後一個號碼出來後的收尾時間 */
const TAIL = 2.6;
const endCues = (k, last) => [[last + 1.2, 'fanfare']];

/* ======================================================================
   扭蛋機：有表情的扭蛋機，轉一次把手「喀啦喀啦」，掉出一顆扭蛋滾到旁邊、打開跳出號碼球
   ====================================================================== */
export const gacha = {
  name: '扭蛋機', icon: '🥚', ready: true,
  drops: k => (k === 1 ? [5.4] : spread(k, 3.0, 9.6)),
  dur(k) { return this.drops(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.2, 'pop']];
    this.drops(k).forEach(e => q.push([e - 1.1, 'crank'], [e - 0.6, 'crank'], [e, 'kachunk'], [e + 0.15, 'roll'], [e + 0.85, 'pop'], [e + 0.92, 'reveal']));
    return q.concat(endCues(k, this.drops(k)[k - 1]));
  },
  draw(c, t, nums) {
    const k = nums.length, drops = this.drops(k), last = drops[k - 1];
    // 背景：粉紅漸層＋星星
    const g = c.createRadialGradient(800, 400, 100, 800, 450, 1000); g.addColorStop(0, '#ffe3f1'); g.addColorStop(1, '#ff9ec8'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const x = hashN(i, 1) * W, y = hashN(i, 2) * H, s = 10 + hashN(i, 3) * 14, a = t * 0.6 + i; c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i); burst(c, 0, 0, s, s * 0.45, 5, '#fff', 0, 0); c.restore(); }
    c.fillStyle = '#e86aa6'; c.fillRect(0, 860, W, 40);
    const MX = 430;
    // 把手轉動量：每次轉一圈
    let crank = 0, ang = 0;
    drops.forEach(e => { const u = seg(t, e - 1.15, e - 0.1); ang += outCubic(u) * Math.PI * 2; if (u > 0 && u < 1) crank = 1; });
    // 圓頂：裡面一堆扭蛋，轉把手時抖動
    c.save(); c.beginPath(); c.arc(MX, 300, 230, 0, Math.PI * 2); c.clip();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(MX - 240, 60, 480, 480);
    const R = seeded('gacha');
    for (let j = 0; j < 26; j++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 175, x = MX + Math.cos(a) * r, y = 330 + Math.abs(Math.sin(a)) * r * 0.6 + R() * 40;
      const jx = Math.sin(t * 31 + j) * 9 * crank, jy = Math.cos(t * 27 + j) * 9 * crank;
      capsule(c, x + jx, y + jy, 40, R() * 6 + crank * Math.sin(t * 9 + j), PALETTE[j % PALETTE.length], 0);
    }
    c.restore();
    c.beginPath(); c.arc(MX, 300, 230, 0, Math.PI * 2); c.lineWidth = 10; c.strokeStyle = '#fff'; c.stroke();
    c.beginPath(); c.arc(MX - 60, 230, 150, Math.PI * 1.1, Math.PI * 1.45); c.lineWidth = 18; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineCap = 'round'; c.stroke();
    // 身體：紅色機身、表情（轉的時候擠眼睛）、嘴巴是出口
    rrect(c, MX - 150, 510, 300, 50, 12); ink(c, '#c9cfd8', 6);
    rrect(c, MX - 200, 550, 400, 310, 36); ink(c, '#ff4d6d', 7);
    c.lineWidth = 7; c.strokeStyle = '#141414'; c.lineCap = 'round';
    if (crank) { [[-80, 1], [80, -1]].forEach(([dx, s]) => { c.beginPath(); c.moveTo(MX + dx - 18 * s, 612); c.lineTo(MX + dx + 14 * s, 628); c.lineTo(MX + dx - 18 * s, 644); c.stroke(); }); }
    else [-80, 80].forEach(dx => { c.beginPath(); c.arc(MX + dx, 628, 20, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); c.beginPath(); c.arc(MX + dx + 6, 621, 7, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); });
    [-120, 120].forEach(dx => { ellipse(c, MX + dx, 668, 26, 14); c.fillStyle = 'rgba(255,170,190,.9)'; c.fill(); });
    rrect(c, MX - 70, 740, 140, 80, 30); ink(c, '#3a0d18', 6);
    // 把手
    rrect(c, MX + 196, 680, 30, 40, 6); ink(c, '#c9cfd8', 5);
    c.save(); c.translate(MX + 250, 700); c.rotate(ang);
    c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); ink(c, '#e6e9ef', 6);
    rrect(c, -14, -62, 28, 124, 12); ink(c, '#ffd23f', 5);
    c.restore();
    txt(c, '1 回 10 元', MX - 100, 590, 26, { fill: '#fff' });
    // 掉出來的扭蛋：滾到右邊架子上，打開跳出號碼球
    const r = k <= 3 ? 84 : 66;
    nums.forEach((n, i) => {
      const e = drops[i];
      if (t < e) return;
      const sx = 820 + (i + 0.5) * (720 / k), sy = 860 - r;
      const u = seg(t, e, e + 0.75), x = lerp(MX, sx, outCubic(u)), y = u < 0.25 ? lerp(780, sy, outBounce(u / 0.25)) : sy;
      const rot = (x - MX) / r;
      const o = seg(t, e + 0.8, e + 1.1), col = PALETTE[(n * 3) % PALETTE.length];
      if (o <= 0) { capsule(c, x, y, r, rot, col, 0); return; }
      capsule(c, sx, sy, r, 0, col, o);
      const p = seg(t, e + 0.85, e + 1.25);
      ball(c, sx, sy - outBack(p) * r * 1.75, r * 0.92, n, col);
      if (p < 1) burst(c, sx, sy - r * 0.5, r * 1.6 * p, r * p, 10, 'rgba(255,255,255,.6)', 0, 0);
    });
    // 嗝！
    drops.forEach(e => { const p = seg(t, e, e + 0.5); if (p > 0 && p < 1) txt(c, '喀！', MX - 250, 730, 60 * outBack(p), { fill: '#fff', stroke: '#141414', lw: 10, rot: -0.2 }); });
    if (t > last + 1.3) { const p = seg(t, last + 1.3, last + 1.7); burst(c, MX + 120, 140, 190 * outBack(p), 150 * outBack(p), 14, '#fff', 0.2, 6); txt(c, '謝謝光臨～', MX + 120, 140, 46 * outBack(p), { fill: '#e8215f' }); }
  }
};
/* 扭蛋：上半彩色、下半透明白；open 0→1 時上蓋以右側為軸掀開 */
function capsule(c, x, y, r, rot, col, open) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.closePath(); ink(c, 'rgba(255,255,255,.85)', Math.max(3, r * 0.07));
  c.save();
  if (open > 0) { c.translate(r, 0); c.rotate(outBack(open, 1.2) * 1.75); c.translate(-r, 0); }
  c.beginPath(); c.arc(0, 0, r, Math.PI, Math.PI * 2); c.closePath(); ink(c, col, Math.max(3, r * 0.07));
  c.beginPath(); c.arc(-r * 0.35, -r * 0.5, r * 0.18, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
  c.restore();
  c.restore();
}

/* ======================================================================
   廟宇籤筒：籤筒用力搖「喀拉喀拉」，一支籤跳出來翻面，寫著號碼，蓋上「上上」紅印，最後「大吉！」
   ====================================================================== */
export const stick = {
  name: '廟宇籤筒', icon: '🎋', ready: true,
  drops: k => (k === 1 ? [5.2] : spread(k, 3.2, 9.6)),
  dur(k) { return this.drops(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.2, 'drum']];
    this.drops(k).forEach(e => q.push([e - 1.2, 'rattle'], [e - 0.7, 'rattle'], [e - 0.25, 'rattle'], [e, 'whoosh'], [e + 0.55, 'bonk'], [e + 0.82, 'reveal']));
    return q.concat(endCues(k, this.drops(k)[k - 1]));
  },
  ang(t, k) {
    let a = 0;
    this.drops(k).forEach(e => { const s = bell(seg(t, e - 1.3, e - 0.05)); a += -0.38 * s + Math.sin(t * 30) * 0.13 * s; });
    return a;
  },
  draw(c, t, nums) {
    const k = nums.length, drops = this.drops(k), last = drops[k - 1];
    // 廟裡：紅牆、金色窗格、柱子、燈籠、供桌
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5a0a0a'); g.addColorStop(1, '#8e1a12'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,200,80,.25)'; c.lineWidth = 3;
    for (let x = 200; x < 1400; x += 60) for (let y = 40; y < 200; y += 60) { c.strokeRect(x, y, 44, 44); }
    [[40, 150], [1460, 150]].forEach(([x]) => { const pg = c.createLinearGradient(x, 0, x + 100, 0); pg.addColorStop(0, '#9e1010'); pg.addColorStop(0.5, '#e0301e'); pg.addColorStop(1, '#8a0c0c'); c.fillStyle = pg; c.fillRect(x, 0, 100, H); c.fillStyle = '#e8b33c'; [120, 140, 700, 720].forEach(y => c.fillRect(x, y, 100, 10)); });
    [[300, 0], [1300, 1.3]].forEach(([x, ph]) => { const sw = Math.sin(t * 1.6 + ph) * 0.08; c.save(); c.translate(x, 0); c.rotate(sw); c.fillStyle = '#e8b33c'; c.fillRect(-3, 0, 6, 90); ellipse(c, 0, 150, 70, 60); ink(c, '#e0281c', 5, '#7a0c0c'); c.fillStyle = '#e8b33c'; c.fillRect(-40, 85, 80, 14); c.fillRect(-40, 202, 80, 14); txt(c, '福', 0, 150, 52, { fill: '#ffd34d' }); c.restore(); });
    c.fillStyle = '#b3171a'; c.fillRect(0, 780, W, 120); c.fillStyle = '#e8b33c'; c.fillRect(0, 780, W, 12);
    // 香爐的煙
    for (let i = 0; i < 5; i++) { const u = (t * 0.25 + i / 5) % 1; c.save(); c.globalAlpha = 0.18 * (1 - u); c.beginPath(); c.arc(1290 + Math.sin(u * 8 + i) * 30, 760 - u * 500, 20 + u * 50, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.restore(); }
    rrect(c, 1240, 720, 100, 60, 14); ink(c, '#c9952e', 5, '#5a3a10');
    // 籤筒
    const CX = 330, CY = 760, a = this.ang(t, k);
    c.save(); c.translate(CX, CY); c.rotate(a);
    for (let s = 0; s < 14; s++) { const x = -78 + s * 12, top = -380 - hashN(s, 7) * 50 - Math.abs(Math.sin(t * 25 + s)) * 14 * Math.abs(a) * 3; rrect(c, x, top, 11, 120, 3); ink(c, '#e9c98a', 2, '#7a5520'); }
    rrect(c, -105, -370, 210, 370, 18);
    const bg = c.createLinearGradient(-105, 0, 105, 0); bg.addColorStop(0, '#8a5a1e'); bg.addColorStop(0.45, '#e8b860'); bg.addColorStop(1, '#7a4c16');
    ink(c, bg, 6, '#4a2c08');
    c.fillStyle = 'rgba(80,45,8,.6)'; c.fillRect(-105, -250, 210, 8); c.fillRect(-105, -128, 210, 8);
    rrect(c, -38, -230, 76, 150, 6); ink(c, '#d42a1a', 4, '#7a0c0c');
    txt(c, '靈', 0, -190, 50, { fill: '#ffd34d' }); txt(c, '籤', 0, -125, 50, { fill: '#ffd34d' });
    c.restore();
    // 跳出來的籤
    const top = (aa) => [CX + 370 * Math.sin(aa), CY - 370 * Math.cos(aa)];
    nums.forEach((n, i) => {
      const e = drops[i];
      if (t < e - 0.25) return;
      const sx = 700 + (i + 0.5) * (820 / k), sy = 470;
      if (t < e) { const ae = this.ang(t, k), [tx, ty] = top(ae), up = seg(t, e - 0.25, e); c.save(); c.translate(tx, ty); c.rotate(ae); rrect(c, -10, -up * 120 - 40, 20, 160, 4); ink(c, '#f4dc9c', 3, '#7a5520'); c.restore(); return; }
      const [x0, y0] = top(this.ang(e, k)), u = seg(t, e, e + 0.55);
      const x = lerp(x0, sx, u), y = lerp(y0 - 100, sy, u) - Math.sin(u * Math.PI) * 260, rot = (1 - u) * 6;
      const f = seg(t, e + 0.55, e + 0.82), flip = Math.cos(f * Math.PI);
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(u < 1 ? 0.5 + 0.5 * u : Math.max(0.04, Math.abs(flip)), u < 1 ? 0.5 + 0.5 * u : 1);
      rrect(c, -46, -150, 92, 300, 14);
      const sg = c.createLinearGradient(-46, 0, 46, 0); sg.addColorStop(0, '#e7c47a'); sg.addColorStop(0.5, '#fff1c8'); sg.addColorStop(1, '#dcb466');
      ink(c, sg, 5, '#7a5520');
      if (u >= 1 && flip < 0) {
        txt(c, '第', 0, -112, 30, { fill: '#7a0c0c' });
        const s = String(n);
        txt(c, s, 0, -18, s.length >= 3 ? 46 : 70, { fill: '#141414' });
        txt(c, '籤', 0, 62, 30, { fill: '#7a0c0c' });
      }
      c.restore();
      if (u >= 1 && flip < 0) {
        const p = seg(t, e + 0.82, e + 1.05);
        c.save(); c.translate(sx, sy + 112); c.rotate(-0.15); c.scale(lerp(1.8, 1, p), lerp(1.8, 1, p)); c.globalAlpha = p;
        rrect(c, -36, -24, 72, 48, 6); ink(c, '#d42a1a', 0); txt(c, '上上', 0, 1, 28, { fill: '#fff' });
        c.restore();
      }
    });
    if (t > last + 1.1) { const p = seg(t, last + 1.1, last + 1.5); txt(c, '大吉！', 1000, 140, 130 * outBack(p), { fill: '#ffd34d', stroke: '#7a0c0c', lw: 18 }); }
  }
};

/* ======================================================================
   十面骰子：骰盅搖一搖，丟出紅色十位骰＋藍色個位骰，彈跳翻滾後停下，十位＋個位＝號碼
   ====================================================================== */
export const dice = {
  name: '十面骰子', icon: '🎲', ready: true,
  throws: k => (k === 1 ? [4.6] : spread(k, 3.0, 9.8)),
  dur(k) { return this.throws(k)[k - 1] + TAIL - 0.2; },
  cues(k) {
    const q = [];
    this.throws(k).forEach(e => q.push([e - 0.95, 'rattle'], [e - 0.5, 'rattle'], [e, 'whoosh'], [e + 0.3, 'bonk'], [e + 0.55, 'bonk'], [e + 0.72, 'roll'], [e + 1.0, 'reveal']));
    return q.concat(endCues(k, this.throws(k)[k - 1]));
  },
  draw(c, t, nums) {
    const k = nums.length, th = this.throws(k), last = th[k - 1];
    // 綠色牌桌、木框
    const g = c.createRadialGradient(800, 450, 100, 800, 450, 900); g.addColorStop(0, '#2fa05a'); g.addColorStop(1, '#0d4d27'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.lineWidth = 40; c.strokeStyle = '#6b3d16'; c.strokeRect(20, 20, W - 40, H - 40); c.lineWidth = 6; c.strokeStyle = '#e8b33c'; c.strokeRect(44, 44, W - 88, H - 88);
    c.save(); c.globalAlpha = 0.18; txt(c, '十位 ＋ 個位', 800, 470, 120, { fill: '#fff' }); c.restore();
    txt(c, '紅骰＝十位　藍骰＝個位', 300, 90, 34, { fill: '#e8ffe0' });
    // 現在這一擲
    let cur = -1; th.forEach((e, i) => { if (t >= e - 1.0) cur = i; });
    // 骰盅
    const shake = cur >= 0 ? bell(seg(t, th[cur] - 1.0, th[cur] - 0.02)) : 0;
    const tip = cur >= 0 ? bell(seg(t, th[cur] - 0.05, th[cur] + 0.5)) : 0;
    c.save(); c.translate(800 + Math.sin(t * 40) * 22 * shake, 150 + Math.cos(t * 37) * 10 * shake); c.rotate(tip * 2.2 + Math.sin(t * 33) * 0.1 * shake);
    poly(c, [[-90, -70], [90, -70], [120, 80], [-120, 80]]); ink(c, '#7a2a10', 7);
    c.fillStyle = '#e8b33c'; c.fillRect(-110, 40, 220, 16);
    c.restore();
    if (cur >= 0 && t >= th[cur]) {
      const e = th[cur], n = nums[cur];
      const tens = n === 100 ? '00' : Math.floor(n / 10) ? Math.floor(n / 10) + '0' : '00', ones = n === 100 ? '0' : String(n % 10);
      [[tens, '#d62828', 620, 0], [ones, '#1d6fd6', 980, 1]].forEach(([face, col, tx, j]) => {
        const u = seg(t, e, e + 0.75);
        const x = lerp(780 + j * 40, tx, outCubic(u)), y = lerp(230, 470, u) - Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u) * 170;
        const spin = Math.pow(1 - u, 2) * (14 + j * 3);
        const shown = u < 1 ? (j ? String(Math.floor(hashN(Math.floor(t * 14), 3) * 10)) : Math.floor(hashN(Math.floor(t * 14), 4) * 10) + '0') : face;
        d10(c, x, y, 140, spin, col, shown);
      });
      const p = seg(t, e + 1.0, e + 1.3), fly = seg(t, e + 1.25, e + 1.65);
      if (p > 0 && fly < 1) txt(c, `${tens} ＋ ${ones} ＝ ${n}`, 800, 660, 78 * outBack(p), { fill: '#fff', stroke: '#0d4d27', lw: 12 });
    }
    // 結果：一排號碼球
    nums.forEach((n, i) => {
      const e = th[i], fly = seg(t, e + 1.25, e + 1.65);
      if (fly <= 0) return;
      const sx = rowX(i, k, 800, 1300, 250), sy = 780;
      ball(c, lerp(800, sx, outCubic(fly)), lerp(660, sy, outCubic(fly)), 76, n, PALETTE[(n * 5) % PALETTE.length]);
    });
  }
};
/* 十面骰（從正面看是風箏形） */
function d10(c, x, y, R, rot, col, face) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(0.7 + 0.3 * Math.abs(Math.cos(rot * 1.3)), 1);
  poly(c, [[0, -R], [R * 0.95, -R * 0.12], [R * 0.95, R * 0.28], [0, R], [-R * 0.95, R * 0.28], [-R * 0.95, -R * 0.12]]); ink(c, shade(col, -0.35), 6);
  poly(c, [[0, -R], [R * 0.62, -R * 0.06], [0, R * 0.74], [-R * 0.62, -R * 0.06]]); ink(c, col, 5);
  c.restore();
  c.save(); c.translate(x, y); c.rotate(rot * 0.3);
  txt(c, face, 0, -R * 0.05, face.length >= 2 ? R * 0.5 : R * 0.62, { fill: '#fff', stroke: 'rgba(0,0,0,.45)', lw: 8 });
  c.restore();
}

/* ======================================================================
   刮刮樂：硬幣「唰唰唰」刮開銀漆，底下就是號碼；最後硬幣雨「恭喜中獎！」
   ====================================================================== */
let scratchCv = null;
export const scratch = {
  name: '刮刮樂', icon: '🪙', ready: true,
  spots: k => (k === 1 ? [5.0] : spread(k, 3.4, 9.8)),
  dur(k) { return this.spots(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.3, 'pop']];
    this.spots(k).forEach(e => q.push([e - 1.25, 'scratch'], [e - 0.8, 'scratch'], [e - 0.35, 'scratch'], [e, 'reveal'], [e + 0.05, 'sparkle']));
    const last = this.spots(k)[k - 1];
    return q.concat([[last + 1.1, 'coins'], [last + 1.3, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, sp = this.spots(k), last = sp[k - 1];
    // 木頭櫃台
    c.fillStyle = '#8a5a2b'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 46) { c.fillStyle = y % 92 ? '#7e5126' : '#946232'; c.fillRect(0, y, W, 44); }
    // 彩券
    c.save(); c.translate(0, Math.sin(t * 1.3) * 3);
    rrect(c, 180, 110, 1240, 660, 30);
    const tg = c.createLinearGradient(0, 110, 0, 770); tg.addColorStop(0, '#ffe680'); tg.addColorStop(1, '#ffb020'); ink(c, tg, 8, '#7a3a00');
    rrect(c, 210, 140, 1180, 600, 20); c.lineWidth = 6; c.setLineDash([16, 10]); c.strokeStyle = '#d62828'; c.stroke(); c.setLineDash([]);
    txt(c, '賓果刮刮樂', 800, 205, 76, { fill: '#d62828', stroke: '#fff', lw: 12 });
    txt(c, '刮出的號碼就開出！', 800, 700, 34, { fill: '#7a3a00' });
    const pw = Math.min(k <= 2 ? 300 : 220, (1040 - (k - 1) * 30) / k), total = k * pw + (k - 1) * 30, py = 290, ph = 330;
    if (!scratchCv) scratchCv = document.createElement('canvas');
    nums.forEach((n, i) => {
      const e = sp[i], px = 800 - total / 2 + i * (pw + 30);
      rrect(c, px, py, pw, ph, 18); ink(c, '#fffaf0', 5, '#7a3a00');
      const s = String(n), sc = t >= e ? 1 + 0.15 * bell(seg(t, e, e + 0.4)) : 1;
      c.save(); c.translate(px + pw / 2, py + ph / 2); c.scale(sc, sc);
      txt(c, s, 0, 0, Math.min(pw * (s.length >= 3 ? 0.42 : 0.62), 130), { fill: '#d62828', stroke: '#fff', lw: 10 });
      c.restore();
      // 銀漆：用離屏畫布，把刮過的路徑挖掉
      const fall = seg(t, e, e + 0.35);
      if (fall < 1) {
        const oc = scratchCv; oc.width = Math.ceil(pw); oc.height = ph;
        const o = oc.getContext('2d');
        const sg = o.createLinearGradient(0, 0, pw, ph); sg.addColorStop(0, '#d9dde3'); sg.addColorStop(0.5, '#a9b0ba'); sg.addColorStop(1, '#cfd4db');
        o.fillStyle = sg; o.fillRect(0, 0, pw, ph);
        o.fillStyle = 'rgba(255,255,255,.35)'; o.font = `900 ${Math.round(pw * 0.2)}px ${FONT}`; o.textAlign = 'center';
        for (let yy = 50; yy < ph; yy += pw * 0.3) o.fillText('刮', pw / 2, yy);
        const cur = seg(t, e - 1.3, e);
        if (cur > 0) {
          o.globalCompositeOperation = 'destination-out'; o.lineWidth = pw * 0.36; o.lineCap = 'round'; o.lineJoin = 'round';
          o.beginPath();
          for (let s2 = 0; s2 <= 60; s2++) { const u = (s2 / 60) * cur, [xx, yy] = scratchPt(u, pw, ph); s2 ? o.lineTo(xx, yy) : o.moveTo(xx, yy); }
          o.stroke();
          o.globalCompositeOperation = 'source-over';
        }
        c.save(); c.globalAlpha = 1 - fall; c.drawImage(oc, px, py + fall * 60); c.restore();
        // 硬幣與銀屑
        if (cur > 0 && cur < 1) {
          const [xx, yy] = scratchPt(cur, pw, ph);
          for (let f = 0; f < 10; f++) { const ft = (t * 3 + f / 10) % 1; c.fillStyle = '#b8bec7'; c.fillRect(px + xx + (hashN(f, Math.floor(t * 3)) - 0.5) * 120, py + yy + ft * 120, 6, 4); }
          c.save(); c.translate(px + xx + 30, py + yy - 30); c.rotate(-0.5 + Math.sin(t * 30) * 0.15);
          ellipse(c, 0, 0, 48, 44); ink(c, '#ffcf3a', 6, '#8a5a00'); ellipse(c, 0, 0, 34, 31); c.lineWidth = 3; c.strokeStyle = '#c99200'; c.stroke();
          txt(c, '1', 0, 2, 40, { fill: '#a86d00' });
          c.restore();
          if (Math.floor(t * 4) % 2) txt(c, '唰唰唰', px + pw / 2, py - 40, 40, { fill: '#fff', stroke: '#141414', lw: 8 });
        }
      }
      if (t >= e) { const p = seg(t, e, e + 0.5); if (p < 1) { c.save(); c.globalAlpha = 1 - p; burst(c, px + pw / 2, py + ph / 2, pw * (0.6 + p), pw * (0.4 + p * 0.6), 12, 'rgba(255,240,120,.7)', t, 0); c.restore(); } c.beginPath(); c.arc(px + pw - 22, py + 22, 30, 0, Math.PI * 2); ink(c, '#d62828', 0); txt(c, '中', px + pw - 22, py + 23, 32, { fill: '#fff' }); }
    });
    c.restore();
    if (t > last + 1.1) {
      for (let i = 0; i < 26; i++) { const u = (t - last - 1.1) * 0.9 + hashN(i, 9) * 0.8, x = hashN(i, 8) * W, y = -60 + ((u * 700) % (H + 120)); c.save(); c.translate(x, y); c.scale(Math.cos(u * 8 + i), 1); ellipse(c, 0, 0, 26, 26); ink(c, '#ffcf3a', 4, '#8a5a00'); c.restore(); }
      const p = seg(t, last + 1.1, last + 1.5); txt(c, '恭喜中獎！', 800, 835, 96 * outBack(p), { fill: '#ffe600', stroke: '#d62828', lw: 20 });
    }
  }
};
const tri = x => Math.abs((((x % 2) + 2) % 2) - 1);
const scratchPt = (u, pw, ph) => [pw * (0.12 + 0.76 * tri(u * 6 + 1)), ph * (0.1 + 0.8 * u)];

/* ======================================================================
   火箭升空：倒數 3、2、1，火箭一支支點火衝出畫面，號碼膠囊掛著降落傘飄下來
   ====================================================================== */
export const rocket = {
  name: '火箭升空', icon: '🚀', ready: true,
  opens: k => (k === 1 ? [5.0] : spread(k, 3.6, 10.0)),
  dur(k) { return this.opens(k)[k - 1] + TAIL; },
  cues(k) {
    const o = this.opens(k), f = o[0], q = [[f - 2.9, 'count'], [f - 2.3, 'count'], [f - 1.7, 'count'], [f - 1.2, 'go']];
    o.forEach(e => q.push([e - 1.5, 'rocket'], [e - 1.2, 'whoosh'], [e, 'pop'], [e + 0.05, 'reveal']));
    return q.concat(endCues(k, o[k - 1]));
  },
  draw(c, t, nums) {
    const k = nums.length, op = this.opens(k), last = op[k - 1], sc = k <= 2 ? 1.35 : k === 3 ? 1.2 : 0.92;
    // 夜空、星星、月亮
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#060b2b'); g.addColorStop(0.7, '#23306e'); g.addColorStop(1, '#6a4c93'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i)); c.fillStyle = '#fff'; c.fillRect(hashN(i, 4) * W, hashN(i, 5) * 620, 3, 3); }
    c.globalAlpha = 1;
    c.beginPath(); c.arc(1430, 130, 70, 0, Math.PI * 2); ink(c, '#fff4c2', 0); c.beginPath(); c.arc(1405, 115, 60, 0, Math.PI * 2); c.fillStyle = '#0a1133'; c.globalAlpha = 0.0; c.fill(); c.globalAlpha = 1;
    [[1410, 120, 12], [1450, 150, 8], [1440, 105, 6]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#e8d89a'; c.fill(); });
    // 地面
    c.fillStyle = '#3a3550'; c.fillRect(0, 800, W, 100); c.fillStyle = '#4b4566'; c.fillRect(0, 800, W, 14);
    // 倒數
    const f = op[0];
    [['3', f - 2.9], ['2', f - 2.3], ['1', f - 1.7], ['發射！', f - 1.2]].forEach(([s, a]) => { const p = seg(t, a, a + 0.6); if (p > 0 && p < 1) { c.save(); c.globalAlpha = 1 - inQuad(p); txt(c, s, 800, 330, (s.length > 1 ? 150 : 260) * (0.6 + 0.6 * outBack(Math.min(1, p * 2.5))), { fill: '#ffe600', stroke: '#141414', lw: 16 }); c.restore(); } });
    nums.forEach((n, i) => {
      const e = op[i], x = rowX(i, k, 800, 1300, 300), col = PALETTE[(i * 2 + 1) % PALETTE.length];
      // 發射塔
      c.fillStyle = '#7a7f99'; c.fillRect(x - 95 * sc, 520, 14 * sc, 280); for (let y = 530; y < 800; y += 40) { c.fillRect(x - 95 * sc, y, 40 * sc, 6); }
      // 火箭位置
      const ign = seg(t, e - 1.5, e - 1.2), up = seg(t, e - 1.2, e - 0.4);
      const y = 640 - inQuad(up) * 1100, shake = ign > 0 && up === 0 ? Math.sin(t * 60) * 5 : 0;
      // 煙
      if (ign > 0) for (let j = 0; j < 7; j++) { const a = seg(t, e - 1.5 + j * 0.08, e + 2.5); if (a <= 0) continue; puff(c, x + (j - 3) * 40 * a * 3, 790 - a * 60, (30 + a * 70) * sc, '#d8d4e6', 0.75 * (1 - a)); }
      if (up < 1) {
        c.save(); c.translate(x + shake, y); c.scale(sc, sc);
        if (ign > 0) { const fl = 1 + 0.25 * Math.sin(t * 50 + i); poly(c, [[-30, 120], [30, 120], [0, 120 + 150 * fl * (0.4 + ign * 0.6)]]); ink(c, '#ffb000', 0); poly(c, [[-16, 120], [16, 120], [0, 120 + 80 * fl * ign]]); ink(c, '#fff3a0', 0); }
        poly(c, [[-50, 60], [-95, 130], [-45, 115]]); ink(c, '#d62828', 5); poly(c, [[50, 60], [95, 130], [45, 115]]); ink(c, '#d62828', 5);
        c.beginPath(); c.moveTo(-50, 120); c.lineTo(-50, -40); c.quadraticCurveTo(-50, -120, 0, -160); c.quadraticCurveTo(50, -120, 50, -40); c.lineTo(50, 120); c.closePath(); ink(c, '#f2f4f8', 6);
        c.beginPath(); c.moveTo(-42, -80); c.quadraticCurveTo(0, -95, 42, -80); c.lineTo(32, -110); c.quadraticCurveTo(0, -165, -32, -110); c.closePath(); ink(c, col, 5);
        c.beginPath(); c.arc(0, -20, 26, 0, Math.PI * 2); ink(c, '#8fd3ff', 6);
        txt(c, '?', 0, 60, 50, { fill: col, stroke: '#141414', lw: 6 });
        c.restore();
      }
      // 降落傘＋號碼膠囊
      const d = seg(t, e, e + 1.3);
      if (d > 0) {
        const hy = lerp(80, 430, outCubic(d)), sw = Math.sin(t * 2 + i) * 0.12 * (0.4 + 0.6 * d);
        c.save(); c.translate(x, hy); c.rotate(sw); c.scale(sc, sc);
        const op2 = outBack(seg(t, e, e + 0.35));
        c.save(); c.scale(op2, op2);
        c.beginPath(); c.arc(0, -170, 120, Math.PI, 0); c.quadraticCurveTo(80, -150, 40, -160); c.quadraticCurveTo(0, -150, -40, -160); c.quadraticCurveTo(-80, -150, -120, -170); c.closePath(); ink(c, col, 6);
        c.beginPath(); c.moveTo(-60, -170); c.quadraticCurveTo(-40, -280, 0, -290); c.moveTo(60, -170); c.quadraticCurveTo(40, -280, 0, -290); c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke();
        c.restore();
        c.beginPath(); [-115, -40, 40, 115].forEach(sx => { c.moveTo(sx, -170); c.lineTo(sx * 0.3, -60); }); c.lineWidth = 3; c.strokeStyle = '#e6e6e6'; c.stroke();
        ball(c, 0, 0, 70, n, col);
        c.restore();
      }
    });
    if (t > last + 1.2) { const p = seg(t, last + 1.2, last + 1.6); txt(c, '任務成功！', 800, 640, 110 * outBack(p), { fill: '#7cf5ff', stroke: '#141414', lw: 14 }); }
  }
};

/* ======================================================================
   夏日煙火：河邊夜景，煙火彈咻～地升空，「碰！」炸開成號碼；岸邊觀眾「哇～」
   ====================================================================== */
export const firework = {
  name: '夏日煙火', icon: '🎆', ready: true,
  booms: k => (k === 1 ? [4.2] : spread(k, 2.6, 9.6)),
  dur(k) { return this.booms(k)[k - 1] + TAIL + 0.2; },
  cues(k) {
    const q = [];
    this.booms(k).forEach(e => q.push([e - 1.0, 'whistle'], [e, 'boom'], [e + 0.05, 'reveal'], [e + 0.35, 'sparkle']));
    const L = this.booms(k)[k - 1];
    return q.concat([[L + 0.9, 'boom'], [L + 1.1, 'boom'], [L + 1.3, 'clap'], [L + 1.4, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, bm = this.booms(k), last = bm[k - 1];
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05041a'); g.addColorStop(0.65, '#1b1450'); g.addColorStop(1, '#2a1d5e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 城市剪影
    c.fillStyle = '#0c0a24';
    for (let i = 0; i < 30; i++) { const w = 40 + hashN(i, 1) * 60, h = 40 + hashN(i, 2) * 140, x = i * 56; c.fillRect(x, 660 - h, w, h); }
    c.fillStyle = 'rgba(255,214,120,.55)'; for (let i = 0; i < 70; i++) c.fillRect(hashN(i, 6) * W, 540 + hashN(i, 7) * 110, 6, 8);
    // 河
    c.fillStyle = '#100c33'; c.fillRect(0, 660, W, 240);
    const pos = i => [rowX(i, k, 800, 1340, 320), 280 + (i % 2) * 90];
    const all = nums.map((n, i) => ({ n, i, e: bm[i], col: PALETTE[(i * 3 + 2) % PALETTE.length] }));
    // 結尾的彩色大煙火
    const extra = t > last + 0.9 ? [[260, 200, '#ff6bd6', last + 0.9], [1340, 220, '#7cf5ff', last + 1.1]] : [];
    const drawSky = (mirror) => {
      c.save();
      if (mirror) { c.translate(0, 1320); c.scale(1, -1); c.globalAlpha = 0.28; }
      all.forEach(({ n, i, e, col }) => {
        const [x, y] = pos(i);
        const rise = seg(t, e - 1.0, e);
        if (rise > 0 && rise < 1) { const yy = lerp(660, y, outCubic(rise)); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x + Math.sin(rise * 20) * 6, yy, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,200,120,.35)'; c.fillRect(x - 2, yy, 4, 60); }
        if (t >= e) sparks(c, x, y, t - e, col, i);
        if (t >= e) {
          const p = seg(t, e + 0.05, e + 0.45), tw = 0.85 + 0.15 * Math.sin(t * 9 + i);
          c.save(); c.shadowColor = col; c.shadowBlur = 40; c.globalAlpha *= tw;
          const s = String(n);
          txt(c, s, x, y, (s.length >= 3 ? (k > 3 ? 130 : 160) : (k > 3 ? 170 : 210)) * outBack(p), { fill: '#fff', stroke: col, lw: 18 });
          c.restore();
        }
      });
      extra.forEach(([x, y, col, e], j) => sparks(c, x, y, t - e, col, 9 + j));
      c.restore();
    };
    drawSky(false);
    c.save(); c.beginPath(); c.rect(0, 660, W, 240); c.clip(); drawSky(true); c.restore();
    for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(hashN(i, 3) * W + Math.sin(t + i) * 20, 680 + i * 12, 120, 3); }
    // 岸邊觀眾（剪影＋哇～）
    c.fillStyle = '#060514'; c.fillRect(0, 840, W, 60);
    for (let i = 0; i < 16; i++) { const x = 50 + i * 100 + hashN(i, 2) * 30, h = 1 + hashN(i, 3) * 0.3; c.beginPath(); c.arc(x, 820 - 20 * h, 26 * h, 0, Math.PI * 2); c.fill(); c.fillRect(x - 30 * h, 830 - 20 * h, 60 * h, 80); }
    bm.forEach((e, i) => { const p = seg(t, e + 0.25, e + 1.1); if (p > 0 && p < 1) txt(c, i % 2 ? '哇～！' : '好美～', 150 + ((i * 397) % 1300), 770, 46 * outBack(Math.min(1, p * 3)), { fill: '#fff', stroke: '#141414', lw: 8, rot: (i % 2 ? 0.1 : -0.1) }); });
  }
};
/* 一團煙火火花：從中心炸開、受重力下墜、慢慢熄 */
function sparks(c, x, y, dt, col, seed) {
  if (dt < 0 || dt > 2.4) return;
  const fade = 1 - seg(dt, 0.6, 2.4);
  c.save(); c.globalAlpha *= fade;
  for (let j = 0; j < 72; j++) {
    const a = (j / 72) * Math.PI * 2 + hashN(seed, j) * 0.1, sp = 260 + hashN(j, seed) * 140;
    const r = sp * (1 - Math.exp(-dt * 3)) , px = x + Math.cos(a) * r, py = y + Math.sin(a) * r + dt * dt * 40;
    c.fillStyle = j % 3 ? col : '#fff';
    c.beginPath(); c.arc(px, py, 8 * (1 - dt / 3), 0, Math.PI * 2); c.fill();
    c.globalAlpha *= 0.5; c.beginPath(); c.arc(px - Math.cos(a) * 14, py - Math.sin(a) * 14, 5, 0, Math.PI * 2); c.fill(); c.globalAlpha /= 0.5;
  }
  if (dt < 0.25) { c.globalAlpha = 1 - dt * 4; c.beginPath(); c.arc(x, y, 120 * dt * 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); }
  c.restore();
}

/* ======================================================================
   鯨魚噴水：大鯨魚吸一口氣，「噗——」噴出水柱，號碼球被頂上天，再落到雲朵上
   ====================================================================== */
export const whale = {
  name: '鯨魚噴水', icon: '🐋', ready: true,
  spouts: k => (k === 1 ? [4.6] : spread(k, 3.0, 9.6)),
  dur(k) { return this.spouts(k)[k - 1] + TAIL; },
  cues(k) {
    const q = [[0.3, 'bubble'], [0.7, 'bubble']];
    this.spouts(k).forEach(e => q.push([e - 1.3, 'huff'], [e - 0.55, 'splash'], [e, 'pop'], [e + 0.05, 'reveal'], [e + 0.85, 'plop']));
    return q.concat(endCues(k, this.spouts(k)[k - 1]));
  },
  draw(c, t, nums) {
    const k = nums.length, sp = this.spouts(k), last = sp[k - 1];
    const g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#5ec8ff'); g.addColorStop(1, '#c9f0ff'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.beginPath(); c.arc(1420, 110, 70, 0, Math.PI * 2); ink(c, '#fff27a', 0);
    // 雲朵（號碼落點）
    const slot = i => [rowX(i, k, 800, 1360, 300), 175];
    nums.forEach((_, i) => { const [x, y] = slot(i); cloud(c, x + Math.sin(t * 0.8 + i) * 6, y + 80, k <= 3 ? 1.3 : 1.0); });
    // 海
    const sea = (y0, amp, col, ph) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 40) c.lineTo(x, y0 + Math.sin(x / 90 + t * 2 + ph) * amp); c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill(); };
    sea(640, 10, '#2a8fd6', 0);
    // 鯨魚：吸氣時鼓起、噴水時壓扁
    let inhale = 0, blow = 0; sp.forEach(e => { inhale = Math.max(inhale, bell(seg(t, e - 1.4, e - 0.5))); blow = Math.max(blow, bell(seg(t, e - 0.6, e + 0.2))); });
    const bob = Math.sin(t * 1.8) * 10, sx = 1 + inhale * 0.08 - blow * 0.04, sy = 1 + inhale * 0.1 - blow * 0.08;
    c.save(); c.translate(780, 650 + bob); c.scale(sx, sy);
    // 尾巴
    c.save(); c.translate(320, -40); c.rotate(-0.4 + Math.sin(t * 3) * 0.25);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(60, -40, 120, -110); c.quadraticCurveTo(80, -40, 150, -10); c.quadraticCurveTo(70, 10, 0, 40); c.closePath(); ink(c, '#3d6fd6', 7);
    c.restore();
    c.beginPath(); c.ellipse(0, 0, 360, 200, 0, Math.PI, 0); c.quadraticCurveTo(300, 120, 0, 130); c.quadraticCurveTo(-330, 120, -360, 0); c.closePath(); ink(c, '#4b84f0', 8);
    c.beginPath(); c.ellipse(-60, 60, 260, 70, 0, 0, Math.PI); c.fillStyle = '#cfe2ff'; c.fill();
    for (let j = 0; j < 6; j++) { c.beginPath(); c.moveTo(-250 + j * 70, 70); c.lineTo(-240 + j * 70, 120); c.lineWidth = 4; c.strokeStyle = '#9fbaf0'; c.stroke(); }
    // 眼睛（噴水時閉眼）
    c.lineWidth = 7; c.strokeStyle = '#141414'; c.lineCap = 'round';
    if (blow > 0.3) { c.beginPath(); c.arc(-210, -30, 22, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
    else { c.beginPath(); c.arc(-210, -40, 24, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill(); c.beginPath(); c.arc(-202, -48, 8, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); }
    ellipse(c, -250, 10, 30, 14); c.fillStyle = 'rgba(255,150,180,.8)'; c.fill();
    c.beginPath(); c.arc(-330, 10, 40 + inhale * 10, 0.1 * Math.PI, 0.55 * Math.PI); c.stroke();
    c.beginPath(); c.ellipse(-40, -192, 26, 8, 0, 0, Math.PI * 2); c.fillStyle = '#23408a'; c.fill();
    c.restore();
    sea(700, 14, '#1f76c0', 1.5); sea(770, 12, '#155c9c', 3);
    // 噴水柱與號碼球
    const bx = 740, by = 458 + bob;
    nums.forEach((n, i) => {
      const e = sp[i], col = PALETTE[(i * 2 + 3) % PALETTE.length];
      const s = seg(t, e - 0.6, e), fall = seg(t, e, e + 0.9), fade = seg(t, e + 0.2, e + 1.0);
      const top = lerp(by, 300, outCubic(s));
      if (s > 0 && fade < 1) {
        c.save(); c.globalAlpha = 1 - fade;
        c.beginPath(); c.moveTo(bx - 20, by); c.quadraticCurveTo(bx - 40, (by + top) / 2, bx - 26, top); c.lineTo(bx + 26, top); c.quadraticCurveTo(bx + 40, (by + top) / 2, bx + 20, by); c.closePath(); ink(c, 'rgba(210,240,255,.9)', 4, '#5ab0e8');
        for (let j = 0; j < 14; j++) { const a = -Math.PI / 2 + (j / 13 - 0.5) * 2.6, r = 60 + fade * 160; c.beginPath(); c.arc(bx + Math.cos(a) * r, top + 20 + Math.sin(a) * r * 0.6 + fade * fade * 200, 12 - fade * 6, 0, Math.PI * 2); c.fillStyle = '#d2f0ff'; c.fill(); }
        c.restore();
      }
      if (s <= 0) return;
      const [tx, ty] = slot(i);
      const x = fall > 0 ? lerp(bx, tx, outCubic(fall)) : bx, y = fall > 0 ? lerp(top - 90, ty, fall) - Math.sin(fall * Math.PI) * 70 : top - 90;
      const r = k <= 3 ? 100 : 78;
      ball(c, x, y, r * (0.6 + 0.4 * outBack(s)), n, col);
    });
    // 跳出水面的小魚
    for (let j = 0; j < 3; j++) { const u = ((t * 0.5 + j / 3) % 1); if (u < 0.3) { const p = u / 0.3, x = 200 + j * 560 + p * 140, y = 760 - Math.sin(p * Math.PI) * 120; c.save(); c.translate(x, y); c.rotate(-0.8 + p * 1.6); ellipse(c, 0, 0, 30, 16); ink(c, '#ff9b3d', 4); poly(c, [[-26, 0], [-48, -14], [-48, 14]]); ink(c, '#ff9b3d', 4); c.restore(); } }
    if (t > last + 1.2) { const p = seg(t, last + 1.2, last + 1.6); burst(c, 420, 400, 150 * outBack(p), 110 * outBack(p), 12, '#fff', 0, 6); txt(c, '噗～舒服！', 420, 400, 44 * outBack(p), { fill: '#1f76c0' }); }
  }
};
function cloud(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.arc(-70, 10, 50, 0, Math.PI * 2); c.arc(0, -10, 65, 0, Math.PI * 2); c.arc(75, 10, 50, 0, Math.PI * 2); c.rect(-70, 10, 145, 50);
  c.fillStyle = '#fff'; c.fill();
  c.restore();
}

/* ======================================================================
   恐龍蛋孵化：火山冒煙的叢林，蛋一顆顆搖晃、裂開，小恐龍探頭「嗷！」頭上冒出號碼；最後恐龍媽媽「咚！」踩進來
   ====================================================================== */
export const dinoegg = {
  name: '恐龍蛋孵化', icon: '🦖', ready: true,
  hatch: k => (k === 1 ? [4.8] : spread(k, 3.2, 9.6)),
  dur(k) { return this.hatch(k)[k - 1] + TAIL + 0.3; },
  cues(k) {
    const q = [];
    this.hatch(k).forEach(e => q.push([e - 1.3, 'rattle'], [e - 0.8, 'crack'], [e - 0.35, 'crack'], [e, 'pop'], [e + 0.08, 'boing'], [e + 0.12, 'reveal']));
    const L = this.hatch(k)[k - 1];
    return q.concat([[L + 1.0, 'stomp'], [L + 1.45, 'stomp'], [L + 1.7, 'fanfare']]);
  },
  draw(c, t, nums) {
    const k = nums.length, ht = this.hatch(k), last = ht[k - 1];
    const stomp = Math.max(bell(seg(t, last + 1.0, last + 1.25)), bell(seg(t, last + 1.45, last + 1.7)));
    c.save(); c.translate(0, stomp * 14);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffb36b'); g.addColorStop(0.6, '#ffd9a0'); g.addColorStop(1, '#ffe8bf'); c.fillStyle = g; c.fillRect(0, -20, W, H + 40);
    // 火山與煙
    poly(c, [[900, 520], [1150, 180], [1260, 180], [1520, 520]]); ink(c, '#7a4a3a', 0);
    poly(c, [[1150, 180], [1260, 180], [1240, 240], [1170, 240]]); ink(c, '#ff5a1f', 0);
    for (let i = 0; i < 5; i++) { const u = (t * 0.22 + i / 5) % 1; puff(c, 1205 + Math.sin(u * 6 + i) * 40, 160 - u * 200, 30 + u * 60, '#6b5a5a', 0.6 * (1 - u)); }
    // 叢林
    c.fillStyle = '#4f9a3c'; c.fillRect(0, 520, W, 400);
    for (let i = 0; i < 9; i++) { const x = i * 200 - 30 + hashN(i, 1) * 60; c.fillStyle = '#7a4f2a'; c.fillRect(x - 10, 360, 20, 180); for (let j = 0; j < 5; j++) { c.save(); c.translate(x, 360); c.rotate(-1.2 + j * 0.6 + Math.sin(t + i) * 0.05); ellipse(c, 70, 0, 80, 22); c.fillStyle = '#2f7a2a'; c.fill(); c.restore(); } }
    c.fillStyle = '#3c8a30'; c.fillRect(0, 600, W, 300);
    const sc = k <= 2 ? 1.25 : k === 3 ? 1.12 : 0.82;
    nums.forEach((n, i) => {
      const e = ht[i], x = rowX(i, k, 800, 1360, 280), y = 690, col = PALETTE[(i * 3 + 4) % PALETTE.length];
      const wob = seg(t, e - 1.4, e), ang = Math.sin(t * 24) * 0.14 * wob * (t < e ? 1 : 0);
      // 鳥巢
      ellipse(c, x, y + 105 * sc, 140 * sc, 40 * sc); ink(c, '#a7763b', 5, '#5a3a10');
      c.save(); c.translate(x, y + 100 * sc); c.rotate(ang); c.scale(sc, sc);
      const rx = 92, ry = 122;
      if (t < e) {
        ellipse(c, 0, -ry, rx, ry); ink(c, '#fff4d6', 6);
        for (let s2 = 0; s2 < 6; s2++) { ellipse(c, Math.cos(s2 * 2.1) * 50, -ry + Math.sin(s2 * 1.7) * 80, 14, 10); c.fillStyle = col; c.fill(); }
        // 裂痕
        const cr = seg(t, e - 0.85, e);
        if (cr > 0) { c.beginPath(); const pts = [[-rx, -ry], [-50, -ry - 22], [-20, -ry + 12], [10, -ry - 20], [40, -ry + 10], [70, -ry - 18], [rx, -ry]]; const m = Math.ceil(cr * (pts.length - 1)); c.moveTo(pts[0][0], pts[0][1]); for (let p = 1; p <= m; p++) c.lineTo(pts[p][0], pts[p][1]); c.lineWidth = 5; c.strokeStyle = '#141414'; c.stroke(); }
      } else {
        // 下半蛋殼＋小恐龍
        const pop = outBack(seg(t, e, e + 0.45)), bob2 = Math.sin(t * 5 + i) * 4;
        c.save(); c.translate(0, -ry - 40 * pop + bob2);
        ellipse(c, 0, -20, 64, 56); ink(c, col, 6);
        c.beginPath(); c.arc(-24, -36, 13, 0, Math.PI * 2); c.arc(24, -36, 13, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#141414'; c.stroke();
        c.beginPath(); c.arc(-21, -34, 6, 0, Math.PI * 2); c.arc(27, -34, 6, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
        const roar = bell(seg(t, e + 0.05, e + 0.9));
        ellipse(c, 0, 4, 30, 8 + roar * 16); ink(c, '#7a1020', 4);
        poly(c, [[-14, -4], [-8, 6], [-2, -4]]); ink(c, '#fff', 0); poly(c, [[2, -4], [8, 6], [14, -4]]); ink(c, '#fff', 0);
        [-40, -14, 14, 40].forEach(sx => { poly(c, [[sx - 10, -70], [sx, -92], [sx + 10, -70]]); ink(c, shade(col, -0.25), 3); });
        c.restore();
        c.beginPath(); c.ellipse(0, -ry, rx, ry, 0, 0, Math.PI); c.lineTo(rx, -ry); for (let z = 0; z <= 8; z++) c.lineTo(rx - z * rx / 4, -ry + (z % 2 ? -24 : 0)); c.closePath(); ink(c, '#fff4d6', 6);
        // 飛走的上蓋
        const fly = seg(t, e, e + 0.9);
        if (fly < 1) { c.save(); c.translate(60 * fly * 4, -ry - 60 - Math.sin(fly * Math.PI) * 200); c.rotate(fly * 6); c.beginPath(); c.ellipse(0, 0, rx * 0.9, ry * 0.7, 0, Math.PI, 0); c.closePath(); ink(c, '#fff4d6', 5); c.restore(); }
      }
      c.restore();
      if (t >= e) {
        const p = seg(t, e + 0.1, e + 0.5), hy = y + 100 * sc - (122 + 40 + 120) * sc;
        if (p < 1 && p > 0) txt(c, '嗷！', x + 90 * sc, hy + 70, 50 * outBack(p), { fill: '#fff', stroke: '#141414', lw: 8, rot: 0.2 });
        tag(c, x, hy - 95 * sc, 84 * sc, n, seg(t, e + 0.1, e + 0.55), '#ffe600');
      }
    });
    c.restore();
    // 恐龍媽媽從右邊探頭
    if (t > last + 0.9) {
      const p = outCubic(seg(t, last + 0.9, last + 1.6));
      c.save(); c.translate(W + 220 - p * 430, 360);
      ellipse(c, 0, 0, 230, 150); ink(c, '#3fae5a', 8);
      c.beginPath(); c.arc(-90, -50, 30, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#141414'; c.stroke();
      c.beginPath(); c.arc(-98, -46, 14, 0, Math.PI * 2); c.fillStyle = '#141414'; c.fill();
      c.beginPath(); c.arc(-140, 40, 70, 0.1 * Math.PI, 0.6 * Math.PI); c.lineWidth = 7; c.stroke();
      c.restore();
      const h = seg(t, last + 1.6, last + 2.2); for (let j = 0; j < 4; j++) { const u = (h + j * 0.25) % 1; if (h > 0) { c.save(); c.globalAlpha = 1 - u; c.translate(1250 - j * 40, 230 - u * 120); c.scale(1.4, 1.4); c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-14, -8, -6, -18, 0, -8); c.bezierCurveTo(6, -18, 14, -8, 0, 6); ink(c, '#ff4d6d', 0); c.restore(); } }
      txt(c, '咚！', 1180, 600, 90 * stomp, { fill: '#ffe600', stroke: '#141414', lw: 12 });
    }
  }
};
