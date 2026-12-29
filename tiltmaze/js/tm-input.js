/* 滾球迷宮 — 操控：優先用傾斜；讀不到感測器時改用畫面上的搖桿；電腦可用方向鍵。 */
import { Tilt, FIXES } from './tm-tilt.js?v=tm20';
export class Input {
  constructor(stick) {
    this.tilt = new Tilt(); this.stick = stick; this.s = { x: 0, y: 0 }; this.keys = new Set(); this.forced = false; this.left = false; this.flip = this.flipV = false; this.used = false; this.mode = true; this.picked = false;   // mode：現在用搖桿（畫面上看得到搖桿就一定是 true）；picked：學生已經推過搖桿；left：搖桿放在畫面左邊；flip、flipV：左右、上下傾斜對調；used：這一局用過搖桿
    try { this.flip = localStorage.getItem('cgcTilt.flip') === '1'; this.flipV = localStorage.getItem('cgcTilt.flipV') === '1'; } catch { /* 略過 */ }
    try { const f = FIXES.find(q => q.id === localStorage.getItem('cgcTilt.fix')); if (f) this.tilt.fix = f.m; } catch { /* 略過 */ }   // 檢測頁量到方向相反時記下的修正
    /* 搖桿只認一根手指：手掌或另一根手指碰到、放開，都不影響正在操作的那根；它放開後若還有別的手指按在搖桿上，就換那根接手。
       移動和放開在整個視窗上聽，手指滑出圓圈、畫面切換全螢幕或圓圈暫時藏起來，都不會漏掉 */
    const knob = stick.firstElementChild, on = new Map(); let id = null, box = null;
    const put = p => { if (!box || !box.width) box = stick.getBoundingClientRect(); const R = box.width / 2; if (!R) return; let x = (p.x - box.left - R) / R, y = (p.y - box.top - R) / R; const n = Math.hypot(x, y), k = n < .06 ? 0 : n > 1 ? 1 / n : 1; x *= k; y *= k; this.s = { x, y: -y }; this.used = this.picked = true; knob.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`; };
    const rest = () => { id = null; this.s = { x: 0, y: 0 }; knob.style.transform = ''; stick.classList.remove('held'); }, clear = () => { on.clear(); rest(); };
    const end = e => { if (!on.delete(e.pointerId) || e.pointerId !== id) return; const next = on.entries().next().value; if (next) { id = next[0]; put(next[1]); } else rest(); };
    stick.addEventListener('pointerdown', e => { if (e.isPrimary) clear(); on.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { stick.setPointerCapture(e.pointerId); } catch { /* 略過 */ } if (id === null) { id = e.pointerId; box = null; stick.classList.add('held'); put(on.get(id)); } });   // isPrimary：螢幕上沒有別的手指，之前漏掉的放開一併清掉
    addEventListener('pointermove', e => { const p = on.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (e.pointerId === id) put(p); }, { capture: true });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, end, { capture: true });
    for (const t of ['touchstart', 'touchmove']) stick.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // 不讓瀏覽器把它當成捲動、返回或縮放手勢
    stick.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('touchend', e => { if (!e.touches.length && on.size) clear(); }, { capture: true });
    addEventListener('resize', () => { box = null; }); addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
    addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { this.keys.add(e.key); e.preventDefault(); } }); addEventListener('keyup', e => this.keys.delete(e.key)); addEventListener('blur', () => this.keys.clear());
  }
  start() { return this.tilt.start(); }
  get live() { return !!this.tilt.raw; }
  /* 只在 sync() 換：感測器有時晚好幾秒才開始送資料，若那一刻就改聽傾斜，畫面上還留著的搖桿會怎麼推都沒反應。學生推過搖桿以後也不自動換走，要按「改用傾斜」 */
  get useStick() { return this.mode; }
  zero() { this.tilt.calibrate(); }
  sync() { this.mode = this.forced || !this.live || this.picked; this.stick.classList.toggle('hidden', !this.useStick); this.stick.classList.toggle('left', this.left); }
  read() {
    const k = a => this.keys.has('Arrow' + a) ? 1 : 0, kx = k('Right') - k('Left'), ky = k('Up') - k('Down');
    if (kx || ky) return { x: kx * .16, y: ky * .16 };
    if (this.useStick) return { x: this.s.x * .2, y: this.s.y * .2 };
    const v = this.tilt.read(); return { x: this.flip ? -v.x : v.x, y: this.flipV ? v.y : -v.y };
  }
}
