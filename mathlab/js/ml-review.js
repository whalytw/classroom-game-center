/* 數學實驗室（Classroom Game Center 版）— 錯題檢討：在大螢幕重現題目，教師用畫筆講解
   題目由學生平板記錄的「題目代號＋亂數種子」重建（LG.bank.rebuild），和學生當時看到的一樣。 */
const LG = window.LG, U = LG.util, M = LG.ml;
const $ = id => document.getElementById(id);

/* ---------- 只顯示題目的遊戲區（不能作答、不計時） ---------- */
class ReviewZone extends LG.Zone {
  constructor(host) {
    super(0, host);
    this.root.classList.add('ml-land', 'ml-review');
  }
  showIdle() { this.clearScreen(); }
  show(R, cfg) {
    this.tasks = [];
    this.trans.stop();
    this.fx.clear();
    this.toastEl.className = 'toast';
    this.stage.querySelectorAll('.m-pop, .intro').forEach(e => e.remove());
    this.cfg = Object.assign({}, cfg, { levels: [R] });
    this.results = [];
    this.li = 0;
    this.combo = 0;
    this.mountLevel(R);
    // 讓關卡把題目畫完整（有些玩法在 start 才出現內容），再改成檢討狀態：點擊不會作答、時間不會走
    this.state = 'playing';
    try { this.level && this.level.start(); } catch (e) { console.error(e); }
    this.state = 'review';
    this.revealed = false;
    this.stepK = 0;
    if (this.scr) this.scr.actions.classList.add('rv-hide');
  }
  /* 有好幾個小題的玩法（數字賓果、計算接力、快問快答）可以切換第幾小題 */
  steps() { return this.level && this.level.reviewSteps ? this.level.reviewSteps() : 0; }
  stepTo(k) {
    const n = this.steps();
    if (n < 2) return;
    this.stepK = (k + n) % n;
    try { this.level.reviewGo(this.stepK, this.revealed); } catch (e) { console.error(e); }
  }
  hint() { if (this.level) this.showHint(); }
  answerOn() {
    if (!this.level || this.revealed) return;
    this.revealed = true;
    this.state = 'resolving';
    try { this.level.reveal('wrong'); } catch (e) { console.error(e); }
    this.showAnswer();
    this.state = 'review';
    if (this.steps() > 1) this.stepTo(this.stepK);
  }
}

/* ---------- 畫筆 ---------- */
class Ink {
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
  undo() { const s = this.page.strokes.pop(); if (s) { this.page.redo.push(s); this.redraw(); this.onChange && this.onChange(); } }
  redo() { const s = this.page.redo.pop(); if (s) { this.page.strokes.push(s); this.redraw(); this.onChange && this.onChange(); } }
  clear() {
    if (!this.visible().length) return;
    this.page.strokes.push({ mode: 'clear' });
    this.page.redo = [];
    this.redraw();
    this.onChange && this.onChange();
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

/* ---------- 檢討畫面 ---------- */
export function createReview({ getCfg, onClose }) {
  const el = $('review');
  const zone = new ReviewZone($('rvZones'));
  const ink = new Ink($('rvInk'));
  const pages = new Map();          // 每一題（含版本）各自保留板書
  let list = [], idx = 0, ver = 0;

  const light = () => ['ink', 'pastel'].includes(LG.settings.data.theme);
  const colors = () => [light() ? ['#1d2733', '黑'] : ['#ffffff', '白'], ['#ff4d5e', '紅'], ['#ffc233', '黃'], ['#3ddc84', '綠'], ['#3fa9ff', '藍']];
  function renderColors() {
    const box = $('rvColors');
    box.innerHTML = '';
    colors().forEach(([c, name], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rv-color'; b.style.setProperty('--c', c); b.title = name; b.textContent = name;
      b.addEventListener('click', () => { ink.color = c; ink.mode = 'pen'; syncTools(); });
      box.appendChild(b);
      if (i === 1 && !box.dataset.init) { ink.color = c; box.dataset.init = '1'; }
    });
    syncTools();
  }
  function syncTools() {
    $('rvColors').querySelectorAll('.rv-color').forEach(b => b.classList.toggle('on', ink.mode === 'pen' && b.style.getPropertyValue('--c') === ink.color));
    $('rvEraser').classList.toggle('on', ink.mode === 'eraser');
    const d = $('rvDot'), w = Math.max(4, ink.width * 1.3);
    d.style.width = d.style.height = w + 'px';
    d.style.background = ink.mode === 'eraser' ? 'transparent' : ink.color;
    d.style.borderColor = ink.mode === 'eraser' ? '#fff' : ink.color;
    $('rvUndo').disabled = !ink.page.strokes.length;
    $('rvRedo').disabled = !ink.page.redo.length;
    $('rvClear').disabled = !ink.visible().length;
  }
  ink.onChange = syncTools;
  $('rvWidth').addEventListener('input', e => { ink.width = Number(e.target.value); syncTools(); });
  $('rvEraser').addEventListener('click', () => { ink.mode = ink.mode === 'eraser' ? 'pen' : 'eraser'; syncTools(); });
  $('rvUndo').addEventListener('click', () => ink.undo());
  $('rvRedo').addEventListener('click', () => ink.redo());
  $('rvClear').addEventListener('click', () => ink.clear());
  // 題目區與手寫區左右互換：已寫的筆跡跟著所在的區域一起移過去（兩區等寬，左右各半）
  const SWAP_KEY = 'cgcMathLab.reviewSwap';
  let swapped = false;
  try { swapped = localStorage.getItem(SWAP_KEY) === '1'; } catch { /* 略過 */ }
  el.querySelector('.rv-body').classList.toggle('swap', swapped);
  $('rvSwap').addEventListener('click', () => {
    swapped = !swapped;
    el.querySelector('.rv-body').classList.toggle('swap', swapped);
    try { localStorage.setItem(SWAP_KEY, swapped ? '1' : '0'); } catch { /* 略過 */ }
    const shift = s => {
      if (!s.pts || !s.pts.length) return;
      const d = s.pts[0][0] < 0.5 ? 0.5 : -0.5;
      s.pts.forEach(p => { p[0] += d; });
    };
    for (const pg of pages.values()) { pg.strokes.forEach(shift); pg.redo.forEach(shift); }
    ink.redraw();
  });
  $('rvHint').addEventListener('click', () => zone.hint());
  $('rvAns').addEventListener('click', () => { zone.answerOn(); $('rvAns').disabled = true; renderStep(); });
  function renderStep() {
    const n = zone.steps();
    $('rvStep').innerHTML = n > 1 ? `<button type="button" data-s="-1">◀</button>小題 <b>${zone.stepK + 1}</b>／${n}<button type="button" data-s="1">▶</button>` : '';
  }
  $('rvStep').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { zone.stepTo(zone.stepK + Number(b.dataset.s)); renderStep(); }
  });
  $('rvPrev').addEventListener('click', () => go(idx - 1, 0));
  $('rvNext').addEventListener('click', () => go(idx + 1, 0));
  $('rvClose').addEventListener('click', close);
  $('rvVer').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) go(idx, ver + Number(b.dataset.d));
  });

  function go(i, v) {
    if (!list.length) return;
    idx = (i + list.length) % list.length;
    const E = list[idx];
    ver = (v + E.inst.length) % E.inst.length;
    const R = LG.bank.rebuild(E.inst[ver]);
    const rate = E.seen ? Math.round(E.wrong / E.seen * 100) : 0;
    // 同一個題目可能在不同玩法出現（配對、賓果、天平共用題庫）：玩法名稱跟著目前這個版本
    const mechLabel = (LG.MECH[E.inst[ver].m] && LG.MECH[E.inst[ver].m].label) || E.mechLabel;
    $('rvTitle').innerHTML = `<span class="rv-rank">${idx + 1}</span><span class="rv-unit">${M.esc(E.unitLabel)}</span><span>${M.esc(mechLabel)}</span>` +
      `<span class="rv-cnt">答錯 <b>${E.wrong}</b> 次${E.help ? `・求救後答對 ${E.help} 次` : ''}・出現 ${E.seen} 次（${rate}%）</span>`;
    $('rvVer').innerHTML = E.inst.length > 1
      ? `<button type="button" data-d="-1">◀</button>不同版本 ${ver + 1}／${E.inst.length}<button type="button" data-d="1">▶</button>` : '';
    $('rvPrev').disabled = $('rvNext').disabled = list.length < 2;
    $('rvAns').disabled = false;
    if (R) zone.show(R, getCfg());
    else { zone.clearScreen(); zone.screen = U.el('div', 'rv-missing', '這一題無法重建（題庫版本可能已更新）'); zone.screenHost.appendChild(zone.screen); }
    const key = E.key + '#' + ver;
    if (!pages.has(key)) pages.set(key, { strokes: [], redo: [] });
    ink.setPage(pages.get(key));
    syncTools();
    renderStep();
  }

  function open(entries, i) {
    list = entries;
    el.classList.remove('hidden');
    renderColors();
    requestAnimationFrame(() => { ink.resize(); go(i, 0); });
  }
  function close() {
    el.classList.add('hidden');
    zone.clearScreen();
    onClose && onClose();
  }
  return { open, close, zone, get isOpen() { return !el.classList.contains('hidden'); } };
}
