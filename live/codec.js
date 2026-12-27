/* 筆跡 ⇄ 文字：座標各用 12 位元（0～4095），兩個字元一個座標，一點四個字元 */
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', D = Object.fromEntries([...A].map((c, i) => [c, i]));
const LO = -.25, SPAN = 1.5;   // 筆畫可能稍微畫出邊界
const n2 = v => { const n = Math.max(0, Math.min(4095, Math.round((v - LO) / SPAN * 4095))); return A[n >> 6] + A[n & 63]; };
const v2 = (s, i) => ((D[s[i]] << 6) + D[s[i + 1]]) / 4095 * SPAN + LO;
export const packPts = pts => pts.map(p => n2(p[0]) + n2(p[1])).join('');
export const unpackPts = s => { const o = []; for (let i = 0; i + 3 < s.length; i += 4) o.push([v2(s, i), v2(s, i + 2)]); return o; };
export const packHead = s => `${s.mode === 'eraser' ? 'e' : 'p'}|${s.color}|${s.w}`;
export const unpackHead = h => { const [m, color, w] = String(h).split('|'); return { mode: m === 'e' ? 'eraser' : 'pen', color: /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#ffffff', w: Math.max(.5, Math.min(200, Number(w) || 6)) }; };
export const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
