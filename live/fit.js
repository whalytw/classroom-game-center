/* 題目文字的位置：老師的筆電（微軟正黑體）和學生平板（Noto）字型不同，換行與字寬會差一點，圈起來的地方就會對不上。
   老師端量出題目佔的範圍一起送出，學生端把自己的題目調成同樣的行數，再縮放到同一個範圍。 */
export function textBox(node, box) {
  const r = document.createRange(); r.selectNodeContents(node); const B = box.getBoundingClientRect(); let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const q of r.getClientRects()) if (q.width > .5 && q.height > .5) { a = Math.min(a, q.left); b = Math.min(b, q.top); c = Math.max(c, q.right); d = Math.max(d, q.bottom); }
  if (c < a) return null; const f = v => Math.round(v * 1e4) / 1e4; return [f((a - B.left) / B.width), f((b - B.top) / B.height), f((c - a) / B.width), f((d - b) / B.height)];
}
export function fitTo(node, box, want) {
  node.style.transform = node.style.fontSize = ''; if (!want) return; const fs = parseFloat(getComputedStyle(node).fontSize); let best = null;
  for (let i = 0; i <= 16; i++) { const k = 1 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .012; node.style.fontSize = fs * k + 'px'; const m = textBox(node, box); if (!m) return; const e = Math.abs(m[3] / want[3] - 1) * 3 + Math.abs(m[2] / want[2] - 1); if (!best || e < best.e - .004) best = { e, k }; if (e < .02) break; }
  node.style.fontSize = fs * best.k + 'px'; const m = textBox(node, box), B = box.getBoundingClientRect(), n = node.getBoundingClientRect(), sx = want[2] / m[2], sy = want[3] / m[3];
  if (sx < .7 || sx > 1.4 || sy < .6 || sy > 1.7) return; const ox = B.left + m[0] * B.width - n.left, oy = B.top + m[1] * B.height - n.top;
  node.style.transformOrigin = `${ox}px ${oy}px`; node.style.transform = `translate(${(want[0] - m[0]) * B.width}px,${(want[1] - m[1]) * B.height}px) scale(${sx},${sy})`;
}
