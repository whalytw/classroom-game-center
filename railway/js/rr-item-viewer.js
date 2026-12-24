/* 礦車競速 — 檢視工具（items.html）：道具卡效果＋異次元路線（rr-rift-tour.js）＋生物圖鑑（rr-bestiary.js）＋聲音與典禮（rr-show-tour.js）
   入口在大廳「目前房間」的房間卡右下角（games.js 的 viewer），不在教師的大螢幕頁。
   不連房間、不用學生：在一條示範賽道上放三台組車，點哪張卡就排一段「誰在第幾秒用了什麼」，
   交給和比賽一模一樣的 TeamRace／ItemFx／ScreenFx／ItemShow 去演，所以這裡看到的就是比賽時的樣子。
   網址可帶 ?card=shell&view=hit 直接開某一張；?rift=sky&km=3&speed=60 直接開異次元路線（可加 &seed=代號）；?beast=whale 直接開生物圖鑑的某一隻；?show=podium（start、pass、finish、run）直接開聲音與典禮。 */
import { RaceScene, driverForSeat } from './rr-scene.js?v=rr41';
import { TeamRace, LEVELS, ITEM_DELAY, ITEM_SHOW } from './rr-lane.js?v=rr41';
import { ITEMS, ItemFx } from './rr-items.js?v=rr41';
import { ScreenFx, QuizInk, RIFT_CARDS } from './rr-fx.js?v=rr41';
import { ItemShow, ITEM_STYLE, IMPACT, HIT_WORD, CAST_SFX } from './rr-itemshow.js?v=rr41';
import { unlockAudio, sfx, setVolume } from './rr-audio.js?v=rr41';
import { ambience } from './rr-ambience.js?v=rr41';
import { DEFAULTS, TEAMS, mapOf, newSeed, READY_THEMES, RIFT_THEMES } from './rr-common.js?v=rr41';
import { dragonCue } from './rr-dragon.js?v=rr41';
import { trexCue } from './rr-trex-chase.js?v=rr41';
import { sharkCue } from './rr-shark-chase.js?v=rr41';
import { pteroCue } from './rr-dinosaurs.js?v=rr41';
import { RiftTour, TOUR_KM } from './rr-rift-tour.js?v=rr41';
import { ShowTour } from './rr-show-tour.js?v=rr41';
import { Bestiary, BEAST_SCENES, NO_BEASTS, beastRange, metres } from './rr-bestiary.js?v=rr41';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const START = 13, USE = 14.2;                       // 示範從出發後第 13 秒開始播，1.2 秒後出手
const BASE = [[1, 40], [2, 34], [3, 0]];            // 每隊先答對三題：JET 2，而且手上有一張卡（老鷹才有東西叼）

/* 示範清單：events 是額外的事件 [隊伍, 第幾秒, 內容]；黃隊 = 使用的人、藍隊 = 被打到的人 */
const DEMOS = {};
for (const [id, I] of Object.entries(ITEMS)) {
  const show = { mushroom: ITEM_SHOW.boost, star: ITEM_SHOW.star, shield: 3, rewind: 2.5, magnet: ITEM_SHOW.magnet, ghost: 2.4, eagle: 3.4, slime: 7, banana: 6.4, warp: 3, double: 5, mirror: 7 }[id] ?? ITEM_SHOW[id] ?? 3;
  DEMOS[id] = { box: 'cards', icon: I.icon, name: I.name, colour: ITEM_STYLE[id][0], note: I.desc, secs: show + (ITEM_DELAY[id] || 0) + 2.2, self: I.aim === 'self',
    events: [...(id === 'rewind' ? [[0, USE - 1, { ok: false, b: 0 }]] : []), [0, USE, { it: id, tg: I.aim === 'self' ? undefined : 1, tu: id === 'eagle' ? 'p1' : undefined }]] };
}
DEMOS.mirror.events.push([1, USE + 1.6, { it: 'shell', tg: 0 }]);   // 藍隊丟龜殼過來，被彈回去
DEMOS.mirror.note += '（示範：黃隊開反射鏡後，藍隊的龜殼被彈回藍隊）';
DEMOS.double.events.push([0, USE + 1, { ok: true, b: 8 }], [0, USE + 2.5, { ok: true, b: 8 }]);
const extra = (id, icon, name, colour, note, secs, events, more = {}) => { DEMOS[id] = { box: 'extra', icon, name, colour, note, secs, events, view: 'hit', ...more }; };
extra('x-pop', '🛡️', '護盾擋下', '#35c8ff', '藍隊先放能量護盾，黃隊丟龜殼：第一次被攻擊時護盾啟動並擋下，3 秒內慢慢消失。', 6, [[1, USE - .6, { it: 'shield' }], [0, USE + .6, { it: 'shell', tg: 1 }]]);
extra('x-blocked', '⭐', '無敵擋下', '#ffd21f', '藍隊在無敵星星的 8 秒內，黃隊的龜殼直接被彈開。', 5.5, [[1, USE - .6, { it: 'star' }], [0, USE + .6, { it: 'shell', tg: 1 }]]);
extra('x-thaw', '🔥', '星星解凍', '#5fd8ff', '藍隊被冰凍後使用無敵星星，冰塊馬上碎開。', 7, [[0, USE - .6, { it: 'freeze', tg: 1 }], [1, USE + 2.6, { it: 'star' }]]);
extra('x-reflect', '🪞', '幽靈被反射', '#5fc8ff', '藍隊開著反射鏡，黃隊的幽靈卡被彈回來，反而是黃隊被偷走加速秒數。', 7, [[1, USE - .6, { it: 'mirror' }], [0, USE + .6, { it: 'ghost', tg: 1 }]], { view: 'use' });
extra('x-starslime', '🟢', '無敵壓黏液', '#4fd83a', '藍隊無敵時壓過黏液，完全不受影響。', 8, [[0, USE - .6, { it: 'slime', tg: 1 }], [1, USE + 1, { it: 'star' }]]);
const FLAME = ['藍色火焰', '金黃火焰', '粉紅火焰', '紫紅色火焰', '五彩繽紛火焰'], FCOL = ['#278dff', '#e0a800', '#ff449f', '#c02dff', '#ffffff'];
for (let n = 1; n <= 5; n++) DEMOS['jet' + n] = { box: 'jets', icon: '🚀', name: 'JET ' + n, colour: FCOL[n - 1], note: `${FLAME[n - 1]}，最高時速 ${DEFAULTS.caps[n - 1]} km/h。`, secs: 6, view: 'use', bare: true,
  events: Array.from({ length: n }, (_, i) => [0, USE - .4 + i * .25, { ok: true, b: 12 }]) };
for (const [id, dir, name] of [['lvup', 1, '難度升級'], ['lvdown', -1, '難度降級']]) DEMOS[id] = { box: 'jets', icon: dir > 0 ? '⬆️' : '⬇️', name, colour: dir > 0 ? '#ffd21f' : '#5f9fd8', note: dir > 0 ? '連對 3 題：下一題升一級（簡單→中等→困難）。' : '連錯 2 題：下一題降一級。', secs: 3.4, view: 'use', events: [], level: dir };

let view = ['use', 'hit', 'big'].includes(q.get('view')) ? q.get('view') : 'use', rate = 1, loop = false, sound = true;
let cam = 'chase', cur = null, sim = null, clock = START, over = 0, gap = 0;
let scene, itemFx, screenFx, bigShow;
const quizInk = new QuizInk($('mockQuiz'));
const seen = new Set(), play = name => { if (name && sound) sfx(name); };
dragonCue.fn = (lane, name) => { if (mode === 'rift') play('dragon:' + name); };   // 異次元路線檢視：魔龍的音效
trexCue.fn = (lane, name) => { if (mode === 'rift') play('trex:' + name); };
sharkCue.fn = (lane, name) => { if (mode === 'rift') play('shark:' + name); };
pteroCue.fn = (lane, n) => { if (mode === 'rift' && sound) sfx('ptero', n); };
const mine = () => view === 'hit' ? 1 : 0;   // 現在看的是哪一隊的平板

function buttons() {
  for (const [id, D] of Object.entries(DEMOS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = id; b.style.setProperty('--c', D.colour);
    b.innerHTML = `<i>${D.icon}</i><span>${D.name}</span>`;
    b.onclick = () => { unlockAudio(); start(id, true); };
    $(D.box).append(b);
  }
}
function refresh() {
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  document.querySelectorAll('[data-rate]').forEach(b => b.classList.toggle('on', Number(b.dataset.rate) === rate));
  document.querySelectorAll('[data-id]').forEach(b => b.classList.toggle('on', b.dataset.id === cur));
  $('loopBtn').classList.toggle('on', loop); $('soundBtn').textContent = sound ? '🔊 音效開' : '🔇 音效關';
  $('camBtn').textContent = cam === 'chase' ? '🎥 跟車鏡頭' : '🎥 空拍鏡頭'; $('camBtn').disabled = view === 'big';
}
/* 換觀看角度：平板只看自己的車，大螢幕看三格 */
function setView(v) {
  view = v;
  const big = v === 'big';
  scene.cameraMode = big ? 'chase' : cam; scene.tagScale = big ? .8 : 1;
  if (big) scene.setViews([0, 1, 2]); else scene.setFocus(mine());
  scene.snapCameras();
  $('slot').classList.toggle('hidden', v !== 'hit');
  bigShow.clear(); bigShow.update(0); screenFx.reset(); screenFx.update(0, 0);   // 換畫面時把另一種畫面的特效擦掉
  refresh();
}
function start(id, picked = false) {
  const D = DEMOS[id];
  if (!D || !sim0) return;
  cur = id; quizInk.sync([]);
  if (picked && D.view && view !== 'big') setView(D.view);   // 防守反應要看被打的人，噴射要看自己
  const raw = { p0: {}, p1: {}, p2: {} }, base = D.bare ? [1, 2] : [0, 1, 2];
  for (const g of base) BASE.forEach(([t, b], i) => { raw['p' + g]['a' + i] = { g, t, ok: true, b }; });
  D.events.forEach(([g, t, e], i) => { const o = { g, t, ...e }; for (const k in o) if (o[k] === undefined) delete o[k]; raw['p' + g]['e' + i + '-' + Math.floor(Math.random() * 1e6)] = o; });
  sim = new TeamRace(DEFAULTS.caps, scene.raceLength);
  sim.setRaw(raw); sim.advance(START);
  clock = START; gap = 0; over = START + D.secs; seen.clear();
  itemFx.clear(); screenFx.reset(); screenFx.tier = D.bare ? 0 : 2; bigShow.clear(); $('pops').innerHTML = '';
  $('slot').textContent = '🍄';
  $('mockQuiz').classList.toggle('hidden', !(id === 'ink' && view === 'hit'));
  scene.snapCameras();
  const who = view === 'big' ? '' : D.self || D.box === 'jets' ? '' : view === 'use' ? '（你是出手的黃隊，看命中的樣子請按「被打到的人」或「大螢幕三格」）' : '（你是藍隊）';
  $('note').textContent = `${D.icon} ${D.name}：${D.note}${who}`;
  refresh();
}
let sim0 = false;

/* ---------- 平板畫面：和 rr-join.js 的 itemImpacts 同一套 ---------- */
const once = key => !seen.has(key) && seen.add(key);
function tablet(t) {
  const g = mine();
  for (const u of sim.uses) if (u.t <= t && u.g === g && once(u.id)) {
    const I = ITEMS[u.it], T = I.aim !== 'self' && u.tg != null ? TEAMS[u.tg] : I.aim === 'others' ? { name: '其他兩隊', colour: '#ffe14d' } : null;
    screenFx.itemCast({ ...I, id: u.it }, T); play(CAST_SFX[u.it] || 'item:throw');
  }
  for (let x = 0; x < 3; x++) for (const v of sim.visual[x]) {
    if (v.at > t || !once(x + v.kind + v.at + v.uid)) continue;
    const us = x === g, byUs = v.from === g, I = ITEMS[v.it], T = TEAMS[x];
    if (v.kind === 'eagle') {
      if (us) { screenFx.eagle('🍄', $('slot').getBoundingClientRect()); screenFx.show.play('eagle'); screenFx.alert('🦅 老鷹叼走了你的🍄火箭蘑菇！', 'bad'); play('item:eagle'); setTimeout(() => { $('slot').textContent = ''; play('item:snatch'); }, 850 / rate); }
      else if (byUs) { screenFx.feed(`🦅 老鷹叼走 <b style="color:${T.colour}">${T.name}</b> 的一張道具卡！`, true); play('item:snatch'); }
    } else if (v.kind === 'ink') {
      if (us) { screenFx.alert('🦑 你的題目區被噴墨汁了！', 'bad'); play('item:ink'); }
      else if (byUs) screenFx.feed(`🦑 墨汁噴到 <b style="color:${T.colour}">${T.name}</b> 2 號的題目區！`, true);
    } else if (us && v.kind === 'guard') { screenFx.flash('ok'); play('item:shield'); }
    else if (us && v.kind === 'blocked') { screenFx.alert(`⭐ 無敵！${I.icon}${I.name}擋下來了`, 'ok'); screenFx.show.play('blocked'); play('item:blocked'); }
    else if (us && v.kind === 'pop') { screenFx.alert(`🛡️ 護盾擋下了${I.icon}${I.name}！`, 'ok'); screenFx.show.play('pop'); play('item:pop'); }
    else if (us && v.kind === 'reflect') { screenFx.alert(`🪞 反射！${I.icon}${I.name}彈回${TEAMS[v.from].name}了`, 'ok'); screenFx.show.play('reflect'); screenFx.flash('ok'); play('item:reflect'); }
    else if (us && IMPACT[v.kind]) {
      const C = IMPACT[v.kind];
      screenFx.impact(v.kind, v); screenFx.flash(C.bad ? 'bad' : 'ok');
      if (!byUs || C.bad || v.kind === 'steal') play(C.sfx);
      if (C.shake) scene.lanes[g]?.fx?.shake(...C.shake);
      if (v.back) screenFx.feed(`🪞 被 <b style="color:${TEAMS[v.from].colour}">${TEAMS[v.from].name}</b> 的反射鏡彈回來了！`, false);
    } else if (byUs && v.kind === 'reflect') { screenFx.feed(`🪞 <b style="color:${T.colour}">${T.name}</b> 用反射鏡把${I.icon}${I.name}彈回來了！`, false); screenFx.alert(`⚠ ${I.icon}${I.name}被反射回來了！`, 'warn'); play('item:reflect'); }
    else if (byUs && v.kind === 'banana') screenFx.feed(`🍌 香蕉皮落在 <b style="color:${T.colour}">${T.name}</b> 前方 100 公尺`, true);
    else if (byUs && IMPACT[v.kind]?.bad) screenFx.feed(`🎯 ${I.icon}${I.name}${v.back ? '反射' : ''}命中 <b style="color:${T.colour}">${T.name}</b>！`, true);
  }
  for (const s of sim.carts[g].slimes || []) if (s.hit !== null && s.hit <= t && once('slime' + s.at + s.d)) {
    if (s.ignored) { screenFx.alert(s.ignored === 'shield' ? '🛡️ 護盾擋住黏液！' : '⭐ 無敵！直接壓過黏液', 'ok'); play('item:blocked'); }
    else { screenFx.alert('🟢 黏液纏住車輪！-5 km/h', 'bad'); screenFx.show.play('splat'); play('item:splat'); scene.lanes[g]?.fx?.shake(.15, .4); }
  }
  for (let x = 0; x < 3; x++) for (const s of sim.carts[x].peels || []) if (s.hit !== null && s.hit <= t && (x === g || s.from === g) && once('peel' + x + s.at)) {
    if (x !== g) screenFx.feed(`🎯 <b style="color:${TEAMS[x].colour}">${TEAMS[x].name}</b> 踩到你們的香蕉皮，打滑了！`, true);
    else { screenFx.impact('slip', {}); screenFx.flash('bad'); play(IMPACT.slip.sfx); scene.lanes[g]?.fx?.shake(...IMPACT.slip.shake); }
  }
  quizInk.sync(sim.visual[g].filter(v => v.kind === 'ink' && v.at <= t && t < v.until).map(v => ({ key: v.at + v.uid, left: v.until - t })));
  const on = kind => sim.visual[g].some(v => v.kind === kind && v.at <= t && t < v.until);
  screenFx.starred(on('star')); screenFx.cursed(on('curse')); screenFx.frozen(on('freeze')); screenFx.shocked(on('lightning')); screenFx.rocket(on('boost'));
  screenFx.doubled(on('double')); screenFx.mirrored(on('mirror'));
}
/* ---------- 大螢幕：和 rr-host.js 的 hostItems 同一套 ---------- */
function pop(g, html, cls, life) {
  const r = scene.viewRects()[g], d = document.createElement('div');
  d.className = 'rh-itempop ' + cls; d.innerHTML = html; d.style.left = r.x + r.width / 2 + 'px';
  $('pops').append(d); setTimeout(() => d.remove(), life / rate);
}
function host(t) {
  for (const u of sim.uses) if (u.t <= t && once(u.id)) {
    const I = ITEMS[u.it], to = I.aim !== 'self' && u.tg != null ? ` → <b style="color:${TEAMS[u.tg].colour}">${TEAMS[u.tg].name}</b>` : I.aim === 'others' ? ' → 其他兩隊' : '';
    pop(u.g, `<i>${I.icon}</i><span>${u.g + 1} 號 ${I.name}${to}</span>`, 'use', 3200);
    if (I.aim !== 'self') play('item:throw');
  }
  for (let g = 0; g < 3; g++) {
    const rect = scene.viewRects()[g];
    for (const v of sim.visual[g]) {
      if (v.at > t || !once(g + v.kind + v.at + v.uid) || !HIT_WORD[v.kind]) continue;
      if (v.kind === 'guard' && sim.visual[g].some(x => x.kind === 'pop' && x.at === v.at)) continue;
      const [icon, word, snd] = HIT_WORD[v.kind], text = v.kind === 'eagle' ? '2 號的卡被叼走！' : v.kind === 'ink' ? '2 號被噴墨汁！' : v.kind === 'warp' ? `傳送 ${Math.round(v.m)} 公尺！` : word;
      pop(g, `<i>${icon}</i><b>${v.back ? '反射回來！' : ''}${text}</b>`, 'hit ' + v.kind, 1800);
      bigShow.play(v.kind, { rect, v }); play(snd);
    }
    for (const s of sim.carts[g].slimes || []) if (s.hit !== null && s.hit <= t && once('slime' + g + s.at + s.d)) {
      pop(g, s.ignored ? '<i>⭐</i><b>壓過去！</b>' : '<i>🟢</i><b>黏住！</b>', 'hit slime', 1200);
      if (!s.ignored) { play('item:splat'); bigShow.play('splat', { rect }); }
    }
    for (const s of sim.carts[g].peels || []) if (s.hit !== null && s.hit <= t && once('peel' + g + s.at)) {
      const [icon, word, snd] = HIT_WORD.slip;
      pop(g, `<i>${icon}</i><b>${word}</b>`, 'hit slip', 1800); play(snd); bigShow.play('slip', { rect });
    }
  }
}

/* ---------- 異次元路線檢視 ---------- */
let mode = q.has('show') ? 'show' : q.has('beast') ? 'zoo' : q.has('rift') ? 'rift' : 'items', tour = null, loading = false, show = null;
const T = { theme: READY_THEMES.includes(q.get('rift')) ? q.get('rift') : 'sky', km: TOUR_KM.includes(Number(q.get('km'))) ? Number(q.get('km')) : 3,
  seed: /^[A-Z0-9]{1,12}$/.test(q.get('seed') || '') ? q.get('seed') : newSeed(), speed: q.has('speed') ? Math.min(120, Math.max(0, Number(q.get('speed')) || 0)) : 60 };
const THEME_COLOUR = { space: '#8a6bff', deepsea: '#2fa8d8', candy: '#ff7fb8', dino: '#7fbf4a', sky: '#5fb0ff' };
function tourButtons() {
  for (const id of READY_THEMES) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.theme = id; b.style.setProperty('--c', THEME_COLOUR[id] || '#4d8dff');
    b.innerHTML = `<i>${RIFT_CARDS[id]?.[0] || '🌀'}</i><span>${RIFT_THEMES[id].name}</span>`;
    b.onclick = () => { unlockAudio(); T.theme = id; loadTour(); };
    $('themes').append(b);
  }
  $('kmSeg').innerHTML = TOUR_KM.map(k => `<button type="button" data-km="${k}">${k} 公里</button>`).join('');
}
/* 路線上值得看的地方：[名稱, 全程幾成] */
const SPOTS = { space: [['環形閘門', .1], ['隕石帶', .25], ['宇宙戰艦', .36], ['太空轉運站', .655], ['海洋行星', .775]] };
function tourPanel() {
  $('spots').innerHTML = (SPOTS[T.theme] || []).map(([name, u]) => `<button type="button" data-spot="${u}">${name}</button>`).join('');
  document.body.classList.toggle('rift', mode === 'rift'); document.body.classList.toggle('zoo', mode === 'zoo'); document.body.classList.toggle('show', mode === 'show');
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b.dataset.theme === T.theme));
  document.querySelectorAll('[data-km]').forEach(b => b.classList.toggle('on', Number(b.dataset.km) === T.km));
  $('kmNote').textContent = `相當於全長約 ${(T.km / .3).toFixed(1)} 公里的比賽（異次元占全程的三成）。`;
  $('speed').value = T.speed; $('speedOut').textContent = T.speed + ' km/h'; $('seedOut').textContent = T.seed;
  $('seedNote').textContent = T.theme === 'sky' ? '換代號會換兩旁的風景；天空之城的軌道固定不變。' : '換代號會換兩旁的風景；軌道走法相同，只有左右方向、起伏和彎幅會變。';
  $('pauseBtn').textContent = tour?.paused ? '▶ 繼續' : '⏸ 暫停'; $('pauseBtn').classList.toggle('on', !!tour?.paused);
  $('seatBtn').textContent = tour?.seat ? '🎥 坐在車上' : '🎥 跟在車後';
  if (mode === 'rift') $('note').textContent = `${RIFT_CARDS[T.theme]?.[0] || ''} ${RIFT_THEMES[T.theme].name}：${T.km} 公里的異次元路線，看到的軌道、風景、收集品和主題大事件都和比賽時一樣。`;
}
async function loadTour() {
  tour ??= new RiftTour(scene);
  const at = tour.ready ? tour.s / tour.length : 0;
  tour.speed = T.speed; loading = true; tourPanel();
  $('cover').innerHTML = `<p>正在打開${RIFT_THEMES[T.theme].name}…</p><small></small>`; $('cover').classList.remove('hidden');
  await new Promise(r => setTimeout(r, 30));   // 先讓「正在打開」畫出來
  try {
    if (!await tour.load(T.theme, T.km, T.seed)) return;
    if (at > 0 && at < .98) tour.seek(at * tour.length);   // 換主題、換長度時停在同樣的進度，方便比較
    ambience(sound ? T.theme : null);
    loading = false; $('cover').classList.add('hidden');
  } catch (e) { console.error(e); $('cover').innerHTML = `<p>⚠ 打不開這個異次元</p><small>${e?.message || e}</small>`; }
}
function setMode(m) {
  if (mode === 'rift' && m !== 'rift') { ambience(null); tour?.leave(); loading = false; $('cover').classList.add('hidden'); }
  if (mode === 'show' && m !== 'show') { show?.leave(); scene.build && scene.snapCameras(); }
  mode = m; tourPanel();
  if (m !== 'items') {
    itemFx.clear(); screenFx.reset(); screenFx.update(0, 0); bigShow.clear(); bigShow.update(0); $('pops').innerHTML = ''; $('tags').innerHTML = '';
    $('slot').classList.add('hidden'); $('mockQuiz').classList.add('hidden');
    if (m === 'rift') loadTour(); else if (m === 'show') { show ??= new ShowTour(scene, { ui: $('showUi'), stage: $('stage'), note: s => { $('note').textContent = s; } }); show.sound = sound; show.enter(); } else openZoo();
  } else { setView(view); start(cur || 'mushroom'); }
}
let dragAt = false;
function tourTick(dt) {
  if (loading || !tour?.ready) return;
  tour.frame(dt);
  const km = tour.s / 1000, all = tour.length / 1000;
  $('hudSpeed').textContent = tour.paused ? 0 : T.speed; $('hudAt').textContent = `${km.toFixed(2)}／${all.toFixed(1)} 公里`;
  $('atOut').textContent = `${km.toFixed(2)} 公里`; if (!dragAt) $('at').value = Math.round(tour.s / tour.length * 1000);
}

/* ---------- 生物圖鑑 ---------- */
let zoo = null, zooAt = null, zooWork = 0;   // zooWork：換場景時讓前一批縮圖停下來
const Z = { scene: 'earth', sort: 'down' }, thumbs = new Map();
const sceneOf = b => BEAST_SCENES[b.scene];
const lengthText = b => { const [a, c] = beastRange(b).map(metres); return a === c ? `${a} 公尺` : `${a}～${c} 公尺`; };
const zooList = () => zoo.list.filter(b => Z.scene === 'all' || b.scene === Z.scene).sort((a, b) => { const d = beastRange(a).reduce((x, y) => x + y) - beastRange(b).reduce((x, y) => x + y); return (Z.sort === 'up' ? d : -d) || a.code.localeCompare(b.code); });
function openZoo() {
  const first = !zoo; zoo ??= new Bestiary(scene);
  if (first) { const b = zoo.list.find(x => x.id === q.get('beast')); if (b) { Z.scene = b.scene; zooAt = b; } }
  zooScene(Z.scene, zooAt);
}
function zooButtons() {
  const count = id => zoo.list.filter(b => id === 'all' || b.scene === id).length;
  $('zooScenes').innerHTML = [...Object.entries(BEAST_SCENES), ['all', { icon: '📚', name: '全部', colour: '#ffd34d' }]].map(([id, s]) => `<button type="button" data-zscene="${id}" class="${id === Z.scene ? 'on' : ''}" style="--c:${s.colour}">${s.icon} ${s.name} <small>${count(id)}</small></button>`).join('');
  document.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('on', b.dataset.sort === Z.sort));
}
/* 換場景：先量好每一隻的長度才排得出順序，再一張一張補縮圖 */
async function zooScene(id, want = null) {
  Z.scene = id; zooButtons();
  const work = ++zooWork, mine = zoo.list.filter(b => id === 'all' || b.scene === id);
  if (!mine.length) { $('zooList').innerHTML = ''; $('zooNote').textContent = NO_BEASTS[id] || '這個場景目前沒有生物。'; return; }
  $('zooNote').textContent = '正在量每一隻的長度…'; $('zooList').innerHTML = '';
  for (const b of mine) if (!b.size) { try { await zoo.build(b); } catch (e) { console.warn('生物模型沒有載入', b.name, e); b.broken = true; } if (work !== zooWork) return; }
  zooCards();
  const list = zooList(), pick = want && list.includes(want) ? want : zooAt && list.includes(zooAt) ? zooAt : list.find(b => !b.broken);
  if (pick) await zooShow(pick);
  for (const b of zooList()) {
    if (work !== zooWork || mode !== 'zoo') return;
    if (b.preview || b.broken || thumbs.has(b.id)) continue;
    const c = document.createElement('canvas'); c.width = 240; c.height = 180;
    await zoo.thumb(b, c); thumbs.set(b.id, c);
    $('zooList').querySelector(`[data-beast="${b.id}"] .pic`)?.replaceWith(Object.assign(c, { className: 'pic' }));
    await new Promise(r => setTimeout(r));
  }
}
function zooCards() {
  const list = zooList();
  $('zooNote').textContent = `${list.length} 種。長度是遊戲裡的實際大小（頭到尾；企鵝、水母量高度，螃蟹量寬度，植物岩石量最長的一邊）。點縮圖看放大圖和動作。`;
  $('zooList').replaceChildren(...list.map(b => {
    const el = document.createElement('button'); el.type = 'button'; el.dataset.beast = b.id; el.style.setProperty('--c', sceneOf(b).colour); el.classList.toggle('on', b === zooAt);
    const pic = thumbs.get(b.id) || Object.assign(document.createElement(b.preview ? 'img' : 'canvas'), b.preview ? { src: b.preview, alt: '', loading: 'lazy' } : { width: 240, height: 180 }); pic.className = 'pic';
    el.append(pic); el.insertAdjacentHTML('beforeend', `<b>${b.name}</b><span>${b.broken ? '⚠ 讀不到模型' : lengthText(b)}</span><small>${b.code}</small>`);
    el.onclick = () => { unlockAudio(); zooShow(b); };
    return el;
  }));
}
async function zooShow(b) {
  zooAt = b;
  document.querySelectorAll('[data-beast]').forEach(e => { const on = e.dataset.beast === b.id; e.classList.toggle('on', on); if (on) e.scrollIntoView({ block: 'nearest' }); });
  try { if (!await zoo.show(b)) return; } catch (e) { console.warn(e); $('note').textContent = `⚠ 「${b.name}」的模型讀不到，請檢查網路後再點一次。`; return; }
  zooPanel();
}
let zooOpen = false;   // 詳細資料平常收起來，只留一行名字，不擋模型
function zooPanel() {
  const { b, o } = zoo.current, k = (b.s[0] + b.s[1]) / 2, [w, h, l] = b.size.map(v => metres(v * k)), S = sceneOf(b), row = (t, d) => `<dt>${t}</dt><dd>${d}</dd>`;
  $('zooInfo').classList.toggle('open', zooOpen);
  $('zooInfo').innerHTML = `<div class="bar"><b>${b.name}</b><strong>${lengthText(b)}</strong><button type="button" id="zooMore" aria-expanded="${zooOpen}">${zooOpen ? '✕ 收起' : 'ⓘ 詳細'}</button></div>` + (zooOpen ? `<dl>${row('編號', `${b.code}（${S.icon} ${S.name}）`)}${row('種類', b.what)}${row('大小', `寬 ${w} × 高 ${h} × 長 ${l} 公尺${b.s[0] === b.s[1] ? '' : '（中間大小）'}`)}${row('動作', b.action)}${row('來源', o.motion)}${row('出現', b.where)}${row('模型', b.from + (o.triangles ? `，${Math.round(o.triangles).toLocaleString()} 個三角形${o.note || ''}` : ''))}</dl><button type="button" id="zooCopy">📋 複製編號和名字</button>` : '');
  const idle = (b.clips || []).some(c => /沒用到/.test(c[2]));
  const slid = $('zooClips').dataset.of === b.id ? $('zooClips').scrollLeft : 0; $('zooClips').dataset.of = b.id;   // 手機上動作排成一列，重畫後停在原來滑到的地方
  $('zooClips').innerHTML = (b.clips || []).map(([id, name, note]) => `<button type="button" data-clip="${id}" title="${note}" class="${zoo.clip === id ? 'on' : ''} ${/沒用到/.test(note) ? 'spare' : ''}">${name}</button>`).join('') + (idle ? '<span>斜線底＝遊戲沒用到</span>' : '');
  $('zooClips').scrollLeft = slid;
  $('zooMany').classList.toggle('hidden', !(b.crowd?.length > 1)); $('zooMany').textContent = zoo.many ? '👤 看一隻' : '👥 看一群';
  $('zooBones').classList.toggle('hidden', !o.skeleton); $('zooBones').classList.toggle('on', zoo.showBones); $('zooBones').textContent = `🦴 ${zoo.showBones ? '隱藏' : '顯示'}骨骼`;
  $('zooCart').classList.toggle('on', zoo.showCart); $('zooSlow').classList.toggle('on', zoo.rate < 1);
  $('zooPause').textContent = zoo.paused ? '▶ 繼續' : '⏸ 暫停'; $('zooPause').classList.toggle('on', zoo.paused);
  $('note').textContent = `${S.icon} ${b.name}：地板每格 ${zoo.step} 公尺。按住滑鼠拖曳轉方向，滾輪拉近拉遠，點兩下回正，左右鍵換一隻。`;
  zoo.frame(0); zooInset();
}
/* 量資料卡和按鈕列佔掉多少地方，模型擺在剩下的空間正中央 */
function zooInset() {
  if (mode !== 'zoo' || !zoo?.current) return;
  const s = $('stage').getBoundingClientRect(), c = $('zooInfo').getBoundingClientRect(), b = document.querySelector('.iv-zbar').getBoundingClientRect();
  const under = { l: 0, t: c.bottom - s.top, r: 0, b: s.bottom - b.top }, beside = { ...under, l: c.right - s.left, t: 0 };   // 擺在卡片下方或右邊，看哪邊能放得比較大
  zoo.inset = zooOpen && zoo.frameSize && zoo.distance(zoo.frameSize, beside, .3) < zoo.distance(zoo.frameSize, under, .3) ? beside : under;
}
addEventListener('resize', () => requestAnimationFrame(zooInset));
function zooStep(d) { const list = zooList().filter(b => !b.broken); if (list.length) zooShow(list[(list.indexOf(zooAt) + d + list.length) % list.length]); }

function tick(dt) {
  if (mode === 'zoo') { zoo?.frame(dt / rate); return; }
  if (mode === 'show') { show?.frame(dt / rate); return; }
  if (mode === 'rift') { tourTick(dt / rate); return; }
  if (!sim) return;
  if (clock < over) clock += dt; else if (loop && (gap += dt) > .8) { const ids = Object.keys(DEMOS); start(ids[(ids.indexOf(cur) + 1) % ids.length]); return; }
  else if (!loop) { clock += dt * .999; if (clock > over + 40) start(cur); }   // 播完繼續開，開太遠就回頭
  sim.advance(clock);
  const list = [0, 1, 2].map(g => sim.state(g, clock));
  list.forEach((s, g) => scene.setLane(g, { present: true, distance: s.distance, speed: s.speed, tier: s.tier, finished: s.finished !== null, coast: s.coast, tag: view === 'big' ? null : { title: TEAMS[g].name, sub: Math.round(s.speed) + ' km/h', colour: TEAMS[g].colour } }));
  const rects = scene.viewRects();
  $('tags').innerHTML = scene.views.map((v, i) => { const s = list[v.index], T = TEAMS[v.index]; return `<div class="t" style="left:${rects[i].x}px;width:${rects[i].width}px;color:${T.colour}">${T.name}<small>${Math.round(s.speed)} km/h${s.tier ? ' · JET ' + s.tier : ''}</small></div>`; }).join('');
  const D = DEMOS[cur];
  if (D?.level && clock >= USE && once('level')) { screenFx.grade(D.level, LEVELS[D.level > 0 ? 1 : 0]); play(D.level > 0 ? 'levelup' : 'leveldown'); }
  if (view === 'big') host(clock); else tablet(clock);
  scene.frame(dt, clock);
  if (view === 'big') bigShow.update(dt); else screenFx.update(dt, list[mine()].tier);
  for (const a of document.getAnimations()) if (a.playbackRate !== rate) a.playbackRate = rate;
}

/* 各冊題庫數量：讀 question-bank 的 books.json 與每個單元的題目檔，依冊列出（簡單／中等／困難） */
async function banks() {
  const box = $('banks'), url = f => new URL(`../question-bank/${f}.json?v=rr41`, import.meta.url);
  try {
    const books = await (await fetch(url('books'))).json(), topics = [...new Set(books.flatMap(b => b.units.map(u => u.topic)))], count = {};
    await Promise.all(topics.map(async t => {
      try { const j = await (await fetch(url(t))).json(), qs = Array.isArray(j) ? j : j.questions || []; count[t] = [1, 2, 3].map(l => qs.filter(q => q.level === l).length); }
      catch { count[t] = null; }
    }));
    const sum = list => list.reduce((a, c) => a.map((x, i) => x + (c?.[i] || 0)), [0, 0, 0]), all = a => a[0] + a[1] + a[2];
    const lv = a => `${LEVELS[0]} ${a[0]}・${LEVELS[1]} ${a[1]}・${LEVELS[2]} ${a[2]}`;
    box.innerHTML = books.map(b => {
      const per = sum(b.units.map(u => count[u.topic]));
      return `<details><summary>${b.name}<small>${b.source || ''}</small><b>${all(per)} 題</b></summary><div class="lv">${lv(per)}</div><table>${b.units.map(u => {
        const c = count[u.topic];
        return `<tr><td>${u.label}</td><td>${c ? `${all(c)} 題 <small>(${c.join('/')})</small>` : '<span class="err">讀不到</span>'}</td></tr>`;
      }).join('')}</table></details>`;
    }).join('') + `<p class="sum">括號內是簡單／中等／困難的題數。同一個單元在兩冊都有時（例如 3A、3B 的向量），兩冊各算一次。</p>`;
  } catch (e) { box.innerHTML = `<span class="err">讀不到題庫：${e.message}</span>`; }
}

async function boot() {
  buttons(); tourButtons(); tourPanel(); setVolume(.7); banks();
  scene = new RaceScene($('scene'), { views: [0], camera: cam, fx: [0], quality: 'mid' });
  scene.onError = e => { $('cover').classList.remove('hidden'); $('cover').innerHTML = `<p>⚠ ${e.message}</p>`; };
  screenFx = new ScreenFx($('stage')); screenFx.onJet = n => play('jet' + n);
  bigShow = new ItemShow($('stage'), $('scene')); itemFx = new ItemFx(scene);
  await scene.init(); scene.setResolution(1);
  const m = scene.manifest, map = mapOf({ ...DEFAULTS, seed: 'ITEMS', length: 3, stations: 2, elevation: 25, rift: 0, mix: [{ biome: 'Pastoral', percent: 60 }, { biome: 'Hills', percent: 40 }], airshow: false });
  await scene.build(map, [1, 2, 3].map(i => driverForSeat(m, i)), (p, text) => { $('cover').querySelector('small').textContent = `${Math.round(p * 100)}% ${text || ''}`; }, { density: 1000, view: 300 });
  scene.mode = 'race'; scene.afterPlace = () => itemFx.update(sim, clock);
  sim0 = true; $('cover').classList.add('hidden');
  setView(view); start(DEMOS[q.get('card')] ? q.get('card') : 'mushroom');
  if (mode !== 'items') setMode(mode);
  if (mode === 'show' && ['start', 'pass', 'finish', 'podium', 'picker'].includes(q.get('show'))) show.play(q.get('show'));
  let last = performance.now();
  const frame = now => { requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000) * rate; last = now; if (!document.hidden) tick(dt); };
  requestAnimationFrame(frame);
}
$('viewSeg').onclick = e => { const b = e.target.closest('[data-view]'); if (b && sim0) { unlockAudio(); setView(b.dataset.view); start(cur); } };
$('rateSeg').onclick = e => { const b = e.target.closest('[data-rate]'); if (b) { rate = Number(b.dataset.rate); refresh(); } };
$('camBtn').onclick = () => { cam = cam === 'chase' ? 'aerial' : 'chase'; if (sim0) setView(view); };
$('loopBtn').onclick = () => { unlockAudio(); loop = !loop; refresh(); };
$('soundBtn').onclick = () => { unlockAudio(); sound = !sound; if (mode === 'rift') ambience(sound ? T.theme : null); if (mode === 'show') show?.setSound(sound); refresh(); };
$('replayBtn').onclick = () => { unlockAudio(); start(cur); };
addEventListener('keydown', e => { if (e.code === 'Space' && sim0) { e.preventDefault(); if (mode === 'show') return; if (mode === 'rift') $('pauseBtn').click(); else if (mode === 'zoo') $('zooPause').click(); else start(cur); } if (mode === 'zoo' && zoo && /^Arrow(Left|Right)$/.test(e.code)) { e.preventDefault(); zooStep(e.code === 'ArrowLeft' ? -1 : 1); } });
addEventListener('keyup', e => { if (e.code === 'Space') e.preventDefault(); });   // 按鈕有焦點時，空白鍵不要再按一次
$('modeSeg').onclick = e => { const b = e.target.closest('[data-mode]'); if (b && sim0 && b.dataset.mode !== mode) { unlockAudio(); setMode(b.dataset.mode); } };
$('kmSeg').onclick = e => { const b = e.target.closest('[data-km]'); if (b) { T.km = Number(b.dataset.km); loadTour(); } };
$('speed').oninput = e => { T.speed = Number(e.target.value); if (tour) tour.speed = T.speed; tourPanel(); };
$('at').oninput = e => { dragAt = true; tour?.seek(Number(e.target.value) / 1000 * tour.length); };
$('at').onchange = () => { dragAt = false; };
$('spots').onclick = e => { const b = e.target.closest('[data-spot]'); if (b && tour?.ready) { tour.recentre(); tour.seek(Number(b.dataset.spot) * tour.length); } };
$('pauseBtn').onclick = () => { if (tour) { tour.paused = !tour.paused; tourPanel(); } };
$('againBtn').onclick = () => tour?.seek(0);
$('seatBtn').onclick = () => { if (tour) { tour.seat = !tour.seat; tourPanel(); } };
$('centreBtn').onclick = () => tour?.recentre();
$('diceBtn').onclick = () => { T.seed = newSeed(); loadTour(); };
$('zooScenes').onclick = e => { const b = e.target.closest('[data-zscene]'); if (b) zooScene(b.dataset.zscene); };
$('zooSort').onclick = e => { const b = e.target.closest('[data-sort]'); if (b) { Z.sort = b.dataset.sort; zooButtons(); if (zooList().length && zooList().every(x => x.size || x.broken)) zooCards(); } };
$('zooClips').onclick = e => { const b = e.target.closest('[data-clip]'); if (b) { zoo.play(b.dataset.clip); zooPanel(); } };
$('zooMany').onclick = () => { zoo.many = !zoo.many; zoo.floor(); zooPanel(); };
$('zooCart').onclick = () => { zoo.showCart = !zoo.showCart; zooPanel(); };
$('zooBones').onclick = () => { zoo.showBones = !zoo.showBones; zooPanel(); };
$('zooSlow').onclick = () => { zoo.rate = zoo.rate < 1 ? 1 : .25; zooPanel(); };
$('zooPause').onclick = () => { zoo.paused = !zoo.paused; zooPanel(); };
$('zooPrev').onclick = () => zooStep(-1); $('zooNext').onclick = () => zooStep(1);
$('zooInfo').onclick = async e => {
  if (e.target.id === 'zooMore') { zooOpen = !zooOpen; zooPanel(); return; }
  if (e.target.id !== 'zooCopy') return;
  const { b } = zoo.current, text = `${b.code} ${b.name}（${sceneOf(b).name}，長 ${lengthText(b)}）`;
  try { await navigator.clipboard.writeText(text); e.target.textContent = '✅ 已複製'; } catch { e.target.textContent = text; }   // 不能用剪貼簿時直接顯示，讓人自己選取
};
{ // 滑鼠（或手指）拖曳轉鏡頭
  const c = $('scene'); let last = null;
  c.addEventListener('pointerdown', e => { if (mode === 'items' || e.button > 0) return; last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); c.classList.add('drag'); });
  c.addEventListener('pointermove', e => { if (last && mode === 'show') { show?.drag(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY]; return; } if (last && mode === 'zoo') { zoo?.look((e.clientX - last[0]) * .008, (e.clientY - last[1]) * .008); last = [e.clientX, e.clientY]; return; } if (!last || !tour) return; const k = 2.6 / Math.max(300, c.clientHeight) / tour.zoom; tour.look(-(e.clientX - last[0]) * k, -(e.clientY - last[1]) * k); last = [e.clientX, e.clientY]; });
  const end = () => { last = null; c.classList.remove('drag'); };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('dblclick', () => { if (mode === 'rift') tour?.recentre(); else if (mode === 'zoo') zoo?.recentre(); });
  c.addEventListener('wheel', e => { if (mode === 'show' && (show?.model || scene.pilot)) { e.preventDefault(); show.wheel(e.deltaY); return; } if (mode === 'zoo' && zoo) { e.preventDefault(); zoo.zoom = Math.min(6, Math.max(.35, zoo.zoom * Math.exp(-e.deltaY * .0012))); return; } if (mode !== 'rift' || !tour) return; e.preventDefault(); tour.zoom = Math.min(4, Math.max(.6, tour.zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
}
/* 測試用：window.__iv */
window.__iv = { get show() { return show; }, get tour() { return tour; }, get zoo() { return zoo; }, zooScene, zooShow, setMode, DEMOS, start, setView, get sim() { return sim; }, get scene() { return scene; }, get clock() { return clock; }, get screenFx() { return screenFx; }, get itemFx() { return itemFx; }, get bigShow() { return bigShow; }, step(secs, dt = 1 / 30) { for (let s = 0; s < secs; s += dt) tick(dt); }, set rate(r) { rate = r; } };
boot().catch(e => { console.error(e); $('cover').innerHTML = `<p>⚠ 無法顯示 3D 畫面</p><small>${e?.message || e}</small>`; });
