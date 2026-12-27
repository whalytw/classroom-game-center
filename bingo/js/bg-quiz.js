/* 賓果連線 — 平板作答畫面（題庫沿用礦車競速：一題一問、點選數字選項）
   ask(o)：一輪連續作答 o.total 題
     o.next()        出下一題（{ prompt, answer, hint, options, unit }；null＝沒有題目）
     o.timeFor()     這題能用幾秒
     o.label(i)      上方標題（第幾題、難度）
     o.onEach(結果, 題目, rest)  每題回報一次：o 答對、x 答錯、t 逾時；rest＝剩下的題目都算這個結果
     o.onClose()     這輪答完或被結束
   forceEnd()：時間到（大螢幕要開獎了）：作答中的題目算逾時，馬上關閉。 */
import { sfx } from './bg-audio.js?v=bg30';
import { fmtNum } from './bg-bank.js?v=bg30';
import { OK_POINTS, WRONG_POINTS, esc } from './bg-common.js?v=bg30';
import { mathHtml } from '../../railway/js/rr-math.js?v=bg30';   // 題目排成課本寫法：水平分數線、根號、上下標、向量箭號

const FB_OK = 1800, FB_BAD = 3200;   // 看結果（答錯要看正解與提示，久一點）

export class QuizPanel {
  constructor(parent = document.body) {
    const el = this.el = document.createElement('section');
    el.className = 'bq hidden';
    el.innerHTML = `<header class="bq-top"><b class="bq-label"></b><span class="bq-unit"></span><span class="bq-sec"></span></header>
      <div class="bq-bar"><i></i></div>
      <div class="bq-q"><div class="bq-prompt"></div><div class="bq-hint"></div></div>
      <div class="bq-opts"></div>
      <footer class="bq-foot"><button type="button" class="bq-hbtn">💡 提示<small>（扣 5 秒）</small></button><div class="bq-fb"></div></footer>`;
    parent.appendChild(el);
    this.$ = s => el.querySelector(s);
    this.$('.bq-opts').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) this.choose(Number(b.dataset.i)); });
    this.$('.bq-hbtn').addEventListener('click', () => this.hint());
    this.o = null; this.timer = 0; this.fbT = 0;
  }
  get open() { return !!this.o; }
  ask(o) {
    this.o = o; this.i = -1; this.state = 'idle';
    this.el.classList.remove('hidden');
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 100);
    this.nextQ();
  }
  nextQ() {
    const o = this.o; if (!o) return;
    if (this.i >= o.total - 1) { this.close(); return; }
    const q = o.next();
    if (!q) { o.onEach('x', null, true); this.close(); return; }
    this.i++; this.q = q; this.state = 'q'; this.hinted = false;
    this.limit = o.timeFor(); this.t0 = performance.now(); this.until = this.t0 + this.limit * 1000; this.lastSec = -1;
    this.$('.bq-label').textContent = o.label(this.i);
    this.$('.bq-unit').textContent = q.unit || '';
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
    sfx('wish');
  }
  choose(i) { if (this.state === 'q') this.settle(this.q.options[i]); }
  /* choice＝null：逾時 */
  settle(choice) {
    if (this.state !== 'q') return;
    this.state = 'fb';
    const q = this.q, ok = choice === q.answer, a = ok ? 'o' : choice === null ? 't' : 'x';
    this.el.querySelectorAll('.bq-opts button').forEach((b, j) => {
      const v = q.options[j];
      b.disabled = true;
      if (v === q.answer) b.classList.add('right');
      else if (v === choice) b.classList.add('wrong');
    });
    this.el.classList.add(ok ? 'ok' : 'bad');
    this.$('.bq-hbtn').classList.add('hidden');
    const more = this.i < this.o.total - 1;
    this.$('.bq-fb').innerHTML = ok ? `<b>答對了！</b><span>+${OK_POINTS} 分${more ? '，下一題升級' : ''}</span>`
      : `<b>${a === 't' ? '時間到' : '答錯了'}</b><span>${a === 't' ? '這題 0 分' : `+${WRONG_POINTS} 分`}｜正解 <em>${esc(fmtNum(q.answer))}</em></span>`;
    if (!ok && q.hint && !this.hinted) { this.$('.bq-hint').innerHTML = '💡 ' + mathHtml(q.hint, q.unit); this.$('.bq-hint').classList.add('on'); }
    sfx(ok ? 'ding' : 'bonk');
    if (ok) setTimeout(() => sfx('sparkle'), 120);
    q.choice = choice;
    this.o.onEach(a, q);
    clearTimeout(this.fbT);
    this.fbT = setTimeout(() => this.nextQ(), ok ? FB_OK : FB_BAD);
  }
  forceEnd() {
    if (!this.o) return;
    if (this.state === 'q') { this.settle(null); clearTimeout(this.fbT); this.fbT = setTimeout(() => this.close(), 1200); }
    else this.close();
  }
  close() {
    clearInterval(this.timer); clearTimeout(this.fbT);
    this.state = 'idle';
    this.el.className = 'bq hidden';
    const o = this.o; this.o = null;
    if (o) o.onClose();
  }
}
