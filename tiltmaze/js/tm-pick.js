/* 滾球迷宮 — 教師頁的兩個視窗：選關卡（每顆星 50 關，有縮圖，可複選）與排順序（拖曳或按 ▲▼）
   get()＝目前設定；set(picks)＝改成這些關卡（順序就是陣列的順序）；關掉視窗時呼叫 done() */
import { levelsOf, infoOf, gearOf, starOf, starHTML, FAMS, GEARS, STARS, OFFS } from './tm-levels.js?v=tm19';
import { poolOf, listOf, shuffled, starTag } from './tm-common.js?v=tm19';
import { Thumbs } from './tm-thumbs.js?v=tm19';
let thumbs = null; const img = (n, s) => `<img data-lv="${n}" data-theme="wood" data-style="${s.style}" data-off="${s.off}" alt="">`;
export const nameOf = n => `${n} 號 ${FAMS[infoOf(n).f]}`;
function dialog(cls, html, done) {
  const d = document.createElement('dialog'); d.className = 'th-dlg ' + cls; d.innerHTML = html; document.body.appendChild(d); thumbs ||= new Thumbs(400, 250);
  d.addEventListener('close', () => { thumbs.clear(); d.remove(); done(); }, { once: true }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); d.showModal(); return d;
}
/* 選關卡 */
export function openPicker(star, { get, set, done, quick, off }) {
  let gear = '', n = quick; const d = dialog('pick', `<header><h2>選關卡</h2><nav>${STARS.map(k => `<button type="button" data-star="${k}"></button>`).join('')}</nav><button type="button" class="bh-btn go" data-close>完成</button></header>
    <div class="tools"><b class="cnt"></b><button type="button" class="bh-btn small" data-do="all">全選</button><button type="button" class="bh-btn small ghost" data-do="none">清除這顆星</button><span class="q">隨機選 <input type="number" min="1" max="50" value="${n}"> 關 <button type="button" class="bh-btn small" data-do="rand">🎲 重抽</button></span><label>只看有 <select><option value="">全部機關</option>${['立體', '傳送點', '風扇', ...GEARS].map(g => `<option>${g}</option>`).join('')}</select></label></div><div class="offs"><b>出現的元素</b>${Object.entries(OFFS).map(([k, [t]]) => `<label><input type="checkbox" data-off="${k}"${get().off.includes(k) ? '' : ' checked'}>${t}</label>`).join('')}</div><div class="grid"></div>`, done);
  d.querySelector('.offs').onchange = () => { off([...d.querySelectorAll('.offs input')].filter(q => !q.checked).map(q => q.dataset.off)); const y = grid.scrollTop; draw(); grid.scrollTop = y; };
  const grid = d.querySelector('.grid'), others = () => get().picks.filter(k => starOf(k) !== star), shown = () => levelsOf(star).filter(k => !gear || gearOf(k, get().off).split('・').includes(gear));
  const mark = () => { const s = get(), p = poolOf(s, star); d.querySelector('.cnt').innerHTML = `${starHTML(star)} ${p.length ? `已選 <i>${p.length}</i> 關` : '沒有選＝50 關都可能出現'}`; grid.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', p.includes(Number(b.dataset.n)))); d.querySelectorAll('nav button').forEach(b => { const k = Number(b.dataset.star), c = poolOf(s, k).length; b.innerHTML = starTag(k) + (c ? `<small>${c}</small>` : ''); b.classList.toggle('on', k === star); b.classList.toggle('off', !s.stars.includes(k)); }); };
  const draw = () => { thumbs.clear(); grid.scrollTop = 0; const st = get(); grid.innerHTML = shown().map(k => `<button type="button" data-n="${k}">${img(k, st)}<b>${nameOf(k)}</b><small>${gearOf(k, st.off) || '沒有機關'}</small></button>`).join('') || '<p>這顆星沒有這種機關的關卡。</p>'; mark(); thumbs.watch(grid); };
  d.querySelector('nav').onclick = e => { const b = e.target.closest('[data-star]'); if (b) { star = Number(b.dataset.star); draw(); } };
  grid.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const k = Number(b.dataset.n), p = get().picks; set(p.includes(k) ? p.filter(x => x !== k) : [...p, k], star); mark(); };
  d.querySelector('select').onchange = e => { gear = e.target.value; draw(); }; d.querySelector('input').onchange = e => { n = Math.min(50, Math.max(1, Math.round(Number(e.target.value)) || 1)); e.target.value = n; };
  d.querySelector('.tools').onclick = e => { const a = e.target.dataset.do; if (!a) return; if (a === 'none') set(others(), star); else { const mine = poolOf(get(), star), add = a === 'all' ? [...mine, ...shown().filter(k => !mine.includes(k))] : shuffled(shown()).slice(0, n).sort((x, y) => x - y); set([...others(), ...add], star); } mark(); };
  draw();
}
/* 排順序：只列出勾選星級裡選到的關卡 */
export function openOrder({ get, set, done }) {
  const d = dialog('order', `<header><h2>排關卡順序</h2><span class="tip">按住卡片拖到想要的位置，或按 ▲▼ 調整</span><button type="button" class="bh-btn small" data-do="easy">由易到難排一次</button><button type="button" class="bh-btn small" data-do="rand">🎲 打亂一次</button><button type="button" class="bh-btn go" data-close>完成</button></header><ol></ol>`, done), box = d.querySelector('ol');
  const keep = L => { const s = get(), rest = s.picks.filter(n => !L.includes(n)); set([...L, ...rest.filter(n => !listOf(s).includes(n))]); };
  const draw = () => { thumbs.clear(); const L = listOf(get()), st = get(); box.innerHTML = L.map((n, i) => `<li data-n="${n}"><i class="grip" title="拖曳">☰</i><em>${i + 1}</em>${img(n, st)}<span><b>${nameOf(n)}</b>${starTag(starOf(n))}<small>${gearOf(n, st.off)}</small></span><button type="button" data-up${i ? '' : ' disabled'}>▲</button><button type="button" data-down${i < L.length - 1 ? '' : ' disabled'}>▼</button><button type="button" data-del title="不玩這一關">✕</button></li>`).join('') || '<p>還沒有選關卡。</p>'; thumbs.watch(box); };
  const order = () => [...box.children].map(li => Number(li.dataset.n)).filter(Boolean);
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; const L = order(), i = L.indexOf(Number(b.closest('li').dataset.n)); if ('del' in b.dataset) L.splice(i, 1); else { const j = 'up' in b.dataset ? i - 1 : i + 1; [L[i], L[j]] = [L[j], L[i]]; } if ('del' in b.dataset) set(get().picks.filter(n => n !== Number(b.closest('li').dataset.n))); else keep(L); const y = box.scrollTop; draw(); box.scrollTop = y; };
  d.querySelector('header').onclick = e => { const a = e.target.dataset.do; if (a) { const L = order(); keep(a === 'easy' ? L.sort((x, y) => x - y) : shuffled(L)); draw(); } };
  /* 拖曳：滑鼠可以抓整張卡片，觸控抓左邊的 ☰（其他地方留給捲動）。抓起來的卡片跟著游標走，原本的位置留一個虛線空格，放開就落進空格 */
  box.onpointerdown = e => {
    const li = e.target.closest('li'); if (!li || e.button || e.target.closest('button') || (e.pointerType !== 'mouse' && !e.target.closest('.grip'))) return; e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, r0 = li.getBoundingClientRect(); let g = null, y = y0, x = x0, raf = 0; box.setPointerCapture(e.pointerId);
    const lift = () => { g = li.cloneNode(true); g.className = 'float'; g.style.cssText = `left:${r0.left}px;top:${r0.top}px;width:${r0.width}px;height:${r0.height}px`; d.append(g); li.classList.add('hole'); box.classList.add('sorting'); follow(); };
    const number = () => [...box.children].forEach((q, i) => { q.querySelector('em').textContent = i + 1; if (q === li) g.querySelector('em').textContent = i + 1; });
    /* 其他卡片讓位時滑過去，不要瞬間跳 */
    const place = before => { if (before === li || before === li.nextSibling) return; const L = [...box.children].filter(q => q !== li), was = L.map(q => q.getBoundingClientRect().top); box.insertBefore(li, before); L.forEach((q, i) => { const dy = was[i] - q.getBoundingClientRect().top; if (dy) q.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); }); number(); };
    const follow = () => {
      if (!g) return; const r = box.getBoundingClientRect(), pull = y < r.top + 50 ? (y - r.top - 50) / 4 : y > r.bottom - 50 ? (y - r.bottom + 50) / 4 : 0; if (pull) box.scrollTop += Math.max(-16, Math.min(16, pull));
      g.style.transform = `translate(${Math.max(-60, Math.min(60, (x - x0) * .35))}px, ${y - y0}px) rotate(1.2deg) scale(1.02)`; const c = r0.top + r0.height / 2 + y - y0, t = box.scrollTop - r.top;
      place([...box.children].find(q => q !== li && q.offsetTop + q.offsetHeight / 2 > c + t) || null); raf = requestAnimationFrame(follow);
    };
    const move = v => { x = v.clientX; y = v.clientY; if (!g && Math.hypot(x - x0, y - y0) > 4) lift(); };
    const end = () => {
      cancelAnimationFrame(raf); box.onpointermove = box.onpointerup = box.onpointercancel = null; if (!g) return; const f = g, q = li.getBoundingClientRect(); g = null;
      const fin = () => { f.remove(); box.classList.remove('sorting'); keep(order()); const top = box.scrollTop; draw(); box.scrollTop = top; }; f.animate([{ transform: f.style.transform }, { transform: `translate(${q.left - r0.left}px, ${q.top - r0.top}px)` }], { duration: 150, easing: 'ease-out', fill: 'forwards' }).finished.then(fin, fin);
    };
    box.onpointermove = move; box.onpointerup = box.onpointercancel = end;
  };
  draw();
}
