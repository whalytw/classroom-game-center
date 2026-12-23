/* 賓果連線 — 學生平板上的表格（排號、選希望號碼、圈號、連線）
   模式：edit 排號（拖曳號碼、點空格依序填、格子互拖交換）／pick 選希望號碼／view 只看
   美術風格只換 CSS（css/bg-board.css 的 .sty-xxx），圈號、連線、待機動畫也寫在 CSS 裡。 */
import { linesOf } from './bg-common.js?v=bg18';

/* 16 種美術風格：ready = 已完成（沒有 ready 的在選單顯示「製作中」） */
export const STYLES = {
  paper: { name: '紙本筆記', icon: '📒', ready: true },
  neon: { name: '霓虹燈管', icon: '💡', ready: true },
  candy: { name: '糖果甜點', icon: '🍬', ready: true },
  comic: { name: '美式漫畫', icon: '💥', ready: true },
  chalk: { name: '黑板粉筆', icon: '🖍️', ready: true },
  pixel: { name: '像素街機', icon: '👾', ready: true },
  ocean: { name: '深海泡泡', icon: '🫧', ready: true },
  space: { name: '星空宇宙', icon: '🪐', ready: true },
  forest: { name: '森林木牌', icon: '🌳', ready: true },
  ink: { name: '水墨印章', icon: '🖌️', ready: true },
  brick: { name: '積木', icon: '🧱', ready: true },
  steam: { name: '蒸汽齒輪', icon: '⚙️', ready: true },
  ice: { name: '冰雪結晶', icon: '❄️', ready: true },
  fossil: { name: '恐龍化石', icon: '🦕', ready: true },
  sport: { name: '運動球場', icon: '⚽', ready: true },
  clear: { name: '高對比清晰', icon: '🔳', ready: true }
};
export const READY_STYLES = Object.keys(STYLES).filter(k => STYLES[k].ready);
const CIRCLED = ['①', '②', '③', '④', '⑤'];

export class Board {
  constructor(root, opts = {}) {
    this.root = root;
    this.n = 0;
    this.cells = [];
    this.marked = new Set();
    this.wishes = [];
    this.lines = [];
    this.mode = 'view';
    this.maxWish = 3;
    this.onChange = opts.onChange || (() => {});      // 排號改變（edit）
    this.onWish = opts.onWish || (() => {});          // 希望號碼改變（pick）
    this.tray = opts.tray || null;                    // 號碼盤（edit 時顯示還沒放的號碼）
    root.classList.add('bg-board');
    root.innerHTML = '<div class="bg-deco"></div><div class="bb-grid"></div><svg class="bg-lines" preserveAspectRatio="none"></svg>';
    this.grid = root.querySelector('.bb-grid');
    this.svg = root.querySelector('.bg-lines');
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(root);
    this.bindDrag();
    this.setStyle(opts.style || 'paper');
    this.setSize(opts.n || 5);
  }

  setStyle(id) {
    if (this.style) this.root.classList.remove('sty-' + this.style);
    this.style = STYLES[id] ? id : 'paper';
    this.root.classList.add('sty-' + this.style);
    if (this.tray) this.tray.dataset.sty = this.style;
  }

  setSize(n) {
    if (n === this.n && this.grid.children.length === n * n) return;
    this.n = n;
    this.cells = Array(n * n).fill(0);
    this.root.style.setProperty('--n', n);
    this.grid.innerHTML = '';
    for (let i = 0; i < n * n; i++) {
      const c = document.createElement('div');
      c.className = 'bb-cell';
      c.dataset.i = i;
      c.style.setProperty('--d', `${((i * 37) % 23) / 10}s`);   // 待機動畫錯開
      c.style.setProperty('--r', `${(((i * 53) % 9) - 4) * 0.4}deg`);   // 漫畫風格的格子微微歪斜
      c.innerHTML = '<i class="bg-mk"></i><b class="bg-num"></b><i class="bg-wish"></i>';
      this.grid.appendChild(c);
    }
    this.svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    this.svg.innerHTML = '';
    this.lines = [];
    this.fit();
    this.render();
  }

  fit() {
    const r = this.root.getBoundingClientRect();
    const side = Math.min(r.width, r.height);
    const cell = side / (this.n || 5);
    this.root.style.setProperty('--cell', cell + 'px');
    this.root.style.setProperty('--side', side + 'px');
  }

  setCells(cells) {
    this.cells = cells.slice(0, this.n * this.n);
    while (this.cells.length < this.n * this.n) this.cells.push(0);
    this.render();
  }

  setMode(mode, maxWish) {
    this.mode = mode;
    if (maxWish) this.maxWish = maxWish;
    this.root.dataset.mode = mode;
    if (this.tray) this.tray.classList.toggle('hidden', mode !== 'edit');
    this.render();
  }

  /* 圈號：fresh 是剛開出的號碼（播圈號動畫，依序錯開） */
  setMarked(set, fresh = []) {
    this.marked = new Set(set);
    this.render();
    fresh.forEach((v, k) => {
      const i = this.cells.indexOf(v);
      if (i < 0) return;
      const el = this.grid.children[i];
      el.classList.remove('mk-new');
      el.style.setProperty('--k', k);
      void el.offsetWidth;
      el.classList.add('mk-new');
      setTimeout(() => el.classList.remove('mk-new'), 2600 + k * 350);
    });
  }

  setWishes(list) { this.wishes = list.slice(0, this.maxWish); this.render(); }

  /* 連線：done 是已完成的連線編號（linesOf 的索引）；新的一條播動畫 */
  setLines(done, animate = true) {
    const L = linesOf(this.n), n = this.n;
    const have = new Set(this.lines);
    const svgNS = 'http://www.w3.org/2000/svg';
    done.forEach((li, k) => {
      if (have.has(li)) return;
      const line = L[li], a = line[0], b = line[line.length - 1];
      const ax = a % n + 0.5, ay = Math.floor(a / n) + 0.5, bx = b % n + 0.5, by = Math.floor(b / n) + 0.5;
      // 線頭線尾多延伸一點，像真的畫過去
      const dx = (bx - ax) / (n - 1) * 0.42, dy = (by - ay) / (n - 1) * 0.42;
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'ln' + (animate ? ' ln-new' : ''));
      g.style.setProperty('--k', k);
      g.innerHTML = `<line class="ln-under" x1="${ax - dx}" y1="${ay - dy}" x2="${bx + dx}" y2="${by + dy}" pathLength="1"/><line class="ln-top" x1="${ax - dx}" y1="${ay - dy}" x2="${bx + dx}" y2="${by + dy}" pathLength="1"/>`;
      this.svg.appendChild(g);
      this.lines.push(li);
      if (animate) setTimeout(() => g.classList.remove('ln-new'), 3000);
    });
  }
  clearLines() { this.svg.innerHTML = ''; this.lines = []; }

  render() {
    const kids = this.grid.children;
    for (let i = 0; i < kids.length; i++) {
      const el = kids[i], v = this.cells[i] || 0;
      const num = el.querySelector('.bg-num');
      const txt = v ? String(v) : '';
      if (num.textContent !== txt) num.textContent = txt;
      el.classList.toggle('empty', !v);
      el.classList.toggle('w3', v >= 100);
      el.classList.toggle('mk', !!v && this.marked.has(v));
      const wi = v ? this.wishes.indexOf(v) : -1;
      el.classList.toggle('wish', wi >= 0);
      el.querySelector('.bg-wish').textContent = wi >= 0 ? CIRCLED[wi] : '';
      el.classList.toggle('pickable', this.mode === 'pick' && !!v && !this.marked.has(v));
    }
    this.renderTray();
  }

  /* ---------- 號碼盤 ---------- */
  unplaced() {
    const used = new Set(this.cells.filter(Boolean)), out = [];
    for (let v = 1; v <= this.n * this.n; v++) if (!used.has(v)) out.push(v);
    return out;
  }
  renderTray() {
    if (!this.tray) return;
    const list = this.unplaced();
    const key = this.n + ':' + list.join(',');
    if (this.tray.dataset.key === key) return;
    this.tray.dataset.key = key;
    this.tray.style.setProperty('--tc', this.n >= 8 ? 10 : this.n >= 6 ? 8 : 5);
    this.tray.innerHTML = list.length
      ? list.map(v => `<b class="bg-chip" data-v="${v}">${v}</b>`).join('')
      : '<div class="bg-trayfull">全部填好了！<br>還可以拖曳格子互換位置</div>';
  }

  /* ---------- 觸控：拖曳與點擊 ---------- */
  bindDrag() {
    let drag = null;
    const cellAt = (x, y) => { const el = document.elementFromPoint(x, y); const c = el && el.closest('.bb-cell'); return c && this.grid.contains(c) ? Number(c.dataset.i) : -1; };
    const overTray = (x, y) => { const el = document.elementFromPoint(x, y); return !!(this.tray && el && this.tray.contains(el)); };
    const down = e => {
      if (e.button > 0) return;
      const chip = e.target.closest('.bg-chip');
      const cell = e.target.closest('.bb-cell');
      if (this.mode === 'pick' && cell && this.grid.contains(cell)) { this.tapWish(Number(cell.dataset.i)); e.preventDefault(); return; }
      if (this.mode !== 'edit') return;
      if (chip && this.tray?.contains(chip)) drag = { v: Number(chip.dataset.v), from: -1, x: e.clientX, y: e.clientY, moved: false, src: chip };
      else if (cell && this.grid.contains(cell)) {
        const i = Number(cell.dataset.i);
        drag = { v: this.cells[i], from: i, x: e.clientX, y: e.clientY, moved: false, src: cell };
      } else return;
      drag.id = e.pointerId;
      e.preventDefault();
    };
    const move = e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      if (!drag.v) return;   // 空格不能拖
      if (!drag.moved) {
        drag.moved = true;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'bg-ghost sty-' + this.style;
        drag.ghost.textContent = drag.v;
        drag.ghost.style.setProperty('--cell', this.root.style.getPropertyValue('--cell'));
        document.body.appendChild(drag.ghost);
        drag.src.classList.add('dragging');
      }
      drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      const i = cellAt(e.clientX, e.clientY);
      [...this.grid.children].forEach((c, k) => c.classList.toggle('drop', k === i));
    };
    const up = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      d.ghost?.remove();
      d.src.classList.remove('dragging');
      [...this.grid.children].forEach(c => c.classList.remove('drop'));
      if (!d.moved) {
        // 點一下：空格 → 依序放入最小的未填號碼；號碼盤上的號碼 → 放到第一個空格
        if (d.from >= 0 && !this.cells[d.from]) this.place(d.from, this.unplaced()[0]);
        else if (d.from < 0) { const i = this.cells.indexOf(0); if (i >= 0) this.place(i, d.v); }
        return;
      }
      const to = cellAt(e.clientX, e.clientY);
      if (to >= 0 && to !== d.from) {
        if (d.from >= 0) { const t = this.cells[to]; this.cells[to] = d.v; this.cells[d.from] = t; this.pop([to, d.from]); this.changed(); }
        else this.place(to, d.v);
      } else if (to < 0 && d.from >= 0 && overTray(e.clientX, e.clientY)) {
        this.cells[d.from] = 0; this.changed();   // 拖回號碼盤 = 拿掉
      }
    };
    this.root.addEventListener('pointerdown', down);
    this.tray?.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  place(i, v) {
    if (!v || i < 0) return;
    const old = this.cells.indexOf(v);
    if (old >= 0) this.cells[old] = 0;
    this.cells[i] = v;
    this.pop([i]);
    this.changed();
  }
  pop(list) {
    this.render();
    list.forEach(i => { const el = this.grid.children[i]; if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
  }
  changed() { this.render(); this.onChange(this.cells.slice()); }

  tapWish(i) {
    const v = this.cells[i];
    if (!v || this.marked.has(v)) return;
    const k = this.wishes.indexOf(v);
    if (k >= 0) this.wishes.splice(k, 1);
    else if (this.wishes.length < this.maxWish) this.wishes.push(v);
    else { this.wishes.shift(); this.wishes.push(v); }
    this.render();
    const el = this.grid.children[i];
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    this.onWish(this.wishes.slice());
  }
}
