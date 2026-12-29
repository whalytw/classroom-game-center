/* 滾球迷宮 — 關卡縮圖：用一個看不見的畫面依序畫，畫好的留著重複使用（教師頁選關、檢視工具共用）
   get(n, theme, style, 關掉的元素) 回傳圖片網址的 Promise；watch(容器) 只畫捲到看得見的 <img data-lv data-theme data-style> */
import { View } from './tm-scene.js?v=tm19';
import { levelAt } from './tm-levels.js?v=tm19';
export class Thumbs {
  constructor(w = 480, h = 300) { this.w = w; this.h = h; this.done = new Map(); this.queue = []; this.busy = false; this.view = null; this.seen = new IntersectionObserver(L => L.forEach(e => { const im = e.target; if (e.isIntersecting) this.fill(im); else this.drop(im); }), { rootMargin: '80px' }); }
  watch(box) { box.querySelectorAll('img[data-lv]').forEach(im => { const u = this.done.get(this.key(im.dataset.lv, im.dataset.theme, im.dataset.style, im.dataset.off)); if (u) { im.src = u; im.classList.add('ok'); } else this.seen.observe(im); }); }
  clear() { this.seen.disconnect(); this.queue.length = 0; }
  key(n, theme, style, off = '') { return [n, theme, style, off].join('|'); }
  fill(im) { const { lv, theme, style, off = '' } = im.dataset; if (im.src || this.queue.some(q => q.im === im)) return; this.queue.push({ im, n: Number(lv), theme, style, off }); this.run(); }
  drop(im) { const i = this.queue.findIndex(q => q.im === im); if (i >= 0) this.queue.splice(i, 1); }
  async run() {
    if (this.busy) return; this.busy = true;
    while (this.queue.length) { const q = this.queue.shift(); try { const u = await this.get(q.n, q.theme, q.style, q.off); q.im.src = u; q.im.classList.add('ok'); this.seen.unobserve(q.im); } catch (e) { console.warn('縮圖畫不出來', q.n, e); } await new Promise(r => setTimeout(r, 8)); }   // 每張之間讓出時間，捲動才不會卡
    this.busy = false;
  }
  async get(n, theme, style, off = '') {
    const k = this.key(n, theme, style, off); if (this.done.has(k)) return this.done.get(k);
    if (!this.view) { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;left:-4000px;top:0;width:${this.w}px;height:${this.h}px`; document.body.appendChild(c); this.view = new View(c, { quality: 1, style }); await this.view.setBall(0); }
    const v = this.view, lv = levelAt(n, undefined, off ? off.split(',') : []); v.style = style; if (!await v.setLevel(lv, theme)) return this.get(n, theme, style, off);
    lv.stations.forEach((_, i) => v.station(i, 'on')); v.showGoal(true, true); v.setBallAt({ x: lv.start[0], y: lv.start[1] }); v.render(.03); v.render(.03);
    const b = await new Promise(r => v.r.domElement.toBlob(r, 'image/jpeg', .85)), u = URL.createObjectURL(b); this.done.set(k, u); if (this.done.size > 240) { const o = this.done.keys().next().value; URL.revokeObjectURL(this.done.get(o)); this.done.delete(o); } return u;
  }
}
