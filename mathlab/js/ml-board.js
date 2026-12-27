/* 數學實驗室 — 學生平板上的講解頁：用題目代號重建老師正在講的那一題，再疊上筆跡（live/student.js 開啟） */
import { ReviewZone } from './ml-review.js?v=ml17';
import { InkView } from '../../live/ink-view.js?v=lv1';
const LG = window.LG, M = LG.ml, $ = id => document.getElementById(id);
LG.settings.load(); LG.game = { zones: [], paused: false, best: 0 }; LG.mascot.preload();
const zone = new ReviewZone($('rvZones')), view = new InkView($('rvInk')), body = document.querySelector('.rv-body');
const quiet = th => { LG.settings.set('fx', 'lite'); LG.settings.set('volume', 0); if (th) { LG.settings.set('theme', th); LG.applyTheme(th); } LG.game.zones = [zone, zone, zone]; }; quiet();
let was = '', key = '', size = '', pg0 = {}, last = performance.now();
const frame = t => { const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; try { zone.update(dt); } catch (e) { console.error(e); } requestAnimationFrame(frame); }; requestAnimationFrame(frame);
window.showBoard = ({ pg, s }) => {
  body.style.width = pg.w + 'px'; body.style.height = pg.h + 'px'; body.classList.toggle('swap', !!pg.sw);
  const z = pg.w + 'x' + pg.h, j = JSON.stringify(pg), k = pg.i + pg.cfg + pg.th + z;
  if (j !== was) {
    was = j;
    if (k !== key || (pg0.an && !pg.an)) { key = k; pg0 = {}; quiet(pg.th); const R = LG.bank.rebuild(JSON.parse(pg.i)); if (R) zone.show(R, JSON.parse(pg.cfg)); else zone.clearScreen(); }
    if (pg.ht && !pg0.ht) zone.hint(); if (pg.an && !pg0.an) zone.answerOn(); if (Number(pg.k) !== zone.stepK) zone.stepTo(Number(pg.k)); pg0 = pg;
  }
  if (z !== size) { size = z; view.ink.resize(); } view.show(s);
};
