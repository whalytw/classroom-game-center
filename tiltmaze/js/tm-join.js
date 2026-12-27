/* 滾球迷宮 — 學生平板端（橫式）
   流程：掃 QR Code → 選座號 → 選主題和球、歸零、試滾 → 老師開始後倒數 → 滾球、中繼站答題、到終點 → 看名次
   寫入：tmPos/{room}/{uid}（目前進度，每秒最多一次）；tmLog/{room}/{uid}/{gid}/{題序}（作答紀錄，給錯題檢討）
     tmPos：s 座號、t 時間、gid、n 第幾關、cl 過關數、ct 最後一次過關是開始後幾毫秒、lit 已點亮、nd 需點亮、m 點亮了哪幾站（位元）＋這一關拿到的星星、at 存檔點、x y 位置、f 掉落＋1000×星星、q 答題、ok 答對、k 1＝用搖桿、th 主題、b 球 */
import { connect, isPermissionError } from './tm-net.js?v=tm9';
import { MODES, TEAMS, teamOf, sanitize, bits, packPos, readPos, starTag, esc, mmss, took } from './tm-common.js?v=tm9';
import { View, THEMES, THEME_IDS, BALLS, thumb } from './tm-scene.js?v=tm9';
import { levelAt, infoOf, qOf, needOf, starOf, LEVEL_N } from './tm-levels.js?v=tm9';
import { Play } from './tm-game.js?v=tm9';
import { Show } from './tm-show.js?v=tm9';
import { Input } from './tm-input.js?v=tm9';
import { QuizPanel, GateCard } from './tm-quiz.js?v=tm9';
import { gateText } from './tm-gears.js?v=tm9';
import { fmtNum, deckFor, LEVEL_OF, nextLevel, optionN } from './tm-bank.js?v=tm9';
import { unlock, setVolume, sfx, track, warm } from './tm-audio.js?v=tm9';

const $ = id => document.getElementById(id), token = new URLSearchParams(location.search).get('t'), HUD = 52, SIDE = 330, PRACTICE = Array.from({ length: LEVEL_N }, (_, i) => i + 1).find(n => infoOf(n).portals) || 1;   // 試滾用最簡單、有傳送點的一張
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('cgcTilt.' + k); if (v === null) localStorage.removeItem('cgcTilt.' + k); else localStorage.setItem('cgcTilt.' + k, String(v)); } catch { /* 略過 */ } return null; };
let net, uid, pass, room, seat = null, gs = null, S = sanitize(null), active = false, lobby = null, deck = null, deckKey = '';
let view, input, play, show, quiz, card, theme = 'wood', ball = 0, scene = '', G = null, ready = false;
const unsubs = [];

/* ---------- 小工具 ---------- */
function setStatus(type, text) { const el = $('joinStatus'); el.className = 'tj-status ' + type; el.textContent = text; }
/* 這一局的關卡順序由大螢幕抽好（gameState 的 seq）；第 i 關是幾號迷宮 */
const mazeNo = i => { const L = String(gs?.seq || '1').split(',').map(Number); return L[i % L.length] || 1; };
let toastT = 0;
function toast(text, type = '') { const el = $('toast'); el.textContent = text; el.className = 'tj-toast show ' + type; clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'tj-toast'; }, 2600); }
let bigT = 0;
function big(text, msg = false, ms = 0) { const el = $('count'); clearTimeout(bigT); el.className = 'tj-count' + (msg ? ' msg' : ''); el.innerHTML = text === '' ? '' : `<span>${esc(text)}</span>`; if (ms) bigT = setTimeout(() => { el.innerHTML = ''; }, ms); }
function cover(icon, title, html) { $('cover').classList.remove('side'); $('coverIcon').textContent = icon; $('coverTitle').textContent = title; $('coverText').innerHTML = html; $('cover').classList.remove('hidden'); }
const uncover = () => $('cover').classList.add('hidden');
function goFullscreen() {
  if (document.fullscreenElement) return;
  // 傾斜時畫面不可以跟著轉向，全螢幕後鎖定橫式
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* 不支援時略過 */ }
}
let wake = null;
async function keepAwake() { try { if (document.visibilityState === 'visible') wake = await navigator.wakeLock?.request('screen'); } catch { /* 略過 */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && seat) keepAwake(); });
$('joinFsBtn').onclick = $('fsBtn').onclick = goFullscreen;
/* 感測器授權一定要在點擊裡要求；重新整理後第一次點畫面也會補要一次 */
let asked = false;
addEventListener('pointerup', () => { goFullscreen(); unlock(); if (input && !input.live && !asked) { asked = true; input.start().finally(() => setTimeout(() => { if (input.live) firstZero(); showTilt(); }, 700)); } }, { capture: true });
let zeroed = false;
function firstZero() { if (!zeroed && input.live) { zeroed = true; input.zero(); } }

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    if (!token) throw new Error('網址中沒有房間通行證，請重新掃描教室的 QR Code。');
    net = await connect('tm-student'); uid = await net.signIn(); pass = await net.get(`joinPasses/${token}`);
    if (!pass) throw new Error('通行證不存在、已關閉或已到期。');
    room = pass.roomCode; $('roomInfo').textContent = `房間 ${room}`;
    if (net.now() < pass.opensAt) { setStatus('info', `房間尚未開放，請於 ${new Date(pass.opensAt).toLocaleString('zh-TW', { hour12: false })} 後再加入。`); return; }
    const mine = await net.get(`playerAccess/${room}/${uid}`).catch(() => null);
    if (mine && mine.joinToken === token && Number.isInteger(mine.seat)) { seat = mine.seat; enterGame(); return; }
    setStatus('ok', '通行證有效。'); $('seatPanel').classList.remove('hidden');
    unsubs.push(net.on(`mlLobby/${token}`, v => { lobby = v; renderSeats(); }, () => renderSeats())); renderSeats();
  } catch (e) { setStatus('error', isPermissionError(e) ? '這個加入連結無效、已關閉或已到期。請重新掃描大螢幕上的 QR Code。' : e?.message || '無法加入房間。'); }
}
const seatKey = () => `seat.${room}`;
function renderSeats() {
  const n = Number(lobby?.classSize) || 40, taken = lobby?.taken || {}, saved = Number(store(seatKey())) || null, g = $('seatGrid');
  g.style.setProperty('--cols', n > 40 ? 10 : n > 30 ? 8 : n > 20 ? 7 : 6); g.innerHTML = '';
  for (let i = 1; i <= n; i++) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: i, className: 'tj-seat' });
    if (taken[i] && i !== saved) { b.classList.add('taken'); b.disabled = true; } if (i === saved) b.classList.add('mine');
    b.onclick = () => { $('confirmSeat').textContent = i; $('seatConfirm').classList.remove('hidden'); $('confirmYes').onclick = () => joinSeat(i); }; g.appendChild(b);
  }
}
$('confirmNo').onclick = () => $('seatConfirm').classList.add('hidden');
async function joinSeat(n) {
  $('confirmYes').disabled = true;
  try {
    const now = Date.now();
    await net.update('', { [`seatClaims/${room}/${n}`]: { uid, joinToken: token, joinedAt: now }, [`playerAccess/${room}/${uid}`]: { seat: n, joinToken: token, joinedAt: now } });
    seat = n; store(seatKey(), n); enterGame();
  } catch (e) { setStatus('error', isPermissionError(e) ? `${n} 號已經有人使用。請確認座號；如果真的是你的座號，請老師在大螢幕「釋放」這個座號。` : e?.message || '加入失敗。'); }
  finally { $('confirmYes').disabled = false; $('seatConfirm').classList.add('hidden'); }
}

/* ---------- 進入遊戲 ---------- */
async function enterGame() {
  unsubs.splice(0).forEach(f => f()); $('joinView').classList.add('hidden'); $('gameView').classList.remove('hidden'); keepAwake();
  theme = THEME_IDS.includes(store('theme')) ? store('theme') : THEME_IDS[(seat - 1) % THEME_IDS.length]; ball = store('ball') !== null && BALLS[store('ball')] ? Number(store('ball')) : (seat * 7) % BALLS.length;
  try { view = new View($('view'), { style: S.style }); } catch (e) { console.error(e); cover('⚠', '這台不能顯示 3D 畫面', '請換一台平板，或請老師檢查瀏覽器的硬體加速。'); return; }
  input = new Input($('stick')); input.forced = store('stick') === '1'; input.left = store('side') === 'left'; quiz = new QuizPanel(document.body); card = new GateCard(document.body); $('hudGate').onclick = () => { const i = G?.gate; if (i != null && play.phase === 'play') { play.phase = 'gate'; showGate(i); } };
  play = new Play(view, () => input.read(), { station: onStation, lit: onLit, goal: onGoal, fall: onFall, count: onCount, bump: v => sfx('bump', v), respawn: () => {}, port: () => sfx('port'), land: () => sfx('land'), key: () => sfx('key'), shut: () => sfx('shut'), jump: () => sfx('jump'), gem: onGem, gate: onGate, knock: onKnock }); show = new Show(view, play, sfx, { track, warm }); play.sens = ['low', 'mid', 'high'].includes(store('sens')) ? store('sens') : 'mid';
  view.setBall(ball); buildLobby(); showTilt(); $('hudSeat').textContent = `${seat} 號`;
  let had = false;
  net.on(`playerAccess/${room}/${uid}`, v => { if (v) { had = true; return; } if (had) { store(seatKey(), null); cover('↺', '座號已釋放', `老師釋放了 ${seat} 號，請重新選擇正確的座號。`); setTimeout(() => location.reload(), 2600); } });
  watchAway();
  net.on(`activePlayers/${room}/${uid}`, v => { active = v === true; ready = true; sync(); }, () => { active = false; sync(); });
  net.on(`gameState/${room}`, v => { gs = v || { status: 'setup' }; S = sanitize(gs.settings); setVolume(S.volume); if (view.style !== S.style) { view.style = S.style; themeButtons(); if (play.lv) play.retheme(theme); } syncDeck(); sync(); }, () => cover('⚠', '連線中斷', '房間可能已關閉，請詢問老師。'));
  setInterval(tick, 200); let last = performance.now();
  const frame = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; play.update(dt); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  screen.orientation?.addEventListener?.('change', () => { if (input.live) setTimeout(() => { input.zero(); toast('畫面轉向了，已重新歸零', 'warn'); }, 400); });
  if (net.mock) window.__tm = { play, view, input, quiz, get G() { return G; }, get gs() { return gs; } };   // 本機測試用
}
let awaySent = null, blurT = 0;
function reportAway(a) { if (a === awaySent) return; awaySent = a; net.update(`playerAccess/${room}/${uid}`, a ? { away: true, awayAt: net.TS } : { away: null, awayAt: null }).catch(() => { awaySent = null; }); }
function watchAway() {
  const hid = () => document.visibilityState === 'hidden', back = () => { clearTimeout(blurT); if (!hid()) reportAway(false); };
  document.addEventListener('visibilitychange', () => { if (hid()) { clearTimeout(blurT); reportAway(true); } else back(); }); addEventListener('pagehide', () => reportAway(true));
  addEventListener('blur', () => { clearTimeout(blurT); blurT = setTimeout(() => { if (!document.hasFocus()) reportAway(true); }, 1500); }); addEventListener('focus', back); addEventListener('pointerdown', back, { capture: true }); reportAway(hid());
}
function syncDeck() { const key = S.book + '|' + S.units.join(); if (key === deckKey) return; deckKey = key; deckFor(S.book, S.units).then(d => { if (key === deckKey) deck = d; }).catch(e => { deckKey = ''; console.warn(e); toast('題庫載入失敗，會再試一次', 'warn'); setTimeout(syncDeck, 3000); }); }

/* ---------- 準備畫面：選主題、球、操控 ---------- */
const themeButtons = () => { $('themes').innerHTML = THEME_IDS.map(id => `<button type="button" data-t="${id}" class="${id === theme ? 'on' : ''}"><img src="${thumb(id, S.style)}" alt=""><span>${THEMES[id].name}</span></button>`).join(''); };
function buildLobby() {
  themeButtons();
  $('balls').innerHTML = BALLS.map((b, i) => `<button type="button" data-b="${i}" title="${b[0]}"><img src="${thumb(i)}" alt="${b[0]}"></button>`).join('');
  const mark = () => { $('themes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === theme)); $('balls').querySelectorAll('button').forEach(b => b.classList.toggle('on', Number(b.dataset.b) === ball)); $('sens').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === play.sens)); };
  $('themes').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { theme = b.dataset.t; store('theme', theme); mark(); play.retheme(theme); } };
  $('balls').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { ball = Number(b.dataset.b); store('ball', ball); mark(); view.setBall(ball); } };
  $('sens').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { play.sens = b.dataset.s; store('sens', play.sens); mark(); } };
  const zero = () => { if (!input.live) { toast('這台沒有讀到傾斜，請用搖桿', 'warn'); return; } input.zero(); toast('已歸零：現在的拿法就是水平', 'ok'); }; $('zeroBtn').onclick = $('zeroBtn2').onclick = zero;
  $('side').onclick = e => { const b = e.target.closest('[data-side]'); if (b) { input.left = b.dataset.side === 'left'; store('side', b.dataset.side); showTilt(); } };
  $('stickBtn').onclick = () => { input.forced = !input.forced; store('stick', input.forced ? '1' : null); showTilt(); };
  mark();
}
function showTilt() {
  if (!input) return; input.sync(); { const n = input.useStick ? $('stick').offsetWidth + 24 : 0, wait = $('gameView').classList.contains('lobby'); view.side = wait ? 0 : input.left ? -n : n; view.low = wait ? n : 0; } const el = $('tiltNote');
  $('side').classList.toggle('hidden', !input.useStick); $('side').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.side === 'left') === input.left)); const at = `畫面${input.left ? '左' : '右'}下的搖桿`;
  $('stickBtn').textContent = input.forced ? '改用傾斜' : '改用搖桿'; $('stickBtn').classList.toggle('hidden', !input.live); $('zeroBtn').classList.toggle('hidden', input.useStick); $('zeroBtn2').disabled = input.useStick;
  el.className = 'tj-tilt' + (input.live ? '' : ' warn'); el.textContent = input.live ? input.forced ? `目前用${at}操控，排行榜會註明。` : '把平板拿平後按「歸零」，往哪邊傾斜，球就往哪邊滾。' : asked ? `這台讀不到傾斜感測器，改用${at}，排行榜會註明。` : '點一下畫面，開啟傾斜感測器。';
}
function lobbyCard() {
  const el = $('lobbyCard'), M = MODES[S.mode], team = S.mode === 'team' ? TEAMS[teamOf(seat, S.teams)] : null; el.className = 'tj-lobby' + (active || !ready ? '' : ' wait');
  el.innerHTML = `<b>${seat} 號</b>${team ? `　<span class="tj-team" style="background:${team[1]}">${team[0]}</span>` : ''}<br>${M.icon} ${M.name}｜${S.minutes} 分鐘<br>${!active ? '等老師把你加入這一局。' : gs?.status === 'playing' ? '比賽進行中，馬上加入…' : '先在左邊試滾，等老師按開始。'}`;
}

/* ---------- 依老師的狀態切換畫面 ---------- */
function sync() {
  if (!gs || !play) return; const st = gs.status || 'setup', want = st === 'playing' && active && gs.gid ? 'game:' + gs.gid : st === 'finished' && scene.startsWith('game') ? scene : 'lobby'; lobbyCard();
  if (st === 'finished' && G && !G.over) finish();
  if (st === 'finished' && G) showResult();
  if (want !== scene) { scene = want; if (want === 'lobby') enterLobby(); else enterRace(gs.gid); }
  else if (G) hud();
}
async function enterLobby() { G = null; quiz.forceEnd(); card.close(); hudGate(); uncover(); big(''); $('gameView').classList.add('lobby'); view.top = 0; $('stageNote').textContent = '試滾練習：中繼站先不用答題，球進到同色漩渦會傳送'; showTilt(); await play.load(levelAt(PRACTICE, 3), theme, 2); if (scene === 'lobby') play.countdown(.5); }
async function enterRace(gid) {
  quiz.forceEnd(); card.close(); uncover(); big(''); $('gameView').classList.remove('lobby'); view.top = HUD; $('stageNote').textContent = ''; showTilt();
  const g = G = { gid, cl: 0, ct: 0, f: 0, q: 0, ok: 0, bank: 0, gem: 0, over: false, last: '', sent: 0, fresh: true }; let saved = null;
  const p = readPos(await net.get(`tmPos/${room}/${uid}`).catch(() => null)); if (G !== g) return;
  if (p && p.gid === gid) { Object.assign(g, { cl: p.cl || 0, ct: p.ct || 0, f: p.f || 0, q: p.q || 0, ok: p.ok || 0, bank: p.gem, fresh: false }); if (p.n === mazeNo(S.mode === 'race' ? 0 : g.cl)) { saved = { mask: p.m, at: p.at ?? -1, gems: p.gems }; g.gem = bits(p.gems); g.bank = Math.max(0, p.gem - g.gem); } }   // 重新整理：接著玩
  if (S.mode === 'race' && g.cl) { await play.load(levelAt(mazeNo(0), qOf(mazeNo(0), S.qn)), theme, 1, saved); if (G === g) arrived(); return; }   // 已經到終點：直接看慶祝動畫
  await loadLevel(g, saved);
}
async function loadLevel(g, saved, at = null) {
  g.gates = []; g.gate = null; hudGate(); g.n = mazeNo(S.mode === 'race' ? 0 : g.cl); const lv = levelAt(g.n, qOf(g.n, S.qn)); hud();
  if (!await play.load(lv, theme, needOf(lv.stations.length, S.need), saved || {}, at) || G !== g || g.over) return false;
  if (at) { hud(); report(true); return true; }   // 轉場中：落地後才開始
  getSet(g); const wait = (gs.startedAt - net.now()) / 1000; g.zeroAt = g.fresh || !!saved; g.fresh = false; play.countdown(Math.max(wait, 3), saved ? '繼續' : '開始'); hud(); report(true);
}
/* 終點出現後，先把下一關算好、把轉場的裝置擺到終點旁邊 */
const nextMaze = g => levelAt(mazeNo(g.cl + 1), qOf(mazeNo(g.cl + 1), S.qn));
function getSet(g) { if (!play.open) return; if (S.mode === 'race') { show.prepareCheer(); return; } setTimeout(() => { if (G === g && !g.over && play.open && ['play', 'count', 'quiz', 'gate', 'fall'].includes(play.phase)) show.prepare(nextMaze(g)); }, 60); }
const elapsed = () => Math.max(0, Math.round(net.now() - gs.startedAt));

/* 難度：從老師設定的難度開始，答對下一題升一級（多一個選項）、答錯降一級；重新整理後接著原來的等級 */
function levelNow(g) { if (!g.level) { const [gid, v] = String(store('level') || '').split('|'); g.level = gid === g.gid && [1, 2, 3].includes(Number(v)) ? Number(v) : LEVEL_OF[S.difficulty] || 1; } return g.level; }
function stepLevel(g, ok) { g.level = nextLevel(levelNow(g), ok); store('level', g.gid + '|' + g.level); }
const nextText = (g, ok) => { const a = levelNow(g), b = nextLevel(a, ok); return a === b ? `下一題維持難度 ${b}` : `下一題${ok ? '升' : '降'}到難度 ${b}（${optionN(b)} 個選項）`; };
/* 出題。全班同題時用整局連續的題號，換關也不會重複；again：同一站第幾次重答 */
function question(g, i, again = 0) {
  if (!S.same) return deck?.pick(levelNow(g)); let k = i; if (S.mode !== 'race') for (let j = 0; j < g.cl; j++) k += qOf(mazeNo(j), S.qn) + 1;   // 每關的中繼站題數＋1 題岔路
  return deck?.fixed(levelNow(g), g.gid, again ? -(k * 3 + again) : k);
}

/* ---------- 比賽中的事件 ---------- */
function onCount(n, word) {
  if (!G) { big(n > 1 ? n : ''); return; }
  if (n > 0) { big(n > 9 ? '準備' : n, n > 9); if (n <= 3) sfx('tick'); return; }
  if (G.zeroAt) { G.zeroAt = false; input.zero(); }   // 以開始那一刻的拿法當水平
  big(word, true, 700); sfx('go');
}
function onStation(i) {
  if (!G) { play.answer(true); return; }
  const g = G, q = question(g, i, play.tries[i]); if (!q) { toast('題庫還在載入，這一站先直接點亮', 'warn'); play.answer(true); return; }
  big(''); quiz.ask({ q, time: S.seconds, label: `中繼站 ${i + 1}`, next: ok => nextText(g, ok), onAnswer: (a, item) => {
    g.q++; if (a === 'o') g.ok++; stepLevel(g, a === 'o'); logAnswer(g, item, item.choice);
  }, onClose: ok => { if (G === g) play.answer(ok); } });
}
/* 星星：每關 3 顆，每答對一題再長出一顆；同名次時比星星數，掉下去也不會不見 */
function onGem() { sfx('gem'); if (!G) return; G.gem = bits(play.ball.gems); hud(); report(true); }
/* 岔路答題門：走到岔路先看題目，兩扇門各寫一個答案；撞開對的門是捷徑，選錯只剩遠路 */
function onGate(i) {
  if (!G) { play.choose(i, true); play.resume(); return; }
  const g = G; if (!g.gates[i]) { const q = question(g, play.lv.stations.length + i), bad = q?.options.find(v => v !== q.answer); if (bad == null) { play.choose(i, true); play.resume(); return; }
    const cut = gateText(play.lv, i, 'cut'); g.gates[i] = { q, 甲: cut === '甲' ? q.answer : bad, 乙: cut === '乙' ? q.answer : bad }; }
  g.gate = i; big(''); hudGate(); showGate(i);
}
function showGate(i) { const c = G.gates[i]; card.show({ q: c.q, a: c['甲'], b: c['乙'], onClose: () => play.resume() }); }
function hudGate() { const c = G?.gate != null ? G.gates[G.gate] : null, el = $('hudGate'); el.classList.toggle('hidden', !c); if (c) el.innerHTML = `❓ <b class="a">甲</b> ${esc(fmtNum(c['甲']))} <b class="b">乙</b> ${esc(fmtNum(c['乙']))}`; }
function onKnock(i, side) {
  if (!G) { play.choose(i, true); return; } if (!G.gates[i]) { play.told[i] = true; play.phase = 'gate'; onGate(i); return; }   // 從另一邊先撞到門：先看題目
  const g = G, { q, ...ab } = g.gates[i], v = ab[gateText(play.lv, i, side)], ok = v === q.answer; g.gate = null; hudGate(); play.choose(i, ok); g.q++; if (ok) g.ok++; stepLevel(g, ok); sfx(ok ? 'ding' : 'bonk');
  toast(ok ? '答對了！捷徑打開，還多了一顆星星' : `答錯了，正解是 ${fmtNum(q.answer)}。捷徑鎖住了，從這扇門繞遠路`, ok ? 'ok' : 'warn'); logAnswer(g, q, v); report(true);
}
function logAnswer(g, item, choice) { const rec = { s: seat, q: item.prompt.slice(0, 300), a: item.answer, u: String(item.unit || '').slice(0, 40), n: g.n, at: net.TS }; if (choice != null) rec.c = choice; net.set(`tmLog/${room}/${uid}/${g.gid}/${g.q}`, rec).catch(e => console.warn('作答紀錄寫入失敗', e)); }
function onLit() { if (G) { report(true); if (play.lit === play.need) getSet(G); } hud(); if (play.lit === play.need) { sfx('open'); toast('答對了！終點出現，還多了一顆星星', 'ok'); } else toast('答對了！迷宮裡多了一顆星星', 'ok'); }
function onFall(type) { sfx('fall'); if (G) { G.f++; report(true); } toast(type === 'hole' ? '掉進洞裡了，3 秒後從存檔點繼續' : '掉下深淵了，3 秒後從存檔點繼續', 'warn'); }
async function onGoal() {
  const g = G;   // 正式比賽的過關聲在轉場與慶祝的配樂裡
  if (!g) { sfx('goal'); big('練習完成！', true, 1500); setTimeout(async () => { if (scene === 'lobby') { await play.load(levelAt(PRACTICE, 3), theme, 2); if (scene === 'lobby') play.countdown(1); } }, 1600); return; }
  if (net.now() >= gs.endsAt) return; const next = S.mode === 'race' ? null : nextMaze(g); g.cl++; g.ct = elapsed(); g.bank += g.gem; g.gem = 0; g.gate = null; hudGate(); report(true); hud();
  if (S.mode === 'race') { arrived(); return; }
  big('過關！', true, 1100); if (await show.transit(next, at => loadLevel(g, null, at)) && G === g && !g.over) play.countdown(1, '開始');
}
function arrived() { G.over = true; G.done = true; play.stop(); view.side = SIDE; show.cheer(); showResult(); }
function finish() { G.over = true; if (!G.done) play.stop(); quiz.forceEnd(); card.close(); G.gate = null; hudGate(); report(true); sfx('end'); }
const ranks = () => { try { return JSON.parse(gs.st || '{}'); } catch { return {}; } };
function showResult() {
  const r = ranks(), rank = r.r?.[seat], done = gs.status === 'finished', t = S.mode === 'team' ? r.t?.[teamOf(seat, S.teams)] : null;
  const mine = S.mode === 'race' ? G.cl ? `到終點用時 <b>${took(G.ct)}</b>` : `還沒到終點，點亮 ${play.lit} 站` : `過了 <b>${G.cl}</b> 關`;
  cover(done && rank === 1 ? '🏆' : G.cl ? '🎉' : '⏱', done ? '比賽結束' : G.done ? '到終點了！' : '時間到', `${mine}${rank ? `\n目前第 <b>${rank}</b> 名`.replace('目前', done ? '' : '目前') : ''}${t ? `\n${TEAMS[teamOf(seat, S.teams)][0]}平均 ${Number(t[0]).toFixed(1)} 關${t[1] ? `，第 <b>${t[1]}</b> 名` : ''}` : ''}\n答對 ${G.ok}／${G.q} 題，星星 ⭐ ${G.bank + G.gem} 顆${G.done ? '\n' : '，'}掉落 ${G.f} 次${done ? '' : '\n等其他同學…'}`);
  $('cover').classList.toggle('side', !!G.done);   // 到終點的人：成績縮到右邊，畫面留給慶祝動畫
}
function hud() {
  if (!G) return; const lit = play.lv && play.done ? play.lit : 0, need = play.need || 0, team = S.mode === 'team' ? TEAMS[teamOf(seat, S.teams)] : null, rank = ranks().r?.[seat];
  $('hudTeam').textContent = team ? team[0] : ''; $('hudTeam').style.background = team ? team[1] : ''; $('hudLevel').innerHTML = `${S.mode === 'race' ? '' : `第 ${G.cl + 1} 關 `}${G.n ? starTag(starOf(G.n)) : ''}`; $('hudGem').textContent = `⭐ ${G.bank + G.gem}`;
  const open = need && lit >= need; $('hudLit').className = 'tj-lit' + (open ? ' open' : ''); $('hudLit').innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < lit ? 'on' : ''}"></i>`).join('') + (open ? '到終點！' : `再點亮 ${need - lit} 站`); $('hudRank').textContent = rank ? `第 ${rank} 名` : '';
  if (G.over) showResult();
}
/* 回報進度：重要事件馬上送；比時間時每秒送一次位置給大螢幕的地圖 */
function report(now = false) {
  const g = G; if (!g || !g.n || !play.ball) return; const t = performance.now(); if (!now && (S.mode !== 'race' || t - g.sent < 1000)) return;
  const d = { s: seat, gid: g.gid, n: g.n, cl: g.cl, ct: g.ct, lit: play.lit, nd: play.need, ...packPos({ falls: g.f, gem: g.bank + g.gem, mask: play.mask, gems: play.ball.gems }), at: play.at, x: Math.round(play.ball.x * 100) / 100, y: Math.round(play.ball.y * 100) / 100, q: g.q, ok: g.ok, k: input.useStick ? 1 : 0, th: theme, b: ball }, key = JSON.stringify(d); if (key === g.last) return;
  g.last = key; g.sent = t; net.set(`tmPos/${room}/${uid}`, { ...d, t: net.TS }).catch(e => { g.last = ''; if (!g.warned) { g.warned = true; toast(isPermissionError(e) ? '進度送不出去：請老師發布 Firebase 規則 v20' : '進度送不出去，會再試', 'warn'); } });
}
function tick() {
  if (!G || !gs?.endsAt) return; const now = net.now(), left = gs.endsAt - Math.max(now, gs.startedAt), el = $('hudTime'); el.textContent = mmss(left); el.classList.toggle('low', left <= 30000);
  if (!G.over) { if (left <= 0) { finish(); showResult(); } else report(); }
}
boot();
