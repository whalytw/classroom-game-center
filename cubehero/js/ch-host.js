/* 方塊勇者 — 教師大螢幕。左：出題範圍與時間　中：QR Code／世界地圖／排行榜／錯題檢討　右：學生名單
   狀態：setup（等學生加入）→ playing ⇄ paused → finished（排行榜、檢討）→「準備下一節課」回到 setup
   學生的位子讀 chSeat、摘要讀 chMe、作答讀 chLog；名次由這一頁算，結束時寫進 gameState 的 st */
import { connect, isPermissionError } from './ch-net.js?v=ch4';
import { GAME, MINUTES, LEVELS, SEATS, copies, sanitize, standings, live, mmss, esc, newId } from './ch-common.js?v=ch4';
import { MAPS, NOS } from './ch-map.js?v=ch4';
import { sketch } from './ch-ui.js?v=ch4';
import { face } from './ch-panels.js?v=ch4';
import { loadBooks } from './ch-quiz.js?v=ch4';
import { Review } from './ch-review.js?v=ch4';
import { ask, tell } from '../../ask.js?v=1';
import { liveTeacher } from '../../live/teacher.js?v=lv3';   // 筆跡同步、教師麥克風
const $ = i => document.getElementById(i), RULES = '請到 Firebase 發布 firebase-rules-v24.json（含方塊勇者的節點）。', keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('chHost.' + k); localStorage.setItem('chHost.' + k, v); } catch { /* 略過 */ } return null; };
let token = new URLSearchParams(location.search).get('t'), net, uid, room, joinToken, studentUrl, BOOKS, gs = null, draft = null, players = {}, active = {}, seats = {}, sums = {}, logs = {}, view = 'live', showQR = true, okHost = true, lobby = '', review = null, ending = false;
const status = () => gs?.status || 'setup', gid = () => gs?.gid || '', on = () => ['playing', 'paused'].includes(status()), fatal = t => { $('fatal').textContent = t; $('fatal').classList.toggle('hidden', !t); };

async function boot() {
  try {
    net = await connect('ch-host'); if (net.mock && !token) { token = net.seedRoom(new URLSearchParams(location.search).get('cls')).hostToken; history.replaceState({}, '', `?mock=1&t=${token}`); } if (!token) throw new Error('網址中沒有教師控制通行證，請從管理中心複製「教師控制網址」。');
    uid = await net.signIn(); const pass = await net.get(`hostPasses/${token}`); if (!pass) throw new Error('教師控制連結不存在、已關閉或已到期。'); room = pass.roomCode; joinToken = pass.joinToken; await net.set(`roomHosts/${room}/${uid}`, { hostToken: token, joinedAt: Date.now() });
    $('roomCode').textContent = $('qrRoom').textContent = $('qrRoom2').textContent = room; studentUrl = joinUrl(joinToken || ''); $('joinUrl').textContent = studentUrl; BOOKS = await loadBooks(); gs = await net.get(`gameState/${room}`);
    if (gs?.game !== GAME) { let old = null; try { old = JSON.parse(keep('draft') || 'null'); } catch { /* 略過 */ } gs = { game: GAME, status: 'setup', settings: sanitize(old, BOOKS), gid: '', updatedAt: net.TS }; await net.set(`gameState/${room}`, gs); }
    draft = sanitize(gs.settings, BOOKS); $('autoInc').checked = keep('auto') !== '0'; review = new Review({ logs: () => logs, gid }); bind(); form(); const bad = e => fatal(isPermissionError(e) ? '讀不到學生的資料：' + RULES : '讀取失敗：' + (e?.message || e));
    net.on(`gameState/${room}`, v => { if (v) { gs = v; state(); } }, bad); net.on(`playerAccess/${room}`, v => { players = v || {}; include(); taken(); later(); }, bad); net.on(`activePlayers/${room}`, v => { active = v || {}; later(); }, bad);
    net.on(`chSeat/${room}`, v => { seats = v || {}; later(); }, bad); net.on(`chMe/${room}`, v => { sums = v || {}; later(); }, bad); net.on(`chLog/${room}`, v => { logs = v || {}; if (view === 'wrong') review.draw(); if (view === 'result') later(); }, bad); net.on(`hostPasses/${token}`, v => { okHost = v?.status === 'active' && Date.now() < v.expiresAt; if (!okHost) fatal('教師控制連結已關閉或到期。'); state(); }, () => {});
    liveTeacher({ net, room, btn: 'bh-btn', bar: document.querySelector('.bh-actions'), tools: $('wq').querySelector('.bv-nav'), ink: () => review.ink, page: () => review.page(), box: () => review.body, players: () => people().length, tell }); setInterval(tick, 500); setInterval(later, 10000); setQR(status() === 'setup'); if (status() === 'finished') tab('result'); state();
    if (net.mock) window.__host = { get gs() { return gs; }, get sums() { return sums; }, get seats() { return seats; }, review };   // 本機測試用
  } catch (e) { console.error(e); fatal(isPermissionError(e) ? '沒有權限：連結可能已失效，或是規則還沒更新。' + RULES : e?.message || '無法開啟教師頁。'); }
}

/* ---- 狀態 ---- */
let was = null;
function state() {
  const s = status(); $('stateChip').className = 'bh-chip ' + s; $('stateChip').textContent = { setup: '準備中', playing: '冒險中', paused: '暫停中', finished: '已結束' }[s]; $('startBtn').classList.toggle('hidden', on()); $('startBtn').textContent = s === 'finished' ? '↺ 準備下一節課' : '▶ 開始冒險'; $('pauseBtn').classList.toggle('hidden', !on()); $('pauseBtn').textContent = s === 'paused' ? '▶ 繼續' : '⏸ 暫停'; $('pauseBtn').classList.toggle('go', s === 'paused'); $('endBtn').classList.toggle('hidden', !on());
  for (const b of document.querySelectorAll('#startBtn,#pauseBtn,#endBtn,.bh-rtools .bh-btn,#clearBtn')) b.disabled = !okHost; $('setForm').classList.toggle('locked', on()); $('setForm').querySelectorAll('select,input,button').forEach(e => { e.disabled = on() || !okHost; }); $('draftNote').textContent = on() ? '冒險中不能改設定；結束後可以調整。' : '開始後，學生隨機分散到各張地圖。';
  if (s !== was) { if (was && s === 'finished') tab('result'); if (was === 'setup' && s === 'playing') { setQR(false); tab('live'); } was = s; } draw();
}
let lt = 0; const later = () => { lt ||= setTimeout(() => { lt = 0; draw(); }, 250); }, patch = o => net.update(`gameState/${room}`, { ...o, updatedAt: net.TS });
const people = () => Object.entries(players).map(([u, p]) => ({ uid: u, seat: Number(p.seat) })).filter(p => p.seat).sort((a, b) => a.seat - b.seat), joined = () => people().filter(p => active[p.uid] === true || sumOf(p.uid)).map(p => ({ ...p, p: sumOf(p.uid) })), sumOf = u => gid() && sums[u]?.gid === gid() ? sums[u] : null;
async function start() {
  if (status() === 'finished') { await patch({ status: 'setup' }); setQR(true); tab('live'); return; } if (!people().some(p => active[p.uid] === true)) await setAll(true); if (!people().length && !await ask('還沒有學生加入，確定要開始嗎？')) return; if (status() !== 'setup') return;
  await net.update('', { [`chSeat/${room}`]: null, [`chMap/${room}`]: null, [`chPos/${room}`]: null, [`chMe/${room}`]: null }); const s = sanitize(draft, BOOKS), now = net.now(); keep('draft', JSON.stringify(s)); await patch({ status: 'playing', settings: s, gid: newId(), startedAt: now, endsAt: s.minutes ? now + s.minutes * 60000 : null, pausedAt: null, st: null });
}
async function pause() { if (status() === 'playing') await patch({ status: 'paused', pausedAt: net.now() }); else if (status() === 'paused') await patch({ status: 'playing', endsAt: gs.endsAt ? gs.endsAt + Math.max(0, net.now() - gs.pausedAt) : null, pausedAt: null }); }
async function finish(auto) { if (ending || !on() || (!auto && !await ask('確定要結束這節課的冒險嗎？學生的紀錄都會保留。')) || !on()) return; ending = true; try { await patch({ status: 'finished', endedAt: net.TS, st: JSON.stringify(Object.fromEntries(standings(joined()).filter(e => e.rank).map(e => [e.seat, e.rank]))) }); } finally { ending = false; } }
function tick() { const c = $('phaseClock'), left = gs?.endsAt ? gs.endsAt - (status() === 'paused' ? gs.pausedAt : net.now()) : 0; c.textContent = !on() ? '' : gs.endsAt ? mmss(left) : `已進行 ${mmss((status() === 'paused' ? gs.pausedAt : net.now()) - gs.startedAt)}`; c.classList.toggle('low', on() && !!gs.endsAt && left < 60000); document.querySelectorAll('[data-away]').forEach(e => { e.textContent = mmss(net.now() - e.dataset.away); }); if (status() === 'playing' && gs.endsAt && left < -500 && okHost) finish(true).catch(console.error); }

/* ---- 中間：世界地圖。每張地圖列出各區有誰 ---- */
const medal = r => r ? ['🥇', '🥈', '🥉'][r - 1] || r : '';
function world() {
  const box = $('world'); if (!box.children.length) for (const n of NOS) { const m = MAPS[n], e = document.createElement('article'), c = document.createElement('canvas'); e.dataset.n = n; c.width = 640; c.height = 220; sketch(c.getContext('2d'), m, [0, 0, 640, 220], { wing: true }); e.innerHTML = `<h3><i>田 ${n}</i> ${m.name}<b></b></h3>`; e.append(c, document.createElement('div')); box.append(e); }
  const N = copies(sanitize(gs.settings).classSize), now = net.now(); for (const e of box.children) { let k = 0; const rows = Array.from({ length: N }, (_, i) => live(seats[`${e.dataset.n}-${i + 1}`], now)).map((L, i) => { k += L.length; return L.length ? `<p><small>第 ${i + 1} 區</small>${L.map(s => { const p = sums[s.u]; return `<span title="${s.s} 號"><img src="${face(/^[A-Za-z]+$/.test(p?.k || '') ? p.k : 'Fox')}" alt="">${s.s}</span>`; }).join('')}${L.length >= SEATS ? '<em>滿</em>' : ''}</p>` : ''; }).join(''), h = rows || '<p class="no">目前沒有人</p>'; e.querySelector('h3 b').textContent = k ? k + ' 人' : ''; if (e.lastChild.dataset.h !== h) { e.lastChild.innerHTML = h; e.lastChild.dataset.h = h; } }
}
function draw() {
  if (!gs || !draft) return; const L = standings(joined()), q = L.reduce((a, e) => a + (e.p?.q || 0), 0), ok = L.reduce((a, e) => a + (e.p?.ok || 0), 0), goal = Math.max(10, L.length * 10), k = Math.min(100, Math.round(ok / goal * 100)); $('roundBox').textContent = '';
  $('phase').innerHTML = status() === 'setup' ? `<b>等學生加入</b><span>已加入 <i>${people().length}</i> 人，按「開始冒險」後隨機分散到各張地圖</span>` : `<b>全班答對 <i>${ok}</i> 題</b><span class="crop"><i style="width:${k}%"></i><em>作物復甦 ${k}%（目標 ${goal} 題）</em></span><span>作答 ${q} 題</span>`;
  world(); $('topList').innerHTML = L.filter(e => e.rank).slice(0, 12).map(e => `<div class="row"><i>${medal(e.rank)}</i><b>${e.seat}</b> 號<span>${e.p.xp} 經驗</span></div>`).join('') || '<span class="dim">還沒有人答對</span>'; roster(L); if (view === 'result') result(L);
}
function result(L) {
  const U = review.units(), nW = review.entries(false).length; if (!gid() || !L.length) { $('result').innerHTML = '<div class="bh-empty">還沒有成績。按「開始冒險」開始這節課。</div>'; return; }
  const h = `<h2>${status() === 'finished' ? '🏆 這節課的排行榜' : '目前排行'}<small>依答題得到的經驗值</small>${nW ? `<button type="button" class="bh-btn small bh-towrong" data-towrong>📝 錯題檢討（${nW} 題）</button>` : ''}</h2><div class="bh-podium">${L.filter(e => e.rank).slice(0, 3).map(e => `<div class="pl r${Math.min(3, e.rank)}"><i>${medal(e.rank)}</i><b>${e.seat}</b><small>號</small><span>${e.p.xp} 經驗</span></div>`).join('') || '<div class="dim">還沒有人答對</div>'}</div>
    <table class="bh-table"><thead><tr><th>名次</th><th>座號</th><th>答題經驗</th><th>答對／作答</th><th>答對率</th><th>等級</th><th>打倒怪物</th><th>秘密</th></tr></thead><tbody>${L.map(({ rank, seat, p }) => `<tr><td>${rank ? medal(rank) : '—'}</td><td><b>${seat}</b> 號</td><td>${p?.xp || 0}</td><td>${p?.ok || 0}／${p?.q || 0}</td><td>${p?.q ? Math.round(p.ok / p.q * 100) + '%' : '—'}</td><td>${p?.lv || '—'}</td><td>${p?.kill || 0}</td><td>${p?.sec || 0}</td></tr>`).join('')}</tbody></table>
    ${U.length ? `<h2>各單元答對率<small>由低到高</small></h2><table class="bh-table cu"><tbody>${U.map(u => { const k = Math.round(u.ok / u.q * 100); return `<tr><td>${esc(u.u)}</td><td><span><i style="width:${k}%"></i></span></td><td>${k}%（${u.ok}／${u.q}）</td></tr>`; }).join('')}</tbody></table>` : ''}`; if ($('result').dataset.h !== h) { $('result').innerHTML = h; $('result').dataset.h = h; }
}

/* ---- 右：名單 ---- */
function roster(L) {
  const all = people(), by = new Map(L.map((e, i) => [e.uid, { ...e, i }])), away = u => players[u]?.away === true; $('joinedN').textContent = all.length; $('activeN').textContent = all.filter(p => active[p.uid] === true).length; if (!all.length) { $('roster').innerHTML = '<div class="bh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  const at = new Map(Object.entries(seats).flatMap(([k, v]) => live(v, net.now()).map(s => [s.u, k.slice(0, 2)])));
  $('roster').innerHTML = all.sort((a, b) => away(b.uid) - away(a.uid) || (by.get(a.uid)?.i ?? 999) - (by.get(b.uid)?.i ?? 999)).map(p => { const a = active[p.uid] === true, e = by.get(p.uid), s = e?.p, n = at.get(p.uid), t = away(p.uid) ? `<span class="away">離開 <b data-away="${Number(players[p.uid].awayAt) || net.now()}"></b></span>` : !a ? '<span class="off">未參加</span>' : status() === 'setup' ? '<span class="ok">準備好了</span>' : status() === 'finished' ? '' : n ? `<span class="live">田 ${n}　Lv ${s?.lv || 1}</span>` : '<span class="wait">載入中</span>';
    return `<div class="bh-ritem${a ? ' on' : ''}${away(p.uid) ? ' away' : ''}"><span class="rk">${e?.rank ? medal(e.rank) : ''}</span><label class="bh-rchk"><input type="checkbox" data-act="${p.uid}"${a ? ' checked' : ''}><b>${p.seat}</b><small>號</small></label><div class="bh-rst">${t}</div><div class="bh-rpts">${s ? `${s.ok}／${s.q}` : ''}</div><button type="button" class="bh-rel" data-rel="${p.uid}" title="釋放座號">✕</button></div>`; }).join('');
}
function include() { if (!$('autoInc').checked || !okHost) return; let seen = []; try { seen = JSON.parse(keep('seen.' + room) || '[]'); } catch { /* 略過 */ } const f = Object.keys(players).filter(u => !seen.includes(u)); if (!f.length) return; keep('seen.' + room, JSON.stringify([...seen, ...f])); net.update(`activePlayers/${room}`, Object.fromEntries(f.map(u => [u, true]))).catch(console.warn); }
function taken() { if (!joinToken || !draft || !okHost) return; const v = { classSize: draft.classSize, taken: Object.fromEntries(people().map(p => [p.seat, true])) }, s = JSON.stringify(v); if (s === lobby) return; lobby = s; net.set(`mlLobby/${joinToken}`, v).catch(e => console.warn('座號清單', e)); }
const setAll = v => { const o = Object.fromEntries(people().map(p => [p.uid, v || null])); return Object.keys(o).length ? net.update(`activePlayers/${room}`, o) : null; };
async function release(u) { const p = players[u]; if (!p || !await ask(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面。\n這位學生已經存下來的紀錄不受影響。`)) return; const o = { [`seatClaims/${room}/${p.seat}`]: null, [`playerAccess/${room}/${u}`]: null, [`activePlayers/${room}/${u}`]: null, [`chMe/${room}/${u}`]: null }; for (const [k, v] of Object.entries(seats)) for (const [i, s] of Object.entries(v || {})) if (s?.u === u) { o[`chSeat/${room}/${k}/${i}`] = null; o[`chPos/${room}/${k}/${u}`] = null; } await net.update('', o); }

/* ---- 左：設定 ---- */
function form() {
  const d = draft, b = BOOKS.find(b => b.id === d.book) || BOOKS[0], sel = (t, k, L) => `<div class="bh-f"><label>${t}</label><select data-k="${k}">${L.map(([v, n]) => `<option value="${v}"${String(v) === String(d[k]) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
  $('setForm').innerHTML = `${sel('冊別', 'book', BOOKS.map(b => [b.id, b.name]))}<div class="bh-f"><label>單元（${d.units.length} 個，可複選）</label><div class="bh-groups"><button type="button" class="bh-chipbtn" data-all>全選</button></div><div class="bh-units">${b.units.map(u => `<label class="bh-unit"><input type="checkbox" data-u="${esc(u.topic)}"${d.units.includes(u.topic) ? ' checked' : ''}><span>${esc(u.label)}</span></label>`).join('')}</div></div>
    ${sel('題目難度', 'level', [3, 2, 1].map(k => [k, LEVELS[k]]))}<div class="bh-hint">小屋門上的星數就是題目難度，經驗值也跟著變：★ 20、★★ 40、★★★ 70。</div><div class="bh-grid2">${sel('時間', 'minutes', MINUTES.map(n => [n, n ? n + ' 分鐘' : '不限時']))}${sel('怪物', 'mob', [[1, '有怪物'], [0, '沒有怪物']])}<div class="bh-f"><label>班級人數（座號）</label><input type="number" data-k="classSize" min="5" max="60" value="${d.classSize}"></div></div><div class="bh-hint">每張地圖最多 ${SEATS} 人。同一張地圖會開 <b>${copies(d.classSize)}</b> 區，全班才坐得下。</div>`; state();
}
function change(o) { draft = sanitize({ ...draft, ...o }, BOOKS); keep('draft', JSON.stringify(draft)); form(); taken(); if (!on()) patch({ settings: draft }).catch(e => fatal('設定存不進去：' + (e?.message || e))); }

/* ---- QR Code、分頁 ---- */
function joinUrl(t) { if (net.mock) { const u = new URL('index.html', location.href); u.search = `?t=${encodeURIComponent(t)}&mock=1`; return u.href; } let c = '~' + encodeURIComponent(t); if (/^([0-9a-f]{2})+$/.test(t)) c = btoa(t.match(/../g).map(x => String.fromCharCode(parseInt(x, 16))).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return new URL('../c/', location.href).href + '#' + c; }
let size = ['big', 'huge'].includes(keep('qr')) ? keep('qr') : 'normal';
function qr() {
  const el = $('qrcode'), c = $('qrCover'), home = document.querySelector('.bh-view'), huge = size === 'huge'; el.innerHTML = ''; for (const s of ['normal', 'big', 'huge']) c.classList.toggle('size-' + s, s === size); c.querySelectorAll('[data-qs]').forEach(b => b.classList.toggle('on', b.dataset.qs === size)); const to = huge ? document.body : home; if (c.parentElement !== to) to.append(c); const bar = huge ? document.querySelector('.bh-bar').offsetHeight : 0; c.style.top = bar ? bar + 'px' : '';
  const v = home.getBoundingClientRect(), n = Math.max(160, Math.round(huge ? Math.min((innerHeight - bar) * .72, innerWidth * .6) : size === 'big' ? Math.min(v.height - 140, v.width * .94) : Math.min(v.height * .86, v.width * .5))); if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: n, height: n, correctLevel: window.QRCode.CorrectLevel[size === 'normal' ? 'M' : 'L'] }); else el.textContent = studentUrl || '';
}
function setQR(v) { showQR = v; $('qrToggle').checked = v; $('qrCover').classList.toggle('hidden', !v); if (v) qr(); }
function tab(v) { view = v; for (const [t, i] of [['tabLive', 'live'], ['tabResult', 'result'], ['tabWrong', 'wrong']]) { $(t).classList.toggle('on', v === i); $(i).classList.toggle('hidden', v !== i); } if (v === 'wrong') review.draw(); draw(); }
function bind() {
  const go = f => () => Promise.resolve(f()).catch(e => { console.error(e); fatal(isPermissionError(e) ? '沒有權限：' + RULES : '沒有完成：' + (e?.message || e)); }); $('startBtn').onclick = go(start); $('pauseBtn').onclick = go(pause); $('endBtn').onclick = go(() => finish(false)); $('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }; $('panelsBtn').onclick = () => { document.body.classList.toggle('focus'); setTimeout(() => showQR && qr(), 350); };
  $('setForm').onchange = e => { const t = e.target, k = t.dataset.k; if (k) change({ [k]: k === 'book' ? t.value : Number(t.value), ...(k === 'book' ? { units: [] } : {}) }); else if (t.dataset.u) { const s = new Set(draft.units); if (t.checked) s.add(t.dataset.u); else s.delete(t.dataset.u); if (s.size) change({ units: [...s] }); else t.checked = true; } }; $('setForm').onclick = e => { if (e.target.closest('[data-all]')) change({ units: (BOOKS.find(b => b.id === draft.book) || BOOKS[0]).units.map(u => u.topic) }); };
  $('qrToggle').onchange = e => setQR(e.target.checked); $('qrCover').onclick = e => { const b = e.target.closest('[data-qs]'); if (b) { size = b.dataset.qs; keep('qr', size); qr(); } if (e.target.closest('[data-qhide]')) setQR(false); }; $('tabLive').onclick = () => tab('live'); $('tabResult').onclick = () => tab('result'); $('tabWrong').onclick = () => tab('wrong'); $('result').onclick = e => { if (e.target.closest('[data-towrong]')) tab('wrong'); };
  $('roster').onchange = e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); }; $('roster').onclick = e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel).catch(console.error); }; $('allOnBtn').onclick = go(() => setAll(true)); $('allOffBtn').onclick = go(async () => { if (await ask('取消全部學生的參加？')) await setAll(false); }); $('autoInc').onchange = e => { keep('auto', e.target.checked ? '1' : '0'); include(); };
  $('clearBtn').onclick = go(async () => { if (on()) { tell('冒險中不能清除紀錄。'); return; } if (!await ask('確定清除這個房間的成績與作答紀錄？此動作無法復原。\n學生自己的等級、金幣和收集不會被清除。')) return; await net.update('', { [`chMe/${room}`]: null, [`chLog/${room}`]: null, [`chSeat/${room}`]: null, [`chMap/${room}`]: null, [`chPos/${room}`]: null }); await patch({ gid: '', status: 'setup', st: null }); });
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => showQR && qr(), 250); });
}
boot();
