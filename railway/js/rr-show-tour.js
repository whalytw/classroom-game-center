/* 礦車競速 — 檢視工具第四頁「光影、聲音與典禮」（items.html）
   天色與天氣、八種地景、光暈調色隨時切換；
   行進聲、環境聲、叫聲、現場音效、情境音樂一個一個單獨聽；起跑繞拍、超車特寫、衝線慢動作、頒獎典禮隨時重播；
   遠景地標、車站從最好看的角度看（可以轉），選角展示台每隻動物都能請上台；
   終點門、看台、頒獎台、獎盃可以轉著看。全部直接用比賽的程式，改了遊戲，這裡就跟著變。 */
import * as THREE from 'three';
import { sfx, playMusic, musicScene, musicNow, stopMusic, SCENES } from './rr-audio.js?v=rr42';
import { ambience, AMBIENT_PLACES, AMBIENT_CALLS, callSound, muffleAmbience, warmCrowd, firework } from './rr-ambience.js?v=rr42';
import { CartSound } from './rr-cart-sound.js?v=rr42';
import { BIOMES, RIFT_THEMES, MUSIC, SKIES, DEFAULTS, mapOf } from './rr-common.js?v=rr42';
import { Podium } from './rr-podium.js?v=rr42';
import { Showroom } from './rr-showroom.js?v=rr42';
import { driverName } from './rr-scene.js?v=rr42';
import { loadFestival, paint, bulbMaterial } from './rr-finish.js?v=rr42';

const CALL_NAMES = { bird: '小鳥', song: '鳥鳴', cuckoo: '布穀鳥', knock: '啄木鳥', owl: '貓頭鷹', hawk: '老鷹', cow: '乳牛', sheep: '綿羊', rooster: '公雞', hen: '母雞', dog: '狗', duck: '鴨子', frog: '青蛙', cricket: '蟋蟀', drip: '水滴', lap: '水波', bubble: '岩漿冒泡', steam: '蒸氣', rumble: '地鳴', gust: '陣風', whistle: '風哨', crack: '裂冰', twinkle: '冰晶', rattle: '響尾蛇', bell: '鐘聲', cowbell: '牛鈴' };
const PLACE_ICONS = { Forest: '🌲', Hills: '⛰️', Pastoral: '🐄', Rural: '🐓', Lakeside: '🦆', Snow: '❄️', Volcano: '🌋', Desert: '🏜️', deepsea: '🐳', dino: '🦖', sky: '🏰', candy: '🍭', space: '🪐' };
const ROADS = { flat: ['🛤️', '一般路段', {}], bend: ['↩️', '急彎（輪緣摩擦）', { curve: 11 }], tunnel: ['🕳️', '隧道（回音）', { tunnel: 1 }], bridge: ['🌉', '高架橋（空鳴）', { bridge: 1 }], jet: ['🚀', '噴射加速', { tier: 3 }], deepsea: ['🐳', '深海（悶悶的）', { theme: 'deepsea' }], space: ['🪐', '宇宙（真空）', { theme: 'space' }] };
const MOODS = { race: ['🏁', '一般比賽'], chase: ['🦖', '怪獸追車'], sprint: ['⚡', '最後衝刺'], podium: ['🏆', '頒獎'], 'rift:space': ['🪐', '宇宙'], 'rift:sky': ['🏰', '天空之城'], 'rift:candy': ['🍭', '糖果王國'], 'rift:dino': ['🦖', '恐龍時代'], 'rift:deepsea': ['🐳', '深海（水下音色）'] };
const EFFECTS = { station: ['🚉', '進站'], pass: ['💨', '超車'], land: ['💥', '騰空落地'], slowmo: ['🎬', '衝線慢動作'], 'crowd:small': ['👏', '月台歡呼'], crowd: ['🎉', '全場歡呼'], applause: ['👐', '掌聲'], drumroll: ['🥁', '小鼓滾奏'], cymbal: ['✨', '揭曉銅鈸'], firework: ['🎆', '煙火'] };
const SKY_ICONS = { day: '☀️', dawn: '🌅', dusk: '🌇', night: '🌙', rain: '🌧️' };
/* 光影的三種看法：光暈調色開或關，加上「高」畫質才有的即時陰影 */
const LIGHTS = { full: ['✨', '光暈＋調色'], shadow: ['🌳', '再加即時陰影（高）'], off: ['▫️', '都關掉（低）'] };
/* 八種地景分成兩張示範賽道，點了才換 */
const LANDS = [['Forest', 'Pastoral', 'Rural', 'Lakeside'], ['Hills', 'Snow', 'Volcano', 'Desert']];
/* 遠景地標：[圖示, 名稱, 鏡頭高度, 往後退, 看多高, 視角] */
const SIGHTS = { Snow: ['🏔️', '雪峰（夜晚有極光）', 20, 200, 150, 58], Volcano: ['🌋', '會噴發的火山', 20, 180, 150, 56], Desert: ['🏜️', '岩柱與天然拱門', 16, 170, 70, 52], Forest: ['🌲', '松林與瀑布', 20, 190, 80, 46], Hills: ['🌀', '風力發電機', 18, 180, 110, 48], Pastoral: ['🌾', '風車與穀倉', 14, 170, 70, 40], Rural: ['🏘️', '山丘小鎮（晚上會亮燈）', 16, 170, 80, 40], Lakeside: ['🗼', '燈塔（晚上會轉燈）', 16, 180, 80, 44] };
const HALTS = { first: ['🚉', '起點站'], stop: ['🏘️', '中途站'], board: ['🕐', '站名牌、列車動態'], pets: ['🐷', '候車的動物'] };
const SHOWS = { run: ['🛒', '一直往前開'], start: ['🎥', '起跑前繞車一圈'], pass: ['💨', '超車特寫'], finish: ['🏁', '衝線慢動作'], podium: ['🏆', '頒獎典禮'], picker: ['🎠', '選角展示台'] };
const MODELS = { Gate: ['🏁', '終點門', '兩座塔樓、燈泡看板'], Stand: ['🎪', '看台', '四層座位，比賽時坐滿動物'], Flag: ['🚩', '旗子', '終點前兩側'], Stage: ['🎭', '頒獎台', '舞台、布幕、三座台子'], Trophy: ['🏆', '獎盃', '依名次換成金、銀、銅色'] };
const DEMO = { start: 9, pass: 6.5, finish: 12 };   // 每一段示範播幾秒，播完回到「一直往前開」

export class ShowTour {
  /* ui：放按鈕的區塊；stage：畫面；note(文字)：最下面的說明 */
  constructor(scene, { ui, stage, note }) {
    Object.assign(this, { S: scene, ui, stage, note });
    this.speed = 60; this.road = 'flat'; this.place = null; this.mood = null; this.show = 'run'; this.model = null; this.sound = true; this.at = 40; this.t = 0;
    this.cart = new CartSound(1); this.buttons();
  }
  buttons() {
    const group = (title, key, list, more = '') => `<h2>${title}</h2><div class="iv-cards">${Object.entries(list).map(([id, [icon, name]]) => `<button type="button" data-${key}="${id}"><i>${icon}</i><span>${name}</span></button>`).join('')}</div>${more}`;
    const names = id => [PLACE_ICONS[id], BIOMES[id] || RIFT_THEMES[id]?.name || id];
    this.sky = this.S.weather?.name || 'day'; this.light = 'full';
    this.ui.innerHTML = group('天色與天氣', 'sky', Object.fromEntries(Object.entries(SKIES).map(([id, n]) => [id, [SKY_ICONS[id], n]]))) + group('地景（切換時要重鋪賽道）', 'land', Object.fromEntries(LANDS.flat().map(id => [id, names(id)]))) + group('光影', 'light', LIGHTS)
      + group('遠景地標（天色換成夜晚看看）', 'sight', SIGHTS) + group('車站', 'halt', HALTS) + group('鏡頭與典禮', 'show', SHOWS) + group('自製 3D 模型', 'model', MODELS)
      + `<h2>礦車速度 <b data-out="speed"></b></h2><input type="range" data-speed min="0" max="120" value="60" aria-label="礦車速度（公里／小時）"><div class="iv-scale"><span>0</span><span>30</span><span>60</span><span>90</span><span>120</span></div>`
      + group('礦車行進聲', 'road', ROADS) + group('環境聲（再點一次關掉）', 'place', Object.fromEntries(AMBIENT_PLACES.map(id => [id, names(id)])))
      + `<h2>叫聲、自然聲</h2><div class="iv-chips">${AMBIENT_CALLS.map(id => `<button type="button" data-call="${id}">${CALL_NAMES[id] || id}</button>`).join('')}</div>`
      + group('現場音效', 'effect', EFFECTS) + group('情境音樂（再點一次關掉）', 'mood', MOODS, '<p class="iv-hint" data-out="track"></p>');
    this.ui.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const [[k, v]] = Object.entries(b.dataset);
      if (k === 'call') callSound(v); else if (k === 'effect') this.effect(v);
      else if (k === 'show') this.play(v); else if (k === 'model') this.look(v);
      else if (k === 'road') { this.road = v; if (this.show !== 'run') this.play('run'); }
      else if (k === 'place') { this.place = this.place === v ? null : v; ambience(this.sound ? this.place : null, this.sky); }
      else if (k === 'sky') this.setSky(v); else if (k === 'light') this.setLight(v); else if (k === 'land') this.goLand(v); else if (k === 'sight') this.goLand(v, true); else if (k === 'halt') this.stand(v);
      else if (k === 'mood') this.music(this.mood === v ? null : v);
      this.refresh();
    });
    this.ui.querySelector('[data-speed]').addEventListener('input', e => { this.speed = Number(e.target.value); this.refresh(); });
  }
  refresh() {
    for (const k of ['show', 'model', 'road', 'place', 'mood', 'sky', 'land', 'light', 'sight', 'halt']) this.ui.querySelectorAll(`[data-${k}]`).forEach(b => b.classList.toggle('on', b.dataset[k] === (k === 'show' && (this.model || this.sight || this.halt) ? null : this[k])));
    this.ui.querySelector('[data-out=speed]').textContent = this.speed + ' km/h';
    this.ui.querySelector('[data-out=track]').textContent = this.mood ? `正在播放：${MUSIC[musicNow()?.track] || musicNow()?.track || '…'}` : '比賽時大螢幕會依情況自動換曲、交叉淡入。';
    if (this.sight || this.halt) { const [icon, name] = SIGHTS[this.sight] || HALTS[this.halt]; this.note(`${icon} ${name}：由程式產生，每張地圖的位置和形狀都不同。按住滑鼠拖曳轉方向，滾輪拉近拉遠${this.halt ? '；礦車會一直從旁邊經過，動物會轉頭看、揮手' : ''}。`); return; }
    if (this.show === 'picker') { this.note('🎠 選角展示台：和學生平板的選角畫面同一套程式。左右拖曳轉圈，點一下牠會打招呼，按左右箭頭換下一隻。'); return; }
    this.note(this.model ? `${MODELS[this.model][0]} ${MODELS[this.model][1]}：${MODELS[this.model][2]}。本專案用 Blender 自製（festival.glb）。按住滑鼠拖曳轉方向，滾輪拉近拉遠。` : `${SHOWS[this.show][0]} ${SHOWS[this.show][1]}　｜　行進聲：${ROADS[this.road][1]}，時速 ${this.speed} 公里。`);
  }
  /* 天色、光影、地景：直接用比賽的程式 */
  setSky(id) { this.sky = id; this.S.setSky(id); if (this.place) ambience(this.sound ? this.place : null, id); if (this.model) this.play('run'); }
  setLight(id) { this.light = id; const S = this.S; S.setQuality(id === 'shadow' ? 'high' : 'mid'); S.setPost(id !== 'off'); if (id === 'off') S.weather.level = .4; }
  async goLand(id, sight = false) {
    const S = this.S, set = LANDS.findIndex(l => l.includes(id)), jump = () => {
      const r = S.lanes[0].rig, L = S.raceLength; let best = 60, run = 0, from = 60, long = 0;   // 找這種地景最長的一段，停在開頭
      for (let d = 60; d < L - 200; d += 20) { const p = r.track.sample(r.departure + d + 40); if (S.world.dominantBiomeAt(p.x, p.z) === id) { if (!run) from = d; run += 20; if (run > long) { long = run; best = from; } } else run = 0; }
      this.at = best + long * .3; this.play('run'); if (sight) this.gaze(id);
    };
    this.land = id;
    if (this.set_ !== set) {
      if (this.busy) return; this.busy = true; this.note('⏳ 正在鋪設示範賽道…');
      const map = mapOf({ ...DEFAULTS, seed: 'LAND' + set, length: 3, stations: 2, elevation: 75, rift: 0, airshow: false, mix: LANDS[set].map(biome => ({ biome, percent: 25 })) });
      try { await S.build(map, S.lanes.map(l => l.driverId), p => this.note(`⏳ 正在鋪設示範賽道 ${Math.round(p * 100)}%`), { density: 2000, view: 300 }); this.set_ = set; } finally { this.busy = false; }
      if (!this.on) return; S.mode = 'race'; S.cameraMode = 'chase'; S.setViews([0]); S.setSky(this.sky);
    }
    jump();
  }
  /* 自由鏡頭：center(o) 給出要看的點和鏡頭位置；拖曳轉、滾輪拉近拉遠 */
  free(place, fov) { const S = this.S, eye = new THREE.Vector3(), to = new THREE.Vector3(); this.spin = 0; this.lift = 0; this.near = 1; S.pilot = c => { place(eye, to, this.spin, this.lift, this.near); c.up.set(0, 1, 0); c.position.copy(eye); c.lookAt(to); c.fov = Math.min(100, fov / (this.near > 1 && this.sight ? this.near : 1)); c.far = Math.max(c.far, 9000); c.updateProjectionMatrix(); }; }
  /* 遠景地標：站在賽道邊往外看；拖曳 = 轉頭 */
  gaze(id) {
    const S = this.S, H = S.world.horizon, q = H?.sites?.[id]; if (!q) { this.note('這張示範賽道沒有這種遠景。'); return; }
    const [, , up, back, high, fov] = SIGHTS[id], a = H.spot(q.best, -back), b = H.spot(q.best, 700), y = S.world.heightAt(a.x, a.z) + up, yaw = Math.atan2(b.x - a.x, b.z - a.z), far = Math.hypot(b.x - a.x, b.z - a.z); this.sight = id;
    this.free((eye, to, spin, lift) => { eye.set(a.x, y, a.z); to.set(a.x + Math.sin(yaw + spin) * far, y + high - up + lift * far, a.z + Math.cos(yaw + spin) * far); }, fov); this.refresh();
  }
  /* 車站：鏡頭繞著月台，礦車一再經過 */
  async stand(id) {
    if (!this.set_ && this.set_ !== 0) await this.goLand('Forest'); if (!this.on || this.busy) return;
    const S = this.S, W = S.world, list = W.stationPasses, s = id === 'first' ? list[0] : list.find(p => p.index === 1) || list[0], h = W.halts?.halts.find(x => x.s === s); if (!h) return; this.play('run');
    const side = Math.sign((h.at.x - s.x) * s.nx + (h.at.z - s.z) * s.nz) || 1, V = { first: [-9, 13, 5.5, 2, 1.6, 46], stop: [10, 12, 4.6, 2, 1.6, 46], board: [1.5, 10, 4.6, 5.6, 5.2, 40], pets: [5.5, 6.4, 1.5, 3.4, 1.4, 46] }[id], c = new THREE.Vector3(s.x + s.nx * V[3] * side, s.y + V[4] + .8, s.z + s.nz * V[3] * side); this.halt = id; this.haltAt = s.distance;
    if (id === 'board') c.set(h.at.x, s.y + 5.4, h.at.z);
    const from = new THREE.Vector3(-s.nx * side * V[1] + s.tx * V[0], V[2] - V[4], -s.nz * side * V[1] + s.tz * V[0]); if (id === 'board') from.set(s.tx * -10 - s.nx * side * 2, -.4, s.tz * -10 - s.nz * side * 2);
    const base = Math.atan2(from.x, from.z), flat = Math.hypot(from.x, from.z); this.free((eye, to, spin, lift, near) => { const r = flat / near, e = Math.max(-.12, from.y / flat + lift); eye.set(c.x + Math.sin(base - spin) * r, c.y + e * r, c.z + Math.cos(base - spin) * r); eye.y = Math.max(eye.y, W.heightAt(eye.x, eye.z) + .8); to.copy(c); }, V[5]); this.refresh();
  }
  effect(id) { if (!this.sound) return; if (id === 'firework') [-1, 0, 1].forEach((x, i) => firework(x * .7, i * .6)); else { warmCrowd(); sfx(id, 1); } }
  music(id) {
    if (id && this.sound) { if (!musicNow()) playMusic('random', .5, Object.keys(MUSIC).filter(k => k !== 'off' && k !== 'random')); musicScene(id); } else stopMusic(.5);
    this.mood = this.sound ? id : null;
  }
  enter() {
    const S = this.S; this.on = true; S.mode = 'race'; S.cameraMode = 'chase'; S.tagScale = 1; S.setViews([0]); S.snapCameras(); warmCrowd(); this.play('run'); this.refresh();
  }
  leave() {
    this.on = false; this.setSky('day'); this.setLight('full'); this.cart.update(0, { on: false }); ambience(null); muffleAmbience(1); this.music(null); this.place = null; this.closePodium(); this.closePicker(); this.closeModel(); this.clean(); this.S.pilot = null; this.sight = this.halt = null;
  }
  setSound(on) { this.sound = on; ambience(on ? this.place : null, this.sky); if (!on) { this.music(null); this.cart.update(0, { on: false }); } this.refresh(); }
  clean() { for (const l of this.S.lanes) Object.assign(l, { hist: [], finale: null, askFinish: null, finClock: null, shot: null, sweep: null, still: false, finished: false, coast: 0 }); }
  play(id) {
    const S = this.S; this.closeModel(); this.closePodium(); this.closePicker(); this.clean(); S.pilot = null; this.sight = this.halt = null; this.show = id; this.t = 0; this.asked = false; S.snapCameras();
    if (id === 'podium') this.openPodium(); if (id === 'picker') this.openPicker();
    this.refresh();
  }
  set(i, distance, speed, more = {}) { this.S.setLane(i, { present: true, distance, speed, tier: 0, finished: false, coast: 0, streak: 0, tag: null, ...more }); }
  frame(dt) {
    if (!this.on || this.busy) return;
    if (this.model) { this.turn(dt); return; }
    if (this.show === 'podium' || this.show === 'picker') return;
    const S = this.S, L = S.raceLength, v = this.speed / 3.6, R = ROADS[this.road][2]; this.t += dt; let clock = 60 + this.t, me = [this.at, this.speed];
    if (this.show === 'run') {
      this.at += v * dt; if (this.halt && !(this.at > this.haltAt - 75 && this.at < this.haltAt + 65)) this.at = this.haltAt - 70;   // 車站：一再經過
      if (this.at > L - 60 && !this.halt) { this.at = 20; S.snapCameras(); this.clean(); }
      this.set(0, this.at, this.speed, { tier: R.tier || 0 }); this.set(1, Math.max(0, this.at - 24), this.speed); this.set(2, this.at + 20, this.speed); me = [this.at, this.speed];
    } else if (this.show === 'start') {
      clock = this.t - 5.5; const go = Math.max(0, clock), d = go < 2.8 ? 4 * go * go : 31.4 + 22.4 * (go - 2.8), s = Math.min(80, go * 29); for (let i = 0; i < 3; i++) this.set(i, d, s); me = [d, s];
    } else if (this.show === 'pass') {
      const d = 330 + 22 * this.t; this.set(0, d, 80, { tier: 1 }); this.set(1, d + 6 - 4 * this.t, 65); this.set(2, d - 30, 80); me = [d, 80];
      if (!this.asked && this.t > 1.6) { this.asked = true; if (S.passShot(0, 1) && this.sound) sfx('pass'); S.lanes[0].actor?.play('gesture-positive', 1.8); }
    } else if (this.show === 'finish') {
      const u = 25, back = 60;
      for (let i = 0; i < 3; i++) { const tf = this.t - (back + i * 9) / u, fin = tf >= 0, c = Math.min(4, Math.max(0, tf)), d = fin ? L + u * (c - c * c / 8) : L - back - i * 9 + u * this.t, s = fin ? 90 * (1 - c / 4) : 90; this.set(i, d, s, { finished: fin, coast: c, tier: fin ? 0 : 2 }); if (!i) me = [d, s]; if (!i && fin && !this.asked) { this.asked = true; if (S.finishShot(0, 'cheer') && this.sound) sfx('slowmo'); if (this.sound) { sfx('fanfare'); sfx('crowd'); [0, 1, 2].forEach(k => firework(k - 1, 1.1 + k * 1.3)); } } }
    }
    if (this.show !== 'run' && this.t > DEMO[this.show]) { this.play('run'); return; }
    S.frame(dt, clock);
    const l = S.lanes[0];
    this.cart.update(dt, { on: this.sound, speed: me[1] * Math.min(1, S.timeScale(l)), distance: me[0], curve: this.show === 'run' ? R.curve ?? 0 : l.ride?.curve || 0, tunnel: R.tunnel || 0, bridge: R.bridge || 0, tier: l.finished ? 0 : l.tier, theme: R.theme, air: l.ride?.air || 0 });
    muffleAmbience(1 - .75 * (R.tunnel || 0));
  }

  /* ---------- 頒獎典禮 ---------- */
  openPodium() {
    this.cart.update(0, { on: false });
    this.box = document.createElement('div'); this.box.className = 'iv-podium rh-podium p3d';
    this.box.innerHTML = [['12 號', '151.25 秒'], ['5 號', '154.98 秒'], ['8 號', '174.25 秒']].map(([n, s], i) => `<div class="pl r${i + 1}"><b>${n}</b><span>${s}</span></div>`).join('');
    this.stage.append(this.box);
    const D = this.S.manifest.drivers, any = () => D[Math.floor(Math.random() * D.length)];
    this.podium ??= new Podium(this.S.store);
    this.podium.onCue = n => { if (!this.sound) return; if (n === 'drum') sfx('drumroll'); else if (n === 'first') { sfx('cymbal'); sfx('fanfare'); sfx('crowd'); [0, 1, 2, 3].forEach(i => firework(i % 2 ? .6 : -.6, .8 + i * .9)); } else { sfx('applause'); } if (n !== 'drum') setTimeout(() => sfx('land', 1), 420); };
    this.podium.show([0, 1, 2].map(i => ({ driver: any(), vehicle: i })), 'demo' + Date.now()); this.podium.attach(this.box, [...this.box.querySelectorAll('.pl')]);
  }
  closePodium() { this.box?.remove(); this.box = null; }
  /* ---------- 選角展示台 ---------- */
  openPicker() {
    this.cart.update(0, { on: false }); const D = this.S.manifest.drivers, box = this.pick = document.createElement('div'); box.className = 'iv-picker rj-demo';
    box.innerHTML = '<div class="say"></div><button type="button" class="iv-zgo" aria-label="上一隻">‹</button><button type="button" class="iv-zgo next" aria-label="下一隻">›</button><div class="plate"><b></b></div>'; this.stage.append(box);
    const say = box.querySelector('.say'); this.who ??= 0; this.room3d = new Showroom(this.S.store); this.room3d.attach(box, t => { say.textContent = t; say.classList.remove('on'); void say.offsetWidth; say.classList.add('on'); }); this.room3d.onLand = () => this.sound && sfx('sparkle');
    const go = n => { this.who = (this.who + n + D.length) % D.length; box.querySelector('.plate b').textContent = `${driverName(this.S.manifest, D[this.who])}（${this.who + 1}／${D.length}）`; if (n && this.sound) sfx('whoosh'); this.room3d.show(D[this.who], this.who % 3); this.room3d.start(); };
    const [prev, next] = box.querySelectorAll('button'); prev.onclick = () => go(-1); next.onclick = () => go(1); go(0);
  }
  closePicker() { this.room3d?.dispose(); this.room3d = null; this.pick?.remove(); this.pick = null; }

  /* ---------- 自製模型 ---------- */
  async look(id) {
    const S = this.S, m = await loadFestival(S.store); if (!m || !this.on) return;
    this.closePodium(); this.closeModel(); this.cart.update(0, { on: false }); this.model = id; this.yaw = .5; this.zoom = 1; this.time ??= { value: 0 };
    const root = m.root, scene = this.room ??= this.makeRoom(), g = this.shape = new THREE.Group(), box = new THREE.Box3();
    for (const n of { Gate: ['Gate', 'GateBulbs'], Stage: ['Stage', 'StageBulbs'], Flag: ['Flag', 'FlagCloth'], Stand: ['Stand'], Trophy: ['Trophy'] }[id]) {
      const o = root.getObjectByName(n), x = new THREE.Mesh(o.geometry, /Bulbs/.test(n) ? bulbMaterial(this.time) : id === 'Trophy' ? new THREE.MeshStandardMaterial({ vertexColors: true, color: '#ffc21f', metalness: .35, roughness: .28 }) : paint({ side: n === 'FlagCloth' ? THREE.DoubleSide : THREE.FrontSide }));
      x.scale.copy(o.scale); g.add(x);
    }
    box.setFromObject(g); this.size = box.getSize(new THREE.Vector3()); this.mid = box.getCenter(new THREE.Vector3()); scene.add(g);
    const tri = g.children.reduce((a, x) => a + (x.geometry.index?.count ?? x.geometry.attributes.position.count) / 3, 0);
    this.refresh(); this.note(`${MODELS[id][0]} ${MODELS[id][1]}：寬 ${this.size.x.toFixed(1)}、高 ${this.size.y.toFixed(1)}、深 ${this.size.z.toFixed(1)} 公尺，${Math.round(tri).toLocaleString()} 個三角形。本專案用 Blender 自製（festival.glb），沒有綁骨。拖曳轉方向，滾輪拉近拉遠。`);
  }
  makeRoom() {
    const s = new THREE.Scene(); s.background = new THREE.Color('#9fcbe8'); s.add(new THREE.HemisphereLight('#ffffff', '#7a8a6a', 2)); const d = new THREE.DirectionalLight('#fff0cf', 2.4); d.position.set(8, 14, 10); s.add(d);
    this.eye = new THREE.PerspectiveCamera(36, 1, .05, 400); return s;
  }
  drag(dx, dy) { if (this.S.pilot) { this.spin = (this.spin || 0) - dx * (this.sight ? -.0016 : .007) * (this.sight ? 1 : -1); this.lift = Math.min(.9, Math.max(-.25, (this.lift || 0) + dy * (this.sight ? .0012 : .004))); return; } this.yaw -= dx * .008; this.tilt = Math.min(1.3, Math.max(-.1, (this.tilt ?? .25) + dy * .006)); this.held = 3; }
  wheel(d) { if (this.S.pilot) { this.near = Math.min(3.5, Math.max(.5, (this.near || 1) * Math.exp(-d * .0012))); return; } this.zoom = Math.min(4, Math.max(.3, this.zoom * Math.exp(-d * .0012))); }
  turn(dt) {
    const S = this.S, c = S.canvas, w = c.clientWidth, h = c.clientHeight, e = this.eye, r = S.renderer; if (!this.shape) return;
    this.time.value += dt; if ((this.held = (this.held || 0) - dt) < 0) this.yaw += dt * .35;
    const t = this.tilt ?? .25, R = Math.hypot(this.size.x, this.size.y, this.size.z) * .92 / this.zoom / Math.min(1, w / h) + .5; e.aspect = w / h; e.updateProjectionMatrix();
    e.position.set(this.mid.x + Math.sin(this.yaw) * Math.cos(t) * R, this.mid.y + Math.sin(t) * R, this.mid.z + Math.cos(this.yaw) * Math.cos(t) * R); e.lookAt(this.mid);
    r.setScissorTest(false); r.setViewport(0, 0, w, h); r.render(this.room, e);
  }
  closeModel() { if (this.shape) { this.room.remove(this.shape); this.shape.children.forEach(x => x.material.dispose()); this.shape = null; } this.model = null; }
}
