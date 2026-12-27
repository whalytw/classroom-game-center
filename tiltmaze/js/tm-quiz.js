/* 滾球迷宮 — 中繼站的題目卡（題庫沿用礦車競速：一題一問、點選數字選項）。卡面、配色、吉祥物跟著主題與畫風，計時條上是自己的球
   ask({ look：{ theme, style, ball, at 從畫面哪裡彈出來 { x, y } },  q 題目, time 秒數, label 標題, onAnswer(結果, 題目), onClose(是否答對), next(是否答對) 下一題難度的說明 })；結果：o 答對、x 答錯、t 逾時 */
import { sfx } from './tm-audio.js?v=tm13';
import { fmtNum } from './tm-bank.js?v=tm13';
import { esc } from './tm-common.js?v=tm13';
import { thumb } from './tm-scene.js?v=tm13';
import { skin, confetti } from './tm-skin.js?v=tm13';
import { mathHtml } from '../../railway/js/rr-math.js?v=tm13';   // 題目排成課本寫法：水平分數線、根號、上下標、向量箭號

const FB_OK = 1800, FB_BAD = 3200;   // 看結果（答錯要看正解與提示，久一點）

export const levelTag = n => `難度 <i>${'★'.repeat(n)}${'☆'.repeat(3 - n)}</i>`;

export class QuizPanel {
  constructor(parent = document.body) {
    const el = this.el = document.createElement('section');
    el.className = 'bq hidden';
    el.innerHTML = `<div class="bq-card"><header class="bq-top"><b class="bq-label"></b><span class="bq-unit"></span><span class="bq-lv"></span><span class="bq-sec"></span></header>
      <div class="bq-bar"><i></i><b></b></div>
      <div class="bq-q"><div class="bq-prompt"></div><div class="bq-hint"></div></div>
      <div class="bq-opts"></div>
      <footer class="bq-foot"><button type="button" class="bq-hbtn">💡 提示<small>（扣 5 秒）</small></button><div class="bq-fb"></div><div class="bq-pet"></div></footer></div>`;
    parent.appendChild(el);
    this.$ = s => el.querySelector(s);
    this.$('.bq-opts').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) this.choose(Number(b.dataset.i)); });
    this.$('.bq-hbtn').addEventListener('click', () => this.hint());
    this.o = null; this.timer = 0; this.fbT = 0;
  }
  get open() { return !!this.o; }
  ask(o) {
    this.o = o; this.state = 'idle'; this.right = false; dress(this.el, o.look);
    this.el.classList.remove('hidden');
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 100);
    this.nextQ();
  }
  nextQ() {
    const o = this.o; if (!o) return;
    const q = o.q; this.q = q; this.state = 'q'; this.hinted = false;
    this.limit = o.time; this.t0 = performance.now(); this.until = this.t0 + this.limit * 1000; this.lastSec = -1;
    this.$('.bq-label').textContent = o.label;
    this.$('.bq-unit').textContent = q.unit || '';
    this.$('.bq-lv').innerHTML = levelTag(q.level);
    this.$('.bq-prompt').innerHTML = mathHtml(q.prompt, q.unit);
    this.$('.bq-hint').textContent = ''; this.$('.bq-hint').classList.remove('on');
    this.$('.bq-hbtn').disabled = !q.hint; this.$('.bq-hbtn').classList.remove('hidden');
    this.$('.bq-fb').innerHTML = '';
    const opts = this.$('.bq-opts');
    opts.style.setProperty('--n', q.options.length);
    opts.innerHTML = q.options.map((v, i) => `<button type="button" data-i="${i}" style="--d:${i * 0.05}s">${esc(fmtNum(v))}</button>`).join('');
    this.el.className = 'bq q';
    void this.el.offsetWidth; this.el.classList.add('in');
    sfx('pop');
  }
  tick() {
    if (!this.o || this.state !== 'q') return;
    const left = Math.max(0, this.until - performance.now()), sec = Math.ceil(left / 1000);
    this.$('.bq-bar i').style.transform = `scaleX(${left / (this.limit * 1000)})`;
    { const k = left / (this.limit * 1000), b = this.$('.bq-bar b'); b.style.left = k * 100 + '%'; b.style.transform = `translate(-50%, -50%) rotate(${(k * 2160).toFixed(0)}deg)`; }
    this.$('.bq-sec').textContent = sec + ' 秒';
    this.el.classList.toggle('low', sec <= 5);
    if (sec !== this.lastSec) { this.lastSec = sec; if (sec <= 3 && sec > 0) sfx('tick'); }
    if (left <= 0) this.settle(null);
  }
  hint() {
    if (this.state !== 'q' || this.hinted || !this.q.hint) return;
    this.hinted = true;
    this.until -= 5000;
    this.$('.bq-hint').innerHTML = '💡 ' + mathHtml(this.q.hint, this.q.unit); this.$('.bq-hint').classList.add('on');
    this.$('.bq-hbtn').disabled = true;
    sfx('pop');
  }
  choose(i) { if (this.state === 'q') this.settle(this.q.options[i]); }
  /* choice＝null：逾時 */
  settle(choice) {
    if (this.state !== 'q') return;
    this.state = 'fb';
    const q = this.q, ok = choice === q.answer, a = ok ? 'o' : choice === null ? 't' : 'x', next = this.o.next ? '｜' + this.o.next(ok) : '';
    this.el.querySelectorAll('.bq-opts button').forEach((b, j) => {
      const v = q.options[j];
      b.disabled = true;
      if (v === q.answer) b.classList.add('right');
      else if (v === choice) b.classList.add('wrong');
    });
    this.el.classList.add(ok ? 'ok' : 'bad');
    this.$('.bq-hbtn').classList.add('hidden');
    this.$('.bq-fb').innerHTML = ok ? `<b>答對了！</b><span>中繼站點亮，進度已存檔${next}</span>`
      : `<b>${a === 't' ? '時間到' : '答錯了'}</b><span>中繼站變灰 15 秒，可以先通過｜正解 <em>${esc(fmtNum(q.answer))}</em>${next}</span>`;
    if (!ok && q.hint && !this.hinted) { this.$('.bq-hint').innerHTML = '💡 ' + mathHtml(q.hint, q.unit); this.$('.bq-hint').classList.add('on'); }
    sfx(ok ? 'ding' : 'bonk'); if (ok) confetti(this.$('.bq-card'), this.el.dataset.th);
    q.choice = choice;
    this.right = ok; this.o.onAnswer(a, q);
    clearTimeout(this.fbT);
    this.fbT = setTimeout(() => this.close(), ok ? FB_OK : FB_BAD);
  }
  /* 比賽時間到：直接關掉，不算作答 */
  forceEnd() { if (!this.o) return; this.o.onClose = null; this.close(); }
  close() {
    clearInterval(this.timer); clearTimeout(this.fbT);
    this.state = 'idle';
    this.el.className = 'bq hidden';
    const o = this.o; this.o = null;
    o?.onClose?.(this.right);
  }
}

function dress(el, L = {}) { skin(el, L.theme, L.style); const c = el.querySelector('.bq-card'), b = el.querySelector('.bq-bar b'); if (b) b.style.backgroundImage = `url("${thumb(L.ball || 0)}")`; c.style.transformOrigin = L.at ? `calc(${L.at.x}px - (100vw - 100%) / 2) calc(${L.at.y}px - (100vh - 100%) / 2)` : '50% 50%'; }

/* 岔路答題門的題目卡：題目＋甲、乙兩個答案；看完按「去選門」 */
export class GateCard {
  constructor(parent = document.body) {
    const el = this.el = document.createElement('section'); el.className = 'bq gate hidden';
    el.innerHTML = `<div class="bq-card"><header class="bq-top"><b class="bq-label">岔路：選一扇門</b><span class="bq-unit"></span><span class="bq-lv"></span></header><div class="bq-q"><div class="bq-prompt"></div></div><div class="bq-ab"><div class="a"><b>甲</b><span></span></div><div class="b"><b>乙</b><span></span></div></div><footer class="bq-foot"><button type="button" class="bq-go">去選門 ▶</button><div class="bq-fb"><span>撞開你選的門：答對是捷徑，答錯要繞遠路</span></div><div class="bq-pet"></div></footer></div>`;
    parent.appendChild(el); el.querySelector('.bq-go').addEventListener('click', () => { const f = this.onClose; this.close(); f?.(); });
  }
  get open() { return !this.el.classList.contains('hidden'); }
  show({ q, a, b, onClose, look }) { const $ = k => this.el.querySelector(k); dress(this.el, look); this.onClose = onClose; $('.bq-unit').textContent = q.unit || ''; $('.bq-lv').innerHTML = levelTag(q.level); $('.bq-prompt').innerHTML = mathHtml(q.prompt, q.unit); $('.a span').textContent = fmtNum(a); $('.b span').textContent = fmtNum(b); this.el.classList.remove('hidden', 'in'); void this.el.offsetWidth; this.el.classList.add('in'); sfx('pop'); }
  close() { this.el.classList.add('hidden'); this.onClose = null; }
}
