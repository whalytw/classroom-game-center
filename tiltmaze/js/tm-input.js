/* 滾球迷宮 — 操控：優先用傾斜；讀不到感測器時改用畫面上的搖桿；電腦可用方向鍵。 */
import { Tilt, FIXES } from './tm-tilt.js?v=tm18';
export class Input {
  constructor(stick) {
    this.tilt = new Tilt(); this.stick = stick; this.s = { x: 0, y: 0 }; this.keys = new Set(); this.forced = false; this.left = false; this.flip = this.flipV = false; this.used = false;   // left：搖桿放在畫面左邊；flip、flipV：左右、上下傾斜對調；used：這一局用過搖桿
    try { this.flip = localStorage.getItem('cgcTilt.flip') === '1'; this.flipV = localStorage.getItem('cgcTilt.flipV') === '1'; } catch { /* 略過 */ }
    try { const f = FIXES.find(q => q.id === localStorage.getItem('cgcTilt.fix')); if (f) this.tilt.fix = f.m; } catch { /* 略過 */ }   // 檢測頁量到方向相反時記下的修正
    const knob = stick.firstElementChild, move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } this.s = { x, y: -y }; this.used = true; knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`; };
    const end = () => { this.s = { x: 0, y: 0 }; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); move(e); }); stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) move(e); });
    for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, end);
    addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { this.keys.add(e.key); e.preventDefault(); } }); addEventListener('keyup', e => this.keys.delete(e.key)); addEventListener('blur', () => this.keys.clear());
  }
  start() { return this.tilt.start(); }
  get live() { return !!this.tilt.raw; }
  get useStick() { return this.forced || !this.live; }
  zero() { this.tilt.calibrate(); }
  sync() { this.stick.classList.toggle('hidden', !this.useStick); this.stick.classList.toggle('left', this.left); }
  read() {
    const k = a => this.keys.has('Arrow' + a) ? 1 : 0, kx = k('Right') - k('Left'), ky = k('Up') - k('Down');
    if (kx || ky) return { x: kx * .16, y: ky * .16 };
    if (this.useStick) return { x: this.s.x * .2, y: this.s.y * .2 };
    const v = this.tilt.read(); return { x: this.flip ? -v.x : v.x, y: this.flipV ? v.y : -v.y };
  }
}
