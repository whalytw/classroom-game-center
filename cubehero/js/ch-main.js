/* 方塊勇者 手感原型：一張田園地圖，單機，不連線、不需要登入 */
import * as THREE from 'three';
import { TUNE, values, clean } from './ch-tune.js?v=ch1';
import { MAP, liftY } from './ch-map.js?v=ch1';
import { DT, spawn, step } from './ch-physics.js?v=ch1';
import { buildWorld, animate } from './ch-world.js?v=ch1';
import { Pet, Slime, Fx, PETS } from './ch-actor.js?v=ch1';
import { Fight, need, maxHp } from './ch-combat.js?v=ch1';
import { makeInput } from './ch-input.js?v=ch1';
import { Talk, Pops, Tags, Mini, sfx, snd, under } from './ch-ui.js?v=ch1';
const $ = i => document.getElementById(i), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ch.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ch.' + k, JSON.stringify(v)); } catch { /* 不能存也沒關係 */ } } };
let q = clean(store.get('tune', {})), opt = { shadow: true, sound: true, pet: 'Fox', hand: 'L', ...store.get('opt', {}) }, fight = false, play = false, tent = 0, taken = new Set(), faint = 0, zoom = 1; if (!PETS.some(p => p[0] === opt.pet)) opt.pet = 'Fox';

/* ---- 畫面 ---- */
const r = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15, 1, 5, 260), sun = new THREE.DirectionalLight('#fff0d4', 2.7), SUN = new THREE.Vector3(-9, 20, 15); scene.add(new THREE.HemisphereLight('#dff1ff', '#9fb37a', 1.75), sun, sun.target); sun.castShadow = opt.shadow; sun.shadow.mapSize.set(1536, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
let W = 1, H = 1, res = Math.min(devicePixelRatio || 1, 1.5); const look = { x: MAP.start[0], y: 4, ax: 0 };
function size() { W = innerWidth; H = innerHeight; r.setPixelRatio(res); r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const s = sun.shadow.camera, w = q.view * Math.max(1.4, W / H) / 2 + 4; s.left = -w; s.right = w; s.top = q.view / 2 + 7; s.bottom = -q.view / 2 - 7; s.near = 1; s.far = 70; s.updateProjectionMatrix(); } addEventListener('resize', size);
const v3 = new THREE.Vector3(), proj = (x, y) => { v3.set(x, y, 0).project(cam); return [(v3.x + 1) * W / 2, (1 - v3.y) * H / 2]; };

/* ---- 狀態 ---- */
const p = spawn(MAP.start); let px = p.x, py = p.y, safe = [...MAP.start], acc = 0, now = 0, idle = 0, freeze = 0; const pet = new Pet(scene), fx = new Fx(scene), talk = new Talk($('over')), pops = new Pops($('over')), mini = new Mini($('miniC'), MAP);
const F = new Fight(MAP, (e, a, b) => {
  if (e === 'sword') { pet.hit('sword'); snd.sword(); talk.say('near', now); } else if (e === 'bow') { pet.hit('bow'); snd.bow(); fx.arrow(p.x + pet.g.scale.x * .5 * F.side, p.y + .55, a, b); }
  else if (e === 'hit') { pops.add(a.x, a.y + 1.1, b); snd.hit(); fx.puff(a.x, a.y + .6, 4, '#fff3b0', 3, 1, .09); freeze = .045; } else if (e === 'miss') pops.add(a.x, a.y + 1.1, '沒打中', 't'); else if (e === 'dodge') pops.add(p.x, p.y + 1.2, '閃開', 't g');
  else if (e === 'ouch') { pops.add(p.x, p.y + 1.2, b, 'r'); snd.ouch(); pet.hurt = .5; pet.squash(-3); if (F.s.hp < maxHp(F.s) * .35) talk.say('low', now); } else if (e === 'dead') { slimes[F.m.indexOf(a)].pop = 1; fx.puff(a.x, a.y + .5, 14, ['#ff9fb4', '#a5ea80', '#ffd08a'][a.c], 4, 1.4, .17); pops.add(a.x, a.y + 1.7, `經驗 +${b}`, 't g'); snd.pop(); talk.say('win', now); }
  else if (e === 'level') { pops.add(p.x, p.y + 1.9, `升到 ${a} 級！`, 't g'); snd.level(); talk.say('level', now); } else if (e === 'faint') { faint = 1.6; talk.say('faint', now); } hud();
}), slimes = F.m.map(m => new Slime(scene, m)), tags = new Tags($('over'), F.m.length);
const input = makeInput({ zone: $('stick'), base: $('base'), knob: $('knob'), jump: $('bJump') }, c => { if (!play) return; if (c === 'KeyF' || c === 'ShiftLeft') mode(); if (c === 'KeyM') map(); });

function hud() { const s = F.s, m = maxHp(s); $('lv').textContent = 'Lv ' + s.lv; $('hpT').textContent = `體力 ${s.hp} / ${m}`; $('hpB').style.width = 100 * s.hp / m + '%'; $('xpT').textContent = `經驗 ${s.xp} / ${need(s.lv)}`; $('xpB').style.width = 100 * s.xp / need(s.lv) + '%'; $('coin').textContent = s.coin; }
function mode(v = !fight) { fight = v; $('bMode').className = 'btn' + (v ? ' fight' : ''); $('bMode').innerHTML = `⇄<small>${v ? '戰鬥' : '移動'}</small>`; }
function map(v = $('mini').hidden) { $('mini').hidden = !v; }
let noteT = 0; function note(t, s = 2.6) { $('note').textContent = t; $('note').hidden = false; noteT = s; }
function home() { const t = MAP.tent[tent]; Object.assign(p, spawn(t), { t: p.t }); px = p.x; py = p.y; safe = [...t]; F.s.hp = maxHp(F.s); for (const m of F.m) m.mad = false; pet.hurt = .8; hud(); note('在最近的帳篷醒過來了'); }
function restart() { F.reset(); taken.clear(); mini.seen.clear(); tent = 0; faint = 0; Object.assign(p, spawn(MAP.start)); px = p.x; py = p.y; safe = [...MAP.start]; look.x = p.x; mode(false); hud(); note('重新開始'); }

/* ---- 每一步 ---- */
function tick() {
  px = p.x; py = p.y; if (faint > 0) { faint -= DT; step(MAP, p, { dir: 0 }, q); if (faint <= 0) home(); return; }
  const oldV = p.vy; step(MAP, p, input, q, fight ? q.fight : 1); F.tick(p, fight, DT);
  for (const e of p.ev) {
    if (e === 'jump') { snd.jump(); pet.squash(3.6); fx.puff(p.x, p.y + .08, 5, '#f3ead2', 1.8, .3, .11); } else if (e === 'bounce') { snd.bounce(); pet.squash(6); fx.puff(p.x, p.y, 9, '#f2d272', 3, 1); const h = live.hay.find(h => Math.abs(h.x - p.x) < 1.5); if (h) h.k = 1; talk.say('hay', now); }
    else if (e === 'land' || e === 'land!') { if (oldV < -5) { snd.land(); pet.squash(oldV * .24); fx.puff(p.x, p.y + .06, e === 'land!' ? 10 : 5, '#f3ead2', e === 'land!' ? 3 : 1.8, .3, .12); } } else if (e === 'splash') { snd.splash(); fx.puff(p.x, Math.max(p.y, MAP.water) + .3, 16, '#a9e6ff', 4, 2); const [a, b] = safe; Object.assign(p, spawn([a, b]), { t: p.t }); px = p.x; py = p.y; F.s.hp = Math.max(1, F.s.hp - 10); pet.hurt = .8; talk.say('water', now); hud(); return; }
  }
  if (p.on && p.ride && !p.ride.sec && p.ride.length === 5 && p.x > p.ride[0] + 1 && p.x < p.ride[1] - 1) safe = [p.x, p.y];
  live.coins.forEach(([x, y], i) => { if (!taken.has(i) && Math.abs(x - p.x) < .62 && y > p.y - .35 && y < p.y + 1.35) { taken.add(i); F.s.coin++; snd.coin(); fx.puff(x, y, 5, '#ffe27a', 2, 1, .07); hud(); talk.say('coin', now); } });
  MAP.tent.forEach(([x, y], i) => { if (Math.abs(x - p.x) < 1.1 && Math.abs(y - p.y) < .6 && (tent !== i || F.s.hp < maxHp(F.s))) { if (tent !== i) note('復活點改到這頂帳篷'); tent = i; F.s.hp = maxHp(F.s); snd.tent(); hud(); talk.say('tent', now); } });
}
function chat() {
  const near = (x, y, d) => Math.abs(x - p.x) < d && Math.abs(y - p.y) < 2; if (F.m.some(m => m.hp > 0 && !m.mad && near(m.x, m.y, 5))) talk.say('mob', now); if (MAP.house.some(h => near(h.x, h.y, 1.4))) talk.say('house', now); if (MAP.portal.some(h => near(h[0], h[1], 1.6))) talk.say('portal', now); if (MAP.hay.some(h => near(h[0], h[1], 3))) talk.say('hay', now); if (MAP.lift.some(l => p.x > l.x0 - 3 && p.x < l.x1 && p.y < 4)) talk.say('lift', now); if (p.y > 12 && p.on) talk.say('high', now); if (p.y < -4) talk.say('deep', now); if (idle > 9) { talk.say('idle', now); }
}

/* ---- 主迴圈 ---- */
let last = 0, live, slow = 0, frames = 0, ft = 0, fpsNow = 0, worst = 0, check = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = Math.min(.1, (ms - last) / 1000 || 0); last = ms; if (!live) return; now += raw; frames++; ft += raw; worst = Math.max(worst, raw);
  if (ft > 1) { fpsNow = Math.round(frames / ft); $('fps').textContent = `每秒 ${fpsNow} 張畫面，最慢一張 ${Math.round(worst * 1000)} 毫秒；解析度 ${Math.round(res * 100)}%`; if (play && document.visibilityState === 'visible') { slow = fpsNow < 45 ? slow + 1 : 0; if (slow > 3 && res > .8) { res = Math.max(.75, res - .2); size(); slow = 0; } } frames = ft = worst = 0; }
  if (play && $('pick').hidden) { if (freeze > 0) freeze -= raw; else { acc += raw; while (acc >= DT) { tick(); acc -= DT; } } }
  const k = acc / DT, x = px + (p.x - px) * k, y = py + (p.y - py) * k; idle = input.dir || input.jump ? 0 : idle + raw; if (play && (check += raw) > .25) { check = 0; chat(); }
  /* 鏡頭：往前進方向多看；一般小跳時上下少動，跳高或落到別層才跟上 */
  const zh = q.view, tx = x + p.face * (Math.abs(p.vx) > 1 ? q.ahead : q.ahead * .35); look.x += (tx - look.x) * (1 - Math.exp(-raw * 2.6)); const cy = look.y, rel = y - (cy - zh * .29); let ty = cy; if (p.on) ty = y + zh * .29; else if (rel > zh * .4) ty = y + zh * .29 - zh * .4; else if (rel < -zh * .02) ty = y + zh * .27; look.y += (ty - look.y) * (1 - Math.exp(-raw * (rel < -zh * .1 ? 11 : 4.2)));
  const half = zh * W / H / 2, cx = Math.max(MAP.x0 + half - .5, Math.min(MAP.x1 - half + .5, look.x)), d = zh / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(cx, look.y + 2.4, d); cam.lookAt(cx, look.y, 0); cam.updateMatrixWorld();
  sun.target.position.set(Math.round(cx * 4) / 4, Math.round(look.y * 4) / 4, -2); sun.position.copy(sun.target.position).add(SUN); mini.look(cx, look.y, zh * W / H, zh);
  pet.update(p, x, y, raw, q, fight, under(MAP, x, y), F.side); if (faint > 0) pet.body.rotation.z = Math.min(1.5, (1.6 - faint) * 5) * -p.face; F.m.forEach((m, i) => slimes[i].update(m, now, raw)); fx.update(raw); animate(live, p.t, now, taken, tent);
  if (play) { tags.update(F.m, slimes.map(s => s.h), proj, W); pops.update(raw, proj); const [a, b] = proj(x, y + 1.35); talk.put(a, b, raw, W); $('base').classList.toggle('can', p.on && MAP.ledge.includes(p.ride)); if (!$('mini').hidden && frames % 6 === 0) mini.draw(p, F.m); if (noteT > 0 && (noteT -= raw) <= 0) $('note').hidden = true; } r.render(scene, cam);
}

/* ---- 選單 ---- */
const face = k => `../railway/assets/portraits/Animal_CubePet_${k}_001.webp`; function who() { $('face').src = face(opt.pet); $('nm').textContent = '方塊' + PETS.find(x => x[0] === opt.pet)[1]; }
$('pickL').innerHTML = PETS.map(([k, n]) => `<button type="button" data-k="${k}"><img src="${face(k)}" alt="">${n}</button>`).join(''); const mark = () => $('pickL').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === opt.pet));
$('me').onclick = () => { mark(); $('pick').hidden = false; }; $('pick').onclick = e => { const b = e.target.closest('button'); if (b) { opt.pet = b.dataset.k; store.set('opt', opt); who(); pet.set(opt.pet); fx.puff(p.x, p.y + .5, 12, '#fff', 3); } if (b || e.target === $('pick')) $('pick').hidden = true; };
$('mapBtn').onclick = () => map(); $('bMode').addEventListener('pointerdown', e => { e.preventDefault(); mode(); });
/* 搖桿放哪一邊：左手（預設）或右手，會記住 */
function hand() { const r = opt.hand === 'R'; input.off(); document.body.classList.toggle('rh', r); $('handBtn').textContent = r ? '搖桿：右手' : '搖桿：左手'; } $('handBtn').onclick = () => { opt.hand = opt.hand === 'R' ? 'L' : 'R'; store.set('opt', opt); hand(); }; hand();
function rows() { $('tuneL').innerHTML = Object.entries(TUNE).map(([k, t]) => `<label><span>${t.name}<em id="t_${k}"></em></span><input type="range" data-k="${k}" min="${t.min}" max="${t.max}" step="${t.step}" value="${q[k]}"></label>`).join(''); for (const k in TUNE) lab(k); } const lab = k => { $('t_' + k).textContent = `${+q[k].toFixed(2)} ${TUNE[k].unit}`; };
$('tuneL').oninput = e => { const k = e.target.dataset.k; q[k] = +e.target.value; lab(k); store.set('tune', q); if (k === 'view') size(); }; $('tuneBtn').onclick = () => { $('tune').hidden = false; $('low').hidden = true; }; $('tuneX').onclick = () => { $('tune').hidden = true; $('low').hidden = false; document.activeElement?.blur(); };
$('tuneD').onclick = () => { q = values(); store.set('tune', q); rows(); size(); }; $('tuneC').onclick = async () => { const t = Object.entries(TUNE).map(([k, v]) => `${v.name} ${+q[k].toFixed(2)}${q[k] === v.v ? '' : `（建議 ${v.v}）`}`).join('、'); try { await navigator.clipboard.writeText(t); note('已複製，可以直接貼給我'); } catch { note(t, 12); } }; $('again').onclick = restart;
$('shadow').checked = opt.shadow; $('shadow').onchange = e => { opt.shadow = sun.castShadow = e.target.checked; store.set('opt', opt); }; $('sound').checked = sfx.on = opt.sound; $('sound').onchange = e => { opt.sound = sfx.on = e.target.checked; store.set('opt', opt); };

const [cd, no] = MAP.id.split(' '); document.querySelector('#mapBtn .code').innerHTML = `${cd} <i>${no}</i>`; $('mapNm').textContent = MAP.name; who(); mode(false); hud(); rows(); size(); requestAnimationFrame(frame);
$('go').onclick = () => { sfx.wake(); $('title').hidden = true; for (const i of ['over', 'hud', 'pad', 'low']) $(i).hidden = false; play = true; talk.say('start', now + 50); talk.gap = now; document.documentElement.requestFullscreen?.().catch(() => {}); };
try { [live] = await Promise.all([buildWorld(scene), pet.set(opt.pet), pet.arm()]); r.compile(scene, cam); $('go').disabled = false; $('go').textContent = '開始'; } catch (e) { console.error(e); $('go').textContent = '載入失敗，請重新整理'; }
window.__ch = { p, F, q: () => q, input, get fight() { return fight; }, mode, r, look, tick, stop: () => { play = false; }, fps: () => fpsNow, talk };
