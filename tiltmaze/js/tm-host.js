/* 滾球迷宮 — 教師大螢幕
   左：設定（三種競賽方式，開房間後當場選）　中：QR Code／即時賽況／排行榜／錯題檢討　右：已加入的學生
   狀態：setup（學生選主題和球、試滾）→ playing → finished（排行榜）→「準備下一局」回到 setup。
   名次由這一頁計算，濃縮成 gameState/{room}/st 發給平板。版面與錯題檢討沿用賓果連線、礦車競速。 */
import { connect, isPermissionError } from './tm-net.js?v=tm7';
import { GAME, MODES, MINUTES, TEAM_OPTS, SECONDS, VOLUMES, VOL_LABEL, DIFF_LABEL, TEAMS, teamOf, sanitize, standings, teamStandings, ORDERS, STYLE_NAMES, poolOf, listOf, slots, makeSeq, quickPick, readPos, starTag, starRange, esc, mmss, took, gameId, seatColour } from './tm-common.js?v=tm7';
import { levelAt, gearOf, starOf, starHTML, levelsOf, qOf, STARS, PER_STAR, Q_OPTS, NEEDS, needOf } from './tm-levels.js?v=tm7';
import { View, THEME_IDS, thumb } from './tm-scene.js?v=tm7';
import { openPicker, openOrder, nameOf } from './tm-pick.js?v=tm7';
import { loadBooks } from './tm-bank.js?v=tm7';
import { ask, tell } from '../../ask.js?v=1';
import { mathHtml } from '../../railway/js/rr-math.js?v=tm7';   // 向量加半邊箭號（只轉換「平面向量」單元）
import { Ink } from './tm-ink.js?v=tm7';
import { unlock, setVolume, sfx } from './tm-audio.js?v=tm7';

const $ = id => document.getElementById(id), LEAD = 6000;
let token = new URLSearchParams(location.search).get('t'), net, uid, pass, room, joinToken, studentUrl, BOOKS = null;
let gs = null, draft = null, players = {}, active = {}, pos = {}, logs = {}, view = 'live', showQR = true, hostOk = true, lastLobby = '';
const S = () => sanitize(gs?.settings, BOOKS), status = () => gs?.status || 'setup', gid = () => gs?.gid || '';
/* 這一局的關卡順序（開始時抽好，全班相同）；還沒開始時只有輪到指定的關卡才知道是哪一張 */
const nextSlot = s => { const q = slots(s); return q[s.at % q.length]; }, played = () => String(gs?.seq || '').split(',').map(Number).filter(Boolean);
const seq = () => status() !== 'setup' && gs?.seq ? played() : S().mode === 'race' && nextSlot(S()).n ? [nextSlot(S()).n] : [];
const starList = s => starRange(s.stars), slotText = x => x.n ? nameOf(x.n) : x.star ? `${x.star} 星隨機抽一關` : '從選到的關卡隨機抽一關';
addEventListener('pointerup', unlock, { capture: true });
function fatal(msg) { const f = $('fatal'); f.textContent = msg; f.classList.remove('hidden'); }
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('cgcTilt.' + k); localStorage.setItem('cgcTilt.' + k, v); } catch { /* 略過 */ } return null; };

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    net = await connect('tm-host');
    if (net.mock) window.__tmHost = { get net() { return net; }, get gs() { return gs; }, get pos() { return pos; } };   // 本機測試用
    if (net.mock && !token) { token = net.seedRoom().hostToken; history.replaceState({}, '', `?mock=1&t=${token}`); }
    if (!token) throw new Error('網址中沒有教師控制通行證，請從管理中心複製「教師控制網址」。');
    uid = await net.signIn(); pass = await net.get(`hostPasses/${token}`); if (!pass) throw new Error('教師控制連結不存在、已關閉或已到期。');
    room = pass.roomCode; joinToken = pass.joinToken;
    if (!joinToken) { try { joinToken = (await net.get(`rooms/${room}`))?.joinToken; } catch { /* 非管理員讀不到 */ } }
    await net.set(`roomHosts/${room}/${uid}`, { hostToken: token, joinedAt: Date.now() });
    $('roomCode').textContent = $('qrRoom').textContent = $('qrRoom2').textContent = room; studentUrl = shortJoinUrl(joinToken || ''); $('joinUrl').textContent = studentUrl;
    try { BOOKS = await loadBooks(); } catch (e) { fatal('題庫目錄載入失敗：' + (e?.message || e) + '（請重新整理）'); return; }
    gs = await net.get(`gameState/${room}`);
    if (!gs || gs.game !== GAME) { let saved = null; try { saved = JSON.parse(keep('teacherDraft') || 'null'); } catch { /* 略過 */ } gs = { game: GAME, status: 'setup', settings: sanitize(saved, BOOKS), settingsVer: 1, gid: '', updatedAt: net.TS }; await net.set(`gameState/${room}`, gs); }
    draft = S(); $('autoInc').checked = keep('autoInclude') !== '0'; bindUI(); renderForm();
    net.on(`gameState/${room}`, v => { if (v) { gs = v; onState(); } }, e => fatal('讀取遊戲狀態失敗：' + (e?.message || e)));
    net.on(`playerAccess/${room}`, v => { players = v || {}; autoInclude(); syncLobby(); renderRoster(); });
    net.on(`activePlayers/${room}`, v => { active = v || {}; renderRoster(); });
    net.on(`tmPos/${room}`, v => { pos = v || {}; later(); }, e => fatal(isPermissionError(e) ? '讀不到學生的進度：請到 Firebase 發布 firebase-rules-v20.json（含 tmPos、tmLog）。' : '讀取進度失敗：' + (e?.message || e)));
    net.on(`tmLog/${room}`, v => { logs = v || {}; if (view === 'wrong') renderWrong(); }, e => console.warn('讀取作答失敗', e));
    net.on(`hostPasses/${token}`, v => { hostOk = !!v && v.status === 'active' && Date.now() < v.expiresAt; if (!hostOk) fatal('教師控制連結已關閉或到期。'); onState(); });
    setInterval(tick, 250); makeQR(); setQR(status() === 'setup'); if (status() === 'finished') setView('result'); onState();
  } catch (e) { console.error(e); fatal(isPermissionError(e) ? '沒有權限：請確認 Firebase 規則已更新為 v20，且連結仍有效。' : e?.message || '無法開啟教師頁。'); }
}

/* ---------- 遊戲狀態 ---------- */
let lastStatus = null;
function onState() {
  const st = status(), s = S(); setVolume(s.volume);
  $('stateChip').className = 'bh-chip ' + st; $('stateChip').textContent = { setup: '準備中', playing: '遊戲中', finished: '遊戲結束' }[st] || st;
  $('startBtn').classList.toggle('hidden', st === 'playing'); $('startBtn').textContent = st === 'finished' ? '↺ 準備下一局' : '▶ 開始遊戲'; $('endBtn').classList.toggle('hidden', st !== 'playing');
  document.querySelectorAll('.bh-bar .bh-btn, .bh-rtools .bh-btn, #clearBtn').forEach(b => { if (!['fsBtn', 'panelsBtn'].includes(b.id)) b.disabled = !hostOk; });
  $('setForm').classList.toggle('locked', st === 'playing'); document.querySelectorAll('#setForm select, #setForm input, #setForm button').forEach(el => { el.disabled = st === 'playing' || !hostOk; });
  if (st !== lastStatus) { if (st === 'finished' && lastStatus) sfx('goal'); if (st === 'finished') setView('result'); if (st === 'playing' && lastStatus) { setQR(false); setView('live'); } lastStatus = st; }
  $('draftNote').textContent = st === 'playing' ? '遊戲中不能改設定；結束後可以調整。' : '設定一改，學生平板立刻更新。'; refresh();
}
let laterT = 0;
function later() { if (!laterT) laterT = setTimeout(() => { laterT = 0; refresh(); }, 250); }
function refresh() { if (!gs || !draft) return; renderRoster(); renderPhase(); renderLive(); if (view === 'result') renderResult(); }
async function publish(extra = {}) { const s = sanitize(draft, BOOKS); keep('teacherDraft', JSON.stringify(s)); await net.update(`gameState/${room}`, { settings: s, settingsVer: (Number(gs.settingsVer) || 0) + 1, updatedAt: net.TS, ...extra }); }
/* 參加這一局的學生；p＝這一局的進度 */
const posOf = u => pos[u] && gid() && pos[u].gid === gid() ? readPos(pos[u]) : null;
const people = () => playerList().filter(p => active[p.uid] === true || posOf(p.uid)).map(p => ({ ...p, p: posOf(p.uid) }));
async function start() {
  if (status() === 'playing') return;
  if (status() === 'finished') { await net.update(`gameState/${room}`, { status: 'setup', updatedAt: net.TS }); setQR(true); setView('live'); return; }
  if (!activeCount() && joinedCount()) await setAll(true);
  if (!activeCount() && !await ask('還沒有學生參加，確定要開始嗎？')) return; if (status() === 'playing') return;
  await net.remove(`tmPos/${room}`); const at = net.now() + LEAD, s = sanitize(draft, BOOKS), list = makeSeq(s, played()[0]);
  if (s.mode === 'race') draft.at = (s.at + 1) % slots(s).length;   // 下一局輪到下一張
  await publish({ status: 'playing', gid: gameId(), seq: list.join(), startedAt: at, endsAt: at + s.minutes * 60000, endedAt: null, st: null }); setQR(false); setView('live');
}
let ending = false;
async function endGame(auto) {
  if (status() !== 'playing' || ending || (!auto && !await ask('確定要結束這一局嗎？會以目前的進度排名。')) || status() !== 'playing') return;
  ending = true; try { await net.update(`gameState/${room}`, { status: 'finished', endedAt: net.TS, st: standText(), updatedAt: net.TS }); } finally { ending = false; }
}
/* 名次濃縮成一行字給平板：{ r:{座號:名次}, t:{隊伍:[平均, 名次]} } */
function standText() {
  const s = S(), list = people(), o = { r: {} }; standings(list, s.mode).forEach(e => { if (e.rank) o.r[e.seat] = e.rank; });
  if (s.mode === 'team') { o.t = {}; teamStandings(list, s.teams).forEach(t => { o.t[t.team] = [Math.round(t.avg * 100) / 100, t.rank || 0]; }); } return JSON.stringify(o);
}
let stAt = 0, allDone = 0;
function tick() {
  if (!gs) return; const now = net.now(), el = $('phaseClock');
  document.querySelectorAll('[data-away]').forEach(e => { e.textContent = awayFor(e.dataset.away); });
  if (status() !== 'playing') { el.textContent = ''; $('roundBox').textContent = ''; allDone = 0; return; }
  const left = gs.endsAt - Math.max(now, gs.startedAt); el.textContent = now < gs.startedAt ? `倒數 ${Math.ceil((gs.startedAt - now) / 1000)}` : mmss(left); el.classList.toggle('low', left <= 10000); $('roundBox').textContent = MODES[S().mode].icon + ' ' + MODES[S().mode].name;
  if (!hostOk) return;
  if (now > gs.endsAt + 1500) { endGame(true); return; }   // 多等一下，讓最後一刻的過關送到
  if (S().mode === 'race' && now > gs.startedAt) { const list = people().filter(p => active[p.uid] === true); if (list.length && list.every(p => p.p?.cl)) { if (!allDone) allDone = now; else if (now - allDone > 2500) { endGame(true); return; } } else allDone = 0; }
  if (now - stAt > 2000) { stAt = now; const t = standText(); if (t !== gs.st) net.update(`gameState/${room}`, { st: t }).catch(() => {}); }
}

/* ---------- 中：即時賽況 ---------- */
function renderPhase() {
  const el = $('phase'), s = S(), st = status(), M = MODES[s.mode], n = seq()[0], q = n ? qOf(n, s.qn) : 0, list = people(), info = s.mode !== 'race' ? `${starList(s)}，${ORDERS[s.order]}，過關就接下一關` : n ? `${nameOf(n)} ${starTag(starOf(n))}：${q} 題，答對 ${needOf(q, s.need)} 題終點才出現` : slotText(nextSlot(s));
  el.className = 'bh-phase' + (st === 'playing' ? ' quiz' : st === 'finished' ? ' draw' : '');
  const done = list.filter(p => p.p?.cl).length, total = list.reduce((a, p) => a + (p.p?.cl || 0), 0);
  el.innerHTML = `<b>${M.icon} ${M.name}</b><span>${info}</span>` + (st === 'setup' ? '' : `<span>${s.mode === 'race' ? `到終點 <i>${done}</i>／${list.length} 人` : `全班共過 <i>${total}</i> 關`}</span>`);
}
let map = null, mapKey = '', raf = 0;
function showMap(on) {
  $('map').classList.toggle('hidden', !on); $('dots').classList.toggle('hidden', !on); $('ladder').classList.toggle('hidden', on); if (!on) { mapKey = ''; return; }
  if (map === null) { try { map = new View($('map'), { quality: 1 }); } catch (e) { console.warn('大螢幕不能顯示 3D 地圖', e); map = false; } }
  const s = S(), n = seq()[0], q = qOf(n, s.qn), seed = [...(gid() || 'a')].reduce((a, c) => a + c.charCodeAt(0), 0), th = THEME_IDS[seed % THEME_IDS.length], key = `${n}|${th}|${q}|${s.style}`;
  if (map && key !== mapKey) { mapKey = key; map.style = s.style; map.setLevel(levelAt(n, q), th).then(ok => { if (ok) { map.lv.stations.forEach((_, i) => map.station(i, 'on')); map.showGoal(true, true); drawDots(); } }); }
  if (map && !raf) { let last = 0; const f = now => { raf = requestAnimationFrame(f); if ($('map').offsetParent === null || showQR || view !== 'live' || now - last < 60) return; const w = map.w, h = map.hh; map.render(Math.min(.1, (now - last) / 1000)); last = now; if (w !== map.w || h !== map.hh) drawDots(); }; raf = requestAnimationFrame(f); }
}
/* 每個學生的球：座號圓點，位置每秒更新一次 */
function drawDots() {
  const box = $('dots'); if (!map || !map.lv || !map.w) return; const lv = map.lv; const seen = new Set();
  for (const p of people()) {
    const [x, y] = p.p ? p.p.cl ? lv.goal : [p.p.x, p.p.y] : lv.start; if (!Number.isFinite(x)) continue; seen.add(String(p.seat)); let b = box.querySelector(`[data-s="${p.seat}"]`);
    if (!b) { b = document.createElement('b'); b.dataset.s = p.seat; b.textContent = p.seat; b.style.setProperty('--c', seatColour(p.seat)); box.appendChild(b); }
    const v = map.ball.position.clone().set(x - lv.w / 2, y - lv.h / 2, .2).project(map.cam); b.style.transform = `translate(${((v.x + 1) / 2 * map.w).toFixed(1)}px,${((1 - v.y) / 2 * map.hh).toFixed(1)}px)`;
  }
  box.querySelectorAll('b').forEach(b => { if (!seen.has(b.dataset.s)) b.remove(); });
}
const chip = (e, c) => `<span class="th-chip" style="--c:${c || seatColour(e.seat)};--p:${e.p?.nd ? Math.min(100, e.p.lit / e.p.nd * 100) : 0}%">${e.seat}<small></small></span>`;
let topRank = '';
function renderLive() {
  const s = S(), list = standings(people(), s.mode), race = s.mode === 'race', known = race && seq().length > 0; showMap(known); if (known) drawDots();
  else if (race) $('ladder').innerHTML = `<div class="bh-empty">🎲 這一局：${slotText(nextSlot(s))}，全班相同。<br>想先看迷宮，可在左邊選好關卡，順序選「由易到難」或「自訂順序」。</div>`;
  else if (s.mode === 'rush') {
    const at = new Map(); list.forEach(e => { const n = e.p?.cl || 0; if (!at.has(n)) at.set(n, []); at.get(n).push(e); });
    $('ladder').innerHTML = [...at].sort((a, b) => b[0] - a[0]).map(([n, l]) => `<div class="th-row"><span>過 ${n} 關</span><div>${l.map(e => chip(e)).join('')}</div></div>`).join('') || '<div class="bh-empty">等學生加入…</div>';
  } else {
    const T = teamStandings(people(), s.teams), max = Math.max(1, ...T.map(t => t.avg));
    $('ladder').innerHTML = T.map(t => `<div class="th-team" style="--c:${TEAMS[t.team][1]}"><header>${TEAMS[t.team][0]}<small>${t.members.length} 人，共過 ${t.cl} 關、⭐ ${t.gem}</small><em>${t.avg.toFixed(2)} 關</em></header><div class="th-bar"><i style="width:${t.avg / max * 100}%"></i></div><div>${t.members.map(e => chip(e, TEAMS[t.team][1])).join('')}</div></div>`).join('') || '<div class="bh-empty">等學生加入…</div>';
  }
  $('topTitle').textContent = s.mode === 'team' ? '個人排行' : '排行'; const top = list.filter(e => e.rank).slice(0, 12);
  $('topList').innerHTML = top.map(e => `<div class="row${e.p.cl ? ' fin' : ''}"><i>${medal(e.rank)}</i><b>${e.seat}</b> 號<span>${score(e, s)}${gemText(e)}</span></div>`).join('') || '<span class="dim">還沒有人點亮中繼站</span>';
  const f = list[0]; if (race && status() === 'playing' && f?.p?.cl) { const k = gid() + f.seat; if (k !== topRank) { topRank = k; banner(`🏁 ${f.seat} 號第一個到終點！${took(f.p.ct)}`); sfx('goal'); } }
}
const medal = r => (r <= 3 ? ['🥇', '🥈', '🥉'][r - 1] : r);
const score = (e, s) => s.mode === 'race' ? e.p?.cl ? took(e.p.ct) : `點亮 ${e.p?.lit || 0} 站` : `${e.p?.cl || 0} 關`, gemText = e => e.p?.gem ? ` ⭐${e.p.gem}` : '';
let bannerT = 0;
function banner(t) { const el = $('banner'); el.textContent = t; el.className = 'bh-banner win show'; clearTimeout(bannerT); bannerT = setTimeout(() => { el.className = 'bh-banner'; }, 5000); }

/* ---------- 排行榜 ---------- */
let resultHtml = '';
function renderResult() {
  const s = S(), box = $('result'), list = status() === 'setup' ? [] : standings(people(), s.mode); if (!list.length) { box.innerHTML = '<div class="bh-empty">還沒有成績。按「開始遊戲」開始第一局。</div>'; return; }
  const done = status() === 'finished', nWrong = done ? wrongEntries('game').length : 0, T = s.mode === 'team' ? teamStandings(people(), s.teams) : null;
  const pod = (r, cls, name, unit, text) => `<div class="pl r${Math.min(r, 3)} ${cls}"><i>${medal(r)}</i><b>${name}</b><small>${unit}</small><span>${text}</span></div>`;
  const podium = T ? T.filter(t => t.rank && t.rank <= 3).slice(0, 3).map(t => pod(t.rank, 'team', TEAMS[t.team][0], '', `平均 ${t.avg.toFixed(2)} 關`)) : list.filter(e => e.p?.cl).slice(0, 3).map(e => pod(e.rank, '', e.seat, '號', s.mode === 'race' ? took(e.p.ct) : `${e.p.cl} 關`));
  const html = `<h2>${done ? '🏆 最終排行榜' : '目前排行'}<small>${MODES[s.mode].name}</small>${nWrong ? `<button type="button" class="bh-btn small bh-towrong" data-towrong>📝 錯題檢討（${nWrong} 題）</button>` : ''}</h2>
    <div class="bh-podium">${podium.join('') || `<div class="dim">還沒有人${s.mode === 'race' ? '到終點' : '過關'}</div>`}</div>
    ${T ? `<table class="bh-table"><thead><tr><th>名次</th><th>隊伍</th><th>人數</th><th>平均過關</th><th>合計過關</th><th>⭐ 平均</th></tr></thead><tbody>${T.map(t => `<tr><td>${t.rank ? medal(t.rank) : '—'}</td><td style="color:${TEAMS[t.team][1]};font-weight:900">${TEAMS[t.team][0]}</td><td>${t.members.length}</td><td><b>${t.avg.toFixed(2)}</b></td><td>${t.cl}</td><td>${t.avgGem.toFixed(1)}</td></tr>`).join('')}</tbody></table><br>` : ''}
    <table class="bh-table"><thead><tr><th>名次</th><th>座號</th>${T ? '<th>隊伍</th>' : ''}<th>${s.mode === 'race' ? '用時' : '過關數'}</th><th>⭐ 星星</th><th>答對／作答</th><th>掉落</th><th>操控</th></tr></thead><tbody>
    ${list.map(e => `<tr class="${e.p?.cl ? 'fin' : ''}"><td>${e.rank ? medal(e.rank) : '—'}</td><td><b>${e.seat}</b> 號</td>${T ? `<td>${TEAMS[teamOf(e.seat, s.teams)][0]}</td>` : ''}<td>${score(e, s)}${s.mode !== 'race' && e.p?.cl ? `<small class="dim">（${took(e.p.ct)}）</small>` : ''}</td><td>${e.p?.gem || 0}</td><td>${e.p?.ok || 0}／${e.p?.q || 0}</td><td>${e.p?.f || 0}</td><td>${e.p ? e.p.k ? '🕹 搖桿' : '傾斜' : '—'}</td></tr>`).join('')}</tbody></table>`;
  if (html !== resultHtml || !box.querySelector('table')) { resultHtml = html; box.innerHTML = html; }   // 內容沒變就不重畫，頒獎台的動畫才不會一直重播
}

/* ---------- 左：設定 ---------- */
const opt = (v, label, cur) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`, openSecs = new Set(['bank']);
const sec = (id, title, body) => `<details class="bh-sec" data-sec="${id}"${openSecs.has(id) ? ' open' : ''}><summary>${title}</summary><div class="bh-secbody">${body}</div></details>`;
function renderForm() {
  const d = draft, bk = BOOKS.find(b => b.id === d.book) || BOOKS[0], race = d.mode === 'race', L = listOf(d), Q = slots(d), x = nextSlot(d), needs = ['half', 'std', 'all', ...Array.from({ length: d.qn || 10 }, (_, i) => String(i + 1))], f = (label, k, opts) => `<div class="bh-f"><label>${label}</label><select data-k="${k}">${opts}</select></div>`;
  $('setForm').innerHTML = `<div class="bh-f"><label>競賽方式</label><div class="th-mode">${Object.entries(MODES).map(([k, m]) => `<label class="${d.mode === k ? 'on' : ''}"><input type="radio" name="mode" data-k="mode" value="${k}"${d.mode === k ? ' checked' : ''}>${m.icon} ${m.name}</label>`).join('')}</div></div>
    <div class="bh-hint">${MODES[d.mode].tip}</div>
    <div class="bh-f"><label>畫風</label><div class="th-look">${Object.entries(STYLE_NAMES).map(([k, t]) => `<button type="button" data-look="${k}" class="${d.style === k ? 'on' : ''}"><img src="${thumb('forest', k)}" alt="">${t}</button>`).join('')}</div></div>
    <div class="bh-f"><label>關卡難度（可複選，每個星級 ${PER_STAR} 關）</label><div class="th-stars">${STARS.map(n => { const k = poolOf(d, n).length, on = d.stars.includes(n); return `<div class="${on ? 'on' : ''}"><label><input type="checkbox" data-star="${n}"${on ? ' checked' : ''}>${starHTML(n)}</label><button type="button" data-pick="${n}">${k ? `已選 <b>${k}</b> 關` : '選關卡'}</button></div>`; }).join('')}</div></div>
    <div class="th-quick"><span>勾選的星級各隨機選</span><input type="number" id="quickN" min="1" max="${PER_STAR}" value="${quickN}"><span>關</span><button type="button" class="bh-btn small go" data-quick>🎲 隨機快選</button>${d.picks.length ? '<button type="button" class="bh-btn small ghost" data-unpick>清除選關</button>' : ''}</div>
    <div class="bh-f"><label>關卡順序</label><div class="th-order">${Object.entries(ORDERS).map(([k, t]) => `<label class="${d.order === k ? 'on' : ''}"><input type="radio" name="order" data-k="order" value="${k}"${d.order === k ? ' checked' : ''}>${t}</label>`).join('')}</div></div>
    ${d.order === 'list' ? `<button type="button" class="bh-btn small" data-order${L.length ? '' : ' disabled'}>↕ 調整順序（${L.length} 關）</button>` : ''}
    ${race && Q.length > 1 ? f('下一局玩', 'at', Q.map((q, i) => opt(i, `第 ${i + 1} 張：${slotText(q)}`, d.at % Q.length)).join('')) : ''}
    <div class="bh-hint">${orderHint(d, L, race, x)}</div>
    <div class="bh-grid2">
      ${f('時間上限', 'minutes', MINUTES.map(n => opt(n, `${n} 分鐘`, d.minutes)).join(''))}
      ${f('每關題數', 'qn', Q_OPTS.map(n => opt(n, n ? `${n} 題` : '依星級 3～10 題', d.qn)).join(''))}
      ${f('答對幾題出現終點', 'need', needs.map(k => opt(k, `${NEEDS[k]}`, d.need)).join(''))}
      ${f('同位置的題目', 'same', opt(0, '每人不同', d.same) + opt(1, '全班相同', d.same))}
      ${d.mode === 'team' ? f('組數', 'teams', TEAM_OPTS.map(n => opt(n, `${n} 組`, d.teams)).join('')) : ''}
      ${f('每題秒數', 'seconds', SECONDS.map(n => opt(n, `${n} 秒`, d.seconds)).join(''))}
    </div>
    <div class="bh-hint">${qHint(d)}${d.same ? '同一個中繼站，全班看到同一題（選項順序各自打散）。' : '每台平板各自隨機抽題。'}</div>
    ${sec('bank', `題庫（沿用礦車競速｜${d.units.length} 個單元）`, `<div class="bh-grid2">${f('冊別', 'book', BOOKS.map(b => opt(b.id, esc(b.name), d.book)).join(''))}${f('起始難度', 'difficulty', Object.entries(DIFF_LABEL).map(([k, v]) => opt(k, v, d.difficulty)).join(''))}</div>
      <div class="bh-hint">每個中繼站一題，答對點亮並存檔；答錯變灰 15 秒。勾選多個單元時輪流出題。每位學生的難度各自調整：答對一題，下一題升一級、多一個選項（4→5→6 個）；答錯降一級。</div><div class="bh-groups"><button type="button" class="bh-chipbtn" data-group="all">全選</button></div>
      <div class="bh-units">${bk.units.map(u => `<label class="bh-unit"><input type="checkbox" data-unit="${esc(u.topic)}"${d.units.includes(u.topic) ? ' checked' : ''}><span>${esc(u.label)}</span></label>`).join('')}</div>`)}
    ${sec('etc', '其他', `<div class="bh-grid2"><div class="bh-f"><label>班級人數（座號）</label><input type="number" data-k="classSize" min="5" max="60" value="${d.classSize}"></div>${f('音量', 'volume', VOLUMES.map(v => opt(v, VOL_LABEL[v], d.volume)).join(''))}</div>`)}`; onState();
}
/* 關卡順序的說明 */
let quickN = Math.min(PER_STAR, Math.max(1, Number(keep('quickN')) || 5));
function orderHint(d, L, race, x) {
  const none = d.stars.filter(k => !poolOf(d, k).length);
  if (d.order === 'list') return !L.length ? '還沒選關卡：先按「選關卡」或「隨機快選」，再調整順序。' : `${race ? '每局玩一張，照排好的順序輪流。' : `照排好的順序玩 ${L.length} 關，全部過完再從頭開始。`}${none.length ? `${starRange(none)}還沒選關，不會出現。` : ''}`;
  if (d.order === 'random') return (race ? '每局從選到的關卡隨機抽一張' : '選到的關卡全部打亂') + '，全班順序相同' + (none.length ? `；${starRange(none)}沒有選關，整個星級都可能出現。` : '。');
  if (race) return x.n ? `這一局：${nameOf(x.n)}${gearOf(x.n) ? `（${gearOf(x.n)}）` : ''}。每局玩一張，由易到難輪流。` : `這一局：${slotText(x)}。每局玩一張，由易到難輪流。`;
  return none.length ? `沒有選關的星級先過 2 關（最難的一級全部排進去），由易到難，全班順序相同。` : `${L.length} 關由易到難，全班順序相同，全部過完再從頭開始。`;
}
/* 題數與過關條件的說明 */
function qHint(d) { const t = q => `${q} 題要答對 <b>${needOf(q, d.need)}</b> 題`; if (d.qn) return `每關 ${t(d.qn)}，終點才出現。`; const q = d.stars.flatMap(n => levelsOf(n).slice(0, 2).map(i => qOf(i, 0))), a = Math.min(...q), b = Math.max(...q); return `${starList(d)}每關 ${a}～${b} 題（答對 ${needOf(a, d.need)}～${needOf(b, d.need)} 題），終點才出現。`; }
/* 選關、星級、順序改了就從第一張開始輪 */
function choose(o) { draft = sanitize({ ...draft, ...o, at: 0 }, BOOKS); }
const dlg = { get: () => draft, set: (picks, star) => choose({ picks, stars: star && !draft.stars.includes(star) && picks.some(n => starOf(n) === star) ? [...draft.stars, star] : draft.stars }), done: () => changed() };
function onFormClick(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const D = b.dataset;
  if (D.look) { draft.style = D.look; changed(); } else if (D.pick) openPicker(Number(D.pick), { ...dlg, quick: quickN }); else if ('order' in D) openOrder(dlg);
  else if ('quick' in D) { quickN = Math.min(PER_STAR, Math.max(1, Math.round(Number($('quickN').value)) || 1)); keep('quickN', quickN); choose({ picks: quickPick(draft, quickN) }); changed(); } else if ('unpick' in D) { choose({ picks: [] }); changed(); }
}
async function changed() { renderForm(); syncLobby(); if (status() !== 'playing') await publish(); }
function onFormChange(e) {
  const t = e.target, k = t.dataset.k; if (t.id === 'quickN') { quickN = Math.min(PER_STAR, Math.max(1, Math.round(Number(t.value)) || 1)); t.value = quickN; keep('quickN', quickN); return; }
  if (k) { draft[k] = ['at', 'qn', 'same', 'minutes', 'teams', 'seconds', 'classSize', 'volume'].includes(k) ? Number(t.value) : t.value; if (k === 'book') draft.units = []; if (k === 'order') draft.at = 0; draft = sanitize(draft, BOOKS); changed(); return; }
  if (t.dataset.star) { const set = new Set(draft.stars), n = Number(t.dataset.star); if (t.checked) set.add(n); else set.delete(n); if (!set.size) { t.checked = true; return; } choose({ stars: [...set] }); changed(); return; }
  if (t.dataset.unit) { const set = new Set(draft.units); if (t.checked) set.add(t.dataset.unit); else set.delete(t.dataset.unit); if (!set.size) { t.checked = true; return; } draft.units = [...set]; changed(); }
}

/* ---------- 右：學生名單 ---------- */
const playerList = () => Object.entries(players).map(([u, p]) => ({ uid: u, seat: Number(p.seat) })).filter(p => p.seat).sort((a, b) => a.seat - b.seat);
const joinedCount = () => playerList().length, activeCount = () => playerList().filter(p => active[p.uid] === true).length;
const isAway = u => players[u]?.away === true, awayFor = u => mmss(Math.max(0, net.now() - (Number(players[u]?.awayAt) || net.now())));
function autoInclude() {
  if (!$('autoInc').checked || !hostOk) return; let seen = []; try { seen = JSON.parse(keep('seen.' + room) || '[]'); } catch { /* 略過 */ }
  const fresh = Object.keys(players).filter(u => !seen.includes(u)); if (!fresh.length) return; keep('seen.' + room, JSON.stringify(seen.concat(fresh)));
  const upd = {}; fresh.forEach(u => { if (active[u] !== true) upd[u] = true; }); if (Object.keys(upd).length) net.update(`activePlayers/${room}`, upd).catch(e => console.warn(e));
}
function syncLobby() { if (!joinToken || !hostOk || !draft) return; const taken = {}; playerList().forEach(p => { taken[p.seat] = true; }); const v = { classSize: draft.classSize, taken }, s = JSON.stringify(v); if (s === lastLobby) return; lastLobby = s; net.set(`mlLobby/${joinToken}`, v).catch(e => console.warn('座號清單更新失敗', e)); }
function renderRoster() {
  if (!gs) return; const st = status(), s = S(), by = new Map((st === 'setup' ? [] : standings(people(), s.mode)).map((e, i) => [e.uid, { ...e, i }])), list = playerList().sort((a, b) => isAway(b.uid) - isAway(a.uid) || (by.get(a.uid)?.i ?? 999) - (by.get(b.uid)?.i ?? 999) || a.seat - b.seat);
  $('joinedN').textContent = list.length; $('activeN').textContent = activeCount(); if (!list.length) { $('roster').innerHTML = '<div class="bh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  $('roster').innerHTML = list.map(p => {
    const on = active[p.uid] === true, away = isAway(p.uid), e = by.get(p.uid), P = e?.p;
    const text = away ? `<span class="away">離開 <b data-away="${p.uid}">${awayFor(p.uid)}</b></span>` : !on ? '<span class="off">未參加</span>' : st === 'setup' ? '<span class="ok">準備好了</span>' : P ? `<span class="live">${s.mode === 'race' && P.cl ? '到終點' : `${s.mode === "race" ? "" : `第 ${P.cl + 1} 關 `}${P.lit}／${P.nd}${s.mode === "race" ? " 站" : ""}`}</span>${P.k ? '🕹' : ''}` : '<span class="wait">載入中</span>';
    return `<div class="bh-ritem${on ? ' on' : ''}${away ? ' away' : ''}${P?.cl ? ' fin' : ''}">${P?.nd ? `<i class="bar" style="width:${Math.min(100, P.lit / P.nd * 100)}%"></i>` : ''}<span class="rk">${e?.rank ? medal(e.rank) : ''}</span><label class="bh-rchk"><input type="checkbox" data-act="${p.uid}"${on ? ' checked' : ''}><b style="--sc:${s.mode === 'team' ? TEAMS[teamOf(p.seat, s.teams)][1] : seatColour(p.seat)}">${p.seat}</b><small>號</small></label><div class="bh-rst">${text}</div><div class="bh-rpts">${P && (P.cl || s.mode !== 'race') ? score(e, s) : ''}</div><button type="button" class="bh-rel" data-rel="${p.uid}" title="釋放座號">✕</button></div>`;
  }).join('');
}
async function setAll(on) { const upd = {}; playerList().forEach(p => { upd[p.uid] = on ? true : null; }); if (Object.keys(upd).length) await net.update(`activePlayers/${room}`, upd); }
async function release(u) {
  const p = players[u]; if (!p || !await ask(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面。\n其他人的遊戲不受影響。`) || !players[u]) return;
  await net.update('', { [`seatClaims/${room}/${p.seat}`]: null, [`playerAccess/${room}/${u}`]: null, [`activePlayers/${room}/${u}`]: null, [`tmPos/${room}/${u}`]: null });
}

/* ---------- 錯題檢討的資料：tmLog/{room}/{uid}/{gid}/{題序}＝{ q 題目, a 正解, c 學生選的（沒有＝逾時）, u 單元, s 座號 } ---------- */
let wrongScope = 'game', wrongList = [], wqIndex = 0;
const reviewGid = () => gid();   // 「準備下一局」不會清 gid，下一局開始才換
function wrongEntries(scope = wrongScope) {
  const map = new Map();
  for (const byGame of Object.values(logs)) for (const [g, recs] of Object.entries(byGame || {})) {
    if (scope === 'game' && g !== reviewGid()) continue;
    for (const r of Object.values(recs || {})) {
      if (typeof r?.q !== 'string') continue; let E = map.get(r.q); if (!E) { E = { q: r.q, a: r.a, u: r.u || '', seen: 0, wrong: 0, timeout: 0, picks: new Map(), seats: [] }; map.set(r.q, E); }
      E.seen++; if (r.c === r.a) continue; E.wrong++; if (r.c == null) E.timeout++; else E.picks.set(String(r.c), (E.picks.get(String(r.c)) || 0) + 1); if (r.s && !E.seats.includes(r.s)) E.seats.push(r.s);
    }
  }
  return [...map.values()].filter(E => E.wrong).sort((a, b) => b.wrong - a.wrong || b.wrong / b.seen - a.wrong / a.seen || b.seen - a.seen);
}

/* ---------- QR Code、檢視切換 ---------- */
function shortJoinUrl(tok) {
  if (net.mock) { const u = new URL('join.html', location.href); u.search = `?t=${encodeURIComponent(tok)}&mock=1`; return u.href; }
  let code = '~' + encodeURIComponent(tok);
  if (/^([0-9a-f]{2})+$/.test(tok)) {
    const bin = tok.match(/../g).map(x => String.fromCharCode(parseInt(x, 16))).join('');
    code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return new URL('../t/', location.href).href + '#' + code;
}
let qrSize = 'normal';
try { qrSize = ['normal', 'big', 'huge'].includes(localStorage.getItem('cgcTilt.qrSize')) ? localStorage.getItem('cgcTilt.qrSize') : 'normal'; } catch { /* 略過 */ }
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
  const size = Math.max(160, Math.round(qrSize === 'huge' ? Math.min((innerHeight - barH) * 0.72, innerWidth * 0.6) : qrSize === 'big' ? Math.min(v.height - 140, v.width * 0.94) : Math.min(v.height * 0.86, v.width * 0.5)));
  if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: size, height: size, correctLevel: window.QRCode.CorrectLevel[qrSize === 'normal' ? 'M' : 'L'] });
  else el.textContent = studentUrl || '';
}
function setQRSize(s) { qrSize = s; try { localStorage.setItem('cgcTilt.qrSize', s); } catch { /* 略過 */ } makeQR(); }
function setQR(on) { showQR = on; $('qrToggle').checked = on; $('qrCover').classList.toggle('hidden', !on); }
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
  const KEY = 'cgcTilt.reviewSwap';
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
  view = v; for (const [tab, id] of [['tabLive', 'live'], ['tabResult', 'result'], ['tabWrong', 'wrong']]) { $(tab).classList.toggle('on', v === id); $(id).classList.toggle('hidden', v !== id); }
  if (v === 'result') renderResult(); if (v === 'wrong') renderWrong();
}
function bindUI() {
  $('startBtn').onclick = () => start().catch(e => fatal(isPermissionError(e) ? '無法開始：請到 Firebase 發布 firebase-rules-v20.json。' : '無法開始：' + (e?.message || e))); $('endBtn').onclick = () => endGame(false);
  $('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('panelsBtn').onclick = () => { document.body.classList.toggle('focus'); setTimeout(makeQR, 350); };
  $('setForm').addEventListener('change', onFormChange); $('setForm').addEventListener('click', onFormClick); $('setForm').addEventListener('click', e => { if (e.target.closest('[data-group]')) { draft.units = (BOOKS.find(b => b.id === draft.book) || BOOKS[0]).units.map(u => u.topic); changed(); } });
  $('setForm').addEventListener('toggle', e => { const s = e.target.dataset?.sec; if (s) { if (e.target.open) openSecs.add(s); else openSecs.delete(s); } }, true);
  $('qrToggle').onchange = e => setQR(e.target.checked); $('qrCover').addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) setQRSize(b.dataset.qs); if (e.target.closest('[data-qhide]')) setQR(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && showQR && qrSize === 'huge') setQRSize('big'); });
  $('tabLive').onclick = () => setView('live'); $('tabResult').onclick = () => setView('result'); $('tabWrong').onclick = () => setView('wrong');
  $('result').addEventListener('click', e => { if (e.target.closest('[data-towrong]')) { wrongScope = 'game'; setView('wrong'); } }); setupInk();
  $('roster').addEventListener('change', e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); });
  $('roster').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel); });
  $('allOnBtn').onclick = () => setAll(true); $('allOffBtn').onclick = async () => { if (await ask('取消全部學生的參加？')) setAll(false); };
  $('autoInc').onchange = e => { keep('autoInclude', e.target.checked ? '1' : '0'); if (e.target.checked) autoInclude(); };
  $('clearBtn').onclick = async () => {
    if (status() === 'playing') { tell('遊戲中不能清除紀錄。'); return; }
    if (!await ask('確定清除這個房間的全部紀錄（成績與作答紀錄）？此動作無法復原。') || status() === 'playing') return;
    await net.update('', { [`tmPos/${room}`]: null, [`tmLog/${room}`]: null }); await net.update(`gameState/${room}`, { gid: '', status: 'setup', st: null, updatedAt: net.TS });
  };
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(makeQR, 250); });
}
boot();
