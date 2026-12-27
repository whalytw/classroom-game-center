/* 數學實驗室（Classroom Game Center 版）— 教師大螢幕
   左：遊戲設定　中：QR Code／即時排行榜／錯題排行　右：已加入的學生與參加勾選
   遊戲開始前設定直接生效；開始後設定先暫存，按「套用（下一局生效）」或「以新設定全員重新開始」才發出。 */
import { connect, isPermissionError } from './ml-net.js?v=ml20';
import { createReview } from './ml-review.js?v=ml20';
import { ask, tell } from '../../ask.js?v=1';
import { liveTeacher } from '../../live/teacher.js?v=lv3';   // 筆跡同步、教師麥克風
import { musicSwitch } from '../../live/music.js?v=lv3';   // 大螢幕音樂開關
import * as bgm from './ml-music.js?v=ml20';

const LG = window.LG, M = LG.ml, U = LG.util;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let token = params.get('t');

let net, uid, pass, room, joinToken, studentUrl;
let gs = null, draft = null, players = {}, active = {}, runs = {};
let view = 'board', boardMode = 'all', showQR = true, review = null, hostOk = true;
let lastLobby = '', lockSweepTimer = null;
const autoKey = () => `cgcMathLab.seen.${room}`;

/* ---------- 啟動 ---------- */
function fatal(msg) { const f = $('fatal'); f.textContent = msg; f.classList.remove('hidden'); }

async function boot() {
  try {
    startEngine();
    net = await connect('ml-host');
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

    gs = await net.get(`gameState/${room}`);
    if (!gs || gs.game !== 'mathlab') {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('cgcMathLab.teacherDraft') || 'null'); } catch { /* 略過 */ }
      gs = { game: 'mathlab', status: 'setup', settings: M.sanitize(saved), settingsVer: 1, restartSeq: 0, endsAt: 0, updatedAt: net.TS };
      await net.set(`gameState/${room}`, gs);
    }
    draft = M.sanitize(gs.settings);
    applyEngine();
    try { $('autoInc').checked = localStorage.getItem('cgcMathLab.autoInclude') !== '0'; } catch { $('autoInc').checked = true; }

    review = createReview({ getCfg: () => ({ time: draft.time, penalty: draft.penalty, base: draft.base, difficulty: draft.difficulty }), onClose: () => {} });
    LG.game.zones = [review.zone, review.zone, review.zone];
    fxInit();
    bindUI();
    bgSwitch = musicSwitch({ game: 'lab', bar: document.querySelector('.mh-actions'), btn: 'mh-btn', before: $('panelsBtn'), first: false, apply: on => bgm.play(on && gs?.status === 'running'), tell }); window.addEventListener('pointerup', bgm.unlock, { capture: true });
    liveTeacher({ net, room, btn: 'mh-btn', bar: document.querySelector('.mh-actions'), tools: document.querySelector('#review .rv-nav'), ink: () => review.ink, page: () => review.page(), box: () => document.querySelector('#review .rv-body'), players: () => Object.keys(players || {}).length, tell });
    renderForm();
    net.on(`gameState/${room}`, v => { if (v) { gs = v; onState(); } }, e => fatal('讀取遊戲狀態失敗：' + (e?.message || e)));
    net.on(`playerAccess/${room}`, v => { players = v || {}; autoInclude(); syncLobby(); renderRoster(); renderCenter(); });
    net.on(`activePlayers/${room}`, v => { active = v || {}; renderRoster(); });
    net.on(`mlRuns/${room}`, v => { runs = v || {}; renderRoster(); renderCenter(); });
    net.on(`hostPasses/${token}`, v => {
      hostOk = !!v && v.status === 'active' && Date.now() < v.expiresAt;
      if (!hostOk) fatal('教師控制連結已關閉或到期。');
      onState();
    });
    setInterval(tick, 500);
    makeQR();
  } catch (e) {
    fatal(isPermissionError(e) ? '沒有權限：請確認 Firebase 規則已更新為 v8，且連結仍有效。' : (e?.message || '無法開啟教師頁。'));
  }
}

function startEngine() {
  LG.settings.load();
  LG.game = { zones: [], paused: false, best: 0 };
  LG.mascot.preload();
  let last = performance.now();
  const frame = t => {
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    if (review && review.isOpen) { try { review.zone.update(dt); } catch (e) { console.error(e); } }
    else { try { fxStep(dt); } catch (e) { console.error(e); } }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* 教師端引擎只用來顯示設定選項與檢討題目：關掉音效與 3D 特效 */
function applyEngine() {
  M.applyToEngine(draft);
  LG.settings.set('fx', 'lite');
  LG.settings.set('volume', 0);
  LG.applyTheme(draft.theme);
  if (review) LG.game.zones = [review.zone, review.zone, review.zone];
}

/* ---------- 遊戲狀態 ---------- */
const status = () => gs?.status || 'setup';
const endsAt = () => Number(gs?.endsAt) || 0;
const sameSettings = () => JSON.stringify(M.sanitize(gs?.settings)) === JSON.stringify(M.sanitize(draft));

function onState() {
  const st = status();
  const chip = $('stateChip');
  chip.className = 'mh-chip ' + st;
  chip.textContent = { setup: '準備中', running: '遊戲進行中', locked: '已鎖定・檢討中' }[st] || st;
  $('startBtn').classList.toggle('hidden', st !== 'setup');
  $('lockBtn').classList.toggle('hidden', st !== 'running');
  $('extendBtn').classList.toggle('hidden', !(st === 'running' && endsAt() > 0));
  $('unlockBtn').classList.toggle('hidden', st !== 'locked');
  document.querySelectorAll('.mh-bar .mh-btn, .mh-setfoot .mh-btn, .mh-rtools .mh-btn, #clearBtn').forEach(b => { if (!['fsBtn', 'panelsBtn', 'hostMusic'].includes(b.id)) b.disabled = !hostOk; });
  updateDraftNote();
  tick();
}

let bgSwitch = null;
function tick() {
  bgSwitch?.sync(); bgm.play(!!bgSwitch?.on() && gs?.status === 'running');
  document.querySelectorAll('.mh-awayt').forEach(el => { el.textContent = awayFor(el.dataset.away); });
  renderAwayStrip();
  if (!gs) return;
  const box = $('sessBox'), st = status(), end = endsAt();
  const show = st === 'running' && end > 0;
  box.classList.toggle('hidden', !show);
  if (show) {
    const left = end - net.now();
    $('sessTime').textContent = M.mmss(left);
    box.classList.toggle('low', left <= 60000);
    if (left <= 0 && hostOk) lock(true);
  }
}

async function publish(extra = {}) {
  const s = M.sanitize(draft);
  try { localStorage.setItem('cgcMathLab.teacherDraft', JSON.stringify(s)); } catch { /* 略過 */ }
  await net.update(`gameState/${room}`, Object.assign({ settings: s, settingsVer: (Number(gs.settingsVer) || 0) + 1, updatedAt: net.TS }, extra));
}

async function start() {
  if (!activeCount() && joinedCount()) await setAll(true);
  const min = draft.sessionMin;
  await publish({ status: 'running', startedAt: net.TS, endsAt: min ? net.now() + min * 60000 : 0, lockedAt: null });
  setQR(false);
  setView('board');
}

let locking = false;
async function lock(auto = false) {
  if (locking || status() !== 'running') return;
  if (!auto && !await ask('確定結束遊戲並鎖定所有學生的平板？\n（每位學生目前這一局的分數會保留在排行榜上）')) return;
  if (locking || status() !== 'running') return;   // 詢問期間時間可能已經到了
  locking = true;
  try {
    await net.update(`gameState/${room}`, { status: 'locked', lockedAt: net.TS, updatedAt: net.TS });
    setQR(false);
    setView('wrong');
    // 幾秒後仍標示「進行中」的局（平板離線等），由教師端標成中斷
    clearTimeout(lockSweepTimer);
    lockSweepTimer = setTimeout(sweepPlaying, 6000);
  } finally { locking = false; }
}

async function sweepPlaying() {
  if (status() !== 'locked') return;
  const upd = {};
  for (const [u, rs] of Object.entries(runs)) for (const [id, r] of Object.entries(rs || {})) if (r.status === 'playing') upd[`${u}/${id}/status`] = 'stopped';
  if (Object.keys(upd).length) await net.update(`mlRuns/${room}`, upd).catch(e => console.warn(e));
}

async function unlock() {
  const min = draft.sessionMin;
  const text = min ? `解除鎖定並讓學生繼續玩？\n全場時間重新計時 ${min} 分鐘。` : '解除鎖定並讓學生繼續玩？';
  if (!await ask(text) || status() !== 'locked') return;
  await publish({ status: 'running', endsAt: min ? net.now() + min * 60000 : 0, lockedAt: null });
  setView('board');
}

async function extend() {
  if (!endsAt()) return;
  await net.update(`gameState/${room}`, { endsAt: Math.max(endsAt(), net.now()) + 5 * 60000, updatedAt: net.TS });
}

/* ---------- 左：設定 ---------- */
function opt(v, label, cur) { return `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`; }

function renderForm() {
  const d = draft, bk = LG.BOOKS[d.book];
  const units = bk.units.map(u => `<label class="mh-unit"><input type="checkbox" data-unit="${u.id}"${d.units.includes(u.id) ? ' checked' : ''}><b>${M.esc(u.no)}</b>${M.esc(u.name)}</label>`).join('');
  const groups = (bk.groups || []).map((g, i) => `<button type="button" class="mh-chipbtn" data-group="${i}">${M.esc(g[0])}</button>`).join('');
  const mechs = Object.keys(LG.MECH).filter(m => LG.bank.levels[m]).map(m =>
    `<button type="button" class="mh-mech${d.mechOff.includes(m) ? ' off' : ''}" data-mech="${m}">${M.esc(LG.MECH[m].label)}</button>`).join('');
  $('setForm').innerHTML = `
    <div class="mh-f"><label>冊數</label><select data-k="book">${LG.bank.books().map(b => opt(b.id, b.label, d.book)).join('')}</select></div>
    <div class="mh-f mh-col"><label>出題單元 <span class="mh-mini"><button type="button" class="mh-chipbtn" data-all="1">全選</button>${groups}</span></label><div class="mh-units">${units}</div></div>
    <div class="mh-grid2">
      <div class="mh-f"><label>每局題數</label><select data-k="count">${Array.from({ length: 18 }, (_, i) => i + 3).map(n => opt(n, n + " 關", d.count)).join('')}</select></div>
      <div class="mh-f"><label>每關秒數</label><select data-k="time">${[30, 35, 40, 45, 50, 55, 60].map(n => opt(n, n + ' 秒', d.time)).join('')}</select></div>
      <div class="mh-f"><label>難度</label><select data-k="difficulty">${['easy', 'normal', 'hard'].map(k => opt(k, M.DIFF_LABEL[k], d.difficulty)).join('')}</select></div>
      <div class="mh-f"><label>全場時間</label><select data-k="sessionMin">${M.SESSION_OPTIONS.map(n => opt(n, n ? n + ' 分鐘' : '不限時', d.sessionMin)).join('')}</select></div>
      <div class="mh-f"><label>求救卡扣秒</label><select data-k="penalty">${[5, 10, 15].map(n => opt(n, n + ' 秒', d.penalty)).join('')}</select></div>
      <div class="mh-f"><label>答對基本分</label><select data-k="base">${[10, 15, 20].map(n => opt(n, n + ' 分', d.base)).join('')}</select></div>
      <div class="mh-f"><label>班級人數</label><select data-k="classSize">${Array.from({ length: 56 }, (_, i) => i + 5).map(n => opt(n, n + ' 人', d.classSize)).join('')}</select></div>
      <div class="mh-f"><label>平板音量</label><select data-k="volume">${[0, 0.35, 0.7, 1].map(n => opt(n, M.VOL_LABEL[n], d.volume)).join('')}</select></div>
      <div class="mh-f"><label>音效</label><select data-k="sfx">${['synth', 'sample', 'off'].map(k => opt(k, M.SFX_LABEL[k], d.sfx)).join('')}</select></div>
      <div class="mh-f"><label>介面風格</label><select data-k="theme">${Object.keys(M.THEME_LABEL).map(k => opt(k, M.THEME_LABEL[k], d.theme)).join('')}</select></div>
      <div class="mh-f"><label>特效</label><select data-k="fx">${['rich', 'full', 'lite'].map(k => opt(k, M.FX_LABEL[k], d.fx)).join('')}</select></div>
      <div class="mh-f"><label>吉祥物</label><select data-k="mascotMode">${['adv', 'classic', 'off'].map(k => opt(k, M.MASCOT_LABEL[k], d.mascot ? d.mascotSet : 'off')).join('')}</select></div>
    </div>
    <details class="mh-f mh-col"><summary>玩法（點一下關閉／開啟，${Object.keys(LG.MECH).length - d.mechOff.length} 種開啟）</summary><div class="mh-mechs">${mechs}</div></details>`;
  updateDraftNote();
}

function onFormChange(e) {
  const t = e.target, k = t.dataset.k;
  if (k) {
    const num = ['count', 'time', 'penalty', 'base', 'classSize', 'sessionMin'];
    if (k === 'mascotMode') { draft.mascot = t.value !== 'off'; if (t.value !== 'off') draft.mascotSet = t.value; }
    else draft[k] = k === 'mascot' ? t.checked : num.includes(k) ? Number(t.value) : k === 'volume' ? Number(t.value) : t.value;
    if (k === 'book') draft.units = LG.ml.sanitize({ book: draft.book, units: (LG.settings.data.units || {})[draft.book] || [] }).units;
  } else if (t.dataset.unit) {
    const u = Number(t.dataset.unit);
    draft.units = t.checked ? [...new Set(draft.units.concat(u))] : draft.units.filter(x => x !== u);
    if (!draft.units.length) { draft.units = [u]; t.checked = true; }
  }
  changed(k === 'book');
}

function onFormClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const bk = LG.BOOKS[draft.book];
  if (b.dataset.all) draft.units = bk.unitIds.slice();
  else if (b.dataset.group != null) draft.units = bk.groups[Number(b.dataset.group)][1].filter(u => bk.unitMap[u]);
  else if (b.dataset.mech) {
    const m = b.dataset.mech;
    const off = draft.mechOff.includes(m) ? draft.mechOff.filter(x => x !== m) : draft.mechOff.concat(m);
    if (Object.keys(LG.MECH).filter(x => LG.bank.levels[x] && !off.includes(x)).length < 2) { tell('至少要保留 2 種玩法。'); return; }
    draft.mechOff = off;
  } else return;
  changed(true);
}

async function changed(rerender) {
  draft = M.sanitize(draft);
  applyEngine();
  const open = document.querySelector('#setForm details')?.open;
  if (rerender) { renderForm(); if (open) document.querySelector('#setForm details').open = true; }
  syncLobby();
  // 遊戲開始前：設定直接生效（學生平板待機畫面會同步更新）
  if (status() === 'setup' && hostOk) await publish();
  updateDraftNote();
}

function updateDraftNote() {
  if (!gs || !draft) return;
  const st = status(), same = sameSettings();
  const note = $('draftNote');
  $('applyBtn').classList.toggle('hidden', st === 'setup');
  $('restartBtn').classList.toggle('hidden', st !== 'running');
  if (st === 'setup') { note.className = 'mh-note'; note.textContent = '遊戲開始前，設定會立即同步到學生平板。'; return; }
  note.className = 'mh-note' + (same ? '' : ' warn');
  note.textContent = same ? '目前設定已套用。' : '有變更尚未套用：學生要按套用後的「下一局」才會用新設定。';
  $('applyBtn').disabled = same || !hostOk;
}

/* ---------- 右：學生名單 ---------- */
const playerList = () => Object.entries(players).map(([u, p]) => ({ uid: u, seat: Number(p.seat) })).sort((a, b) => a.seat - b.seat);
const joinedCount = () => playerList().length;
const activeCount = () => playerList().filter(p => active[p.uid] === true).length;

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

function seatRuns(u) { return Object.values(runs[u] || {}); }

let lastAwayN = 0;
const isAway = u => players[u]?.away === true;
const awayFor = u => {
  const ms = Math.max(0, net.now() - (Number(players[u]?.awayAt) || net.now()));
  if (ms < 3600000) return M.mmss(ms);
  const sec = Math.floor(ms / 1000);   // 超過一小時顯示「時:分:秒」
  return `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

/* 錯題講解畫面下方的學生狀態：誰離開了遊戲畫面（切到別的 App） */
let lastStrip = '';
function renderAwayStrip() {
  const el = $('rvAway');
  if (!el) return;
  const list = playerList();
  const away = list.filter(p => isAway(p.uid));
  const html = !list.length ? ''
    : !away.length ? `<span class="ok">✓ ${list.length} 人都在遊戲畫面</span>`
    : away.length <= 4
      ? `<i class="mh-bolt">⚡</i><span class="n">離開 ${away.length} 人</span>` + away.map(p => `<span class="p"><b>${p.seat}</b>號 <small>${awayFor(p.uid)}</small></span>`).join('')
      // 人多時只列座號，放不下的用「…」
      : `<i class="mh-bolt">⚡</i><span class="n">離開 ${away.length} 人</span><span class="list"><b>${away.map(p => p.seat).join('、')}</b> 號</span>`;
  if (html === lastStrip) return;
  lastStrip = html;
  el.innerHTML = html;
  el.classList.toggle('alert', away.length > 0);
}

function renderRoster() {
  // 離開遊戲畫面（切到別的 App）的座號置頂，其餘依座號
  const list = playerList().sort((a, b) => (isAway(b.uid) - isAway(a.uid)) || (a.seat - b.seat));
  $('joinedN').textContent = list.length;
  $('activeN').textContent = activeCount();
  const box = $('roster');
  if (!list.length) { box.innerHTML = '<div class="mh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  box.innerHTML = list.map(p => {
    const rs = seatRuns(p.uid), on = active[p.uid] === true;
    const cur = rs.find(r => r.status === 'playing');
    const bestS = rs.reduce((m, r) => Math.max(m, Number(r.score) || 0), 0);
    const away = isAway(p.uid);
    // 狀態分成不斷行的小段，欄位太窄時換成兩行，不會變成「離…」「已…」
    const st = away ? `<span class="away" title="切到別的 App 或關掉螢幕"><i>離開</i> <b class="mh-awayt" data-away="${p.uid}">${awayFor(p.uid)}</b></span>`
      : !on ? '<span class="off"><i>未參加</i></span>'
      : cur ? `<span class="play"><i>第 ${Math.min((cur.done || 0) + 1, cur.total)}/${cur.total}</i> <i>關</i></span>`
      : rs.length ? `<span><i>已玩</i> <i>${rs.length} 局</i></span>` : '<span class="wait"><i>待命</i></span>';
    return `<div class="mh-ritem${on ? ' on' : ''}${away ? ' away' : ''}" data-uid="${p.uid}">
      <label class="mh-rchk"><input type="checkbox" data-act="${p.uid}"${on ? ' checked' : ''}>${away ? '<i class="mh-bolt" title="離開遊戲畫面">⚡</i>' : ''}<b>${p.seat}</b><small>號</small></label>
      <div class="mh-rst">${st}</div>
      <div class="mh-rbest">${bestS ? bestS : ''}</div>
      <button type="button" class="mh-rel" data-rel="${p.uid}" title="釋放座號">✕</button>
    </div>`;
  }).join('');
  // 有人新離開時捲回最上面，老師一定看得到
  const awayN = list.filter(p => isAway(p.uid)).length;
  if (awayN > lastAwayN) box.scrollTop = 0;
  lastAwayN = awayN;
}

async function setAll(on) {
  const upd = {};
  playerList().forEach(p => { upd[p.uid] = on ? true : null; });
  if (Object.keys(upd).length) await net.update(`activePlayers/${room}`, upd);
}

async function release(u) {
  const p = players[u];
  if (!p) return;
  if (!await ask(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面（已玩的成績保留在排行榜）。\n其他人的遊戲不受影響。`)) return;
  if (!players[u]) return;   // 詢問期間這台平板已經離開
  await net.update('', { [`seatClaims/${room}/${p.seat}`]: null, [`playerAccess/${room}/${u}`]: null, [`activePlayers/${room}/${u}`]: null });
}

/* ---------- 中：排行榜 ---------- */
function allEntries() {
  const out = [];
  for (const [u, rs] of Object.entries(runs)) for (const [id, r] of Object.entries(rs || {})) {
    out.push({ key: `${u}/${id}`, uid: u, seat: Number(r.seat), no: Number(r.no) || 1, score: Number(r.score) || 0, done: Number(r.done) || 0, total: Number(r.total) || 0, ok: Number(r.ok) || 0, status: r.status, t: Number(r.updatedAt) || 0 });
  }
  return out;
}

function boardEntries() {
  let list = allEntries();
  if (boardMode === 'best') {
    const best = new Map();
    for (const e of list) { const b = best.get(e.seat); if (!b || e.score > b.score || (e.score === b.score && e.t < b.t)) best.set(e.seat, e); }
    list = [...best.values()];
  }
  list.sort((a, b) => b.score - a.score || a.t - b.t || a.seat - b.seat);
  let rank = 0, prev = null;
  list.forEach((e, i) => { if (e.score !== prev) { rank = i + 1; prev = e.score; } e.rank = rank; });
  return list;
}

const nodes = new Map();   // key → 排行榜列（保留同一個元素，換位置時才能做動畫）
let lastRank = new Map();

function renderCenter() {
  renderStats();
  if (view === 'board') renderBoard();
  else renderWrong();
}

function renderStats() {
  const all = allEntries();
  const playing = all.filter(e => e.status === 'playing').length;
  const top = all.reduce((m, e) => Math.max(m, e.score), 0);
  $('boardStats').innerHTML = `<span>參加 <b>${activeCount()}</b> 人</span><span>進行中 <b>${playing}</b> 局</span><span>已完成 <b>${all.filter(e => e.status === 'done').length}</b> 局</span><span>最高分 <b>${top}</b></span>`;
}

function renderBoard() {
  const box = $('board');
  const list = boardEntries();
  const multi = new Map();
  allEntries().forEach(e => multi.set(e.seat, (multi.get(e.seat) || 0) + 1));
  // 每欄固定 10 列、最多 3 欄（最多顯示 30 筆），列高用滿可用高度；
  // 字級同時受列高與欄寬限制，分數不會被擠出框外
  const ROWS = 10, GAP = 6;
  const rowH = Math.max(30, Math.floor((box.clientHeight - 4 - (ROWS - 1) * GAP) / ROWS));
  const cols = Math.min(3, Math.max(1, Math.ceil(list.length / ROWS)));
  const shown = list.slice(0, ROWS * cols);
  const gapX = parseFloat(getComputedStyle(box).columnGap) || 16;
  const colW = (box.clientWidth - (cols - 1) * gapX) / cols;
  const fs = Math.min(rowH * 0.3, colW / 13.5, 34);
  box.style.setProperty('--rows', ROWS);
  box.style.setProperty('--cols', cols);
  box.style.setProperty('--rowh', rowH + 'px');
  box.style.setProperty('--fs', fs.toFixed(1) + 'px');
  if (!list.length) {
    nodes.clear();
    box.innerHTML = `<div class="mh-empty big">${status() === 'setup' ? '按上方「▶ 開始遊戲」後，學生的成績會即時出現在這裡' : '等待學生完成第一關…'}</div>`;
    return;
  }
  box.querySelector('.mh-empty')?.remove();
  // FLIP：記下舊位置
  const before = new Map();
  for (const [k, n] of nodes) if (n.isConnected) before.set(k, n.getBoundingClientRect());
  const keep = new Set(shown.map(e => e.key));
  for (const [k, n] of nodes) if (!keep.has(k)) { n.remove(); nodes.delete(k); }
  const newRank = new Map();
  const ups = [], fins = [];   // 這次更新要放特效的列：加分、剛完成一局
  shown.forEach((e, i) => {
    let n = nodes.get(e.key);
    if (!n) { n = document.createElement('div'); n.className = 'mh-row enter'; nodes.set(e.key, n); setTimeout(() => n.classList.remove('enter'), 700); }
    const pct = e.total ? Math.round(e.done / e.total * 100) : 0;
    const st = e.status === 'playing' ? `<span class="live">第 ${Math.min(e.done + 1, e.total)}/${e.total} 關</span>`
      : e.status === 'done' ? `<span class="fin">✔ 完成・對 ${e.ok}/${e.total}</span>` : `<span class="stop">中斷・${e.done}/${e.total} 關</span>`;
    const oldScore = Number(n.dataset.score || e.score);
    n.dataset.rank = e.rank;
    n.className = n.className.replace(/\b(r1|r2|r3|playing|done|stopped)\b/g, '').trim() + ` ${e.rank <= 3 ? 'r' + e.rank : ''} ${e.status}`;
    n.innerHTML = `<span class="rk">${e.rank}</span><i class="md">${e.rank <= 3 ? '<b>★</b>' : ''}</i><span class="who"><b>${e.seat}</b><small>號</small>${boardMode === 'all' && multi.get(e.seat) > 1 ? `<em>第${e.no}局</em>` : ''}</span>
      <span class="prog"><i style="width:${pct}%"></i>${st}</span><span class="sc">${oldScore}</span>`;
    if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null);
    newRank.set(e.key, e.rank);
    if (e.score !== oldScore) countUp(n.querySelector('.sc'), oldScore, e.score);
    if (e.score > oldScore) ups.push({ e, n, d: e.score - oldScore });
    if (n.dataset.status === 'playing' && e.status === 'done') fins.push({ e, n });
    n.dataset.score = e.score;
    n.dataset.status = e.status;
  });
  // FLIP：從舊位置滑到新位置；名次上升的列放彗星、發光並標示「↑」
  const fx = fxOn(), moved = new Set(), finalRect = new Map();
  // 列的最終位置：用 offset 計算（不受進行中的滑動動畫影響）
  const bx = box.getBoundingClientRect();
  for (const e of shown) { const n = nodes.get(e.key); finalRect.set(n, { left: bx.left + n.offsetLeft, top: bx.top + n.offsetTop, width: n.offsetWidth, height: n.offsetHeight }); }
  for (const e of shown) {
    const n = nodes.get(e.key), a = before.get(e.key);
    if (!a) continue;
    const b = finalRect.get(n), dx = a.left - b.left, dy = a.top - b.top;
    if (dx || dy) { moved.add(n); n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    const was = lastRank.get(e.key), now = newRank.get(e.key);
    if (was && now < was) overtake(n, was - now, fx ? a : null, b);
  }
  for (const [k, r] of newRank) lastRank.set(k, r);
  if (fx) {
    // 列還在滑動時，等它到定位再放加分與完成特效
    ups.forEach(({ n, d }) => setTimeout(() => scoreFx(n, d, finalRect.get(n)), moved.has(n) ? 650 : 0));
    fins.forEach(({ n }) => setTimeout(() => finishFx(n, finalRect.get(n)), moved.has(n) ? 700 : 150));
  }
  // 第一名換人：全畫面慶祝（剛打開或切換檢視時不算）
  const leader = shown[0];
  if (FX.lastLeader !== undefined && leader.key !== FX.lastLeader && leader.score > 0 && fx) setTimeout(() => celebrateLeader(leader), 500);
  FX.lastLeader = leader.key;
}

function countUp(el, from, to) {
  const t0 = performance.now(), dur = 900;
  const step = t => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

function overtake(n, by, from, to) {
  n.classList.remove('up'); void n.offsetWidth; n.classList.add('up');
  setTimeout(() => n.classList.remove('up'), 2600);
  if (!from) return;
  const a = rel(from), b = rel(to);
  comet({ x: a.x + a.w * 0.12, y: a.y + a.h / 2 }, { x: b.x + b.w * 0.12, y: b.y + b.h / 2 }, by >= 3 ? '#ff7ab6' : '#8cf06a');
  setTimeout(() => floater("mh-uptag", `↑${by}`, b.x + Math.min(b.w * 0.3, b.h * 4.2), b.y + 2, 2400), 650);
}

/* ---------- 排行榜特效：粒子、彗星、浮動文字、冠軍橫幅 ----------
   畫在排行榜上方的一層（.mh-fx），不會被列的重新繪製清掉；QR Code 或錯題排行顯示時不放特效。 */
const FX = { parts: [], comets: [], layer: null, cv: null, g: null, w: 0, h: 0, dirty: false, lastLeader: undefined };
const FX_COLORS = ['#ffd34d', '#8cf06a', '#4fe0b0', '#5ab8ff', '#ff7ab6', '#ffffff'];
function fxInit() {
  const layer = document.createElement('div');
  layer.className = 'mh-fx';
  const cv = document.createElement('canvas');
  layer.appendChild(cv);
  document.querySelector('.mh-view').appendChild(layer);
  Object.assign(FX, { layer, cv, g: cv.getContext('2d') });
  const fit = () => {
    const r = layer.getBoundingClientRect(), pr = Math.min(window.devicePixelRatio || 1, 2);
    FX.w = r.width; FX.h = r.height;
    cv.width = Math.round(r.width * pr); cv.height = Math.round(r.height * pr);
    FX.g.setTransform(pr, 0, 0, pr, 0, 0);
  };
  new ResizeObserver(fit).observe(layer);
  fit();
}
const fxOn = () => !!FX.layer && view === 'board' && !showQR && !document.hidden;
const rel = r => { const v = FX.layer.getBoundingClientRect(); return { x: r.left - v.left, y: r.top - v.top, w: r.width, h: r.height }; };
function burst(x, y, n, o = {}) {
  n = Math.min(n, 1200 - FX.parts.length);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2, sp = (o.speed || 260) * (0.35 + Math.random() * 0.65);
    FX.parts.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (o.lift || 60), life: 0, max: (o.life || 0.9) * (0.6 + Math.random() * 0.6),
      size: (o.size || 3) * (0.6 + Math.random() * 0.8), c: (o.colors || FX_COLORS)[i % (o.colors || FX_COLORS).length], g: o.gravity ?? 380 });
  }
}
function confetti(n) {
  for (let i = 0; i < n; i++) FX.parts.push({ conf: true, x: Math.random() * FX.w, y: -20 - Math.random() * FX.h * 0.5, vx: (Math.random() - 0.5) * 80, vy: 110 + Math.random() * 170,
    life: 0, max: 3.2 + Math.random() * 1.5, size: 7 + Math.random() * 7, c: FX_COLORS[i % FX_COLORS.length], g: 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, sway: Math.random() * 6 });
}
function comet(a, b, c) { FX.comets.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, t: 0, dur: 0.75, c }); }
function floater(cls, html, x, y, ms) {
  if (!FX.layer) return null;
  const el = document.createElement('div');
  el.className = cls; el.innerHTML = html;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  FX.layer.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}
function scoreFx(n, d, rect) {
  if (!n.isConnected || !fxOn()) return;
  const r = rel(rect), x = r.x + r.w - r.h * 0.9, y = r.y + r.h / 2;
  floater('mh-plus' + (d >= 40 ? ' big' : ''), `+${d}`, x, y - r.h * 0.2, 1600);
  burst(x, y, 10 + Math.min(d, 60) / 2, { colors: ['#ffd34d', '#fff3b0', '#ffffff'], speed: 220, size: 2.6, life: 0.8 });
}
function finishFx(n, rect) {
  if (!n.isConnected || !fxOn()) return;
  const r = rel(rect);
  burst(r.x + r.w / 2, r.y + r.h / 2, 60, { colors: ['#ffd34d', '#8cf06a', '#ffffff'], speed: 380, size: 3.4, life: 1.1 });
  floater('mh-stamp', '完成！', r.x + r.w * 0.55, r.y + r.h / 2, 1900);
}
function celebrateLeader(e) {
  if (!fxOn()) return;
  FX.layer.querySelector('.mh-champ')?.remove();
  floater('mh-champ', `<div class="rays"></div><div class="crown">👑</div><div class="t1">新的第一名！</div><div class="t2"><b>${e.seat}</b> 號　<em>${e.score}</em> 分</div>`, FX.w / 2, FX.h * 0.46, 3300);
  confetti(170);
  burst(FX.w / 2, FX.h * 0.4, 90, { speed: 520, size: 3.6, life: 1.3, gravity: 260 });
  FX.layer.classList.remove('flash'); void FX.layer.offsetWidth; FX.layer.classList.add('flash');
}
function fxStep(dt) {
  const g = FX.g;
  if (!g) return;
  if (!FX.parts.length && !FX.comets.length) { if (FX.dirty) { g.clearRect(0, 0, FX.w, FX.h); FX.dirty = false; } return; }
  FX.dirty = true;
  g.clearRect(0, 0, FX.w, FX.h);
  g.globalCompositeOperation = 'lighter';
  for (const c of FX.comets) {
    c.t += dt;
    const k = Math.min(1, c.t / c.dur), e = 1 - Math.pow(1 - k, 3);
    const x = c.ax + (c.bx - c.ax) * e + Math.sin(k * Math.PI) * 46, y = c.ay + (c.by - c.ay) * e;
    for (let i = 0; i < 4; i++) FX.parts.push({ x, y, vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70, life: 0, max: 0.55, size: 4.5 * (1 - k * 0.4), c: c.c, g: 0 });
    const rg = g.createRadialGradient(x, y, 0, x, y, 22);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.3, c.c); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill();
    if (k >= 1) { c.done = true; burst(c.bx, c.by, 40, { colors: [c.c, '#ffffff', '#ffd34d'], speed: 340 }); }
  }
  FX.comets = FX.comets.filter(c => !c.done);
  for (const p of FX.parts) {
    p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
    const a = Math.max(0, 1 - p.life / p.max);
    if (!a) continue;
    if (p.conf) {
      p.rot += p.vr * dt;
      g.globalCompositeOperation = 'source-over';
      g.save(); g.translate(p.x + Math.sin(p.life * 3 + p.sway) * 14, p.y); g.rotate(p.rot);
      g.globalAlpha = Math.min(1, a * 2); g.fillStyle = p.c;
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * Math.abs(Math.cos(p.rot * 1.7)) + 1);
      g.restore();
      g.globalCompositeOperation = 'lighter';
    } else {
      g.globalAlpha = a; g.fillStyle = p.c;
      g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  FX.parts = FX.parts.filter(p => p.life < p.max && p.y < FX.h + 40);
}

/* ---------- 中：錯題排行 ---------- */
function wrongEntries() {
  const map = new Map();
  const rlist = [];
  for (const rs of Object.values(runs)) for (const r of Object.values(rs || {})) rlist.push(r);
  rlist.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));   // 新的在前
  // Firebase 可能把陣列存成 {0:…,1:…}：統一轉回陣列
  const arr = v => Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : [];
  for (const r of rlist) for (const raw of Object.values(r.lv || {})) {
    if (!raw) continue;
    const lv = Object.assign({}, raw, { k: arr(raw.k), used: arr(raw.used) });
    if (!lv.used.length) continue;
    for (const key of lv.used) {
      let E = map.get(key);
      if (!E) {
        const bk = LG.BOOKS[lv.b], u = bk && bk.unitMap[lv.u];
        E = { key, wrong: 0, help: 0, seen: 0, inst: [], helpInst: [], lv, unitLabel: u ? `${bk.label}・${u.tag}` : '', mechLabel: LG.MECH[lv.m]?.label || lv.m };
        map.set(key, E);
      }
      E.seen++;
      if (lv.r === 'fail') { E.wrong++; E.inst.push(lv); }
      else if (lv.r === 'help') { E.help++; E.helpInst.push(lv); }
    }
  }
  const out = [...map.values()].filter(E => E.wrong || E.help);
  out.forEach(E => { if (!E.inst.length) E.inst = E.helpInst; E.inst = E.inst.slice(0, 8); });
  out.sort((a, b) => b.wrong - a.wrong || b.help - a.help || b.seen - a.seen);
  return out;
}

/* 列表用的題目摘要文字 */
const previewCache = new Map();
function preview(E) {
  if (previewCache.has(E.key)) return previewCache.get(E.key);
  let html = '';
  const it = LG.bank.item(E.key);
  let src = it && !LG.bank.isGen(it.data) ? it.data : null;
  if (!src) { const R = LG.bank.rebuild(E.inst[0]); src = R && R.q; }
  const pickStr = o => {
    if (!o || typeof o !== 'object') return null;
    for (const k of ['q', 's', 'stem', 'prompt', 'title', 'text']) if (typeof o[k] === 'string' && o[k].length > 1) return { t: o[k] };
    if (typeof o.tex === 'string') return { tex: o.tex + (o.v != null ? ' = ' + o.v : '') };
    for (const v of Object.values(o)) {
      if (Array.isArray(v)) for (const x of v) { const r = pickStr(x); if (r) return r; }
    }
    return null;
  };
  const p = pickStr(src);
  try { html = p ? (p.tex != null ? U.tex(p.tex) : U.rich(p.t)) : ''; } catch { html = M.esc(p?.t || p?.tex || ''); }
  previewCache.set(E.key, html);
  return html;
}

let wrongList = [];
function renderWrong() {
  const box = $('wrong');
  wrongList = wrongEntries();
  if (!wrongList.length) { box.innerHTML = '<div class="mh-empty big">目前沒有答錯的題目 🎉</div>'; return; }
  const max = wrongList[0].wrong || 1;
  box.innerHTML = `<div class="mh-whead">點一題，在大螢幕重現題目並用畫筆講解（計算方式：該題出現在答錯的關卡中幾次）</div>` + wrongList.slice(0, 40).map((E, i) => `
    <button type="button" class="mh-witem" data-w="${i}">
      <span class="rk">${i + 1}</span>
      <span class="wbody"><span class="wmeta"><em>${M.esc(E.unitLabel)}</em><em>${M.esc(E.mechLabel)}</em></span><span class="wq">${preview(E)}</span></span>
      <span class="wcnt"><b>${E.wrong}</b><small>答錯${E.help ? `<br>求救 ${E.help}` : ''}</small><i style="width:${Math.round(E.wrong / max * 100)}%"></i></span>
    </button>`).join('');
}

/* ---------- QR Code、檢視切換 ---------- */
// 學生加入用的短網址（/m/#…）：十六進位通行證改成 base64url（36 字 → 24 字），QR Code 方格更少、每格更大
function shortJoinUrl(tok) {
  if (net.mock) { const u = new URL('join.html', location.href); u.search = `?t=${encodeURIComponent(tok)}&mock=1`; return u.href; }
  let code = '~' + encodeURIComponent(tok);
  if (/^([0-9a-f]{2})+$/.test(tok)) {
    const bin = tok.match(/../g).map(x => String.fromCharCode(parseInt(x, 16))).join('');
    code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return new URL('../m/', location.href).href + '#' + code;
}
/* QR Code 大小：標準（旁邊有說明）／大（填滿中間區域）／全螢幕（蓋住整個大螢幕，教室後排也掃得到） */
let qrSize = 'normal';
try { qrSize = ['normal', 'big', 'huge'].includes(localStorage.getItem('cgcMathLab.qrSize')) ? localStorage.getItem('cgcMathLab.qrSize') : 'normal'; } catch { /* 略過 */ }
function makeQR() {
  const el = $('qrcode');
  el.innerHTML = '';
  const cover = $('qrCover');
  cover.classList.remove('size-normal', 'size-big', 'size-huge');
  cover.classList.add('size-' + qrSize);
  cover.querySelectorAll('[data-qs]').forEach(b => b.classList.toggle('on', b.dataset.qs === qrSize));
  // 全螢幕時移到 body 底下，才能蓋住上方工具列與左右兩欄
  const home = document.querySelector('.mh-view');
  if (qrSize === 'huge' && cover.parentElement !== document.body) document.body.appendChild(cover);
  if (qrSize !== 'huge' && cover.parentElement !== home) home.appendChild(cover);
  const v = home.getBoundingClientRect();
  const size = Math.max(160, Math.round(
    qrSize === 'huge' ? Math.min(window.innerHeight * 0.9, window.innerWidth * 0.6)
      : qrSize === 'big' ? Math.min(v.height - 110, v.width * 0.94)
        : Math.min(v.height * 0.86, v.width * 0.5)));
  // 放大時用較低的容錯等級：方格比較少、每格比較大，遠處較好掃
  const level = qrSize === 'normal' ? 'M' : 'L';
  if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: size, height: size, correctLevel: window.QRCode.CorrectLevel[level] });
  else el.textContent = studentUrl || '';
}
function setQRSize(s) {
  qrSize = s;
  try { localStorage.setItem('cgcMathLab.qrSize', s); } catch { /* 略過 */ }
  makeQR();
}
function setQR(on) { showQR = on; $('qrToggle').checked = on; $('qrCover').classList.toggle('hidden', !on); }
function setView(v) {
  view = v;
  $('tabBoard').classList.toggle('on', v === 'board');
  $('tabWrong').classList.toggle('on', v === 'wrong');
  $('board').classList.toggle('hidden', v !== 'board');
  $('wrong').classList.toggle('hidden', v !== 'wrong');
  $('boardModes').classList.toggle('hidden', v !== 'board');
  if (v === 'board') { nodes.clear(); $('board').innerHTML = ''; FX.lastLeader = undefined; }
  renderCenter();
}

function bindUI() {
  $('startBtn').addEventListener('click', start);
  $('lockBtn').addEventListener('click', () => lock(false));
  $('unlockBtn').addEventListener('click', unlock);
  $('extendBtn').addEventListener('click', extend);
  $('fsBtn').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
  $('panelsBtn').addEventListener('click', () => { document.body.classList.toggle('focus'); setTimeout(renderCenter, 350); });
  $('applyBtn').addEventListener('click', () => publish().then(updateDraftNote));
  $('restartBtn').addEventListener('click', async () => {
    if (!await ask('以新設定讓全班重新開始？\n正在玩的那一局會結束（分數保留在排行榜），平板立刻用新設定開新局。')) return;
    await publish({ restartSeq: (Number(gs.restartSeq) || 0) + 1 });
  });
  $('setForm').addEventListener('change', onFormChange);
  $('setForm').addEventListener('click', onFormClick);
  $('qrToggle').addEventListener('change', e => setQR(e.target.checked));
  $('qrCover').addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) setQRSize(b.dataset.qs); if (e.target.closest('[data-qhide]')) setQR(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && showQR && qrSize === 'huge') setQRSize('big'); });
  $('tabBoard').addEventListener('click', () => setView('board'));
  $('tabWrong').addEventListener('click', () => setView('wrong'));
  $('modeAll').addEventListener('click', () => { boardMode = 'all'; $('modeAll').classList.add('on'); $('modeBest').classList.remove('on'); lastRank.clear(); setView('board'); });
  $('modeBest').addEventListener('click', () => { boardMode = 'best'; $('modeBest').classList.add('on'); $('modeAll').classList.remove('on'); lastRank.clear(); setView('board'); });
  $('wrong').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b) review.open(wrongList, Number(b.dataset.w)); });
  $('roster').addEventListener('change', e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); });
  $('roster').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel); });
  $('allOnBtn').addEventListener('click', () => setAll(true));
  $('allOffBtn').addEventListener('click', async () => { if (await ask('取消全部學生的參加？正在玩的平板會停止這一局。')) setAll(false); });
  $('autoInc').addEventListener('change', e => { try { localStorage.setItem('cgcMathLab.autoInclude', e.target.checked ? '1' : '0'); } catch { /* 略過 */ } if (e.target.checked) autoInclude(); });
  $('clearBtn').addEventListener('click', async () => {
    if (!await ask('確定清除這個房間的全部成績與錯題紀錄？此動作無法復原。')) return;
    await net.remove(`mlRuns/${room}`);
    nodes.clear(); lastRank.clear(); previewCache.clear(); $('board').innerHTML = ''; FX.lastLeader = undefined;
  });
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { makeQR(); nodes.clear(); $('board').innerHTML = ''; FX.lastLeader = undefined; renderCenter(); }, 250); });
  // 重新整理教師頁時依目前狀態決定畫面：準備中顯示 QR Code、已鎖定顯示錯題排行
  setQR(status() === 'setup');
  if (status() === 'locked') setView('wrong');
}

boot();
