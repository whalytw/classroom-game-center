/* 本機測試用：照 Firebase 規則檢查一次寫入能不能過（ch-mock-db.js 與 .dev/ch-rules-test.mjs 共用；正式行為仍以 Firebase 為準）
   check(規則, 舊資料, 新資料, uid, [路徑…], 現在) → null 可以寫，或是擋下來的原因；canRead(規則, 資料, uid, 路徑, 現在) */
const at = (t, ks) => ks.reduce((n, k) => n == null || typeof n !== 'object' ? null : n[k] ?? null, t), fns = new Map();
const snap = (root, ks) => { const v = at(root, ks); return { val: () => v, exists: () => v != null, child: k => snap(root, [...ks, ...String(k).split('/')]), parent: () => snap(root, ks.slice(0, -1)), isNumber: () => typeof v === 'number', isString: () => typeof v === 'string', isBoolean: () => typeof v === 'boolean', hasChildren: a => a ? a.every(k => v?.[k] != null) : !!v && typeof v === 'object' }; };
function run(e, vars, c, ks) {
  if (typeof e === 'boolean') return e; const names = Object.keys(vars), id = names.join() + '|' + e; let f = fns.get(id);
  if (!f) { f = new Function('root', 'data', 'newData', 'auth', 'now', ...names, 'return (' + e.replace(/([\w$.]+(?:\(\))?)\.matches\((\/(?:[^/\\]|\\.)*\/)\)/g, '$2.test($1)') + ')'); fns.set(id, f); }
  try { return f(snap(c.old, []), snap(c.old, ks), snap(c.neu, ks), c.uid ? { uid: c.uid } : null, c.now, ...names.map(n => vars[n])) === true; } catch { return false; }   // 規則執行出錯等於不允許
}
const next = (n, k) => { const w = n && (k in n && k[0] !== '.' ? k : Object.keys(n).find(x => x[0] === '$')); return [w ? n[w] : null, w]; };
function valid(n, vars, c, ks) {
  const v = at(c.neu, ks); if (v == null || !n) return null; if (n['.validate'] !== undefined && !run(n['.validate'], vars, c, ks)) return ks.join('/');
  if (typeof v === 'object') for (const k of Object.keys(v)) { const [m, w] = next(n, k), bad = valid(m, w?.[0] === '$' ? { ...vars, [w]: k } : vars, c, [...ks, k]); if (bad) return bad; } return null;
}
export function check(rules, old, neu, uid, paths, now) {
  const c = { old, neu, uid, now };
  for (const p of paths) {
    const ks = p.split('/').filter(Boolean); let n = rules, vars = {}, ok = run(n['.write'] ?? false, vars, c, []);
    for (let i = 0; i < ks.length && n; i++) { const [m, w] = next(n, ks[i]); n = m; if (w?.[0] === '$') vars = { ...vars, [w]: ks[i] }; const here = ks.slice(0, i + 1); if (n?.['.write'] !== undefined && run(n['.write'], vars, c, here)) ok = true; if (n?.['.validate'] !== undefined && i < ks.length - 1 && at(neu, here) != null && !run(n['.validate'], vars, c, here)) return `格式不對：${here.join('/')}`; }
    if (!ok) return `沒有權限：${p}`; const bad = valid(n, vars, c, ks); if (bad) return `格式不對：${bad}`;
  } return null;
}
export function canRead(rules, tree, uid, p, now) { const c = { old: tree, neu: tree, uid, now }, ks = p.split('/').filter(Boolean); let n = rules, vars = {}; for (let i = 0; i < ks.length && n; i++) { const [m, w] = next(n, ks[i]); n = m; if (w?.[0] === '$') vars = { ...vars, [w]: ks[i] }; if (n?.['.read'] !== undefined && run(n['.read'], vars, c, ks.slice(0, i + 1))) return true; } return false; }
