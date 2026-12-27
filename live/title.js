/* 遊戲標題畫面的播放程式（四個遊戲共用播放程式，每個遊戲各有自己的標題影片）
   <script src="../live/title.js?v=lv1" data-game="tilt" data-list="../live/preload/tilt.json?v=tm11"></script> 放在 <body> 最前面。
   影片的版本號跟著 title.js 網址上的 ?v= 走：只重做某個遊戲的影片時，改那個遊戲 join.html 的這一行就好。
   演出約 5.6 秒 → 循環動畫＋「觸控螢幕或按任意鍵開始」，至少再停 3 秒才會離開。
   遊戲本身的程式在背後照常啟動、連線、載入；data-list 清單裡的檔案也在這時先抓。同一個分頁重新整理時不再播。 */
(() => {
  const me = document.currentScript, game = me.dataset.game, base = new URL('.', me.src).href, qs = new URLSearchParams(location.search), HOLD = 3000, INTRO = 5600;
  // 標題還沒出現就先抓遊戲的檔案（一次 4 個、低優先，不和標題影片搶）；抓過的留在瀏覽器快取，遊戲要用時直接拿。清單裡的 {v} 換成網址上的版本號
  const list = me.dataset.list;
  if (list && !navigator.connection?.saveData) fetch(list).then(r => r.json()).then(urls => {
    const v = new URL(list, location.href).searchParams.get('v') || '', q = urls.map(u => u.replace('{v}', v)), next = () => { const u = q.shift(); if (u) fetch(u, { priority: 'low' }).then(r => r.arrayBuffer()).catch(() => {}).then(next); };
    for (let i = 0; i < 4; i++) next();
  }).catch(() => {});
  const key = `cgcTitle.${game}.${qs.get('t') || location.hash}`, demo = me.dataset.demo != null; let seen = false; try { seen = sessionStorage.getItem(key) === '1'; } catch { /* 略過 */ }
  if (!demo && (seen || (qs.has('notitle') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)))) return;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'title.css?v=lv1'; document.head.append(css);
  const V = new URL(me.src).search || '?v=lv1', img = `url("${base}titles/${game}.webp${V}")`, el = document.createElement('div'); el.id = 'cgcTitle'; el.style.cssText = 'position:fixed;inset:0;z-index:2147480000;background:#05060f';   // 樣式表還沒到之前先蓋住
  el.innerHTML = '<div class="bg"></div><div class="still"></div><video class="a" muted playsinline preload="auto"></video><video class="b" muted playsinline loop preload="auto"></video><div class="shine"></div><div class="hall">Classroom Game Center</div><div class="press"><b>觸控螢幕或按任意鍵開始</b></div>';
  const $ = s => el.querySelector(s), a = $('.a'), b = $('.b'), press = $('.press b'); $('.bg').style.backgroundImage = $('.still').style.backgroundImage = img;
  a.muted = b.muted = true; document.body.prepend(el);
  const shape = () => el.classList.toggle('fill', innerWidth / innerHeight > 1.45 && innerWidth / innerHeight < 1.86); shape(); addEventListener('resize', shape);
  let phase = 'wait', readyAt = 0, wanted = false, ac = null;
  const plain = () => { if (phase !== 'wait') return; phase = 'intro'; a.pause(); el.classList.add('css'); setTimeout(ready, INTRO); };   // 影片放不出來：靜態圖加動畫
  function ready() { if (phase !== 'intro') return; phase = 'ready'; readyAt = performance.now(); el.classList.add('ready'); if (!el.classList.contains('css')) { b.currentTime = 0; b.play().then(() => { b.classList.add('on'); setTimeout(() => a.classList.remove('on'), 120); }, () => { a.classList.remove('on'); el.classList.add('css'); }); } }
  a.onplaying = () => { if (phase === 'wait') { phase = 'intro'; a.classList.add('on'); setTimeout(ready, INTRO + 1500); } }; a.onended = ready; a.onerror = plain;
  const late = setTimeout(plain, 5000);   // 網路太慢，5 秒還播不了就用靜態圖版
  if (navigator.connection?.saveData || me.dataset.demo === 'still') plain(); else { a.src = `${base}titles/${game}-intro.mp4${V}`; b.src = `${base}titles/${game}-loop.mp4${V}`; a.play().catch(() => plain()); }
  function chime() {   // 開始音效（這時已經有觸控，瀏覽器才允許出聲）
    try { ac = ac || new AudioContext(); const t = ac.currentTime + .02, out = ac.createGain(); out.gain.value = .16; out.connect(ac.destination); [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .055; o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.55, s + .012); g.gain.exponentialRampToValueAtTime(.001, s + .7); o.connect(g).connect(out); o.start(s); o.stop(s + .75); }); setTimeout(() => ac.close(), 1600); } catch { /* 略過 */ }
  }
  function start() {
    if (phase !== 'ready' || wanted) return; wanted = true; el.classList.add('go'); press.textContent = '準備開始！'; chime();
    setTimeout(() => { phase = 'done'; clearTimeout(late); try { if (!demo) sessionStorage.setItem(key, '1'); } catch { /* 略過 */ } el.classList.add('out'); removeEventListener('keydown', keys, true); removeEventListener('resize', shape); setTimeout(() => { a.removeAttribute('src'); b.removeAttribute('src'); a.load(); b.load(); el.remove(); api.open = false; dispatchEvent(new Event('cgc-title-done')); }, 520); }, Math.max(250, HOLD - (performance.now() - readyAt)));
  }
  const keys = e => { if (phase === 'done' || ['Shift', 'Control', 'Alt', 'Meta', 'F5', 'F11', 'F12'].includes(e.key) || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); start(); };
  el.addEventListener('pointerup', start); el.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', keys, true);
  const api = window.cgcTitle = { open: true, get phase() { return phase; } };
})();
