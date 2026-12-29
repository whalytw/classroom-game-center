/* 小屋答題：題目來自共用題庫（question-bank/shared），數學式照課本寫法；答案是整數，用數字鍵輸入 */
import { bankFor } from '../../question-bank/index.js?v=qb2';
import { mathHtml } from '../../railway/js/rr-math.js?v=ch4';
const bank = bankFor('cubehero'); export const LV = ['簡單', '中等', '困難'], loadBooks = bank.books;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* 一疊題目：同單元同難度洗牌後輪流出，整疊出完才會重複 */
export class Deck {
  constructor(units) { this.units = units; this.piles = new Map(); this.last = ''; }
  static async open(book, topics) { const all = await bank.books(), b = all.find(x => x.id === book) || all[0], u = b.units.filter(u => topics.includes(u.topic)), use = u.length ? u : b.units.slice(0, 2); return new Deck(await Promise.all(use.map(async u => ({ ...u, book: b.name, list: (await bank.topic(u.topic)).filter(q => Number.isInteger(q.answer)) })))); }
  /* 幫每間小屋挑單元，相鄰的小屋盡量不同單元，而且那個單元真的有這個難度的題目 */
  unitFor(level, not, rnd = Math.random) { const l = this.units.filter(u => u.list.some(q => q.level === level)), p = l.filter(u => u.topic !== not), a = p.length ? p : l.length ? l : this.units; return a[Math.floor(rnd() * a.length)]; }
  draw(u, level) { const k = u.topic + level; let p = this.piles.get(k); if (!p?.length) { p = u.list.filter(q => q.level === level); if (!p.length) p = [...u.list]; for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } if (p.length > 1 && p.at(-1).prompt === this.last) p.unshift(p.pop()); this.piles.set(k, p); } const q = p.pop(); this.last = q.prompt; return q; }
}
/* 答題畫面。結果：true 答對、false 答錯、null 先離開（不算作答） */
export class Quiz {
  constructor(el) { this.el = el; this.v = ''; el.innerHTML = `<div class="qz"><section><header><b class="qu"></b><i class="ql"></i><em class="qx"></em></header><div class="qp"></div><p class="qs" role="status"></p></section><section class="qr"><output class="qa"></output><div class="qk">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '−', 0, '⌫'].map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}</div><button type="button" class="qgo">送出答案</button><button type="button" class="qno">先離開</button></section></div>`; const $ = s => el.querySelector(s); Object.assign(this, { u: $('.qu'), l: $('.ql'), x: $('.qx'), p: $('.qp'), s: $('.qs'), a: $('.qa'), go: $('.qgo') });
    $('.qk').onclick = e => { const b = e.target.closest('button'); if (b) this.key(b.dataset.k); }; this.go.onclick = () => this.send(); $('.qno').onclick = () => this.end(null);
    addEventListener('keydown', e => { if (el.hidden) return; e.stopImmediatePropagation(); const k = /^\d$/.test(e.key) ? e.key : e.key === '-' ? '−' : e.key === 'Backspace' ? '⌫' : e.key; if (k === 'Enter') { e.preventDefault(); this.send(); } else if (k === 'Escape') this.end(null); else if (/^[\d−⌫]$/.test(k)) { e.preventDefault(); this.key(k); } }, true); }
  ask(q, unit, level, xp) { this.q = q; this.v = ''; this.busy = false; this.u.textContent = unit; this.l.textContent = '★'.repeat(level) + ' ' + LV[level - 1]; this.x.textContent = `答對得 ${xp} 經驗值`; this.p.innerHTML = `<div>${mathHtml(q.prompt, unit)}</div>`; this.s.textContent = '答案是整數'; this.s.className = 'qs'; this.el.hidden = false; this.draw(); this.fit(); return new Promise(r => { this.done = r; }); }
  /* 題目太長就把字縮小，不要超出框 */
  fit() { const c = this.p.firstChild; let n = 40; do this.p.style.fontSize = n + 'px'; while ((c.scrollWidth > this.p.clientWidth || c.offsetHeight > this.p.clientHeight) && (n -= 2) > 16); }
  key(k) { if (this.busy) return; if (k === '⌫') this.v = this.v.slice(0, -1); else if (k === '−') this.v = this.v[0] === '−' ? this.v.slice(1) : '−' + this.v; else if (this.v.replace('−', '').length < 6) this.v += k; this.draw(); }
  draw() { this.a.textContent = this.v || '　'; this.a.classList.toggle('no', !this.v); this.go.disabled = this.busy || !/\d/.test(this.v); }
  send() { if (this.busy || !/\d/.test(this.v)) return; this.busy = true; const ok = Number(this.v.replace('−', '-')) === this.q.answer; this.draw(); this.s.className = 'qs ' + (ok ? 'ok' : 'bad'); this.s.innerHTML = ok ? '答對了！' : '這次沒答對。' + (this.q.hint ? '提示：' + mathHtml(this.q.hint, this.u.textContent) : ''); setTimeout(() => this.end(ok), ok ? 1100 : 4200); if (!ok) this.go.textContent = '15 秒後小屋會換一題'; }
  /* 這節課結束：不管填到哪裡都關掉，不算作答 */
  close() { if (this.el.hidden) return; this.el.hidden = true; this.go.textContent = '送出答案'; const f = this.done; this.done = () => {}; f(null); }
  end(v) { if (this.el.hidden || (this.busy && v === null)) return; this.el.hidden = true; this.go.textContent = '送出答案'; this.done(v); }
}
/* 出題範圍：冊別與單元（名稱和課本相同） */
export async function picker(el, d, on) {
  let B; try { B = await bank.books(); } catch { el.innerHTML = '<p>題目範圍載入失敗，請重新整理。</p>'; return; } if (!B.some(b => b.id === d.book)) { d.book = B[0].id; d.topics = B[0].units.slice(0, 2).map(u => u.topic); }
  const draw = () => { const b = B.find(b => b.id === d.book); el.innerHTML = `<div class="pk">${B.map(x => `<button type="button" data-b="${x.id}" class="${x.id === d.book ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div><div class="pk un">${b.units.map(u => `<button type="button" data-t="${u.topic}" class="${d.topics.includes(u.topic) ? 'on' : ''}">${esc(u.label)}</button>`).join('')}</div><p>可以選多個單元，至少要選一個。</p>`; };
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b) { d.book = b.dataset.b; d.topics = B.find(x => x.id === d.book).units.slice(0, 2).map(u => u.topic); } else { const t = b.dataset.t, i = d.topics.indexOf(t); if (i < 0) d.topics.push(t); else if (d.topics.length > 1) d.topics.splice(i, 1); } draw(); on(); }; draw();
}
