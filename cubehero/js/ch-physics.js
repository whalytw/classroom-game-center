/* 移動、跳躍與飛行。純計算、不碰畫面，自動試走（.dev/ch-walk.mjs）也用同一份。
   主角是寬 W、高 H 的方框，(x, y) 是腳底中央；每步固定 1/120 秒，換平板結果都一樣 */
import { COYOTE, BUFFER } from './ch-tune.js?v=ch2';
import { HAY, WATER, liftAt } from './ch-map.js?v=ch2';
export const DT = 1 / 120, W = .72, H = 1, STEP = .32, FUEL = 2, FLY = 7.8;   // 風之翼：一次最多往上飛 2 秒，落地就恢復
const hw = W / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const topAt = (g, x) => g[2] + (g[3] - g[2]) * clamp((x - g[0]) / (g[1] - g[0]), 0, 1);
export const spawn = ([x, y]) => ({ x, y, vx: 0, vy: 0, face: 1, on: true, ride: null, coyote: 0, buffer: 0, drop: 0, rising: false, t: 0, peak: y, ev: [], wing: false, fuel: FUEL, fly: false, shove: 0 });
const thin = (m, r) => m.ledge.includes(r) || m.cloud.includes(r);

/* 腳底範圍內、x 位置的地面高度：斜坡看腳底中央，平地看整個腳底 */
function floors(m, p, t, x) {
  const out = [];
  for (const g of m.ground) if (g[2] === g[3] ? x + hw > g[0] + .001 && x - hw < g[1] - .001 : x >= g[0] && x <= g[1]) out.push([topAt(g, x), g]);
  if (!(p.drop > 0)) { for (const l of m.ledge) if (x + hw > l[0] && x - hw < l[1]) out.push([l[2], l]); if (p.wing) for (const l of m.cloud) if (x + hw > l[0] && x - hw < l[1]) out.push([l[2], l]); }
  for (const l of m.lift) { const [a, b, y] = liftAt(l, t); if (x + hw > a && x - hw < b) out.push([y, l]); }
  for (const h of m.hay) if (Math.abs(x - h[0]) < HAY.w / 2 + hw * .5) out.push([h[1] + HAY.h, h]);
  return out;
}

/* 走一步。input：{ dir: -1～1, jump: 按著, down: 往下推 }；q：手感參數 values()；p.shove：被推開的速度 */
export function step(m, p, input, q, slow = 1) {
  const dt = DT, t0 = p.t, t = p.t += dt; p.ev.length = 0;
  const g0 = 2 * q.jump / (q.rise * q.rise), v0 = 2 * q.jump / q.rise;   // 由「跳多高、花多久」反推重力與起跳速度
  /* 左右 */
  const want = input.dir * q.speed * slow, rate = q.speed / (input.dir && want * p.vx >= 0 ? q.accel : q.stop) * (p.on ? 1 : q.air);
  p.vx += clamp(want - p.vx, -rate * dt, rate * dt); if (input.dir) p.face = Math.sign(input.dir);
  /* 跳：剛離開邊緣也可以跳，落地前先按也算；有風之翼時，在空中再按住就往上飛 */
  if (input.jump && !p.held) { if (p.wing && !p.on && p.coyote <= 0 && p.fuel > 0) { p.fly = true; p.rising = false; p.ev.push('fly'); } else p.buffer = BUFFER; }
  if (!input.jump || p.on) p.fly = false; if (p.on) p.fuel = FUEL;
  /* 往下推一次，穿過一層平台；要穿下一層得放開再推 */
  if (input.down && !p.heldDown && p.on && thin(m, p.ride)) { p.drop = .22; p.on = false; p.ride = null; p.vy = -2; p.buffer = p.coyote = 0; }
  p.heldDown = !!input.down;
  p.held = !!input.jump; p.buffer -= dt; p.drop -= dt; p.coyote = p.on ? COYOTE : p.drop > 0 ? 0 : p.coyote - dt;
  if (p.buffer > 0 && p.coyote > 0) { p.vy = v0; p.on = false; p.ride = null; p.buffer = p.coyote = 0; p.rising = true; p.boost = false; p.peak = p.y; p.ev.push('jump'); }
  if (p.vy <= 0) p.rising = p.boost = false;
  /* 站在升降台或木筏上跟著動 */
  let carry = 0; if (p.on && p.ride?.sec) { const a = liftAt(p.ride, t0), b = liftAt(p.ride, t); p.y = b[2]; carry = b[0] - a[0]; }
  /* 水平移動與牆 */
  let x = clamp(p.x + (p.vx + p.shove) * dt + carry, m.x0 + hw, m.x1 - hw); p.shove = 0;
  for (const g of m.ground) {
    if (x + hw <= g[0] || x - hw >= g[1] || p.y + H <= g[4]) continue;
    const flat = g[2] === g[3], edge = flat ? g[2] : topAt(g, x); if (p.y >= edge - (p.on ? STEP : .02)) continue;
    if (!flat && x > g[0] && x < g[1]) continue;       // 在斜坡上面：交給高低處理
    if (p.x + hw <= g[0] + .02) { x = g[0] - hw; p.vx = 0; } else if (p.x - hw >= g[1] - .02) { x = g[1] + hw; p.vx = 0; }
  }
  p.x = x;
  /* 上下：等加速度的精確公式，最高點剛好是設定的高度 */
  if (!p.on) {
    const y0 = p.y;
    if (p.fly && p.fuel > 0) { p.fuel -= dt; p.vy += clamp(FLY - p.vy, -40 * dt, 70 * dt); p.y += p.vy * dt; }
    else {
      const g = p.vy > 0 ? (p.rising && !input.jump && !p.boost ? g0 * 4 : g0) : g0 * q.fall;
      p.y += p.vy * dt - g * dt * dt / 2; p.vy = Math.max(p.vy - g * dt, p.fly ? -4.5 : -v0 * 1.35);   // 飛完還按著：張開翅膀慢慢飄下
    }
    if (p.y > m.top) { p.y = m.top; p.vy = Math.min(0, p.vy); } p.peak = Math.max(p.peak, p.y);
    if (p.vy <= 0) {
      let best = null; for (const f of floors(m, p, t, p.x)) { const was = f[1].sec ? liftAt(f[1], t0)[2] : f[0]; if (p.y <= f[0] && y0 >= Math.min(was, f[0]) - .12 && (!best || f[0] > best[0])) best = f; }
      if (best) {
        p.y = best[0]; const hard = -p.vy / v0;
        if (m.hay.includes(best[1])) { p.vy = v0 * Math.sqrt(HAY.boost); p.boost = true; p.rising = true; p.fly = false; p.fuel = FUEL; p.peak = p.y; p.ev.push('bounce'); }
        else { p.vy = 0; p.on = true; p.ride = best[1]; p.ev.push(hard > .8 ? 'land!' : 'land'); }
      }
    }
  } else {
    /* 走路：貼著地面與斜坡；腳下沒有地就開始落下 */
    let best = null; for (const f of floors(m, p, t, p.x)) if (!m.hay.includes(f[1]) && Math.abs(f[0] - p.y) <= STEP && (!best || f[0] > best[0])) best = f;
    if (best) { p.y = best[0]; p.ride = best[1]; } else { p.on = false; p.ride = null; p.vy = 0; p.peak = p.y; }
  }
  if (p.y < m.dead || (p.y < WATER - .6 && !m.ground.some(g => p.x > g[0] && p.x < g[1]))) p.ev.push('splash');
  return p;
}
