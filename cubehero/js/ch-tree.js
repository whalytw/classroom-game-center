/* 本機測試用：照路徑改資料樹。只複製有改到的那幾層，舊的樹留著給規則比對 */
export const parts = p => String(p).split('/').filter(Boolean);
export const getAt = (t, p) => { let n = t; for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n ?? null; };
export function clean(v, now) { if (v == null) return null; if (typeof v !== 'object') return v; if (v['.sv'] === 'timestamp') return now; const o = {}; let any = false; for (const [k, x] of Object.entries(v)) { const c = clean(x, now); if (c !== null) { o[k] = c; any = true; } } return any ? o : null; }
function put(t, ks, v) { if (!ks.length) return v; const o = t && typeof t === 'object' ? { ...t } : {}, c = put(o[ks[0]], ks.slice(1), v); if (c == null) delete o[ks[0]]; else o[ks[0]] = c; return Object.keys(o).length ? o : null; }
export const apply = (t, ops) => ops.reduce((a, [p, v]) => put(a, parts(p), v) || {}, t);
