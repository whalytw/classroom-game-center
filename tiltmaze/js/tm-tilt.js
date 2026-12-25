/* 滾滾迷宮 — 傾斜感測（檢測頁與遊戲本體共用）
   統一換算成「重力在螢幕平面上的方向」：x 向右、y 向下，長度＝sin(傾斜角)，球就往這個方向滾。 */
const RAD = Math.PI / 180;

/* deviceorientation 的 beta、gamma → 裝置座標（x 右、y 上、z 朝螢幕外）的重力方向 */
export function downFromAngles(beta, gamma) {
  const b = beta * RAD, g = gamma * RAD;
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}
/* 裝置座標 → 目前畫面座標（畫面可能轉了 90、180、270 度），y 改成向下 */
export function toScreen(down, angle = 0) {
  const t = angle * RAD, c = Math.cos(t), s = Math.sin(t), [x, y] = down;
  return { x: x * c - y * s, y: -(x * s + y * c) };
}
export const degrees = v => Math.asin(Math.min(1, Math.hypot(v.x, v.y))) / RAD;
export const screenAngle = () => screen.orientation?.angle ?? (((window.orientation || 0) + 360) % 360);

/* 八種可能的方向修正（轉 0／90／180／270 度，加上左右相反）；[a,b,c,d]：x' = ax + by、y' = cx + dy */
export const FIXES = [
  { id: 'none', label: '方向正確', m: [1, 0, 0, 1] },
  { id: 'r180', label: '上下左右都相反', m: [-1, 0, 0, -1] },
  { id: 'r90', label: '轉了 90 度', m: [0, -1, 1, 0] },
  { id: 'r270', label: '轉了 270 度', m: [0, 1, -1, 0] },
  { id: 'fx', label: '左右相反', m: [-1, 0, 0, 1] },
  { id: 'fy', label: '上下相反', m: [1, 0, 0, -1] },
  { id: 'swap', label: '左右與上下對調', m: [0, 1, 1, 0] },
  { id: 'swapn', label: '左右與上下對調且相反', m: [0, -1, -1, 0] }
];
export const applyFix = (v, m) => ({ x: m[0] * v.x + m[1] * v.y, y: m[2] * v.x + m[3] * v.y });
/* samples：[{ want:{x,y}, got:{x,y} }]，找出能讓每個方向都對的修正；至少要有左右、上下各一筆，找不到回傳 null */
export function findFix(samples) {
  if (!samples.some(s => s.want.x) || !samples.some(s => s.want.y)) return null;
  const ok = f => samples.every(({ want, got }) => {
    const v = applyFix(got, f.m), n = Math.hypot(v.x, v.y) || 1;
    return (v.x * want.x + v.y * want.y) / n > 0.75;
  });
  return FIXES.find(ok) || null;
}

const num = v => typeof v === 'number' && Number.isFinite(v);

export class Tilt {
  constructor() {
    this.source = null;            // 'orientation'｜'motion'
    this.raw = null;               // 還沒歸零的 {x,y}
    this.zero = { x: 0, y: 0 };
    this.fix = FIXES[0].m;
    this.seen = { orientation: 0, motion: 0, blank: 0 };
    this.stamps = [];
    this.bestRate = 0;
    this.onOrientation = e => {
      if (!num(e.beta) || !num(e.gamma)) { this.seen.blank++; return; }
      this.seen.orientation++;
      this.take('orientation', downFromAngles(e.beta, e.gamma));
    };
    this.onMotion = e => {
      const a = e.accelerationIncludingGravity;
      if (!a || !num(a.x) || !num(a.y) || !num(a.z)) { this.seen.blank++; return; }
      const n = Math.hypot(a.x, a.y, a.z);
      if (n < 1) return;
      this.seen.motion++;
      if (this.source === 'orientation') return;      // 有角度就用角度，加速度會被手的晃動影響
      const k = (a.z >= 0 ? -1 : 1) / n;              // 各系統正負號相反；玩的時候螢幕一定朝上
      this.take('motion', [a.x * k, a.y * k, a.z * k]);
    };
  }
  /* 要在點擊事件裡呼叫：iPad 與新版 Chrome 都要由使用者點擊才能要求授權（兩個要求要同時送出，才算在同一次點擊裡）。
     回傳 false 只代表授權沒通過；仍會接收事件，因為有些版本回報拒絕卻照樣有數值，是否能用以 raw 為準。 */
  async start() {
    window.addEventListener('deviceorientation', this.onOrientation);
    window.addEventListener('devicemotion', this.onMotion);
    const asks = [window.DeviceOrientationEvent, window.DeviceMotionEvent].filter(E => typeof E?.requestPermission === 'function')
      .map(E => { try { return E.requestPermission().catch(() => 'denied'); } catch { return 'denied'; } });
    return (await Promise.all(asks)).every(a => a === 'granted');
  }
  stop() {
    window.removeEventListener('deviceorientation', this.onOrientation);
    window.removeEventListener('devicemotion', this.onMotion);
  }
  take(source, down) {
    if (this.source !== source) this.stamps = [];
    this.source = source;
    this.raw = toScreen(down, screenAngle());
    const now = performance.now();
    this.stamps.push(now);
    while (this.stamps[0] < now - 1000) this.stamps.shift();
    this.bestRate = Math.max(this.bestRate, this.stamps.length);
  }
  calibrate(v = this.raw) { if (v) this.zero = { x: v.x, y: v.y }; }
  /* 歸零並修正方向後的傾斜 */
  read() {
    if (!this.raw) return { x: 0, y: 0 };
    return applyFix({ x: this.raw.x - this.zero.x, y: this.raw.y - this.zero.y }, this.fix);
  }
}

/* 完全沒有數值時，找原因：policy＝被封鎖、hardware＝沒有感測器、https＝網址不安全、unknown＝不確定 */
export async function diagnose() {
  if (!window.isSecureContext) return 'https';
  const state = async name => { try { return (await navigator.permissions.query({ name })).state; } catch { return null; } };
  if ((await Promise.all(['accelerometer', 'gyroscope'].map(state))).includes('denied')) return 'policy';
  if (typeof window.Accelerometer !== 'function') return 'unknown';
  return new Promise(done => {
    let s;
    const end = r => { clearTimeout(timer); try { s?.stop(); } catch { /* 已停止 */ } done(r); };
    const timer = setTimeout(() => end('unknown'), 1500);
    try {
      s = new window.Accelerometer({ frequency: 10 });
      s.onerror = e => end(e.error?.name === 'NotAllowedError' ? 'policy' : e.error?.name === 'NotReadableError' ? 'hardware' : 'unknown');
      s.start();
    } catch (e) { end(e.name === 'SecurityError' ? 'policy' : 'unknown'); }
  });
}
