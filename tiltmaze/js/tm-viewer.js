/* 滾球迷宮 — 開發者檢視工具：主題、關卡、球、動作、尺寸與來源 */
import { View, THEMES, THEME_IDS, BALLS, thumb } from './tm-scene.js?v=tm3';
import { levelAt, infoOf, gearOf, DECK, starText, levelsOf, STARS, FAMS, Q_OPTS, qOf, NEEDS, needOf, BALL_R, HOLE_R, PORTAL_R } from './tm-levels.js?v=tm3';
import { Play } from './tm-game.js?v=tm3';
import { Input } from './tm-input.js?v=tm3';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const view = new View($('view')), input = new Input($('stick')), say = t => { $('msg').textContent = t; };
let theme = THEME_IDS.includes(q.get('theme')) ? q.get('theme') : 'wood', n = Number(q.get('level')) || 5, ball = Number(q.get('ball')) || 0, need = 'std', qn = 0, mode = '', t0 = 0;
const play = new Play(view, () => mode === 'play' ? input.read() : { x: 0, y: 0 }, { station: () => { say('中繼站：檢視工具直接算答對'); play.answer(true); }, goal: () => say(`過關！掉落 ${play.falls} 次`), fall: () => say('掉下去了，3 秒後回到存檔點'), count: k => { if (k) say(k); else say(''); } });
$('theme').innerHTML = THEME_IDS.map(id => `<option value="${id}">${THEMES[id].name}</option>`).join('');
$('level').innerHTML = STARS.map(s => `<optgroup label="${starText(s)}">${levelsOf(s).map(i => `<option value="${i}">${i} 號 ${FAMS[infoOf(i).f]}${gearOf(i) && '・' + gearOf(i)}</option>`).join('')}</optgroup>`).join('');
$('qn').innerHTML = Q_OPTS.map(i => `<option value="${i}">${i ? i + ' 題' : '依星級'}</option>`).join('');
$('need').innerHTML = Object.entries(NEEDS).map(([k, v]) => `<option value="${k}"${k === need ? ' selected' : ''}>答對${v}</option>`).join('');
$('balls').innerHTML = BALLS.map((b, i) => `<button data-b="${i}" title="${b[0]}"><img src="${thumb(i)}" alt="${b[0]}"></button>`).join('');
async function load() {
  mode = ''; $('theme').value = theme; $('level').value = n; view.setBall(ball); $('balls').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === ball));
  const lv = levelAt(n, qOf(n, qn)); if (!await play.load(lv, theme, needOf(lv.stations.length, need))) return; info(); say(`${THEMES[theme].name}｜${n} 號迷宮 ${starText(lv.star)}`);
}
function info() {
  const lv = play.lv; view.render(0); const i = view.r.info.render, rows = [['迷宮', `${FAMS[lv.f]} ${starText(lv.star)}`], ['大小', `${lv.w.toFixed(1)}×${lv.h.toFixed(1)}，共 ${lv.cells.length} 格，主線 ${lv.pathN} 格（種子 ${lv.def.seed}）`], ['中繼站', `${lv.stations.length} 站，需答對 ${play.need}`], ['傳送點', `${lv.portals.length} 對，直徑 ${PORTAL_R * 2 + .2} 格`], ['立體路線', lv.deck ? `坡道 2 格、高架橋 ${lv.deck.cells.length} 格，高 ${DECK} 格` : '無'], ['電風扇', `${lv.fans.length} 台`], ['洞／深淵', `${lv.holes.length} 個／${lv.voids.length} 格`], ['球', `${BALLS[ball][0]}，直徑 ${BALL_R * 2} 格`], ['洞', `直徑 ${HOLE_R * 2} 格`], ['三角形', i.triangles.toLocaleString()], ['繪製次數', i.calls], ['骨骼', '無（全部是固定模型）'], ['來源', '自製：模型由程式產生，貼圖由自製 Blender 材質輸出'], ['每秒畫面', '<span id="fps"></span>']];
  $('info').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
}
$('theme').onchange = e => { theme = e.target.value; load(); }; $('level').onchange = e => { n = Number(e.target.value); load(); }; $('qn').onchange = e => { qn = Number(e.target.value); load(); }; $('need').onchange = e => { need = e.target.value; load(); };
$('balls').onclick = e => { const b = e.target.closest('[data-b]'); if (b) { ball = Number(b.dataset.b); view.setBall(ball); $('balls').querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i === ball)); info(); } };
document.querySelector('.acts').onclick = async e => {
  const a = e.target.dataset.act; if (!a) return; const lv = play.lv, B = play.ball;
  if (a === 'spin') { mode = mode === 'spin' ? '' : 'spin'; play.stop(); }
  if (a === 'play') { mode = 'play'; input.sync(); play.countdown(1); }
  if (a === 'reset') load();
  if (a === 'goal') { view.showGoal(false); view.showGoal(true); }
  if (a === 'done') lv.stations.forEach((_, i) => view.station(i, 'done'));
  if (a === 'wait') { t0 = 15; mode = 'wait'; play.stop(); }
  if (a === 'hole' || a === 'void') { const h = a === 'hole' ? lv.holes[0] : lv.voids[0]; if (!h) return say('這一關沒有深淵'); mode = ''; B.place(h[0], h[1]); play.phase = 'play'; }
  if (a === 'deck' || a === 'drop') { if (!lv.deck) return say('這一關沒有立體路線'); mode = 'play'; input.sync(); const o = lv.deck.open.find(q => q.main), m = o.p[o.p.length >> 1], c = a === 'deck' ? lv.deck.line[0] : [m[0] - o.d[0] * .1, m[1] - o.d[1] * .1]; B.place(c[0], c[1], a === 'deck' ? 0 : 1); play.phase = 'play'; if (a === 'drop') { B.vx = o.d[0]; B.vy = o.d[1]; } return; }
  if (a === 'fan') { const f = lv.fans[0]; if (!f) return say('這一關沒有電風扇'); mode = ''; B.place(f.at[0] + f.d[0] * .3, f.at[1] + f.d[1] * .3); play.phase = 'play'; }
  if (a === 'port') { const p = lv.portals[0]; if (!p) return say('這一關沒有傳送點'); mode = ''; B.place(p[0][0], p[0][1]); play.phase = 'play'; }
  if (a !== 'play') $('stick').classList.add('hidden');
};
$('zoom').onchange = e => { view.zoomBall = e.target.checked; };
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (mode === 'spin') { view.setBallAt(play.ball, dt * .6, dt * .25); }
  if (mode === 'wait') { t0 = Math.max(0, t0 - dt); play.lv.stations.forEach((_, i) => view.station(i, t0 ? 'wait' : 'on', t0)); if (!t0) mode = ''; }
  if (mode === 'spin' || mode === 'wait') view.render(dt); else play.update(dt);
  const f = $('fps'); if (f) f.textContent = view.fps.toFixed(0);
  requestAnimationFrame(frame);
}
await load(); requestAnimationFrame(frame);
window.tm = { view, play, load, set: (a, b, c) => { theme = a; n = b; ball = c; return load(); } };
