/* 錯題檢討：依答錯人次排序，點一題放大，和其他遊戲一樣可以手寫講解（板書工具 live/ink.js） */
import { mathHtml } from '../../railway/js/rr-math.js?v=ch3';
import { Ink } from '../../live/ink.js?v=lv3';
import { textBox } from '../../live/fit.js?v=lv3';
import { esc } from './ch-common.js?v=ch3';
const $ = i => document.getElementById(i), COL = [['#ffffff', '白'], ['#ff4d5e', '紅'], ['#ffc233', '黃'], ['#3ddc84', '綠'], ['#3fa9ff', '藍']], fmt = v => String(v ?? '').replace(/^-/, '−'), pct = E => Math.round(E.wrong / E.seen * 100), KEY = 'ch.reviewSwap', get = k => { try { return localStorage.getItem(k); } catch { return null; } };
export class Review {
  /* logs() 全部作答、gid() 這一場 */
  constructor({ logs, gid }) {
    Object.assign(this, { logs, gid, scope: 'game', L: [], i: 0, pages: new Map() }); const ink = this.ink = new Ink($('wqInk')); ink.color = COL[1][0]; ink.onChange = () => this.sync();
    $('wqColors').innerHTML = COL.map(([c, n]) => `<button type="button" class="bv-color" data-c="${c}" style="--c:${c}" title="${n}">${n}</button>`).join(''); $('wqColors').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { ink.color = b.dataset.c; ink.mode = 'pen'; this.sync(); } };
    $('wqWidth').oninput = e => { ink.width = Number(e.target.value); this.sync(); }; $('wqEraser').onclick = () => { ink.mode = ink.mode === 'eraser' ? 'pen' : 'eraser'; this.sync(); }; $('wqUndo').onclick = () => ink.undo(); $('wqRedo').onclick = () => ink.redo(); $('wqClear').onclick = () => ink.clear();
    /* 題目區與手寫區左右互換：已寫的筆跡跟著移過去 */
    const body = this.body = $('wq').querySelector('.bv-body'); let swap = get(KEY) === '1'; body.classList.toggle('swap', swap); $('wqSwap').onclick = () => { swap = !swap; body.classList.toggle('swap', swap); try { localStorage.setItem(KEY, swap ? '1' : '0'); } catch { /* 略過 */ } const f = s => { if (s.pts?.length) { const d = s.pts[0][0] < .5 ? .5 : -.5; s.pts.forEach(p => { p[0] += d; }); } }; for (const p of this.pages.values()) { p.strokes.forEach(f); p.redo.forEach(f); } ink.redraw(); };
    $('wrong').addEventListener('click', e => { const s = e.target.closest('[data-scope]'), w = e.target.closest('[data-w]'); if (s) { this.scope = s.dataset.scope; this.draw(); } else if (w) this.open(Number(w.dataset.w)); });
    $('wqShow').onclick = () => { $('wqChoices').querySelector('.ans')?.classList.remove('hidden'); $('wqShow').disabled = true; }; $('wqPrev').onclick = () => this.open(this.i - 1); $('wqNext').onclick = () => this.open(this.i + 1); $('wqClose').onclick = () => { $('wq').classList.add('hidden'); this.draw(); };
    addEventListener('keydown', e => { if (!this.on) return; if (e.key === 'Escape') $('wqClose').click(); else if (e.key === 'ArrowLeft') this.open(this.i - 1); else if (e.key === 'ArrowRight') this.open(this.i + 1); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) ink.redo(); else ink.undo(); } });
  }
  get on() { return !$('wq').classList.contains('hidden'); }
  /* 每筆作答：{ s 座號, q 題目, a 正解, c 學生的答案, u 單元, d 難度 } */
  records(all) { return Object.values(this.logs()).flatMap(G => Object.entries(G || {}).filter(([g]) => all || g === this.gid()).flatMap(([, r]) => Object.values(r || {}).filter(x => typeof x?.q === 'string'))); }
  entries(all = this.scope === 'all') { const M = new Map(); for (const r of this.records(all)) { let E = M.get(r.q); if (!E) M.set(r.q, E = { q: r.q, a: r.a, u: r.u || '', seen: 0, wrong: 0, picks: new Map(), seats: [] }); E.seen++; if (r.c === r.a) continue; E.wrong++; E.picks.set(String(r.c), (E.picks.get(String(r.c)) || 0) + 1); if (!E.seats.includes(r.s)) E.seats.push(r.s); } return [...M.values()].filter(E => E.wrong).sort((a, b) => b.wrong - a.wrong || b.wrong / b.seen - a.wrong / a.seen); }
  /* 各單元答對率 */
  units() { const M = new Map(); for (const r of this.records(false)) { const e = M.get(r.u) || { u: r.u, q: 0, ok: 0 }; e.q++; if (r.c === r.a) e.ok++; M.set(r.u, e); } return [...M.values()].sort((a, b) => a.ok / a.q - b.ok / b.q); }
  draw() {
    if (this.on) return; const L = this.L = this.entries(), seg = (k, t) => `<button type="button" data-scope="${k}" class="${this.scope === k ? 'on' : ''}">${t}</button>`, head = `<div class="bh-whead"><div class="bh-seg small">${seg('game', '這一節課')}${seg('all', '全部紀錄')}</div><span>依答錯人次排序・點一題放大到全班一起看，可以手寫講解</span></div>`;
    $('wrong').innerHTML = head + (L.length ? L.slice(0, 40).map((E, i) => `<button type="button" class="bh-witem" data-w="${i}"><span class="rk">${i + 1}</span><span class="wbody"><em>${esc(E.u)}</em><span class="wq">${mathHtml(E.q, E.u)}</span></span><span class="wcnt"><b>${E.wrong}</b><small>人次答錯（${pct(E)}%）<br>共作答 ${E.seen}</small><i style="width:${Math.round(E.wrong / L[0].wrong * 100)}%"></i></span></button>`).join('') : `<div class="bh-wempty">目前沒有答錯的題目 🎉<br><small>學生答錯的題目會依答錯人次列在這裡。</small></div>`);
  }
  open(i) {
    const L = this.L; if (!L.length) return; this.i = (i + L.length) % L.length; const E = L[this.i], was = this.on;
    $('wqMeta').innerHTML = `<span class="bv-rank">${this.i + 1}</span><span class="bv-unit">${esc(E.u)}</span><span class="bv-cnt">答錯 <b>${E.wrong}</b> 人次（${pct(E)}%）・共作答 ${E.seen}・座號 ${E.seats.sort((a, b) => a - b).join('、')}</span>`; $('wqPrev').disabled = $('wqNext').disabled = L.length < 2; $('wqShow').disabled = false; $('wqPrompt').innerHTML = mathHtml(E.q, E.u);
    $('wqChoices').innerHTML = '<small>大家填的錯誤答案</small>' + this.picks(E).slice(0, 8).map(([c, n]) => `<span class="pick">${esc(fmt(c))}<b>${n} 人次</b></span>`).join('') + `<span class="ans hidden">正解 <b>${esc(fmt(E.a))}</b></span>`;
    $('wq').classList.remove('hidden'); if (!this.pages.has(E.q)) this.pages.set(E.q, { strokes: [], redo: [] }); if (!was) this.ink.resize(); this.ink.setPage(this.pages.get(E.q)); this.sync();
  }
  picks(E) { return [...E.picks].sort((a, b) => b[1] - a[1]); }
  sync() { const k = this.ink; $('wqColors').querySelectorAll('.bv-color').forEach(b => b.classList.toggle('on', k.mode === 'pen' && b.dataset.c === k.color)); $('wqEraser').classList.toggle('on', k.mode === 'eraser'); const d = $('wqDot'), w = Math.max(4, k.width * 1.3); d.style.width = d.style.height = w + 'px'; d.style.background = k.mode === 'eraser' ? 'transparent' : k.color; d.style.borderColor = k.mode === 'eraser' ? '#fff' : k.color; $('wqUndo').disabled = !k.page.strokes.length; $('wqRedo').disabled = !k.page.redo.length; $('wqClear').disabled = !k.visible().length; }
  /* 同步到學生平板的內容（live/teacher.js） */
  page() { const E = this.L[this.i]; return !this.on || !E ? null : { q: E.q, u: E.u, a: fmt(E.a), c: this.picks(E).slice(0, 8).map(([c, n]) => [fmt(c), n]), show: $('wqShow').disabled, sw: this.body.classList.contains('swap'), f: textBox($('wqPrompt'), this.body) }; }
}
