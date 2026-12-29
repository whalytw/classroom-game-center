/* 滾球迷宮 — 開發者檢視工具：主題、畫風、關卡（星等與機關篩選、4／9 張預覽）、球、動作、尺寸與來源 */
import { View, THEMES, THEME_IDS, STYLES, BALLS, thumb } from './tm-scene.js?v=tm20';
import { levelAt, infoOf, gearOf, DECK, starText, starHTML, starOf, levelsOf, STARS, FAMS, GEARS, LEVEL_N, Q_OPTS, qOf, NEEDS, needOf, BALL_R, HOLE_R, PORTAL_R, GUARD_R, OFFS, segDist } from './tm-levels.js?v=tm20';
import { PETS, PET_NAMES, petPick, petFile, petOf, PET_K } from './tm-guard-view.js?v=tm20';
import { GUARD } from './tm-guard.js?v=tm20';
import { FX } from './tm-fx.js?v=tm20';
import { Play } from './tm-game.js?v=tm20';
import { Show, TRANS, CHEERS, OUT, FLY, LAND, LOOP } from './tm-show.js?v=tm20';
import { Input } from './tm-input.js?v=tm20';
import { plateAt } from './tm-physics.js?v=tm20';
import { Thumbs } from './tm-thumbs.js?v=tm20';
import { unlock, setVolume, track, warm, sfx, music, roll } from './tm-audio.js?v=tm20';
import { SLOTS } from './tm-sfx.js?v=tm20';
import { EyePad, DIPS } from './tm-eye.js?v=tm20';
import { INERTIAS, inertiaName } from './tm-common.js?v=tm20';
import { bankTable } from '../../question-bank/bank-table.js?v=qb1';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
let style = STYLES[q.get('style')] ? q.get('style') : 'pencil', cols = [1, 4, 9].includes(Number(q.get('grid'))) ? Number(q.get('grid')) : 1, gear = '', page = 0, stars = new Set((q.get('star') || '').split(',').map(Number).filter(k => STARS.includes(k))); if (!stars.size) STARS.forEach(k => stars.add(k));
const view = new View($('view'), { style }), thumbs = new Thumbs(720, 450), input = new Input($('stick')), say = t => { $('msg').textContent = t; };
let theme = THEME_IDS.includes(q.get('theme')) ? q.get('theme') : 'wood', n = Math.min(LEVEL_N, Math.max(1, Number(q.get('level')) || (stars.size < 10 ? levelsOf([...stars][0])[0] : 5))), ball = Number(q.get('ball')) || 0, need = 'std', qn = 0, mode = '', t0 = 0, off = [];
const play = new Play(view, () => mode === 'play' ? input.read() : { x: 0, y: 0 }, { station: () => { say('中繼站：檢視工具直接算答對'); play.answer(true); }, goal: () => say(`過關！掉落 ${play.falls} 次`), fall: () => say('掉下去了，3 秒後回到存檔點'), count: k => { if (k) say(k); else say(''); }, key: () => say('按鈕按下，門打開幾秒'), shut: () => say('門關上了'), jump: () => say('彈過去了'), lock: () => { sfx('lock'); say('穿過一扇門，同組的其他門關上 15 秒'); }, free: () => { sfx('free'); say('連鎖門重新打開'); }, spot: () => { sfx('spot'); say('守衛發現球：停下、冒驚嘆號 1 秒'); }, rush: () => { sfx('rush'); say('守衛朝球直線衝撞'); }, slam: () => { sfx('slam'); say(`撞飛了！守衛頭暈 ${GUARD.rest} 秒，這時可以穿過牠`); }, thud: () => { sfx('thud'); say('守衛撞到牆，頭暈'); }, gem: () => { sfx('gem'); say('拿到星星'); }, near: () => { sfx('near'); say('快掉下去了！'); }, phew: () => { sfx('phew'); say('好險！'); }, land: () => sfx('land'), bump: v => sfx('bump', v, { mat: BALLS[ball][5] }), roll: (v, gr) => roll(v, BALLS[ball][5], gr) }, new FX(view));
/* 視角：畫面上的面板和學生平板是同一個；左邊的選單也能設 */
const eye = new EyePad($('eye'), view, { on: () => pose() }), pose = () => { $('dip').value = eye.d; $('zoomK').value = eye.z.toFixed(1); }, sides = () => { input.sync(); $('eye').classList.toggle('right', input.left); const m = $('eye').offsetWidth + 16; view.tray = cols > 1 ? 0 : input.left ? m : -m; };
$('dip').innerHTML = DIPS.map(d => `<option value="${d}">${d} 度${d === 90 ? '（預設，正上方）' : ''}</option>`).join(''); $('zoomK').innerHTML = Array.from({ length: 11 }, (_, i) => `<option>${(1 + i / 10).toFixed(1)}</option>`).join(''); $('dip').onchange = e => eye.setDip(Number(e.target.value)); $('zoomK').onchange = e => eye.setZoom(Number(e.target.value)); pose();
$('inertia').innerHTML = INERTIAS.map(v => `<option value="${v}"${v ? '' : ' selected'}>${inertiaName(v)}</option>`).join(''); $('inertia').onchange = e => { play.setInertia(Number(e.target.value)); say(`球的慣性：${inertiaName(play.inertia)}，按「試玩」比較手感`); };
$('side').onchange = e => { input.left = e.target.value === 'left'; sides(); if (mode !== 'play') $('stick').classList.add('hidden'); };
/* 關卡元素：和教師設定的「關卡元素」相同 */
const setOff = L => { off = Object.keys(OFFS).filter(k => L.includes(k)); $('offs').querySelectorAll('input').forEach(b => { b.checked = !off.includes(b.value); }); refilter(); load(); };
$('offs').innerHTML = Object.entries(OFFS).map(([k, [t]]) => `<label><input type="checkbox" value="${k}" checked>${t}</label>`).join(''); $('offs').onchange = () => setOff([...$('offs').querySelectorAll('input')].filter(b => !b.checked).map(b => b.value)); document.querySelectorAll('[data-offs]').forEach(b => { b.onclick = () => setOff(b.dataset.offs ? Object.keys(OFFS) : []); });
/* 過關轉場與終點慶祝：每一種都能單獨播；轉場接到清單裡的下一關 */
addEventListener('pointerup', unlock, { capture: true }); $('vol').oninput = e => setVolume(e.target.value / 100);
const show = new Show(view, play, () => {}, { track, warm }), acts = (box, list, extra) => { $(box).innerHTML = Object.entries(list).map(([id, x]) => `<button data-id="${id}">${x.name}</button>`).join('') + extra; };
acts('trans', TRANS, '<button data-id="*">連播 16 種</button>'); acts('cheers', CHEERS, '<button data-id="*">連播 10 種</button><button data-id="">停止</button>'); let chain = 0;
async function trans(ids) { const my = ++chain; for (const id of ids) { if (play.phase === 'load') return; mode = ''; view.showGoal(true, true); play.home(); const L = list.length > 1 ? list : levelsOf(1), m = L[(L.indexOf(n) + 1) % L.length], lv = levelAt(m, qOf(m, qn), off); view.setBallAt({ x: play.lv.goal[0], y: play.lv.goal[1] }); say(`過關轉場：${TRANS[id].name}（${(OUT + FLY + LAND).toFixed(1)} 秒）`); if (!await show.transit(lv, at => play.load(lv, theme, needOf(lv.stations.length, need), {}, at), id) || my !== chain) return; play.phase = 'ready'; n = m; $('level').value = n; info(); if (ids.length > 1) await new Promise(r => setTimeout(r, 500)); if (my !== chain) return; } }
$('trans').onclick = e => { const id = e.target.dataset.id; if (id) trans(id === '*' ? Object.keys(TRANS) : [id]); };
$('cheers').onclick = e => { const id = e.target.dataset.id; if (id == null) return; chain++; mode = ''; if (!id) { play.stop(); load(); return; } show.cheer(id === '*' ? undefined : id); say(`終點慶祝：${id === '*' ? '10 種輪流' : CHEERS[id].name}（每段 ${LOOP} 秒）`); };
/* 聲音試聽：12 首背景音樂、短音效 */
const SFX_NAME = { tick: '倒數', go: '開始', land: '落地', port: '傳送', pop: '出題', ding: '答對', bonk: '答錯', fall: '掉落', open: '終點出現', goal: '過關', end: '時間到', key: '踩按鈕', shut: '門關上', jump: '彈跳墊', lock: '連鎖門關上', free: '連鎖門打開', spot: '守衛發現', rush: '守衛衝刺', slam: '被守衛撞', thud: '守衛撞牆', gem: '拿星星', metal: '撞牆：金屬', glass: '撞牆：玻璃', wood: '撞牆：木頭', rubber: '撞牆：橡膠', soft: '撞牆：雪', near: '差點掉洞', phew: '好險', star: '計分星星', record: '新紀錄', badge: '得到收藏', over: '超越', lead: '新的第一名', flag: '過一關' };
$('songs').innerHTML = THEME_IDS.map(id => `<button data-id="${id}">${THEMES[id].name}</button>`).join('') + '<button data-id="">停止</button><button data-fast>最後 30 秒加快</button><button data-duck>答題時變悶</button>'; let song = '', fast = false, duck = false;
$('songs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('fast' in b.dataset) fast = !fast; else if ('duck' in b.dataset) duck = !duck; else song = b.dataset.id; $('songs').querySelectorAll('button').forEach(x => x.classList.toggle('on', 'fast' in x.dataset ? fast : 'duck' in x.dataset ? duck : !!song && x.dataset.id === song)); music(song || null, { fast, duck }); };
$('sfxs').innerHTML = Object.keys(SFX_NAME).map(k => `<button data-id="${k}">${SFX_NAME[k]}</button>`).join(''); $('sfxs').onclick = e => { const id = e.target.dataset.id; if (id) sfx(id); };
$('theme').innerHTML = THEME_IDS.map(id => `<option value="${id}">${THEMES[id].name}</option>`).join('');
$('style').innerHTML = Object.entries(STYLES).map(([id, t]) => `<option value="${id}">${t.name}</option>`).join(''); $('style').value = style;
$('gear').innerHTML = '<option value="">不限機關</option>' + ['立體', '傳送點', '風扇', ...GEARS].map(g => `<option>${g}</option>`).join('');
$('stars').innerHTML = STARS.map(k => `<label title="${k} 星"><input type="checkbox" value="${k}">${starHTML(k)}</label>`).join('');
/* 篩選後的關卡；一頁 4 或 9 張縮圖，點一張就切到單張 */
let list = [];
function filter() {
  list = [...stars].sort((a, b) => a - b).flatMap(levelsOf).filter(i => !gear || gearOf(i, off).split('・').includes(gear)); $('stars').querySelectorAll('input').forEach(b => { b.checked = stars.has(Number(b.value)); });
  $('level').innerHTML = STARS.map(k => { const L = list.filter(i => starOf(i) === k); return L.length ? `<optgroup label="${starText(k)}（${L.length} 關）">${L.map(i => `<option value="${i}">${i} 號 ${FAMS[infoOf(i).f]}${gearOf(i, off) && '・' + gearOf(i, off)}</option>`).join('')}</optgroup>` : ''; }).join('') || '<option>沒有符合的關卡</option>'; $('level').value = n;
}
function gallery() {
  $('mode').querySelectorAll('button').forEach(b => b.classList.toggle('on', Number(b.dataset.m) === cols)); const on = cols > 1; $('gal').classList.toggle('hidden', !on); $('view').classList.toggle('hidden', on); $('msg').classList.toggle('hidden', on); $('eye').classList.toggle('hidden', on); $('prev').textContent = on ? '◀ 上一頁' : '◀ 上一關'; $('next').textContent = on ? '下一頁 ▶' : '下一關 ▶'; if (!on) { thumbs.clear(); return; }
  const P = Math.max(1, Math.ceil(list.length / cols)); page = Math.min(P - 1, Math.max(0, page)); $('pgText').textContent = `第 ${page + 1}／${P} 頁，符合 ${list.length} 關`; $('pgPrev').disabled = !page; $('pgNext').disabled = page >= P - 1; thumbs.clear(); $('cards').className = 'g' + cols;
  $('cards').innerHTML = list.slice(page * cols, (page + 1) * cols).map(i => `<button data-n="${i}" class="${i === n ? 'on' : ''}"><img data-lv="${i}" data-theme="${theme}" data-style="${style}" data-off="${off}" alt=""><span><b>${i} 號 ${FAMS[infoOf(i).f]}</b><em class="${starOf(i) > 5 ? 'hi' : ''}">★${starOf(i)}</em><small>${gearOf(i, off)}</small></span></button>`).join('') || '<p>沒有符合的關卡，請多勾幾個星等或改成不限機關。</p>'; thumbs.watch($('cards'));
}
const turn = d => { if (cols > 1) { page += d; gallery(); return; } const i = list.indexOf(n), j = i < 0 ? 0 : (i + d + list.length) % list.length; if (list[j]) { n = list[j]; load(); } };
const refilter = () => { filter(); page = Math.max(0, Math.floor(list.indexOf(n) / cols)); if (cols === 1 && list.length && !list.includes(n)) { n = list[0]; load(); } gallery(); };
$('stars').onchange = e => { const k = Number(e.target.value); if (e.target.checked) stars.add(k); else stars.delete(k); refilter(); }; document.querySelector('[data-all]').onclick = () => { STARS.forEach(k => stars.add(k)); refilter(); }; document.querySelector('[data-none]').onclick = () => { stars.clear(); refilter(); };
$('gear').onchange = e => { gear = e.target.value; refilter(); }; $('prev').onclick = $('pgPrev').onclick = () => turn(-1); $('next').onclick = $('pgNext').onclick = () => turn(1);
$('mode').onclick = e => { const m = Number(e.target.dataset.m); if (m) { cols = m; page = Math.max(0, Math.floor(list.indexOf(n) / cols)); gallery(); if (m === 1) load(); } };
$('cards').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { n = Number(b.dataset.n); cols = 1; gallery(); load(); } };
$('style').onchange = e => { style = e.target.value; load(); gallery(); };
$('qn').innerHTML = Q_OPTS.map(i => `<option value="${i}">${i ? i + ' 題' : '依星級'}</option>`).join('');
$('need').innerHTML = Object.entries(NEEDS).map(([k, v]) => `<option value="${k}"${k === need ? ' selected' : ''}>答對${v}</option>`).join('');
$('balls').innerHTML = BALLS.map((b, i) => `<button data-b="${i}" title="${b[0]}"><img src="${thumb(i)}" alt="${b[0]}"></button>`).join('');
async function load() {
  if (demo) showDemo(demo);
  mode = ''; chain++; play.stop(); $('theme').value = theme; $('level').value = n; view.style = style; view.setBall(ball); $('balls').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === ball));
  const lv = levelAt(n, qOf(n, qn), off); $('stick').classList.add('hidden'); if (!await play.load(lv, theme, needOf(lv.stations.length, need))) return; info(); say(`${THEMES[theme].name}（${STYLES[style].name}）｜${n} 號迷宮 ${starText(lv.star)}`);
}
function info() {
  const lv = play.lv; view.render(0); const i = view.r.info.render, rows = [['迷宮', `${FAMS[lv.f]} ${starText(lv.star)}`], ['大小', `${lv.w.toFixed(1)}×${lv.h.toFixed(1)}，共 ${lv.cells.length} 格，主線 ${lv.pathN} 格（種子 ${lv.def.seed}）`], ['中繼站', `${lv.stations.length} 站，需答對 ${play.need}`], ['傳送點', `${lv.portals.length} 對，直徑 ${PORTAL_R * 2 + .2} 格，球心進到深色區域（直徑 ${PORTAL_R * 2} 格）就會傳送`], ['立體路線', lv.deck ? `坡道 2 格、高架橋 ${lv.deck.cells.length} 格，高 ${DECK} 格` : '無'], ['電風扇', `${lv.fans.length} 台`], ['其他機關', [[lv.doors, '按鈕門', '組'], [lv.spins, '旋轉圓盤', '個'], [lv.jumps, '彈跳墊', '個'], [lv.belts, '輸送帶', '格'], [lv.ice, '冰面', '格'], [lv.sand, '沙地', '格'], [lv.plates, '移動平台', '座'], [lv.magnets, '磁鐵', '個'], [lv.gates, '連鎖門', '組'], [lv.guards, '方塊守衛', '隻']].filter(x => x[0].length).map(([a, t, u]) => `${t} ${a.length} ${u}`).join('、') || '無'], ['星星', `${lv.gems.length} 顆，答對後最多再長出 ${lv.stations.length} 顆`], ['洞／深淵', `${lv.holes.length} 個／${lv.voids.length} 格`], ['球', `${BALLS[ball][0]}，直徑 ${BALL_R * 2} 格`], ['洞', `直徑 ${HOLE_R * 2} 格`], ['三角形', i.triangles.toLocaleString()], ['繪製次數', i.calls], ...(lv.guards.length ? [['守衛', `${lv.guards.map((g, k) => PET_NAMES[petOf(theme, g, k)]).join('、')}；邊長 ${GUARD_R * 2} 格（原始模型寬 1.25，縮小成 ${PET_K.toFixed(2)} 倍）`], ['守衛視野', `往前 ${GUARD.see} 格，左右各 ${(GUARD.fov * 57.3).toFixed(0)} 度，被牆擋住`], ['守衛動作', '<span id="petInfo">讀取中</span>']] : []), ['骨骼', lv.guards.length ? '守衛沒有骨架，動作是頭、身體、四肢各自移動；其他是固定模型' : '無（全部是固定模型）'], ['來源', style === 'real' ? '自製：模型由程式產生，貼圖由自製 Blender 材質烘焙' : style === 'photo' ? '自製：模型與表面材質由程式產生，背景是自製 Blender 場景的算圖，沒有使用實拍照片' : `自製：模型由程式產生，${STYLES[style].name}貼圖由程式繪製；球的貼圖由自製 Blender 材質烘焙`], ...(lv.guards.length ? [['守衛來源', 'Kenney「Cube Pets」2.0，CC0（assets/guards/License.txt）']] : []), ['每秒畫面', '<span id="fps"></span>']];
  $('info').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); if (lv.guards.length) petFile(petOf(theme, lv.guards[0], 0)).then(f => { const el = $('petInfo'); if (el) el.textContent = f.animations.map(a => `${a.name} ${a.duration.toFixed(2)} 秒`).join('、'); let b = 0; f.scene.traverse(k => { b += k.isBone ? 1 : 0; }); if (el && b) el.textContent += `；骨骼 ${b} 根`; }).catch(() => {});
}
$('theme').onchange = e => { theme = e.target.value; load(); gallery(); }; $('level').onchange = e => { n = Number(e.target.value); load(); }; $('qn').onchange = e => { qn = Number(e.target.value); load(); }; $('need').onchange = e => { need = e.target.value; load(); };
$('balls').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { ball = Number(b.dataset.b); view.setBall(ball); if (demo) showDemo(demo); $('balls').querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i === ball)); info(); } };
document.querySelector('.acts').onclick = async e => {
  const a = e.target.dataset.act; if (!a) return; if (demo) showDemo(''); if (play.phase === 'show') { chain++; play.stop(); view.setBallAt(play.ball); } const lv = play.lv, B = play.ball;
  if (a === 'spin') { mode = mode === 'spin' ? '' : 'spin'; play.stop(); }
  if (a === 'play') { mode = 'play'; sides(); play.countdown(1); }
  if (a === 'reset') load();
  if (a === 'tour') { mode = ''; play.stop(); play.home(); say('開場導覽：下降到 45 度 → 繞中心一圈 → 回到俯視（10 秒）'); play.tour().then(ok => { if (ok) { say(''); play.stop(); } }); }
  if (a === 'skip') play.skip();
  if (a === 'goal') { view.showGoal(false); view.showGoal(true); }
  if (a === 'done') lv.stations.forEach((_, i) => view.station(i, 'done'));
  if (a === 'wait') { t0 = 15; mode = 'wait'; play.stop(); }
  if (a === 'hole' || a === 'void') { const h = a === 'hole' ? lv.holes[0] : lv.voids[0]; if (!h) return say('這一關沒有深淵'); mode = ''; B.place(h[0], h[1]); play.phase = 'play'; }
  if (a === 'deck' || a === 'drop') { if (!lv.deck) return say('這一關沒有立體路線'); mode = 'play'; input.sync(); const o = lv.deck.open.find(q => q.main), m = o.p[o.p.length >> 1], c = a === 'deck' ? lv.deck.line[0] : [m[0] - o.d[0] * .1, m[1] - o.d[1] * .1]; B.place(c[0], c[1], a === 'deck' ? 0 : 1); play.phase = 'play'; if (a === 'drop') { B.vx = o.d[0]; B.vy = o.d[1]; } return; }
  if (a === 'fan') { const f = lv.fans[0]; if (!f) return say('這一關沒有電風扇'); mode = ''; B.place(f.at[0] + f.d[0] * .3, f.at[1] + f.d[1] * .3); play.phase = 'play'; }
  if (a === 'port') { const p = lv.portals[0]; if (!p) return say('這一關沒有傳送點'); mode = ''; B.place(p[0][0], p[0][1]); play.phase = 'play'; }
  const mid = c => [c.poly.reduce((m, p) => m + p[0], 0) / c.poly.length, c.poly.reduce((m, p) => m + p[1], 0) / c.poly.length], put = (o, t, x, y, vx = 0, vy = 0) => { if (!o) return say(`這一關沒有${t}`); mode = ''; const [px, py] = x(o); B.place(px, py); B.vx = vx; B.vy = vy; play.phase = 'play'; };
  if (a === 'key') put(lv.doors[0], '按鈕門', o => o.keys[0].at); if (a === 'disc') put(lv.spins[0], '旋轉圓盤', o => [o.at[0] + .15, o.at[1]]); if (a === 'jump') put(lv.jumps[0], '彈跳墊', o => o.at); if (a === 'belt') put(lv.belts[0], '輸送帶', mid);
  if (a === 'ice') put(lv.ice[0], '冰面', mid, 0, 1, .4); if (a === 'sand') put(lv.sand[0], '沙地', mid, 0, 1, .4); if (a === 'plate') put(lv.plates[0], '移動平台', o => plateAt(o, B.T).c); if (a === 'mag') put(lv.magnets[0], '磁鐵', o => [o.at[0] + o.d[0] * .8, o.at[1] + o.d[1] * .8]); if (a === 'gem') put(lv.gems[0], '星星', o => o);
  if (a[0] === 'g' && a[1] === 'o') { const k = Number(a[2]), o = lv.gates[0], d = o?.doors[k]; if (!d) return say(o ? '這一組沒有 C 門，請換一關（36 關有）' : '這一關沒有連鎖門'); const l = Math.hypot(d.m[0] - o.at[0], d.m[1] - o.at[1]); put(o, '連鎖門', () => o.at, 0, (d.m[0] - o.at[0]) / l * 2.2, (d.m[1] - o.at[1]) / l * 2.2); }
  if (a === 'walk') { if (!lv.guards.length) return say('這一關沒有方塊守衛'); mode = 'walk'; B.place(...lv.start); play.phase = 'play'; say('守衛漫步：視野是綠色'); }
  if (a === 'spot') { const g = B.guards[0]; if (!g) return say('這一關沒有方塊守衛'); let best = null; for (let s = 0; s <= g.len; s += .1) for (const way of [1, -1]) { const [x, y, t] = g.at(s), e = way > 0 ? t : t + Math.PI; let r = 0; while (r < 3.4 && lv.isFloor(x + Math.cos(e) * r, y + Math.sin(e) * r) && lv.segsAt(x + Math.cos(e) * r, y + Math.sin(e) * r, 0).every(([p, w]) => segDist(x + Math.cos(e) * r, y + Math.sin(e) * r, p, w) > .24)) r += .1; if (!best || r > best.r) best = { r, s, way, x, y, e }; } g.reset(); g.s = best.s; g.way = best.way; g.x = best.x; g.y = best.y; g.dir = best.e; const r = Math.max(1, best.r - .15); put(g, '方塊守衛', () => [best.x + Math.cos(best.e) * r, best.y + Math.sin(best.e) * r]); B.grace = 0; }
  if (a === 'grow') { B.grown = 0; view.render(.001); mode = 'grow'; t0 = 0; }
  if (a === 'bang') { const o = lv.start; let best = [0, 1, 0]; for (let k = 0; k < 24; k++) { const t = k * Math.PI / 12; let d = 0; while (d < 6 && lv.isFloor(o[0] + Math.cos(t) * d, o[1] + Math.sin(t) * d) && lv.segsAt(o[0] + Math.cos(t) * d, o[1] + Math.sin(t) * d, 0).every(([p, q]) => segDist(o[0] + Math.cos(t) * d, o[1] + Math.sin(t) * d, p, q) > .2)) d += .05; if (d > best[0] && d < 6) best = [d, Math.cos(t), Math.sin(t)]; } put(lv, '起點', () => o, best[1] * 5, best[2] * 5); }
  if (a === 'near') { const h = lv.holes.map(([x, y]) => Array.from({ length: 24 }, (_, k) => k * Math.PI / 12).map(t => [x, y, Math.cos(t), Math.sin(t)])).flat().find(([x, y, c, s]) => [.31, .5, .8, 1.1].every(r => lv.isFloor(x + c * r, y + s * r) && lv.segsAt(x + c * r, y + s * r, 0).every(([p, q]) => segDist(x + c * r, y + s * r, p, q) > .24))); if (!h) return say('這一關沒有洞，或洞旁邊太窄'); play.done.fill(true); put(h, '洞', ([x, y, c, s]) => [x + c * .32, y + s * .32]); setTimeout(() => { B.vx = h[2] * 1.6; B.vy = h[3] * 1.6; }, 900); }
  if (a !== 'play') $('stick').classList.add('hidden');
};
/* 新畫面示範：ui.html 放在右邊，選項跟著左邊的主題、畫風、球 */
const UIS = { quiz: '題目卡', ok: '答對', bad: '答錯', result: '學生結算', side: '到終點的結算', champ: '第一名', album: '收藏冊', rush12: '大螢幕：闖關賽道 12 人', rush: '闖關賽道 30 人', rush50: '闖關賽道 50 人', team: '大螢幕：分組賽道', podium: '頒獎典禮', teampodium: '分組頒獎' }; let demo = '';
const showDemo = k => { demo = k; $('demo').classList.toggle('hidden', !k); $('demo').firstChild.src = k ? `ui.html?ui=${k}&th=${theme}&look=${style}&b=${ball}` : 'about:blank'; $('uis').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.ui === k)); };
$('uis').innerHTML = Object.entries(UIS).map(([k, t]) => `<button data-ui="${k}">${t}</button>`).join(''); $('uis').onclick = e => { const k = e.target.dataset.ui; if (k) showDemo(k); }; $('demo').lastChild.onclick = () => showDemo('');
$('zoom').onchange = e => { view.zoomBall = e.target.checked; $('zoomG').checked = false; }; $('zoomG').onchange = e => { view.zoomBall = e.target.checked ? 'guard' : false; $('zoom').checked = false; };
/* 守衛：換成任何一種動物、播放模型裡的每個動作 */
$('pet').innerHTML = '<option value="">依主題</option>' + Object.entries(PET_NAMES).map(([id, t]) => `<option value="${id}">${t}</option>`).join(''); $('pet').onchange = e => { petPick.id = e.target.value; load(); };
$('petAct').innerHTML = [['', '依狀態'], ['idle', '站立'], ['walk', '走路'], ['run', '跑步'], ['eat', '吃東西'], ['dance', '跳舞'], ['gesture-positive', '開心'], ['gesture-negative', '搖頭']].map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $('petAct').onchange = e => { petPick.act = e.target.value; };
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (cols > 1 || demo) { requestAnimationFrame(frame); return; }   // 看縮圖時主畫面休息
  if (play.phase === 'idle' && play.lv) play.phase = 'ready'; if (mode === 'spin' || mode === 'wait') view.free = true;   // 沒在播導覽、轉場、慶祝時，視角面板都能用
  if (mode === 'spin') { view.setBallAt(play.ball, dt * .6, dt * .25); }
  if (mode === 'wait') { t0 = Math.max(0, t0 - dt); play.lv.stations.forEach((_, i) => view.station(i, t0 ? 'wait' : 'on', t0)); if (!t0) mode = ''; }
  if (mode === 'grow') { t0 += dt; const L = [...play.lv.stations.map((_, i) => i)], k = Math.min(L.length, Math.floor(t0 / .3) + 1), bit = L.slice(0, k).reduce((m, i) => m | 1 << i, 0); if (play.ball.grown !== bit) { play.ball.grown = bit; say(`答對長出的星星 ${k}／${L.length}`); } if (k === L.length) mode = ''; }
  if (mode === 'spin' || mode === 'wait') view.render(dt); else play.update(dt * (['show', 'tour'].includes(play.phase) ? Number($('rate').value) : 1));
  const f = $('fps'); if (f) f.textContent = view.fps.toFixed(0);
  requestAnimationFrame(frame);
}
bankTable($('banks'), 'tiltmaze'); filter(); if (!list.includes(n)) n = list[0] || n; sides(); $('stick').classList.add('hidden'); await load(); page = Math.max(0, Math.floor(list.indexOf(n) / cols)); gallery(); requestAnimationFrame(frame);
window.tm = { view, play, eye, input, setOff, show, trans, load, set: (a, b, c) => { theme = a; n = b; ball = c; return load(); } };
