/* 方塊勇者：田園 5 張地圖的單人版。答題、打怪、能力、傳送、風之翼與雲上的秘密；紀錄存在這台平板 */
import * as THREE from 'three';
import { TUNE, values, clean } from './ch-tune.js?v=ch2';
import { MAPS, NOS, WATER, lockOf } from './ch-map.js?v=ch2';
import { DT, FUEL, spawn, step } from './ch-physics.js?v=ch2';
import { buildWorld, animate } from './ch-world.js?v=ch2';
import { Backdrop, THEMES } from './ch-bg.js?v=ch2';
import { Pet, Slime, Fx, PETS } from './ch-actor.js?v=ch2';
import { Fight, need, maxHp, quizXp } from './ch-combat.js?v=ch2';
import { makeInput } from './ch-input.js?v=ch2';
import { Talk, Pops, Tags, Mini, Signs, sfx, snd, under } from './ch-ui.js?v=ch2';
import { Deck, Quiz, LV, picker, loadBooks } from './ch-quiz.js?v=ch2';
import { load, save, wipe, FEATHERS } from './ch-save.js?v=ch2';
import { tabView, warpList, face } from './ch-panels.js?v=ch2';
const $ = i => document.getElementById(i), url = new URLSearchParams(location.search), DEV = url.has('dev'), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ch.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ch.' + k, JSON.stringify(v)); } catch { /* 不能存也沒關係 */ } } };
let q = clean(store.get('tune', {})), opt = { shadow: true, sound: true, pet: 'Fox', hand: 'L', ...store.get('opt', {}) }, fight = false, play = false, tent = 0, taken = new Set(), faint = 0; if (!PETS.some(p => p[0] === opt.pet)) opt.pet = 'Fox';
const d = load(); if (DEV && url.has('wing')) d.wing = true; const keep = () => { if (!DEV) save(d); };   // 檢視工具開的畫面不寫入紀錄
/* 每張地圖這次的狀態：dead 打倒的怪物、shut 答對關閉的小屋、until 答錯倒數、unit 每間小屋的單元、coin 拿過的金幣 */
let no = '01', M = MAPS[no], state = {}, here = null, deck = null;

/* ---- 畫面 ---- */
const r = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.autoClear = false; r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15, 1, 5, 260), sun = new THREE.DirectionalLight('#fff0d4', 2.7), amb = new THREE.HemisphereLight('#dff1ff', '#9fb37a', 1.75), SUN = new THREE.Vector3(-9, 20, 15); scene.add(amb, sun, sun.target); sun.castShadow = opt.shadow; sun.shadow.mapSize.set(1536, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
const bg = new Backdrop(scene, cam); let W = 1, H = 1, res = Math.min(devicePixelRatio || 1, 1.5); const look = { x: 0, y: 4, up: 0, side: 0, held: 0, show: 0, seen: '' };   // up：抬頭看多高；show：自動往上帶的秒數
function size() { W = innerWidth; H = innerHeight; r.setPixelRatio(res); r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const s = sun.shadow.camera, w = q.view * Math.max(1.4, W / H) / 2 + 4; s.left = -w; s.right = w; s.top = q.view / 2 + 7; s.bottom = -q.view / 2 - 7; s.near = 1; s.far = 70; s.updateProjectionMatrix(); } addEventListener('resize', size);
const v3 = new THREE.Vector3(), proj = (x, y) => { v3.set(x, y, 0).project(cam); return [(v3.x + 1) * W / 2, (1 - v3.y) * H / 2]; };

/* ---- 狀態 ---- */
const p = spawn(M.start); let px = p.x, py = p.y, safe = [...M.start], acc = 0, now = 0, idle = 0, freeze = 0, slimes = [], tags = null; const pet = new Pet(scene), fx = new Fx(scene), talk = new Talk($('over')), signs = new Signs($('over')), pops = new Pops($('over')), mini = new Mini($('miniC')), quiz = new Quiz($('quiz'));
const F = new Fight((e, a, b) => {
  if (e === 'sword') { pet.hit('sword'); snd.sword(); talk.say('near', now); } else if (e === 'bow') { pet.hit('bow'); snd.bow(); fx.arrow(p.x + .5 * F.side, p.y + .55, a, b); }
  else if (e === 'hit') { pops.add(a.x, a.y + 1.1, b); snd.hit(); fx.puff(a.x, a.y + .6, 4, '#fff3b0', 3, 1, .09); freeze = .045; } else if (e === 'miss') pops.add(a.x, a.y + 1.1, '沒打中', 't'); else if (e === 'dodge') pops.add(p.x, p.y + 1.2, '閃開', 't g');
  else if (e === 'ouch') { pops.add(p.x, p.y + 1.2, b, 'r'); snd.ouch(); pet.hurt = .5; pet.squash(-3); if (F.s.hp < maxHp(F.s) * .35) talk.say('low', now); } else if (e === 'dead') { slimes[a.i].pop = 1; here.dead.push(a.i); fx.puff(a.x, a.y + .5, 14, ['#ff9fb4', '#a5ea80', '#ffd08a'][a.c], 4, 1.4, .17); pops.add(a.x, a.y + 1.7, `經驗 +${b}`, 't g'); snd.pop(); talk.say('win', now); keep(); }
  else if (e === 'level') { pops.add(p.x, p.y + 1.9, `升到 ${a} 級！`, 't g'); snd.level(); talk.say('level', now); } else if (e === 'faint') { faint = 1.6; talk.say('faint', now); } hud();
}); F.s = d.s;
const input = makeInput({ zone: $('stick'), base: $('base'), knob: $('knob'), jump: $('bJump') }, c => { if (!play || busy()) return; if (c === 'KeyF' || c === 'ShiftLeft') mode(); if (c === 'KeyM') map(); if (c === 'KeyE' || c === 'Enter') doAct(); });
const busy = () => !$('pick').hidden || !$('warp').hidden || !$('quiz').hidden || !$('load').hidden;   // 開著選單或在小屋裡：外面先暫停

function hud() { const s = F.s, m = maxHp(s); $('lv').textContent = 'Lv ' + s.lv; $('hpT').textContent = `體力 ${s.hp} / ${m}`; $('hpB').style.width = 100 * s.hp / m + '%'; $('xpT').textContent = `經驗 ${s.xp} / ${need(s.lv)}`; $('xpB').style.width = 100 * s.xp / need(s.lv) + '%'; $('coin').textContent = s.coin; $('fea').textContent = d.wing ? '風之翼' : `羽毛 ${d.feather.length}/${FEATHERS}`; $('fuel').hidden = !d.wing; }
function mode(v = !fight) { fight = v; $('bMode').className = 'btn' + (v ? ' fight' : ''); $('bMode').innerHTML = `⇄<small>${v ? '戰鬥' : '移動'}</small>`; }
function map(v = $('mini').hidden) { $('mini').hidden = !v; }
let noteT = 0; function note(t, s = 2.6) { $('note').textContent = t; $('note').hidden = false; noteT = s; }
function place([x, y]) { Object.assign(p, spawn([x, y]), { t: p.t, wing: d.wing }); px = p.x; py = p.y; safe = [x, y]; }
function home() { place(M.tent[tent]); F.s.hp = maxHp(F.s); for (const m of F.m) m.mad = false; pet.hurt = .8; hud(); note('在最近的帳篷醒過來了'); }

/* ---- 換地圖 ---- */
async function enter(n, at) {
  const L = $('load'); L.children[0].textContent = `田 ${n} ${MAPS[n].name}`; L.children[1].textContent = '前往中…'; L.hidden = false; input.off();
  /* 離開的那張：小屋與金幣重新開放；怪物清光才會重來，沒清光就維持原樣 */
  if (here) { const m = MAPS[no]; state[no] = here.dead.length >= m.mob.length ? null : { dead: here.dead }; }
  live?.dispose(); live = null; for (const s of slimes) s.free(); tags?.e.forEach(t => t.d.remove()); fx.arrows.forEach(a => fx.scene.remove(a.o)); fx.arrows = [];
  no = n; M = MAPS[n]; here = { dead: [...(state[n]?.dead || [])], shut: new Set(), until: {}, unit: [] }; taken = new Set(); mini.seen.clear(); tent = 0; faint = 0; act = null; $('bAct').hidden = true; const T = THEMES[M.theme];
  F.enter(M); for (const i of here.dead) F.m[i].hp = 0; slimes = F.m.map(m => new Slime(scene, m)); tags = new Tags($('over'), F.m.length); signs.set(M); sun.color.set(T.light[0]); sun.intensity = T.light[1]; amb.color.set(T.light[2]); amb.groundColor.set(T.light[3]); amb.intensity = T.light[4];
  if (d.trail.at(-1) !== n) d.trail = [...d.trail, n].slice(-6); const first = !d.been.includes(n); if (first) d.been.push(n); keep(); bg.set(M.theme, Number(n), M.start[1] + 3.2);
  const w = await buildWorld(scene, M, T); live = w; w.solid(d.wing); place(at || M.start); look.x = p.x; look.y = p.y + 3; await range(); [$('mapBtn').querySelector('.code').innerHTML, $('mapNm').textContent] = [`田 <i>${n}</i>`, M.name]; r.compile(scene, cam); hud(); L.hidden = true; acc = 0;
  if (play) hello(first);
}
const hello = first => { snd.warp(); talk.gap = -99; talk.last = {}; talk.say(!first && d.wing && !d.secret.includes(no) ? 'back' : no, now); note(`田 ${no} ${M.name}${first ? '（第一次來）' : ''}`, 3); };
/* 題庫換範圍時，每間小屋重新分配單元 */
async function range() { try { if (!d.book) { const b = (await loadBooks())[0]; d.book = b.id; d.topics = b.units.slice(0, 2).map(u => u.topic); } deck = await Deck.open(d.book, d.topics); let last = ''; here.unit = M.house.map(h => { const u = deck.unitFor(h.unit, last); last = u.topic; return u; }); } catch (e) { console.error(e); deck = null; note('題庫載入失敗，請檢查網路後重新整理', 8); } }

/* ---- 互動：小屋、傳送點、寶箱、帳篷 ---- */
let act = null; const near = (x, y, w) => Math.abs(x - p.x) < w && Math.abs(y - p.y) < .7;
function findAct() {
  if (!p.on || faint > 0) return null; const i = M.house.findIndex(h => near(h.x, h.y, 1.5)); if (i >= 0 && !here.shut.has(i) && !(here.until[i] > now)) return { k: 'house', i, t: '進屋<br>答題' };
  if (M.portal.some(t => near(t[0], t[1], 1.4))) return { k: 'portal', t: '傳送' }; if (near(...M.secret.chest, 1.4) && !d.secret.includes(no)) return { k: 'chest', t: '打開<br>寶箱' }; if (M.tent.some(t => near(t[0], t[1], 1.3))) return { k: 'tent', t: '加強<br>能力' }; return null;
}
function doAct() { if (!act || busy()) return; input.off(); if (act.k === 'house') enterHouse(act.i); else if (act.k === 'portal') { warpList($('warpL'), no, d, state, n => { $('warp').hidden = true; fx.puff(p.x, p.y + .5, 16, '#8df3ff', 4, 2); enter(n); }); $('warp').hidden = false; } else if (act.k === 'chest') openChest(); else panel('stat'); }
async function enterHouse(i) {
  const h = M.house[i], u = here.unit[i]; if (!u || !deck) { note('題庫還沒載入好'); return; } snd.door(); const xp = quizXp(h), k = deck.draw(u, h.unit), ok = await quiz.ask(k, u.label, h.unit, xp); if (ok === null) return; d.q++;
  if (ok) { d.ok++; here.shut.add(i); F.s.coin += h.unit * 10; F.gain(xp); snd.right(); pops.add(p.x, p.y + 1.7, `經驗 +${xp}`, 't g'); fx.puff(p.x, p.y + .8, 18, '#ffe27a', 4, 2); talk.gap = -99; talk.say('right', now); if (h.feather && !d.feather.includes(no)) feather(); }
  else { here.until[i] = now + 15; snd.wrong(); talk.gap = -99; talk.say('wrong', now); } for (const m of F.m) m.mad = false; hud(); keep();
}
function feather() { d.feather.push(no); if (d.feather.length >= FEATHERS && !d.wing) { d.wing = p.wing = true; live.solid(true); pet.wings(true); snd.chest(); talk.gap = -99; talk.say('wing', now); note('集滿 3 根風之羽毛，得到風之翼！在空中再按住跳躍就能飛', 7); } else { note(d.wing ? '又找到一根風之羽毛' : `找到風之羽毛（${d.feather.length}／${FEATHERS}）`, 4); talk.gap = -99; talk.say('feather', now); } }
function openChest() { d.secret.push(no); F.s.fruit++; F.s.coin += 60; snd.chest(); fx.puff(...M.secret.chest, 24, '#ffd95a', 5, 2.4); note(`發現秘密「${M.secret.name}」：能力果實 1 顆、金幣 60 枚`, 6); talk.gap = -99; talk.say('chest', now); hud(); keep(); }

/* ---- 每一步 ---- */
function tick() {
  px = p.x; py = p.y; if (faint > 0) { faint -= DT; step(M, p, { dir: 0 }, q); if (faint <= 0) home(); return; }
  const oldV = p.vy; step(M, p, input, q, fight ? q.fight : 1); F.tick(p, fight, DT); if (p.fly && p.fuel > 0 && Math.floor(p.fuel * 6) !== Math.floor((p.fuel + DT) * 6)) { snd.wing(); fx.puff(p.x, p.y, 2, '#dff6ff', 1.5, .2, .1); }
  for (const e of p.ev) {
    if (e === 'jump') { snd.jump(); pet.squash(3.6); fx.puff(p.x, p.y + .08, 5, '#f3ead2', 1.8, .3, .11); } else if (e === 'bounce') { snd.bounce(); pet.squash(6); fx.puff(p.x, p.y, 9, '#f2d272', 3, 1); const h = live.hay.find(h => Math.abs(h.x - p.x) < 1.5); if (h) h.k = 1; talk.say('hay', now); }
    else if (e === 'land' || e === 'land!') { if (oldV < -5) { snd.land(); pet.squash(oldV * .24); fx.puff(p.x, p.y + .06, e === 'land!' ? 10 : 5, '#f3ead2', e === 'land!' ? 3 : 1.8, .3, .12); } if (M.cloud.includes(p.ride)) talk.say('sky', now); } else if (e === 'splash') { snd.splash(); fx.puff(p.x, Math.max(p.y, WATER) + .3, 16, '#a9e6ff', 4, 2); place(safe); F.s.hp = Math.max(1, F.s.hp - 10); pet.hurt = .8; talk.say('water', now); hud(); return; }
  }
  if (p.on && p.ride && p.ride.length === 5 && p.x > p.ride[0] + 1 && p.x < p.ride[1] - 1) safe = [p.x, p.y];
  live.coins.forEach(([x, y], i) => { if (!taken.has(i) && Math.abs(x - p.x) < .62 && y > p.y - .35 && y < p.y + 1.35) { taken.add(i); F.s.coin++; snd.coin(); fx.puff(x, y, 5, '#ffe27a', 2, 1, .07); hud(); keep(); talk.say('coin', now); } });
  M.tent.forEach(([x, y], i) => { if (Math.abs(x - p.x) < 1.1 && Math.abs(y - p.y) < .6 && (tent !== i || F.s.hp < maxHp(F.s))) { if (tent !== i) note('復活點改到這頂帳篷'); tent = i; F.s.hp = maxHp(F.s); snd.tent(); hud(); talk.say('tent', now); } });
}
function chat() {
  const by = (x, y, w) => Math.abs(x - p.x) < w && Math.abs(y - p.y) < 2; if (F.m.some(m => m.hp > 0 && !m.mad && by(m.x, m.y, 5))) talk.say('mob', now); if (M.house.some((h, i) => !here.shut.has(i) && by(h.x, h.y, 1.4))) talk.say('house', now); if (M.portal.some(h => by(h[0], h[1], 1.6))) talk.say('portal', now); if (M.hay.some(h => by(h[0], h[1], 3))) talk.say('hay', now); for (const l of M.lift) if (p.x > l.x0 - 4 && p.x < l.x1 && Math.abs(p.y - (l.dx ? l.y : l.a)) < 3) talk.say(l.dx ? 'raft' : 'lift', now);
  if (!d.wing && p.y > 12 && p.on) { if (look.seen !== no && !d.secret.includes(no)) { look.seen = no; look.show = 3; talk.gap = -99; note('搖桿往上推，可以抬頭看看天空', 4); } talk.say('cloud', now); } else if (p.y > 12 && p.on) talk.say('high', now); if (p.y < -3.5) talk.say('deep', now); if (idle > 9) talk.say('idle', now);
}
const signText = i => { const h = M.house[i], u = here.unit[i], w = here.until[i] - now; return here.shut.has(i) ? ['答對了，已關閉', 'done'] : w > 0 ? [`${Math.ceil(w)} 秒後再開放`, 'wait'] : [`${u?.label || '題庫載入中'}<br><b>${'★'.repeat(h.unit)}</b> ${LV[h.unit - 1]}・經驗 ${quizXp(h)}`, '']; };

/* ---- 主迴圈 ---- */
let last = 0, live = null, slow = 0, frames = 0, ft = 0, fpsNow = 0, worst = 0, check = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (!live) return; now += raw; frames++; ft += raw; worst = Math.max(worst, raw);
  if (ft > 1) { fpsNow = Math.round(frames / ft); $('fps').textContent = `每秒 ${fpsNow} 張畫面，最慢一張 ${Math.round(worst * 1000)} 毫秒；解析度 ${Math.round(res * 100)}%`; if (play && document.visibilityState === 'visible') { slow = fpsNow < 45 ? slow + 1 : 0; if (slow > 3 && res > .8) { res = Math.max(.75, res - .2); size(); slow = 0; } } frames = ft = worst = 0; }
  const run = play && !busy(); if (run) { if (freeze > 0) freeze -= raw; else { acc += raw; while (acc >= DT) { tick(); acc -= DT; } } }
  const k = acc / DT, x = px + (p.x - px) * k, y = py + (p.y - py) * k; idle = input.dir || input.jump ? 0 : idle + raw; if (run && (check += raw) > .2) { check = 0; chat(); const a = findAct(), t = a ? a.k + (a.i ?? '') : ''; if (t !== (act ? act.k + (act.i ?? '') : '')) { $('bAct').hidden = !a; if (a) $('bAct').innerHTML = a.t; } act = a; }
  /* 鏡頭：往前進方向多看；一般小跳時上下少動，跳高、飛行或落到別層才跟上 */
  const zh = q.view, tx = x + p.face * (Math.abs(p.vx) > 1 ? q.ahead : q.ahead * .35); look.x += (tx - look.x) * (1 - Math.exp(-raw * 2.6)); const cy = look.y, rel = y - (cy - zh * .29); let ty = cy; if (p.on) ty = y + zh * .29; else if (rel > zh * .4) ty = y + zh * .29 - zh * .4; else if (rel < -zh * .02) ty = y + zh * .27; look.y += (ty - look.y) * (1 - Math.exp(-raw * (rel < -zh * .1 ? 11 : 4.2)));
  /* 抬頭看：站著把搖桿往上推；剛爬到高處時自動帶一次。看得到最近的那朵雲就好 */
  look.held = run && p.on && input.up && !input.dir ? look.held + raw : 0; if (run && look.show > 0) look.show -= raw; { const on = p.on && (look.held > .25 || look.show > 0), far = c => Math.abs((c[0] + c[1]) / 2 - p.x) + (c[2] - p.y), c = on && M.cloud.filter(c => c[2] > p.y + 3).sort((a, b) => far(a) - far(b))[0], e = 1 - Math.exp(-raw * 3.2); look.up += ((on ? c ? Math.min(13, Math.max(5, c[2] - p.y - zh * .55)) : 5 : 0) - look.up) * e; look.side += ((c ? Math.max(-6, Math.min(6, (c[0] + c[1]) / 2 - look.x)) : 0) - look.side) * e; }
  const half = zh * W / H / 2, cx = Math.max(M.x0 + half - .5, Math.min(M.x1 - half + .5, look.x + look.side)), dist = zh / 2 / Math.tan(cam.fov * Math.PI / 360); const ly = look.y + look.up; cam.position.set(cx, ly + 2.4, dist); cam.lookAt(cx, ly, 0); bg.fit(zh * W / H, zh, dist); bg.update(raw, cx, ly); cam.updateMatrixWorld();
  sun.target.position.set(Math.round(cx * 4) / 4, Math.round(ly * 4) / 4, -2); sun.position.copy(sun.target.position).add(SUN); mini.look(cx, ly, zh * W / H, zh);
  pet.wings(p.wing); pet.update(p, x, y, raw, q, fight, under(M, x, y, p.t, p.wing), F.side); if (faint > 0) pet.body.rotation.z = Math.min(1.5, (1.6 - faint) * 5) * -p.face; F.m.forEach((m, i) => slimes[i].update(m, now, raw)); fx.update(raw); animate(live, p.t, now, taken, tent, d.secret.includes(no));
  if (play) { tags.update(F.m, slimes.map(s => s.h), proj, W); signs.update(p, signText, proj, W); pops.update(raw, proj); const [a, b] = proj(x, y + 1.35); talk.put(a, b, raw, W); $('base').classList.toggle('can', p.on && (M.ledge.includes(p.ride) || M.cloud.includes(p.ride))); if (d.wing) $('fuel').firstChild.style.width = 100 * Math.max(0, p.fuel) / FUEL + '%'; if (!$('mini').hidden && frames % 6 === 0) mini.draw(M, { p, mobs: F.m, shut: here.shut, wing: d.wing, open: d.secret.includes(no) }); if (noteT > 0 && (noteT -= raw) <= 0) $('note').hidden = true; } r.info.reset(); r.clear(); bg.draw(r); r.clearDepth(); r.render(scene, cam);
}

/* ---- 選單 ---- */
function who() { $('face').src = face(opt.pet); $('nm').textContent = '方塊' + PETS.find(x => x[0] === opt.pet)[1]; }
let ranged = false; const camp = () => M.tent.some(t => near(t[0], t[1], 1.6));
function panel(tab) { input.off(); $('pick').hidden = false; $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === tab)); tabView($('tab'), tab, { d, F, camp: camp(), pet: opt.pet, setPet(k) { opt.pet = k; store.set('opt', opt); who(); pet.set(k); fx.puff(p.x, p.y + .5, 12, '#fff', 3); $('pick').hidden = true; }, changed() { snd.level(); hud(); keep(); }, ranged() { ranged = true; keep(); } }); }
async function shutPanel() { $('pick').hidden = true; if (ranged) { ranged = false; await range(); sub(); } }
$('me').onclick = () => panel('stat'); $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) panel(b.dataset.t); }; $('pick').onclick = e => { if (e.target === $('pick') || e.target.closest('.x')) shutPanel(); }; $('warp').onclick = e => { if (e.target === $('warp') || e.target.closest('.x')) $('warp').hidden = true; };
$('mapBtn').onclick = () => map(); $('bMode').addEventListener('pointerdown', e => { e.preventDefault(); mode(); }); $('bAct').onclick = doAct;
/* 搖桿放哪一邊：左手（預設）或右手，會記住 */
function hand() { const r = opt.hand === 'R'; input.off(); document.body.classList.toggle('rh', r); $('handBtn').textContent = r ? '搖桿：右手' : '搖桿：左手'; } $('handBtn').onclick = () => { opt.hand = opt.hand === 'R' ? 'L' : 'R'; store.set('opt', opt); hand(); }; hand();
function rows() { $('tuneL').innerHTML = Object.entries(TUNE).map(([k, t]) => `<label><span>${t.name}<em id="t_${k}"></em></span><input type="range" data-k="${k}" min="${t.min}" max="${t.max}" step="${t.step}" value="${q[k]}"></label>`).join(''); for (const k in TUNE) lab(k); } const lab = k => { $('t_' + k).textContent = `${+q[k].toFixed(2)} ${TUNE[k].unit}`; };
$('tuneL').oninput = e => { const k = e.target.dataset.k; q[k] = +e.target.value; lab(k); store.set('tune', q); if (k === 'view') size(); }; $('tuneBtn').onclick = () => { $('tune').hidden = false; $('low').hidden = true; }; $('tuneX').onclick = () => { $('tune').hidden = true; $('low').hidden = false; document.activeElement?.blur(); };
$('tuneD').onclick = () => { q = values(); store.set('tune', q); rows(); size(); }; $('tuneC').onclick = async () => { const t = Object.entries(TUNE).map(([k, v]) => `${v.name} ${+q[k].toFixed(2)}${q[k] === v.v ? '' : `（建議 ${v.v}）`}`).join('、'); try { await navigator.clipboard.writeText(t); note('已複製，可以直接貼給我'); } catch { note(t, 12); } }; $('again').onclick = () => { state[no] = null; here = null; F.s.hp = maxHp(F.s); enter(no); };
$('shadow').checked = opt.shadow; $('shadow').onchange = e => { opt.shadow = sun.castShadow = e.target.checked; store.set('opt', opt); }; $('sound').checked = sfx.on = opt.sound; $('sound').onchange = e => { opt.sound = sfx.on = e.target.checked; store.set('opt', opt); };

/* ---- 開場 ---- */
async function sub() { const old = d.been.length > 1 || d.q > 0; $('tWipe').hidden = !old; try { const b = (await loadBooks()).find(b => b.id === d.book); $('tUnit').textContent = b ? `題目：${b.name}（${d.topics.length} 個單元）` : '選擇題目範圍'; } catch { /* 題庫晚點再試 */ } $('sub').textContent = old ? `Lv ${d.s.lv}・答對 ${d.ok} 題・秘密 ${d.secret.length}／${NOS.length}` : '奪回巨能水晶'; }
$('tUnit').onclick = () => panel('unit'); let sure = false; $('tWipe').onclick = () => { if (!sure) { sure = true; $('tWipe').textContent = '再按一次就會清除'; setTimeout(() => { sure = false; $('tWipe').textContent = '清除紀錄重新開始'; }, 3000); return; } wipe(); location.reload(); };
$('go').onclick = () => { sfx.wake(); $('title').hidden = true; for (const i of ['over', 'hud', 'pad', 'low']) $(i).hidden = false; play = true; hello(d.been.length < 2 && d.q === 0); if (!DEV) document.documentElement.requestFullscreen?.().catch(() => {}); };
who(); mode(false); hud(); rows(); size(); requestAnimationFrame(frame);
/* 第一次從新芽村口開始；之後每次隨機落在適合等級、而且沒有鎖住的地圖 */
const lvOf = n => MAPS[n].lv.split('～').map(Number), fit = NOS.filter(n => lvOf(n)[0] <= F.s.lv + 1 && !lockOf(d.trail, n)), first = NOS.includes(url.get('map')) ? url.get('map') : !d.been.length ? '01' : fit[Math.floor(Math.random() * fit.length)] || d.trail.at(-1) || '01';
try { await Promise.all([pet.set(opt.pet), pet.arm(), enter(first, url.has('at') ? url.get('at').split(',').map(Number) : null)]); await sub(); $('go').disabled = false; $('go').textContent = d.q ? '繼續冒險' : '開始冒險'; if (DEV) $('go').click(); } catch (e) { console.error(e); $('load').hidden = true; $('go').textContent = '載入失敗，請重新整理'; }
if (DEV || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ch = { p, F, d, q: () => q, input, get fight() { return fight; }, get here() { return here; }, get no() { return no; }, get act() { return act; }, get live() { return live; }, get now() { return now; }, mode, r, look, enter, quiz, place, feather, keep, talk, bg };
