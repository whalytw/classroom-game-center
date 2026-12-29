/* 本機測試用的模擬資料庫（只在 localhost 且網址有 ?mock=1 時載入）：每個分頁是一位匿名使用者，資料放在 SharedWorker（ch-mock-db.js），重新整理也還在。
   方塊勇者自己的節點（ch 開頭）會照 firebase-rules-v24.json 檢查讀寫；其他節點不檢查。window.__net 記下寫入次數、大小與被擋下的動作 */
import { canRead } from './ch-rules.js?v=ch4';
import { parts, getAt, apply } from './ch-tree.js?v=ch4';
const KEY = 'chMock.db', BAD = /[.#$[\]]/, listeners = new Set(), wait = new Map(), stat = window.__net = { w: 0, bytes: 0, deny: [] }; let tree = {}, port, n = 0, saveT = 0;
const denied = p => { stat.deny.push(p); return Object.assign(new Error(`PERMISSION_DENIED: Permission denied（${p}）`), { code: 'PERMISSION_DENIED' }); };
function checkPath(p) { if (typeof p !== 'string' || !p) throw new Error('mock: 路徑不對'); for (const k of parts(p)) if (BAD.test(k)) throw new Error(`mock: 路徑含不合法字元：${p}`); }
function checkKeys(v, where) { if (v === undefined || Number.isNaN(v)) throw new Error(`mock: 寫入的值不合法：${where}`); if (!v || typeof v !== 'object') return; for (const [k, x] of Object.entries(v)) { if (k !== '.sv' && BAD.test(k)) throw new Error(`mock: 鍵名含不合法字元：${where}/${k}`); checkKeys(x, where + '/' + k); } }
function fire() { for (const l of listeners) { const s = JSON.stringify(getAt(tree, l.path)); if (s !== l.last) { l.last = s; try { l.cb(JSON.parse(s)); } catch (e) { console.error(e); } } } }
const call = m => new Promise(r => { const id = ++n; wait.set(id, r); port.postMessage({ ...m, id }); }), delay = () => new Promise(r => setTimeout(r, 25));
export async function mockNet() {
  const rules = (await (await fetch(new URL('../../firebase-rules-v24.json', import.meta.url))).json()).rules; let uid = sessionStorage.getItem('chMock.uid'); if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('chMock.uid', uid); }
  port = new SharedWorker(new URL('./ch-mock-db.js?v=ch4', import.meta.url), { type: 'module', name: 'chMock' }).port; port.onmessage = ({ data: m }) => { if (m.ops) { tree = apply(tree, m.ops); clearTimeout(saveT); saveT = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(tree)), 300); fire(); } else { wait.get(m.id)?.(m); wait.delete(m.id); } };
  let old = {}; try { old = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* 重新開始 */ } tree = (await call({ op: 'hello', tree: old })).tree; addEventListener('pagehide', () => port.postMessage({ op: 'bye' }));
  async function write(ops) { ops.forEach(([p, v]) => { checkPath(p); checkKeys(v, p); }); await delay(); const { bad } = await call({ op: 'write', uid, ops }); if (bad) throw denied(bad); stat.w++; stat.bytes += JSON.stringify(ops).length; }
  const read = p => { checkPath(p); if (p.startsWith('ch') && !canRead(rules, tree, uid, p, Date.now())) throw denied('讀 ' + p); return structuredClone(getAt(tree, p)); };
  return { mock: true, async signIn() { await delay(); return uid; }, async get(p) { await delay(); await call({ op: 'ping' }); return read(p); }, set: (p, v) => write([[p, v]]), remove: p => write([[p, null]]), update: (p, o) => write(Object.entries(o).map(([k, v]) => [parts(p).concat(parts(k)).join('/'), v])),
    on(p, cb, err) { const l = { path: p, cb }; setTimeout(() => { if (l.off) return; let v; try { v = read(p); } catch (e) { if (err) err(e); else console.error(e); return; } l.last = JSON.stringify(v); listeners.add(l); cb(v); }, 10); return () => { l.off = true; listeners.delete(l); }; },
    TS: { '.sv': 'timestamp' }, now: () => Date.now(),
    /* 測試輔助：建立一間測試房間；cls 有給就是選了班級的房間 */
    seedRoom(cls) { const roomCode = 'TEST', hostToken = 'host-test', joinToken = 'join-test', now = Date.now(), base = { roomCode, gameId: 'cube-hero', gameName: '方塊勇者', status: 'active', opensAt: now - 1000, expiresAt: now + 86400000, ...(cls ? { cls: 'testclass1', clsName: cls } : {}) }; write([[`rooms/${roomCode}`, { ...base, status: 'open', joinToken, hostToken, createdAt: now }], [`joinPasses/${joinToken}`, base], [`hostPasses/${hostToken}`, { ...base, joinToken }]]); return { roomCode, hostToken, joinToken }; } };
}
