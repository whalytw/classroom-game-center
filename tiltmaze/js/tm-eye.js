/* 滾球迷宮 — 視角控制：俯角（45～90 度）、逆／順時針旋轉地圖、1.0～2.0 倍拉近的推桿。放在搖桿的另一側，邊玩邊調
   都用自己的手指編號處理，另一隻手正按著搖桿也能同時操作。鏡頭怎麼平滑地移過去，由 tm-scene.js 的 steer() 負責 */
export const DIPS = [90, 85, 75, 60, 45], ZMAX = 2;
const TAP = Math.PI / 4, HOLD = 300;   // 點一下轉 45 度；按住超過 0.3 秒就一直轉到放開
export class EyePad {
  /* keep(k, v)：記住選擇（'dip'、'zoom'）；now：上次的選擇；on(k)：有變動時通知 */
  constructor(box, view, { keep = () => {}, dip = 90, zoom = 1, on = () => {} } = {}) {
    this.box = box; this.view = view; this.d = 90; this.z = 1; this.keep = keep; this.on = on; box.classList.add('tm-eye');
    box.innerHTML = `<div class="dip"><button type="button" class="now" aria-haspopup="true" aria-expanded="false"><small>俯角</small><b></b></button><div class="pop hidden" role="group" aria-label="俯角">${DIPS.map(d => `<button type="button" data-dip="${d}">${d}°</button>`).join('')}</div></div>
      <div class="zoom" role="slider" tabindex="0" aria-label="拉近" aria-valuemin="1" aria-valuemax="2"><b></b><span><i></i><em></em></span></div>
      <button type="button" class="north" aria-label="地圖轉回原來的方向">轉正</button>
      <div class="rot"><button type="button" data-rot="1" aria-label="地圖逆時針轉">↺</button><button type="button" data-rot="-1" aria-label="地圖順時針轉">↻</button></div>`;
    this.pop = box.querySelector('.pop'); this.bar = box.querySelector('.zoom'); this.rail = this.bar.querySelector('span'); this.setDip(DIPS.includes(dip) ? dip : 90, true); this.setZoom(zoom >= 1 && zoom <= ZMAX ? zoom : 1, true); this.paint();
    box.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); box.addEventListener('contextmenu', e => e.preventDefault());
    this.bar.addEventListener('pointerdown', e => { this.drag = e.pointerId; this.rect = this.rail.getBoundingClientRect(); this.slide(e.clientY); });
    addEventListener('pointermove', e => { if (e.pointerId === this.drag) this.slide(e.clientY); }, { capture: true });
    this.bar.addEventListener('keydown', e => { const d = { ArrowUp: .1, ArrowRight: .1, ArrowDown: -.1, ArrowLeft: -.1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); this.setZoom(this.z + d); } });
    for (const b of box.querySelectorAll('button')) {   // 用按下的瞬間反應；鍵盤的 Enter、空白鍵走 click
      b.addEventListener('pointerdown', e => { if (e.button) return; this.hit = performance.now(); this.press(b, e.pointerId); }); b.addEventListener('click', e => { if (!e.detail && performance.now() - (this.hit || -1e9) > 700) { this.press(b, null); this.stop(); } });
    }
    const off = e => { if (e.pointerId === this.drag) this.drag = null; if (e.pointerId === this.turning) this.stop(); }; for (const t of ['pointerup', 'pointercancel']) addEventListener(t, off, { capture: true });
    addEventListener('pointerdown', e => { if (!box.contains(e.target)) this.open(false); }, { capture: true }); const halt = () => { this.drag = null; this.stop(); }; addEventListener('blur', halt); document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); });
  }
  press(b, id) {
    if (b.dataset.dip) { this.setDip(Number(b.dataset.dip)); this.open(false); } else if (b.classList.contains('now')) this.open(this.pop.classList.contains('hidden'));
    else if (b.classList.contains('north')) { this.stop(); this.view.faceFront(); this.paint(); }
    else if (b.dataset.rot) { this.stop(); const d = -Number(b.dataset.rot); this.view.turnBy(d * TAP); this.turning = id; b.classList.add('down'); this.wait = setTimeout(() => { this.view.spin = d; }, HOLD); this.paint(); }   // 地圖逆時針轉＝鏡頭順時針繞
  }
  stop() { clearTimeout(this.wait); this.view.spin = 0; this.turning = null; this.box.querySelectorAll('.down').forEach(b => b.classList.remove('down')); }
  open(on) { this.pop.classList.toggle('hidden', !on); this.box.querySelector('.now').setAttribute('aria-expanded', on); }
  slide(y) { const r = this.rect; this.setZoom(1 + (ZMAX - 1) * Math.min(1, Math.max(0, (r.bottom - y) / r.height))); }
  setDip(d, first) { this.d = d; this.view.setDip(d); if (!first) { this.keep('dip', d); this.on('dip'); } this.paint(); }
  setZoom(z, first) { z = Math.round(Math.min(ZMAX, Math.max(1, z)) * 10) / 10; if (z === this.z) return; this.z = z; this.view.setZoom(z); if (!first) { this.keep('zoom', z); this.on('zoom'); } this.paint(); }
  paint() {
    const q = s => this.box.querySelector(s), k = (this.z - 1) / (ZMAX - 1); q('.now b').textContent = this.d + '°'; this.pop.querySelectorAll('button').forEach(b => b.classList.toggle('on', Number(b.dataset.dip) === this.d));
    this.bar.querySelector('b').textContent = this.z.toFixed(1) + 'x'; this.bar.setAttribute('aria-valuenow', this.z); this.bar.setAttribute('aria-valuetext', this.z.toFixed(1) + ' 倍'); this.rail.style.setProperty('--k', k); q('.north').classList.toggle('off', !this.view.want.ang);
  }
}
