/* 學生端的講解頁（賓果連線、滾球迷宮、礦車競速）：放在和老師視窗一樣大的 iframe 裡，再整個縮放，位置才會和老師的一致 */
import { InkView } from './ink-view.js?v=lv3';
import { fitTo } from './fit.js?v=lv3';
import { mathHtml } from '../railway/js/rr-math.js?v=lv3';
const $ = id => document.getElementById(id), G = { tilt: ['tiltmaze/css/tm-host.css', 'bv'], bingo: ['bingo/css/bg-host.css', 'bv'], rail: ['railway/css/rr-host.css', 'rv'] }[new URLSearchParams(location.search).get('g')] || ['tiltmaze/css/tm-host.css', 'bv'], p = G[1];
await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `../${G[0]}?v=${new URLSearchParams(location.search).get('v') || 'lv3'}`; l.onload = l.onerror = ok; document.head.prepend(l); });
$('q').className = p + '-q'; $('blank').className = p + '-blank'; $('ink').className = p + '-ink';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), view = new InkView($('ink')); let was = '', size = '';
window.showBoard = ({ pg, s }) => {
  const body = $('body'); body.className = p + '-body' + (pg.sw ? ' swap' : ''); body.style.width = pg.w + 'px'; body.style.height = pg.h + 'px';
  const j = JSON.stringify(pg); if (j !== was) {
    was = j; $('wqPrompt').innerHTML = mathHtml(pg.q, pg.u); const c = Object.values(pg.c || {});
    $('wqChoices').innerHTML = (c.length ? '<small>大家選的錯誤答案</small>' : '') + c.map(x => `<span class="pick">${esc(x?.[0])}<b>${Number(x?.[1]) || 0} 人次</b></span>`).join('') + `<span class="ans${pg.show ? '' : ' hidden'}">正解 <b>${esc(pg.a)}</b></span>`;
    const fit = () => { fitTo($('wqPrompt'), body, pg.f && Object.values(pg.f)); }; fit(); document.fonts?.ready.then(fit);
  }
  const z = pg.w + 'x' + pg.h; if (z !== size) { size = z; view.ink.resize(); } view.show(s);
};
