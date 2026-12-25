/* 滾球迷宮：本機測試用的模擬資料庫（只在 localhost 且網址有 ?mock=1 時載入）
   資料存在 localStorage，分頁之間用 BroadcastChannel 同步；每個分頁是一位不同的匿名使用者。
   不檢查 Firebase 規則。
   每次寫入用 BroadcastChannel 廣播「寫了哪些路徑、什麼值」，各分頁套用到自己的資料上；localStorage 只給新開的分頁讀初始資料。
   （整棵資料樹互相覆蓋的話，開局時大螢幕和每台平板同時寫入，會有人的寫入被蓋掉。）管理頁的「建立房間」改用 ?mock=1&seed=1 的教師頁自動建立測試房間。 */
const KEY = 'tmMock.db';
const chan = new BroadcastChannel('tmMock');
const listeners = new Set();

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
let tree = load();

const parts = p => String(p).split('/').filter(Boolean);
/* 比照正式 Firebase 檢查路徑：鍵名不可含 . # $ [ ]；寫入的物件鍵名也一樣。
   空路徑只在 update 的「根節點多路徑寫入」允許（正式版由 tm-net.js 改用 ref(db)）。 */
const BAD = /[.#$[\]]/;
function checkPath(p, allowRoot) {
  if (typeof p !== 'string') throw new Error('mock: path 必須是字串');
  if (!p && !allowRoot) throw new Error('mock: 不可對空路徑讀寫（正式 Firebase 會拒絕）');
  for (const k of parts(p)) if (BAD.test(k)) throw new Error(`mock: 路徑含不合法字元：${p}`);
}
function checkKeys(v, where) {
  if (v === undefined) throw new Error(`mock: 寫入的值是 undefined：${where}（正式 Firebase 會拒絕）`);
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) { if (k !== '.sv' && BAD.test(k)) throw new Error(`mock: 鍵名含不合法字元：${where}/${k}`); checkKeys(x, where + '/' + k); }
}
function getAt(t, p) { let n = t; for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
function clean(v) {
  if (v == null) return null;
  if (typeof v !== 'object') return v;
  if (v['.sv'] === 'timestamp') return Date.now();
  const o = Array.isArray(v) ? {} : {};
  let any = false;
  for (const [k, x] of Object.entries(v)) { const c = clean(x); if (c !== null) { o[k] = c; any = true; } }
  return any ? o : null;
}
function setAt(p, v) {
  const ks = parts(p);
  v = clean(v);
  if (!ks.length) { tree = v || {}; return; }
  let n = tree;
  for (let i = 0; i < ks.length - 1; i++) {
    if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {};
    n = n[ks[i]];
  }
  const last = ks[ks.length - 1];
  if (v === null) delete n[last]; else n[last] = v;
  prune(tree);
}
function prune(n) {
  if (!n || typeof n !== 'object') return;
  for (const k of Object.keys(n)) { prune(n[k]); if (n[k] && typeof n[k] === 'object' && !Object.keys(n[k]).length) delete n[k]; }
}
function commit(ops) {
  localStorage.setItem(KEY, JSON.stringify(tree));
  chan.postMessage(ops);
  fire();
}
/* 時間戳記先換成實際數字，各分頁套用的值才會一樣 */
function apply(ops) { ops.forEach(([p, v]) => setAt(p, v)); }
function write(ops) { ops = ops.map(([p, v]) => [p, clean(v)]); apply(ops); commit(ops); }
function fire() {
  for (const l of listeners) {
    const v = getAt(tree, l.path);
    const s = JSON.stringify(v);
    if (s !== l.last) { l.last = s; try { l.cb(v == null ? null : JSON.parse(s)); } catch (e) { console.error(e); } }
  }
}
chan.onmessage = e => {
  if (Array.isArray(e.data)) { apply(e.data); localStorage.setItem(KEY, JSON.stringify(tree)); } else tree = load();
  fire();
};

export function mockNet() {
  let uid = sessionStorage.getItem('tmMock.uid');
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('tmMock.uid', uid); }
  const delay = () => new Promise(r => setTimeout(r, 20));
  return {
    mock: true,
    async signIn() { await delay(); return uid; },
    async get(p) { checkPath(p); await delay(); const v = getAt(tree, p); return v == null ? null : JSON.parse(JSON.stringify(v)); },
    async set(p, v) { checkPath(p); checkKeys(v, p); await delay(); write([[p, v]]); },
    async update(p, obj) { checkPath(p, true); for (const [k, v] of Object.entries(obj)) { checkPath(k); checkKeys(v, k); } await delay(); write(Object.entries(obj).map(([k, v]) => [parts(p).concat(parts(k)).join('/'), v])); },
    async remove(p) { checkPath(p); await delay(); write([[p, null]]); },
    on(p, cb) {
      checkPath(p);
      const l = { path: p, cb, last: undefined };
      listeners.add(l);
      setTimeout(() => { const v = getAt(tree, p); l.last = JSON.stringify(v); cb(v == null ? null : JSON.parse(l.last)); }, 10);
      return () => listeners.delete(l);
    },
    TS: { '.sv': 'timestamp' },
    now: () => Date.now(),
    /* 測試輔助：建立一間測試房間，回傳 { hostToken, joinToken, roomCode } */
    seedRoom() {
      const roomCode = 'TEST', hostToken = 'host-test', joinToken = 'join-test';
      const now = Date.now(), base = { roomCode, gameId: 'tilt-maze', gameName: '滾球迷宮', status: 'active', opensAt: now - 1000, expiresAt: now + 86400000 };
      setAt(`rooms/${roomCode}`, { ...base, status: 'open', joinToken, hostToken, createdAt: now });
      setAt(`joinPasses/${joinToken}`, base);
      setAt(`hostPasses/${hostToken}`, { ...base, joinToken });
      commit();
      return { roomCode, hostToken, joinToken };
    },
    resetAll() { tree = {}; commit(); }
  };
}
