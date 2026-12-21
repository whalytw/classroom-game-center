/* 礦車競速 — 3D 模型、貼圖、音效的離線快取（Service Worker）
   只管 math-railway-race 網站上的素材（網址開頭是 ?base=…）和這裡 assets/ 資料夾的模型：第一次從網路下載後存在平板裡，
   之後重新整理、下一節課、換地形都直接從平板讀，不再跟教室 Wi‑Fi 搶頻寬。
   遊戲程式本身（js、html）不經過這裡，照一般方式更新。
   ?v= 是素材清單的版本：版本換了就丟掉舊的快取重新存。 */
const params = new URL(self.location.href).searchParams;
const BASE = params.get('base') || '';
const LOCAL = new URL('./assets/', self.location.href).href;
const NAME = 'rr-assets-' + (params.get('v') || '1');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rr-assets-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !(req.url.startsWith(LOCAL) || (BASE && req.url.startsWith(BASE))) || req.headers.has('range')) return;
  e.respondWith((async () => {
    const cache = await caches.open(NAME);
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && (res.type === 'cors' || res.type === 'basic')) cache.put(req, res.clone()).catch(() => { /* 空間不夠就不存 */ });
    return res;
  })());
});

