/* 礦車競速 — 題目裡的向量符號
   題庫存的是純文字（a、AB、|a|…），顯示時才排成課本的樣子：
   向量是斜體字母、上方有向右的半邊箭號（AB 兩個字母共用一支）；線段與線段長上方畫橫線；直線、點、變數是斜體。
   只處理「平面向量」相關單元，其他單元原樣顯示，所以舊的作答紀錄、錯題檢討也會有箭號。 */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
.mv,.ms,.mi{font-family:"Times New Roman","Noto Serif","Liberation Serif",serif;font-style:italic;font-weight:inherit;font-size:1.08em}
.mv,.ms{position:relative;display:inline-block;line-height:1;white-space:nowrap}
.mv{margin:0 .05em}
.mv::before,.mv::after,.ms::before{content:"";position:absolute;background:currentColor;height:max(1.5px,.06em);border-radius:.04em}
.mv::before,.ms::before{left:.06em;right:0;bottom:1em}
.mv::after{right:0;bottom:1em;width:.27em;transform-origin:100% 50%;transform:rotate(36deg)}
.mv.lo::before,.mv.lo::after{bottom:.84em}
.mv.lo::before{left:-.04em;right:-.06em}.mv.lo::after{right:-.06em;width:.23em}`;
let styled = false;
function style() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const el = document.createElement('style'); el.textContent = CSS; document.head.append(el);
}
const vec = s => `<span class="mv${/[A-Z]/.test(s) ? '' : ' lo'}">${s}</span>`, seg = s => `<span class="ms">${s}</span>`, it = s => `<i class="mi">${s}</i>`;

export function mathHtml(text, unit = '') {
  const src = String(text ?? '');
  if (!String(unit).includes('平面向量')) return esc(src);
  style();
  let out = '', last = 0;
  for (const m of src.matchAll(/[A-Za-z]+/g)) {
    const w = m[0], before = src.slice(0, m.index), after = src.slice(m.index + w.length);
    let html;
    if (/^(cos|sin|tan)$/.test(w)) html = w;
    else if (/^[A-Z]{2}$/.test(w)) {
      if (/線段 $/.test(before) || /^ : [A-Z]{2}/.test(after) || /[A-Z]{2} : $/.test(before)) html = seg(w);
      else html = /直線 $/.test(before) ? it(w) : vec(w);
    } else if (/^[ab]$/.test(w)) html = after.startsWith('²') ? it(w) : vec(w);          // √(a² + b²) 的 a、b 是數
    else if (/^[a-z][ab]$/.test(w)) html = it(w[0]) + vec(w[1]);                            // xa + yb、a + kb、|ta|
    else if (/^[a-z][A-Z]{2}$/.test(w)) html = it(w[0]) + vec(w.slice(1));                  // tAB
    else html = it(w);                                                                      // 點、變數、三角形 ABC、ax + by
    out += esc(src.slice(last, m.index)) + html; last = m.index + w.length;
  }
  return (out + esc(src.slice(last))).replace(/\s*·\s*/g, ' ‧ ');
}
