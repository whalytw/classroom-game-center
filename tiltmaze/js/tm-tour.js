/* 滾球迷宮 — 每關開始的 3D 導覽：鏡頭路線（只有算式，測試時不需要 three） */
/* 開場導覽（秒）：下降到 45 度 → 等高繞中心一圈 → 升回正上方。k：0～1，回傳 { tilt 傾斜幾成（1＝45 度）, ang 繞了多少 } */
export const TOUR = 10, DOWN = 1.5, ROUND = 7.3;
export function tourAt(k) {
  const s = k * TOUR, g = (a, b) => Math.min(1, Math.max(0, (s - a) / (b - a))), io = v => v * v * (3 - 2 * v), u = g(DOWN, DOWN + ROUND), r = .1, m = 1 / (1 - r);   // 起步和停下各佔一成時間，中間等速，才不會忽快忽慢
  return { tilt: io(g(0, DOWN)) * (1 - io(g(DOWN + ROUND, TOUR))), ang: Math.PI * 2 * (u < r ? m * u * u / (2 * r) : u > 1 - r ? 1 - m * (1 - u) ** 2 / (2 * r) : m * (u - r / 2)) };
}
