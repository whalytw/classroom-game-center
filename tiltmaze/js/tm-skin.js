/* 滾球迷宮 — 把主題的配色、地板圖、吉祥物套到題目卡、結算、收藏冊和工具列（CSS 變數，樣式在 css/tm-join.css） */
import { THEMES, STYLES } from './tm-scene.js?v=tm17';
import { LOOK, bitImage } from './tm-show-kit.js?v=tm17';
const url = p => new URL(`../assets/${p}?v=tm17`, import.meta.url).href, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const texUrl = (id, part, style = 'pencil') => url(`tex/${STYLES[style]?.dir || ''}${id}-${part}.jpg`);
export const petUrl = id => url(`pets/${id}.webp`), mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
/* id 主題、style 畫風。夜色主題（霓虹、火山）用深色紙、亮色字 */
export function skin(el, id, style = 'pencil') {
  if (!LOOK[id]) id = 'wood'; if (el.dataset.th === id && el.dataset.look === style) return; const L = LOOK[id], dark = id === 'neon', ink = dark ? '#f2fbff' : mix(L.d, '#1a1026', .45);
  const v = { a: L.a, b: L.b, c: L.c, d: L.d, ink, night: mix(L.d, '#0a0818', .55), paper: dark ? '#1a1444' : mix('#fffcf4', L.a, .05), face: dark ? '#33298a' : mix(L.a, '#ffffff', .42), edge: dark ? '#35e4e0' : mix(L.a, L.d, .55), line: dark ? '#35e4e0' : ink, dim: dark ? '#b9b4ec' : mix(ink, '#ffffff', .28), soft: dark ? '#282062' : mix(L.b, '#ffffff', .72) };
  Object.assign(v, { faceHi: mix(v.face, '#ffffff', .34), deep: mix(v.d, '#000000', .15), aHi: mix(v.a, '#ffffff', .45), thin: mix(v.line, v.paper, .55), nightHi: mix(v.night, '#ffffff', .1) });
  for (const [k, c] of Object.entries(v)) el.style.setProperty('--' + k, c); el.style.setProperty('--floor', `url("${texUrl(id, 'floor', style)}")`); el.style.setProperty('--pet', `url("${petUrl(id)}")`); el.dataset.th = id; el.dataset.look = style;
}
/* 主題小紙片從一個元素噴出來（答對、新紀錄） */
export function confetti(box, id, n = 18) {
  const L = LOOK[id] || LOOK.wood; for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = Math.random() * 6.28, r = 90 + Math.random() * 230, c = L.pal[i % L.pal.length]; e.className = 'tj-bit'; e.style.cssText = `background-image:url(${bitImage(i % 3 ? L.bit : 'star', c, L.d)});--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * .7 - 60).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg;animation-delay:${(Math.random() * .12).toFixed(2)}s`; box.appendChild(e); setTimeout(() => e.remove(), 1400); }
}
export { LOOK, THEMES };
