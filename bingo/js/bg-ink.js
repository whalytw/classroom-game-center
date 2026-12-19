/* 賓果連線 — 錯題檢討的畫筆（照搬礦車競速 railway/js/rr-ink.js，原本照數學實驗室 ml-review.js 的 Ink）
   筆跡以畫面比例（0～1）記錄，換螢幕大小、左右互換時位置不變；每一題各自保留板書。 */
export class Ink {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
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
    this.cv.width = Math.round(r.width * pr); this.cv.height = Math.round(r.height * pr);
    this.g.setTransform(pr, 0, 0, pr, 0, 0);
    this.redraw();
  }
  setPage(page) { this.page = page; this.live.clear(); this.redraw(); }
  pt(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) / this.w, (e.clientY - r.top) / this.h]; }
  // 線寬以 1920 寬的畫面為準，換螢幕大小時比例不變
  px(w) { return w * this.w / 1920 * 1.6; }
  down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.cv.setPointerCapture(e.pointerId); } catch { /* 略過 */ }
    const s = { mode: this.mode, color: this.color, w: this.mode === 'eraser' ? this.width * 4 : this.width, pts: [this.pt(e)] };
    this.live.set(e.pointerId, s);
    this.redraw();
    e.preventDefault();
  }
  move(e) {
    const s = this.live.get(e.pointerId);
    if (!s) return;
    let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (!evs.length) evs = [e];
    for (const ev of evs) s.pts.push(this.pt(ev));
    this.redraw();
  }
  up(e) {
    const s = this.live.get(e.pointerId);
    if (!s) return;
    this.live.delete(e.pointerId);
    this.page.strokes.push(s);
    this.page.redo = [];
    this.redraw();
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
  redraw() {
    const g = this.g;
    if (!this.w) return;
    g.clearRect(0, 0, this.w, this.h);
    for (const s of this.visible()) this.drawStroke(s);
    for (const s of this.live.values()) this.drawStroke(s);
  }
  drawStroke(s) {
    const g = this.g, p = s.pts;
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
