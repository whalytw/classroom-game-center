/* 手寫板的畫筆：賓果連線、滾球迷宮、礦車競速、數學實驗室的錯題檢討共用這一份
   筆跡以畫面比例（0～1）記錄，換螢幕大小、左右互換時位置不變；每一題各自保留板書。
   筆跡同步到學生平板見 teacher.js、student.js。 */
export class Ink {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.base = document.createElement('canvas');   // 已經寫完的筆跡：動筆時只要貼上這張，不必整頁重畫
    this.b = this.base.getContext('2d');
    this.raf = 0;
    this.color = '#ff4d5e';
    this.width = 6;
    this.mode = 'pen';
    this.page = { strokes: [], redo: [] };
    this.live = new Map();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => canvas.addEventListener(t, e => this.up(e)));
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), pr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width || !r.height) return;
    this.w = r.width; this.h = r.height;
    for (const c of [this.cv, this.base]) { c.width = Math.round(r.width * pr); c.height = Math.round(r.height * pr); }
    this.g.setTransform(pr, 0, 0, pr, 0, 0); this.b.setTransform(pr, 0, 0, pr, 0, 0);
    this.redraw();
  }
  setPage(page) { this.page = page; this.live.clear(); this.redraw(); }
  pt(e, r = this.cv.getBoundingClientRect()) { return [(e.clientX - r.left) / this.w, (e.clientY - r.top) / this.h]; }
  // 線寬以 1920 寬的畫面為準，換螢幕大小時比例不變
  px(w) { return w * this.w / 1920 * 1.6; }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* 略過 */ }
    const s = { mode: this.mode, color: this.color, w: this.mode === 'eraser' ? this.width * 4 : this.width, pts: [this.pt(e)] };
    this.live.set(e.pointerId, s);
    this.later();
    e.preventDefault();
  }
  move(e) {
    const s = this.live.get(e.pointerId);
    if (!s) return;
    let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (!evs.length) evs = [e];
    const r = this.cv.getBoundingClientRect();
    for (const ev of evs) s.pts.push(this.pt(ev, r));
    this.later();
  }
  up(e) {
    const s = this.live.get(e.pointerId);
    if (!s) return;
    this.live.delete(e.pointerId);
    this.page.strokes.push(s);
    this.page.redo = [];
    this.drawStroke(s, this.b);
    this.paint();
    this.onChange?.();
  }
  undo() { const s = this.page.strokes.pop(); if (s) { this.page.redo.push(s); this.redraw(); this.onChange?.(); } }
  redo() { const s = this.page.redo.pop(); if (s) { this.page.strokes.push(s); this.redraw(); this.onChange?.(); } }
  clear() {
    if (!this.visible().length) return;
    this.page.strokes.push({ mode: 'clear' });
    this.page.redo = [];
    this.redraw();
    this.onChange?.();
  }
  visible() {
    const st = this.page.strokes;
    let i = st.length - 1;
    while (i >= 0 && st[i].mode !== 'clear') i--;
    return st.slice(i + 1);
  }
  /* 全部重畫：換頁、復原、清除、改變大小時才需要 */
  redraw() {
    if (!this.w) return;
    this.b.clearRect(0, 0, this.w, this.h);
    for (const s of this.visible()) this.drawStroke(s, this.b);
    this.paint();
  }
  /* 貼上寫完的，再畫正在寫的那幾筆；寫字途中只更新這幾筆經過的那一塊（part） */
  paint(part) {
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (!this.w) return;
    const g = this.g, k = this.cv.width / this.w;
    let x0 = 0, y0 = 0, x1 = this.cv.width, y1 = this.cv.height;
    if (part) {
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (const s of this.live.values()) {
        const m = this.px(s.w) / 2 + 3;
        for (const p of s.pts) { const x = p[0] * this.w, y = p[1] * this.h; a = Math.min(a, x - m); b = Math.min(b, y - m); c = Math.max(c, x + m); d = Math.max(d, y + m); }
      }
      x0 = Math.max(0, Math.floor(a * k)); y0 = Math.max(0, Math.floor(b * k)); x1 = Math.min(x1, Math.ceil(c * k)); y1 = Math.min(y1, Math.ceil(d * k));
      if (x1 <= x0 || y1 <= y0) return;
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(x0, y0, x1 - x0, y1 - y0);
    g.drawImage(this.base, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    g.restore();
    for (const s of this.live.values()) this.drawStroke(s, g);
  }
  later() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(true); }); }
  drawStroke(s, g) {
    const p = s.pts;
    if (!p || !p.length) return;
    g.save();
    g.globalCompositeOperation = s.mode === 'eraser' ? 'destination-out' : 'source-over';
    g.strokeStyle = g.fillStyle = s.color;
    g.lineWidth = this.px(s.w);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const X = q => q[0] * this.w, Y = q => q[1] * this.h;
    if (p.length === 1) {
      g.beginPath(); g.arc(X(p[0]), Y(p[0]), g.lineWidth / 2, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath();
      g.moveTo(X(p[0]), Y(p[0]));
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (X(p[i]) + X(p[i + 1])) / 2, my = (Y(p[i]) + Y(p[i + 1])) / 2;
        g.quadraticCurveTo(X(p[i]), Y(p[i]), mx, my);
      }
      g.lineTo(X(p[p.length - 1]), Y(p[p.length - 1]));
      g.stroke();
    }
    g.restore();
  }
}
