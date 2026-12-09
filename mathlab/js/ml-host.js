/* 數學實驗室（Classroom Game Center 版）— 教師大螢幕
   左：遊戲設定　中：QR Code／即時排行榜／錯題排行　右：已加入的學生與參加勾選
   遊戲開始前設定直接生效；開始後設定先暫存，按「套用（下一局生效）」或「以新設定全員重新開始」才發出。 */
import { connect, isPermissionError } from './ml-net.js?v=ml3';
import { createReview } from './ml-review.js?v=ml3';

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
    $('roomCode').textContent = $('qrRoom').textContent = room;
    const u = new URL('join.html', location.href);
    u.search = `?t=${encodeURIComponent(joinToken || '')}` + (net.mock ? '&mock=1' : '');
    studentUrl = u.href;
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
    bindUI();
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
  document.querySelectorAll('.mh-bar .mh-btn, .mh-setfoot .mh-btn, .mh-rtools .mh-btn, #clearBtn').forEach(b => { if (!['fsBtn', 'panelsBtn'].includes(b.id)) b.disabled = !hostOk; });
  updateDraftNote();
  tick();
}

function tick() {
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
  if (!auto && !confirm('確定結束遊戲並鎖定所有學生的平板？\n（每位學生目前這一局的分數會保留在排行榜上）')) return;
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
  const ask = min ? `解除鎖定並讓學生繼續玩？\n全場時間重新計時 ${min} 分鐘。` : '解除鎖定並讓學生繼續玩？';
  if (!confirm(ask)) return;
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
      <div class="mh-f"><label>每局題數</label><select data-k="count">${[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => opt(n, n + ' 關', d.count)).join('')}</select></div>
      <div class="mh-f"><label>每關秒數</label><select data-k="time">${[30, 35, 40, 45, 50, 55, 60].map(n => opt(n, n + ' 秒', d.time)).join('')}</select></div>
      <div class="mh-f"><label>難度</label><select data-k="difficulty">${['easy', 'normal', 'hard'].map(k => opt(k, M.DIFF_LABEL[k], d.difficulty)).join('')}</select></div>
      <div class="mh-f"><label>全場時間</label><select data-k="sessionMin">${M.SESSION_OPTIONS.map(n => opt(n, n ? n + ' 分鐘' : '不限時', d.sessionMin)).join('')}</select></div>
      <div class="mh-f"><label>求救卡扣秒</label><select data-k="penalty">${[5, 10, 15].map(n => opt(n, n + ' 秒', d.penalty)).join('')}</select></div>
      <div class="mh-f"><label>答對基本分</label><select data-k="base">${[10, 15, 20].map(n => opt(n, n + ' 分', d.base)).join('')}</select></div>
      <div class="mh-f"><label>班級人數</label><select data-k="classSize">${Array.from({ length: 56 }, (_, i) => i + 5).map(n => opt(n, n + ' 人', d.classSize)).join('')}</select></div>
      <div class="mh-f"><label>平板音量</label><select data-k="volume">${[0, 0.35, 0.7, 1].map(n => opt(n, M.VOL_LABEL[n], d.volume)).join('')}</select></div>
      <div class="mh-f"><label>介面風格</label><select data-k="theme">${Object.keys(M.THEME_LABEL).map(k => opt(k, M.THEME_LABEL[k], d.theme)).join('')}</select></div>
      <div class="mh-f"><label>特效</label><select data-k="fx">${['rich', 'full', 'lite'].map(k => opt(k, M.FX_LABEL[k], d.fx)).join('')}</select></div>
    </div>
    <label class="mh-check"><input type="checkbox" data-k="mascot"${d.mascot ? ' checked' : ''}> 顯示吉祥物</label>
    <details class="mh-f mh-col"><summary>玩法（點一下關閉／開啟，${Object.keys(LG.MECH).length - d.mechOff.length} 種開啟）</summary><div class="mh-mechs">${mechs}</div></details>`;
  updateDraftNote();
}

function onFormChange(e) {
  const t = e.target, k = t.dataset.k;
  if (k) {
    const num = ['count', 'time', 'penalty', 'base', 'classSize', 'sessionMin'];
    draft[k] = k === 'mascot' ? t.checked : num.includes(k) ? Number(t.value) : k === 'volume' ? Number(t.value) : t.value;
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
    if (Object.keys(LG.MECH).filter(x => LG.bank.levels[x] && !off.includes(x)).length < 2) { alert('至少要保留 2 種玩法。'); return; }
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

function renderRoster() {
  const list = playerList();
  $('joinedN').textContent = list.length;
  $('activeN').textContent = activeCount();
  const box = $('roster');
  if (!list.length) { box.innerHTML = '<div class="mh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  box.innerHTML = list.map(p => {
    const rs = seatRuns(p.uid), on = active[p.uid] === true;
    const cur = rs.find(r => r.status === 'playing');
    const bestS = rs.reduce((m, r) => Math.max(m, Number(r.score) || 0), 0);
    const st = !on ? '<span class="off">未參加</span>' : cur ? `<span class="play">第 ${Math.min((cur.done || 0) + 1, cur.total)}／${cur.total} 關</span>` : rs.length ? `<span>已玩 ${rs.length} 局</span>` : '<span class="wait">待命</span>';
    return `<div class="mh-ritem${on ? ' on' : ''}" data-uid="${p.uid}">
      <label class="mh-rchk"><input type="checkbox" data-act="${p.uid}"${on ? ' checked' : ''}><b>${p.seat}</b><small>號</small></label>
      <div class="mh-rst">${st}</div>
      <div class="mh-rbest">${bestS ? bestS : ''}</div>
      <button type="button" class="mh-rel" data-rel="${p.uid}" title="釋放座號">✕</button>
    </div>`;
  }).join('');
}

async function setAll(on) {
  const upd = {};
  playerList().forEach(p => { upd[p.uid] = on ? true : null; });
  if (Object.keys(upd).length) await net.update(`activePlayers/${room}`, upd);
}

async function release(u) {
  const p = players[u];
  if (!p) return;
  if (!confirm(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面（已玩的成績保留在排行榜）。`)) return;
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
  // 依可用高度決定每欄列數與欄數
  const rowH = Math.max(40, Math.min(70, window.innerHeight * 0.058));
  const rows = Math.max(4, Math.floor((box.clientHeight - 8) / (rowH + 6)));
  const cols = Math.min(3, Math.max(1, Math.ceil(list.length / rows)));
  const shown = list.slice(0, rows * cols);
  box.style.setProperty('--rows', rows);
  box.style.setProperty('--cols', cols);
  box.style.setProperty('--rowh', rowH + 'px');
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
  shown.forEach((e, i) => {
    let n = nodes.get(e.key);
    if (!n) { n = document.createElement('div'); n.className = 'mh-row enter'; nodes.set(e.key, n); setTimeout(() => n.classList.remove('enter'), 700); }
    const pct = e.total ? Math.round(e.done / e.total * 100) : 0;
    const st = e.status === 'playing' ? `<span class="live">第 ${Math.min(e.done + 1, e.total)}／${e.total} 關</span>`
      : e.status === 'done' ? `<span class="fin">完成・答對 ${e.ok}／${e.total}</span>` : `<span class="stop">中斷・${e.done}／${e.total} 關</span>`;
    const oldScore = Number(n.dataset.score || e.score);
    n.dataset.rank = e.rank;
    n.className = n.className.replace(/\b(r1|r2|r3|playing|done|stopped)\b/g, '').trim() + ` ${e.rank <= 3 ? 'r' + e.rank : ''} ${e.status}`;
    n.innerHTML = `<span class="rk">${e.rank}</span><span class="who"><b>${e.seat}</b><small>號</small>${boardMode === 'all' && multi.get(e.seat) > 1 ? `<em>第${e.no}局</em>` : ''}</span>
      <span class="prog"><i style="width:${pct}%"></i>${st}</span><span class="sc">${oldScore}</span>`;
    if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null);
    newRank.set(e.key, e.rank);
    if (e.score !== oldScore) countUp(n.querySelector('.sc'), oldScore, e.score);
    n.dataset.score = e.score;
  });
  // FLIP：從舊位置滑到新位置；名次上升的列發光並標示「↑」
  for (const e of shown) {
    const n = nodes.get(e.key), a = before.get(e.key);
    if (!a) continue;
    const b = n.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (dx || dy) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' });
    const was = lastRank.get(e.key), now = newRank.get(e.key);
    if (was && now < was) overtake(n, was - now);
  }
  for (const [k, r] of newRank) lastRank.set(k, r);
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

function overtake(n, by) {
  n.classList.remove('up'); void n.offsetWidth; n.classList.add('up');
  n.querySelector('.up-tag')?.remove();
  const tag = document.createElement('span');
  tag.className = 'up-tag';
  tag.textContent = `↑${by}`;
  n.appendChild(tag);
  setTimeout(() => { tag.remove(); n.classList.remove('up'); }, 2600);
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
function makeQR() {
  const el = $('qrcode');
  el.innerHTML = '';
  const v = document.querySelector('.mh-view').getBoundingClientRect();
  const size = Math.max(160, Math.round(Math.min(v.height * 0.86, v.width * 0.5)));
  if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: size, height: size, correctLevel: window.QRCode.CorrectLevel.M });
  else el.textContent = studentUrl || '';
}
function setQR(on) { showQR = on; $('qrToggle').checked = on; $('qrCover').classList.toggle('hidden', !on); }
function setView(v) {
  view = v;
  $('tabBoard').classList.toggle('on', v === 'board');
  $('tabWrong').classList.toggle('on', v === 'wrong');
  $('board').classList.toggle('hidden', v !== 'board');
  $('wrong').classList.toggle('hidden', v !== 'wrong');
  $('boardModes').classList.toggle('hidden', v !== 'board');
  if (v === 'board') { nodes.clear(); $('board').innerHTML = ''; }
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
    if (!confirm('以新設定讓全班重新開始？\n正在玩的那一局會結束（分數保留在排行榜），平板立刻用新設定開新局。')) return;
    await publish({ restartSeq: (Number(gs.restartSeq) || 0) + 1 });
  });
  $('setForm').addEventListener('change', onFormChange);
  $('setForm').addEventListener('click', onFormClick);
  $('qrToggle').addEventListener('change', e => setQR(e.target.checked));
  $('tabBoard').addEventListener('click', () => setView('board'));
  $('tabWrong').addEventListener('click', () => setView('wrong'));
  $('modeAll').addEventListener('click', () => { boardMode = 'all'; $('modeAll').classList.add('on'); $('modeBest').classList.remove('on'); lastRank.clear(); setView('board'); });
  $('modeBest').addEventListener('click', () => { boardMode = 'best'; $('modeBest').classList.add('on'); $('modeAll').classList.remove('on'); lastRank.clear(); setView('board'); });
  $('wrong').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b) review.open(wrongList, Number(b.dataset.w)); });
  $('roster').addEventListener('change', e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); });
  $('roster').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel); });
  $('allOnBtn').addEventListener('click', () => setAll(true));
  $('allOffBtn').addEventListener('click', () => { if (confirm('取消全部學生的參加？正在玩的平板會停止這一局。')) setAll(false); });
  $('autoInc').addEventListener('change', e => { try { localStorage.setItem('cgcMathLab.autoInclude', e.target.checked ? '1' : '0'); } catch { /* 略過 */ } if (e.target.checked) autoInclude(); });
  $('clearBtn').addEventListener('click', async () => {
    if (!confirm('確定清除這個房間的全部成績與錯題紀錄？此動作無法復原。')) return;
    await net.remove(`mlRuns/${room}`);
    nodes.clear(); lastRank.clear(); previewCache.clear(); $('board').innerHTML = '';
  });
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { makeQR(); nodes.clear(); $('board').innerHTML = ''; renderCenter(); }, 250); });
  // 重新整理教師頁時依目前狀態決定畫面：準備中顯示 QR Code、已鎖定顯示錯題排行
  setQR(status() === 'setup');
  if (status() === 'locked') setView('wrong');
}

boot();
