/* 礦車競速（Classroom Game Center 版）— 教師大螢幕
   左：比賽設定　中：QR Code／3D 轉播（三格分割，跟拍前三名）／比賽成績／錯題檢討　右：已加入的學生（比賽中依名次排）
   狀態：setup（準備）→ racing（比賽中）→ finished（成績）→ 再按「開始比賽」就是下一場（同一張地圖或換地圖）。 */
import { connect, isPermissionError } from './rr-net.js?v=rr48';
import { ask, tell } from '../../ask.js?v=1';
import { liveTeacher } from '../../live/teacher.js?v=lv3';   // 筆跡同步、教師麥克風
import { musicSwitch } from '../../live/music.js?v=lv3';   // 大螢幕音樂開關
import { textBox } from '../../live/fit.js?v=lv3';
import { mathHtml } from './rr-math.js?v=rr48';
import { Ink } from './rr-ink.js?v=rr48';
import { RaceScene, driverForSeat, driverOf, mixForSeed } from './rr-scene.js?v=rr48';
import { TeamRace, gemLayout } from './rr-lane.js?v=rr48';
import { unlockAudio, playMusic, stopMusic, audioReady, sfx, musicRate, musicScene, musicNow, muteMusic, duckMusic } from './rr-audio.js?v=rr48';
import { firework } from './rr-ambience.js?v=rr48';
import { Soundscape } from './rr-soundscape.js?v=rr48';
import { dragonCue } from './rr-dragon.js?v=rr48';
import { trexCue } from './rr-trex-chase.js?v=rr48';
import { sharkCue } from './rr-shark-chase.js?v=rr48';
import { Confetti } from './rr-fx.js?v=rr48';
import { Podium } from './rr-podium.js?v=rr48';
import { ITEMS, ItemFx } from './rr-items.js?v=rr48';
import { ItemShow, HIT_WORD } from './rr-itemshow.js?v=rr48';
import { TEAMS, teamOf, MUSIC, MUSIC_VOLS, CAP_MAX } from './rr-common.js?v=rr48';
import { skyFor } from './rr-weather.js?v=rr48';
import { SKIES, SECONDS, LENGTHS, ELEVATIONS, ROUTES, STATIONS, RIFTS, DENSITIES, VIEWS, RESOLUTIONS, BIOMES, VOLUMES, VOL_LABEL, cleanMix, sanitize, loadBooks, RIFT_THEMES, STRAIGHT_MAX, riftFor, mapOf, mapKey, newSeed, esc, seatColour, standings, raceId, mmss } from './rr-common.js?v=rr48';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let token = params.get('t');

let net, uid, pass, room, joinToken, studentUrl, books;
let gs = null, draft = null, players = {}, active = {}, pos = {}, logs = {};
let view = 'live', showQR = true, hostOk = true, lastLobby = '';
let scene = null, builtKey = null, building = null, itemFx = null, itemShow = null;
let team = { rid: null, raw: {}, sim: null, unsub: null };   // 分組競賽：本場全班的作答事件與三台組車
const teamMode = () => sanitize(gs?.settings, books).mode === 'team';
window.addEventListener('pointerup', () => unlockAudio(), { capture: true });
const autoKey = () => `cgcRailway.seen.${room}`;

function fatal(msg) { const f = $('fatal'); f.textContent = msg; f.classList.remove('hidden'); }

/* ---------- 啟動 ---------- */
async function boot() {
  try {
    net = await connect('rr-host');
    if (net.mock) window.__rrHost = { get net() { return net; }, get scene() { return scene; }, get dir() { return dir; } };   // 本機測試用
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
    books = await loadBooks();

    gs = await net.get(`gameState/${room}`);
    if (!gs || gs.game !== 'railway') {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('cgcRailway.teacherDraft') || 'null'); } catch { /* 略過 */ }
      const s = sanitize(saved, books);
      if (!saved) s.seed = newSeed();
      gs = { game: 'railway', status: 'setup', settings: s, settingsVer: 1, rid: '', startAt: 0, updatedAt: net.TS };
      await net.set(`gameState/${room}`, gs);
    }
    draft = sanitize(gs.settings, books);
    try { $('autoInc').checked = localStorage.getItem('cgcRailway.autoInclude') !== '0'; } catch { $('autoInc').checked = true; }
    bindUI();
    renderForm();
    setupScene();
    net.on(`gameState/${room}`, v => { if (v) { gs = v; onState(); } }, e => fatal('讀取遊戲狀態失敗：' + (e?.message || e)));
    net.on(`playerAccess/${room}`, v => { players = v || {}; autoInclude(); syncLobby(); renderRoster(); if (ensureTeams()) changed(false); renderTeams(); });
    net.on(`activePlayers/${room}`, v => { active = v || {}; renderRoster(); });
    net.on(`rrPos/${room}`, v => { pos = v || {}; renderRoster(); checkAllFinished(); if (view === 'result') renderResult(); },
      e => fatal(isPermissionError(e) ? '讀不到學生的比賽位置：請到 Firebase 發布 firebase-rules-v12.json（含 rrPos、rrLog），否則轉播與名單不會動。' : '讀取比賽位置失敗：' + (e?.message || e)));
    net.on(`rrLog/${room}`, v => { logs = v || {}; if (view === 'wrong') renderWrong(); }, e => console.warn('讀取作答紀錄失敗', e));
    net.on(`hostPasses/${token}`, v => {
      hostOk = !!v && v.status === 'active' && Date.now() < v.expiresAt;
      if (!hostOk) fatal('教師控制連結已關閉或到期。');
      onState();
    });
    setInterval(tick, 500);
    makeQR();
    setQR(status() === 'setup');
    if (status() === 'finished') setView('result');
    onState();
  } catch (e) {
    fatal(isPermissionError(e) ? '沒有權限：請確認 Firebase 規則已更新為 v10，且連結仍有效。' : (e?.message || '無法開啟教師頁。'));
  }
}

/* ---------- 遊戲狀態 ---------- */
const status = () => gs?.status || 'setup';
const curRid = () => gs?.rid || '';

function onState() {
  const st = status();
  const chip = $('stateChip');
  chip.className = 'rh-chip ' + st;
  chip.textContent = { setup: '準備中', racing: '比賽中', finished: '比賽結束' }[st] || st;
  $('startBtn').classList.toggle('hidden', st === 'racing');
  $('startBtn').textContent = st === 'finished' ? '▶ 再比一場' : '▶ 開始比賽';
  document.querySelectorAll('[data-mode]').forEach(b => { b.disabled = st === 'racing'; });
  $('endBtn').classList.toggle('hidden', st !== 'racing');
  document.querySelectorAll('.rh-bar .rh-btn, .rh-rtools .rh-btn, #clearBtn').forEach(b => { if (!['fsBtn', 'panelsBtn'].includes(b.id)) b.disabled = !hostOk; });
  $('setForm').classList.toggle('locked', st === 'racing');
  document.querySelectorAll('#setForm select, #setForm input, #setForm button').forEach(el => { el.disabled = st === 'racing' || !hostOk || el.dataset.soon === '1'; });
  updateDraftNote();
  ensureWorld();
  if (st === 'racing' && scene) { scene.mode = 'race'; }
  else if (scene) { scene.mode = st === 'finished' ? 'race' : 'preview'; }
  renderRoster();
  renderTeams();
}

/* 分組競賽：跟著本場比賽代號讀作答事件 */
function watchTeam() {
  const rid = curRid(), want = rid && teamMode() ? rid : null;
  if (team.rid === want) return;
  team.unsub?.();
  team = { rid: want, raw: {}, sim: null, unsub: null };
  if (!want) return;
  team.unsub = net.on(`rrTeam/${room}/${want}`, v => { team.raw = v || {}; team.sim?.setRaw(team.raw); checkAllFinished(); if (view === 'result') renderResult(); },
    e => fatal(isPermissionError(e) ? '讀不到分組競賽資料：請到 Firebase 發布 firebase-rules-v13.json（多了 rrTeam）。' : '讀取分組資料失敗：' + (e?.message || e)));
}
function teamSim() {
  if (!team.rid || !scene?.raceLength) return null;
  if (!team.sim) {
    const s = sanitize(gs.settings, books);
    team.sim = new TeamRace(s.caps, scene.raceLength);
    team.sim.setGems([0, 1, 2].map(g => scene.world?.rift && riftFor(s, team.rid, 'team' + g) ? gemLayout(scene.raceLength) : null));   // 和平板同一套收集品
    team.sim.setRaw(team.raw);
  }
  const st = status(), t = gs?.startAt ? (st === 'racing' ? net.now() : Number(gs.endedAt) || net.now()) - Number(gs.startAt) : 0;
  team.sim.advance(Math.max(0, t / 1000));
  return team.sim;
}
const teamSize = g => playerList().filter(p => teamOf(sanitize(gs.settings, books), p.seat) === g).length;
/* 三組的名次（大螢幕、成績頁用） */
function teamEntries() {
  const sim = teamSim();
  if (!sim) return [];
  const t = Math.max(0, ((status() === 'racing' ? net.now() : Number(gs.endedAt) || net.now()) - Number(gs.startAt)) / 1000);
  return standings([0, 1, 2].filter(g => teamSize(g) > 0).map(g => { const st = sim.state(g, t); return { g, seat: g + 1, d: st.distance, fin: st.finished, st, v: st.speed, tier: st.tier }; }));
}

/* 背景音樂：比賽中播放，結束就淡出（瀏覽器規定要先點過畫面才能出聲） */
let musicRid = null, podiumUntil = 0, bgSwitch = null;
function syncMusic() {
  bgSwitch?.sync();
  const st = status(), s = sanitize(gs?.settings, books), on = bgSwitch?.on();
  if (st === 'racing' && (musicRid !== curRid() || (on && !musicNow())) && audioReady()) {
    musicRid = curRid(); podiumUntil = 0; mood.scene = 'race'; mood.since = 0;
    const track = playMusic(s.music === 'off' && on ? 'random' : s.music, s.musicVol, Object.keys(MUSIC));
    nowPlaying = track ? MUSIC[track] : '';
  } else if (st === 'finished' && musicRid && moodOn && view === 'result' && (!podiumUntil || performance.now() < podiumUntil)) {   // 頒獎：換成頒獎曲，45 秒後淡出
    if (!podiumUntil) { podiumUntil = performance.now() + 45000; musicRate(1); musicScene('podium'); }
  } else if (st !== 'racing' && musicRid) { musicRid = null; nowPlaying = ''; stopMusic(podiumUntil ? 3 : 1.2); }
}
/* 隨情境換音樂：看第一名（特寫時看那台車）現在在哪裡——異次元、被怪獸追、最後衝刺；每首至少播 6 秒 */
let moodOn = localStorage.getItem('cgcRailway.mood') !== 'off';
const mood = { scene: 'race', since: 0 };
function syncMood(lanes, leader) {
  if (!moodOn || !musicRid) return;
  const e = lanes[dir.lane ?? -1] || lanes.find(x => x && x.key === leader.key), lane = e && scene.lanes[e.lane], now = performance.now();
  const want = !lane ? 'race' : lane.riftTrack ? (lane.chased > .3 ? 'chase' : 'rift:' + (lane.riftTheme || 'space')) : dir.sprint && !dir.champ ? 'sprint' : 'race';
  if (want === mood.scene || now - mood.since < 6000) return;
  mood.scene = want; mood.since = now; musicScene(want);
}
let nowPlaying = '';

function tick() {
  watchTeam();
  syncMusic();
  document.querySelectorAll('.rh-awayt').forEach(el => { el.textContent = awayFor(el.dataset.away); });
  const st = status(), c = $('raceClock');
  if (st === 'racing') {
    const t = (net.now() - Number(gs.startAt)) / 1000;
    c.textContent = (t < 0 ? `${Math.ceil(-t)} 秒後出發` : `比賽時間 ${mmss(t * 1000)}`) + (nowPlaying && bgSwitch?.on() ? `　♪ ${nowPlaying}` : '');
  } else c.textContent = '';
  renderReady();
}

async function publish(extra = {}) {
  const s = sanitize(draft, books);
  try { localStorage.setItem('cgcRailway.teacherDraft', JSON.stringify(s)); } catch { /* 略過 */ }
  await net.update(`gameState/${room}`, Object.assign({ settings: s, settingsVer: (Number(gs.settingsVer) || 0) + 1, updatedAt: net.TS }, extra));
}

async function start() {
  const st = status();
  if (st === 'racing') return;
  if (!activeCount() && joinedCount()) await setAll(true);
  if (teamMode()) {
    ensureTeams();
    const empty = [0, 1, 2].filter(g => !teamSize(g));
    if (joinedCount() >= 3 && empty.length && !await ask(`${empty.map(g => TEAMS[g].name).join('、')}沒有人。確定開始？`)) return;
  }
  const ready = readyStats();
  if (!ready.total) { if (!await ask('還沒有學生參加，確定要開始嗎？（之後加入的學生要等下一場）')) return; }
  else if (ready.loading && !await ask(`還有 ${ready.loading} 台平板正在載入賽道。\n確定開始？（載入完成後會自動跟上，但會比別人晚出發）`)) return;
  if (status() === 'racing') return;
  await publish({ status: 'racing', rid: raceId(), startAt: net.now() + 6000, endedAt: null });
  setQR(false);
  setView('live');
}

let ending = false;
async function endRace(auto = false) {
  if (ending || status() !== 'racing') return;
  const rid = curRid();
  if (!auto && !await ask('確定結束這場比賽？\n還沒到終點的同學依目前跑的距離排名。')) return;
  if (ending || status() !== 'racing' || curRid() !== rid) return;   // 詢問期間比賽可能已經自動結束
  ending = true;
  try { await net.update(`gameState/${room}`, { status: 'finished', endedAt: net.TS, updatedAt: net.TS }); setView('result'); }
  finally { ending = false; }
}

/* 全部參賽者都到終點，等最後一位滑行完再自動結束 */
let allDoneTimer = 0;
function checkAllFinished() {
  if (status() !== 'racing') return;
  const list = teamMode() ? teamEntries() : raceEntries();
  const done = list.length > 0 && list.every(e => e.fin != null);
  if (done && !allDoneTimer) allDoneTimer = setTimeout(() => { allDoneTimer = 0; const l = raceEntries(); if (l.length && l.every(e => e.fin != null)) endRace(true); }, 6000);
  if (!done && allDoneTimer) { clearTimeout(allDoneTimer); allDoneTimer = 0; }
}

/* ---------- 左：設定 ---------- */
function opt(v, label, cur) { return `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`; }
const openSecs = new Set(['track']);
let mixRows = null;   // 自訂地形：四列 { biome, percent }（原始輸入，送出前才換算成合計 100）
function onOff(k, label, cur) { return `<div class="rh-f"><label>${label}</label><select data-k="${k}">${opt('on', '開啟', cur ? 'on' : 'off')}${opt('off', '關閉', cur ? 'on' : 'off')}</select></div>`; }
function sec(id, title, body) { return `<details class="rh-sec" data-sec="${id}"${openSecs.has(id) ? ' open' : ''}><summary>${title}</summary><div class="rh-secbody">${body}</div></details>`; }
function renderForm() {
  const d = draft, bk = books.find(b => b.id === d.book) || books[0];
  const units = bk.units.map(u => `<label class="rh-unit"><input type="checkbox" data-unit="${u.topic}"${d.units.includes(u.topic) ? ' checked' : ''}>${esc(u.label)}</label>`).join('');
  const custom = d.mix.length > 0;
  if (custom && !mixRows) mixRows = d.mix.map(r => ({ ...r }));
  const rows = (mixRows || []).concat(Array.from({ length: 4 }, () => ({ biome: '', percent: 0 }))).slice(0, 4);
  const shown = custom ? d.mix : mixForSeed(d.seed);
  const mixText = shown.map(r => `${BIOMES[r.biome]} ${Math.round(r.percent)}%`).join('・');
  const box = $('setForm'), top = box.scrollTop, act = document.activeElement, at = box.contains(act) && (act.type === 'checkbox' || act.tagName === 'SELECT') ? ['data-unit', 'data-theme', 'data-k'].find(k => act.hasAttribute(k)) : '', val = at && act.getAttribute(at), y = at && act.getBoundingClientRect().top;   // 重畫以後，剛點的那一格要停在原本的位置，老師才能接著勾旁邊的單元
  box.innerHTML = `
    <div class="rh-f"><label>冊別</label><select data-k="book">${books.map(b => opt(b.id, b.name, d.book)).join('')}</select></div>
    <div class="rh-f rh-col"><label>出題單元 <button type="button" class="rh-chipbtn" data-all="1">全選</button></label><div class="rh-units">${units}</div></div>
    <div class="rh-grid2">
      <div class="rh-f"><label>每題秒數</label><select data-k="seconds">${SECONDS.map(n => opt(n, n + ' 秒', d.seconds)).join('')}</select></div>
      <div class="rh-f"><label>班級人數</label><select data-k="classSize">${Array.from({ length: 56 }, (_, i) => i + 5).map(n => opt(n, n + ' 人', d.classSize)).join('')}</select></div>
      <div class="rh-f"><label>平板音效</label><select data-k="volume">${VOLUMES.map(n => opt(n, VOL_LABEL[n], d.volume)).join('')}</select></div>
      <div class="rh-f"><label>比賽模式</label><select data-k="mode">${opt('solo', '個人賽', d.mode)}${opt('team', '分組競賽（三組）', d.mode)}</select></div>
      <div class="rh-f"><label>大螢幕音樂</label><select data-k="music">${opt('off', '不播放', d.music)}${opt('random', '每場隨機', d.music)}${Object.entries(MUSIC).map(([k, v]) => opt(k, v, d.music)).join('')}</select></div>
      <div class="rh-f"><label>音樂音量</label><select data-k="musicVol">${MUSIC_VOLS.map(n => opt(n, Math.round(n * 100) + '%', d.musicVol)).join('')}</select></div>
    </div>
    ${sec('track', '賽道', `
      <div class="rh-f"><label>軌道模式</label><select data-k="route">${Object.entries(ROUTES).map(([k, v]) => opt(k, v, d.route)).join('')}</select></div>
      <div class="rh-grid2">
        <div class="rh-f"><label>競賽長度</label><select data-k="length">${LENGTHS.filter(n => d.route !== 'straight' || n <= STRAIGHT_MAX).map(n => opt(n, n + ' 公里', d.length)).join('')}</select></div>
        <div class="rh-f"><label>沿線車站</label><select data-k="stations">${STATIONS.map(n => opt(n, n + ' 座', d.stations)).join('')}</select></div>
        <div class="rh-f"><label>軌道起伏上限</label><select data-k="elevation">${ELEVATIONS.map(n => opt(n, n ? n + ' 公尺' : (d.route === 'loop' ? '僅跨線坡' : '平坦'), d.elevation)).join('')}</select></div>
        <div class="rh-f"><label>異次元機率</label><select data-k="rift">${RIFTS.map(n => opt(n, n ? n + '%' : '關閉', d.rift)).join('')}</select></div>
      </div>
      ${d.rift ? `<div class="rh-f rh-col"><label>異次元主題 <small class="rh-sub">每位學生各自抽，有沒有進、進哪個都和別人無關</small></label><div class="rh-units rh-themes">
        <label class="rh-unit"><input type="checkbox" data-theme="random"${d.themes.length ? '' : ' checked'}>隨機</label>
        ${Object.entries(RIFT_THEMES).map(([k, t]) => `<label class="rh-unit${t.ready ? '' : ' off'}"><input type="checkbox" data-theme="${k}"${t.ready ? '' : ' disabled data-soon="1"'}${d.themes.includes(k) ? ' checked' : ''}>${t.name}${t.ready ? '' : ' <small>製作中</small>'}</label>`).join('')}
      </div></div>` : ''}
      <small class="rh-hint">${d.route === 'straight' ? `直線賽道最長 ${STRAIGHT_MAX} 公里。` : '環形賽道超過 14 公里時，會多繞一段同樣的環線。'}</small>
      <div class="rh-f rh-map"><label>地圖</label><span>代號 <b>${esc(d.seed)}</b></span><button type="button" class="rh-btn small" data-newmap="1">🎲 換一張地圖</button></div>`)}
    ${sec('mix', '地形環境', `
      <div class="rh-seg small rh-mixmode"><button type="button" data-mixmode="random" class="${custom ? '' : 'on'}">隨地圖代號</button><button type="button" data-mixmode="custom" class="${custom ? 'on' : ''}">自訂比例</button></div>
      ${custom ? `<div class="rh-mixrows">${rows.map((r, i) => `<div class="rh-mixrow"><i style="background:${BIOME_DOT[r.biome] || '#26405f'}"></i><select data-mixb="${i}">${opt('', '—', r.biome)}${Object.entries(BIOMES).map(([k, v]) => opt(k, v, r.biome)).join('')}</select><input type="number" min="0" max="100" data-mixp="${i}" value="${r.biome ? r.percent : ''}" placeholder="%"><span>%</span></div>`).join('')}</div>
        <button type="button" class="rh-chipbtn" data-mixrand="1">↻ 隨機環境</button>` : ''}
      <div class="rh-f"><label>天色與天氣</label><select data-k="sky">${opt('auto', '每場隨機', d.sky)}${Object.entries(SKIES).map(([k, v]) => opt(k, v, d.sky)).join('')}</select></div>
      <small class="rh-hint">${custom ? '最多 4 種地形，比例會自動換算成合計 100%。' : '換地圖時隨機 2～4 種地形。'}<br>目前：${mixText}</small>`)}
    ${sec('view', '平板畫面', `
      <div class="rh-grid2">
        <div class="rh-f"><label>場景物件數</label><select data-k="density">${DENSITIES.map(n => opt(n, n.toLocaleString(), d.density)).join('')}</select></div>
        <div class="rh-f"><label>可視距離</label><select data-k="view">${VIEWS.map(n => opt(n, n + ' 公尺', d.view)).join('')}</select></div>
        <div class="rh-f"><label>渲染解析度</label><select data-k="res">${RESOLUTIONS.map(n => opt(n, n + '×', d.res)).join('')}</select></div>
        ${onOff('features', '橋隧與河谷', d.features)}
        ${onOff('skyline', '遠山與動態雲', d.skyline)}
        ${onOff('airshow', '雙翼飛機表演', d.airshow)}
      </div>
      <small class="rh-hint">平板跑不順就把物件數、可視距離、解析度調低。大螢幕至少用 2,000 物件、550 公尺。</small>`)}
    ${sec('jet', '噴射加速速度（km/h）', `
      <div class="rh-caps">${[0, 1, 2, 3, 4].map(i => `<label class="t${i + 1}">JET ${i + 1}<input type="number" min="61" max="${CAP_MAX}" data-cap="${i}" value="${d.caps[i]}"></label>`).join('')}</div>
      <small class="rh-hint">平常 60 km/h。答對時，剩餘秒數的 35～50%（隨機）接成加速時間；同時累積幾段就是 JET 幾，最高 JET 5。</small>`)}`;
  box.scrollTop = top; const el = at && [...box.querySelectorAll(`[${at}]`)].find(e => e.getAttribute(at) === val); if (el) { el.focus({ preventScroll: true }); box.scrollTop += el.getBoundingClientRect().top - y; }   // 上面的標題換行數變了也不會跳
  updateDraftNote();
}
const BIOME_DOT = { Forest: '#58816a', Hills: '#9eac71', Pastoral: '#d0b662', Desert: '#d4a879', Rural: '#a68162', Lakeside: '#6da7b4', Snow: '#c6dcdf', Volcano: '#897389' };
function onFormChange(e) {
  const t = e.target, k = t.dataset.k;
  if (k) {
    const num = ['seconds', 'length', 'elevation', 'classSize', 'volume', 'stations', 'rift', 'density', 'view', 'res', 'musicVol'];
    draft[k] = num.includes(k) ? Number(t.value) : ['features', 'skyline', 'airshow'].includes(k) ? t.value === 'on' : t.value;
    if (k === 'book') draft.units = [];
    if (draft.route === 'straight' && draft.length > STRAIGHT_MAX) draft.length = STRAIGHT_MAX;
  } else if (t.dataset.theme) {
    const th = t.dataset.theme;
    if (th === 'random') draft.themes = [];
    else draft.themes = t.checked ? [...new Set(draft.themes.concat(th))] : draft.themes.filter(x => x !== th);
    changed(true);
    return;
  } else if (t.dataset.unit) {
    const u = t.dataset.unit;
    draft.units = t.checked ? [...new Set(draft.units.concat(u))] : draft.units.filter(x => x !== u);
    if (!draft.units.length) { draft.units = [u]; t.checked = true; }
  } else if (t.dataset.mixb != null || t.dataset.mixp != null) {
    const rows = [0, 1, 2, 3].map(i => ({ biome: document.querySelector(`[data-mixb="${i}"]`).value, percent: Number(document.querySelector(`[data-mixp="${i}"]`).value) || 0 }));
    const i = Number(t.dataset.mixb ?? -1);
    if (i >= 0 && rows[i].biome && !rows[i].percent) rows[i].percent = 25;
    if (i >= 0 && rows.some((r, j) => j !== i && r.biome && r.biome === rows[i].biome)) { tell('每一列請選不同的地形。'); renderForm(); return; }
    mixRows = rows.filter(r => r.biome);
    const mix = cleanMix(mixRows);
    if (!mix.length) { tell('至少要有一種地形，比例大於 0。'); renderForm(); return; }
    draft.mix = mix;
    changed(true);
    return;
  } else if (t.dataset.cap != null) {
    const caps = [0, 1, 2, 3, 4].map(i => Number(document.querySelector(`[data-cap="${i}"]`).value));
    if (caps.every((x, i) => Number.isInteger(x) && x > (i ? caps[i - 1] : 60) && x <= CAP_MAX)) draft.caps = caps;
    else { tell(`五級速度要一級比一級快，介於 61 到 ${CAP_MAX} km/h。`); renderForm(); return; }
  }
  if (k === 'mode') { ensureTeams(true); renderTeams(); }
  changed(k === 'book' || k === 'route' || k === 'rift');
}
function onFormClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.all) draft.units = (books.find(x => x.id === draft.book) || books[0]).units.map(u => u.topic);
  else if (b.dataset.newmap) draft.seed = newSeed();
  else if (b.dataset.mixmode) {
    if (b.dataset.mixmode === 'custom') { if (!draft.mix.length) { draft.mix = mixForSeed(draft.seed).map(r => ({ biome: r.biome, percent: Math.round(r.percent) })); draft.mix = cleanMix(draft.mix); } mixRows = draft.mix.map(r => ({ ...r })); }
    else { draft.mix = []; mixRows = null; }
  } else if (b.dataset.mixrand) {
    draft.mix = cleanMix(mixForSeed(newSeed()).map(r => ({ biome: r.biome, percent: Math.round(r.percent) })));
    mixRows = draft.mix.map(r => ({ ...r }));
  } else return;
  changed(true);
}
async function changed(rerender) {
  draft = sanitize(draft, books);
  if (rerender) renderForm();
  syncLobby();
  if (status() !== 'racing' && hostOk) await publish();
  updateDraftNote();
}
function updateDraftNote() {
  if (!gs) return;
  $('draftNote').textContent = status() === 'racing' ? '比賽中不能改設定；結束後再調整。' : '設定會立刻同步到學生平板（換地圖時平板要重新載入）。';
}

/* ---------- 3D 轉播 ---------- */
async function setupScene() {
  scene = new RaceScene($('scene'), { views: [0, 1, 2], camera: 'chase', tagScale: 0.8 });
  sound = new Soundscape(scene, { level: .4, places: false });
  scene.onLand = (lane, power) => { if (dir.lane === lane.index) sound.land(power * .7); };
  scene.onError = e => fatal(e.message);
  itemFx = new ItemFx(scene); itemShow = new ItemShow($('scene').parentElement, $('scene'));
  scene.afterPlace = () => { const on = teamMode() && team.rid && team.t != null && scene.mode === 'race'; itemFx.update(on ? team.sim : null, team.t); };
  try { await scene.init(); scene.setResolution(1); } catch (e) { fatal('無法顯示 3D 畫面：' + (e?.message || e)); return; }
  ensureWorld();
  if (status() === 'finished') renderResult();   // 比完賽之後重新整理：3D 準備好了，把平面頒獎台換成 3D 的
  let last = performance.now();
  const frame = t => {
    requestAnimationFrame(frame);
    const realDt = Math.min(3, Math.max(0, (t - last) / 1000)), dt = Math.min(0.25, realDt); last = t;
    if (!scene.world || document.hidden) return;
    try { updateBroadcast(realDt); } catch (e) { console.error(e); }
    const since = status() !== 'setup' && gs?.startAt ? (net.now() - Number(gs.startAt)) / 1000 : 0;
    if (status() === 'racing' && scene.roundId !== curRid() && !roundPending) {
      roundPending = true;
      scene.startRound(curRid()).catch(e => console.warn('異次元預備失敗', e)).finally(() => { roundPending = false; });
    }
    if (status() === 'setup' && scene.roundId) scene.endRound();
    if (gs) { const s = draft || gs.settings, sky = skyFor(s.sky, s.seed, status() === 'setup' ? '' : curRid()); if (sky !== scene.skyName) scene.setSky(sky); }   // 天色：每場不同，全班的平板都一樣
    const shown = view === 'live' && !(showQR && qrSize === 'huge');
    if (shown) { scene.frame(dt, since); itemShow.update(dt); }
    sound.update(dt, shown ? dir.lane : null, status() === 'racing' && since > 0);
  };
  requestAnimationFrame(frame);
}
let roundPending = false, sound = null;
/* 魔龍、霸王龍、大白鯊追車：第一名或特寫的那台車才放音效（小聲一點，音樂讓開） */
for (const [cue, kind, loud] of [[dragonCue, 'dragon', ['roar']], [trexCue, 'trex', ['burst']], [sharkCue, 'shark', ['burst']]]) cue.fn = (lane, name) => {
  if (view !== 'live' || lane !== scene?.lanes[dir.lane ?? heroLane]) return;
  sfx(kind + ':' + name);
  if (loud.includes(name)) duckMusic(.5, 2);
};
let heroLane = -1;   // 第一名在哪一格
async function ensureWorld() {
  if (!scene?.renderer || !gs) return;
  const s = sanitize(gs.settings, books), key = mapKey(mapOf(s));
  if (key === builtKey || key === building) return;
  building = key;
  $('loading').classList.remove('hidden');
  const m = scene.manifest;
  try {
    const ok = await scene.build(mapOf(s), [driverForSeat(m, 1), driverForSeat(m, 2), driverForSeat(m, 3)], (p, text) => { $('loadBar').style.width = Math.max(3, p * 100) + '%'; $('loadText').textContent = text; },
      { density: Math.max(s.density, 2000), view: Math.max(s.view, 550) });
    if (!ok || building !== key) return;
    builtKey = key; building = null; slots = [null, null, null];
    $('loading').classList.add('hidden');
    onState();
  } catch (e) { building = null; $('loadText').textContent = '載入失敗：' + (e?.message || e); }
}

/* 參賽者（本場）＋估計目前距離 */
function raceEntries() {
  const rid = curRid(), now = net.now(), out = [];
  if (!rid) return out;
  for (const [u, p] of Object.entries(pos)) {
    if (!p || p.rid !== rid) continue;
    const age = Math.min(3, Math.max(0, (now - (Number(p.t) || now)) / 1000));
    const v = Number(p.v) || 0, d = Number(p.d) || 0;
    const fin = p.fin != null ? Number(p.fin) : null;
    out.push({ uid: u, drv: driverOf(scene.manifest, p), seat: Number(p.seat), d: d + (status() === 'racing' ? v / 3.6 * age : 0), v, tier: Number(p.tier) || 0, ok: Number(p.ok) || 0, n: Number(p.n) || 0, fin, raw: d });
  }
  return standings(out);
}

/* 三條車道跟拍前三名：已經在畫面上的人留在原車道，只有掉出前三名的那一道換人 */
let slots = [null, null, null];
const riftSettings = { src: null, s: null };
const disp = new Map();
let stripT = 0;
function updateBroadcast(dt) {
  if (!scene.world) return;
  if (teamMode() && team.rid) { teamBroadcast(); return; }
  const st = status(), racing = st === 'racing' || st === 'finished';
  const list = racing ? raceEntries() : [];
  const top = list.slice(0, 3).map(e => e.uid);
  slots = slots.map(u => (u && top.includes(u) ? u : null));
  for (const u of top) {
    if (slots.includes(u)) continue;
    const i = slots.indexOf(null);
    if (i < 0) break;
    slots[i] = u; disp.delete(u);
  }
  slots.forEach((u, i) => { const e = u && list.find(x => x.uid === u); if (e) scene.setLaneDriver(i, e.drv); });
  // 每條車道跟著那位學生自己抽到的異次元（和平板用同一套算法，結果一樣）
  if (st === 'racing' && scene.roundId === curRid()) {
    if (riftSettings.src !== gs.settings) { riftSettings.src = gs.settings; riftSettings.s = sanitize(gs.settings, books); }
    slots.forEach((u, i) => scene.setLaneRift(i, u ? riftFor(riftSettings.s, curRid(), u) : null));
  }
  const tags = [];
  for (let i = 0; i < 3; i++) {
    const e = slots[i] && list.find(x => x.uid === slots[i]);
    if (!e) { scene.setLane(i, { present: !racing, distance: 0, speed: 0, tier: 0, finished: false, tag: null }); tags.push(null); continue; }
    let d = disp.get(e.uid);
    d = d == null ? e.d : d + e.v / 3.6 * dt;
    d += (e.d - d) * Math.min(1, dt * 1.5);
    if (Math.abs(e.d - d) > 80) d = e.d;
    disp.set(e.uid, d);
    scene.setLane(i, { present: true, distance: d, speed: e.v, tier: e.tier, finished: e.fin != null, still: true, coast: 4, tag: e.fin != null ? null : { title: `${e.seat}號`, sub: `第 ${e.rank} 名`, colour: seatColour(e.seat) } });   // 完賽後鏡頭在車前，名牌會擋到上方的名次列
    tags.push(e);
  }
  drawViewTags(tags);
  direct(tags.map((e, i) => e && { lane: i, key: e.uid, label: `${e.seat} 號`, colour: seatColour(e.seat), rank: e.rank, d: e.d, fin: e.fin }), list[0] && { key: list[0].uid, label: `${list[0].seat} 號`, d: list[0].d, fin: list[0].fin });
  // 倒數
  const cd = $('countdown');
  if (st === 'racing') {
    const t = (net.now() - Number(gs.startAt)) / 1000;
    if (t < 0 && t > -7) { cd.classList.remove('hidden'); cd.querySelector('b').textContent = Math.ceil(-t); } else cd.classList.add('hidden');
  } else cd.classList.add('hidden');
  stripT += dt;
  if (stripT > 0.25) { stripT = 0; drawStrip(list); drawLiveHint(list); }
}
/* ---------- 自動導播 ----------
   換第一名：切到新第一名的側面特寫；有人衝線奪冠：特寫他到終點轉過來的鏡頭＋彩帶；
   第一名跑到 85%：「最後衝刺」橫幅、音樂加快。特寫幾秒後回到三格。 */
let dirOn = localStorage.getItem('cgcRailway.director') !== 'off';
const dir = { rid: null, leader: null, leaderAt: 0, sprint: false, champ: false, lane: null, key: null, until: 0, next: 0 };
let confetti = null;
function closeup(lane, key, shot, secs, html) {
  const now = performance.now();
  if (dir.lane !== null && dir.lane !== lane) scene.setShot(dir.lane, null);
  dir.lane = lane; dir.key = key; dir.until = now + secs * 1000;
  scene.setShot(lane, shot);
  scene.setViews([lane]);
  const cap = $('dirCap');
  cap.innerHTML = html;
  cap.className = 'rh-dircap'; void cap.offsetWidth; cap.className = 'rh-dircap show';
}
function endCloseup() {
  if (dir.lane === null) return;
  scene.setShot(dir.lane, null);
  dir.lane = null; dir.key = null;
  scene.setViews([0, 1, 2]);
  $('dirCap').className = 'rh-dircap';
  lastTags = '';
}
function banner(html) {
  const b = $('dirBanner');
  b.innerHTML = html;
  b.className = 'rh-dirbanner'; void b.offsetWidth; b.className = 'rh-dirbanner show';
}
/* lanes：三格各是誰 { lane, key, label, colour, rank, d, fin }；leader：全場第一名（不一定在畫面上，個人賽時一定是） */
function direct(lanes, leader) {
  const st = status(), now = performance.now(), rid = curRid();
  if (dir.rid !== rid) { Object.assign(dir, { rid, leader: null, sprint: false, champ: false, next: 0, leaderShown: true }); musicRate(1); }
  if (st !== 'racing' || !leader) { endCloseup(); return; }
  const t = (net.now() - Number(gs.startAt)) / 1000, L = scene.raceLength || 1;
  // 特寫中：時間到、那一格換人、進了異次元就收
  if (dir.lane !== null) {
    const e = lanes[dir.lane];
    if (now > dir.until || !e || e.key !== dir.key || !dirOn) endCloseup();
  }
  const name = e => `<b style="color:${e.colour}">${e.label}</b>`;
  // 奪冠：第一位衝線的人
  const champ = lanes.find(e => e && e.fin != null && e.rank === 1);
  if (champ && !dir.champ) {
    dir.champ = true;
    confetti ??= new Confetti($('scene').parentElement);
    confetti.burst(2);
    sfx('fanfare'); sfx('crowd'); duckMusic(.4, 4);
    [0, 1, 2, 3].forEach(i => firework((i % 2 ? .7 : -.7), 1 + i * 1.1));
    if (dirOn) { closeup(champ.lane, champ.key, 'cheer', 11, `🏆 ${name(champ)} 衝線奪冠！`); if (scene.finishShot(champ.lane, 'cheer')) sfx('slowmo'); }
    else banner(`🏆 ${name(champ)} 衝線奪冠！`);
    dir.next = now + 12000;
  }
  // 最後衝刺
  if (!dir.sprint && leader.fin == null && leader.d >= L * .85) {
    dir.sprint = true;
    banner(`🏁 最後衝刺！<small>${leader.label} 離終點 ${Math.max(0, Math.round(L - leader.d))} 公尺</small>`);
    sfx('sprint');
    if (!moodOn) musicRate(1.08);
  }
  // 換第一名（開賽 12 秒後、兩次特寫至少隔 10 秒；第一名要在新位置待 1.5 秒以上，避免來回交換一直切）
  if (leader.key !== dir.leader) { dir.leaderShown = dir.leader === null || t < 10; dir.leader = leader.key; dir.leaderAt = now; }   // 開賽頭 10 秒大家擠在一起，換來換去不算「搶下」
  const top = lanes.find(e => e && e.key === leader.key);
  heroLane = top ? top.lane : -1;
  if (dirOn && top && !dir.leaderShown && now - dir.leaderAt > 1500 && t > 12 && now > dir.next && dir.lane === null && leader.fin == null && !scene.lanes[top.lane]?.riftTrack) {
    dir.leaderShown = true;
    closeup(top.lane, top.key, 'side', 4.5, `🔥 ${name(top)} 搶下第一！`);
    dir.next = now + 10000;
  }
  $('viewTags').classList.toggle('closeup', dir.lane !== null);
  syncMood(lanes, leader);
}

/* 分組競賽：三格畫面固定是黃、藍、紅隊 */
let teamDrvT = 0;
function teamBroadcast() {
  const st = status(), list = teamEntries(), sim = team.sim;
  if (st === 'racing' && scene.roundId === curRid()) {
    if (riftSettings.src !== gs.settings) { riftSettings.src = gs.settings; riftSettings.s = sanitize(gs.settings, books); }
    [0, 1, 2].forEach(g => scene.setLaneRift(g, riftFor(riftSettings.s, curRid(), 'team' + g)));
  }
  const t = team.t = Math.max(0, ((st === 'racing' ? net.now() : Number(gs.endedAt) || net.now()) - Number(gs.startAt)) / 1000);
  if (sim && st === 'racing') hostItems(sim, t);
  const now = performance.now(), swapDrv = now - teamDrvT > 600;
  if (swapDrv) teamDrvT = now;
  const tags = [];
  for (let g = 0; g < 3; g++) {
    const e = list.find(x => x.g === g);
    if (!e) { scene.setLane(g, { present: false }); tags.push(null); continue; }
    const last = sim?.lastScorer(g, t);
    if (swapDrv && last && pos[last.uid]) scene.setLaneDriver(g, driverOf(scene.manifest, pos[last.uid]));
    scene.setLane(g, { present: true, distance: e.st.distance, speed: e.st.speed, tier: e.st.tier, finished: e.fin != null, coast: e.st.coast, still: false,
      tag: e.fin != null ? null : { title: TEAMS[g].name, sub: `第 ${e.rank} 名`, colour: TEAMS[g].colour } });
    tags.push({ ...e, last: last && t - last.t < 4 ? Number(pos[last.uid]?.seat) || null : null });
  }
  drawTeamTags(tags);
  direct(tags.map((e, i) => e && { lane: i, key: 'team' + e.g, label: TEAMS[e.g].name, colour: TEAMS[e.g].colour, rank: e.rank, d: e.d, fin: e.fin }), list[0] && { key: 'team' + list[0].g, label: TEAMS[list[0].g].name, d: list[0].d, fin: list[0].fin });
  const cd = $('countdown');
  if (st === 'racing') {
    const c = (net.now() - Number(gs.startAt)) / 1000;
    if (c < 0 && c > -7) { cd.classList.remove('hidden'); cd.querySelector('b').textContent = Math.ceil(-c); } else cd.classList.add('hidden');
  } else cd.classList.add('hidden');
  stripT += 1 / 60;
  if (stripT > 0.25) { stripT = 0; drawStrip(list.map(e => ({ uid: 'team' + e.g, seat: e.g + 1, d: e.d, fin: e.fin, rank: e.rank, label: TEAMS[e.g].name[0], colour: TEAMS[e.g].colour }))); drawLiveHint(list); }
}
/* 道具：誰放了什麼（出現在放的那一組畫面底部）、打中誰（被打的那一組畫面中間跳字），大螢幕也放音效 */
const itemSeen = new Set();
/* 第 i 條車道現在在畫面的哪一格（導播特寫時只有一格） */
function rectFor(i) { const k = scene.views.findIndex(v => v.index === i); return k < 0 ? null : scene.viewRects()[k]; }
function itemPop(g, html, cls, life) {
  const r = rectFor(g);
  if (!r) return;
  const d = document.createElement('div');
  d.className = 'rh-itempop ' + cls; d.innerHTML = html;
  d.style.left = (r.x + r.width / 2) + 'px';
  $('itemPops').appendChild(d);
  setTimeout(() => d.remove(), life);
}
function hostItems(sim, t) {
  for (const u of sim.uses) {
    if (u.t > t || itemSeen.has(u.id)) continue;
    itemSeen.add(u.id);
    if (t - u.t > 2) continue;
    const I = ITEMS[u.it], who = Number(pos[u.uid]?.seat) || '?';
    const to = I.aim !== 'self' && u.tg != null && u.tg !== u.g ? ` → <b style="color:${TEAMS[u.tg].colour}">${TEAMS[u.tg].name}</b>` : I.aim === 'others' ? ' → 其他兩隊' : '';   // 蟲洞的 tg 是當時的第一名
    itemPop(u.g, `<i>${I.icon}</i><span>${who} 號 ${I.name}${to}</span>`, 'use', 3200);
    if (I.aim !== 'self') sfx('item:throw');
  }
  for (let g = 0; g < 3; g++) for (const v of sim.visual[g]) {
    const key = g + v.kind + v.at + v.uid;
    if (v.at > t || itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (t - v.at > 1.5 || !HIT_WORD[v.kind]) continue;
    if (v.kind === 'guard' && sim.visual[g].some(x => x.kind === 'pop' && x.at === v.at)) continue;   // 已經會跳「護盾擋下」
    let [icon, word, snd] = HIT_WORD[v.kind];
    if (v.kind === 'eagle') word = `${Number(pos[v.victim]?.seat) || '?'} 號的卡被叼走！`;
    if (v.kind === 'ink') word = `${Number(pos[v.victim]?.seat) || '?'} 號被噴墨汁！`;
    if (v.kind === 'warp') word = `傳送 ${Math.round(v.m)} 公尺！`;
    if (v.back) word = '反射回來！' + word;
    itemPop(g, `<i>${icon}</i><b>${word}</b>`, 'hit ' + v.kind, 1800);
    const rect = rectFor(g);
    if (rect) itemShow.play(v.kind, { rect, v });
    if (snd) sfx(snd);
  }
  for (let g = 0; g < 3; g++) for (const s of sim.carts[g]?.slimes || []) {   // 壓到黏液
    const key = 'slime' + g + s.at + s.d;
    if (s.hit === null || s.hit > t || itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (t - s.hit > 1) continue;
    itemPop(g, s.ignored ? `<i>${s.ignored === 'shield' ? '🛡️' : '⭐'}</i><b>壓過去！</b>` : '<i>🟢</i><b>黏住！</b>', 'hit slime', 1200);
    if (!s.ignored) { sfx('item:splat'); const rect = rectFor(g); if (rect) itemShow.play('splat', { rect }); }
  }
  for (let g = 0; g < 3; g++) for (const s of sim.carts[g]?.peels || []) {   // 壓到香蕉皮
    const key = 'peel' + g + s.at + s.d;
    if (s.hit === null || s.hit > t || itemSeen.has(key)) continue;
    itemSeen.add(key);
    if (t - s.hit > 1) continue;
    const [icon, word, snd] = HIT_WORD.slip;
    itemPop(g, s.ignored ? `<i>${s.ignored === 'shield' ? '🛡️' : '⭐'}</i><b>壓過去！</b>` : `<i>${icon}</i><b>${word}</b>`, 'hit slip', 1800);
    if (!s.ignored) { sfx(snd); const rect = rectFor(g); if (rect) itemShow.play('slip', { rect }); }
  }
}
function drawTeamTags(tags) {
  const html = tags.map((e, i) => {
    const r = rectFor(i);
    if (!r) return '';
    const style = `left:${r.x}px;width:${r.width}px`;
    if (!e) return `<div class="vt empty" style="${style}"></div>`;
    const jet = e.tier && e.fin == null ? `<em class="jet t${e.tier}">JET ${e.tier}</em>` : '';
    const who = e.last ? `<em class="who">${e.last} 號答對！</em>` : '';
    return `<div class="vt r${Math.min(e.rank, 4)}" style="${style}"><span class="rk">${e.rank}</span><b style="color:${TEAMS[e.g].colour}">${TEAMS[e.g].name}</b><span class="sp">${e.fin != null ? '完賽 ' + e.fin.toFixed(1) + ' 秒' : Math.round(e.v) + ' km/h'}</span>${jet}${who}</div>`;
  }).join('');
  if (html !== lastTags) { lastTags = html; $('viewTags').innerHTML = html; }
}
/* 比賽開始了卻收不到平板位置：提醒老師檢查規則或平板 */
function drawLiveHint(list) {
  const el = $('liveHint'), st = status();
  const since = gs?.startAt ? (net.now() - Number(gs.startAt)) / 1000 : 0;
  let text = '';
  if (st === 'racing' && since > 10 && !list.some(e => e.d > 1)) {
    text = activeCount() ? '已出發 10 秒，還沒收到任何平板的位置。<br>請確認 Firebase 規則已更新到 v12，或看看平板有沒有出現錯誤訊息。' : '沒有學生參加這場比賽：請在右邊名單勾選「參加」。';
  }
  el.innerHTML = text;
  el.classList.toggle('hidden', !text);
}
let lastTags = '';
function drawViewTags(tags) {
  const html = tags.map((e, i) => {
    const r = rectFor(i);
    if (!r) return '';
    const style = `left:${r.x}px;width:${r.width}px`;
    if (!e) return `<div class="vt empty" style="${style}"></div>`;
    const jet = e.tier && e.fin == null ? `<em class="jet t${e.tier}">JET ${e.tier}</em>` : '';
    return `<div class="vt r${Math.min(e.rank, 4)}" style="${style}"><span class="rk">${e.rank}</span><b style="color:${seatColour(e.seat)}">${e.seat}號</b><span class="sp">${e.fin != null ? '完賽 ' + e.fin.toFixed(1) + ' 秒' : Math.round(e.v) + ' km/h'}</span>${jet}</div>`;
  }).join('');
  if (html !== lastTags) { lastTags = html; $('viewTags').innerHTML = html; }
}
const stripDots = new Map(), clampUnit = v => Math.max(0, Math.min(1, v || 0));
let stripWide = 0;
new ResizeObserver(e => { stripWide = e[0].contentRect.width; }).observe($('strip').querySelector('.track'));
function drawStrip(list) {
  const track = $('strip').querySelector('.track'), L = scene.raceLength || 1, keep = new Set();
  for (const e of list) {
    keep.add(e.uid);
    let dot = stripDots.get(e.uid);
    if (!dot) { dot = document.createElement('span'); dot.className = 'dot'; track.appendChild(dot); stripDots.set(e.uid, dot); }
    dot.style.transform = `translateX(${(clampUnit(e.d / L) * stripWide).toFixed(1)}px)`;
    dot.style.background = e.colour || seatColour(e.seat);
    dot.style.zIndex = 100 - e.rank;
    dot.classList.toggle('fin', e.fin != null);
    const text = String(e.label || e.seat); if (dot.textContent !== text) dot.textContent = text;
  }
  for (const [u, dot] of stripDots) if (!keep.has(u)) { dot.remove(); stripDots.delete(u); }
  $('strip').classList.toggle('empty', !list.length);
}

/* ---------- 右：學生名單 ---------- */
const playerList = () => Object.entries(players).map(([u, p]) => ({ uid: u, seat: Number(p.seat) })).sort((a, b) => a.seat - b.seat);
const joinedCount = () => playerList().length;
const activeCount = () => playerList().filter(p => active[p.uid] === true).length;
const isAway = u => players[u]?.away === true;
const awayFor = u => mmss(Math.max(0, net.now() - (Number(players[u]?.awayAt) || net.now())));
const wantKey = () => gs ? mapKey(mapOf(sanitize(gs.settings, books))) : '';
function readyStats() {
  const want = wantKey();
  const list = playerList().filter(p => active[p.uid] === true);
  const ok = list.filter(p => pos[p.uid]?.ready === want).length;
  return { total: list.length, ok, loading: list.length - ok };
}
function renderReady() {
  if (!gs) return;
  const r = readyStats(), box = $('readyBox');
  box.innerHTML = r.total ? `平板就緒 <b>${r.ok}</b> / ${r.total}` : '';
  box.classList.toggle('warn', r.loading > 0);
}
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
  const want = wantKey(), st = status();
  const ranked = st === 'setup' ? [] : raceEntries();
  const rankOf = new Map(ranked.map(e => [e.uid, e]));
  const L = (sanitize(gs.settings, books).length || 3) * 1000;
  const ts = sanitize(gs.settings, books), tm = ts.mode === 'team';
  const tg = seatNo => { const g = tm ? teamOf(ts, seatNo) : null; return g === null ? '' : `<i class="rh-tdot" style="background:${TEAMS[g].colour}" title="${TEAMS[g].name}">${TEAMS[g].name[0]}</i>`; };
  const list = playerList().sort((a, b) => (isAway(b.uid) - isAway(a.uid)) || ((rankOf.get(a.uid)?.rank ?? 999) - (rankOf.get(b.uid)?.rank ?? 999)) || (a.seat - b.seat));
  $('joinedN').textContent = list.length;
  $('activeN').textContent = activeCount();
  const box = $('roster');
  if (!list.length) { box.innerHTML = '<div class="rh-empty">還沒有學生加入。<br>勾選上方「顯示 QR Code」讓學生掃描。</div>'; return; }
  box.innerHTML = list.map(p => {
    const on = active[p.uid] === true, away = isAway(p.uid), e = rankOf.get(p.uid), ps = pos[p.uid];
    let stx, bar = '';
    if (away) stx = `<span class="away">離開 <b class="rh-awayt" data-away="${p.uid}">${awayFor(p.uid)}</b></span>`;
    else if (e) {
      stx = e.fin != null ? `<span class="fin">完賽 ${e.fin.toFixed(1)} 秒</span>` : `<span class="live">${(e.d / 1000).toFixed(2)} km</span>`;
      bar = `<i class="bar" style="width:${Math.min(100, e.d / L * 100).toFixed(1)}%"></i>`;
    } else if (!on) stx = '<span class="off">未參加</span>';
    else if (st === 'racing') stx = '<span class="off">下一場</span>';
    else stx = ps?.ready === want ? '<span class="ok">就緒</span>' : '<span class="wait">載入中…</span>';
    return `<div class="rh-ritem${on ? ' on' : ''}${away ? ' away' : ''}">${bar}
      <span class="rk">${e ? e.rank : ''}</span>
      <label class="rh-rchk"><input type="checkbox" data-act="${p.uid}"${on ? ' checked' : ''}>${away ? '<i class="bolt">⚡</i>' : ''}<b>${p.seat}</b><small>號</small>${tg(p.seat)}</label>
      <div class="rh-rst">${stx}</div>
      <div class="rh-rok">${e ? `答對 ${e.ok}` : ''}</div>
      <button type="button" class="rh-rel" data-rel="${p.uid}" title="釋放座號">✕</button>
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
  if (!await ask(`確定釋放 ${p.seat} 號？這台平板會回到選座號畫面。\n其他人的比賽不受影響。`)) return;
  if (!players[u]) return;   // 詢問期間這台平板已經離開
  await net.update('', { [`seatClaims/${room}/${p.seat}`]: null, [`playerAccess/${room}/${u}`]: null, [`activePlayers/${room}/${u}`]: null, [`rrPos/${room}/${u}`]: null });
}

/* ---------- 中：比賽成績 ---------- */
function renderResult() {
  if (teamMode() && team.rid) { renderTeamResult(); return; }
  const list = raceEntries(), box = $('result');
  if (!list.length) { box.dataset.html = ''; box.innerHTML = '<div class="rh-empty big">還沒有比賽成績。按上方「▶ 開始比賽」！</div>'; return; }
  const L = (sanitize(gs.settings, books).length || 3) * 1000;
  const podium = [1, 0, 2].map(i => list[i]).map((e, k) => e ? `<div class="pd p${e.rank <= 3 ? e.rank : 4}"><div class="who" style="border-color:${seatColour(e.seat)}">${e.seat}<small>號</small></div><div class="stand"><b>${['🥈', '🥇', '🥉'][k]}</b><span>${e.fin != null ? e.fin.toFixed(2) + ' 秒' : (e.d / 1000).toFixed(2) + ' km'}</span><small>答對 ${e.ok} 題</small></div></div>` : '<div class="pd none"></div>').join('');
  const rows = list.map(e => `<div class="row${e.rank <= 3 ? ' top' : ''}"><span class="rk">${e.rank}</span><b style="color:${seatColour(e.seat)}">${e.seat} 號</b><span class="t">${e.fin != null ? e.fin.toFixed(2) + ' 秒' : `未完賽・${Math.round(e.raw / L * 100)}%`}</span><span class="ok"><i>答對 </i>${e.ok} / ${e.n}</span></div>`).join('');
  const p3 = podiumReady() && list.slice(0, 3).map(e => `<b style="color:${seatColour(e.seat)}">${e.seat} 號</b><span>${e.fin != null ? e.fin.toFixed(2) + ' 秒' : (e.d / 1000).toFixed(2) + ' km'}</span><small>答對 ${e.ok} 題</small>`);
  const lines = Math.max(8, Math.ceil(list.length / 3)), html = `${p3 ? podiumHtml(p3) : `<div class="rh-podium">${podium}</div>`}<div class="rh-table" style="--rows:${lines};--cols:${Math.ceil(list.length / lines)}">${rows}</div>`;
  if (html !== box.dataset.html) { box.dataset.html = html; box.innerHTML = html; }   // 不重畫就不會一直重播頒獎動畫
  if (p3) showPodium(box, list.slice(0, 3).map((e, i) => ({ driver: driverOf(scene.manifest, pos[e.uid]), vehicle: i })));
}

/* 3D 頒獎台（大螢幕的 3D 場景準備好了才用，不然用原本的平面頒獎台） */
let podium3d = null;
const podiumReady = () => !!scene?.store && !!scene?.manifest && podium3d !== false;
const podiumHtml = labels => `<div class="rh-podium p3d">${labels.map((l, i) => `<div class="pl r${i + 1}">${l}</div>`).join('')}</div>`;
function showPodium(box, places) {
  const el = box.querySelector('.rh-podium.p3d');
  if (!el) return;
  try { if (!podium3d) { podium3d = new Podium(scene.store); podium3d.onCue = podiumCue; } } catch (e) { console.warn('3D 頒獎台無法使用', e); podium3d = false; return; }
  podium3d.attach(el, [...el.querySelectorAll('.pl')]);
  const live = status() === 'finished' && net.now() - Number(gs.endedAt || 0) < 90000;   // 剛比完才播典禮；重新整理或之後再看就直接看結果
  podium3d.show(places, (curRid() || '') + status(), live);
}
let resultFx = null;
/* 典禮的聲音與彩帶（時間表在 rr-podium.js） */
function podiumCue(name, el) {
  if (name === 'third' || name === 'second') { setTimeout(() => sfx('land', .8), 420); sfx('applause'); return; }
  if (name === 'drum') { duckMusic(.25, 2); sfx('drumroll'); return; }
  setTimeout(() => sfx('land', 1.2), 420);
  sfx('cymbal'); sfx('fanfare'); sfx('crowd');
  [0, 1, 2, 3, 4].forEach(i => firework(i % 2 ? .6 : -.6, .8 + i * .9));
  if (resultFx?.canvas.parentElement !== el) resultFx = new Confetti(el);
  resultFx.burst(2);
}

/* 分組競賽成績：三組頒獎台＋每組組員答對題數（最多的是 MVP） */
function renderTeamResult() {
  const box = $('result'), list = teamEntries(), sim = team.sim;
  if (!list.length || !sim) { box.dataset.html = ''; box.innerHTML = '<div class="rh-empty big">還沒有比賽成績。</div>'; return; }
  const tally = sim.tally(), ts = sanitize(gs.settings, books);
  const podium = [1, 0, 2].map(i => list[i]).map((e, k) => e ? `<div class="pd p${e.rank}"><div class="who team" style="border-color:${TEAMS[e.g].colour};color:${TEAMS[e.g].colour}">${TEAMS[e.g].name}</div><div class="stand"><b>${['🥈', '🥇', '🥉'][k]}</b><span>${e.fin != null ? e.fin.toFixed(2) + ' 秒' : (e.d / 1000).toFixed(2) + ' km'}</span><small>${teamSize(e.g)} 人</small></div></div>` : '<div class="pd none"></div>').join('');
  const cols = list.map(e => {
    const members = playerList().filter(p => teamOf(ts, p.seat) === e.g).map(p => ({ ...p, ...(tally.get(p.uid) || { ok: 0, n: 0 }) })).sort((a, b) => b.ok - a.ok || a.seat - b.seat);
    const best = members[0]?.ok || 0;
    return `<div class="rh-tcol" style="--tc:${TEAMS[e.g].colour}"><h3>${e.rank}．${TEAMS[e.g].name}<small>共答對 ${members.reduce((a, m) => a + m.ok, 0)} 題</small></h3>${members.map(m => `<div class="row"><b>${m.seat} 號</b><span>答對 ${m.ok} / ${m.n}</span>${best && m.ok === best ? '<em>MVP</em>' : ''}</div>`).join('')}</div>`;
  }).join('');
  const mvp = g => playerList().filter(p => teamOf(ts, p.seat) === g).map(p => ({ ...p, ok: tally.get(p.uid)?.ok || 0 })).sort((a, b) => b.ok - a.ok || a.seat - b.seat)[0];
  const p3 = podiumReady() && list.slice(0, 3).map(e => `<b style="color:${TEAMS[e.g].colour}">${TEAMS[e.g].name}</b><span>${e.fin != null ? e.fin.toFixed(2) + ' 秒' : (e.d / 1000).toFixed(2) + ' km'}</span><small>${teamSize(e.g)} 人${mvp(e.g) ? `・MVP ${mvp(e.g).seat} 號` : ''}</small>`);
  const html = `${p3 ? podiumHtml(p3) : `<div class="rh-podium">${podium}</div>`}<div class="rh-tcols">${cols}</div>`;
  if (p3) queueMicrotask(() => showPodium(box, list.slice(0, 3).map(e => { const m = mvp(e.g); return { driver: m ? driverOf(scene.manifest, pos[m.uid]) : null, vehicle: e.g }; })));
  if (html !== box.dataset.html) { box.dataset.html = html; box.innerHTML = html; }
}

/* ---------- 分隊（QR Code 畫面旁的看板，以及「手動分隊」大畫面）：拖拉學生換隊、隨機分隊 ---------- */
/* 還沒分組的學生放到人最少的那組；回傳有沒有改 */
function ensureTeams(force) {
  if (!draft || draft.mode !== 'team' || status() === 'racing') return false;
  const t = { ...draft.teams };
  let changedAny = false;
  for (const p of playerList()) {
    if ([0, 1, 2].includes(t['s' + p.seat])) continue;
    const sizes = [0, 1, 2].map(g => playerList().filter(q => t['s' + q.seat] === g).length);
    t['s' + p.seat] = sizes.indexOf(Math.min(...sizes));
    changedAny = true;
  }
  if (changedAny) draft.teams = t;
  return changedAny || !!force;
}
function shuffleTeams() {
  const list = [...new Set(playerList().map(p => p.seat))];
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const off = Math.floor(Math.random() * 3);
  draft.teams = Object.fromEntries(list.map((seatNo, i) => ['s' + seatNo, (i + off) % 3]));
  changed(false); renderTeams();
}
function setTeam(seatNo, g) {
  if (status() === 'racing') return;
  draft.teams = { ...draft.teams, ['s' + seatNo]: g };
  changed(false); renderTeams();
}
function renderTeams() {
  const on = draft?.mode === 'team', lock = status() === 'racing';
  if (on !== renderTeams.on) { renderTeams.on = on; if (studentUrl) makeQR(); }
  $('qrCover').classList.toggle('team', on);
  document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === (draft?.mode || 'solo')); b.disabled = status() === 'racing'; });
  $('modeSeg').title = status() === 'racing' ? '比賽中不能換模式' : '';
  $('teamBoard').classList.toggle('hidden', !on);
  $('teamBtn').classList.toggle('hidden', !on);
  $('teamBtn').disabled = lock || !hostOk;
  if (!on || lock) $('teamView').classList.add('hidden');
  if (!on) return;
  const head = { teamBoard: `<b>分組競賽</b><span>拖曳學生換隊${lock ? '（比賽中不能換隊）' : ''}</span>`,
    teamBoardBig: '<b>✋ 手動分隊</b><span>先按「隨機分隊」大致分好，再用手指或滑鼠把座號拖到別隊。新加入的學生會自動排進人最少的那隊。</span>' };
  for (const id of Object.keys(head)) $(id).innerHTML = `<div class="rh-tbtop">${head[id]}<button type="button" class="rh-btn${id === 'teamBoard' ? ' small' : ''}" data-shuffle="1"${lock ? ' disabled' : ''}>🎲 隨機分隊</button>${id === 'teamBoard' ? '' : '<button type="button" class="rh-btn go" data-teamdone="1">✓ 完成</button>'}</div>
    <div class="rh-tbcols">${[0, 1, 2].map(g => {
      const ms = playerList().filter(p => teamOf(draft, p.seat) === g);
      return `<div class="rh-tb" data-team="${g}" style="--tc:${TEAMS[g].colour}"><h3>${TEAMS[g].emoji} ${TEAMS[g].name}<small>${ms.length} 人</small></h3><div class="chips">${ms.map(p => `<span class="chip" data-seat="${p.seat}">${p.seat}</span>`).join('') || '<em>拖學生到這裡</em>'}</div></div>`;
    }).join('')}</div>`;
}
/* 觸控大螢幕也能拖：用 pointer 事件自己做拖曳（點一下則換到下一隊） */
function bindTeamDrag() {
  dragBoard($('teamBoard')); dragBoard($('teamBoardBig'));
  $('teamBtn').addEventListener('click', () => { renderTeams(); $('teamView').classList.remove('hidden'); });
  $('teamView').addEventListener('click', e => { if (e.target.closest('[data-teamdone]') || e.target === $('teamView')) $('teamView').classList.add('hidden'); });
  $('modeSeg').addEventListener('click', e => {   // 上方列的比賽模式切換（QR Code 放大時也看得到）
    const b = e.target.closest('[data-mode]');
    if (!b || status() === 'racing' || draft.mode === b.dataset.mode) return;
    draft.mode = b.dataset.mode;
    ensureTeams(true);
    changed(true); renderTeams();
  });
}
function dragBoard(board) {
  let drag = null;
  board.addEventListener('pointerdown', e => {
    const chip = e.target.closest('.chip');
    if (!chip || status() === 'racing') return;
    e.preventDefault();
    const ghost = chip.cloneNode(true);
    ghost.classList.add('ghost');
    document.body.appendChild(ghost);
    drag = { seat: Number(chip.dataset.seat), from: Number(chip.closest('[data-team]').dataset.team), ghost, x: e.clientX, y: e.clientY, moved: false };
    move(e);
    board.setPointerCapture(e.pointerId);
  });
  const move = e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-team]');
    board.querySelectorAll('[data-team]').forEach(c => c.classList.toggle('over', c === over));
  };
  board.addEventListener('pointermove', move);
  const end = e => {
    if (!drag) return;
    const d = drag; drag = null;
    d.ghost.remove();
    board.querySelectorAll('[data-team]').forEach(c => c.classList.remove('over'));
    if (e.type === 'pointercancel') return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-team]');
    const to = d.moved ? (over ? Number(over.dataset.team) : d.from) : (d.from + 1) % 3;
    if (to !== d.from) setTeam(d.seat, to);
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', end);
  board.addEventListener('click', e => { if (e.target.closest('[data-shuffle]')) shuffleTeams(); });
}

/* ---------- 中：錯題檢討（本場或全部） ---------- */
let wrongScope = 'race', wrongList = [], wqIndex = 0;
function wrongEntries() {
  const map = new Map(), rid = curRid();
  for (const byRace of Object.values(logs)) for (const [r, items] of Object.entries(byRace || {})) {
    if (wrongScope === 'race' && r !== rid) continue;
    for (const it of Object.values(items || {})) {
      if (!it || typeof it.q !== 'string') continue;
      let E = map.get(it.q);
      if (!E) { E = { q: it.q, a: it.a, u: it.u, lv: it.lv, seen: 0, wrong: 0, timeout: 0, picks: new Map(), seats: [] }; map.set(it.q, E); }
      E.seen++;
      if (!it.ok) {
        E.wrong++;
        if (it.c == null) E.timeout++;
        else E.picks.set(String(it.c), (E.picks.get(String(it.c)) || 0) + 1);
        if (it.s && !E.seats.includes(it.s)) E.seats.push(it.s);
      }
    }
  }
  return [...map.values()].filter(E => E.wrong).sort((a, b) => b.wrong - a.wrong || b.seen - a.seen);
}
function renderWrong() {
  wrongList = wrongEntries();
  const box = $('wrong');
  const head = `<div class="rh-whead"><div class="rh-seg small"><button type="button" data-scope="race" class="${wrongScope === 'race' ? 'on' : ''}">這一場</button><button type="button" data-scope="all" class="${wrongScope === 'all' ? 'on' : ''}">本節全部</button></div><span>點一題放大到全班一起看</span></div>`;
  if (!wrongList.length) { box.innerHTML = head + '<div class="rh-empty big">目前沒有答錯的題目 🎉</div>'; return; }
  const max = wrongList[0].wrong;
  box.innerHTML = head + wrongList.slice(0, 40).map((E, i) => `
    <button type="button" class="rh-witem" data-w="${i}">
      <span class="rk">${i + 1}</span>
      <span class="wbody"><em>${esc(E.u)}</em><span class="wq">${mathHtml(E.q, E.u)}</span></span>
      <span class="wcnt"><b>${E.wrong}</b><small>人次答錯<br>共作答 ${E.seen}</small><i style="width:${Math.round(E.wrong / max * 100)}%"></i></span>
    </button>`).join('');
}
/* 畫筆（照數學實驗室）：每一題各自保留板書 */
let ink = null;
const inkPages = new Map();
const INK_COLOURS = [['#ffffff', '白'], ['#ff4d5e', '紅'], ['#ffc233', '黃'], ['#3ddc84', '綠'], ['#3fa9ff', '藍']];
function setupInk() {
  ink = new Ink($('wqInk'));
  ink.color = INK_COLOURS[1][0];
  $('wqColors').innerHTML = INK_COLOURS.map(([c, n]) => `<button type="button" class="rv-color" data-c="${c}" style="--c:${c}" title="${n}">${n}</button>`).join('');
  $('wqColors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { ink.color = b.dataset.c; ink.mode = 'pen'; syncInk(); } });
  ink.onChange = syncInk;
  $('wqWidth').addEventListener('input', e => { ink.width = Number(e.target.value); syncInk(); });
  $('wqEraser').addEventListener('click', () => { ink.mode = ink.mode === 'eraser' ? 'pen' : 'eraser'; syncInk(); });
  $('wqUndo').addEventListener('click', () => ink.undo());
  $('wqRedo').addEventListener('click', () => ink.redo());
  $('wqClear').addEventListener('click', () => ink.clear());
  // 題目區與手寫區左右互換：已寫的筆跡跟著所在的區域一起移過去
  const KEY = 'cgcRailway.reviewSwap';
  let swapped = false;
  try { swapped = localStorage.getItem(KEY) === '1'; } catch { /* 略過 */ }
  $('wq').querySelector('.rv-body').classList.toggle('swap', swapped);
  $('wqSwap').addEventListener('click', () => {
    swapped = !swapped;
    $('wq').querySelector('.rv-body').classList.toggle('swap', swapped);
    try { localStorage.setItem(KEY, swapped ? '1' : '0'); } catch { /* 略過 */ }
    const shift = s => { if (s.pts?.length) { const d = s.pts[0][0] < 0.5 ? 0.5 : -0.5; s.pts.forEach(p => { p[0] += d; }); } };
    for (const pg of inkPages.values()) { pg.strokes.forEach(shift); pg.redo.forEach(shift); }
    ink.redraw();
  });
}
function syncInk() {
  $('wqColors').querySelectorAll('.rv-color').forEach(b => b.classList.toggle('on', ink.mode === 'pen' && b.dataset.c === ink.color));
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
  const E = wrongList[wqIndex], body = $('wq').querySelector('.rv-body'); if ($('wq').classList.contains('hidden') || !E || !body) return null;
  return { q: E.q, u: E.u || '', a: String(E.a), c: [...E.picks.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => [String(c), n]), show: $('wqShow').disabled, sw: body.classList.contains('swap'), f: textBox($('wqPrompt'), body) };
}
function openWq(i) {
  wqIndex = (i + wrongList.length) % Math.max(1, wrongList.length);
  const E = wrongList[wqIndex];
  if (!E) return;
  $('wqMeta').innerHTML = `<span class="rv-rank">${wqIndex + 1}</span><span class="rv-unit">${esc(E.u)}</span><span class="rv-cnt">答錯 <b>${E.wrong}</b> 人次（逾時 ${E.timeout}）・共作答 ${E.seen}・座號 ${E.seats.sort((a, b) => a - b).join('、') || '—'}</span>`;
  $('wqPrev').disabled = $('wqNext').disabled = wrongList.length < 2;
  $('wqShow').disabled = false;
  $('wqPrompt').innerHTML = mathHtml(E.q, E.u);
  const picks = [...E.picks.entries()].sort((a, b) => b[1] - a[1]);
  $('wqChoices').innerHTML = (picks.length ? '<small>大家選的錯誤答案</small>' : '') + picks.map(([c, n]) => `<span class="pick">${esc(c)}<b>${n} 人次</b></span>`).join('') + `<span class="ans hidden">正解 <b>${esc(E.a)}</b></span>`;
  const wasHidden = $('wq').classList.contains('hidden');
  $('wq').classList.remove('hidden');
  if (!inkPages.has(E.q)) inkPages.set(E.q, { strokes: [], redo: [] });
  const page = inkPages.get(E.q);
  if (wasHidden) requestAnimationFrame(() => { ink.resize(); ink.setPage(page); syncInk(); });
  else { ink.setPage(page); syncInk(); }
}

/* ---------- QR Code、檢視切換 ---------- */
function shortJoinUrl(tok) {
  if (net.mock) { const u = new URL('join.html', location.href); u.search = `?t=${encodeURIComponent(tok)}&mock=1`; return u.href; }
  let code = '~' + encodeURIComponent(tok);
  if (/^([0-9a-f]{2})+$/.test(tok)) {
    const bin = tok.match(/../g).map(x => String.fromCharCode(parseInt(x, 16))).join('');
    code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return new URL('../r/', location.href).href + '#' + code;
}
let qrSize = 'normal';
try { qrSize = ['normal', 'big', 'huge'].includes(localStorage.getItem('cgcRailway.qrSize')) ? localStorage.getItem('cgcRailway.qrSize') : 'normal'; } catch { /* 略過 */ }
function makeQR() {
  const el = $('qrcode'); el.innerHTML = '';
  const cover = $('qrCover');
  cover.classList.remove('size-normal', 'size-big', 'size-huge'); cover.classList.add('size-' + qrSize);
  cover.querySelectorAll('[data-qs]').forEach(b => b.classList.toggle('on', b.dataset.qs === qrSize));
  const home = document.querySelector('.rh-view');
  if (qrSize === 'huge' && cover.parentElement !== document.body) document.body.appendChild(cover);
  if (qrSize !== 'huge' && cover.parentElement !== home) home.appendChild(cover);
  const barH = qrSize === 'huge' ? document.querySelector('.rh-bar').offsetHeight : 0;
  cover.style.top = barH ? barH + 'px' : '';   // 全螢幕 QR Code 不蓋住上方列（比賽模式、開始比賽都還按得到）
  const v = home.getBoundingClientRect();
  const teamOn = draft?.mode === 'team';   // 分組時 QR Code 縮小，旁邊放分組看板
  const size = Math.max(160, Math.round(qrSize === 'huge' ? Math.min((innerHeight - barH) * 0.72, innerWidth * 0.6) : qrSize === 'big' ? Math.min(v.height - 140, v.width * 0.94) : teamOn ? Math.min(v.height * 0.6, v.width * 0.28) : Math.min(v.height * 0.86, v.width * 0.5)));
  if (window.QRCode && studentUrl) new window.QRCode(el, { text: studentUrl, width: size, height: size, correctLevel: window.QRCode.CorrectLevel[qrSize === 'normal' ? 'M' : 'L'] });
  else el.textContent = studentUrl || '';
}
function setQRSize(s) { qrSize = s; try { localStorage.setItem('cgcRailway.qrSize', s); } catch { /* 略過 */ } makeQR(); }
function setQR(on) { showQR = on; $('qrToggle').checked = on; $('qrCover').classList.toggle('hidden', !on); }
function setView(v) {
  view = v;
  for (const [tab, id] of [['tabLive', 'live'], ['tabResult', 'result'], ['tabWrong', 'wrong']]) { $(tab).classList.toggle('on', v === id); $(id).classList.toggle('hidden', v !== id); }
  if (v === 'live') setTimeout(() => scene?.resize(), 30);
  if (v === 'result') renderResult();
  if (v === 'wrong') renderWrong();
}

function bindUI() {
  $('startBtn').addEventListener('click', start);
  $('endBtn').addEventListener('click', () => endRace(false));
  $('fsBtn').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
  const relayout = () => setTimeout(() => { scene?.resize(); makeQR(); }, 350);
  $('panelsBtn').addEventListener('click', () => { document.body.classList.toggle('focus'); relayout(); });
  const foldSet = (on, save = true) => {
    document.body.classList.toggle('noset', on);
    $('setFold').setAttribute('aria-expanded', String(!on));
    if (save) { try { localStorage.setItem('cgcRailway.setFolded', on ? '1' : '0'); } catch { /* 略過 */ } relayout(); }
  };
  $('setFold').addEventListener('click', () => foldSet(true));
  $('setOpen').addEventListener('click', () => foldSet(false));
  foldSet(localStorage.getItem('cgcRailway.setFolded') === '1', false);
  $('setForm').addEventListener('change', onFormChange);
  $('setForm').addEventListener('click', onFormClick);
  $('setForm').addEventListener('toggle', e => { const s = e.target.dataset?.sec; if (s) { if (e.target.open) openSecs.add(s); else openSecs.delete(s); } }, true);
  $('qrToggle').addEventListener('change', e => setQR(e.target.checked));
  $('moodToggle').checked = moodOn;
  $('moodToggle').addEventListener('change', e => { moodOn = e.target.checked; try { localStorage.setItem('cgcRailway.mood', moodOn ? 'on' : 'off'); } catch { /* 略過 */ } if (!moodOn) { mood.scene = 'race'; mood.since = 0; musicScene('race'); } });
  $('dirToggle').checked = dirOn;
  $('dirToggle').addEventListener('change', e => { dirOn = e.target.checked; try { localStorage.setItem('cgcRailway.director', dirOn ? 'on' : 'off'); } catch { /* 略過 */ } if (!dirOn) endCloseup(); });
  $('qrCover').addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) setQRSize(b.dataset.qs); if (e.target.closest('[data-qhide]')) setQR(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && showQR && qrSize === 'huge') setQRSize('big'); });
  $('tabLive').addEventListener('click', () => setView('live'));
  $('tabResult').addEventListener('click', () => setView('result'));
  $('tabWrong').addEventListener('click', () => setView('wrong'));
  $('wrong').addEventListener('click', e => {
    const s = e.target.closest('[data-scope]'); if (s) { wrongScope = s.dataset.scope; renderWrong(); return; }
    const b = e.target.closest('[data-w]'); if (b) openWq(Number(b.dataset.w));
  });
  setupInk();
  bgSwitch = musicSwitch({ game: 'rail', bar: document.querySelector('.rh-actions'), btn: 'rh-btn', before: $('panelsBtn'), wanted: () => sanitize(gs?.settings, books).music !== 'off', apply: muteMusic, tell });
  liveTeacher({ net, room, btn: 'rh-btn', bar: document.querySelector('.rh-actions'), tools: $('wq').querySelector('.rv-nav'), ink: () => ink, page: livePage, box: () => $('wq').querySelector('.rv-body'), players: () => Object.keys(players || {}).length, tell });
  bindTeamDrag();
  $('wqShow').addEventListener('click', () => { $('wqChoices').querySelector('.ans')?.classList.remove('hidden'); $('wqShow').disabled = true; });
  $('wqPrev').addEventListener('click', () => openWq(wqIndex - 1));
  $('wqNext').addEventListener('click', () => openWq(wqIndex + 1));
  $('wqClose').addEventListener('click', () => $('wq').classList.add('hidden'));
  $('roster').addEventListener('change', e => { const u = e.target.dataset.act; if (u) net.set(`activePlayers/${room}/${u}`, e.target.checked ? true : null); });
  $('roster').addEventListener('click', e => { const b = e.target.closest('[data-rel]'); if (b) release(b.dataset.rel); });
  $('allOnBtn').addEventListener('click', () => setAll(true));
  $('allOffBtn').addEventListener('click', async () => { if (await ask('取消全部學生的參加？')) setAll(false); });
  $('autoInc').addEventListener('change', e => { try { localStorage.setItem('cgcRailway.autoInclude', e.target.checked ? '1' : '0'); } catch { /* 略過 */ } if (e.target.checked) autoInclude(); });
  $('clearBtn').addEventListener('click', async () => {
    if (status() === 'racing') { tell('比賽中不能清除紀錄。'); return; }
    if (!await ask('確定清除這個房間的全部比賽紀錄與作答紀錄？此動作無法復原。') || status() === 'racing') return;
    await net.update('', { [`rrPos/${room}`]: null, [`rrLog/${room}`]: null, [`rrTeam/${room}`]: null });
    await net.update(`gameState/${room}`, { rid: '', status: 'setup', updatedAt: net.TS });
  });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(makeQR, 250); });
}

boot();
