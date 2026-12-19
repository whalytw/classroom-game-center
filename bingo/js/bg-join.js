/* 賓果連線（Classroom Game Center 版）— 學生平板端（橫式）
   流程：掃 QR Code → 選座號 → 排好賓果表、選美術風格 → 老師開始後表格與風格鎖定 →
   每輪：選希望號碼（全班同一個倒數）→ 一題數學實驗室的題目 → 全班同步看開獎動畫 → 自動圈號、連線
   寫入：bgBoard/{room}/{uid}（表格、風格；開始後加上 gid）；bgAns/{room}/{uid}/{gid}/{輪}（希望號碼 w、確定 c、作答結果 a） */
import { connect, isPermissionError } from './bg-net.js?v=bg6';
import { sanitize, roundPoints, summaryOf, nextDiff, DIFF_LABEL, OK_POINTS, WRONG_POINTS, strToCells, strToNums, numsToStr, cellsToStr, validCells, fillRandom, autoWishes, completed, esc, mmss } from './bg-common.js?v=bg6';
import { Board, STYLES, READY_STYLES } from './bg-board.js?v=bg6';
import { ANIMS, READY_ANIMS, animDur, DrawShow, SUMMARY_MS } from './bg-anims.js?v=bg6';
import { unlockAudio, setVolume, sfx } from './bg-audio.js?v=bg6';
import { WaitPets } from './bg-pets.js?v=bg6';
import { AwardShow, awardList, awardPlan } from './bg-award.js?v=bg6';

const LG = window.LG, U = LG.util;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const token = params.get('t');

let net, uid, pass, room, seat = null;
let gs = null, S = null, active = false, lobby = null;
let board = null, cells = [], style = 'paper', boardGid = '', writeT = 0;
let wishes = [], wishRound = '', confirmed = '';
let zone = null, quizKey = '', quizOpen = false, myAns = {}, quizRes = {}, quizQ = {}, diffNow = '', diffGid = '';
let revealed = '', lastLines = 0, wasDone = false, mineSrv = {};
const show = new DrawShow(document.body);
const pets = new WaitPets(document.body);   // 等其他同學時的小動物
const award = new AwardShow(document.body);   // 遊戲結束的頒獎典禮（和大螢幕同步）
const unsubs = [];

/* ---------- 小工具 ---------- */
function setStatus(type, html) { const el = $('joinStatus'); el.className = 'bj-status ' + type; el.innerHTML = html; }
let toastT = 0;
function toast(text, type = '') { const el = $('toast'); el.innerHTML = text; el.className = 'bj-toast show ' + type; clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'bj-toast'; }, 3000); }
const seatKey = () => `cgcBingo.seat.${room}`;
function goFullscreen() {
  const d = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  try { const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen?.(); p?.catch?.(() => {}); } catch { /* 不支援時略過 */ }
}
window.addEventListener('pointerup', () => { goFullscreen(); unlockAudio(); LG.audio.unlock(); }, { capture: true });
let wakeLock = null;
async function keepAwake() { try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch { /* 略過 */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && seat) keepAwake(); });
$('joinFsBtn').addEventListener('click', goFullscreen);
$('fsBtn').addEventListener('click', goFullscreen);

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    if (!token) throw new Error('網址中沒有房間通行證，請重新掃描教室的 QR Code。');
    net = await connect('bg-student');
    uid = await net.signIn();
    pass = await net.get(`joinPasses/${token}`);
    if (!pass) throw new Error('通行證不存在、已關閉或已到期。');
    room = pass.roomCode;
    $('roomInfo').textContent = `房間 ${room}`;
    if (net.now() < pass.opensAt) { setStatus('info', `房間尚未開放，請於 ${new Date(pass.opensAt).toLocaleString('zh-TW', { hour12: false })} 後再加入。`); return; }
    const mine = await net.get(`playerAccess/${room}/${uid}`).catch(() => null);
    if (mine && mine.joinToken === token && Number.isInteger(mine.seat)) { seat = mine.seat; enterGame(); return; }
    setStatus('ok', '通行證有效。');
    $('seatPanel').classList.remove('hidden');
    unsubs.push(net.on(`mlLobby/${token}`, v => { lobby = v; renderSeats(); }, () => renderSeats()));
    renderSeats();
  } catch (e) {
    setStatus('error', isPermissionError(e) ? '這個加入連結無效、已關閉或已到期。請重新掃描大螢幕上的 QR Code。' : esc(e?.message || '無法加入房間。'));
  }
}

/* ---------- 選座號 ---------- */
function renderSeats() {
  const n = Number(lobby?.classSize) || 40, taken = lobby?.taken || {};
  let saved = null;
  try { saved = Number(localStorage.getItem(seatKey())) || null; } catch { /* 略過 */ }
  const g = $('seatGrid');
  g.style.setProperty('--cols', n > 40 ? 10 : n > 30 ? 8 : n > 20 ? 7 : 6);
  g.innerHTML = '';
  for (let i = 1; i <= n; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = i; b.className = 'bj-seat';
    if (taken[i] && i !== saved) { b.classList.add('taken'); b.disabled = true; }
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
  goFullscreen(); unlockAudio();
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
    enterGame();
  } catch (e) {
    $('seatConfirm').classList.add('hidden');
    setStatus('error', isPermissionError(e) ? `${n} 號已經有人使用。請確認座號；如果真的是你的座號，請老師在大螢幕「釋放」這個座號。` : esc(e?.message || '加入失敗。'));
  } finally { $('confirmYes').disabled = false; }
}

/* ---------- 進入遊戲 ---------- */
async function enterGame() {
  unsubs.splice(0).forEach(f => { try { f(); } catch { /* 略過 */ } });
  $('joinView').classList.add('hidden');
  $('gameView').classList.remove('hidden');
  keepAwake();
  applySide(localStorage.getItem('cgcBingo.side') === 'swap');
  $('meSeat').textContent = `${seat} 號`;
  try { style = READY_STYLES.includes(localStorage.getItem('cgcBingo.style')) ? localStorage.getItem('cgcBingo.style') : READY_STYLES[(seat - 1) % READY_STYLES.length]; } catch { /* 略過 */ }
  board = new Board($('board'), { tray: $('tray'), style, onChange: onBoardChange, onWish: onWish });
  // 重新整理：接回之前排好的表格
  const saved = await net.get(`bgBoard/${room}/${uid}`).catch(() => null);
  if (saved) {
    cells = strToCells(saved.cells);
    if (STYLES[saved.sty]?.ready) style = saved.sty;
    boardGid = saved.gid || '';
  }
  board.setStyle(style);
  buildStyles();
  createZone();
  let hadAccess = false;
  unsubs.push(net.on(`playerAccess/${room}/${uid}`, v => { if (v) { hadAccess = true; return; } if (hadAccess) released(); }));
  watchAway();
  unsubs.push(net.on(`activePlayers/${room}/${uid}`, v => { active = v === true; render(); }, () => { active = false; render(); }));
  /* 自己的表格：開局後伺服器上的版本跟這台不同（寫入失敗、斷線），就重寫一次，老師端才算得到你 */
  let healT = 0;
  unsubs.push(net.on(`bgBoard/${room}/${uid}`, v => {
    if (!locked() || boardGid !== gid()) return;
    if (v && v.gid === boardGid && v.cells === cellsToStr(cells)) return;
    clearTimeout(healT);
    healT = setTimeout(() => { if (locked() && boardGid === gid()) writeBoard(true); }, 800);
  }, () => {}));
  unsubs.push(net.on(`bgAns/${room}/${uid}`, v => { mineSrv = v || {}; restoreMine(); render(); }, () => {}));
  unsubs.push(net.on(`gameState/${room}`, onGameState, () => showCover('⚠', '連線中斷', '房間可能已關閉，請詢問老師。')));
  $('sideBtn').addEventListener('click', () => { const sw = !document.body.classList.contains('swap'); applySide(sw); try { localStorage.setItem('cgcBingo.side', sw ? 'swap' : ''); } catch { /* 略過 */ } });
  $('tools').addEventListener('click', onTool);
  $('card').addEventListener('click', onTool);
  $('styles').addEventListener('click', e => { const b = e.target.closest('[data-sty]'); if (b && !b.disabled) pickStyle(b.dataset.sty); });
  setInterval(tickUi, 200);
  if (net.mock) window.__bg = { get gs() { return gs; }, get cells() { return cells; }, get board() { return board; }, get zone() { return zone; }, forceAnswer: a => zone?.level && zone.answer(a) };   // 本機測試用
}
function applySide(swap) { document.body.classList.toggle('swap', swap); }
function released() {
  try { localStorage.removeItem(seatKey()); } catch { /* 略過 */ }
  showCover('↺', '座號已釋放', `老師釋放了 ${seat} 號，請重新選擇正確的座號。`);
  setTimeout(() => location.reload(), 2600);
}
function showCover(icon, title, text) { $('coverIcon').textContent = icon; $('coverTitle').textContent = title; $('coverText').textContent = text; $('coverView').classList.remove('hidden'); }

/* 離開遊戲畫面（切到別的 App、關螢幕）回報，大螢幕名單會標 ⚡ */
let awaySent = null, blurTimer = 0;
function reportAway(away) {
  if (!seat || !room || away === awaySent) return;
  awaySent = away;
  net.update(`playerAccess/${room}/${uid}`, away ? { away: true, awayAt: net.TS } : { away: null, awayAt: null }).catch(() => { awaySent = null; });
}
function watchAway() {
  const hidden = () => document.visibilityState === 'hidden';
  const back = () => { clearTimeout(blurTimer); if (!hidden()) reportAway(false); };
  document.addEventListener('visibilitychange', () => { if (hidden()) { clearTimeout(blurTimer); reportAway(true); } else back(); });
  window.addEventListener('pagehide', () => reportAway(true));
  window.addEventListener('blur', () => { clearTimeout(blurTimer); blurTimer = setTimeout(() => { if (!document.hasFocus()) reportAway(true); }, 1500); });
  window.addEventListener('focus', back);
  window.addEventListener('pointerdown', back, { capture: true });
  reportAway(hidden());
}

/* ---------- 老師的遊戲狀態 ---------- */
const status = () => gs?.status || 'setup';
const gid = () => gs?.gid || '';
const round = () => gs?.round || null;
const N = () => S?.size || 5;
const locked = () => status() !== 'setup' && !!gid();
function onGameState(v) {
  gs = v || { status: 'setup' };
  const prevSize = S?.size;
  S = sanitize(gs.settings, LG.BOOKS, READY_ANIMS);
  setVolume(S.volume);
  LG.audio.setVolume(S.volume);
  // 表格大小
  if (board.n !== N()) board.setSize(N());
  if (cells.length !== N() * N()) {
    const had = cells.some(Boolean);
    cells = Array(N() * N()).fill(0);
    if (had && prevSize && prevSize !== N()) toast(`老師把表格改成 ${N()}×${N()}，請重新排號`, 'warn');
  }
  // 遊戲開始：表格與風格鎖定（沒填滿的自動隨機補滿）
  if (locked() && boardGid !== gid()) lockBoard();
  if (status() === 'setup' && boardGid) { boardGid = ''; revealed = ''; lastLines = 0; wasDone = false; board.clearLines(); }
  restoreMine();
  syncRound();
  playAward();
  render();
}
/* 頒獎典禮：大螢幕結束後 1.5 秒開始；有名次的同學卡片會標「就是你！」 */
function playAward() {
  if (status() !== 'finished' || !gid()) { if (award.playing) award.stop(); return; }
  const end = Number(gs.endedAt);
  if (!end) return;
  const data = awardList(gs.st), plan = awardPlan(data.list.length, data.mode), startAt = end + 1500;
  if (net.now() > startAt + plan.dur * 1000) return;
  if (show.playing) show.stop();
  if (quizOpen) zone.forceEnd();
  award.play({ key: gid() + ':award', data, startAt, now: () => net.now(), me: uid });
}
function lockBoard() {
  if (!validCells(cells, N())) {
    const had = cells.filter(Boolean).length;
    cells = fillRandom(cells, N());
    if (had < N() * N()) toast(had ? '還沒填的格子已經自動隨機填好' : '已經幫你隨機排好表格', 'warn');
  }
  boardGid = gid();
  lastLines = 0; wasDone = false; revealed = '';
  board.clearLines();
  writeBoard(true);
}
function writeBoard(now) {
  clearTimeout(writeT);
  const go = () => net.set(`bgBoard/${room}/${uid}`, { seat, t: net.TS, cells: cellsToStr(cells), sty: style, gid: boardGid || null }).catch(e => console.warn('表格寫入失敗', e));
  if (now) go(); else writeT = setTimeout(go, 400);
}
function onBoardChange(c) {
  if (locked()) return;
  cells = c;
  writeBoard(false);
  render();
}

/* ---------- 每一輪 ---------- */
const roundKey = () => `${gid()}:${round()?.n}`;
const ansPath = () => `bgAns/${room}/${uid}/${gid()}/${round().n}`;
const drawnSet = () => new Set(strToNums(gs?.drawn));
/* 看得到的已開號碼：已結算的＋這輪動畫已經在這台播完的 */
function markedSet() {
  if (!locked()) return new Set();   // 準備下一局：大螢幕還留著上一局的號碼給排行榜用，平板不要顯示
  const s = drawnSet(), r = round();
  if (r && r.ph === 'draw' && revealed === roundKey()) strToNums(r.nums).forEach(v => s.add(v));
  return s;
}
function isPlaying() { return status() === 'playing' && active && boardGid === gid() && !!gid(); }
function syncRound() {
  const r = round();
  if (!isPlaying() || !r) { closeQuizIfStale(); show.playing && status() !== 'playing' && show.stop(); return; }
  const key = roundKey();
  if (r.ph === 'pick') {
    if (wishRound !== key) {
      wishRound = key; wishes = []; myAns = {};
      board.setWishes([]);
      sfx('go');
    }
  }
  if (r.ph === 'draw') playDraw(r, key);
  else if (show.playing) show.stop();
  if (r.ph !== 'quiz') closeQuizIfStale();
}
/* 重新整理後：從伺服器接回這一輪的希望號碼、確定、作答結果 */
function restoreMine() {
  const r = round();
  if (!r || !gid()) return;
  const key = roundKey(), m = mineSrv?.[gid()]?.[r.n];
  if (!m) return;
  if (m.a && !myAns[key]) myAns[key] = m.a;
  if (typeof m.r === 'string' && m.r.length > (quizRes[key] || '').length) quizRes[key] = m.r;
  if (m.c && confirmed !== key) confirmed = key;
  if (m.w && wishRound === key && !wishes.length) wishes = strToNums(m.w);
  if (m.w && wishRound !== key) { wishRound = key; wishes = strToNums(m.w); }
}
function maxWish() { return Math.max(1, Math.min(S.per, N() * N() - drawnSet().size)); }
function onWish(list) {
  if (round()?.ph !== 'pick' || confirmed === roundKey()) { board.setWishes(wishes); return; }
  wishes = list;
  sfx('wish');
  net.update(ansPath(), { s: seat, w: numsToStr(wishes) }).catch(e => console.warn(e));
  render();
}
async function confirmWishes(auto) {
  const r = round();
  if (!r || r.ph !== 'pick' || confirmed === roundKey()) return;
  confirmed = roundKey();
  if (wishes.length < maxWish()) {
    wishes = autoWishes(cells, N(), drawnSet(), maxWish(), wishes);
    board.setWishes(wishes);
    if (auto) toast('時間到！系統幫你選好了希望號碼', 'warn');
  }
  sfx('mark');
  await net.update(ansPath(), { s: seat, w: numsToStr(wishes), c: true }).catch(e => console.warn(e));
  render();
}

/* ---------- 作答：借用數學實驗室的關卡引擎 ---------- */
class BingoZone extends LG.Zone {
  constructor(host) { super(0, host); this.root.classList.add('ml-land', 'bg-zone'); }
  showIdle() { this.clearScreen(); }
  /* 一輪連續作答 total 題：第一題 R 先出好，之後每題依上一題對錯（升降難度）由 o.next() 現出；
     o.onEach(結果, R) 每題回報一次（o 答對、x 答錯、t 逾時）；o.timeFor() 這題能用的秒數；o.label() HUD 標題 */
  ask(R, total, o, onClose) {
    const D = LG.settings.data, secs = o.timeFor();
    this.o = o; this.onClose = onClose; this.total = total; this.cur = R;
    this.cfg = { time: secs, penalty: Math.min(D.penalty, Math.max(3, Math.floor(secs / 4))), base: OK_POINTS, difficulty: D.difficulty, levels: Array(total).fill(R) };
    this.results = []; this.score = 0; this.displayScore = 0; this.scoreAnim = null; this.li = -1; this.reported = true;
    this.combo = 0; this.setCombo(0); this.zfx?.classList.remove('fever');
    this.playIntro(() => this.gotoNext());
  }
  gotoNext() {
    if (!this.cfg) return;
    if (this.li >= this.total - 1) { this.closeQuiz(); return; }
    if (this.li >= 0) {
      // 下一題：依剛才的對錯換難度重新出題；題目出不來就結束這輪（剩下的算答錯）
      const R = this.o.next();
      if (!R) { this.o.onEach('x', null, true); this.closeQuiz(); return; }
      this.cur = this.cfg.levels[this.li + 1] = R;
    }
    const secs = this.o.timeFor();
    this.cfg.time = secs; this.cfg.penalty = Math.min(LG.settings.data.penalty, Math.max(3, Math.floor(secs / 4)));
    this.reported = false;
    super.gotoNext();
  }
  closeQuiz() {
    this.revealToken = null; this.tasks = [];
    this.clearScreen(); this.state = 'idle'; this.cfg = null;
    const f = this.onClose; this.onClose = null;
    if (f) f();
  }
  win() { super.win(); this.report('o'); this.toast('答對了！', `+${OK_POINTS} 分${this.li < this.total - 1 ? '，下一題升級' : ''}`, 'ok'); }
  fail(reason) {
    const was = this.state;
    super.fail(reason);
    if (was !== 'playing') return;
    this.report(reason === 'timeout' ? 't' : 'x');
    this.toast(reason === 'timeout' ? '時間到' : '答錯了', (reason === 'timeout' ? '這題 0 分' : `+${WRONG_POINTS} 分`) + '，看看正解', 'bad');
  }
  report(a) { if (this.reported) return; this.reported = true; if (this.o) this.o.onEach(a, this.cur); }
  /* 時間到了還沒答完（還在轉場、或平板太慢）：直接算逾時並關閉 */
  forceEnd() {
    if (!this.cfg) return;
    if (this.state === 'playing') { this.timeLeft = 0; this.fail('timeout'); this.after(2.5, () => { if (this.cfg) this.closeQuiz(); }); }
    else if (this.state !== 'resolving') { this.report('t'); this.closeQuiz(); }
  }
  scoreFly() { /* 不顯示數學實驗室的「基本分＋剩餘秒數」 */ }
  renderHud() {
    super.renderHud();
    const b = this.hud.bar;
    if (b.style.transform.startsWith('scaleX')) b.style.transform = b.style.transform.replace('scaleX', 'scaleY');
    const lv = round() && this.o ? this.o.label(this.li) : '';
    if (this.hud.cache.lv !== lv) { this.hud.lv.textContent = lv; this.hud.cache.lv = lv; }
  }
}
function createZone() {
  zone = new BingoZone($('zones'));
  LG.game.zones = [zone, zone, zone];
}
/* 題目：照老師的冊別、單元、難度、玩法，從數學實驗室題庫抽一題（避開第一關固定的是非暖身、避免連續同一種玩法） */
let lastMech = '';
function pickQuestion(diff = S.difficulty) {
  const put = (k, v) => { if (JSON.stringify(LG.settings.data[k]) !== JSON.stringify(v)) LG.settings.set(k, v); };
  put('book', S.book);
  put('units', Object.assign({}, LG.settings.data.units, { [S.book]: S.units }));
  put('difficulty', diff);
  put('mechOff', S.mechOff);
  let R = null;
  for (let i = 0; i < 6; i++) {
    // 這個難度出不了題時，改用老師設定的難度
    const plan = LG.bank.plan(S.book, S.units, 2, i < 4 ? diff : S.difficulty);
    const r = (Math.random() < 0.12 ? plan[0] : plan[1]) || plan[0];
    if (!r) continue;
    R = r;
    if (r.mech !== lastMech) break;
  }
  if (R) lastMech = R.mech;
  return R;
}
/* 連續作答的難度：整局延續（答對升一級、答錯降一級），重新整理後從這台記住的難度接著出 */
function curDiff() {
  if (diffGid !== gid()) {
    diffGid = gid();
    let d = '';
    try { d = localStorage.getItem(`cgcBingo.diff.${room}.${uid}.${gid()}`) || ''; } catch { /* 略過 */ }
    diffNow = DIFF_LABEL[d] ? d : S.difficulty;
  }
  return diffNow;
}
function setDiff(d) { diffNow = d; try { localStorage.setItem(`cgcBingo.diff.${room}.${uid}.${gid()}`, d); } catch { /* 略過 */ } }
function openQuiz(r) {
  const key = roundKey();
  if (quizKey === key) return;
  quizKey = key;
  if (myAns[key]) return;
  const done = quizRes[key] || '', total = S.qn - done.length;
  if (total <= 0) { finishQuiz(key); return; }
  let qd = curDiff();   // 目前這題的難度（HUD 顯示）
  const R = pickQuestion(qd);
  if (!R) { toast('題庫沒有可用的題目，這輪算作答錯', 'warn'); quizRes[key] = done.padEnd(S.qn, 'x'); finishQuiz(key); return; }
  quizOpen = true;
  document.body.classList.add('in-game', 'quiz');
  zone.ask(R, total, {
    onEach: (a, Rq, rest) => recordResult(key, a, Rq, rest),
    next: () => pickQuestion(qd = curDiff()),
    timeFor: () => Math.max(8, Math.min(S.seconds, Math.floor((r.t1 - net.now()) / 1000) - 3)),
    label: li => `第 ${r.n} 輪｜第 ${done.length + Math.max(0, li) + 1}／${S.qn} 題｜${DIFF_LABEL[qd]}`
  }, () => {
    quizOpen = false;
    document.body.classList.remove('in-game', 'quiz');
    finishQuiz(key);
    render();
  });
}
/* 每答完一題：記下結果、調整難度、立刻寫上去（大螢幕看得到進度）；rest＝剩下的題目都算這個結果 */
function recordResult(key, a, R, rest) {
  if (myAns[key] || key !== roundKey()) return;
  let res = (quizRes[key] || '') + a;
  if (rest) res = res.padEnd(S.qn, a);
  quizRes[key] = res = res.slice(0, S.qn);
  setDiff(nextDiff(curDiff(), a === 'o'));
  const m = R?.meta;
  if (m) quizQ[key] = ((quizQ[key] ? quizQ[key] + '／' : '') + `${m.name}｜${m.tag} ${m.topic}`).slice(0, 300);
  const data = { s: seat, r: res };
  if (quizQ[key]) data.q = quizQ[key];
  let tr = '';
  try { tr = R?.trace ? JSON.stringify(R.trace) : ''; } catch { /* 略過 */ }
  if (tr && tr.length <= 3000) data.tr = tr;
  net.update(ansPath(), data).catch(e => console.warn('作答寫入失敗', e));
  if (res.length >= S.qn) finishQuiz(key);
  render();
}
/* 這輪答完（或時間到被關掉）：沒答到的題目算逾時，寫上總結 a（大螢幕據此判斷全員答完） */
function finishQuiz(key) {
  if (myAns[key] || key !== roundKey()) return;
  const res = (quizRes[key] || '').padEnd(S.qn, 't').slice(0, S.qn);
  quizRes[key] = res;
  myAns[key] = summaryOf(res);
  net.update(ansPath(), { s: seat, r: res, a: myAns[key], at: net.TS }).catch(e => console.warn('作答寫入失敗', e));
  render();
}
function closeQuizIfStale() {
  if (quizOpen && (!round() || round().ph !== 'quiz' || quizKey !== roundKey())) zone.forceEnd();
}

/* ---------- 開獎動畫、圈號、連線 ---------- */
function playDraw(r, key) {
  const nums = strToNums(r.nums);
  if (!nums.length || revealed === key) return;
  const end = r.t0 + animDur(r.anim, nums.length) + SUMMARY_MS;
  if (net.now() >= end) { reveal(key, nums); return; }
  if (quizOpen) zone.forceEnd();
  show.play({ key, id: r.anim, av: r.av, ac: r.ac, hf: r.hf, nums, max: N() * N(), startAt: r.t0, now: () => net.now(), title: `第 ${r.n} 輪開獎｜${ANIMS[r.anim]?.name || ''}`, onEnd: () => reveal(key, nums),
    board: validCells(cells, N()) ? { cells: cells.slice(), n: N(), marked: markedSet(), wishes: wishes.slice() } : null });
}
function reveal(key, nums) {
  if (revealed === key || key !== roundKey()) return;
  revealed = key;
  const mine = nums.filter(v => cells.includes(v));
  board.setMarked(markedSet(), mine);
  const hits = wishes.filter(v => nums.includes(v));
  if (hits.length) setTimeout(() => toast(`🎯 你希望的 ${hits.join('、')} 號開出來了！`, 'ok'), 600);
  setTimeout(() => sfx('mark'), 200);
  updateLines(true);
  render();
}
function updateLines(animate) {
  const done = completed(cells, N(), markedSet());
  board.setLines(done, animate);
  const n = done.length;
  if (animate && n > lastLines) {
    setTimeout(() => {
      if (n >= S.lines && !wasDone) { wasDone = true; celebrate(n); }
      else { sfx('line'); fxLine(n); }
    }, 900);
  }
  lastLines = n;
  if (n >= S.lines) wasDone = true;
}
function fxLine(n) {
  const el = $('boardFx');
  el.innerHTML = `<div class="bj-linepop">${n} 條連線！</div>`;
  setTimeout(() => { el.innerHTML = ''; }, 2400);
}
function celebrate(n) {
  sfx('bingo');
  $('bingoText').textContent = `${n} 條連線達成！`;
  $('bingoView').classList.remove('hidden');
  setTimeout(() => $('bingoView').classList.add('hidden'), 4200);
}

/* ---------- 畫面 ---------- */
function render() {
  if (!board || !gs) return;
  const st = status(), r = round(), playing = isPlaying();
  // 表格模式
  const mode = !locked() ? 'edit' : playing && r?.ph === 'pick' && confirmed !== roundKey() ? 'pick' : 'view';
  if (board.mode !== mode || board.maxWish !== maxWish()) board.setMode(mode, maxWish());
  if (JSON.stringify(board.cells) !== JSON.stringify(cells)) board.setCells(cells);
  const ms = markedSet();
  if (board.marked.size !== ms.size) { board.setMarked(ms); updateLines(false); }
  const showW = playing && r && wishRound === roundKey() && r.ph !== 'done' ? wishes : [];
  if (JSON.stringify(board.wishes) !== JSON.stringify(showW)) board.setWishes(showW);
  $('styles').classList.toggle('hidden', locked());
  $('meStyle').textContent = `${STYLES[style].icon} ${STYLES[style].name}`;
  const me = gs.st?.[uid];
  $('meRank').innerHTML = locked() && me ? (me.r ? `🏆 第 <b>${me.r}</b> 名` : `<b>${me.l}</b> 條連線`) : '';
  renderCard();
  renderTools();
  renderStatus();
}
function renderCard() {
  const st = status(), r = round(), el = $('card');
  let h = '', cls = '';
  const now = net.now();
  if (!locked()) {
    const filled = cells.filter(Boolean).length, total = N() * N();
    const full = filled === total;
    cls = full ? 'ok' : '';
    h = `<h2>${full ? '表格排好了！' : '排好你的賓果表'}</h2>
      <p>${full ? '還可以拖曳格子互換位置，或換一個美術風格。老師按「開始」後就不能再改。' : '把右邊的號碼<b>拖進格子</b>，或<b>點空格</b>依序填入；也可以按「隨機填滿」。'}</p>
      <div class="bj-prog"><i style="width:${filled / total * 100}%"></i><span>${filled}／${total}</span></div>
      <p class="dim">${N()}×${N()}｜連成 ${S.lines} 條線完成｜每輪開 ${S.per} 個號碼</p>`;
  } else if (!active) {
    h = '<h2>等待老師</h2><p>老師還沒有勾選你參加這一局，請稍候。</p>';
  } else if (st === 'finished') {
    const me = gs.st?.[uid];
    cls = me?.r ? 'win' : '';
    h = me?.r ? `<h2>🏆 第 ${me.r} 名！</h2><p>第 ${me.f} 輪完成 ${S.lines} 條連線，答題總分 ${me.p} 分。</p>` : `<h2>遊戲結束</h2><p>你連成了 <b>${me?.l ?? lastLines}</b> 條線${me ? `，答題總分 ${me.p} 分` : ''}。看大螢幕的排行榜！</p>`;
  } else if (!r) {
    h = '<h2>準備開始</h2>';
  } else if (r.ph === 'pick') {
    const left = Math.max(0, r.t1 - now), pre = now < r.t0;
    const done = confirmed === roundKey();
    cls = 'pick';
    h = pre ? `<h2>第 ${r.n} 輪</h2><div class="bj-count">${Math.ceil((r.t0 - now) / 1000)}</div><p>準備選希望號碼…</p>`
      : `<h2>第 ${r.n} 輪｜選希望號碼</h2>
        <div class="bj-timer${left < 5000 ? ' low' : ''}">${Math.ceil(left / 1000)}<small>秒</small></div>
        <p>${done ? '已確定！等其他同學…' : `在表格上<b>依序點 ${maxWish()} 個</b>最希望開出的號碼（第一個最優先）。`}</p>
        <div class="bj-wishes">${Array.from({ length: maxWish() }, (_, i) => `<b class="${wishes[i] ? 'on' : ''}">${['①', '②', '③', '④', '⑤'][i]}<span>${wishes[i] ?? '？'}</span></b>`).join('')}</div>
        ${done ? '' : `<button type="button" class="bj-btn go" data-act="confirm">${wishes.length >= maxWish() ? '✔ 確定' : `確定（不足的自動選）`}</button>`}`;
  } else if (r.ph === 'quiz') {
    const a = myAns[roundKey()];
    cls = 'quiz';
    const res = quizRes[roundKey()] || '';
    if (now < r.t0) h = `<h2>第 ${r.n} 輪｜題目來了！</h2><div class="bj-count">${Math.ceil((r.t0 - now) / 1000)}</div><p>連續 ${S.qn} 題，每題答對 ${OK_POINTS} 分、答錯 ${WRONG_POINTS} 分。<br>答對下一題變難、答錯變簡單（目前：${DIFF_LABEL[curDiff()]}）。<br>得分越高，越容易開出你希望的號碼！</p>`;
    else if (a) h = `<h2>本輪作答完畢</h2><div class="bj-res">${[...res].map(c => `<b class="${c}">${c === 'o' ? '○' : c === 'x' ? '✕' : '⌛'}</b>`).join('')}</div><p>本輪得 <b>${roundPoints({ r: res })}</b> 分（下一輪從「${DIFF_LABEL[curDiff()]}」開始）。等其他同學作答完就開獎…</p><div class="bj-timer small">${Math.ceil(Math.max(0, r.t1 - now) / 1000)}<small>秒</small></div>`;
    else h = `<h2>作答中…</h2><p>題目載入中</p>`;
  } else if (r.ph === 'draw') {
    cls = 'draw';
    const nums = strToNums(r.nums), shown = revealed === roundKey();
    h = shown ? `<h2>第 ${r.n} 輪開出</h2><div class="bj-drawn">${nums.map(v => `<b class="${cells.includes(v) ? 'mine' : ''}${wishes.includes(v) ? ' wish' : ''}">${v}</b>`).join('')}</div><p>${lastLines} 條連線｜還差 ${Math.max(0, S.lines - lastLines)} 條</p>` : `<h2>第 ${r.n} 輪｜開獎！</h2><p>看動畫…</p>`;
  }
  const key = cls + '|' + h;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.className = 'bj-cardx ' + cls;
  el.innerHTML = h;
}
function renderTools() {
  const el = $('tools');
  const h = !locked() ? `<button type="button" class="bj-btn" data-act="random">🎲 隨機填滿</button><button type="button" class="bj-btn ghost" data-act="clear">🧹 全部清空</button>` : '';
  if (el.dataset.key === h) return;
  el.dataset.key = h; el.innerHTML = h;
}
function renderStatus() {
  const el = $('status'), drawn = drawnSet();
  const h = locked() ? `已開出 <b>${drawn.size}</b>／${N() * N()}｜我的連線 <b>${lastLines}</b>／${S.lines}` : '';
  if (el.dataset.key === h) return;
  el.dataset.key = h; el.innerHTML = h;
}
function buildStyles() {
  $('styles').innerHTML = '<h3>美術風格</h3><div>' + Object.entries(STYLES).map(([id, s]) =>
    `<button type="button" data-sty="${id}" class="${id === style ? 'on' : ''}"${s.ready ? '' : ' disabled'}><i>${s.icon}</i><span>${s.name}</span>${s.ready ? '' : '<small>製作中</small>'}</button>`).join('') + '</div>';
}
function pickStyle(id) {
  if (locked() || !STYLES[id]?.ready) return;
  style = id;
  try { localStorage.setItem('cgcBingo.style', id); } catch { /* 略過 */ }
  board.setStyle(id);
  buildStyles();
  sfx('pop');
  writeBoard(false);
  render();
}
let lastRandom = 0;
function onTool(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'random' && !locked()) {
    if (Date.now() - lastRandom < 500) return;
    lastRandom = Date.now(); b.disabled = true; setTimeout(() => { b.disabled = false; }, 500);
    cells = fillRandom([], N()); board.setCells(cells); writeBoard(false); sfx('roll'); render(); board.grid.classList.remove('shuffle'); void board.grid.offsetWidth; board.grid.classList.add('shuffle'); }
  if (act === 'clear' && !locked()) { if (!cells.some(Boolean) || confirm('確定把表格全部清空？')) { cells = Array(N() * N()).fill(0); board.setCells(cells); writeBoard(false); render(); } }
  if (act === 'confirm') confirmWishes(false);
}
/* 每 0.2 秒：倒數、自動確定希望號碼、進入／結束作答 */
function tickUi() {
  if (!gs || !board) return;
  const r = round();
  if (isPlaying() && r) {
    const now = net.now();
    if (r.ph === 'pick' && now >= r.t1 - 400 && confirmed !== roundKey()) confirmWishes(true);
    if (r.ph === 'quiz') {
      if (now >= r.t0 && !myAns[roundKey()]) openQuiz(r);
      if (now >= r.t1 + 800 && quizOpen) zone.forceEnd();
    }
  }
  // 自己已經確定／答完、在等別人：小動物出來跑
  const now = net.now(), k = roundKey();
  const waiting = isPlaying() && !!r && !show.playing && !quizOpen && ((r.ph === 'pick' && confirmed === k && now >= r.t0) || (r.ph === 'quiz' && !!myAns[k]));
  pets.set(waiting);
  renderCard();
}

/* ---------- 數學實驗室引擎啟動（取代原版 main.js） ---------- */
function startEngine() {
  LG.settings.load();
  LG.settings.set('fx', 'full');
  LG.settings.set('mascot', false);
  LG.settings.set('sfx', 'synth');
  LG.settings.set('theme', 'tech');
  LG.applyTheme('tech');
  LG.game = { zones: [], paused: false, best: 0 };
  LG.settings.onChange(k => { if (k === 'fx' || k === 'renderScale' || k === '*') LG.fx3d.applySetting(); });
  LG.fx3d.applySetting();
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
