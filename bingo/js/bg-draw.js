/* 賓果連線 — 開獎動畫共用的畫圖小工具（1600×900 虛擬畫布） */
import { seeded } from './bg-common.js?v=bg11';
export { seeded };
export const W = 1600, H = 900;
export const SUMMARY_MS = 1900;   // 動畫結束後「本輪開出」字卡停留多久

/* ---------- 小工具 ---------- */
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const outCubic = k => 1 - Math.pow(1 - k, 3);
export const inQuad = k => k * k;
export const outBack = (k, s = 1.8) => k <= 0 ? 0 : 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const outBounce = k => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};
export const spread = (k, a, b) => (k === 1 ? [(a + b) / 2 + 0.6] : Array.from({ length: k }, (_, i) => a + i * (b - a) / (k - 1)));
export const hashN = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const FONT = '"Arial Black", "Microsoft JhengHei", sans-serif';
export const COMIC = 'Impact, "Arial Black", "Microsoft JhengHei", sans-serif';

export function txt(c, s, x, y, size, o = {}) {
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.scale != null) c.scale(o.scale, o.scale);
  c.font = `${o.weight || 900} ${size}px ${o.font || FONT}`;
  c.textAlign = o.align || 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (o.stroke) { c.lineWidth = o.lw || size * 0.16; c.strokeStyle = o.stroke; c.strokeText(s, 0, 0); }
  c.fillStyle = o.fill || '#fff';
  c.fillText(s, 0, 0);
  c.restore();
}
export function poly(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
export function ellipse(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); }
export function ink(c, fill, lw = 6, stroke = '#141414') { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); } }
export function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
/* 爆炸星（漫畫對話框） */
export function burst(c, x, y, r1, r2, n, fill, rot = 0, lw = 7) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1 * (0.85 + 0.3 * hashN(i, n)); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  poly(c, pts); ink(c, fill, lw);
}
/* 號碼球：彩色外圈、白色圓心、大號碼 */
export function ball(c, x, y, r, n, col, o = {}) {
  c.save();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, shade(col, -0.45));
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  if (o.lw !== 0) { c.lineWidth = o.lw || Math.max(2, r * 0.06); c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(); }
  if (n != null) {
    c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    const s = String(n);
    txt(c, s, x, y + r * 0.04, r * (s.length >= 3 ? 0.52 : 0.72), { fill: '#141414' });
  }
  c.restore();
}
export function shade(hex, k) {
  const v = parseInt(hex.slice(1), 16), f = x => clamp(Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k), 0, 255);
  return '#' + [f(v >> 16), f((v >> 8) & 255), f(v & 255)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export function halftone(c, x0, y0, w, h, col, step, rmax, fade) {
  c.fillStyle = col;
  for (let y = y0; y < y0 + h; y += step) for (let x = x0 + ((y / step) % 2) * step / 2; x < x0 + w; x += step) {
    const r = rmax * (fade ? clamp(fade(x, y)) : 1);
    if (r > 0.4) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  }
}
export function speedLines(c, cx, cy, r0, r1, n, seed, alpha, col = '#141414') {
  c.save(); c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = hashN(i, seed) * Math.PI * 2, w = 0.006 + hashN(seed, i) * 0.012;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.lineTo(cx + Math.cos(a - w) * r0, cy + Math.sin(a - w) * r0);
    c.lineTo(cx + Math.cos(a + w) * r0, cy + Math.sin(a + w) * r0);
    c.fill();
  }
  c.restore();
}
export function puff(c, x, y, r, col, alpha) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = col;
  [[0, 0, 1], [-0.7, 0.2, 0.7], [0.7, 0.15, 0.75], [0.2, -0.5, 0.65]].forEach(([dx, dy, s]) => { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * s, 0, Math.PI * 2); c.fill(); });
  c.restore();
}
/* 號碼牌（白底圓形、粗黑框）：用在鬥牛、下蛋這些「東西上寫號碼」的場景 */
export function tag(c, x, y, r, n, k, col = '#ffe600') {
  const s = outBack(k);
  if (s <= 0) return;
  c.save(); c.translate(x, y); c.scale(s, s);
  burst(c, 0, 0, r * 1.25, r * 1.02, 12, col, 0.2, 6);
  c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); ink(c, '#fff', 6);
  const str = String(n);
  txt(c, str, 0, 2, r * (str.length >= 3 ? 0.72 : 0.98), { fill: '#141414', font: FONT });
  c.restore();
}
export const PALETTE = ['#ff4d4d', '#ffb020', '#ffe23a', '#4cd964', '#33b5ff', '#8a6bff', '#ff5fb8', '#22d3c5'];
/* 一排 k 個位置的 x：以 cx 為中心，總寬不超過 span、間距不超過 gap */
export const rowX = (i, k, cx = 800, span = 1300, gap = 260) => cx + (i - (k - 1) / 2) * Math.min(gap, span / k);
/* 鐘形曲線：u 從 0→1 時 0→1→0 */
export const bell = u => (u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI));
/* 號碼字（大、白邊）：給號碼牌、招牌用 */
export function numText(c, n, x, y, size, fill = '#141414', stroke = '#fff') {
  const s = String(n);
  txt(c, s, x, y, s.length >= 3 ? size * 0.74 : size, { fill, stroke, lw: size * 0.14 });
}
