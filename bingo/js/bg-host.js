/* 賓果連線（Classroom Game Center 版）— 教師大螢幕
   左：遊戲設定　中：QR Code／開獎看板／排行榜　右：已加入的學生（遊戲中依名次排）
   狀態：setup（學生排表格）→ playing（一輪一輪：選號 → 作答 → 開獎）→ finished（排行榜）→「準備下一局」回到 setup。
   每一輪由這一頁推進（大螢幕要一直開著）：
     pick  選希望號碼（時間到或全員按確定）
     quiz  每人一題數學實驗室的題目（時間到或全員作答完）
     draw  依答題得分抽號、全班同步播開獎動畫；動畫結束後圈號、算連線、看要不要結束 */
import { connect, isPermissionError } from './bg-net.js?v=bg32';
import { DEFAULTS, SIZES, LINE_OPTS, TOP_OPTS, SECONDS, PER_OPTS, QN_OPTS, BOT_LABEL, PICK_OPTS, VOLUMES, VOL_LABEL, DIFF_LABEL, LEAD, QUIZ_LEAD, QUIZ_GRACE, QUIZ_GAP, DRAW_LEAD, DRAW_HOLD,
  sanitize, roundPoints, botPoints, OK_POINTS, WRONG_POINTS, strToCells, strToNums, numsToStr, validCells, drawNumbers, standings, completed, esc, mmss, gameId, seatColour, estimateRounds } from './bg-common.js?v=bg32';
import { ANIMS, READY_ANIMS, animDur, pickAnim, DrawShow, VARIANTS, HUD_FX_N } from './bg-anims.js?v=bg32';
import { STYLES } from './bg-board.js?v=bg32';
import { ask, tell } from '../../ask.js?v=1';
import { liveTeacher } from '../../live/teacher.js?v=lv3';   // 筆跡同步、教師麥克風
import { musicSwitch } from '../../live/music.js?v=lv3';   // 大螢幕音樂開關
import { textBox } from '../../live/fit.js?v=lv3';
import { loadBooks } from './bg-bank.js?v=bg32';
import { mathHtml } from '../../railway/js/rr-math.js?v=bg32';   // 題目排成課本寫法：水平分數線、根號、上下標、向量箭號
import { Ink } from './bg-ink.js?v=bg32';
import { AwardShow, awardList, awardPlan } from './bg-award.js?v=bg32';
import { unlockAudio, setVolume, sfx, bgm, stopBgm, muteMusic, BGM, BGM_N } from './bg-audio.js?v=bg32';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let token = params.get('t');

let net, uid, pass, room, joinToken, studentUrl;
let gs = null, draft = null, players = {}, active = {}, boards = {}, answers = {};
let view = 'live', showQR = true, hostOk = true, lastLobby = '';
const show = new DrawShow(document.body);
const award = new AwardShow(document.body);   // 遊戲結束的頒獎典禮
let BOOKS = null;   // 礦車競速題庫的冊別目錄（books.json），開機時載入
const S = () => sanitize(gs?.settings, BOOKS, READY_ANIMS);
window.addEventListener('pointerup', () => unlockAudio(), { capture: true });
const autoKey = () => `cgcBingo.seen.${room}`;

function fatal(msg) { const f = $('fatal'); f.textContent = msg; f.classList.remove('hidden'); }

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    net = await connect('bg-host');
    if (net.mock) window.__bgHost = { get net() { return net; }, get gs() { return gs; }, get boards() { return boards; }, get answers() { return answers; } };   // 本機測試用
    if (net.mock && !token) { token = net.seedRoom().hostToken; history.replaceState({}, '', `?mock=1&t=${token}`); }
    if (!token) throw new Error('網址中沒有教師控制通行證，請從管理中心複製「教師控制網址」。');
    uid = await net.signIn();
    pass = await net.get(`hostPasses/${token}`);
    if (!pass) throw new Error('教師控制連結不存在、已關閉或已到期。');
    room = pass.roomCode;
    joinToken = pass.joinToken;
    if (!joinToken) { try { joinToken = (await net.get(`rooms/${room}`))?.joinToken; } catch { /* 非管理員讀不到 */ } }
    await net.set(`roomHosts/${room}/${uid}`, { hostToken: token, joinedAt: Date.now() });
    $('roomCode').textContent = $('qrRoom').textContent = $('qrRoom2').textContent = room;
    studentUrl = shortJoinUrl(joinToken || '');
    $('joinUrl').textContent = studentUrl;

    try { BOOKS = await loadBooks(); } catch (e) { fatal('題庫目錄載入失敗：' + (e?.message || e) + '（請重新整理）'); return; }
    gs = await net.get(`gameState/${room}`);
    if (!gs || gs.game !== 'bingo') {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('cgcBingo.teacherDraft') || 'null'); } catch { /* 略過 */ }
      gs = { game: 'bingo', status: 'setup', settings: sanitize(saved, BOOKS, READY_ANIMS), settingsVer: 1, gid: '', updatedAt: net.TS };
      await net.set(`gameState/${room}`, gs);
    }
    draft = sanitize(gs.settings, BOOKS, READY_ANIMS);
    try { $('autoInc').checked = localStorage.getItem('cgcBingo.autoInclude') !== '0'; } catch { $('autoInc').checked = true; }
    bindUI();
    renderForm();
    net.on(`gameState/${room}`, v => { if (v) { gs = v; if (gs.status === 'playing') show.prepare(gs.next); onState(); } }, e => fatal('讀取遊戲狀態失敗：' + (e?.message || e)));
    net.on(`playerAccess/${room}`, v => { players = v || {}; autoInclude(); syncLobby(); renderRoster(); });
    net.on(`activePlayers/${room}`, v => { active = v || {}; renderRoster(); });
    net.on(`bgBoard/${room}`, v => { boards = v || {}; renderRoster(); },
      e => fatal(isPermissionError(e) ? '讀不到學生的賓果表：請到 Firebase 發布 firebase-rules-v19.json（含 bgBoard、bgAns）。' : '讀取賓果表失敗：' + (e?.message || e)));
    net.on(`bgAns/${room}`, v => { answers = v || {}; renderRoster(); renderPhase(); if (view === 'wrong') renderWrong(); }, e => console.warn('讀取作答失敗', e));
    net.on(`hostPasses/${token}`, v => {
      hostOk = !!v && v.status === 'active' && Date.now() < v.expiresAt;
      if (!hostOk) fatal('教師控制連結已關閉或到期。');
      onState();
    });
    setInterval(tick, 250);
    makeQR();
    setQR(status() === 'setup');
    if (status() === 'finished') setView('result');
    onState();
  } catch (e) {
    console.error(e);
    fatal(isPermissionError(e) ? '沒有權限：請確認 Firebase 規則已更新為 v19，且連結仍有效。' : (e?.message || '無法開啟教師頁。'));
  }
}

/* ---------- 遊戲狀態 ---------- */
const status = () => gs?.status || 'setup';
const curGid = () => gs?.gid || '';
const round = () => gs?.round || null;
const drawnList = () => strToNums(gs?.drawn);
const histRounds = () => (typeof gs?.hist === 'string' && gs.hist ? gs.hist.split('|').map(strToNums) : []);

let lastStatus = null;
function onState() {
  const st = status(), s = S();
  setVolume(s.volume);
  const chip = $('stateChip');
  chip.className = 'bh-chip ' + st;
  chip.textContent = { setup: '準備中', playing: '遊戲中', finished: '遊戲結束' }[st] || st;
  $('startBtn').classList.toggle('hidden', st === 'playing');
  $('startBtn').textContent = st === 'finished' ? '↺ 準備下一局' : '▶ 開始遊戲';
  $('endBtn').classList.toggle('hidden', st !== 'playing');
  document.querySelectorAll('.bh-bar .bh-btn, .bh-rtools .bh-btn, #clearBtn').forEach(b => { if (!['fsBtn', 'panelsBtn'].includes(b.id)) b.disabled = !hostOk; });
  $('setForm').classList.toggle('locked', st === 'playing');
  document.querySelectorAll('#setForm select, #setForm input, #setForm button').forEach(el => { el.disabled = st === 'playing' || !hostOk || el.dataset.soon === '1'; });
  if (st !== lastStatus) {
    applySetFold(st); managing = false;
    if (st === 'finished') setView('result');   // 頒獎典禮蓋在上面，播完就看到排行榜
    if (st === 'playing' && lastStatus) { setQR(false); setView('live'); }
    lastStatus = st;
  }
  updateDraftNote();
  renderRoster();
  renderBoard();
  renderPhase();
  playDraw();
  playAward();
  if (view === 'result') renderResult();
}

async function publish(extra = {}) {
  const s = sanitize(draft, BOOKS, READY_ANIMS);
  try { localStorage.setItem('cgcBingo.teacherDraft', JSON.stringify(s)); } catch { /* 略過 */ }
  await net.update(`gameState/${room}`, Object.assign({ settings: s, settingsVer: (Number(gs.settingsVer) || 0) + 1, updatedAt: net.TS }, extra));
}

/* 參加這一局的學生：有勾選參加、而且交了這一局的表格 */
function participants() {
  const gid = curGid();
  return playerList().filter(p => active[p.uid] === true).map(p => {
    const b = boards[p.uid];
    const cells = b && b.gid === gid ? strToCells(b.cells) : null;
    return { uid: p.uid, seat: p.seat, cells: cells && validCells(cells, S().size) ? cells : null };
  }).filter(p => p.cells);
}
const ansOf = (u, n) => answers?.[u]?.[curGid()]?.[n] || null;
function pointsTotal() {
  const out = {}, gid = curGid();
  for (const [u, byG] of Object.entries(answers || {})) {
    const rs = byG?.[gid];
    if (!rs) continue;
    out[u] = Object.values(rs).reduce((a, r) => a + roundPoints(r), 0);
  }
  return out;
}
function currentStandings() {
  const s = S();
  return standings(participants(), histRounds(), s.size, s.lines, pointsTotal());
}

async function start() {
  const st = status();
  if (st === 'playing') return;
  if (st === 'finished') {
    // 回到準備：學生可以重新排表格、換風格
    await net.update(`gameState/${room}`, { status: 'setup', round: null, updatedAt: net.TS });
    setQR(true);
    setView('live');
    return;
  }
  if (!activeCount() && joinedCount()) await setAll(true);
  const total = activeCount();
  if (!total && !await ask('還沒有學生參加，確定要開始嗎？')) return;
  const notReady = playerList().filter(p => active[p.uid] === true && !boardDone(p.uid)).length;
  if (notReady && !await ask(`還有 ${notReady} 位同學的表格沒有填滿。\n開始後會自動幫他們把空格隨機填好，確定開始？`)) return;
  if (status() === 'playing') return;
  const s = sanitize(draft, BOOKS, READY_ANIMS);
  const now = net.now(), gid = gameId();
  await net.update('', { [`bgAns/${room}`]: null });
  await publish({ status: 'playing', gid, drawn: '', hist: '', st: null, endedAt: null, startedAt: now,
    round: { n: 1, ph: 'pick', t0: now + LEAD, t1: now + LEAD + s.pick * 1000, nums: '', anim: '' }, next: nextAnim(s, null, null) });
  setQR(false);
  setView('live');
}

let ending = false;
async function endGame(auto = false) {
  if (ending || status() !== 'playing') return;
  const id = curGid();
  if (!auto && !await ask('確定結束這一局？\n還沒完成的同學依目前連線數排名。')) return;
  if (ending || status() !== 'playing' || curGid() !== id) return;   // 詢問期間這一局可能已經結束
  ending = true;
  try { await net.update(`gameState/${room}`, { status: 'finished', st: compactOf(currentStandings()), endedAt: net.TS, updatedAt: net.TS }); }
  finally { ending = false; }
}

/* 寫進 gameState.st 的精簡成績（平板讀這份顯示名次、頒獎典禮）：s 座號、l 連線、f 完成輪、r 名次、p 答題分 */
function compactOf(st) {
  const out = {};
  st.forEach(e => { out[e.uid] = { s: e.seat, l: e.lines, f: e.fin || 0, r: e.rank || 0, p: e.pts }; });
  return Object.keys(out).length ? out : null;
}

/* ---------- 頒獎典禮：結束後 1.5 秒開始，全班同步 ---------- */
const AWARD_DELAY = 1500;
function playAward() {
  if (status() !== 'finished') { if (award.playing) award.stop(); return; }
  const end = Number(gs.endedAt);
  if (!end) return;
  const data = awardList(gs.st), plan = awardPlan(data.list.length, data.mode), startAt = end + AWARD_DELAY;
  if (net.now() > startAt + plan.dur * 1000) return;   // 已經播完（例如重新整理）
  if (show.playing) show.stop();
  award.play({ key: curGid() + ':award', data, startAt, now: () => net.now(), onEnd: () => setView('result') });
}

/* ---------- 每一輪的推進 ---------- */
let busy = false;
function tick() {
  if (gs) { renderClock(); syncBgm(); }
  document.querySelectorAll('[data-away]').forEach(el => { el.textContent = awayFor(el.dataset.away); });
  if (busy || !hostOk || status() !== 'playing') return;
  const r = round(), now = net.now();
  if (!r) return;
  const people = participants();
  if (r.ph === 'pick') {
    const all = people.length > 0 && people.every(p => ansOf(p.uid, r.n)?.c === true);
    if (now >= r.t1 || (all && now >= r.t0 + 1500)) step(() => toQuiz(r));
  } else if (r.ph === 'quiz') {
    const all = people.length > 0 && people.every(p => ansOf(p.uid, r.n)?.a);
    if (now >= r.t1 + QUIZ_GRACE || (all && now >= r.t0)) step(() => toDraw(r));
  } else if (r.ph === 'draw') {
    if (now >= r.t1) step(() => finishRound(r));
  }
}
async function step(fn) {
  busy = true;
  try { await fn(); } catch (e) { console.error(e); } finally { setTimeout(() => { busy = false; }, 300); }
}
async function toQuiz(r) {
  const s = S(), now = net.now();
  // 每人連續作答 qn 題：每題 seconds 秒，加上每題的轉場與看正解時間
  await net.update(`gameState/${room}/round`, { ph: 'quiz', t0: now + QUIZ_LEAD, t1: now + QUIZ_LEAD + s.qn * (s.seconds * 1000 + QUIZ_GAP) });
}
async function toDraw(r) {
  const s = S(), n = s.size, drawn = new Set(drawnList());
  const pool = [];
  for (let v = 1; v <= n * n; v++) if (!drawn.has(v)) pool.push(v);
  const entries = participants().map(p => { const a = ansOf(p.uid, r.n); return { id: p.uid, score: roundPoints(a), wishes: strToNums(a?.w) }; });
  const k = Math.min(s.per, pool.length);
  // 虛擬玩家：不在名單裡，只在抽號時佔一份權重；抽中它就開一個沒有人希望的號碼
  const res = drawNumbers(entries, pool, k, Math.random, botPoints(s));
  // 這一輪的動畫在輪次一開始就抽好公告了（平板先載人物）；教師中途改了動畫清單就重抽
  const [na, nv, nc] = String(gs.next || '').split('.'), ok = READY_ANIMS.includes(na) && (!s.anims?.length || s.anims.includes(na));
  const anim = ok ? na : pickAnim(s.anims, Math.random, gs.lastAnim);
  const { av, ac } = ok ? { av: Number(nv) || 0, ac: Number(nc) || 0 } : pickVariant(anim, gs.lastVar);
  const now = net.now(), t0 = now + DRAW_LEAD;
  lastHow = res.how;
  await net.update(`gameState/${room}`, { lastAnim: anim, lastVar: `${anim}.${av}.${ac}`, round: Object.assign({}, r, { ph: 'draw', t0, t1: t0 + animDur(anim, k, av) + DRAW_HOLD, nums: numsToStr(res.nums), anim, av, ac, hf: Math.floor(Math.random() * HUD_FX_N) }) });
}
/* 每支動畫 3 種演出 × 3 種運鏡：隨機挑一組，避免和上一輪完全相同 */
function nextAnim(s, lastAnim, lastVar) { const a = pickAnim(s.anims, Math.random, lastAnim), { av, ac } = pickVariant(a, lastVar); return `${a}.${av}.${ac}`; }
function pickVariant(anim, last) {
  for (let i = 0; i < 8; i++) {
    const av = Math.floor(Math.random() * VARIANTS), ac = Math.floor(Math.random() * VARIANTS);
    if (`${anim}.${av}.${ac}` !== last) return { av, ac };
  }
  return { av: 0, ac: 0 };
}
async function finishRound(r) {
  const s = S(), nums = strToNums(r.nums);
  const drawn = drawnList().concat(nums);
  const hist = histRounds().concat([nums]);
  const pts = pointsTotal();
  const st = standings(participants(), hist, s.size, s.lines, pts);
  const fin = st.filter(e => e.fin != null).length;
  const need = Math.min(s.top, Math.max(1, st.length));
  const over = (st.length && fin >= need) || drawn.length >= s.size * s.size;
  const upd = { drawn: numsToStr(drawn), hist: hist.map(numsToStr).join('|'), st: compactOf(st), updatedAt: net.TS };
  if (over) Object.assign(upd, { status: 'finished', endedAt: net.TS, round: Object.assign({}, r, { ph: 'done' }) });
  else { const now = net.now(); upd.round = { n: r.n + 1, ph: 'pick', t0: now + 800, t1: now + 800 + s.pick * 1000, nums: '', anim: '' }; upd.next = nextAnim(s, gs.lastAnim, gs.lastVar); }
  await net.update(`gameState/${room}`, upd);
}

/* ---------- 答題配樂：選號、作答時循環播放，每輪隨機換一首（不和上一輪同一首） ---------- */
let bgmKey = '', bgmTrack = -1, lastBgm = -1, tickSec = 0;
let bgSwitch = null;
function syncBgm() {
  bgSwitch?.sync();
  const r = round();
  if (status() !== 'playing' || !r || (r.ph !== 'pick' && r.ph !== 'quiz')) { if (bgmTrack >= 0) { stopBgm(); bgmTrack = -1; } return; }
  const key = `${curGid()}:${r.n}`;
  if (bgmKey !== key) {
    bgmKey = key;
    let t = Math.floor(Math.random() * BGM_N);
    if (t === lastBgm) t = (t + 1 + Math.floor(Math.random() * (BGM_N - 1))) % BGM_N;
    lastBgm = bgmTrack = t;
  }
  if (bgmTrack < 0) bgmTrack = lastBgm;
  bgm(bgmTrack);
  // 作答剩最後 5 秒：每秒滴一聲提醒
  const now = net.now();
  if (r.ph === 'quiz' && now >= r.t0) {
    const left = Math.ceil((r.t1 - now) / 1000);
    if (left >= 1 && left <= 5 && left !== tickSec) { tickSec = left; sfx('count'); }
  }
}

/* ---------- 開獎動畫（大螢幕也播） ---------- */
let lastHow = null, announced = '';
function playDraw() {
  const r = round();
  if (!r || r.ph !== 'draw' || status() !== 'playing') { if (show.playing && (!r || r.ph !== 'draw')) show.stop(); return; }
  const nums = strToNums(r.nums);
  if (!nums.length) return;
  const key = `${curGid()}:${r.n}`;
  if (net.now() > r.t1) return;
  show.play({ key, id: r.anim, av: r.av, ac: r.ac, hf: r.hf, nums, max: S().size ** 2, startAt: r.t0, now: () => net.now(), title: `第 ${r.n} 輪開獎｜${ANIMS[r.anim]?.name || ''}`,
    onEnd: () => announce(r, nums) });
}
/* 動畫結束：看板上亮起新號碼；有人新達標就在看板上方報名字 */
function announce(r, nums) {
  const key = `${curGid()}:${r.n}`;
  if (announced === key) return;
  announced = key;
  renderBoard(nums);
  const s = S(), before = new Set(drawnList()), after = new Set([...before, ...nums]);
  const news = [];
  participants().forEach(p => {
    const a = completed(p.cells, s.size, before).length, b = completed(p.cells, s.size, after).length;
    if (b > a) news.push({ seat: p.seat, lines: b, bingo: a < s.lines && b >= s.lines });
  });
  const bingo = news.filter(x => x.bingo).sort((a, b) => a.seat - b.seat);
  if (bingo.length) { banner(`🎉 BINGO！${bingo.map(x => `<b>${x.seat}</b> 號`).join('、')}達到 ${s.lines} 條連線`, 'win'); sfx('bingo'); }
  else if (news.length) { banner(`✨ ${news.slice(0, 8).map(x => `${x.seat} 號`).join('、')}${news.length > 8 ? ` 等 ${news.length} 人` : ''}連成新的一條線`, 'line'); sfx('line'); }
}
let bannerT = 0;
function banner(html, cls) {
  const el = $('banner');
  el.innerHTML = html; el.className = 'bh-banner show ' + cls;
  clearTimeout(bannerT); bannerT = setTimeout(() => { el.className = 'bh-banner'; }, 5200);
}

/* ---------- 中：開獎看板 ---------- */
let boardKey = '';
function renderBoard(extra = []) {
  const s = S(), n = s.size, max = n * n;
  const r = round();
  // 開獎動畫播完前，看板還不顯示這一輪的號碼
  // 準備下一局時，gameState 還留著上一局的號碼（給排行榜分頁用），開獎看板先清空
  const prep = status() === 'setup';
  const showNow = new Set(prep ? [] : drawnList().concat(extra));
  const lastNums = prep ? [] : extra.length ? extra : histRounds().slice(-1)[0] || [];
  const key = `${n}|${[...showNow].join(',')}|${lastNums.join(',')}`;
  if (key === boardKey) return;
  boardKey = key;
  const el = $('numBoard');
  const cols = n <= 6 ? n * 2 : n;
  el.style.setProperty('--cols', cols); el.style.setProperty('--rows', Math.ceil(max / cols));
  let h = '';
  for (let v = 1; v <= max; v++) h += `<b class="${showNow.has(v) ? 'on' : ''}${lastNums.includes(v) ? ' new' : ''}">${v}</b>`;
  el.innerHTML = '<div class="g">' + h + '</div>';
  $('latest').innerHTML = lastNums.length ? lastNums.map(v => `<b>${v}</b>`).join('') : '<span class="dim">還沒開獎</span>';
  $('latest').parentElement.querySelector('h3').textContent = r && status() === 'playing' ? `最新開出（已開 ${showNow.size}／${max}）` : `已開出 ${showNow.size}／${max}`;
}
function renderPhase() {
  const el = $('phase'), st = status(), r = round(), s = S();
  if (!gs) return;
  if (st === 'setup') { el.innerHTML = `<b>準備中</b><span>學生排好賓果表、選好美術風格後，按「開始遊戲」</span>`; el.className = 'bh-phase'; return; }
  if (st === 'finished') { el.innerHTML = `<b>遊戲結束</b><span>共 ${histRounds().length} 輪、開出 ${drawnList().length} 個號碼</span>`; el.className = 'bh-phase done'; return; }
  if (!r) return;
  const people = participants();
  const picked = people.filter(p => ansOf(p.uid, r.n)?.c === true).length;
  const answered = people.filter(p => ansOf(p.uid, r.n)?.a).length;
  const okQ = people.reduce((a, p) => a + ((ansOf(p.uid, r.n)?.r || '').match(/o/g) || []).length, 0);
  const allQ = people.reduce((a, p) => a + (ansOf(p.uid, r.n)?.r || '').length, 0);
  const text = {
    pick: `<b>第 ${r.n} 輪｜選希望號碼</b><span>在表格上點選 ${s.per} 個最希望開出的號碼　已確定 <i>${picked}</i>／${people.length}</span>`,
    quiz: `<b>第 ${r.n} 輪｜作答中</b><span>每人 ${s.qn} 題，每題答對 ${OK_POINTS} 分、答錯 ${WRONG_POINTS} 分，得分越高越容易開出自己想要的號碼　已答完 <i>${answered}</i>／${people.length}</span>`,
    draw: `<b>第 ${r.n} 輪｜開獎</b><span>本輪共作答 ${allQ} 題、答對 ${okQ} 題</span>`,
    done: `<b>第 ${r.n} 輪</b>`
  }[r.ph] || '';
  el.innerHTML = text + ((r.ph === 'pick' || r.ph === 'quiz') && bgmTrack >= 0 && bgSwitch?.on() ? `<em class="bh-bgm">♪ ${BGM[bgmTrack].name}</em>` : '');
  el.className = 'bh-phase ' + r.ph;
}
function renderClock() {
  const r = round(), el = $('phaseClock'), rb = $('roundBox');
  if (status() !== 'playing' || !r) { el.textContent = ''; rb.textContent = ''; return; }
  const now = net.now();
  rb.innerHTML = `第 <b>${r.n}</b> 輪`;
  if (r.ph === 'pick' || r.ph === 'quiz') {
    const left = now < r.t0 ? r.t1 - r.t0 : r.t1 - now;
    el.textContent = (r.ph === 'pick' ? '選號 ' : '作答 ') + mmss(left);
    el.classList.toggle('low', now >= r.t0 && left <= 5000);
  } else { el.textContent = '開獎中'; el.classList.remove('low'); }
  renderPhaseCount();
}
let phaseCountT = 0;
function renderPhaseCount() { const now = Date.now(); if (now - phaseCountT > 1000) { phaseCountT = now; renderPhase(); } }

/* ---------- 排行榜 ---------- */
function renderResult() {
  const box = $('result');
  if (!gs) return;
  const s = S();
  const list = status() === 'setup' ? [] : currentStandings();
  const fin = list.filter(e => e.fin != null);
  const rest = list.filter(e => e.fin == null);
  if (!list.length) { box.innerHTML = '<div class="bh-empty">還沒有成績。按「開始遊戲」開始第一局。</div>'; return; }
  const medal = r => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  const nWrong = status() === 'finished' ? wrongEntries('game').length : 0;
  box.innerHTML = `
    <h2>${status() === 'finished' ? '🏆 最終排行榜' : '目前排行'}<small>${s.size}×${s.size}｜${s.lines} 條連線完成｜前 ${s.top} 名</small>${nWrong ? `<button type="button" class="bh-btn small bh-towrong" data-towrong>📝 錯題檢討（${nWrong} 題）</button>` : ''}</h2>
    <div class="bh-podium">${fin.slice(0, 3).map(e => `<div class="pl r${e.rank}"><i>${medal(e.rank)}</i><b>${e.seat}</b><small>號</small><span>第 ${e.fin} 輪完成｜答題 ${e.pts} 分</span></div>`).join('') || '<div class="dim">還沒有人完成</div>'}</div>
    <table class="bh-table"><thead><tr><th>名次</th><th>座號</th><th>連線</th><th>完成輪</th><th>答題總分</th></tr></thead><tbody>
    ${fin.concat(rest).map(e => `<tr class="${e.fin != null ? 'fin' : ''}"><td>${e.rank ? medal(e.rank) : '—'}</td><td><b>${e.seat}</b> 號</td><td>${e.lines} 條</td><td>${e.fin ?? '—'}</td><td>${e.pts}</td></tr>`).join('')}
    </tbody></table>`;
}

/* ---------- 左：設定 ---------- */
function opt(v, label, cur) { return `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`; }
const openSecs = new Set(['bank']);
function sec(id, title, body) { return `<details class="bh-sec" data-sec="${id}"${openSecs.has(id) ? ' open' : ''}><summary>${title}</summary><div class="bh-secbody">${body}</div></details>`; }
function renderForm() {
  const d = draft, bk = BOOKS.find(b => b.id === d.book) || BOOKS[0];
  const units = bk.units.map(u => `<label class="bh-unit"><input type="checkbox" data-unit="${esc(u.topic)}"${d.units.includes(u.topic) ? ' checked' : ''}><span>${esc(u.label)}</span></label>`).join('');
  const groups = `<div class="bh-groups"><button type="button" class="bh-chipbtn" data-group="all">全選</button></div>`;
  const animBox = Object.entries(ANIMS).map(([id, a]) => `<label class="bh-unit${a.ready ? '' : ' soon'}"><input type="checkbox" data-anim="${id}"${d.anims.includes(id) ? ' checked' : ''}${a.ready ? '' : ' data-soon="1" disabled'}><span>${a.icon} ${esc(a.name)}${a.ready ? '' : '<small>製作中</small>'}</span></label>`).join('');
  const box = $('setForm'), top = box.scrollTop, act = document.activeElement, at = box.contains(act) && (act.type === 'checkbox' || act.tagName === 'SELECT') ? ['data-unit', 'data-anim', 'data-k'].find(k => act.hasAttribute(k)) : '', val = at && act.getAttribute(at), y = at && act.getBoundingClientRect().top;   // 重畫以後，剛點的那一格要停在原本的位置，老師才能接著勾旁邊的單元
  box.innerHTML = `
    <div class="bh-grid2">
      <div class="bh-f"><label>表格大小</label><select data-k="size">${SIZES.map(n => opt(n, `${n}×${n}（1～${n * n}）`, d.size)).join('')}</select></div>
      <div class="bh-f"><label>完成條件</label><select data-k="lines">${LINE_OPTS.map(n => opt(n, `${n} 條連線`, d.lines)).join('')}</select></div>
      <div class="bh-f"><label>結束條件</label><select data-k="top">${TOP_OPTS.map(n => opt(n, `前 ${n} 名完成`, d.top)).join('')}</select></div>
      <div class="bh-f"><label>每輪開出</label><select data-k="per">${PER_OPTS.map(n => opt(n, `${n} 個號碼`, d.per)).join('')}</select></div>
      <div class="bh-f"><label>每輪題數</label><select data-k="qn">${QN_OPTS.map(n => opt(n, `每人 ${n} 題`, d.qn)).join('')}</select></div>
      <div class="bh-f"><label>虛擬玩家</label><select data-k="bot">${Object.entries(BOT_LABEL).map(([k, v]) => opt(k, v, d.bot)).join('')}</select></div>
      <div class="bh-f"><label>每題秒數</label><select data-k="seconds">${SECONDS.map(n => opt(n, `${n} 秒`, d.seconds)).join('')}</select></div>
      <div class="bh-f"><label>選號時間</label><select data-k="pick">${PICK_OPTS.map(n => opt(n, `${n} 秒`, d.pick)).join('')}</select></div>
    </div>
    <div class="bh-hint">每題答對 <b>${OK_POINTS}</b> 分、答錯 <b>${WRONG_POINTS}</b> 分、逾時 0 分；答對下一題升一級難度、答錯降一級（從「題庫」設定的難度開始）。每輪依得分比例決定開出誰希望的號碼。${d.bot === 'off' ? '' : `虛擬玩家（${BOT_LABEL[d.bot]}，不列入排行）抽中時，會開出沒有人選的號碼。`}</div>
    ${sec('bank', `題庫（沿用礦車競速｜${d.units.length} 個單元）`, `
      <div class="bh-grid2">
        <div class="bh-f"><label>冊別</label><select data-k="book">${BOOKS.map(b => opt(b.id, esc(b.name), d.book)).join('')}</select></div>
        <div class="bh-f"><label>起始難度</label><select data-k="difficulty">${Object.entries(DIFF_LABEL).map(([k, v]) => opt(k, v, d.difficulty)).join('')}</select></div>
      </div>
      <div class="bh-hint">每題一問、點選數字選項（簡單 4 個、中等 5 個、困難 6 個）；勾選多個單元時輪流出題。</div>
      ${groups}
      <div class="bh-units">${units}</div>`)}
    ${sec('anim', `開獎動畫（${d.anims.length ? `勾選 ${d.anims.length} 支` : '全部隨機'}）`, `
      <div class="bh-hint">不勾 = 從全部已完成的動畫隨機播；勾選 = 只從勾選的動畫隨機播。</div>
      <div class="bh-units anim">${animBox}</div>`)}
    ${sec('etc', '其他', `
      <div class="bh-grid2">
        <div class="bh-f"><label>班級人數（座號）</label><input type="number" data-k="classSize" min="5" max="60" value="${d.classSize}"></div>
        <div class="bh-f"><label>音量</label><select data-k="volume">${VOLUMES.map(v => opt(v, VOL_LABEL[v], d.volume)).join('')}</select></div>
      </div>
      <div class="bh-hint">學生可選的美術風格：${Object.values(STYLES).filter(x => x.ready).map(x => x.icon + x.name).join('、')}（其餘製作中）</div>`)}
    <div id="estimate" class="bh-est"></div>`;
  updateEstimate();
  box.scrollTop = top; const el = at && [...box.querySelectorAll(`[${at}]`)].find(e => e.getAttribute(at) === val); if (el) { el.focus({ preventScroll: true }); box.scrollTop += el.getBoundingClientRect().top - y; }   // 上面的標題換行數變了也不會跳
  onState();
}
function updateEstimate() {
  const d = sanitize(draft, BOOKS, READY_ANIMS), el = $('estimate');
  if (!el) return;
  const rounds = estimateRounds(d);
  const anim = READY_ANIMS.reduce((a, id) => a + [0, 1, 2].reduce((s, v) => s + animDur(id, d.per, v), 0) / 3, 0) / READY_ANIMS.length / 1000;
  const per = d.pick + d.qn * (d.seconds * 0.7 + QUIZ_GAP / 1000) + anim + DRAW_HOLD / 1000 + (QUIZ_LEAD + DRAW_LEAD) / 1000 + 2;
  el.innerHTML = `預估約 <b>${rounds}</b> 輪、<b>${Math.round(rounds * per / 60)}</b> 分鐘<small>（每輪約 ${Math.round(per)} 秒；答對的人多時會比較快）</small>`;
}
function onFormChange(e) {
  const t = e.target;
  if (t.dataset.k) {
    let v = t.value;
    if (['size', 'lines', 'top', 'per', 'qn', 'seconds', 'pick', 'classSize'].includes(t.dataset.k)) v = Number(v);
    if (t.dataset.k === 'volume') v = Number(v);
    draft[t.dataset.k] = v;
    if (t.dataset.k === 'book') draft.units = [];
    draft = sanitize(draft, BOOKS, READY_ANIMS);
    changed(['book', 'per', 'size', 'bot'].includes(t.dataset.k));
    return;
  }
  if (t.dataset.unit) {
    const u = t.dataset.unit;
    const set = new Set(draft.units);
    if (t.checked) set.add(u); else set.delete(u);
    if (!set.size) { t.checked = true; return; }
    draft.units = [...set];
    changed(true);
  }
  if (t.dataset.anim) {
    const set = new Set(draft.anims);
    if (t.checked) set.add(t.dataset.anim); else set.delete(t.dataset.anim);
    draft.anims = [...set];
    changed(true);
  }
}
function onFormClick(e) {
  const g = e.target.closest('[data-group]');
  if (!g) return;
  const bk = BOOKS.find(b => b.id === draft.book) || BOOKS[0];
  draft.units = bk.units.map(u => u.topic);
  changed(true);
}
async function changed(rerender) {
  if (rerender) renderForm();
  else updateEstimate();
  syncLobby();
  if (status() !== 'playing') await publish();
}
function updateDraftNote() {
  const el = $('draftNote');
  if (!el || !gs) return;
  el.textContent = status() === 'playing' ? '遊戲中不能改設定；結束後可以調整。' : '設定一改，學生平板立刻更新（表格大小改了要重新排）。';
}

/* ---------- 右：學生名單 ---------- */
const playerList = () => Object.entries(players).map(([u, p]) => ({ uid: u, seat: Number(p.seat) })).sort((a, b) => a.seat - b.seat);
const joinedCount = () => playerList().length;
const activeCount = () => playerList().filter(p => active[p.uid] === true).length;
const isAway = u => players[u]?.away === true;
const awayFor = u => mmss(Math.max(0, net.now() - (Number(players[u]?.awayAt) || net.now())));
function boardDone(u) { const b = boards[u]; const c = b ? strToCells(b.cells) : []; return validCells(c, S().size); }
function autoInclude() {
  if (!$('autoInc').checked || !hostOk) return;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(autoKey()) || '[]'); } catch { /* 略過 */ }
  const fresh = Object.keys(players).filter(u => !seen.includes(u));
  if (!fresh.length) return;
  const upd = {};
  fresh.forEach(u => { if (active[u] !== true) upd[u] = true; });
  try { localStorage.setItem(autoKey(), JSON.stringify(seen.concat(fresh))); } catch { /* 略過 */ }
  if (Object.keys(upd).length) net.update(`activePlayers/${room}`, upd).catch(e => console.warn(e));
}
function syncLobby() {
  if (!joinToken || !hostOk || !draft) return;
  const taken = {};
  playerList().forEach(p => { taken[p.seat] = true; });
  const lobby = { classSize: draft.classSize, taken };
  const s = JSON.stringify(lobby);
  if (s === lastLobby) return;
  lastLobby = s;
  net.set(`mlLobby/${joinToken}`, lobby).catch(e => console.warn('座號清單更新失敗', e));
}
let rosterT = 0;
function renderRoster() {
  if (!gs) return;
  const now = Date.now();
  if (now - rosterT < 300) { clearTimeout(renderRoster.t); renderRoster.t = setTimeout(renderRoster, 320); return; }
  rosterT = now;
  const st = status(), s = S(), r = round();
  const stand = st === 'setup' ? [] : currentStandings();
  const byUid = new Map(stand.map((e, i) => [e.uid, Object.assign({ order: i }, e)]));
  const list = playerList().sort((a, b) => (isAway(b.uid) - isAway(a.uid)) || ((byUid.get(a.uid)?.order ?? 999) - (byUid.get(b.uid)?.order ?? 999)) || (a.seat - b.seat));
  $('joinedN').textContent = list.length;
  $('activeN').textContent = activeCount();
  $('readyN').textContent = playerList().filter(p => active[p.uid] === true && boardDone(p.uid)).length;
  const box = $('roster');
  $('rosterPanel').classList.toggle('playing', st === 'playing');
  if (!list.length) { fitRoster(0); box.innerHTML = '<div class="bh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  box.innerHTML = list.map(p => {
    const on = active[p.uid] === true, away = isAway(p.uid), e = byUid.get(p.uid), b = boards[p.uid];
    let stx = '', bar = '';
    if (away) stx = `<span class="away">離開 <b data-away="${p.uid}">${awayFor(p.uid)}</b></span>`;
    else if (!on) stx = '<span class="off">未參加</span>';
    else if (st === 'setup') {
      const filled = b ? strToCells(b.cells).filter(Boolean).length : 0;
      stx = boardDone(p.uid) ? `<span class="ok">排好了 ${STYLES[b.sty]?.icon || ''}</span>` : `<span class="wait"><em class="lbl">排號中 </em>${filled}／${s.size * s.size}</span>`;
    } else if (e) {
      const a = r ? ansOf(p.uid, r.n) : null;
      const mark = st !== 'playing' || !r ? '' : r.ph === 'pick' ? (a?.c ? '<i class="ok">✓</i>' : '<i class="wait">…</i>') : r.ph === 'quiz' ? marks(a) + (a?.a ? '' : '<i class="wait">✎</i>') : marks(a);
      stx = `<span class="live">${e.lines} 條</span>${mark}`;
      bar = `<i class="bar" style="width:${Math.min(100, e.lines / s.lines * 100).toFixed(1)}%"></i>`;
    } else stx = '<span class="off">下一局</span>';
    const medal = e?.rank ? (e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : e.rank) : '';
    return `<div class="bh-ritem${on ? ' on' : ''}${away ? ' away' : ''}${e?.fin ? ' fin' : ''}">${bar}
      <span class="rk">${medal}</span>
      <label class="bh-rchk"><input type="checkbox" data-act="${p.uid}"${on ? ' checked' : ''}>${away ? '<i class="bolt">⚡</i>' : ''}<b style="--sc:${seatColour(p.seat)}">${p.seat}</b><small>號</small></label>
      <div class="bh-rst">${stx}</div>
      <div class="bh-rpts">${e ? `${e.pts} 分` : ''}</div>
      <button type="button" class="bh-rel" data-rel="${p.uid}" title="釋放座號">✕</button>
    </div>`;
  }).join('');
  fitRoster(list.length);
  renderTop(stand);
}
/* 名單排版：一欄排得下就用完整的列；排不下改成多欄小卡片，並把右欄加寬到字夠大為止。
   「管理」會換回完整的列（可捲動），用來勾選參加或釋放座號。 */
let managing = false, rosterN = 0;
function fitRoster(n = rosterN) {
  rosterN = n;
  const panel = $('rosterPanel'), box = $('roster'), main = document.querySelector('.bh-main'), playing = status() === 'playing';
  panel.classList.toggle('managing', managing);
  const H = box.clientHeight, compact = !managing && n > 0 && n * 43 > H;
  panel.classList.toggle('compact', compact);
  const btn = $('manageBtn');
  btn.classList.toggle('hidden', !(compact || managing || (playing && n)));
  btn.textContent = managing ? '✓ 完成' : '☰ 管理';
  btn.title = managing ? '回到全班一覽' : '勾選參加、釋放座號';
  const vw = innerWidth, left = document.body.classList.contains('setoff') ? 46 : 310;
  const maxW = Math.max(290, Math.min(vw - left - 40 - Math.max(560, vw * 0.5), Math.max(560, vw * 0.32)));   // 中間至少留一半
  let w = Math.min(maxW, n && (playing || managing) ? 335 : 290);
  panel.classList.toggle('narrow', w < 320);
  if (compact && H > 0) {
    const em = status() === 'setup' ? 5.8 : 5.2 + 0.4 * Math.max(3, S().qn);   // 一張小卡片的寬度（字寬的倍數）：每輪題數多，○✕ 比較長
    const fit = W => { for (let f = 30; f >= 13; f -= 0.5) { const c = Math.floor((W - 23) / (f * em + 5)), r = Math.floor((H + 5) / (f * 3.2 + 5)); if (c * r >= n) return [f, c]; } return null; };
    const want = Math.max(18, Math.min(28, innerHeight / 42));   // 螢幕越大，字要越大，後排才看得到
    let best = null;
    for (w = 290; ; w = Math.min(maxW, w + 10)) { best = fit(w); if ((best && best[0] >= want) || w >= maxW) break; }
    best ||= [14, Math.max(1, Math.floor((w - 40) / (14 * em + 5)))];   // 真的排不下：固定字級，往下捲
    box.style.setProperty('--rf', best[0] + 'px'); box.style.setProperty('--rc', best[1]);
  }
  const old = main.style.getPropertyValue('--rw');
  main.style.setProperty('--rw', Math.round(w) + 'px');
  if (old !== main.style.getPropertyValue('--rw')) layoutChanged();
}
/* 欄寬有 0.3 秒的動畫，動畫結束後才依新大小重畫 QR Code */
let layoutT = 0;
function layoutChanged() { clearTimeout(layoutT); layoutT = setTimeout(makeQR, 350); }
/* 左邊設定收合：準備中預設展開、開始遊戲後預設收起；老師自己按過就照老師的，兩種時候分開記 */
const foldKey = st => 'cgcBingo.setFold.' + (st === 'setup' ? 'setup' : 'play');
function applySetFold(st = status()) {
  let v = null;
  try { v = localStorage.getItem(foldKey(st)); } catch { /* 略過 */ }
  document.body.classList.toggle('setoff', v == null ? st !== 'setup' : v === '1');
  layoutChanged();
}
function foldSettings(on) { try { localStorage.setItem(foldKey(status()), on ? '1' : '0'); } catch { /* 略過 */ } document.body.classList.toggle('setoff', on); layoutChanged(); fitRoster(); }
/* 這一輪每題的對錯：○ 答對、✕ 答錯、⌛ 逾時 */
function marks(a) {
  const r = typeof a?.r === 'string' ? a.r : a?.a ? (a.a === 'ok' ? 'o' : a.a) : '';
  return [...r].map(c => c === 'o' ? '<i class="ok">○</i>' : c === 'x' ? '<i class="bad">✕</i>' : '<i class="wait">⌛</i>').join('');
}
function renderTop(stand) {
  const el = $('topList');
  const fin = stand.filter(e => e.fin != null);
  if (!fin.length) {
    const near = stand.slice(0, 5).filter(e => e.lines > 0);
    el.innerHTML = near.length ? near.map(e => `<div class="row"><b>${e.seat}</b> 號<span>${e.lines} 條</span></div>`).join('') : '<span class="dim">還沒有人連線</span>';
    return;
  }
  const medal = r => (r <= 3 ? ['🥇', '🥈', '🥉'][r - 1] : r + '.');
  el.innerHTML = fin.map(e => `<div class="row fin"><i>${medal(e.rank)}</i><b>${e.seat}</b> 號<span>第 ${e.fin} 輪</span></div>`).join('');
}
async function setAll(on) {
  const upd = {};
  playerList().forEach(p => { upd[p.uid] = on ? true : null; });
  if (Object.keys(upd).length) await net.update(`activePlayers/${room}`, upd);
}
async function release(u) {
  const p = players[u];
  if (!p) return;
  if (!await ask(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面。\n其他人的遊戲不受影響。`)) return;
  if (!players[u]) return;   // 詢問期間這台平板已經離開
  await net.update('', { [`seatClaims/${room}/${p.seat}`]: null, [`playerAccess/${room}/${u}`]: null, [`activePlayers/${room}/${u}`]: null, [`bgBoard/${room}/${u}`]: null });
}

/* ---------- QR Code、檢視切換 ---------- */
function shortJoinUrl(tok) {
  if (net.mock) { const u = new URL('join.html', location.href); u.search = `?t=${encodeURIComponent(tok)}&mock=1`; return u.href; }
  let code = '~' + encodeURIComponent(tok);
  if (/^([0-9a-f]{2})+$/.test(tok)) {
    const bin = tok.match(/../g).map(x => String.fromCharCode(parseInt(x, 16))).join('');
    code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return new URL('../b/', location.href).href + '#' + code;
}
let qrSize = 'normal';
try { qrSize = ['normal', 'big', 'huge'].includes(localStorage.getItem('cgcBingo.qrSize')) ? localStorage.getItem('cgcBingo.qrSize') : 'normal'; } catch { /* 略過 */ }
function makeQR() {
  const el = $('qrcode'); el.innerHTML = '';
  const cover = $('qrCover');
  cover.classList.remove('size-normal', 'size-big', 'size-huge'); cover.classList.add('size-' + qrSize);
  cover.querySelectorAll('[data-qs]').forEach(b => b.classList.toggle('on', b.dataset.qs === qrSize));
  const home = document.querySelector('.bh-view');
  if (qrSize === 'huge' && cover.parentElement !== document.body) document.body.appendChild(cover);
  if (qrSize !== 'huge' && cover.parentElement !== home) home.appendChild(cover);
  const barH = qrSize === 'huge' ? document.querySelector('.bh-bar').offsetHeight : 0;
  cover.style.top = barH ? barH + 'px' : '';
  const v = home.getBoundingClientRect();
  const size = Math.max(160, Math.round(qrSize === 'huge' ? Math.min((innerHeight - barH) * 0.72, innerWidth * 0.6) : qrSize === 'big' ? Math.min(v.height - 160, v.width * 0.94) : Math.min(v.height * 0.86, v.width * 0.5)));
  if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: size, height: size, correctLevel: window.QRCode.CorrectLevel[qrSize === 'normal' ? 'M' : 'L'] });
  else el.textContent = studentUrl || '';
}
function setQRSize(s) { qrSize = s; try { localStorage.setItem('cgcBingo.qrSize', s); } catch { /* 略過 */ } makeQR(); }
function setQR(on) { showQR = on; $('qrToggle').checked = on; $('qrCover').classList.toggle('hidden', !on); }
/* ---------- 中：錯題檢討（照搬礦車競速：這一場或全部紀錄；點一題放大、手寫講解） ----------
   資料：bgAns/{room}/{uid}/{gid}/{輪}.tr＝JSON [[題目, 正解, 學生選的（逾時 null）, 單元], …] */
let wrongScope = 'game', wrongList = [], wqIndex = 0;
function reviewGid() { return gs?.gid || ''; }   // 「準備下一局」不會清 gid，下一局開始才換
function wrongEntries(scope = wrongScope) {
  const map = new Map(), g = reviewGid();
  for (const byGame of Object.values(answers || {})) for (const [gameId, rounds] of Object.entries(byGame || {})) {
    if (scope === 'game' && gameId !== g) continue;
    for (const rec of Object.values(rounds || {})) {
      if (!rec || typeof rec.tr !== 'string' || rec.tr[0] !== '[') continue;
      let list;
      try { list = JSON.parse(rec.tr); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        if (!Array.isArray(it) || typeof it[0] !== 'string') continue;
        const [q, a, c, u] = it;
        let E = map.get(q);
        if (!E) { E = { q, a, u: u || '', seen: 0, wrong: 0, timeout: 0, picks: new Map(), seats: [] }; map.set(q, E); }
        E.seen++;
        if (c === a) continue;
        E.wrong++;
        if (c == null) E.timeout++;
        else E.picks.set(String(c), (E.picks.get(String(c)) || 0) + 1);
        if (rec.s && !E.seats.includes(rec.s)) E.seats.push(rec.s);
      }
    }
  }
  return [...map.values()].filter(E => E.wrong).sort((a, b) => b.wrong - a.wrong || b.wrong / b.seen - a.wrong / a.seen || b.seen - a.seen);
}
const pct = E => Math.round(E.wrong / E.seen * 100);
const fmt = v => String(v ?? '').replace(/^-/, '−');
function renderWrong() {
  if (!$('wq').classList.contains('hidden')) return;   // 正在講解某一題：列表先不動，回到列表時再更新
  wrongList = wrongEntries();
  const box = $('wrong');
  const head = `<div class="bh-whead"><div class="bh-seg small"><button type="button" data-scope="game" class="${wrongScope === 'game' ? 'on' : ''}">這一場</button><button type="button" data-scope="all" class="${wrongScope === 'all' ? 'on' : ''}">全部紀錄</button></div><span>依答錯人次排序・點一題放大到全班一起看，可以手寫講解</span></div>`;
  if (!wrongList.length) { box.innerHTML = head + `<div class="bh-wempty">目前沒有答錯的題目 🎉<br><small>${wrongScope === 'game' && !reviewGid() ? '還沒開始遊戲。' : '學生答錯的題目會依答錯人次列在這裡。'}</small></div>`; return; }
  const max = wrongList[0].wrong;
  box.innerHTML = head + wrongList.slice(0, 40).map((E, i) => `
    <button type="button" class="bh-witem" data-w="${i}">
      <span class="rk">${i + 1}</span>
      <span class="wbody"><em>${esc(E.u)}</em><span class="wq">${mathHtml(E.q, E.u)}</span></span>
      <span class="wcnt"><b>${E.wrong}</b><small>人次答錯（${pct(E)}%）<br>共作答 ${E.seen}</small><i style="width:${Math.round(E.wrong / max * 100)}%"></i></span>
    </button>`).join('');
}
/* 畫筆：每一題各自保留板書（重新整理會清掉） */
let ink = null;
const inkPages = new Map();
const INK_COLOURS = [['#ffffff', '白'], ['#ff4d5e', '紅'], ['#ffc233', '黃'], ['#3ddc84', '綠'], ['#3fa9ff', '藍']];
function setupInk() {
  ink = new Ink($('wqInk'));
  ink.color = INK_COLOURS[1][0];
  $('wqColors').innerHTML = INK_COLOURS.map(([c, n]) => `<button type="button" class="bv-color" data-c="${c}" style="--c:${c}" title="${n}">${n}</button>`).join('');
  $('wqColors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { ink.color = b.dataset.c; ink.mode = 'pen'; syncInk(); } });
  ink.onChange = syncInk;
  $('wqWidth').addEventListener('input', e => { ink.width = Number(e.target.value); syncInk(); });
  $('wqEraser').addEventListener('click', () => { ink.mode = ink.mode === 'eraser' ? 'pen' : 'eraser'; syncInk(); });
  $('wqUndo').addEventListener('click', () => ink.undo());
  $('wqRedo').addEventListener('click', () => ink.redo());
  $('wqClear').addEventListener('click', () => ink.clear());
  // 題目區與手寫區左右互換：已寫的筆跡跟著所在的區域一起移過去
  const KEY = 'cgcBingo.reviewSwap';
  let swapped = false;
  try { swapped = localStorage.getItem(KEY) === '1'; } catch { /* 略過 */ }
  $('wq').querySelector('.bv-body').classList.toggle('swap', swapped);
  $('wqSwap').addEventListener('click', () => {
    swapped = !swapped;
    $('wq').querySelector('.bv-body').classList.toggle('swap', swapped);
    try { localStorage.setItem(KEY, swapped ? '1' : '0'); } catch { /* 略過 */ }
    const shift = s => { if (s.pts?.length) { const d = s.pts[0][0] < 0.5 ? 0.5 : -0.5; s.pts.forEach(p => { p[0] += d; }); } };
    for (const pg of inkPages.values()) { pg.strokes.forEach(shift); pg.redo.forEach(shift); }
    ink.redraw();
  });
  $('wrong').addEventListener('click', e => {
    const s = e.target.closest('[data-scope]'); if (s) { wrongScope = s.dataset.scope; renderWrong(); return; }
    const w = e.target.closest('[data-w]'); if (w) openWq(Number(w.dataset.w));
  });
  $('wqShow').addEventListener('click', () => { $('wqChoices').querySelector('.ans')?.classList.remove('hidden'); $('wqShow').disabled = true; });
  $('wqPrev').addEventListener('click', () => openWq(wqIndex - 1));
  $('wqNext').addEventListener('click', () => openWq(wqIndex + 1));
  $('wqClose').addEventListener('click', () => { $('wq').classList.add('hidden'); renderWrong(); });
  document.addEventListener('keydown', e => {
    if ($('wq').classList.contains('hidden')) return;
    if (e.key === 'Escape') $('wqClose').click();
    else if (e.key === 'ArrowLeft') openWq(wqIndex - 1);
    else if (e.key === 'ArrowRight') openWq(wqIndex + 1);
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) ink.redo(); else ink.undo(); }
  });
}
function syncInk() {
  $('wqColors').querySelectorAll('.bv-color').forEach(b => b.classList.toggle('on', ink.mode === 'pen' && b.dataset.c === ink.color));
  $('wqEraser').classList.toggle('on', ink.mode === 'eraser');
  const d = $('wqDot'), w = Math.max(4, ink.width * 1.3);
  d.style.width = d.style.height = w + 'px';
  d.style.background = ink.mode === 'eraser' ? 'transparent' : ink.color;
  d.style.borderColor = ink.mode === 'eraser' ? '#fff' : ink.color;
  $('wqUndo').disabled = !ink.page.strokes.length;
  $('wqRedo').disabled = !ink.page.redo.length;
  $('wqClear').disabled = !ink.visible().length;
}
/* 同步到學生平板用：正在檢討的題目（live/teacher.js） */
function livePage() {
  const E = wrongList[wqIndex], body = $('wq').querySelector('.bv-body'); if ($('wq').classList.contains('hidden') || !E || !body) return null;
  return { q: E.q, u: E.u || '', a: String(fmt(E.a)), c: [...E.picks.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => [String(fmt(c)), n]), show: $('wqShow').disabled, sw: body.classList.contains('swap'), f: textBox($('wqPrompt'), body) };
}
function openWq(i) {
  if (!wrongList.length) return;
  wqIndex = (i + wrongList.length) % wrongList.length;
  const E = wrongList[wqIndex];
  $('wqMeta').innerHTML = `<span class="bv-rank">${wqIndex + 1}</span><span class="bv-unit">${esc(E.u)}</span><span class="bv-cnt">答錯 <b>${E.wrong}</b> 人次（${pct(E)}%，逾時 ${E.timeout}）・共作答 ${E.seen}・座號 ${E.seats.sort((a, b) => a - b).join('、') || '—'}</span>`;
  $('wqPrev').disabled = $('wqNext').disabled = wrongList.length < 2;
  $('wqShow').disabled = false;
  $('wqPrompt').innerHTML = mathHtml(E.q, E.u);
  const picks = [...E.picks.entries()].sort((a, b) => b[1] - a[1]);
  $('wqChoices').innerHTML = (picks.length ? '<small>大家選的錯誤答案</small>' : '') + picks.map(([c, n]) => `<span class="pick">${esc(fmt(c))}<b>${n} 人次</b></span>`).join('') + `<span class="ans hidden">正解 <b>${esc(fmt(E.a))}</b></span>`;
  const wasHidden = $('wq').classList.contains('hidden');
  $('wq').classList.remove('hidden');   // 讀 getBoundingClientRect 會馬上排版，不必等下一格畫面
  if (!inkPages.has(E.q)) inkPages.set(E.q, { strokes: [], redo: [] });
  const page = inkPages.get(E.q);
  if (wasHidden) ink.resize();
  ink.setPage(page); syncInk();
}

function setView(v) {
  view = v;
  for (const [tab, id] of [['tabLive', 'live'], ['tabResult', 'result'], ['tabWrong', 'wrong']]) { $(tab).classList.toggle('on', v === id); $(id).classList.toggle('hidden', v !== id); }
  if (v === 'result') renderResult();
  if (v === 'wrong') renderWrong();
}

function bindUI() {
  $('startBtn').addEventListener('click', start);
  $('endBtn').addEventListener('click', () => endGame(false));
  $('fsBtn').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
  $('panelsBtn').addEventListener('click', () => { document.body.classList.toggle('focus'); setTimeout(makeQR, 350); });
  $('setFold').addEventListener('click', () => foldSettings(true));
  $('setOpen').addEventListener('click', () => foldSettings(false));
  $('manageBtn').addEventListener('click', () => { managing = !managing; fitRoster(); $('roster').scrollTop = 0; });
  new ResizeObserver(() => fitRoster()).observe($('roster'));
  $('setForm').addEventListener('change', onFormChange);
  $('setForm').addEventListener('click', onFormClick);
  $('setForm').addEventListener('toggle', e => { const s = e.target.dataset?.sec; if (s) { if (e.target.open) openSecs.add(s); else openSecs.delete(s); } }, true);
  $('qrToggle').addEventListener('change', e => setQR(e.target.checked));
  $('qrCover').addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) setQRSize(b.dataset.qs); if (e.target.closest('[data-qhide]')) setQR(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && showQR && qrSize === 'huge') setQRSize('big'); });
  $('tabLive').addEventListener('click', () => setView('live'));
  $('tabResult').addEventListener('click', () => setView('result'));
  $('tabWrong').addEventListener('click', () => setView('wrong'));
  $('result').addEventListener('click', e => { if (e.target.closest('[data-towrong]')) { wrongScope = 'game'; setView('wrong'); } });
  setupInk();
  bgSwitch = musicSwitch({ game: 'bingo', bar: document.querySelector('.bh-actions'), btn: 'bh-btn', before: $('panelsBtn'), blocked: () => S().volume ? '' : '「其他」裡的音量目前是「關」，音樂和音效都不會響。把音量調成小、中或大，就會開始播。', apply: muteMusic, tell });
  liveTeacher({ net, room, btn: 'bh-btn', bar: document.querySelector('.bh-actions'), tools: $('wq').querySelector('.bv-nav'), ink: () => ink, page: livePage, box: () => $('wq').querySelector('.bv-body'), players: () => Object.keys(players || {}).length, tell });
  $('roster').addEventListener('change', e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); });
  $('roster').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel); });
  $('allOnBtn').addEventListener('click', () => setAll(true));
  $('allOffBtn').addEventListener('click', async () => { if (await ask('取消全部學生的參加？')) setAll(false); });
  $('autoInc').addEventListener('change', e => { try { localStorage.setItem('cgcBingo.autoInclude', e.target.checked ? '1' : '0'); } catch { /* 略過 */ } if (e.target.checked) autoInclude(); });
  $('clearBtn').addEventListener('click', async () => {
    if (status() === 'playing') { tell('遊戲中不能清除紀錄。'); return; }
    if (!await ask('確定清除這個房間的全部賓果紀錄（作答紀錄與成績）？學生排好的表格會保留。此動作無法復原。') || status() === 'playing') return;
    await net.update('', { [`bgAns/${room}`]: null });
    await net.update(`gameState/${room}`, { gid: '', status: 'setup', round: null, drawn: '', hist: '', st: null, updatedAt: net.TS });
  });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(makeQR, 250); });
}

boot();
