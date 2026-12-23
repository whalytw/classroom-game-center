/* 礦車競速 — 伴飛、伴游的走位（海豚、海龜、翼龍、白鳥共用）
   不陪全程：一趟路分成幾次「來訪」，每次兩三百公尺，中間休息；追車、魔龍的橋段不出現。
   來訪時忽快忽慢、從頭頂跳到另一邊，最後加速衝到前面去，或慢慢落到後面。
   位置由「車子走了幾公尺」和「現在第幾秒」算出來，所以重新整理、倒轉、暫停都對得上 */
import * as THREE from 'three';
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/* 平滑曲線：keys = [[φ, 值…]…] → φ → [值…] */
export function curve(keys) {
  const n = keys.length, w = keys[0].length - 1, slope = keys.map((k, i) => Array.from({ length: w }, (_, c) => i === 0 || i === n - 1 ? 0 : (keys[i + 1][c + 1] - keys[i - 1][c + 1]) / (keys[i + 1][0] - keys[i - 1][0])));
  return (t, out = []) => {
    t = clamp(t, keys[0][0], keys[n - 1][0]); let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
    for (let c = 0; c < w; c++) out[c] = (2 * u3 - 3 * u2 + 1) * keys[i][c + 1] + (u3 - 2 * u2 + u) * h * slope[i][c] + (3 * u2 - 2 * u3) * keys[i + 1][c + 1] + (u3 - u2) * h * slope[i + 1][c];
    return out;
  };
}
/* 一次來訪的走位：[φ 走到幾成, 在車子前方幾公尺, 側邊幾公尺（正負由每次來訪決定）, 再高幾公尺] */
const MOVES = [
  curve([[0, -42, 15, 1], [.09, -14, 10, 1], [.2, 7, 8.4, 0], [.33, 3, 8, 0], [.43, 17, 6.5, 1], [.5, 21, 0, 3], [.57, 15, -7, 1], [.7, -2, -8.4, 0], [.8, 9, -8.6, 0], [.9, 30, -13, 2], [1, 88, -34, 11]]),   // 從後面追上來，跳到另一邊，最後衝出去
  curve([[0, 92, 40, 11], [.12, 42, 14, 3], [.24, 12, 8.6, 0], [.38, 1, 8, 0], [.5, 13, 8.6, 0], [.59, 20, 6, 1], [.66, 19, 0, 3], [.73, 11, -7, 1], [.86, -8, -9, 0], [1, -44, -15, 2]]),   // 從前面等你，陪一段，慢慢落後
  curve([[0, -42, -14, 1], [.1, -8, -9, 0], [.22, 12, -7, 1], [.28, 16, 0, 3], [.34, 12, 7.5, 1], [.48, -3, 8.6, 0], [.6, 15, 7, 1], [.66, 19, 0, 3], [.72, 14, -7.5, 1], [.86, 2, -9, 0], [1, 80, -36, 12]])     // 換邊兩次
];

/* 全程（公尺）排好來訪時間；quiet：[[從, 到]] 這些路段不來 */
export function visitPlan(length, random, { quiet = [], visit = [240, 360], rest = [90, 170], first = 30 } = {}) {
  const between = (a, b) => a + (b - a) * random(), out = []; let m = first, kind = Math.floor(random() * MOVES.length), sgn = random() < .5 ? -1 : 1;
  for (let guard = 0; m < length - 150 && guard < 80; guard++) {
    const want = between(...visit), to = Math.min(m + want, length - 25), block = quiet.find(([a, b]) => b > m && a < to);
    if (block && block[0] - m < 170) { m = Math.max(m, block[1]) + 25; continue; }
    const end = block ? block[0] : to;
    out.push({ from: m, to: end, kind, sgn }); kind = (kind + 1 + Math.floor(random() * 2)) % MOVES.length; sgn = -sgn; m = end + between(...rest);
  }
  return out;
}

const _a = [], _b = [];
/* e：{ side, up, ahead 隊形裡的位置（side 是離隊伍中心）, ph 相位, k 第幾隻, over 從頭頂換邊時至少多高, play 調皮程度 }
   回傳 null（沒來）或 { side, up, ahead, fwd, turn, climb 前進方向的三個分量, roll, grow 0～1 剛出現時慢慢變大, tempo 動作要快轉幾秒 } */
export function companionAt(plan, e, metres, seconds) {
  const v = plan.find(p => metres >= p.from && metres <= p.to); if (!v) return null;
  const play = e.play ?? 1, over = e.over ?? 7, at = (m, t, out) => {
    MOVES[v.kind](clamp((m - v.from) / (v.to - v.from) - e.k * .022, 0, 1), out);
    out[0] += e.ahead + play * (2.6 * Math.sin(t * .83 + e.ph) + 5 * Math.sin(t * .37 + e.ph * 2.1) + 1.2 * Math.sin(t * 1.9 + e.ph * 1.3));   // 忽快忽慢
    out[1] = v.sgn * (out[1] + e.side + play * 1.1 * Math.sin(t * .53 + e.ph));
    out[2] += e.up + play * 1.2 * Math.sin(t * 1.3 + e.ph);
    out[2] = Math.max(out[2], over * (1 - smoothstep(Math.abs(out[1]), 3, 6.6)));   // 換邊時要從車子頭頂過去
    return out;
  };
  const p = at(metres, seconds, _a), q = at(metres + 2.5, seconds + .1, _b), edge = Math.min(metres - v.from, v.to - metres);
  const turn = q[1] - p[1], climb = q[2] - p[2], fwd = Math.max(1, 2.5 + q[0] - p[0]);
  return { ahead: p[0], side: p[1], up: p[2], fwd, turn, climb, roll: clamp(turn / fwd * .9, -.6, .6), grow: smoothstep(edge, 0, 14), tempo: p[0] * .11 };
}

/* 海龜：游得很慢，車子從牠身邊開過去，所以只有一小段。spots：在第幾公尺遇到；回傳 null 或 { ahead, side（畫面左邊：海龜轉頭是往右）, up, grow, look 0～1 看著車子轉頭的進度 } */
export function meetAt(spots, metres, { from = 95, to = -34, pace = .2, side = 8.6, up = 2.1 } = {}) {
  for (let i = 0; i < spots.length; i++) {
    const x = metres - spots[i]; if (x < 0) continue;
    const ahead = from - (1 - pace) * x; if (ahead < to) continue;
    return { ahead, side: lerp(side, side + 12, smoothstep(ahead, 45, 95)), up: up + 2.5 * smoothstep(ahead, 40, 95), grow: smoothstep(x, 0, 12), look: clamp((44 - ahead) / 52, 0, 1) };
  }
  return null;
}
