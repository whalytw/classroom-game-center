/* 礦車競速（Classroom Game Center 版）— 連線層（與數學實驗室的 ml-net.js 相同寫法）
   以「路徑字串」操作 Firebase Realtime Database；教師端與學生端共用。
   本機測試：在 localhost 網址加上 ?mock=1 會改用 rr-mock.js（瀏覽器分頁之間同步的模擬資料庫）。 */
import { firebaseConfig } from '../../firebase-config.js';

const MOCK = new URLSearchParams(location.search).has('mock') &&
  /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

async function realNet(appName) {
  const V = '12.19.0';
  const [{ initializeApp }, A, D] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`)
  ]);
  const app = initializeApp(firebaseConfig, appName);
  const auth = A.getAuth(app);
  const db = D.getDatabase(app);
  // 空路徑代表資料庫根節點（一次寫入多個路徑時使用）；ref(db, '') 在正式 Firebase 會報錯，必須用 ref(db)
  const r = p => (p ? D.ref(db, p) : D.ref(db));
  let offset = 0;
  D.onValue(r('.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; });
  return {
    mock: false,
    async signIn() { const c = await A.signInAnonymously(auth); return c.user.uid; },
    async get(p) { const s = await D.get(r(p)); return s.exists() ? s.val() : null; },
    set: (p, v) => D.set(r(p), v),
    update: (p, v) => D.update(r(p), v),
    remove: p => D.remove(r(p)),
    on(p, cb, err) { return D.onValue(r(p), s => cb(s.exists() ? s.val() : null), e => err && err(e)); },
    TS: D.serverTimestamp(),
    now: () => Date.now() + offset
  };
}

export async function connect(appName) {
  if (MOCK) {
    const m = await import('./rr-mock.js');
    return m.mockNet();
  }
  return realNet(appName);
}

export function isPermissionError(e) {
  return e?.code === 'PERMISSION_DENIED' || /permission/i.test(e?.message || '');
}
