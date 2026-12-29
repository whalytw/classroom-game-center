/* 本機測試用：模擬資料庫的本體（SharedWorker）。所有分頁的寫入排隊、一次處理一筆，和正式的 Firebase 一樣，兩個人搶同一個位子只有一個會成功 */
import { check } from './ch-rules.js?v=ch4';
import { apply, clean } from './ch-tree.js?v=ch4';
const rules = fetch(new URL('../../firebase-rules-v24.json', import.meta.url)).then(r => r.json()).then(j => j.rules), ports = new Set(); let tree = {}, begun = false, line = Promise.resolve();
self.onconnect = e => {
  const p = e.ports[0]; ports.add(p); p.onmessage = ({ data: m }) => { line = line.then(async () => {
    if (m.op === 'hello') { if (!begun) { begun = true; tree = m.tree || {}; } p.postMessage({ id: m.id, tree }); return; } if (m.op === 'ping') { p.postMessage({ id: m.id }); return; } if (m.op === 'bye') { ports.delete(p); return; }
    const now = Date.now(), L = m.ops.map(([k, v]) => [k, clean(v, now)]), own = L.map(x => x[0]).filter(k => k.startsWith('ch')), next = apply(tree, L), bad = own.length ? check(await rules, tree, next, m.uid, own, now) : null;
    if (!bad) { tree = next; for (const q of ports) q.postMessage({ ops: L }); } p.postMessage({ id: m.id, bad });
  }).catch(x => p.postMessage({ id: m.id, bad: String(x) })); };
};
