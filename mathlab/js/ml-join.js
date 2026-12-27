/* 數學實驗室（Classroom Game Center 版）— 學生平板端
   流程：掃 QR Code → 選座號 → 等老師開始 → 自己一局一局玩（可重玩，每局成績都上排行榜）
   老師改設定：下一局生效；老師「全員重新開始」：目前這局結束（分數保留），用新設定重開；
   時間到或老師結束：鎖定畫面，請學生看大螢幕檢討。 */
import { connect, isPermissionError } from './ml-net.js?v=ml20';
import { liveStudent } from '../../live/student.js?v=lv3';   // 看老師的手寫講解、聽老師的聲音

const LG = window.LG, M = LG.ml, U = LG.util;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const token = params.get('t');

let net = null, uid = null, pass = null, room = null, seat = null;
let gs = null, active = false, lobby = null, zone = null, m3d = null;
let run = null, runCount = 0, best = 0, writeQ = Promise.resolve();
let appliedVer = null, seenRestart = null, pendingSettings = null, autoStartTimer = null;
const unsubs = [];

/* ---------- 共用小工具 ---------- */
function setStatus(type, html) { const el = $('joinStatus'); el.className = 'mj-status ' + type; el.innerHTML = html; }
let toastTimer = null;
function toast(text, type = '') {
  const el = $('mlToast');
  el.textContent = text; el.className = 'ml-toast show ' + type;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = 'ml-toast'; }, 3200);
}
const seatKey = () => `cgcMathLab.seat.${room}`;
function enqueue(fn) { writeQ = writeQ.then(fn).catch(e => console.warn('寫入失敗', e)); return writeQ; }
function goFullscreen() {
  const d = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : null;
    if (p && p.catch) p.catch(() => {});
  } catch { /* 不支援全螢幕（例如 iPhone）時略過 */ }
}
// 瀏覽器只允許「點一下」時進入全螢幕：掃碼後第一次點畫面（選座號）就進入；
// 重新整理或不小心退出全螢幕後，再點任何地方也會自動回到全螢幕。
window.addEventListener('pointerup', goFullscreen, { capture: true });
window.addEventListener('touchend', goFullscreen, { capture: true, passive: true });
let wakeLock = null;
async function keepAwake() { try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch { /* 不支援時略過 */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && seat) keepAwake(); });
$('joinFsBtn').addEventListener('click', goFullscreen);

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    if (!token) throw new Error('網址中沒有房間通行證，請重新掃描教室的 QR Code。');
    net = await connect('ml-student');
    uid = await net.signIn();
    pass = await net.get(`joinPasses/${token}`);
    if (!pass) throw new Error('通行證不存在、已關閉或已到期。');
    room = pass.roomCode;
    $('roomInfo').textContent = `房間 ${room}`;
    if (net.now() < pass.opensAt) {
      setStatus('info', `房間尚未開放，請於 ${new Date(pass.opensAt).toLocaleString('zh-TW', { hour12: false })} 後再加入。`);
      return;
    }
    // 同一台平板重新整理：已經登記過座號就直接回到遊戲
    const mine = await net.get(`playerAccess/${room}/${uid}`).catch(() => null);
    if (mine && mine.joinToken === token && Number.isInteger(mine.seat)) {
      seat = mine.seat;
      enterGame();
      return;
    }
    setStatus('ok', '通行證有效。');
    $('seatPanel').classList.remove('hidden');
    unsubs.push(net.on(`mlLobby/${token}`, v => { lobby = v; renderSeats(); }, () => renderSeats()));
    renderSeats();
  } catch (e) {
    setStatus('error', isPermissionError(e) ? '這個加入連結無效、已關閉或已到期。請重新掃描大螢幕上的 QR Code。' : M.esc(e?.message || '無法加入房間。'));
  }
}

/* ---------- 選座號 ---------- */
function renderSeats() {
  const n = Number(lobby?.classSize) || 40;
  const taken = lobby?.taken || {};
  let saved = null;
  try { saved = Number(localStorage.getItem(seatKey())) || null; } catch { /* 無法讀取時略過 */ }
  const g = $('seatGrid');
  g.style.setProperty('--cols', n > 40 ? 10 : n > 30 ? 8 : n > 20 ? 7 : 6);
  g.innerHTML = '';
  for (let i = 1; i <= n; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = i;
    b.className = 'mj-seat';
    const isTaken = !!taken[i] && i !== saved;
    if (isTaken) { b.classList.add('taken'); b.disabled = true; b.title = '已有人選擇'; }
    if (i === saved) b.classList.add('mine');
    b.addEventListener('click', () => askSeat(i));
    g.appendChild(b);
  }
}

function askSeat(n) {
  goFullscreen();
  $('confirmSeat').textContent = n;
  $('seatConfirm').classList.remove('hidden');
  $('confirmYes').onclick = () => joinSeat(n);
  $('confirmNo').onclick = () => $('seatConfirm').classList.add('hidden');
}

async function joinSeat(n) {
  goFullscreen();   // 要在按鈕事件當下（等待網路前）呼叫，瀏覽器才允許
  $('confirmYes').disabled = true;
  try {
    const now = Date.now();
    await net.update('', {
      [`seatClaims/${room}/${n}`]: { uid, joinToken: token, joinedAt: now },
      [`playerAccess/${room}/${uid}`]: { seat: n, joinToken: token, joinedAt: now }
    });
    seat = n;
    try { localStorage.setItem(seatKey(), String(n)); } catch { /* 略過 */ }
    $('seatConfirm').classList.add('hidden');
    goFullscreen();
    enterGame();
  } catch (e) {
    $('seatConfirm').classList.add('hidden');
    setStatus('error', isPermissionError(e) ? `${n} 號已經有人使用。請確認座號；如果真的是你的座號，請老師在大螢幕「釋放」這個座號。` : M.esc(e?.message || '加入失敗。'));
  } finally {
    $('confirmYes').disabled = false;
  }
}

/* ---------- 進入遊戲 ---------- */
let duck = 1;   // 老師說話時把遊戲聲音壓低
const applyVolume = () => LG.audio.setVolume(LG.settings.data.volume * duck);
async function enterGame() {
  unsubs.splice(0).forEach(f => { try { f(); } catch { /* 略過 */ } });
  $('joinView').classList.add('hidden');
  document.body.classList.add('in-game');
  keepAwake();
  createZone();
  // 先前（重新整理前）沒玩完的局標成「中斷」，分數保留
  try {
    const mine = await net.get(`mlRuns/${room}/${uid}`) || {};
    for (const [id, r] of Object.entries(mine)) {
      runCount = Math.max(runCount, Number(r.no) || 0);
      best = Math.max(best, Number(r.score) || 0);
      if (r.status === 'playing') enqueue(() => net.update(`mlRuns/${room}/${uid}/${id}`, { status: 'stopped', updatedAt: net.TS }));
    }
  } catch (e) { console.warn(e); }
  zone.refreshRail();
  let hadAccess = false;
  unsubs.push(net.on(`playerAccess/${room}/${uid}`, v => {
    if (v) { hadAccess = true; return; }
    if (!hadAccess) return;
    released();
  }));
  watchAway();
  liveStudent({ net, room, uid, seat: () => seat, board: 'board.html', busy: () => canStart(), duck: on => { duck = on ? .3 : 1; applyVolume(); }, slot: () => zone?.hud?.el || null });
  unsubs.push(net.on(`activePlayers/${room}/${uid}`, v => { active = v === true; syncState(); }, () => { active = false; syncState(); }));
  unsubs.push(net.on(`gameState/${room}`, onGameState, () => showCover('⚠', '連線中斷', '房間可能已關閉，請詢問老師。')));
  setInterval(() => { syncState(); zone.refreshRail(); }, 500);
}

/* ---------- 離開遊戲畫面回報：切到別的 App、關掉螢幕、視窗失去焦點 ----------
   寫在自己的 playerAccess 底下（away、awayAt），大螢幕右側名單會把這個座號置頂並標上 ⚡。 */
let awaySent = null, blurTimer = 0;
function reportAway(away) {
  if (!seat || !room || away === awaySent) return;
  awaySent = away;
  net.update(`playerAccess/${room}/${uid}`, away ? { away: true, awayAt: net.TS } : { away: null, awayAt: null })
    .catch(e => { awaySent = null; console.warn('離開狀態回報失敗', e); });
}
function watchAway() {
  const hidden = () => document.visibilityState === 'hidden';
  const back = () => { clearTimeout(blurTimer); if (!hidden()) reportAway(false); };
  document.addEventListener('visibilitychange', () => { if (hidden()) { clearTimeout(blurTimer); reportAway(true); } else back(); });
  window.addEventListener('pagehide', () => reportAway(true));
  // 失去焦點（分割畫面、下拉通知、點到別的視窗）超過 1.5 秒才算離開，避免誤判
  window.addEventListener('blur', () => { clearTimeout(blurTimer); blurTimer = setTimeout(() => { if (!document.hasFocus()) reportAway(true); }, 1500); });
  window.addEventListener('focus', back);
  window.addEventListener('pointerdown', back, { capture: true });
  reportAway(hidden());   // 重新整理後清掉上次留下的「離開」標記
}

function released() {
  stopRun();
  try { localStorage.removeItem(seatKey()); } catch { /* 略過 */ }
  showCover('↺', '座號已釋放', `老師釋放了 ${seat} 號，請重新選擇正確的座號。`);
  setTimeout(() => location.reload(), 2600);
}

/* ---------- 老師的遊戲狀態 ---------- */
function onGameState(v) {
  gs = v || { status: 'setup' };
  const s = M.sanitize(gs.settings);
  const ver = Number(gs.settingsVer) || 0, rs = Number(gs.restartSeq) || 0;
  if (appliedVer === null) { applySettings(s, ver); seenRestart = rs; }
  else if (rs !== seenRestart) { seenRestart = rs; forcedRestart(s, ver); return; }
  else if (ver !== appliedVer) {
    pendingSettings = { s, ver };
    if (!inRun()) applyPending();
    else toast('老師更新了設定，下一局開始生效', 'info');
  }
  syncState();
}

function applySettings(s, ver) {
  pendingSettings = null;
  appliedVer = ver;
  M.applyToEngine(s);
  if (zone && zone.state === 'idle') zone.showIdle();
}
function applyPending() { if (pendingSettings) applySettings(pendingSettings.s, pendingSettings.ver); }
const inRun = () => !!zone && !['idle', 'result'].includes(zone.state);
const sessionOver = () => !!gs && gs.status === 'running' && Number(gs.endsAt) > 0 && net.now() >= Number(gs.endsAt);
const isLocked = () => !!gs && (gs.status === 'locked' || sessionOver());
const canStart = () => !!gs && gs.status === 'running' && active && !isLocked();

function forcedRestart(s, ver) {
  const was = inRun();
  stopRun();
  applySettings(s, ver);
  syncState();
  if (canStart()) {
    toast(was ? '老師讓全班用新設定重新開始！' : '老師更新了設定，馬上開始！', 'warn');
    clearTimeout(autoStartTimer);
    autoStartTimer = setTimeout(() => { if (zone.state === 'idle' && canStart()) zone.startGame(); }, 1600);
  }
}

/* 依目前狀態決定：鎖定畫面、停止參加、或可以玩 */
let lastGate = '';
function syncState() {
  if (!zone || !gs) return;
  let gate;
  if (isLocked()) gate = 'locked';
  else if (gs.status !== 'running') gate = 'wait';
  else if (!active) gate = 'inactive';
  else gate = 'play';
  if (gate === lastGate) return;
  const prev = lastGate;
  lastGate = gate;
  if (gate === 'locked') {
    stopRun();
    LG.audio.play('fanfare');
    showCover('🔒', '遊戲時間結束', '請抬頭看大螢幕，老師要一起檢討錯題。', true);
  } else {
    hideCover();
    if (gate === 'inactive' && inRun()) { stopRun(); toast('老師暫停了你這一局的參賽', 'bad'); }
    if (gate === 'play' && prev && prev !== 'play') toast('老師已開始遊戲，按「開始挑戰」！', 'ok');
    if (zone.state === 'idle') zone.showIdle();
  }
}

function showCover(icon, title, text, withStats) {
  $('coverIcon').textContent = icon;
  $('coverTitle').textContent = title;
  $('coverText').textContent = text;
  $('coverStats').innerHTML = withStats && runCount
    ? `<div><small>本節玩了</small><b>${runCount}</b><small>局</small></div><div><small>最高分</small><b>${best}</b><small>分</small></div>` : '';
  $('coverView').classList.remove('hidden');
}
function hideCover() { $('coverView').classList.add('hidden'); }

/* ---------- 每局成績寫回 Firebase ---------- */
function runPath() { return `mlRuns/${room}/${uid}/${run.id}`; }

function createRun(z) {
  runCount++;
  run = { id: M.runId(), no: runCount, status: 'playing' };
  const data = { seat, no: run.no, score: 0, done: 0, ok: 0, total: z.cfg.levels.length, status: 'playing', startedAt: net.TS, updatedAt: net.TS, sv: appliedVer || 0 };
  const path = runPath();
  enqueue(() => net.set(path, data));
}

function reportLevel(z) {
  if (!run || run.status !== 'playing') return;
  const i = z.results.length - 1, r = z.results[i], R = z.cfg.levels[i];
  if (!r || !R) return;
  const t = R.trace || {};
  const lv = { m: R.mech, b: t.b, u: t.u, d: t.d, k: t.k, used: t.used, s: t.s, s2: t.s2, r: r.status, sc: r.score };
  const upd = { score: z.score, done: z.results.length, ok: z.results.filter(x => x.status !== 'fail').length, updatedAt: net.TS, [`lv/${i}`]: lv };
  best = Math.max(best, z.score);
  const path = runPath();
  enqueue(() => net.update(path, upd));
}

function finishRun(status) {
  if (!run || run.status !== 'playing') return;
  run.status = status;
  const path = runPath();
  enqueue(() => net.update(path, { status, updatedAt: net.TS }));
  run = null;
}

function stopRun() {
  clearTimeout(autoStartTimer);
  if (!zone) return;
  if (inRun()) finishRun('stopped');
  if (zone.state !== 'idle') zone.reset();
}

/* ---------- 平板版遊戲區（橫式：作答區最大化，計時、分數放在側欄） ---------- */
class MLZone extends LG.Zone {
  constructor(idx, host) {
    super(idx, host);
    this.root.classList.add('ml-land');
    this.buildRail();
    this.setSide(localStorage.getItem('cgcMathLab.railSide') === 'right' ? 'right' : 'left');
  }

  buildRail() {
    const h = this.hud.el;
    const top = U.el('div', 'ml-top', `
      <div class="ml-seat"><b class="ml-seatno"></b><span>號</span></div>
      <div class="ml-runinfo"><span class="ml-runno"></span><span class="ml-best"></span></div>`);
    const sess = U.el('div', 'ml-sess', '<small>全場剩餘</small><b class="ml-sesst">--:--</b>');
    const tools = U.el('div', 'ml-tools', '<div class="ml-tool ml-side">⇄ 側欄換邊</div><div class="ml-tool ml-fs">⛶ 全螢幕</div>');
    h.prepend(top);
    h.appendChild(sess);
    h.appendChild(tools);
    this.rail = { seatno: top.querySelector('.ml-seatno'), runno: top.querySelector('.ml-runno'), best: top.querySelector('.ml-best'), sess, sesst: sess.querySelector('.ml-sesst') };
    LG.input.onTap(tools.querySelector('.ml-side'), () => this.setSide(this.side === 'left' ? 'right' : 'left'));
    LG.input.onTap(tools.querySelector('.ml-fs'), goFullscreen);
  }

  setSide(side) {
    this.side = side;
    this.root.classList.toggle('rail-right', side === 'right');
    try { localStorage.setItem('cgcMathLab.railSide', side); } catch { /* 略過 */ }
  }

  refreshRail() {
    if (!this.rail) return;
    const r = this.rail;
    r.seatno.textContent = seat ?? '';
    r.runno.textContent = run ? `第 ${run.no} 局` : runCount ? `已玩 ${runCount} 局` : '尚未開始';
    r.best.textContent = best ? `最佳 ${best}` : '';
    const ends = Number(gs?.endsAt) || 0;
    const show = !!gs && gs.status === 'running' && ends > 0;
    r.sess.classList.toggle('hidden', !show);
    if (show) {
      const left = ends - net.now();
      r.sesst.textContent = M.mmss(left);
      r.sess.classList.toggle('low', left <= 60000);
    }
  }

  renderHud() {
    super.renderHud();
    // 側欄的能量條改成直的
    const b = this.hud.bar;
    if (b.style.transform.startsWith('scaleX')) b.style.transform = b.style.transform.replace('scaleX', 'scaleY');
  }

  showIdle() {
    super.showIdle();
    if (!this.screen) return;
    const btn = this.screen.querySelector('.btn-start');
    const note = U.el('div', 'ml-idle-note');
    let msg = '';
    if (!gs || gs.status === 'setup') msg = '等待老師按「開始遊戲」…';
    else if (isLocked()) msg = '遊戲時間已結束';
    else if (!active) msg = '老師還沒有勾選你參加，請稍候';
    if (msg) {
      btn.classList.add('disabled'); btn.textContent = '等待老師'; note.innerHTML = M.esc(msg).replace(/…$/, '') + '<span class="ml-dots"><i>.</i><i>.</i><i>.</i></span>';
      if (!isLocked()) this.addWaitFx();
    }
    else note.textContent = runCount ? '可以重玩！每一局的成績都會留在大螢幕排行榜上' : '準備好就按「開始挑戰」';
    btn.after(note);
  }

  /* 等待老師開始時的待機動畫：飄浮的數學符號、光環、跳動的吉祥物 */
  addWaitFx() {
    const root = this.screen;
    root.classList.add('ml-waiting');
    const SYM = ['π', '√', '∑', '∞', 'θ', 'x²', '÷', '±', '∫', 'Δ', 'sin', 'log', '≠', '½', 'y=x', '∠', '%', 'eˣ', 'n!', '≤'];
    const COL = ['#ffd34d', '#8cf06a', '#4fe0b0', '#5ab8ff', '#ff7ab6', '#c9a6ff'];
    const layer = U.el('div', 'ml-wait-fx');
    let h = '<div class="ml-wait-ring"></div><div class="ml-wait-ring r2"></div>';
    for (let i = 0; i < 22; i++) {
      const st = [`--x:${(i * 37 + 11) % 96 + 2}%`, `--d:${(-(i * 1.37) % 14).toFixed(2)}s`, `--t:${11 + (i * 7) % 9}s`, `--s:${(1.1 + (i * 5 % 7) * 0.22).toFixed(2)}em`, `--c:${COL[i % COL.length]}`, `--r:${(i % 2 ? 1 : -1) * (90 + i * 13 % 200)}deg`, `--w:${(i % 3 - 1) * 6}vw`].join(';');
      h += `<span style="${st}">${SYM[i % SYM.length]}</span>`;
    }
    layer.innerHTML = h;
    root.prepend(layer);
  }

  startGame() {
    if (!canStart() || this.state === 'intro') return;
    applyPending();
    super.startGame();
    if (this.cfg) createRun(this);
    this.refreshRail();
  }

  reset() { finishRun('stopped'); super.reset(); this.refreshRail(); }

  win() { super.win(); reportLevel(this); this.refreshRail(); }

  fail(reason) {
    const was = this.state;
    super.fail(reason);
    if (was === 'playing') reportLevel(this);
  }

  showResult() {
    finishRun('done');
    super.showResult();
    this.refreshRail();
    // 總分畫面的頒獎台只看這台平板；改寫說明文字
    const note = this.screen && this.screen.querySelector('.pd-note');
    if (note) note.textContent = `你的第 ${runCount} 局｜本節最佳 ${best} 分（全班排名看大螢幕）`;
  }
}

function createZone() {
  if (zone) return;
  const host = $('zones');
  // 吉祥物：依教室代碼＋座號隨機、均勻分配角色；選「冒險者」時再換成 3D 動畫（失敗就用靜態圖）
  LG.mascot.seatAt(room, seat);
  zone = new MLZone((seat - 1) % 3, host);
  LG.game.zones = [zone, zone, zone];   // 3D 特效以區號找遊戲區
  zone.refreshRail();
  import('./mascot3d.js?v=ml20').then(m => { m3d = m; m.sync(); }).catch(e => console.warn('3D 吉祥物模組載入失敗', e));
}

/* ---------- 遊戲引擎啟動（取代原版 main.js） ---------- */
function startEngine() {
  LG.settings.load();
  LG.settings.set('fx', LG.ml.DEFAULTS.fx);
  LG.settings.set('volume', LG.ml.DEFAULTS.volume);
  LG.applyTheme(LG.settings.data.theme);
  const warm = document.createElement('div');
  warm.setAttribute('aria-hidden', 'true');
  warm.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;font-family:"Barlow Condensed"';
  warm.innerHTML = U.tex('\\log_{\\frac{1}{2}}\\sqrt{2}+\\dfrac{3}{2}x^{2}\\le10^{-12}') + '<b>0123456789</b>';
  document.body.appendChild(warm);
  LG.game = { zones: [], paused: false, best: 0 };
  LG.settings.onChange(k => {
    if (k === 'volume' || k === '*') applyVolume();
    if (k === 'theme' || k === '*') { LG.applyTheme(LG.settings.data.theme); LG.fx3d.clear(); if (zone) zone.onSettingsChanged(); }
    if (k === 'fx' || k === 'renderScale' || k === '*') LG.fx3d.applySetting();
    if ((k === 'mascot' || k === 'mascotSet') && zone) { LG.mascot.preload(); if (m3d) m3d.sync(); zone.onSettingsChanged(); }
  });
  LG.audio.setVolume(LG.settings.data.volume);
  LG.fx3d.applySetting();
  const unlock = () => LG.audio.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('pointerup', unlock, { capture: true });
  let last = performance.now();
  const frame = t => {
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    if (zone) { try { zone.update(dt); } catch (e) { console.error(e); } }
    try { LG.fx3d.frame(dt); } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

startEngine();
boot();
