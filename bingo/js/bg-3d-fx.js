/* 賓果連線 — 3D 開獎動畫共用的特效材質（第四批起使用）
   noiseTex()：可無縫拼接的四聲道雲霧雜訊（只算一次、全部動畫共用），著色器裡取樣比現算便宜很多
   numCells(n, cols, rows)：把號碼畫成一格一格的燈（太陽能板、LED 牆用），每格的透明度是亂數，調 alphaTest 就能一格一格亮起來
   STROKES／strokePath(text)：數字的筆順（仙女棒寫字用），座標是「每個字寬 1、高 1.6」 */
import { THREE } from './bg-3d.js?v=bg24';
import { rng, canvasTex, NUM_FONT } from './bg-3d-kit.js?v=bg24';

let NT = null;
export function noiseTex() {
  if (NT) return NT;
  const W = 256, d = new Uint8Array(W * W * 4), R = rng('fx-noise'), G = Array.from({ length: 4 }, () => Float32Array.from({ length: 4096 }, () => R()));
  for (let c = 0; c < 4; c++) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    let v = 0, a = 0.5, p = 4;
    for (let o = 0; o < 5; o++) { const fx = x / W * p, fy = y / W * p, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), H = (i, j) => G[c][(((i % p) * 73 + (j % p) * 179 + o * 811) & 4095)]; v += a * ((H(ix, iy) * (1 - su) + H(ix + 1, iy) * su) * (1 - sw) + (H(ix, iy + 1) * (1 - su) + H(ix + 1, iy + 1) * su) * sw); a *= 0.5; p *= 2; }
    d[(y * W + x) * 4 + c] = Math.min(255, v / 0.97 * 255);
  }
  NT = new THREE.DataTexture(d, W, W, THREE.RGBAFormat); NT.wrapS = NT.wrapT = THREE.RepeatWrapping; NT.magFilter = THREE.LinearFilter; NT.minFilter = THREE.LinearMipmapLinearFilter; NT.generateMipmaps = true; NT.anisotropy = 4; NT.needsUpdate = true; NT.userData.shared = true;
  return NT;
}

/* 號碼的明暗遮罩：回傳 at(u, v)＝這個位置在不在字上（0～1，v 由上往下） */
export function numMaskFn(text, W = 192, H = 192, size = 150, pad = 0.94) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = `900 ${size}px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width, k = Math.min(1, W * pad / w); g.translate(W / 2, H / 2 + size * 0.05); g.scale(k, 1); g.fillText(text, 0, 0); if (/^(6|9|66|99|68|86|89|98)$/.test(text)) g.fillRect(-w * 0.32, size * 0.44, w * 0.64, size * 0.07);
  const d = g.getImageData(0, 0, W, H).data; return (u, v) => d[(Math.min(H - 1, Math.max(0, Math.floor(v * H))) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W)))) * 4 + 3] / 255;
}
export function numCells(n, cols, rows, color = '#fff3b0', px = 16) {
  const at = numMaskFn(String(n), cols * 8, rows * 8, rows * 8 * 0.74), R = rng('cells' + n);
  const t = canvasTex(cols * px, rows * px, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = color; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let s = 0; for (let i = 0; i < 9; i++) s += at((x + (i % 3 + 0.5) / 3) / cols, (y + (Math.floor(i / 3) + 0.5) / 3) / rows); if (s < 4.2) continue; g.globalAlpha = 0.3 + 0.7 * R(); g.fillRect(x * px + 1.5, y * px + 1.5, px - 3, px - 3); } });
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

/* 數字筆順：每一筆是一串 [x, y]（0～1、0～1.6，y 往上），曲線先切成點 */
const arc = (cx, cy, rx, ry, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
export const STROKES = {
  0: [arc(0.5, 0.8, 0.4, 0.74, 95, 455, 40)],
  1: [[[0.22, 1.22], [0.55, 1.54], [0.55, 0.06]]],
  2: [[...arc(0.5, 1.14, 0.38, 0.4, 165, -35, 22), [0.1, 0.07], [0.92, 0.07]]],
  3: [[...arc(0.46, 1.17, 0.36, 0.37, 150, -75, 20), ...arc(0.46, 0.45, 0.42, 0.4, 80, -152, 24)]],
  4: [[[0.66, 1.54], [0.08, 0.5], [0.96, 0.5]], [[0.7, 1.0], [0.7, 0.06]]],
  5: [[[0.84, 1.53], [0.24, 1.53], [0.17, 0.88], ...arc(0.48, 0.52, 0.4, 0.46, 125, -145, 26)]],
  6: [[[0.74, 1.52], ...arc(0.88, 0.74, 0.76, 0.82, 128, 178, 12), ...arc(0.5, 0.46, 0.38, 0.4, 178, 520, 34)]],
  7: [[[0.1, 1.53], [0.92, 1.53], [0.36, 0.06]]],
  8: [[...arc(0.5, 1.18, 0.33, 0.35, 60, 270, 22), ...arc(0.5, 0.45, 0.4, 0.38, 90, -270, 34), ...arc(0.5, 1.18, 0.33, 0.35, -90, 60, 18)]],
  9: [[...arc(0.5, 1.13, 0.38, 0.4, 0, 358, 34), ...arc(0.1, 0.9, 0.78, 0.86, 14, -62, 16)]]
};
/* 整個號碼連成一條路徑：回傳 { pts:[{x,y,on}], len, w }；on＝false 是筆離開紙的移動。整串文字置中、高 1.6 */
export function strokePath(text, gap = 0.26) {
  const s = [...String(text)], W = s.length + gap * (s.length - 1), pts = []; let len = 0, last = null;
  s.forEach((ch, i) => { for (const st of STROKES[ch]) st.forEach(([x, y], j) => { const p = { x: x + i * (1 + gap) - W / 2, y: y - 0.8, on: j > 0, d: 0 }; if (last) len += Math.hypot(p.x - last.x, p.y - last.y) * (p.on ? 1 : 0.55); p.d = len; pts.push(p); last = p; }); });
  pts.forEach(p => { p.d /= len; }); return { pts, len, w: W };
}
/* 路徑上比例 u（0～1）的位置 */
export function onPath(P, u, out = { x: 0, y: 0, on: true }) {
  const a = P.pts; let i = 1; while (i < a.length - 1 && a[i].d < u) i++; const p = a[i - 1], q = a[i], k = q.d > p.d ? Math.min(1, Math.max(0, (u - p.d) / (q.d - p.d))) : 1; out.x = p.x + (q.x - p.x) * k; out.y = p.y + (q.y - p.y) * k; out.on = q.on; return out;
}
