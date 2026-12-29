/* 滾球迷宮 — 感測器檢測頁：讀取 → 平放 → 四個方向 → 滾球 → 結果。所有資料只留在這台機器，不上傳。 */
import { Tilt, FIXES, findFix, applyFix, degrees, diagnose } from './tm-tilt.js?v=tm18';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(requestAnimationFrame);
const tilt = new Tilt();
const R = {};                       // 檢測結果
let run = 0;                        // 重測時加 1，讓上一輪的迴圈停下來

function show(id, step) {
  for (const s of document.querySelectorAll('.view')) s.hidden = s.id !== id;
  document.querySelectorAll('#steps li').forEach((li, i) => { li.className = i < step ? 'done' : i === step ? 'now' : ''; });
}
const clicked = id => new Promise(r => $(id).addEventListener('click', () => r(id), { once: true }));

/* ---------- 小水平儀：球往低的一邊滾 ---------- */
(function gauge() {
  const v = tilt.raw ? tilt.read() : { x: 0, y: 0 }, n = Math.hypot(v.x, v.y), k = n ? Math.min(1, n / 0.42) / n * 38 : 0;
  for (const d of document.querySelectorAll('.gauge .dot')) d.setAttribute('transform', `translate(${v.x * k} ${v.y * k})`);
  for (const t of document.querySelectorAll('.gauge-deg')) t.textContent = `${degrees(v).toFixed(1)}°`;
  requestAnimationFrame(gauge);
})();

async function goFullscreen() {
  if (R.lock === 'yes') return;
  R.lock = 'no';
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await screen.orientation.lock('landscape');
    R.lock = 'yes';
  } catch { /* 不支援就算了，結果頁會註明 */ }
}

/* ---------- 1 讀取 ---------- */
async function stepRead(allowed) {
  show('vRead', 0);
  const end = performance.now() + 3000;
  while (!tilt.raw && performance.now() < end) await wait(50);
  R.source = tilt.source;
  if (!tilt.raw) {
    R.why = await diagnose();
    if (!allowed && R.why === 'unknown') R.why = 'permission';
  }
  return !!tilt.raw;
}

/* ---------- 2 平放 ---------- */
async function stepStill(id) {
  tilt.zero = { x: 0, y: 0 }; tilt.fix = FIXES[0].m;
  show('vStill', 1);
  $('stillBar').style.width = '0';
  $('stillMsg').textContent = '';
  for (;;) {
    $('stillGo').disabled = false;
    await clicked('stillGo');
    goFullscreen();                 // 授權詢問花太久時，第一次的全螢幕會失敗，這裡再試一次
    $('stillGo').disabled = true;
    await wait(500);                // 等手指離開
    const xs = [], ys = [], t0 = performance.now();
    for (let t = 0; t < 3000; t = performance.now() - t0) {
      if (id !== run) return;
      xs.push(tilt.raw.x); ys.push(tilt.raw.y);
      $('stillBar').style.width = `${t / 30}%`;
      await frame();
    }
    $('stillBar').style.width = '100%';
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
    const flat = { x: mean(xs), y: mean(ys) };
    R.jitter = Math.hypot(sd(xs), sd(ys)) * 180 / Math.PI;
    R.flat = degrees(flat);
    if (R.flat < 25 && R.jitter < 3) { tilt.calibrate(flat); return; }
    $('stillMsg').textContent = R.flat >= 25 ? '平板還沒有平放，請放在桌面上再測一次。' : '剛才有晃動，請放好、手離開，再測一次。';
  }
}

/* ---------- 3 四個方向 ---------- */
const DIRS = [
  { key: '左', x: -1, y: 0, turn: 180 }, { key: '右', x: 1, y: 0, turn: 0 },
  { key: '上', x: 0, y: -1, turn: 270 }, { key: '下', x: 0, y: 1, turn: 90 }
];
const NAME = { 左: '左邊', 右: '右邊', 上: '遠離你的那一邊', 下: '靠近你的那一邊' };
async function stepDirs(id) {
  show('vDirs', 2);
  const got = [];
  let skip = false;
  $('dirSkip').onclick = () => { skip = true; };
  for (const d of DIRS) {
    skip = false;
    $('dirArrow').style.transform = `rotate(${d.turn}deg)`;
    const back = got.length > 0;
    if (back) {                     // 先回到水平，才不會把上一個方向算進來
      $('dirText').textContent = '很好！先把平板放平';
      $('dirArrow').classList.add('off');
      while (!skip && degrees(tilt.read()) > 6) { if (id !== run) return; await frame(); }
    }
    $('dirArrow').classList.remove('off');
    $('dirText').textContent = `把${NAME[d.key]}壓低`;
    $('dirCount').textContent = `${DIRS.indexOf(d) + 1} / 4`;
    let since = 0;
    skip = false;
    while (!skip) {
      if (id !== run) return;
      const v = tilt.read(), now = performance.now();
      if (degrees(v) > 12) { since ||= now; if (now - since > 350) { got.push({ key: d.key, want: { x: d.x, y: d.y }, got: v }); break; } }
      else since = 0;
      await frame();
    }
  }
  const fix = got.length ? findFix(got) : null;
  R.dirs = got.length;
  R.fix = fix ? fix.id : null;
  R.fixLabel = fix ? fix.label : '無法判斷';
  R.missed = DIRS.filter(d => !got.some(g => g.key === d.key)).map(d => d.key);
  if (fix) { tilt.fix = fix.m; try { localStorage.setItem('cgcTilt.fix', fix.id); localStorage.removeItem('cgcTilt.flip'); localStorage.removeItem('cgcTilt.flipV'); } catch { /* 略過 */ } }   // 遊戲會套用同一個修正
}

/* ---------- 4 滾球 ---------- */
async function stepBall(id) {
  show('vBall', 3);
  $('ballCard').hidden = false;
  $('ballQuit').hidden = true;
  const cv = $('board'), c = cv.getContext('2d');
  await clicked('ballGo');
  await goFullscreen();
  tilt.calibrate();                 // 以學生自己的握姿為水平
  $('ballCard').hidden = true;
  $('ballQuit').hidden = false;
  let quit = false, w = 0, h = 0, r = 0, targets = [];
  $('ballQuit').onclick = () => { quit = true; };
  const b = { x: .5, y: .5, vx: 0, vy: 0 };             // 位置用比例，換方向或改大小也不會跑出去
  const spots = [[.12, .18], [.88, .18], [.88, .82], [.12, .82], [.5, .5]];
  const size = () => {
    const box = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    if (w !== box.width || h !== box.height) { w = box.width; h = box.height; cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0);
    r = Math.min(w, h) * .05; targets = spots.map(([x, y]) => [x * w, y * h]);
  };
  let n = 0, last = performance.now(), frames = 0, used = 0, slow = 0;
  const t0 = last;
  while (!quit && n < spots.length && last - t0 < 90000) {
    await frame();
    if (id !== run) return;
    size();
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000);
    if (now - last < 1000) { frames++; used += now - last; if (now - last > 50) slow++; }   // 切到別的分頁的空檔不算
    last = now;
    const v = tilt.read(), g = Math.min(w, h) * 3.4;
    b.vx = (b.vx + v.x * g * dt) * Math.exp(-.7 * dt); b.vy = (b.vy + v.y * g * dt) * Math.exp(-.7 * dt);
    let x = b.x * w + b.vx * dt, y = b.y * h + b.vy * dt;
    if (x < r || x > w - r) { x = Math.max(r, Math.min(w - r, x)); b.vx *= -.35; }
    if (y < r || y > h - r) { y = Math.max(r, Math.min(h - r, y)); b.vy *= -.35; }
    b.x = x / w; b.y = y / h;
    if (Math.hypot(x - targets[n][0], y - targets[n][1]) < r * 1.5) n++;
    draw(c, w, h, r, targets, n, x, y);
  }
  R.hits = n; R.time = (last - t0) / 1000;
  R.fps = used ? frames / used * 1000 : 0; R.slow = frames ? slow / frames * 100 : 0;
  R.rate = tilt.bestRate;
}
function draw(c, w, h, r, targets, n, x, y) {
  c.fillStyle = '#dcb27a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(110,62,24,.28)'; c.lineWidth = 2; c.beginPath();
  for (let i = r * 2.4; i < h; i += r * 2.4) { c.moveTo(0, i); c.lineTo(w, i); }
  c.stroke();
  targets.forEach(([tx, ty], i) => {
    if (i > n) return;
    c.beginPath(); c.arc(tx, ty, r * 1.7, 0, 7); c.fillStyle = i < n ? '#1c9b52' : '#ffc02e'; c.fill();
    c.lineWidth = r * .16; c.strokeStyle = '#4a2814'; c.stroke();
    c.fillStyle = i < n ? '#fff' : '#33200f'; c.font = `800 ${r * 1.7}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i < n ? '✓' : i + 1, tx, ty + r * .08);
  });
  c.beginPath(); c.arc(x + r * .25, y + r * .32, r, 0, 7); c.fillStyle = 'rgba(40,20,5,.35)'; c.fill();
  const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(.45, '#c3ccd6'); g.addColorStop(1, '#56616e');
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = g; c.fill();
}

/* ---------- 5 結果 ---------- */
const WHY = {
  https: '這個網址不是 HTTPS，瀏覽器不提供感測器。請改用 https 開頭的網址。',
  policy: '感測器被封鎖了，可能是學校的管理政策，或這個網站的感測器權限被關閉。請老師洽詢資訊組。',
  hardware: '讀不到感測器，這台機器可能沒有內建。',
  permission: '沒有取得感測器的使用權限。請按「重新檢測」，跳出詢問時選「允許」；如果沒有跳出詢問，可能是學校的管理政策封鎖了。',
  unknown: '收不到傾斜數值。可能沒有內建感測器，或被學校的管理政策關閉。'
};
function rows() {
  if (!R.source) return [['bad', '傾斜感測器', '讀不到']];
  const grade = (v, good, ok) => v >= good ? 'good' : v >= ok ? 'warn' : 'bad';
  const list = [['good', '傾斜感測器', R.source === 'orientation' ? '讀得到角度' : '讀得到加速度（沒有角度）']];
  list.push([R.jitter < .5 ? 'good' : R.jitter < 1.5 ? 'warn' : 'bad', '放著不動的晃動', `${R.jitter.toFixed(2)} 度`]);
  list.push(R.dirs === 4 && R.fix === 'none' ? ['good', '四個方向', '全部正確'] : R.fix ? ['warn', '四個方向', R.missed.length ? `${R.missed.map(k => `「${k}」`).join('')}沒測到` + (R.fix === 'none' ? '' : `，${R.fixLabel}`) : `${R.fixLabel}，遊戲可以自動修正`] : ['bad', '四個方向', R.missed.length ? `${R.missed.map(k => `「${k}」`).join('')}沒測到` : R.fixLabel]);
  list.push([grade(R.rate, 30, 15), '感測器每秒更新', `${R.rate} 次`]);
  list.push([grade(R.fps, 45, 25), '畫面流暢度', `每秒 ${Math.round(R.fps)} 張`]);
  list.push([R.hits === 5 ? 'good' : R.hits >= 2 ? 'warn' : 'bad', '滾球', R.hits === 5 ? `${R.time.toFixed(1)} 秒完成` : `完成 ${R.hits} / 5`]);
  list.push([R.lock === 'yes' ? 'good' : 'warn', '鎖定橫向畫面', R.lock === 'yes' ? '可以' : '不行，請先手動鎖定螢幕旋轉']);
  return list;
}
const WORD = { good: '正常', warn: '留意', bad: '不行' };
function result() {
  show('vResult', 4);
  const list = rows(), bad = list.some(r => r[0] === 'bad'), warn = list.some(r => r[0] === 'warn'), kind = bad ? 'bad' : warn ? 'warn' : 'good';
  $('verdict').className = `verdict ${kind}`;
  $('verdictTitle').textContent = !R.source ? '這台不能用傾斜玩' : { good: '這台可以玩', warn: '這台可以玩，有地方要留意', bad: '這台可能不好玩' }[kind];
  $('verdictText').textContent = !R.source ? WHY[R.why] || WHY.unknown : kind === 'good' ? '請把這個畫面給老師看。' : '請把這個畫面給老師看，標示「留意」或「不行」的項目要再確認。';
  $('rows').replaceChildren(...list.map(([k, a, v]) => {
    const tr = document.createElement('tr');
    for (const [t, cls] of [[a, ''], [v, 'val'], [WORD[k], `tag ${k}`]]) { const td = document.createElement('td'), s = document.createElement('span'); s.textContent = t; s.className = cls; td.append(s); tr.append(td); }
    return tr;
  }));
  const ua = navigator.userAgent, os = /CrOS/.test(ua) ? 'ChromeOS' : /iPad|iPhone/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad／iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : '其他';
  const info = [`系統 ${os}`, `瀏覽器 ${(ua.match(/(?:Chrome|Version)\/(\d+)/) || [])[1] || '不明'} 版`, `畫面 ${innerWidth}×${innerHeight}`, navigator.maxTouchPoints ? '有觸控' : '沒有觸控'];
  $('info').textContent = info.join('　');
  $('report').value = ['滾球迷宮 感測器檢測', new Date().toLocaleString('zh-TW', { hour12: false }), $('verdictTitle').textContent, ...(R.source ? [] : [$('verdictText').textContent]), ...list.map(([k, a, v]) => `[${WORD[k]}] ${a}：${v}`), ...info].join('\n');
}
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('report').value); }
  catch { $('report').hidden = false; $('report').select(); document.execCommand('copy'); $('report').hidden = true; }
  $('copy').textContent = '已複製';
  setTimeout(() => { $('copy').textContent = '複製結果'; }, 1600);
};

async function begin() {
  const id = ++run;
  for (const k of Object.keys(R)) delete R[k];
  tilt.stop(); tilt.raw = tilt.source = null; tilt.bestRate = 0; tilt.stamps = [];
  const allowed = await tilt.start();                    // 授權要最先要求，才算在這次點擊裡
  await goFullscreen();
  if (!await stepRead(allowed)) return id === run && result();
  for (const step of [stepStill, stepDirs, stepBall]) { await step(id); if (id !== run) return; }
  result();
}
$('start').onclick = begin;
$('again').onclick = begin;
show('vIntro', -1);
