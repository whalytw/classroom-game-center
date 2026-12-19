/* 賓果連線 — 遊戲結束的頒獎典禮（大螢幕與平板同步播放）
   流程：畫面變暗＋「頒獎典禮」片名 → 頒獎台升起 → 第 3、2、1 名依序揭曉（每次都有煙火）→
         彩帶雨＋滿天煙火 → 其餘有名次的同學一起登場 → 淡出（大螢幕接排行榜）。
   時間全部由 startAt（伺服器時間）算出，中途加入的平板會從對應的地方接著播。 */
import { sfx, music, stopMusic } from './bg-audio.js?v=bg6';

const rnd = (a, b) => a + Math.random() * (b - a);
const MEDAL = ['🥇', '🥈', '🥉'];
const HUES = [48, 0, 200, 130, 280, 320, 25, 170];

/* gameState.st（{uid: {s 座號, r 名次, f 完成輪, p 答題分, l 連線}}）→ 頒獎名單 */
export function awardList(st) {
  const all = Object.entries(st || {}).map(([uid, e]) => ({ uid, seat: Number(e?.s) || 0, rank: Number(e?.r) || 0, fin: Number(e?.f) || 0, pts: Number(e?.p) || 0, lines: Number(e?.l) || 0 })).filter(e => e.seat);
  const ranked = all.filter(e => e.rank > 0).sort((a, b) => a.rank - b.rank || a.seat - b.seat);
  if (ranked.length) return { mode: 'rank', list: ranked };
  const top = all.filter(e => e.lines > 0).sort((a, b) => b.lines - a.lines || b.pts - a.pts || a.seat - b.seat).slice(0, 3);
  return { mode: top.length ? 'lines' : 'none', list: top };
}
/* 時間表（秒）：reveal＝每位頒獎台得主揭曉的時間（第 3 名先），fin＝全體慶祝，more＝其餘名次登場，dur＝總長 */
export function awardPlan(n, mode) {
  if (mode === 'none' || !n) return { reveal: [], fin: 3.2, more: 99, dur: 7 };
  const P = Math.min(3, n), reveal = [4.0, 5.8, 7.8].slice(0, P);   // reveal[0] 是頒獎台最低名次（第 P 名）
  const fin = reveal[P - 1] + 0.7, more = n > 3 ? fin + 1.6 : 99;
  const dur = (n > 3 ? more + 4.2 + Math.min(20, n - 3) * 0.1 : fin + 5.2);
  return { reveal, fin, more, dur };
}

export class AwardShow {
  constructor(parent = document.body) {
    const el = this.el = document.createElement('div');
    el.className = 'bg-award hidden';
    el.innerHTML = `<div class="aw-rays"></div><canvas class="aw-fw"></canvas>
      <div class="aw-title"><small>GAME OVER</small><b>頒獎典禮</b></div>
      <div class="aw-stage"></div>
      <div class="aw-more"><h3>🎊 恭喜以上同學 🎊</h3><div class="aw-chips"></div></div>
      <div class="aw-none"><b>遊戲結束</b><span>這一局還沒有人完成連線，下一局加油！</span></div>
      <canvas class="aw-cf"></canvas>`;
    parent.appendChild(el);
    this.fw = el.querySelector('.aw-fw'); this.cf = el.querySelector('.aw-cf');
    this.cur = null; this.raf = 0; this.parts = []; this.rockets = []; this.conf = [];
    window.addEventListener('resize', () => this.resize());
  }
  get playing() { return !!this.cur; }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = innerWidth; this.h = innerHeight; this.dpr = dpr;
    for (const c of [this.fw, this.cf]) { c.width = Math.round(this.w * dpr); c.height = Math.round(this.h * dpr); }
    this.k = Math.min(this.w, this.h) / 700;   // 煙火大小隨螢幕縮放
  }
  /* key：同一局只播一次；data：awardList() 的結果；me：自己的 uid（平板用，會標「就是你！」） */
  play({ key, data, startAt, now, me = '', onEnd }) {
    if (this.cur && this.cur.key === key) return;
    this.stop(true);
    const { mode, list } = data, plan = awardPlan(list.length, mode);
    const S = this.cur = { key, mode, list, plan, startAt, now, onEnd, ci: 0, revealed: -1, fin: false, music: false, nextRocket: 0, last: performance.now() };
    // 頒獎台：左 2、中 1、右 3（只有一兩位時就少擺幾座）
    const P = Math.min(3, list.length), order = [1, 0, 2].filter(i => i < P);
    const who = e => `${e.uid === me ? '<em>就是你！</em>' : ''}<i>${mode === 'rank' ? (MEDAL[e.rank - 1] || '🏅') : MEDAL[list.indexOf(e)]}</i><b>${e.seat}<small>號</small></b><span>${mode === 'rank' ? `第 ${e.fin} 輪完成｜答題 ${e.pts} 分` : `${e.lines} 條連線｜答題 ${e.pts} 分`}</span>`;
    this.el.querySelector('.aw-stage').innerHTML = order.map(i => {
      const e = list[i], place = mode === 'rank' ? e.rank : i + 1;
      return `<div class="aw-col p${i + 1}${e.uid === me ? ' me' : ''}" data-i="${i}"><div class="aw-card">${who(e)}</div><div class="aw-block"><span>${place}</span><small>${mode === 'rank' ? `第 ${place} 名` : '連線最多'}</small></div></div>`;
    }).join('');
    const more = list.slice(3, 43);
    this.el.querySelector('.aw-chips').innerHTML = more.map((e, j) => `<span class="${e.uid === me ? 'me' : ''}" style="--j:${j}"><i>第 ${e.rank} 名</i><b>${e.seat}</b>號</span>`).join('') + (list.length > 43 ? `<span style="--j:40">…還有 ${list.length - 43} 位</span>` : '');
    this.el.querySelector('.aw-title b').textContent = mode === 'none' ? '遊戲結束' : '頒獎典禮';
    // 音效時間表
    const cues = [[0.15, 'whoosh'], [0.45, 'drumroll'], [1.3, 'stinger'], [2.6, 'whoosh']];
    plan.reveal.forEach((t, i) => { cues.push([t - 1.25, 'drumroll'], [t, i === plan.reveal.length - 1 ? 'stinger' : 'reveal'], [t + 0.15, 'fwork']); });
    if (mode !== 'none') cues.push([plan.fin, 'fanfare'], [plan.fin + 0.3, 'cheer'], [plan.fin + 1.6, 'cheer']);
    if (plan.more < 99) cues.push([plan.more, 'sparkle'], [plan.more + 0.4, 'clap']);
    S.cues = cues.sort((a, b) => a[0] - b[0]);
    this.parts = []; this.rockets = []; this.conf = [];
    this.resize();
    this.el.className = 'bg-award ' + mode;
    cancelAnimationFrame(this.raf);
    const loop = () => { if (!this.cur) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(quiet) {
    cancelAnimationFrame(this.raf);
    const was = this.cur; this.cur = null;
    if (was && was.music && !quiet) stopMusic();
    this.el.classList.add('hidden');
  }
  frame() {
    const S = this.cur, t = (S.now() - S.startAt) / 1000, P = S.plan, pn = performance.now(), dt = Math.min(0.05, (pn - S.last) / 1000);
    S.last = pn;
    if (t < 0) { this.el.classList.add('hidden'); return; }
    this.el.classList.remove('hidden');
    const cl = this.el.classList;
    cl.toggle('on', t > 0.05);
    cl.toggle('rise', t > 2.6);
    cl.toggle('fin', t > P.fin);
    cl.toggle('more', t > P.more);
    cl.toggle('out', t > P.dur - 0.6);
    // 揭曉：第 P 名 → 第 1 名
    const cols = this.el.querySelectorAll('.aw-col'), n = Math.min(3, S.list.length);
    P.reveal.forEach((rt, j) => {
      const i = n - 1 - j, col = [...cols].find(c => Number(c.dataset.i) === i);
      if (!col) return;
      const on = t >= rt;
      col.classList.toggle('show', on);
      if (on && S.revealed < j) {
        S.revealed = j;
        if (t - rt < 1) { const r = col.querySelector('.aw-card').getBoundingClientRect(); for (let q = 0; q < (i === 0 ? 4 : 2); q++) this.burst(r.left + r.width / 2 + rnd(-r.width, r.width) * 0.6, r.top + rnd(-60, 20) * this.k, HUES[(q + i * 3) % HUES.length], i === 0 ? 1.25 : 1); if (i === 0) this.cannons(); }
      }
    });
    if (t > P.fin && !S.fin) { S.fin = true; if (t - P.fin < 2) this.rain(220); }
    // 慶祝期間：一直放煙火
    if (S.mode !== 'none' && t > P.fin && t < P.dur - 1.2 && t > S.nextRocket) { S.nextRocket = t + rnd(0.25, 0.6); this.rocket(); }
    if (S.mode === 'none' && t > 2.8 && t < P.dur - 1.5 && t > S.nextRocket) { S.nextRocket = t + rnd(0.8, 1.3); this.rocket(); }
    // 配樂（揭曉時間當作重拍）
    if (!S.music && t < P.dur - 2 && S.mode !== 'none') { S.music = true; music('epic', P.reveal[P.reveal.length - 1] + 1.5, P.reveal, t, 1); }
    while (S.ci < S.cues.length && S.cues[S.ci][0] <= t) { const c = S.cues[S.ci++]; if (t - c[0] < 0.3) sfx(c[1]); }
    this.sim(dt); this.draw();
    if (t >= P.dur) { const f = S.onEnd; this.stop(true); if (f) f(); }
  }
  /* ---------- 煙火與彩帶 ---------- */
  burst(x, y, hue, big = 1) {
    const n = Math.round(70 * big), sp = 260 * this.k * big;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05), v = sp * rnd(0.55, 1);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(1.1, 1.8), t: 0, h: hue + rnd(-12, 12), s: rnd(1.6, 2.8) * this.k + 0.6, tw: Math.random() < 0.3 });
    }
    // 中心閃光
    this.parts.push({ x, y, vx: 0, vy: 0, life: 0.25, t: 0, h: hue, s: 26 * this.k * big, flash: true });
  }
  rocket() {
    const x = rnd(0.12, 0.88) * this.w;
    this.rockets.push({ x, y: this.h + 10, vx: rnd(-40, 40) * this.k, vy: -rnd(620, 820) * this.k, ty: rnd(0.12, 0.42) * this.h, h: HUES[Math.floor(Math.random() * HUES.length)] });
  }
  cannons() {   // 第一名揭曉：兩側彩帶砲
    for (const side of [0, 1]) for (let i = 0; i < 70; i++) {
      const a = side ? rnd(-2.2, -1.6) : rnd(-1.55, -0.95), v = rnd(500, 1000) * this.k;
      this.conf.push(this.piece(side ? this.w + 10 : -10, this.h * 0.85, Math.cos(a) * v, Math.sin(a) * v));
    }
  }
  rain(n) { for (let i = 0; i < n; i++) this.conf.push(this.piece(rnd(0, this.w), rnd(-this.h * 0.6, -10), rnd(-30, 30), rnd(40, 140))); }
  piece(x, y, vx, vy) { return { x, y, vx, vy, r: rnd(0, 6), vr: rnd(-8, 8), w: rnd(7, 13) * this.k + 3, hgt: rnd(4, 8) * this.k + 2, c: `hsl(${HUES[Math.floor(Math.random() * HUES.length)]},90%,${rnd(55, 70)}%)`, ph: rnd(0, 6) }; }
  sim(dt) {
    const g = 160 * this.k;
    this.rockets = this.rockets.filter(r => {
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += g * 0.5 * dt;
      this.parts.push({ x: r.x, y: r.y, vx: rnd(-20, 20), vy: rnd(10, 60), life: 0.45, t: 0, h: 40, s: 1.6 * this.k + 0.6 });
      if (r.y <= r.ty || r.vy >= 0) { this.burst(r.x, r.y, r.h, rnd(0.8, 1.15)); if (Math.random() < 0.5) sfx('fwork'); return false; }
      return true;
    });
    const drag = Math.pow(0.28, dt);
    this.parts = this.parts.filter(p => { p.t += dt; p.vx *= drag; p.vy = p.vy * drag + g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < p.life; });
    const cdrag = Math.pow(0.45, dt);
    this.conf = this.conf.filter(c => { c.vx *= cdrag; c.vy = c.vy * cdrag + 260 * this.k * dt; c.vy = Math.min(c.vy, 150 * this.k + 40); c.ph += dt * 6; c.x += (c.vx + Math.sin(c.ph) * 30) * dt; c.y += c.vy * dt; c.r += c.vr * dt; return c.y < this.h + 30; });
    if (this.parts.length > 2600) this.parts.splice(0, this.parts.length - 2600);
  }
  draw() {
    const d = this.dpr;
    let c = this.fw.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    // 拖尾：每格把舊的畫面擦淡一點
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(0, 0, this.w, this.h);
    c.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      const k = 1 - p.t / p.life;
      if (p.flash) { const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3); gr.addColorStop(0, `hsla(${p.h},100%,90%,${k})`); gr.addColorStop(1, `hsla(${p.h},100%,60%,0)`); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, p.s * 3, 0, 7); c.fill(); continue; }
      const a = p.tw ? k * (0.5 + 0.5 * Math.sin(p.t * 40)) : k;
      c.fillStyle = `hsla(${p.h},100%,${60 + 30 * k}%,${a})`;
      c.beginPath(); c.arc(p.x, p.y, p.s * (0.5 + 0.5 * k), 0, 7); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    c = this.cf.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    for (const p of this.conf) {
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, Math.abs(Math.cos(p.ph)) * 0.8 + 0.2);
      c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.hgt / 2, p.w, p.hgt); c.restore();
    }
  }
}
