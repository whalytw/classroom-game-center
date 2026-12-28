/* 圓形搖桿、按鈕與鍵盤，多指可以同時按。
   s.dir 左右 -1～1（輕推慢走、推過六成全速）；s.down 往下推；s.up 往上推（先保留給繩索與游泳）；s.x、s.y 是搖桿原始方向（y 往上為正） */
export const DEAD = .2, FULL = .6;
export function makeInput({ zone, base, knob, jump }, on) {
  const s = { dir: 0, x: 0, y: 0, jump: false, down: false, up: false }, key = new Set(); let id = null, cx = 0, cy = 0, rad = 1;
  const calc = () => {
    let d = 0; const m = Math.hypot(s.x, s.y), ax = Math.abs(s.x), steep = Math.abs(s.y) > ax * 1.4 && m > .55;   // 離正上或正下約 35 度以內才算上下
    if (ax > DEAD && !steep) d = Math.sign(s.x) * Math.min(1, .3 + .7 * (ax - DEAD) / (FULL - DEAD)); if (key.has('L') !== key.has('R')) d = key.has('L') ? -1 : 1;
    s.dir = d; s.down = key.has('D') || steep && s.y < 0; s.up = steep && s.y > 0;
    for (const [c, v] of [['l', d < 0], ['r', d > 0], ['u', s.up], ['d', s.down]]) base.classList.toggle(c, v);
  };
  const aim = e => { let x = (e.clientX - cx) / rad, y = (cy - e.clientY) / rad; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } s.x = x; s.y = y; knob.style.transform = `translate(${x * rad}px,${-y * rad}px)`; calc(); };
  const rest = () => { id = null; s.x = s.y = 0; knob.style.transform = base.style.transform = ''; base.classList.remove('on'); calc(); };
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* 模擬事件沒有指標 */ }
    const b = base.getBoundingClientRect(), z = zone.getBoundingClientRect(), r = b.width / 2; cx = b.left + r; cy = b.top + r; rad = r * .62;
    /* 按在圓盤外面時，圓盤移到手指下，不必低頭找搖桿 */
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > r) { const nx = Math.max(z.left + r, Math.min(z.right - r, e.clientX)), ny = Math.max(z.top + r, Math.min(z.bottom - r, e.clientY)); base.style.transform = `translate(${nx - cx}px,${ny - cy}px)`; cx = nx; cy = ny; }
    base.classList.add('on'); aim(e);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) aim(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === id) rest(); });
  const ids = new Set(), let0 = () => { ids.clear(); jump.classList.remove('on'); s.jump = false; };
  jump.addEventListener('pointerdown', e => { e.preventDefault(); try { jump.setPointerCapture(e.pointerId); } catch { /* 同上 */ } ids.add(e.pointerId); jump.classList.add('on'); s.jump = true; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) jump.addEventListener(n, e => { if (ids.delete(e.pointerId) && !ids.size) let0(); });
  const K = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', Space: 'J', ArrowUp: 'J', KeyW: 'J', ArrowDown: 'D', KeyS: 'D' };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = K[e.code]; if (k) { e.preventDefault(); key.add(k); if (k === 'J') s.jump = true; calc(); } else if (!e.repeat) on(e.code); });
  addEventListener('keyup', e => { const k = K[e.code]; if (!k) return; key.delete(k); if (k === 'J') s.jump = false; calc(); });
  const off = () => { key.clear(); let0(); rest(); }; addEventListener('blur', off); document.addEventListener('visibilitychange', off); document.addEventListener('contextmenu', e => e.preventDefault()); s.off = off; return s;
}
