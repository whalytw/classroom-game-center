/* 礦車競速（Classroom Game Center 版）— 學生平板端
   流程：掃 QR Code → 選座號 → 平板先鋪好老師選的地圖 → 老師按「開始比賽」→ 全班同時出發
   畫面：中間是自己的車，左右兩條軌道是「目前離自己最近的兩位同學」，超車看得到。
   位置每秒寫到 rrPos/{room}/{uid}；每題的作答寫到 rrLog/{room}/{uid}/{raceId}（老師檢討錯題用）。 */
import { connect, isPermissionError } from './rr-net.js?v=rr48';
import { RaceScene, VEHICLES, driverForSeat, driverOf, driverName } from './rr-scene.js?v=rr48';
import { skyFor } from './rr-weather.js?v=rr48';
import { sanitize, loadBooks, unitsFor, mapOf, mapKey, esc, seatColour, standings, ROUTES, riftFor, TEAMS, teamOf } from './rr-common.js?v=rr48';
import { openProfile } from '../../account/student.js?v=ac1';   // 班級＋座號＋密碼的個人紀錄、路人模式
import { liveStudent } from '../../live/student.js?v=lv3';   // 看老師的手寫講解、聽老師的聲音
import { unlockAudio, play, setVolume, sfx } from './rr-audio.js?v=rr48';
import { firework } from './rr-ambience.js?v=rr48';
import { Soundscape } from './rr-soundscape.js?v=rr48';
import { ScreenFx, QuizInk, Confetti } from './rr-fx.js?v=rr48';
import { IMPACT, CAST_SFX } from './rr-itemshow.js?v=rr48';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';
import { dragonCue } from './rr-dragon.js?v=rr48';
import { trexCue } from './rr-trex-chase.js?v=rr48';
import { sharkCue } from './rr-shark-chase.js?v=rr48';
import { pteroCue } from './rr-dinosaurs.js?v=rr48';
import { RaceLane, TeamRace, gemLayout, setGems, RIFT_EVENT_AT, ITEM_EVERY, HAND_MAX, LEVELS, LEVEL_UP, TRIM_LEFT, trimBoost } from './rr-lane.js?v=rr48';
import { GEM_INFO } from './rr-rift-play.js?v=rr48';
import { BADGES, Progress, badgeWall, loadGhost, saveGhost, ghostAt, GHOST_STEP } from './rr-badges.js?v=rr48';
import { Showroom } from './rr-showroom.js?v=rr48';
import { mathHtml } from './rr-math.js?v=rr48';
import { ITEMS, drawItem, pickTarget, pickHolder, itemGuide, ItemFx } from './rr-items.js?v=rr48';

const $ = id => document.getElementById(id);
/* 內容真的變了才改：每秒更新十次，沒變還重寫的話，瀏覽器會一直重新排版 */
const put = (el, text) => { text = String(text); if (el.textContent !== text) el.textContent = text; };
const putHtml = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };
const params = new URLSearchParams(location.search);
const token = params.get('t');
const STEP = 1 / 60;               // 題目與速度的模擬步長（秒）


let net, uid, pass, room, seat = null, books = null;
let gs = null, S = null, active = false, lobby = null;
let scene = null, building = null, builtKey = null, myDriver = null;
let pos = {};                      // rrPos/{room}：全班位置
let race = null;                   // { rid, goAt, joined, spectator, lane, done, logN, lastSend }
let unitsKey = '', units = null;
let progress = null, me = null;   // 徽章；me 個人紀錄（account/student.js）
let screenFx = null, fxRift = null;   // 答題手感特效、目前所在的異次元
const quizInk = new QuizInk($('quiz'));   // 墨魚汁噴在題目區的墨漬
let itemFx = null;                    // 分組競賽：道具在 3D 畫面裡的樣子
let sound = null, rideOn = localStorage.getItem('cgcRailway.ride') !== 'off';   // 礦車行進聲與環境聲（每台平板可以自己關）
/* 分組競賽：三組各一台礦車（車道 0、1、2 = 黃、藍、紅隊），自己的車在自己組的車道 */
const teamMode = () => S?.mode === 'team';
const myTeam = () => teamMode() && seat ? teamOf(S, seat) : null;
const ML = () => myTeam() ?? 1;
/* 隊伍人數只算現在登入的座號：分隊表會留著以前登入過的座號，不能直接數 */
const teamSize = g => Object.entries(S?.teams || {}).filter(([k, x]) => x === g && (!lobby?.taken || lobby.taken[k.slice(1)] || Number(k.slice(1)) === seat)).length;
const QUALITY = { auto: '自動', high: '高', mid: '中', low: '低' };
let quality = 'auto';
try { quality = Object.hasOwn(QUALITY, localStorage.getItem('cgcRailway.quality')) ? localStorage.getItem('cgcRailway.quality') : 'auto'; } catch { /* 略過 */ }
/* 巨型標誌物在異次元的哪裡（0～1）：快到的時候放音效 */
const LANDMARK_AT = { dino: .15, deepsea: .13, sky: .14, candy: .17, space: .19 };
const unsubs = [];

/* ---------- 小工具 ---------- */
function setStatus(type, html) { const el = $('joinStatus'); el.className = 'rj-status ' + type; el.innerHTML = html; }
let toastTimer = 0;
function toast(text, type = '') { const el = $('toast'); el.textContent = text; el.className = 'rj-toast show ' + type; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = 'rj-toast'; }, 3000); }
const seatKey = () => `cgcRailway.seat.${room}`;
function goFullscreen() {
  const d = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  try { const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen?.(); p?.catch?.(() => {}); } catch { /* 不支援時略過 */ }
}
window.addEventListener('pointerup', () => { goFullscreen(); unlockAudio(); }, { capture: true });
let wakeLock = null;
async function keepAwake() { try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch { /* 略過 */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && seat) keepAwake(); });
$('joinFsBtn').addEventListener('click', goFullscreen);
$('fsBtn').addEventListener('click', goFullscreen);

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    if (!token) throw new Error('網址中沒有房間通行證，請重新掃描教室的 QR Code。');
    net = await connect('rr-student');
    uid = await net.signIn();
    pass = await net.get(`joinPasses/${token}`);
    if (!pass) throw new Error('通行證不存在、已關閉或已到期。');
    room = pass.roomCode;
    $('roomInfo').textContent = `房間 ${room}`;
    if (net.now() < pass.opensAt) { setStatus('info', `房間尚未開放，請於 ${new Date(pass.opensAt).toLocaleString('zh-TW', { hour12: false })} 後再加入。`); return; }
    books = await loadBooks();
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
    b.type = 'button'; b.textContent = i; b.className = 'rj-seat';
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
let duck = 1;   // 老師說話時把遊戲聲音壓低
async function enterGame() {
  unsubs.splice(0).forEach(f => { try { f(); } catch { /* 略過 */ } });
  $('seatPanel').classList.add('hidden');
  me = await openProfile({ net, uid, room, pass, seat });
  $('joinView').classList.add('hidden');
  $('gameView').classList.remove('hidden');
  document.body.classList.add('in-game');
  keepAwake();
  applySide(localStorage.getItem('cgcRailway.side') === 'swap');
  $('meSeat').textContent = `${seat} 號`;
  scene = new RaceScene($('scene'), { views: [1], camera: localStorage.getItem('cgcRailway.cam') === 'chase' ? 'chase' : 'aerial', fx: [1], quality });
  screenFx = new ScreenFx($('scene').parentElement);
  screenFx.onJet = tier => sfx('jet' + tier);
  itemFx = new ItemFx(scene);
  sound = new Soundscape(scene, { level: .62 });
  scene.onLand = (lane, power) => { if (lane === scene.lanes[ML()] && rideOn) sound.land(power); };
  scene.afterPlace = () => { const on = race?.team && scene.mode === 'race'; itemFx.update(on ? teamSim() : null, on ? teamClock() : 0); };
  screenFx.level = scene.fxLevel;
  progress = new Progress(me);
  $('badgeNote').textContent = me.where;
  const racing = () => gs?.status === 'racing' && active;
  $('badgeNote').after(me.chip(racing)); $('pickView').querySelector('header').after(me.chip(racing));
  progress.onBadge = showBadge;
  updateQualBtn();
  scene.onError = e => showCover('⚠', '3D 畫面中斷', e.message);
  scene.onSlow = tooSlow; scene.onPace = () => { screenFx.level = scene.fxLevel; };
  updateCamBtn();
  try {
    await scene.init();
  } catch (e) { showCover('⚠', '無法顯示 3D 畫面', '這台平板的瀏覽器不支援 WebGL，或模型無法下載。' + (e?.message ? `（${e.message}）` : '')); return; }
  let saved = null;
  try { saved = progress.driver || (me.kind === 'room' ? localStorage.getItem('cgcRailway.driver') : null); } catch { /* 略過 */ }
  myDriver = scene.manifest.drivers.includes(saved) ? saved : driverForSeat(scene.manifest, seat);
  showDriver();
  buildPicker();
  if (!saved) openPicker();
  unsubs.push(net.on(`mlLobby/${token}`, v => { lobby = v; showTeam(); }, () => {}));   // 目前登入的座號（隊伍人數用）
  let hadAccess = false;
  unsubs.push(net.on(`playerAccess/${room}/${uid}`, v => { if (v) { hadAccess = true; return; } if (hadAccess) released(); }));
  watchAway();
  liveStudent({ net, room, uid, seat: () => seat, board: '../live/board.html?g=rail&v=rr48', busy: () => gs?.status === 'racing' && active, duck: on => { duck = on ? .3 : 1; setVolume(S.volume * duck); }, slot: () => $('pickView').classList.contains('hidden') ? document.querySelector('.rj-hud') : null });
  unsubs.push(net.on(`activePlayers/${room}/${uid}`, v => { active = v === true; render(); }, () => { active = false; render(); }));
  unsubs.push(net.on(`rrPos/${room}`, v => { pos = v || {}; }, () => { pos = {}; }));
  unsubs.push(net.on(`gameState/${room}`, onGameState, () => showCover('⚠', '連線中斷', '房間可能已關閉，請詢問老師。')));
  requestAnimationFrame(frame);
  if (net.mock) window.__rr = { get race() { return race; }, get scene() { return scene; }, get pos() { return pos; }, get screenFx() { return screenFx; }, get sim() { return teamSim(); } };   // 本機測試用
}

function released() {
  me?.forget();
  try { localStorage.removeItem(seatKey()); } catch { /* 略過 */ }
  showCover('↺', '座號已釋放', `老師釋放了 ${seat} 號，請重新選擇正確的座號。`);
  setTimeout(() => location.reload(), 2600);
}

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
async function onGameState(v) {
  gs = v || { status: 'setup' };
  S = sanitize(gs.settings, books);
  setVolume(S.volume * duck);
  ensureWorld();
  if (!$('loading').classList.contains('hidden')) loadingMode();
  applyFocus();
  loadUnits();
  if (gs.status === 'racing' && gs.rid && race?.rid !== gs.rid) startRace();
  if (gs.status !== 'racing' && race && !race.ended) endRace();
  if (gs.status === 'setup' && scene?.roundId) scene.endRound();
  render();
}

/* 分組競賽換組時，鏡頭與自己的動物搬到新車道 */
let focused = null;
function applyFocus() {
  if (!scene?.world) return;
  const i = ML();
  const key = i + '|' + myDriver;
  if (focused === key) return;
  focused = key;
  scene.setFocus(i);
  scene.setLaneDriver(i, myDriver);
  for (const j of [0, 1, 2]) if (j !== i && scene.lanes[j]?.driverId === myDriver) scene.setLaneDriver(j, driverForSeat(scene.manifest, seat + j + 1));
  scene.snapCameras();
}
/* 讀取畫面：還沒有賽道、或比賽中等新賽道時蓋住整個畫面；其他時候（老師在調設定）只在角落顯示進度，舊賽道照常看得到 */
function loadingMode() { $('loading').classList.toggle('mini', !!scene?.world && gs?.status !== 'racing'); }
/* 地圖改了就重鋪軌道（比賽中也照做：晚到的平板要先有地圖）；換畫質不必重鋪
   老師在調設定時（不在比賽中）等他停手 2.5 秒才重鋪，連改好幾項也只鋪一次 */
const SETTLE_MS = 2500;
let settleKey = null, settleTimer = 0;
async function ensureWorld(settled = false) {
  if (!scene?.renderer || !S) return;
  if (scene.resolution !== S.res) scene.setResolution(S.res);
  const key = mapKey(mapOf(S));
  if (key === builtKey) {   // 已經是這張地圖（包含老師改了又改回來）：放棄還沒鋪完的，載入畫面一定要關掉
    clearTimeout(settleTimer); settleKey = null;
    if (building) { building = null; scene.cancelBuild(); }
    $('loading').classList.add('hidden');
    return;
  }
  if (building === key) return;
  if (!settled && scene.world && gs?.status !== 'racing') {
    if (settleKey !== key) {
      settleKey = key; clearTimeout(settleTimer);
      settleTimer = setTimeout(() => { if (settleKey === key) { settleKey = null; ensureWorld(true); } }, SETTLE_MS);
      if (!building) {
        $('loading').classList.remove('hidden'); loadingMode();
        $('loadTitle').textContent = '老師正在調整賽道…'; $('loadBar').style.width = '3%'; $('loadText').textContent = '調整好就換新的賽道';
      }
    }
    return;
  }
  clearTimeout(settleTimer); settleKey = null;
  building = key;
  $('loading').classList.remove('hidden'); loadingMode();
  $('loadTitle').textContent = scene.world ? '正在換新的賽道…' : '正在鋪設今天的賽道…';
  const drivers = [scene.lanes[0]?.driverId || driverForSeat(scene.manifest, seat + 1), myDriver, scene.lanes[2]?.driverId || driverForSeat(scene.manifest, seat + 2)];
  try {
    const ok = await scene.build(mapOf(S), drivers, (p, text) => { if (building === key) { $('loadBar').style.width = Math.max(3, p * 100) + '%'; $('loadText').textContent = text; } });
    if (!ok || building !== key) return;
    builtKey = key; building = null;
    rivals = { 0: null, 2: null };
    applyFocus();
    $('loading').classList.add('hidden');
    sendPos(true);
    render();
  } catch (e) {
    if (building !== key) return;   // 已經改鋪別張了，舊的失敗不用管
    building = null;
    $('loadTitle').textContent = '賽道載入失敗';
    $('loadText').textContent = (e?.message || '') + '　請重新整理頁面再試一次。';
  }
}
const worldReady = () => !!builtKey && builtKey === mapKey(mapOf(S));

async function loadUnits() {
  const k = S.book + '|' + S.units.join(',');
  if (k === unitsKey) return;
  unitsKey = k; units = null;
  try { const u = await unitsFor(S); if (unitsKey === k) units = u; } catch (e) { toast(e.message, 'bad'); }
}

/* ---------- 一場比賽 ---------- */
function startRace() {
  const mine = pos[uid];
  const resume = mine && mine.rid === gs.rid;
  const late = net.now() - Number(gs.startAt) > 60000;
  scene?.setShot(ML(), null);
  race = { rid: gs.rid, goAt: Number(gs.startAt), joined: false, spectator: false, lane: null, ended: false, logN: 0, lastSend: 0, departed: false, finSent: false,
    team: teamMode() ? { g: myTeam(), raw: null, sim: null, seen: new Set() } : null };
  if (race.team) watchTeam(race);
  if (resume) race.resumeFrom = mine;
  if (!resume && (!active || late || (race.team && race.team.g === null))) { race.spectator = true; return; }
  race.joined = true;
  if (race.team) race.items = loadItems(race.rid);
  // 位置一開始就登記，大螢幕馬上看得到誰參賽
  if (!resume) enqueueSend({ rid: race.rid, d: 0, v: 0, tier: 0, ok: 0, n: 0, fin: null });
}

/* 分組競賽：全班的作答事件（rrTeam/{room}/{rid}），每台平板自己算三台組車 */
let teamUnsub = null;
function watchTeam(r) {
  teamUnsub?.();
  teamUnsub = net.on(`rrTeam/${room}/${r.rid}`, v => {
    r.team.raw = v || {};
    r.team.sim?.setRaw(r.team.raw);
    teamNews(r);
  }, e => toast(isPermissionError(e) ? '讀不到分組競賽資料：請老師確認 Firebase 規則已更新到 v13' : '分組競賽資料讀取失敗', 'bad'));
}
function teamSim(r = race) {
  const t = r?.team;
  if (!t || !scene?.raceLength) return null;
  if (!t.sim) {
    t.sim = new TeamRace(S.caps, scene.raceLength);
    t.sim.setGems([0, 1, 2].map(g => scene.world?.rift && riftFor(S, r.rid, 'team' + g) ? gemLayout(scene.raceLength) : null));   // 進異次元的組才有收集品
    t.sim.setRaw(t.raw);
  }
  return t.sim;
}
/* 組員剛答完題：車子噴火花或冒煙，左邊跳一行訊息（自己的作答已經在 choose 裡放過特效） */
function teamNews(r) {
  const sim = r.team.sim, g = r.team.g;
  if (!sim || g === null || r !== race) return;
  const now = (net.now() - r.goAt) / 1000;
  for (const e of sim.events[g]) {
    const id = e.x2 ? e.id.slice(0, -2) : e.id;   // 雙倍時間的作答換過 id
    if (e.kind || r.team.seen.has(id)) continue;   // 道具效果另外處理
    r.team.seen.add(id);
    if (e.uid === uid || now - e.t > 4) continue;
    const who = Number(pos[e.uid]?.seat) || '?';
    if (e.ok) { scene.lanes[g]?.fx?.correct(0); screenFx.feed(`<b>${who} 號</b> 答對！加速 ${Math.round(e.b)} 秒${e.x2 ? '（🎁×2）' : ''}`, true); sfx('sparkle'); }
    else { scene.lanes[g]?.fx?.wrong(true); screenFx.feed(`<b>${who} 號</b> 答錯，減速`, false); }
  }
  for (const u of sim.uses) {
    if (r.team.seen.has(u.id)) continue;
    r.team.seen.add(u.id);
    if (u.uid === uid || now - u.t > 4) continue;
    const I = ITEMS[u.it], who = Number(pos[u.uid]?.seat) || '?', aimed = I.aim !== 'self' && u.tg != null && u.tg !== u.g;   // 蟲洞的 tg 是當時的第一名，不是目標
    const to = aimed ? ` → <b style="color:${TEAMS[u.tg].colour}">${TEAMS[u.tg].name}</b>` : I.aim === 'others' ? ' → 其他兩隊' : '';
    if (u.g === g) screenFx.feed(`隊友 <b>${who} 號</b> 使用 ${I.icon} ${I.name}${to}`, true);
    else {
      screenFx.feed(`<b style="color:${TEAMS[u.g].colour}">${TEAMS[u.g].name}</b> ${who} 號使用 ${I.icon} ${I.name}${to}`, false);
      if ((aimed && u.tg === g) || I.aim === 'others') { screenFx.alert(`⚠ ${TEAMS[u.g].name}的${I.icon}${I.name}朝你們來了！`, 'warn'); sfx('item:throw'); }
    }
  }
}
/* ---------- 道具卡（分組競賽：每答對 3 題抽一張，最多拿 2 張） ---------- */
const HAND = HAND_MAX;
const itemsKey = rid => `cgcRailway.items.${room}.${rid}`;
function loadItems(rid) {
  try { const v = JSON.parse(localStorage.getItem(itemsKey(rid)) || 'null'); if (v && Array.isArray(v.hand)) return { got: Number(v.got) || 0, hand: v.hand.filter(k => ITEMS[k]).slice(0, HAND), lost: Array.isArray(v.lost) ? v.lost : [], lucky: !!v.lucky, rolling: [] }; } catch { /* 略過 */ }
  return { got: 0, hand: [], lost: [], lucky: false, rolling: [] };   // lost：已經處理過的老鷹（重新整理後不會再叼一次）；lucky：幸運草發動中
}
function saveItems() { try { localStorage.setItem(itemsKey(race.rid), JSON.stringify({ got: race.items.got, hand: race.items.hand, lost: race.items.lost, lucky: race.items.lucky })); } catch { /* 略過 */ } }
const teamClock = () => race?.lane?.clock ?? Math.max(0, (net.now() - (race?.goAt || 0)) / 1000);
function earnItems() {
  const it = race?.items, lane = race?.lane;
  if (!it || !lane) return;
  const want = Math.floor(lane.correct / ITEM_EVERY);
  if (it.got >= want) return;
  while (it.got < want) {
    it.got++;
    if (it.hand.length >= HAND) { toast('道具欄滿了！先用掉一張，下次才拿得到新的'); continue; }
    const list = teamEntries(net.now()), me = list.find(e => e.me);
    const card = drawItem(me?.rank ?? 2, list.length, Math.random, it.lucky);   // 幸運草：這張一定是幫自己隊的卡
    it.lucky = false;
    it.hand.push(card);
    rollSlot(it.hand.length - 1, card);
  }
  saveItems();
  drawItems();
}
/* 抽卡：道具欄像拉霸一樣轉一下才停 */
function rollSlot(i, card) {
  const it = race.items, keys = Object.keys(ITEMS);
  it.rolling[i] = true;
  sfx('item:roll');
  const b = $('itemBar').querySelectorAll('.rj-slot')[i];
  b.classList.add('rolling');
  let n = 0;
  const spin = setInterval(() => { b.querySelector('i').textContent = ITEMS[keys[n++ % keys.length]].icon; }, 70);
  setTimeout(() => {
    clearInterval(spin);
    it.rolling[i] = false;
    b.classList.remove('rolling');
    b.classList.add('got'); setTimeout(() => b.classList.remove('got'), 700);
    sfx('item:get');
    drawItems();
  }, 1100);
}
function drawItems() {
  const bar = $('itemBar'), it = race?.items, lane = race?.lane;
  const on = !!(it && lane && gs?.status === 'racing' && !race.ended && lane.finished === null);
  bar.classList.toggle('hidden', !on);
  if (!on) return;
  [...bar.querySelectorAll('.rj-slot')].forEach((b, i) => {
    if (it.rolling[i]) return;
    const k = it.hand[i], I = ITEMS[k];
    b.disabled = !I;
    put(b.querySelector('i'), I ? I.icon : ''); put(b.querySelector('small'), I ? I.name : '');
    const tip = I ? I.desc : ''; if (b.title !== tip) b.title = tip;
  });
  put(bar.querySelector('.need'), it.hand.length >= HAND ? '道具欄滿了' : `再答對 ${ITEM_EVERY - lane.correct % ITEM_EVERY} 題拿道具`);
}
function useItem(i) {
  const it = race?.items, lane = race?.lane, g = race?.team?.g;
  if (!it || !lane || g == null || it.rolling[i] || gs?.status !== 'racing' || lane.finished !== null) return;
  const card = it.hand[i], I = ITEMS[card];
  if (!I) return;
  let tg = pickTarget(card, g, teamEntries(net.now())), prey = null;
  if (card === 'eagle') {   // 老鷹：找別隊手上有卡的人，沒有人有卡就先不出動
    prey = pickHolder(g, teamEntries(net.now()), teamSim()?.holders(lane.clock) || []);
    if (!prey) { toast('別隊現在沒有人有道具卡，老鷹先不出動'); return; }
    tg = prey.g;
  }
  if (card === 'ink') {   // 墨魚汁：別隊每個人機會一樣，先決定是哪一隊；噴到誰由 rr-lane.js 的 inkVictim 算
    tg = pickHolder(g, teamEntries(net.now()), teamSim()?.players() || [])?.g ?? null;
    if (tg === null) { toast('別隊還沒有人作答，墨魚汁先不出動'); return; }
  }
  if ((I.aim === 'ahead' || I.aim === 'behind' || I.aim === 'random') && tg === null) { toast('現在沒有別的隊伍可以打'); return; }
  if (card === 'warp') tg = teamEntries(net.now())[0]?.g ?? null;   // 蟲洞：記下當時的第一名（自己是第一名只傳一半）
  it.hand.splice(i, 1);
  if (card === 'lucky') it.lucky = true;
  if (card === 'hint') { lane.trim(); drawQuiz(true); }   // 提示卡：只影響自己的題目
  saveItems(); drawItems();
  const key = 'i' + Date.now().toString(36), ev = { g, t: Math.round(lane.clock * 1000) / 1000, it: card };
  if (tg !== null) ev.tg = tg;
  if (prey) ev.tu = prey.uid;
  race.team.seen.add(uid + '/' + key);
  net.set(`rrTeam/${room}/${race.rid}/${uid}/${key}`, ev).catch(e => {
    console.warn('道具使用失敗', e);
    toast(isPermissionError(e) ? '道具傳不出去：請老師確認 Firebase 規則已更新到 v18' : '網路不穩，道具沒有放出去', 'bad');
    if (race?.items && race.items.hand.length < HAND) { if (card === 'lucky') race.items.lucky = false; race.items.hand.push(card); saveItems(); drawItems(); }
  });
  screenFx.itemCast({ ...I, id: card }, I.aim !== 'self' && tg !== null ? TEAMS[tg] : I.aim === 'others' ? { name: '其他兩隊', colour: '#ffe14d' } : null);
  progress?.bump('items');
  sfx(CAST_SFX[card] || 'item:throw');
}
$('itemBar').addEventListener('pointerdown', e => {
  const b = e.target.closest('.rj-slot');
  if (!b || b.disabled) return;
  e.preventDefault();
  useItem(Number(b.dataset.slot));
});
/* 道具打到人：依時間線放特效（重新整理後，已經過去的不再放）。字幕、音效、畫面都在 rr-itemshow.js 的 IMPACT */
const itemSeen = new Set();
/* 老鷹飛到我的畫面上：隨機叼走一張卡 */
function eagleGrab(v, fresh) {
  const it = race?.items;
  if (!it || it.lost.includes(v.id)) return;
  it.lost = [...it.lost, v.id].slice(-20);
  if (!it.hand.length || race.lane?.finished != null) { saveItems(); return; }
  const i = Math.floor(Math.random() * it.hand.length), slot = $('itemBar').querySelectorAll('.rj-slot')[i], at = slot.getBoundingClientRect();
  const [card] = it.hand.splice(i, 1);
  saveItems(); drawItems();
  if (!fresh) return;
  const I = ITEMS[card];
  screenFx.eagle(I.icon, at); screenFx.show.play('eagle');
  screenFx.alert(`🦅 老鷹叼走了你的${I.icon}${I.name}！`, 'bad');
  sfx('item:eagle'); setTimeout(() => sfx('item:snatch'), 850);
}
function itemImpacts() {
  const sim = race?.team && teamSim(), g = race?.team?.g;
  if (!sim || g == null) { itemStates(() => false); quizInk.sync([]); return; }
  const t = teamClock();
  for (let x = 0; x < 3; x++) for (const v of sim.visual[x]) {
    if (v.at > t) continue;
    const key = race.rid + x + v.kind + v.at + v.uid;
    if (itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (v.kind === 'eagle' && v.victim === uid) { eagleGrab(v, t - v.at < 1.5); continue; }
    if (t - v.at > 1.5) continue;
    const mine = x === g, byUs = v.from === g, I = ITEMS[v.it];
    if (v.kind === 'eagle') {
      const who = Number(pos[v.victim]?.seat) || '?';
      if (mine) { screenFx.feed(`🦅 老鷹叼走隊友 <b>${who} 號</b> 的一張道具卡`, false); sfx('item:eagle'); }
      else if (byUs) { screenFx.feed(`🦅 老鷹叼走 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> ${who} 號的一張道具卡！`, true); sfx('item:snatch'); }
    } else if (v.kind === 'ink') {   // 只噴到一個人；墨漬由下面的 quizInk 畫在他的題目區
      const who = Number(pos[v.victim]?.seat) || '?';
      if (v.victim === uid) { screenFx.alert('🦑 你的題目區被噴墨汁了！', 'bad'); sfx('item:ink'); if (v.back) screenFx.feed(`🪞 被 <b style="color:${TEAMS[v.from].colour}">${TEAMS[v.from].name}</b> 的反射鏡彈回來了！`, false); }
      else if (mine) screenFx.feed(`🦑 隊友 <b>${who} 號</b> 的題目被墨汁遮住了`, false);
      else if (byUs) screenFx.feed(`🦑 墨汁噴到 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> ${who} 號的題目區！`, true);
    } else if (v.kind === 'eaglemiss') { if (mine || byUs) screenFx.feed('🦅 老鷹撲了個空，沒有人有道具卡', mine); }
    else if (mine && v.kind === 'guard') { screenFx.flash('ok'); sfx('item:shield'); }
    else if (mine && v.kind === 'blocked') { screenFx.alert(`⭐ 無敵！${I.icon}${I.name}擋下來了`, 'ok'); screenFx.show.play('blocked'); sfx('item:blocked'); }
    else if (mine && v.kind === 'pop') { screenFx.alert(`🛡️ 護盾擋下了${I.icon}${I.name}！`, 'ok'); screenFx.show.play('pop'); sfx('item:pop'); }
    else if (mine && v.kind === 'reflect') { screenFx.alert(`🪞 反射！${I.icon}${I.name}彈回${TEAMS[v.from].name}了`, 'ok'); screenFx.show.play('reflect'); screenFx.flash('ok'); sfx('item:reflect'); }
    else if (mine && IMPACT[v.kind]) {   // 打到我們隊，或我們隊自己用的
      const C = IMPACT[v.kind];
      if (C.own && v.uid !== uid) continue;   // 提示卡、幸運草只影響用的人
      screenFx.impact(v.kind, v); screenFx.flash(C.bad ? 'bad' : 'ok');
      if (v.uid !== uid || C.bad || v.kind === 'steal') sfx(C.sfx);   // 自己按的，出手時已經放過音效
      if (C.shake) scene.lanes[g]?.fx?.shake(...C.shake);
      if (v.back) screenFx.feed(`🪞 被 <b style="color:${TEAMS[v.from].colour}">${TEAMS[v.from].name}</b> 的反射鏡彈回來了！`, false);
    }
    else if (!mine && byUs && v.kind === 'reflect') { screenFx.feed(`🪞 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> 用反射鏡把${I.icon}${I.name}彈回來了！`, false); screenFx.alert(`⚠ ${I.icon}${I.name}被反射回來了！`, 'warn'); sfx('item:reflect'); }
    else if (!mine && byUs && v.kind === 'banana') screenFx.feed(`🍌 香蕉皮落在 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> 前方 100 公尺`, true);
    else if (!mine && byUs && IMPACT[v.kind]?.bad) screenFx.feed(`🎯 ${I.icon}${I.name}${v.back ? '反射' : ''}命中 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b>！`, true);
    else if (!mine && byUs && (v.kind === 'blocked' || v.kind === 'pop')) screenFx.feed(`<b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> 擋下了你們的${I.icon}${I.name}`, false);
  }
  // 壓到黏液
  for (const s of sim.carts[g]?.slimes || []) {
    if (s.hit === null || s.hit > t) continue;
    const key = race.rid + 'slime' + g + s.at + s.d;
    if (itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (t - s.hit > 1) continue;
    if (s.ignored) { screenFx.alert(s.ignored === 'shield' ? '🛡️ 護盾擋住黏液！' : '⭐ 無敵！直接壓過黏液', 'ok'); sfx('item:blocked'); }
    else { screenFx.alert('🟢 黏液纏住車輪！-5 km/h', 'bad'); screenFx.show.play('splat'); sfx('item:splat'); scene.lanes[g]?.fx?.shake(.15, .4); }
  }
  // 壓到香蕉皮：自己隊打滑；別隊踩到我們丟的也通知
  for (let x = 0; x < 3; x++) for (const s of sim.carts[x]?.peels || []) {
    if (s.hit === null || s.hit > t || (x !== g && s.from !== g)) continue;
    const key = race.rid + 'peel' + x + s.at + s.d;
    if (itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (t - s.hit > 1) continue;
    if (x !== g) { if (!s.ignored) screenFx.feed(`🎯 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> 踩到你們的香蕉皮，打滑了！`, true); }
    else if (s.ignored) { screenFx.alert(s.ignored === 'shield' ? '🛡️ 護盾擋住香蕉皮！' : '⭐ 無敵！直接壓過香蕉皮', 'ok'); sfx('item:blocked'); }
    else { screenFx.impact('slip', {}); screenFx.flash('bad'); sfx(IMPACT.slip.sfx); scene.lanes[g]?.fx?.shake(...IMPACT.slip.shake); }
  }
  quizInk.sync(race.lane?.finished != null ? [] : sim.visual.flat().filter(v => v.kind === 'ink' && v.victim === uid && v.at <= t && t < v.until).map(v => ({ key: v.at + v.uid, left: v.until - t })));
  itemStates(kind => sim.visual[g].some(v => v.kind === kind && v.at <= t && t < v.until));
}
/* 持續中的狀態：無敵的彩光、詛咒的紫光、結冰、觸電、火箭 */
function itemStates(on) {
  screenFx.starred(on('star')); screenFx.cursed(on('curse'));
  screenFx.frozen(on('freeze')); screenFx.shocked(on('lightning')); screenFx.rocket(on('boost'));
  screenFx.doubled(on('double')); screenFx.mirrored(on('mirror'));
}

const gradeKey = rid => `cgcRailway.grade.${room}.${rid}`;
/* 題庫備妥才建立 QuizLane（重新整理時從上次回報的位置接著跑） */
function makeLane() {
  if (!race?.joined || race.lane || !units?.length) return;
  const lane = new RaceLane(units, S.seconds, S.caps, seat % 3, loadRecent());
  const r = race.resumeFrom;
  if (r) {
    if (!race.team) lane.distance = Math.min(Number(r.d) || 0, scene.raceLength - 1);
    lane.correct = Number(r.ok) || 0; lane.number = Number(r.n) || 0;
    const t = Math.max(0, (net.now() - race.goAt) / 1000);
    lane.clock = t; lane.until = t + 3; lane.driveSpeed = lane.speed = 60;
    race.logN = lane.number;
    try { const v = JSON.parse(localStorage.getItem(gradeKey(race.rid)) || 'null'); if ([1, 2, 3].includes(v?.[0])) [lane.grade, lane.ups, lane.downs] = v.map(Number); } catch { /* 略過 */ }   // 題目難度也接著
    if (r.fin != null) { lane.finished = Number(r.fin); lane.phase = 'finished'; lane.coastTime = 10; lane.speed = 0; race.finSent = true; }
  }
  if (!race.team && scene.world?.rift && riftFor(S, race.rid, uid)) setGems(lane, gemLayout(scene.raceLength));   // 異次元收集品
  race.lane = lane; race.simTime = lane.clock;
}

function endRace() {
  if (!race) return;

  race.ended = true;
  screenFx?.reset(); quizInk.sync([]);
  drawItems();
  if (race.joined && race.lane) sendPos(true);
}

/* ---------- 每一幀 ---------- */
let last = performance.now(), hudT = 0, rivalT = 0, helloT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (quality === 'auto' && scene?.pace?.skip(t - last)) return;   // 固定每秒 30 格時，早到的那一格不畫
  const realDt = Math.min(3, Math.max(0, (t - last) / 1000)), dt = Math.min(0.25, realDt);   // 對手位置用真實經過時間，卡頓時才不會越落越後
  last = t;
  if (!scene?.world) return;
  const now = net.now();
  const racing = gs?.status === 'racing' && race && !race.ended && worldReady();
  let since = racing ? (now - race.goAt) / 1000 : 0;
  scene.mode = racing || (race && race.ended && race.joined) ? 'race' : 'preview';
  const sky = skyFor(S.sky, S.seed, gs?.status === 'setup' ? '' : gs?.rid);   // 天色：每場不同，和大螢幕、同學一樣
  if (sky !== scene.skyName) scene.setSky(sky);
  // 這場有沒有異次元、進哪一個：每位學生各自抽（地圖代號＋比賽代號＋自己的 uid），和同學無關
  if (racing && scene.roundId !== race.rid && !race.roundPending) {
    race.roundPending = true;
    const r = race;
    scene.startRound(r.rid).then(() => {
      if (scene.roundId !== r.rid) return;
      if (r.team) [0, 1, 2].forEach(g => scene.setLaneRift(g, riftFor(S, r.rid, 'team' + g)));   // 分組：每組抽一個，全組一起進
      else scene.setAllRift(riftFor(S, r.rid, uid));
    })
      .catch(e => console.warn('異次元預備失敗', e)).finally(() => { r.roundPending = false; });
  }
  if (racing && race.joined) {
    makeLane();
    const lane = race.lane;
    if (lane && since > 0) {
      // 追上真正的時間（切出去再回來時一次補完；沒作答的題目算逾時）
      let budget = 3600;
      while (race.simTime + STEP <= since && budget-- > 0) {
        const before = lane.phase;
        lane.tick(STEP, race.team ? Infinity : scene.raceLength);   // 分組時個人不會「到終點」，由組車決定
        race.simTime += STEP;
        if (before !== 'finished' && lane.phase === 'finished') onFinish();
        if (before === 'question' && lane.phase === 'feedback' && lane.result?.choice === null) { logAnswer(lane); if (since - race.simTime < .5) fxWrong(true); }
      }
      if (!race.departed) { race.departed = true; play('depart'); }
    }
    // 組車到終點：全組一起完賽
    const tc = race.team && teamSim()?.carts[race.team.g];
    if (lane && tc && tc.finished !== null && lane.finished === null) {
      lane.finished = tc.finished; lane.phase = 'finished'; lane.revision++;
      onFinish();
    }
    if (now - race.lastSend > 1000) sendPos();
  }
  // 倒數
  const cd = $('countdown');
  if (racing && since < 0 && since > -6) { cd.classList.remove('hidden'); cd.querySelector('b').textContent = Math.ceil(-since); }
  else cd.classList.add('hidden');
  if (race?.team && worldReady()) teamSim()?.advance(racing ? Math.max(0, since) : race.team.endT ??= Math.max(0, (now - race.goAt) / 1000));
  updateLanes(realDt, now);
  hudT += dt;
  if (hudT > 0.1) { hudT = 0; drawHud(now); drawQuiz(); drawItems(); }
  if (race?.team) itemImpacts(); else { itemStates(() => false); quizInk.sync([]); }
  if (racing && race.joined && (showroom || picking())) endPicking();
  if (scene.mode === 'preview' && (helloT += dt) > 6) { helloT = 0; scene.lanes[ML()]?.actor?.play('gesture-positive', 1.8); }   // 等待時，自己的動物每隔幾秒打一次招呼
  if (!picking() || !showroom) scene.frame(dt, race && !race.spectator ? (race.lane?.clock ?? since) : since);   // 選角畫面蓋住賽道時，先不畫賽道
  watchRift(racing);
  watchSprint(racing);
  watchGhost(racing, since);
  watchPass(racing, now);
  sound.update(dt, ML(), racing && since > 0 && rideOn && !document.hidden);
  screenFx.update(dt, racing && race.lane && race.lane.finished === null ? myState().tier : 0);   // 分組時看組車的 JET
}

/* ---------- 答題手感 ---------- */
function fxCorrect(streak) {
  if (streak >= 10) progress?.give('streak10');
  const mine = scene.lanes[ML()];
  mine?.fx?.correct(streak);
  mine?.actor?.play('gesture-positive', 1.1);
  screenFx.correct(streak);
  sfx('sparkle');
  if (streak >= 2) sfx('combo', streak);
}
function fxWrong(timeout) {
  const mine = scene.lanes[ML()];
  mine?.fx?.wrong(timeout);
  mine?.actor?.play('gesture-negative', 1.3);
  screenFx.wrong();
  sfx(timeout ? 'timeout' : 'puff');
}
/* 最後衝刺：自己（分組時是自己那一組）跑到 85% 時提醒一次 */
function watchSprint(racing) {
  if (!racing || !race?.joined || race.sprintDone || !scene.raceLength) return;
  const me = myState(), L = scene.raceLength;
  if (me.finished || me.distance < L * .85) return;
  race.sprintDone = true;
  if (me.distance > L * .9) return;   // 重新整理後已經過了就不放
  screenFx.sprint(Math.round(L - me.distance));
  sfx('sprint');
}
/* 超車：剛剛還在前面的同學（組）被自己追過去，切一個兩秒的特寫（最多每 14 秒一次） */
const passed = { rid: null, gap: {}, last: 0 };
function watchPass(racing, now) {
  if (!racing || !race?.joined || !race.lane) return;
  if (passed.rid !== race.rid) Object.assign(passed, { rid: race.rid, gap: {}, last: now });
  const me = scene.lanes[ML()];
  if (!me || me.finished || me.riftTrack || now - race.goAt < 9000) { passed.gap = {}; return; }
  scene.lanes.forEach((o, i) => {
    if (o === me) return;
    const who = race.team ? i : rivals[i], g = o.present && !o.riftTrack && !o.finished ? o.quiz.distance - me.quiz.distance : null, old = passed.gap[i];
    passed.gap[i] = g === null ? null : { who, g };
    if (g === null || !old || old.who !== who || !(old.g > -1.5 && g <= -1.5) || now - passed.last < 14000) return;
    if (!scene.passShot(ML(), i)) return;
    passed.last = now; sfx('pass'); me.actor?.play('gesture-positive', 1.8); o.actor?.play('gesture-negative', 1.8);
    screenFx.wow('💨', `超越 ${race.team ? TEAMS[i].name : `${pos[who]?.seat ?? ''} 號`}！`);
  });
}
let confetti = null;
/* 穿過傳送門：白光＋標題卡＋呼嘯聲，異次元裡放環境音；快到巨型標誌物時放主題音效（恐龍吼叫、鏡頭震動） */
function watchRift(racing) {
  const lane = scene.lanes[ML()];
  const theme = racing && lane?.riftTrack ? lane.riftTheme : null;
  if (theme !== fxRift) {
    if (theme) { screenFx.enterRift(theme, GEM_INFO[theme]); sfx('whoosh'); race && (race.gemSeen = myGems()); if (race?.joined) progress?.visit(theme); }
    else if (racing) { screenFx.leaveRift(); sfx('whoosh'); }
    fxRift = theme;
  }
  if (!theme || !race || !scene.raceLength) return;
  // 收集品：吸到一個就叮一聲、右上角的數字跳一下
  const got = myGems();
  if (got > (race.gemSeen || 0)) { sfx('gem', got); screenFx.gems(GEM_INFO[theme], got); if (myGems(true) >= 40 && race.joined) progress?.give('gems'); }
  race.gemSeen = got;
  const p = (myState().distance / scene.raceLength - RIFT_ENTRY) / (RIFT_EXIT - RIFT_ENTRY);
  // 主題大事件（畫面在 rr-rift-play.js）：放音效與字卡
  const giant = lane.rift?.vessels?.giant?.ahead(lane) ?? null;   // 恐龍時代的地標雷龍：照牠站的地方，不照進度
  if (!race.eventDone && (giant === null ? p >= RIFT_EVENT_AT : giant < 300)) {
    race.eventDone = true;
    if (giant === null ? p < RIFT_EVENT_AT + .05 : giant > 40) {
      const [icon, text] = WOW[theme] || [];
      if (icon) screenFx.wow(icon, text);
      sfx('event:' + theme);
      if (theme === 'dino') lane.fx?.shake(.25, 2.5);
    }
  }
  if (race.landmarkDone) return;
  if (p < LANDMARK_AT[theme]) return;
  race.landmarkDone = true;
  if (p > LANDMARK_AT[theme] + .05) return;   // 重新整理後已經過了就不放
  if (theme === 'dino') { sfx('roar'); lane.fx?.shake(.3, 1.5); }
  else sfx('landmark:' + theme);
}

/* 獄炎魔龍登場（畫面在 rr-dragon.js）：自己那台車才放音效與字卡 */
dragonCue.fn = (lane, name) => {
  if (lane !== scene?.lanes?.[ML()]) return;
  sfx('dragon:' + name);
  if (name === 'roar') screenFx.wow('🐉', '獄炎魔龍出現了！');
  if (name === 'dive') screenFx.wow('🔥', '魔龍從後面追來了！');
};

/* 霸王龍追車（畫面在 rr-trex-chase.js） */
trexCue.fn = (lane, name) => {
  if (lane !== scene?.lanes?.[ML()]) return;
  sfx('trex:' + name);
  if (name === 'burst') screenFx.wow('🦖', '霸王龍從後面追來了！');
  if (name === 'give') screenFx.wow('💨', '甩掉霸王龍了！');
};

/* 大白鯊追車（畫面在 rr-shark-chase.js） */
sharkCue.fn = (lane, name) => {
  if (lane !== scene?.lanes?.[ML()]) return;
  sfx('shark:' + name);
  if (name === 'burst') screenFx.wow('🦈', '大白鯊從後面追來了！');
  if (name === 'give') screenFx.wow('💨', '甩掉大白鯊了！');
};

/* 伴飛翼龍張嘴叫（畫面在 rr-dinosaurs.js）：只放自己那台車旁邊的 */
pteroCue.fn = (lane, n) => { if (lane === scene?.lanes?.[ML()]) sfx('ptero', n); };

const WOW = { deepsea: ['🐋', '大鯨魚游過頭頂！'], dino: ['🦕', '雷龍低頭看你！'], sky: ['🎈', '熱氣球升上來了！'], candy: ['🍬', '下糖果雨了！'], space: ['☄️', '彗星劃過眼前！'] };
/* 這場吃到幾個收集品（分組時算全組的車）；jet：只算噴射中吃到的（徽章用） */
function myGems(jet = false) {
  const sim = race?.team && teamSim();
  const key = jet ? 'gemJet' : 'gems';
  if (sim && race.team.g !== null) return sim.state(race.team.g, race.lane?.clock ?? Math.max(0, (net.now() - race.goAt) / 1000))[key] || 0;
  return race?.lane?.[jet ? 'gemJet' : 'gemCount'] || 0;
}

/* 自己的車（中間車道）＋左右兩位同學 */
let rivals = { 0: null, 2: null };
const disp = new Map();   // uid → 平滑後的距離
function estimate(p, now) {
  const age = Math.min(3, Math.max(0, (now - (Number(p.t) || now)) / 1000));
  const d = Number(p.d) || 0, v = Number(p.v) || 0;
  return d + (p.fin != null && v < 1 ? 0 : v / 3.6 * age);
}
function racers(now) {
  if (!race) return [];
  const out = [];
  for (const [u, p] of Object.entries(pos)) {
    if (!p || p.rid !== race.rid || u === uid) continue;
    const est = estimate(p, now);
    out.push({ uid: u, seat: Number(p.seat), est, v: Number(p.v) || 0, fin: p.fin != null ? Number(p.fin) : null, tier: Number(p.tier) || 0, d: est, drv: driverOf(scene.manifest, p) });
  }
  return out;
}
function myState() {
  const lane = race?.lane, sim = race?.team && teamSim();
  if (sim && race.team.g !== null) {
    const st = sim.state(race.team.g, lane?.clock ?? Math.max(0, (net.now() - race.goAt) / 1000));
    return { distance: st.distance, speed: st.speed, tier: st.tier, finished: st.finished !== null, coast: st.coast, streak: lane?.streak || 0 };
  }
  if (!lane) return { distance: 0, speed: 0, tier: 0, finished: false, coast: 0, streak: 0 };
  return { distance: lane.distance + lane.coastDistance, speed: lane.speed, tier: lane.boostTier, finished: lane.finished !== null, coast: lane.coastTime, streak: lane.streak };
}
function updateLanes(dt, now) {
  if (race?.team) { teamLanes(dt, now); return; }
  const me = myState();
  scene.setLane(1, { present: true, distance: me.distance, speed: me.speed, tier: me.tier, finished: me.finished, coast: me.coast, streak: me.streak, still: false, tag: null });
  const list = racers(now);
  rivalT += dt;
  if (rivalT > 0.4) { rivalT = 0; pickRivals(list, me.distance); }
  const ranks = rankMap(list, me);
  for (const slot of [0, 2]) {
    const u = rivals[slot], r = u && list.find(x => x.uid === u);
    if (!r) { scene.setLane(slot, { present: false }); continue; }
    // 平滑：先依速度往前推，再慢慢靠向估計值
    let d = disp.get(u);
    d = d == null ? r.est : d + r.v / 3.6 * dt;
    d += (r.est - d) * Math.min(1, dt * 1.5);
    if (Math.abs(r.est - d) > 80) d = r.est;
    disp.set(u, d);
    scene.setLane(slot, { present: true, distance: d, speed: r.v, tier: r.tier, finished: r.fin != null, still: true, coast: 2, tag: { title: `${r.seat}號`, sub: ranks.get(u) ? `第 ${ranks.get(u)} 名` : '', colour: seatColour(r.seat) } });
  }
}
/* 分組競賽：三條車道就是三組 */
function teamEntries(now) {
  const sim = teamSim();
  if (!sim) return [];
  const t = race.lane?.clock ?? Math.max(0, (now - race.goAt) / 1000);
  return standings([0, 1, 2].filter(g => teamSize(g) > 0).map(g => {
    const st = sim.state(g, t);
    return { uid: 'team' + g, g, seat: g + 1, d: st.distance, fin: st.finished, st, me: g === race.team.g, label: TEAMS[g].name, colour: TEAMS[g].colour };
  }));
}
let teamDrvT = 0;
function teamLanes(dt, now) {
  const list = teamEntries(now), sim = teamSim();
  teamDrvT += dt;
  for (const g of [0, 1, 2]) {
    const e = list.find(x => x.g === g);
    if (!e) { scene.setLane(g, { present: false }); continue; }
    const mine = g === race.team.g;
    scene.setLane(g, { present: true, distance: e.st.distance, speed: e.st.speed, tier: e.st.tier, finished: e.fin !== null, coast: e.st.coast, still: false,
      streak: mine ? race.lane?.streak || 0 : 0, tag: mine ? null : { title: TEAMS[g].name, sub: `第 ${e.rank} 名`, colour: TEAMS[g].colour } });
    // 別組的駕駛：那組最近一位答對同學的動物
    if (!mine && teamDrvT > 0.5 && sim) {
      const last = sim.lastScorer(g, race.lane?.clock ?? 0), p = last && pos[last.uid];
      if (p) scene.setLaneDriver(g, driverOf(scene.manifest, p));
    }
  }
  if (teamDrvT > 0.5) teamDrvT = 0;
}
/* 左右車道各留一位：離自己最近的兩位同學；換人只在原本那位已經跑遠（畫面外）時才換 */
function pickRivals(list, myD) {
  const gap = r => Math.abs(r.est - myD);
  const want = list.slice().sort((a, b) => gap(a) - gap(b)).slice(0, 2).map(r => r.uid);
  for (const slot of [0, 2]) if (rivals[slot] && !list.some(r => r.uid === rivals[slot])) rivals[slot] = null;
  for (const u of want) {
    if (rivals[0] === u || rivals[2] === u) continue;
    const r = list.find(x => x.uid === u);
    let slot = [0, 2].find(s => !rivals[s]);
    if (slot === undefined) {
      // 原本那位已經離自己很遠（畫面外）才換，避免兩條車道一直換人
      slot = [0, 2].find(s => !want.includes(rivals[s]) && gap(list.find(x => x.uid === rivals[s])) > 120);
      if (slot === undefined) continue;
    }
    rivals[slot] = u; disp.delete(u);
  }
  // 同學中途換了動物也跟著換
  for (const slot of [0, 2]) { const r = rivals[slot] && list.find(x => x.uid === rivals[slot]); if (r) scene.setLaneDriver(slot, r.drv); }
}
function rankMap(list, me) {
  const entries = list.map(r => ({ uid: r.uid, seat: r.seat, d: r.est, fin: r.fin }));
  if (race?.joined) entries.push({ uid, seat, d: me.distance, fin: race.lane?.finished ?? null });
  const m = new Map();
  standings(entries).forEach(e => m.set(e.uid, e.rank));
  m.total = entries.length;
  return m;
}

/* ---------- 位置回報 ---------- */
let sendQ = Promise.resolve(), sendFailed = false;
let tierMax = 5;   // 規則還是舊版（JET 最多 3）時自動改報 3，位置才不會整筆被擋
function enqueueSend(data) {
  const path = `rrPos/${room}/${uid}`;
  const body = Object.assign({ seat, ready: builtKey || '', drv: scene?.manifest ? Math.max(0, scene.manifest.drivers.indexOf(myDriver)) : 0, t: net.TS }, data);
  const push = () => net.update(path, body.tier > tierMax ? { ...body, tier: tierMax } : body);
  sendQ = sendQ.then(push).catch(e => { if (!(isPermissionError(e) && body.tier > 3 && tierMax > 3)) throw e; tierMax = 3; return push(); }).then(() => { sendFailed = false; }).catch(e => {
    console.warn('位置回報失敗', e);
    if (!sendFailed) toast(isPermissionError(e) ? '無法把位置傳到大螢幕：請老師確認 Firebase 規則已更新到 v12' : '網路不穩，位置暫時傳不到大螢幕', 'bad');
    sendFailed = true;
  });
}
function sendPos(force) {
  if (!room || !seat) return;
  if (race) race.lastSend = net.now();
  const lane = race?.joined ? race.lane : null;
  if (!lane) { if (force || !race) enqueueSend({}); return; }
  const me = myState();
  enqueueSend({
    rid: race.rid, d: Math.round(Math.min(me.distance, scene.raceLength) * 10) / 10, v: Math.round(me.speed),
    tier: me.tier, ok: lane.correct, n: lane.number,
    fin: lane.finished != null ? Math.round(lane.finished * 1000) / 1000 : null
  });
}
function onFinish() {
  play('finish');
  if (net.now() - race.goAt < (race.lane.finished + 5) * 1000) {   // 剛剛衝線才放彩帶（重新整理時不放）
    confetti ??= new Confetti($('scene').parentElement);
    if (scene.finishShot(ML(), 'cheer')) sfx('slowmo');   // 慢動作重播衝線，之後鏡頭在車前拍慶祝的動物
    confetti.burst(1.4);
    sfx('fanfare'); sfx('crowd');
    if (rideOn) [0, 1, 2].forEach(i => firework(i - 1, 1.1 + i * 1.3));
  }
  sendPos(true);
  const fin = race.lane.finished;
  let msg = `抵達終點！用時 ${fin.toFixed(2)} 秒`;
  if (!race.team && race.ghost) {   // 和幽靈車（上一場的自己）比
    const diff = race.ghost.fin - fin;
    msg += diff > 0 ? `，比上一場快 ${diff.toFixed(1)} 秒！` : `，比上一場慢 ${(-diff).toFixed(1)} 秒`;
    if (diff > 0 && race.rec) progress?.give('ghost');
  }
  toast(msg, 'ok');
  finishBadges(fin);
}
/* 完賽時檢查的徽章（重新整理後才接上的那場不算「全對」與「超越自己」） */
function finishBadges(fin) {
  if (!progress || !race?.joined) return;
  if (race.finCounted) return;
  race.finCounted = true;
  if (net.now() - race.goAt > (fin + 30) * 1000) return;   // 很久以前就完賽的（重新整理）不再算
  progress.give('first');
  progress.bump('races');
  const lane = race.lane;
  if (!race.resumeFrom && lane.correct >= 8 && !(lane.wrongs > 0)) progress.give('perfect');
  // 第一名：比我早完賽的人（組）一個都沒有，而且至少兩人（兩組）參賽
  if (race.team) {
    const sim = teamSim(), mine = sim?.carts[race.team.g]?.finished;
    const rivals = [0, 1, 2].filter(g => g !== race.team.g && teamSize(g) > 0);
    if (sim && mine != null && rivals.length && rivals.every(g => sim.carts[g].finished === null || sim.carts[g].finished >= mine)) progress.give('win');
  } else {
    const others = Object.entries(pos).filter(([u, p]) => u !== uid && p?.rid === race.rid);
    if (others.length && !others.some(([, p]) => p.fin != null && Number(p.fin) < fin)) progress.give('win');
  }
}
/* ---------- 幽靈車：自己上一場（同長度賽道）的半透明礦車 ---------- */
function watchGhost(racing, since) {
  const lane = race?.lane, L = scene?.raceLength;
  if (!racing || !race.joined || race.team || !lane || !L) { scene?.setGhost(null); return; }
  if (race.ghost === undefined) {
    race.ghost = loadGhost(me, L);
    race.rec = race.resumeFrom ? null : [];   // 中途接上的那場不記（記不完整）
  }
  const t = lane.clock;
  if (lane.boostTier >= 3) progress?.give('jet3');
  if (race.rec && lane.finished === null && t >= 0) {
    const i = Math.floor(t / GHOST_STEP);
    while (race.rec.length <= i) race.rec.push(Math.round(lane.distance * 10) / 10);
  }
  if (race.rec && lane.finished !== null && !race.recSaved) {
    race.recSaved = true;
    race.rec.push(L);
    saveGhost(me, L, race.rec, lane.finished);
  }
  scene.setGhost(race.ghost && lane.finished === null && t > 0 ? ghostAt(race.ghost, t, L) : null);
}
/* ---------- 徽章 ---------- */
const badgeQueue = [];
function showBadge(b) {
  badgeQueue.push(b);
  if (badgeQueue.length === 1) nextBadge();
}
function nextBadge() {
  const b = badgeQueue[0], el = $('badgePop');
  if (!b) return;
  el.innerHTML = `<i>${b.icon}</i><div><small>獲得新徽章</small><b>${b.name}</b><em>${b.desc}</em></div>`;
  el.className = 'rj-badgepop'; void el.offsetWidth; el.className = 'rj-badgepop show';
  sfx('badge');
  setTimeout(() => { badgeQueue.shift(); el.className = 'rj-badgepop'; setTimeout(nextBadge, 400); }, 3200);
}
$('badgeBtn').addEventListener('click', () => {
  if (!progress) return;
  const n = Object.keys(progress.got).length;
  $('badgeCount').textContent = `${n} / ${BADGES.length}`;
  $('badgeGrid').innerHTML = badgeWall(progress);
  $('badgeView').classList.remove('hidden');
});
$('badgeClose').addEventListener('click', () => $('badgeView').classList.add('hidden'));
/* 這台平板出過的題目：下一場先出還沒出過的（每個單元每個難度記最近 80 題） */
const recentKey = () => `cgcRailway.recent.${room}.${seat}`;
function loadRecent() { try { return JSON.parse(localStorage.getItem(recentKey()) || '{}') || {}; } catch { return {}; } }
function rememberQuestion(topic, level, prompt) {
  if (!topic || !prompt) return;
  const all = loadRecent(), k = topic + '/' + level, list = (all[k] || []).filter(p => p !== prompt);
  list.push(prompt);
  all[k] = list.slice(-150);   // 題庫一級最多 160 題左右：記住最近 150 題，盡量不重複
  try { localStorage.setItem(recentKey(), JSON.stringify(all)); } catch { /* 略過 */ }
}

function logAnswer(lane) {
  const r = lane.result, q = lane.question;
  if (!r || !q || !race) return;
  const n = lane.number;
  if (n <= race.logN) return;
  race.logN = n;
  try { localStorage.setItem(gradeKey(race.rid), JSON.stringify([lane.grade, lane.ups, lane.downs])); } catch { /* 略過 */ }
  if (r.levelled) { screenFx.grade(r.levelled, LEVELS[lane.grade - 1]); sfx(r.levelled > 0 ? 'levelup' : 'leveldown'); }
  if (r.ok && r.bonus > 0 && race.team && race.team.g !== null && teamSim()) {   // 雙倍時間；加速太多又跑過半時打折
    const sim = teamSim(), x2 = sim.doubling(race.team.g, Math.round(lane.clock * 1000) / 1000) ? 2 : 1, { left, done } = sim.progress(race.team.g);
    const { secs, k } = trimBoost(r.bonus * x2, left, done);
    if (k < 1) r.bonus = secs / x2;   // 雙倍卡在每台機器重算時會再乘 2
    if (k < 1) lane.feedback = `答對！加速 +${secs.toFixed(1)} 秒${x2 > 1 ? ' 🎁×2' : ''}（加速滿 ${TRIM_LEFT} 秒，打 ${Math.round(k * 10)} 折）`;
    else if (x2 > 1) lane.feedback = '答對！加速 +' + r.bonus.toFixed(1) + ' 秒 🎁×2';
    if (k < 1 || x2 > 1) drawQuiz(true);
  }
  rememberQuestion(lane.topic, q.level, q.prompt);
  const rec = { s: seat, q: q.prompt, a: q.answer, c: r.choice, ok: !!r.ok, lv: lane.level, u: lane.unit || '', h: !!lane.hinted };
  net.set(`rrLog/${room}/${uid}/${race.rid}/${n}`, rec).catch(e => console.warn('作答紀錄失敗', e));
  if (race.team && race.team.g !== null) {
    race.team.seen.add(uid + '/' + n);
    const ev = { g: race.team.g, t: Math.round(lane.clock * 1000) / 1000, ok: !!r.ok, b: Math.round((r.bonus || 0) * 1000) / 1000 };
    net.set(`rrTeam/${room}/${race.rid}/${uid}/${n}`, ev).catch(e => { console.warn('分組作答失敗', e); toast(isPermissionError(e) ? '分組競賽傳不出去：請老師確認 Firebase 規則已更新到 v13' : '網路不穩，這題的加減速沒傳出去', 'bad'); });
  }
}

/* ---------- 題目區 ---------- */
let qRev = -1;
const answerBtns = [];
for (let i = 0; i < 6; i++) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'rj-ans'; b.dataset.i = i;
  $('qAnswers').appendChild(b); answerBtns.push(b);
}
$('qAnswers').addEventListener('pointerdown', e => {
  const b = e.target.closest('.rj-ans');
  if (!b || b.hidden) return;
  e.preventDefault();
  choose(Number(b.dataset.i));
});
$('hintBtn').addEventListener('click', () => { const lane = race?.lane; if (lane && lane.phase === 'question') { lane.hint(); if (lane.phase === 'feedback') { logAnswer(lane); fxWrong(true); } drawQuiz(true); } });
function choose(i) {
  const lane = race?.lane;
  if (!lane || lane.phase !== 'question' || gs?.status !== 'racing') return;
  const result = lane.settle(lane.options[i]);
  if (!result) return;
  play(result.ok ? 'correct' : 'wrong');
  if (result.ok) fxCorrect(lane.streak); else fxWrong(false);
  if (result.ok && race.items) earnItems();
  answerBtns[i].dataset.mark = result.ok ? 'correct' : 'wrong';
  logAnswer(lane);
  sendPos(true);
  drawQuiz(true);
}

function drawQuiz(force) {
  const lane = race?.joined && !race.ended ? race.lane : null;
  const showQuiz = !!lane && gs?.status === 'racing';
  $('quiz').classList.toggle('hidden', !showQuiz);
  $('waitBox').classList.toggle('hidden', showQuiz);
  if (!showQuiz) return;
  const remaining = Math.max(0, lane.until - lane.clock);
  put($('qClock'), lane.phase === 'question' ? Math.ceil(remaining) + ' 秒' : lane.phase === 'finished' ? '完賽' : '');
  $('qClock').classList.toggle('low', lane.phase === 'question' && remaining <= 5);
  if (!force && qRev === lane.revision) return;
  qRev = lane.revision;
  const asking = lane.phase === 'question', fb = lane.phase === 'feedback';
  $('quiz').dataset.phase = lane.phase + (fb ? (lane.result?.ok ? ' ok' : ' miss') : '');
  $('qUnit').textContent = lane.number ? [`第 ${lane.number} 題`, lane.unit].filter(Boolean).join(" · ") : '出發後第 8 秒出第一題';
  const lv = $('qLevel'), shown = asking ? lane.level : lane.grade;
  lv.classList.toggle('hidden', !lane.number);
  lv.dataset.lv = shown;
  lv.innerHTML = LEVELS[shown - 1] + (lane.grade < 3 && shown === lane.grade ? `<i>${'●'.repeat(lane.ups)}${'○'.repeat(LEVEL_UP - lane.ups)}</i>` : '');
  lv.title = '連對 3 題升一級，連錯 2 題降一級';
  $('hintBtn').classList.toggle('hidden', !asking);
  $('hintBtn').disabled = lane.hinted;
  if (asking) {
    $('qPrompt').innerHTML = mathHtml(lane.question.prompt, lane.unit);
    $('qNote').innerHTML = lane.hinted ? '提示：' + mathHtml(lane.question.hint, lane.unit) : lane.trimmed ? '💡 提示卡刪掉了錯誤選項' : '';
    answerBtns.forEach((b, j) => { b.hidden = j >= lane.options.length; b.textContent = b.hidden ? '' : lane.options[j]; delete b.dataset.mark; b.disabled = false; });
    $('qAnswers').style.setProperty('--n', lane.options.length);
  } else if (fb) {
    $('qPrompt').textContent = lane.feedback;
    $('qNote').innerHTML = mathHtml(lane.question.hint, lane.unit) + '　下一題即將進站。';
    answerBtns.forEach(b => { b.disabled = true; if (lane.result?.choice !== null && b.textContent == String(lane.result.choice)) b.dataset.mark = lane.result.ok ? 'correct' : 'wrong'; else if (b.textContent == String(lane.question.answer)) b.dataset.mark = 'answer'; });
  } else if (lane.phase === 'finished') {
    $('qPrompt').textContent = `抵達終點！用時 ${lane.finished.toFixed(2)} 秒`;
    $('qNote').textContent = `本場答對 ${lane.correct} 題，看大螢幕等全班完賽`;
    answerBtns.forEach(b => { b.hidden = true; });
  } else {
    $('qPrompt').textContent = '礦車出發中…準備作答！';
    $('qNote').textContent = '答得越快加速越久！連對 3 題難度升級，連錯 2 題降級';
    answerBtns.forEach(b => { b.hidden = true; });
  }
}

/* ---------- 狀態列（名次、差距、速度） ---------- */
function drawHud(now) {
  const lane = race?.joined ? race.lane : null;
  const list = racers(now);
  const me = myState();
  const showRace = !!race && gs?.status !== 'setup' && worldReady();
  $('rankChip').classList.toggle('hidden', !showRace || !race.joined);
  $('strip').classList.toggle('hidden', !showRace);
  put($('speedNo'), Math.round(me.speed));
  const cart = race?.team && race.team.g !== null ? teamSim()?.carts[race.team.g] : null, jl = cart || lane;   // 分組時看組車
  const tier = jl && jl.finished === null ? jl.boostTier || 0 : 0;
  const cursed = !!cart && jl.finished === null && jl.clock < jl.curseUntil, left = jl && jl.finished === null ? Math.max(0, (jl.ends.at(-1) ?? 0) - jl.clock) : 0;
  const jet = tier || (cursed && left > 0);   // 被詛咒時 JET 1 會變 0，秒數照樣在扣
  $('jetBadge').classList.toggle('hidden', !jet);
  $('jetBadge').classList.toggle('cursed', cursed);
  if (jet) { put($('jetLv'), tier); put($('jetSec'), Math.ceil(left)); if ($('jetBadge').dataset.tier !== String(tier)) $('jetBadge').dataset.tier = tier; }
  put($('raceTime'), lane ? (lane.finished ?? lane.clock).toFixed(1) : '0.0');
  if (!showRace) { putHtml($('gaps'), ''); return; }
  let ranked;
  if (race.team) ranked = teamEntries(now);
  else {
    const entries = list.map(r => ({ uid: r.uid, seat: r.seat, d: r.est, fin: r.fin }));
    if (race.joined) entries.push({ uid, seat, d: me.distance, fin: lane?.finished ?? null, me: true });
    ranked = standings(entries);
  }
  const mine = ranked.find(e => e.me);
  if (mine) {
    put($('rankNo'), mine.rank); put($('rankOf'), `/ ${ranked.length}`);
    const ahead = ranked[mine.rank - 2], behind = ranked[mine.rank];
    const g = (e, up) => e ? `<div class="${up ? 'up' : 'down'}"><i>${up ? '▲' : '▼'}</i><b style="color:${e.colour || seatColour(e.seat)}">${e.label || e.seat + '號'}</b> ${e.fin != null && up ? '已完賽' : Math.round(Math.abs(e.d - mine.d)) + ' m'}</div>` : '';
    putHtml($('gaps'), g(ahead, true) + g(behind, false));
  } else putHtml($('gaps'), '<div class="spec">觀賽中</div>');
  drawStrip(ranked);
}
const stripDots = new Map();
let stripWide = 0;
new ResizeObserver(e => { stripWide = e[0].contentRect.width; }).observe($('strip').querySelector('.track'));
function drawStrip(ranked) {
  const track = $('strip').querySelector('.track'), L = scene.raceLength || 1;
  const keep = new Set();
  for (const e of ranked) {
    keep.add(e.uid);
    let dot = stripDots.get(e.uid);
    if (!dot) { dot = document.createElement('span'); track.appendChild(dot); stripDots.set(e.uid, dot); }
    const cls = 'dot' + (e.me ? ' me' : '') + (e.fin != null ? ' fin' : '') + (e.label ? ' team' : ''), paint = e.colour || (e.me ? '' : seatColour(e.seat));
    if (dot.className !== cls) dot.className = cls;
    const x = Math.round(Math.max(0, Math.min(1, e.d / L || 0)) * stripWide * 2) / 2;
    if (dot._x !== x) { dot._x = x; dot.style.transform = `translateX(${x}px)`; }
    if (dot._paint !== paint) { dot._paint = paint; dot.style.background = paint; }
    put(dot, e.label ? e.label[0] : e.me ? '我' : e.seat);
  }
  for (const [u, dot] of stripDots) if (!keep.has(u)) { dot.remove(); stripDots.delete(u); }
}

/* ---------- 道具卡說明頁：老師選了分組競賽、比賽還沒開始時自動打開一次，之後從等待畫面的按鈕再看 ---------- */
let guideShown = false;
function watchGuide() {
  const ready = teamMode() && gs?.status !== 'racing';
  $('guideBtn').classList.toggle('hidden', !ready);
  if (!teamMode()) guideShown = false;
  else if (gs.status === 'racing') guideShown = true;
  if (!ready) { $('guideView').classList.add('hidden'); return; }
  const g = myTeam();
  $('guideTeam').textContent = g !== null ? `你是${TEAMS[g].name}` : '等老師分組';
  $('guideTeam').style.background = g !== null ? TEAMS[g].colour : '#9fb6d3';
  if (guideShown || !$('pickView').classList.contains('hidden')) return;   // 正在選動物：選完再打開
  guideShown = true;
  openGuide();
}
function openGuide() {
  if (!$('guideCards').childElementCount) $('guideCards').innerHTML = itemGuide();
  $('guideCards').scrollTop = 0;
  $('guideView').classList.remove('hidden');
}
$('guideBtn').addEventListener('click', openGuide);
$('guideClose').addEventListener('click', () => $('guideView').classList.add('hidden'));

/* 自己是哪一隊：畫面外框、賽道上方的隊旗、座號旁的大標籤、倒數時的大字 */
function showTeam() {
  const g = myTeam(), T = TEAMS[g], game = $('gameView');
  game.classList.toggle('teamed', !!T);
  for (const id of ['meTeam', 'teamFlag', 'cdTeam']) $(id).classList.toggle('hidden', !T);
  if (!T) return;
  game.style.setProperty('--team', T.colour); game.style.setProperty('--deep', T.deep);
  $('meTeam').textContent = T.name; $('cdTeam').textContent = `你是${T.name}！`;
  const n = teamSize(g), html = `${T.emoji} 你是<b>${T.name}</b><small>${n} 人</small>`;
  if ($('teamFlag').innerHTML !== html) $('teamFlag').innerHTML = html;
}

/* ---------- 等待／結果區 ---------- */
function render() {
  if (!S || !scene) return;
  watchGuide();
  const w = $('waitTitle'), t = $('waitText'), box = $('resultBox');
  let showResult = false;
  if (!worldReady()) { w.textContent = '正在鋪設賽道…'; t.textContent = '第一次載入要比較久，請稍候'; }
  else if (gs.status === 'racing' && race?.spectator) { w.textContent = '比賽進行中'; t.textContent = active ? '你比較晚加入，下一場再一起出發！' : '老師還沒有勾選你參加'; }
  else if (gs.status === 'racing') { w.textContent = '準備出發！'; t.textContent = ''; }
  else if (gs.status === 'finished' || (race && race.ended)) { w.textContent = '比賽結束'; t.textContent = '請看大螢幕的頒獎台'; showResult = !!race?.joined; }
  else if (!active) { w.textContent = '等老師勾選你參加'; t.textContent = '準備好了，請看大螢幕'; }
  else { w.textContent = '等老師開始比賽'; t.textContent = `${teamMode() ? (myTeam() !== null ? `分組競賽・你是${TEAMS[myTeam()].name}・` : '分組競賽・等老師分組・') : ''}${ROUTES[S.route].split('・')[0]} ${S.length} 公里・每題 ${S.seconds} 秒`; }
  showTeam();
  box.classList.toggle('hidden', !showResult);
  if (showResult) {
    const lane = race.lane, mine = pos[uid] || {};
    const list = standings(Object.entries(pos).filter(([, p]) => p && p.rid === race.rid).map(([u, p]) => ({ uid: u, seat: Number(p.seat), d: Number(p.d) || 0, fin: p.fin != null ? Number(p.fin) : null })));
    let me = list.find(e => e.uid === uid), of = list.length;
    if (race.team) { const tl = teamEntries(net.now()); me = tl.find(e => e.me); of = tl.length; }
    box.innerHTML = `<div><small>${race.team ? '組別名次' : '名次'}</small><b>${me ? me.rank : '-'}</b><small>/ ${of}</small></div>
      <div><small>用時</small><b>${lane?.finished != null ? lane.finished.toFixed(1) : '未完賽'}</b><small>${lane?.finished != null ? '秒' : ''}</small></div>
      <div><small>答對</small><b>${lane ? lane.correct : Number(mine.ok) || 0}</b><small>題</small></div>`;
  }
}
setInterval(() => {
  render();
  // 老師清除紀錄後，重新回報「賽道已就緒」
  if (builtKey && seat && pos[uid]?.ready !== builtKey && !(race?.joined && !race.ended)) enqueueSend({});
}, 1000);

/* ---------- 畫面設定 ---------- */
function applySide(swap) { document.body.classList.toggle('swap', swap); }
$('sideBtn').addEventListener('click', () => { const s = !document.body.classList.contains('swap'); applySide(s); try { localStorage.setItem('cgcRailway.side', s ? 'swap' : ''); } catch { /* 略過 */ } scene?.resize(); });
function updateCamBtn() { $('camBtn').textContent = scene?.cameraMode === 'chase' ? '🎥 近景' : '🎥 空拍'; }
$('camBtn').addEventListener('click', () => {
  if (!scene) return;
  scene.cameraMode = scene.cameraMode === 'chase' ? 'aerial' : 'chase';
  scene.setShot(ML(), null);
  try { localStorage.setItem('cgcRailway.cam', scene.cameraMode); } catch { /* 略過 */ }
  scene.snapCameras(); updateCamBtn();
});
/* ---------- 畫質（每台平板自己記） ---------- */
function updateQualBtn() { $('qualBtn').textContent = '⚙ 畫質 ' + QUALITY[quality]; }
/* 平板的繪圖晶片（只顯示在這台平板上，老師要查哪一款會卡時看得到） */
let chip = null;
function chipName() {
  if (chip === null) { const gl = scene.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); chip = (/^ANGLE \([^,]*, *([^,]*)/.exec(name)?.[1] || name).replace(/\s*(\(0x\w+\)|Direct3D.*|OpenGL.*|Vulkan.*)/g, '').slice(0, 40); }
  return chip ? '・' + chip : '';
}
function drawQual() {
  document.querySelectorAll('#qualPop [data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === quality));
  const fps = scene?.world ? Math.round(scene.fps) : 0;
  $('qualFps').textContent = fps ? `目前約 ${fps} FPS・解析度 ${Math.round(Math.min(devicePixelRatio || 1, scene.pixelRes) * 100)}%${quality === 'auto' ? `・自動第 ${scene.pace.level + 1} 級${scene.pace.half ? '（固定 30）' : ''}` : ''}${chipName()}` : '';
}
let qualTimer = 0;
$('qualBtn').addEventListener('click', e => {
  e.stopPropagation();
  const pop = $('qualPop'), open = pop.classList.toggle('hidden') === false;
  clearInterval(qualTimer);
  if (open) { drawQual(); qualTimer = setInterval(drawQual, 500); }
});
$('qualPop').addEventListener('click', e => {
  e.stopPropagation();
  const b = e.target.closest('[data-q]');
  if (!b) return;
  setQuality(b.dataset.q);
});
function setQuality(q) {
  quality = q;
  try { localStorage.setItem('cgcRailway.quality', quality); } catch { /* 略過 */ }
  scene?.setQuality(quality);
  if (screenFx && scene) screenFx.level = scene.fxLevel;
  updateQualBtn(); drawQual();
}
/* 礦車聲、環境聲的開關（答題和提示音效不受影響） */
$('rideToggle').checked = rideOn;
$('rideToggle').addEventListener('change', e => { rideOn = e.target.checked; try { localStorage.setItem('cgcRailway.ride', rideOn ? 'on' : 'off'); } catch { /* 略過 */ } });
/* 「高」畫質跑不動（連續好幾秒不到 28 FPS）：自動改回「自動」，免得整場都卡 */
function tooSlow() {
  if (quality !== 'high') return;
  setQuality('auto');
  toast('這台平板跑「高」畫質會卡，已改成「自動」');
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qualPop, #qualBtn')) { $('qualPop').classList.add('hidden'); clearInterval(qualTimer); } });

/* ---------- 選動物駕駛 ---------- */
function showDriver() {
  $('meImg').src = scene.manifest.models[myDriver]?.preview || '';
  $('meName').textContent = driverName(scene.manifest, myDriver) + '駕駛';
}
function buildPicker() {
  const grid = $('pickGrid');
  grid.innerHTML = scene.manifest.drivers.map(id => `<button type="button" class="rj-pick" data-drv="${id}"><img src="${scene.manifest.models[id].preview}" alt="" loading="lazy"><span>${esc(driverName(scene.manifest, id))}</span></button>`).join('');
  grid.addEventListener('click', e => { const b = e.target.closest('[data-drv]'); if (b) tryDriver(b.dataset.drv); });
}
/* 立體展示台（rr-showroom.js）：點一隻就先請牠上台，按「就選牠」才真的換。平板開不了第二個 3D 畫布時，退回點了就換 */
let showroom = null, trying = null;
const picking = () => !$('pickView').classList.contains('hidden');
function openPicker() {
  if (race?.joined && !race.ended && gs?.status === 'racing') { toast('比賽中不能換動物，下一場再換！'); return; }
  $('pickView').classList.remove('hidden');
  if (showroom === null) {
    try {
      showroom = new Showroom(scene.store, { lite: scene.quality === 'low' });
      showroom.attach($('pickStage'), text => { const el = $('pickSay'); el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); });
      showroom.onLand = () => sfx('sparkle');
    } catch (e) { console.warn('立體展示台無法使用', e); showroom = false; }
  }
  $('pickStage').classList.toggle('flat', !showroom);
  tryDriver(myDriver, true);
  document.querySelector('.rj-pick.on')?.scrollIntoView({ block: 'nearest' });
}
function tryDriver(id, first = false) {
  if (!showroom && !first) { pickDriver(id); return; }
  const again = trying === id && !first;
  trying = id;
  document.querySelectorAll('.rj-pick').forEach(b => b.classList.toggle('on', b.dataset.drv === id));
  $('pickName').textContent = driverName(scene.manifest, id);
  if (!showroom) return;
  if (!again && !first) sfx('whoosh');
  showroom.show(id, Math.max(0, VEHICLES.indexOf(scene.lanes?.[ML()]?.rig?.vehicle)));
  showroom.start();
}
function closePicker() { $('pickView').classList.add('hidden'); trying = null; if (showroom) showroom.stop(); }
/* 比賽要開始了：幫他選好台上那一隻，並把展示台佔用的記憶體還給賽道 */
function endPicking() {
  if (picking() && trying) pickDriver(trying);
  if (showroom) { showroom.dispose(); showroom = null; }
}
function pickDriver(id) {
  const same = id === myDriver;
  closePicker();
  progress.driver = id; progress.save();   // 選到原本那隻也記下來，下次就不用再選
  if (same) return;
  myDriver = id;
  try { localStorage.setItem('cgcRailway.driver', id); } catch { /* 略過 */ }
  showDriver();
  focused = null; applyFocus();
  sendPos(true);
}
$('meBtn').addEventListener('click', openPicker);
$('pickOk').addEventListener('click', () => trying && pickDriver(trying));
$('pickClose').addEventListener('click', closePicker);

function showCover(icon, title, text) { $('coverIcon').textContent = icon; $('coverTitle').textContent = title; $('coverText').textContent = text; $('coverView').classList.remove('hidden'); }

boot();
