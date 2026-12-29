/* iPhone 的全螢幕（各遊戲學生頁共用，一行就好）
     <script type="module" src="../live/full.js?v=fs1"></script>
   原因：iPhone 的瀏覽器沒有開放網頁全螢幕（requestFullscreen 只有影片能用），iPad、Android、電腦才有；有的裝置這個檔案什麼都不做。
   作法：Safari 在「整頁往下捲」時會自己收起網址列。平常遊戲頁不能捲，所以沒機會收。這裡讓頁面變高、請學生往上滑一下，收好以後把遊戲固定在畫面上，
   並擋住會讓網址列跑回來的拖曳。橫放時自動出現一次；之後按遊戲裡的全螢幕按鈕會再出現。
   網址列一定不要出現的話：Safari「分享 → 加入主畫面」，從主畫面打開就沒有網址列（join.html 有 apple-mobile-web-app-capable）。
   檢視：live/viewer.html 的「iPhone 全螢幕」；本機測試網址加 ?iphone=1 */
const root = document.documentElement, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), forced = local && new URLSearchParams(location.search).has('iphone');
const alone = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const phone = forced || (/iPhone|iPod/.test(navigator.userAgent) && !alone && !(root.requestFullscreen || root.webkitRequestFullscreen));
const CSS = `
html.cgc-tall { height: auto !important; overflow: auto !important; overscroll-behavior: none; }
html.cgc-tall > body { position: fixed !important; inset: 0; width: auto; height: auto !important; margin: 0; }
html.cgc-tall > body:not(.in-game) { overflow: hidden auto; } html.cgc-tall > body * { overscroll-behavior: contain; }
html.cgc-swipe { touch-action: pan-y !important; }
#cgcTall { width: 1px; height: calc(100vh + 900px); pointer-events: none; }
#cgcSwipe { position: fixed; inset: 0; z-index: 2147470000; display: grid; place-items: center; background: rgba(6, 14, 30, .9); color: #fff; font: 700 17px/1.6 "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif; text-align: center; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
#cgcSwipe .in { display: grid; justify-items: center; gap: 6px; padding: 8px 24px; max-width: 560px; } #cgcSwipe b { font-size: 1.5rem; } #cgcSwipe p { margin: 0; color: #c7d8f2; font-size: .92rem; font-weight: 500; }
#cgcSwipe .hand { height: 104px; font-size: 54px; line-height: 1; animation: cgc-up 1.5s ease-in-out infinite; } @keyframes cgc-up { 0% { transform: translateY(46px); opacity: 0; } 25% { opacity: 1; } 75%, 100% { transform: translateY(0); opacity: 0; } }
#cgcSwipe button { min-height: 44px; margin-top: 4px; padding: 0 22px; border: 2px solid #7fa8dc; border-radius: 12px; background: transparent; color: #dcebff; font: inherit; } 
@media (prefers-reduced-motion: reduce) { #cgcSwipe .hand { animation: none; } }`;
let box = null, best = 0, h0 = 0, done = false, timer = 0;
const wide = () => innerWidth > innerHeight, side = () => forced ? 1e9 : wide() ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
const full = () => innerHeight >= side() * (wide() ? .95 : .9);   // 網址列已經收起來了
const say = t => { const p = box?.querySelector('p'); if (p) p.textContent = t; };

function tall(on) { root.classList.toggle('cgc-tall', on); let s = document.getElementById('cgcTall'); if (on && !s) root.append(s = Object.assign(document.createElement('div'), { id: 'cgcTall' })); if (!on) { s?.remove(); scrollTo(0, 0); } }
function close(ok) { if (!box) return; box.remove(); box = null; clearInterval(timer); root.classList.remove('cgc-swipe'); done = ok; if (!ok) tall(false); dispatchEvent(new Event('resize')); }
/* 請學生往上滑；網址列收起來就自動關掉 */
export function openSwipe({ demo = false, host = root } = {}) {
  if (box) return; if (!document.getElementById('cgcFullCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'cgcFullCss', textContent: CSS }));
  box = document.createElement('section'); box.id = 'cgcSwipe'; box.setAttribute('role', 'dialog'); box.innerHTML = '<div class="in"><div class="hand" aria-hidden="true">👆</div><b>手指往上滑，收起網址列</b><p>畫面會變大，就像全螢幕。</p><button type="button">先不用</button></div>'; if (demo) box.style.position = 'absolute'; host.append(box); box.querySelector('button').onclick = () => { try { if (!demo) sessionStorage.setItem('cgcFull.no', '1'); } catch { /* 略過 */ } close(false); };
  if (demo) return; h0 = innerHeight; tall(true); root.classList.add('cgc-swipe'); scrollTo(0, 0); let y = 0, calm = 0, tries = 0;
  timer = setInterval(() => {
    const now = scrollY; calm = now === y ? calm + 1 : 0; y = now; if (now < 20 || calm < 3) return;   // 等慣性捲動停下來
    if (full() || innerHeight >= h0 + 24) { best = innerHeight; close(true); return; }
    if (tries++ > 2) { say('這個瀏覽器收不起網址列，可以直接玩。用 Safari 開啟，或「分享 → 加入主畫面」後從主畫面打開，就沒有網址列。'); box.querySelector('button').textContent = '直接開始'; } else say('再往上滑一次，滑長一點。'); calm = 0; scrollTo(0, 0); y = 0;
  }, 100);
}
/* 收好以後：在不能捲的地方拖曳，不可以帶動整頁，不然網址列又會出來。清單、滑桿照常 */
const inner = e => { for (let n = e.target; n instanceof Element && n !== root; n = n.parentElement) { if (n.matches('input, select, textarea')) return true; if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; } return false; };

if (phone) {
  for (const [name, content] of [['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-status-bar-style', 'black-translucent']]) if (!document.querySelector(`meta[name="${name}"]`)) document.head.append(Object.assign(document.createElement('meta'), { name, content }));
  document.addEventListener('touchmove', e => { if (done && !box && e.cancelable && !inner(e)) e.preventDefault(); }, { passive: false });
  document.addEventListener('click', e => { if (e.target.closest?.('#fsBtn, #joinFsBtn, .ml-fs')) openSwipe(); }, true);
  /* 標題結束、手機橫放、網址列還在：自動出現一次 */
  let no = false; try { no = sessionStorage.getItem('cgcFull.no') === '1'; } catch { /* 略過 */ }
  if (!no) { const t = setInterval(() => { if (document.getElementById('cgcTitle') || !wide()) return; clearInterval(t); if (!full()) openSwipe(); }, 400); }
}
