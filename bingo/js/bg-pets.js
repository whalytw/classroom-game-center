/* 賓果連線 — 等待小動畫：自己答完、等其他同學時，可愛動物在畫面下方跑來跑去
   全螢幕透明畫布（不擋點擊）；點到動物牠會跳一下、冒愛心。set(true/false) 開關，會淡入淡出。 */
import { sfx } from './bg-audio.js?v=bg16';

const KINDS = ['🐕', '🐈', '🐇', '🐖', '🐥', '🐢', '🦔', '🐿️', '🐓', '🦆', '🐁', '🐑', '🐄', '🐘', '🦊', '🐼'];
const SAYS = ['等等大家～', '你答得真快！', '加油加油！', '好想快點開獎', '我猜會開 7 號', '肚子餓了…', '跑步好好玩', '來追我呀！', '今天手氣不錯喔', '深呼吸～', '大家快好了吧？', '嘿咻嘿咻'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

export class WaitPets {
  constructor(parent = document.body) {
    const c = this.canvas = document.createElement('canvas');
    c.className = 'bg-pets';
    parent.appendChild(c);
    this.ctx = c.getContext('2d');
    this.on = false; this.alpha = 0; this.raf = 0; this.pets = []; this.puffs = []; this.hearts = []; this.ball = null; this.say = null;
    this.last = 0;
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', e => this.tap(e.clientX, e.clientY), { capture: true });
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = innerWidth; this.h = innerHeight; this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
    this.size = Math.max(36, Math.min(72, this.h * 0.11));
  }
  set(on) {
    if (on === this.on) return;
    this.on = on;
    if (on) {
      this.resize();
      if (!this.pets.length || this.alpha <= 0.01) this.spawn();
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.loop(t)); }
    }
  }
  spawn() {
    const kinds = KINDS.slice().sort(() => Math.random() - 0.5).slice(0, 5);
    // 三條跑道：越下面越大（近）
    this.pets = kinds.map((k, i) => {
      const lane = i % 3, dir = Math.random() < 0.5 ? -1 : 1;
      return { k, lane, x: dir > 0 ? -rnd(40, 400) : this.w + rnd(40, 400), vx: dir * rnd(60, 130), speed: rnd(70, 140), ph: rnd(0, 6), hop: 0, hv: 0, rest: 0, mood: '', moodT: 0, chase: null, flip: dir > 0 };
    });
    this.pets.forEach((p, i) => { if (i && Math.random() < 0.4) p.chase = this.pets[i - 1]; });
    this.ball = { x: this.w * rnd(0.3, 0.7), vx: 0, y: 0, vy: 0, spin: 0 };
    this.puffs = []; this.hearts = []; this.say = null; this.sayT = 2.5;
  }
  laneY(l) { return this.h - this.size * (0.35 + (2 - l) * 0.55); }
  scaleOf(l) { return 0.78 + l * 0.14; }
  tap(x, y) {
    if (!this.on || this.alpha < 0.5) return;
    for (const p of this.pets) {
      const s = this.size * this.scaleOf(p.lane), py = this.laneY(p.lane) + p.hop;
      if (Math.abs(x - p.x) < s * 0.6 && y > py - s * 1.1 && y < py + s * 0.2) {
        if (p.hop === 0) { p.hv = -this.size * 9; sfx('boing'); }
        for (let i = 0; i < 3; i++) this.hearts.push({ x: p.x + rnd(-10, 10), y: py - s, vy: rnd(-70, -40), vx: rnd(-25, 25), t: 0, k: pick(['❤️', '💖', '✨']) });
        p.mood = pick(['♪', '💕', '😆']); p.moodT = 1.6;
        return;
      }
    }
  }
  loop(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    this.alpha += (this.on ? 1 : -1) * dt * 2.2;
    this.alpha = Math.max(0, Math.min(1, this.alpha));
    if (!this.on && this.alpha <= 0) { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.raf = 0; return; }
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(tt => this.loop(tt));
  }
  update(dt) {
    const W = this.w, S = this.size, B = this.ball;
    for (const p of this.pets) {
      // 跳躍
      if (p.hop < 0 || p.hv) { p.hv += S * 30 * dt; p.hop += p.hv * dt; if (p.hop >= 0) { p.hop = 0; p.hv = 0; } }
      if (p.moodT > 0) p.moodT -= dt;
      if (p.rest > 0) { p.rest -= dt; if (p.rest <= 0) { p.mood = ''; p.vx = (Math.random() < 0.5 ? -1 : 1) * p.speed; } continue; }
      // 追著前一隻跑
      if (p.chase) { const d = p.chase.x - p.x; if (Math.abs(d) > S * 1.2) p.vx += Math.sign(d) * p.speed * 2 * dt; p.vx = Math.max(-p.speed * 1.3, Math.min(p.speed * 1.3, p.vx)); }
      p.x += p.vx * dt; p.ph += dt * (6 + Math.abs(p.vx) / 25);
      if (Math.abs(p.vx) > 5) p.flip = p.vx > 0;
      // 跑出畫面就掉頭
      if (p.x < -S * 1.5 && p.vx < 0) p.vx = p.speed;
      if (p.x > W + S * 1.5 && p.vx > 0) p.vx = -p.speed;
      // 偶爾停下來休息、跳一下、說話
      if (Math.random() < dt * 0.12) { p.rest = rnd(1.2, 2.6); p.vx = 0; p.mood = pick(['💤', '♪', '❓', '💦', '✨']); p.moodT = p.rest; }
      else if (Math.random() < dt * 0.25 && p.hop === 0) { p.hv = -S * rnd(6, 9); }
      if (Math.random() < dt * 0.5) this.puffs.push({ x: p.x - Math.sign(p.vx) * S * 0.35, y: this.laneY(p.lane), r: S * 0.12, t: 0 });
      // 踢球
      if (p.lane === 2 && Math.abs(p.x - B.x) < S * 0.5 && B.y === 0 && Math.abs(p.vx) > 20) { B.vx = p.vx * 2.2; B.vy = -S * rnd(5, 9); sfx('pop'); }
    }
    // 球：滾動、彈跳、摩擦
    B.vy += S * 28 * dt; B.y += B.vy * dt; if (B.y >= 0) { B.y = 0; B.vy = Math.abs(B.vy) > S * 2 ? -Math.abs(B.vy) * 0.45 : 0; }
    B.x += B.vx * dt; B.vx *= Math.pow(0.55, dt); B.spin += B.vx * dt / (S * 0.25);
    if (B.x < S * 0.3) { B.x = S * 0.3; B.vx = Math.abs(B.vx); } if (B.x > W - S * 0.3) { B.x = W - S * 0.3; B.vx = -Math.abs(B.vx); }
    this.puffs = this.puffs.filter(f => (f.t += dt) < 0.6);
    this.hearts = this.hearts.filter(h => { h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; return h.t < 1.4; });
    // 對話泡泡：輪流有一隻說話
    this.sayT -= dt;
    if (this.sayT <= 0) {
      if (this.say) { this.say = null; this.sayT = rnd(2, 4); }
      else { const p = pick(this.pets); this.say = { p, text: pick(SAYS) }; this.sayT = 2.6; }
    }
  }
  draw() {
    const c = this.ctx, S = this.size;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    c.globalAlpha = this.alpha;
    // 地面：淡淡的草地
    const g = c.createLinearGradient(0, this.h - S * 1.9, 0, this.h);
    g.addColorStop(0, 'rgba(60,160,90,0)'); g.addColorStop(1, 'rgba(60,160,90,.28)');
    c.fillStyle = g; c.fillRect(0, this.h - S * 1.9, this.w, S * 1.9);
    for (const f of this.puffs) { c.fillStyle = `rgba(255,255,255,${0.35 * (1 - f.t / 0.6)})`; c.beginPath(); c.arc(f.x, f.y - f.t * 10, f.r * (1 + f.t * 2), 0, 7); c.fill(); }
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    // 球（在最前面那條跑道）
    const B = this.ball, by = this.laneY(2) + B.y, br = S * 0.22;
    c.fillStyle = '#000';   // 彩色 emoji 會套用填色的透明度，要用不透明的顏色
    c.save(); c.translate(B.x, by - br); c.rotate(B.spin); c.font = `${br * 2}px sans-serif`; c.textBaseline = 'middle'; c.fillText('⚽', 0, 0); c.restore();
    // 動物：遠的先畫
    const list = this.pets.slice().sort((a, b) => a.lane - b.lane);
    for (const p of list) {
      const s = S * this.scaleOf(p.lane), y = this.laneY(p.lane) + p.hop;
      const run = p.rest > 0 ? 0 : Math.abs(Math.sin(p.ph)), bob = -run * s * 0.12, sq = p.hop ? 1.08 : 1 - run * 0.05;
      // 影子
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(p.x, this.laneY(p.lane) + 2, s * 0.38 * (1 + p.hop / (S * 4)), s * 0.08, 0, 0, 7); c.fill();
      c.fillStyle = '#000';
      c.save(); c.translate(p.x, y + bob);
      c.rotate((p.flip ? 1 : -1) * Math.sin(p.ph) * 0.08 * (p.rest > 0 ? 0 : 1));
      c.scale((p.flip ? -1 : 1) / sq, sq);
      c.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      c.fillText(p.k, 0, 0);
      c.restore();
      if (p.mood && p.moodT > 0) { c.font = `${s * 0.42}px sans-serif`; c.fillText(p.mood, p.x + s * 0.35, y - s * 0.95 - Math.sin(performance.now() / 300) * 3); }
    }
    for (const h of this.hearts) { c.globalAlpha = this.alpha * (1 - h.t / 1.4); c.font = `${S * 0.4}px sans-serif`; c.fillText(h.k, h.x, h.y); }
    c.globalAlpha = this.alpha;
    // 對話泡泡
    if (this.say) {
      const p = this.say.p, s = S * this.scaleOf(p.lane), x = Math.max(80, Math.min(this.w - 80, p.x)), y = this.laneY(p.lane) + p.hop - s * 1.15;
      c.font = `900 ${Math.max(14, S * 0.3)}px "Microsoft JhengHei","Noto Sans TC",sans-serif`;
      const tw = c.measureText(this.say.text).width + 20, th = S * 0.5;
      c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#2a3f62'; c.lineWidth = 2;
      c.beginPath(); c.roundRect(x - tw / 2, y - th, tw, th, th / 2); c.fill(); c.stroke();
      const tx = Math.max(x - tw / 2 + 12, Math.min(x + tw / 2 - 12, p.x));
      c.beginPath(); c.moveTo(tx - 6, y - 1); c.lineTo(tx, y + 8); c.lineTo(tx + 6, y - 1); c.fill();
      c.fillStyle = '#1d2b45'; c.textBaseline = 'middle'; c.fillText(this.say.text, x, y - th / 2);
    }
    c.globalAlpha = 1;
  }
}
