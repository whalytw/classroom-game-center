/* 滾球迷宮 — 教師頁的兩個視窗：選關卡（每顆星 50 關，有縮圖，可複選）與排順序（拖曳或按 ▲▼）
   get()＝目前設定；set(picks)＝改成這些關卡（順序就是陣列的順序）；關掉視窗時呼叫 done() */
import { levelsOf, infoOf, gearOf, starOf, starHTML, FAMS, GEARS, STARS } from './tm-levels.js?v=tm11';
import { poolOf, listOf, shuffled, starTag } from './tm-common.js?v=tm11';
import { Thumbs } from './tm-thumbs.js?v=tm11';
let thumbs = null; const img = (n, style) => `<img data-lv="${n}" data-theme="wood" data-style="${style}" alt="">`;
export const nameOf = n => `${n} 號 ${FAMS[infoOf(n).f]}`;
function dialog(cls, html, done) {
  const d = document.createElement('dialog'); d.className = 'th-dlg ' + cls; d.innerHTML = html; document.body.appendChild(d); thumbs ||= new Thumbs(400, 250);
  d.addEventListener('close', () => { thumbs.clear(); d.remove(); done(); }, { once: true }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); d.showModal(); return d;
}
/* 選關卡 */
export function openPicker(star, { get, set, done, quick }) {
  let gear = '', n = quick; const d = dialog('pick', `<header><h2>選關卡</h2><nav>${STARS.map(k => `<button type="button" data-star="${k}"></button>`).join('')}</nav><button type="button" class="bh-btn go" data-close>完成</button></header>
    <div class="tools"><b class="cnt"></b><button type="button" class="bh-btn small" data-do="all">全選</button><button type="button" class="bh-btn small ghost" data-do="none">清除這顆星</button><span class="q">隨機選 <input type="number" min="1" max="50" value="${n}"> 關 <button type="button" class="bh-btn small" data-do="rand">🎲 重抽</button></span><label>只看有 <select><option value="">全部機關</option>${['立體', '傳送點', '風扇', ...GEARS].map(g => `<option>${g}</option>`).join('')}</select></label></div><div class="grid"></div>`, done);
  const grid = d.querySelector('.grid'), others = () => get().picks.filter(k => starOf(k) !== star), shown = () => levelsOf(star).filter(k => !gear || gearOf(k).split('・').includes(gear));
  const mark = () => { const s = get(), p = poolOf(s, star); d.querySelector('.cnt').innerHTML = `${starHTML(star)} ${p.length ? `已選 <i>${p.length}</i> 關` : '沒有選＝50 關都可能出現'}`; grid.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', p.includes(Number(b.dataset.n)))); d.querySelectorAll('nav button').forEach(b => { const k = Number(b.dataset.star), c = poolOf(s, k).length; b.innerHTML = starTag(k) + (c ? `<small>${c}</small>` : ''); b.classList.toggle('on', k === star); b.classList.toggle('off', !s.stars.includes(k)); }); };
  const draw = () => { thumbs.clear(); grid.scrollTop = 0; const st = get().style; grid.innerHTML = shown().map(k => `<button type="button" data-n="${k}">${img(k, st)}<b>${nameOf(k)}</b><small>${gearOf(k) || '沒有機關'}</small></button>`).join('') || '<p>這顆星沒有這種機關的關卡。</p>'; mark(); thumbs.watch(grid); };
  d.querySelector('nav').onclick = e => { const b = e.target.closest('[data-star]'); if (b) { star = Number(b.dataset.star); draw(); } };
  grid.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const k = Number(b.dataset.n), p = get().picks; set(p.includes(k) ? p.filter(x => x !== k) : [...p, k], star); mark(); };
  d.querySelector('select').onchange = e => { gear = e.target.value; draw(); }; d.querySelector('input').onchange = e => { n = Math.min(50, Math.max(1, Math.round(Number(e.target.value)) || 1)); e.target.value = n; };
  d.querySelector('.tools').onclick = e => { const a = e.target.dataset.do; if (!a) return; if (a === 'none') set(others(), star); else { const mine = poolOf(get(), star), add = a === 'all' ? [...mine, ...shown().filter(k => !mine.includes(k))] : shuffled(shown()).slice(0, n).sort((x, y) => x - y); set([...others(), ...add], star); } mark(); };
  draw();
}
/* 排順序：只列出勾選星級裡選到的關卡 */
export function openOrder({ get, set, done }) {
  const d = dialog('order', `<header><h2>排關卡順序</h2><span class="tip">拖曳左邊的 ☰，或按 ▲▼ 調整</span><button type="button" class="bh-btn small" data-do="easy">由易到難排一次</button><button type="button" class="bh-btn small" data-do="rand">🎲 打亂一次</button><button type="button" class="bh-btn go" data-close>完成</button></header><ol></ol>`, done), box = d.querySelector('ol');
  const keep = L => { const s = get(), rest = s.picks.filter(n => !L.includes(n)); set([...L, ...rest.filter(n => !listOf(s).includes(n))]); };
  const draw = () => { thumbs.clear(); const L = listOf(get()), st = get().style; box.innerHTML = L.map((n, i) => `<li data-n="${n}"><i class="grip" title="拖曳">☰</i><em>${i + 1}</em>${img(n, st)}<span><b>${nameOf(n)}</b>${starTag(starOf(n))}<small>${gearOf(n)}</small></span><button type="button" data-up${i ? '' : ' disabled'}>▲</button><button type="button" data-down${i < L.length - 1 ? '' : ' disabled'}>▼</button><button type="button" data-del title="不玩這一關">✕</button></li>`).join('') || '<p>還沒有選關卡。</p>'; thumbs.watch(box); };
  const order = () => [...box.children].map(li => Number(li.dataset.n)).filter(Boolean);
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; const L = order(), i = L.indexOf(Number(b.closest('li').dataset.n)); if ('del' in b.dataset) L.splice(i, 1); else { const j = 'up' in b.dataset ? i - 1 : i + 1; [L[i], L[j]] = [L[j], L[i]]; } if ('del' in b.dataset) set(get().picks.filter(n => n !== Number(b.closest('li').dataset.n))); else keep(L); const y = box.scrollTop; draw(); box.scrollTop = y; };
  d.querySelector('header').onclick = e => { const a = e.target.dataset.do; if (a) { const L = order(); keep(a === 'easy' ? L.sort((x, y) => x - y) : shuffled(L)); draw(); } };
  box.onpointerdown = e => {
    const li = e.target.closest('.grip')?.closest('li'); if (!li) return; e.preventDefault(); li.classList.add('drag'); box.setPointerCapture(e.pointerId);
    const move = v => { const r = box.getBoundingClientRect(); if (v.clientY < r.top + 40) box.scrollTop -= 12; if (v.clientY > r.bottom - 40) box.scrollTop += 12; const o = [...box.children].find(q => q !== li && v.clientY > q.getBoundingClientRect().top && v.clientY < q.getBoundingClientRect().bottom); if (o) { const q = o.getBoundingClientRect(), after = li.compareDocumentPosition(o) & 4; if (after ? v.clientY > q.top + q.height / 2 : v.clientY < q.top + q.height / 2) box.insertBefore(li, after ? o.nextSibling : o); } };
    const end = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', end); box.removeEventListener('pointercancel', end); li.classList.remove('drag'); keep(order()); const y = box.scrollTop; draw(); box.scrollTop = y; };
    box.addEventListener('pointermove', move); box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  };
  draw();
}
