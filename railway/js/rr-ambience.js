/* 礦車競速 — 環境聲：八種地景、五種異次元，加上車站、觀眾、煙火
   全部由程式合成。每種環境有一層一直流動的底聲（風、水、葉子），再隨機穿插遠近左右不同的叫聲；
   換環境時舊的淡出、新的淡入。ambience(名稱) 每一格都可以呼叫，名稱沒變就不做事。 */
import { audioKit, addSfx } from './rr-audio.js?v=rr40';

const rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
let K = null;   // 目前的合成工具（audioKit）
const osc = (type, f, t) => { const o = K.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; };
const gainOf = v => { const g = K.ctx.createGain(); g.gain.value = v; return g; };
const filterOf = (type, f, q) => { const x = K.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
function swell(g, t, up, peak, hold, down) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + up); g.gain.setValueAtTime(peak, t + up + hold); g.gain.exponentialRampToValueAtTime(.0001, t + up + hold + down); }
/* 放在左右某一邊、某個遠近（越遠越小聲、越悶）的輸出；幾秒後自己拆掉 */
function place(out, far = Math.random(), pan = rand(-.85, .85), life = 6) {
  const g = gainOf(1 - .72 * far), f = filterOf('lowpass', 9000 - 7200 * far, .4), nodes = [g, f];
  g.connect(f);
  if (K.ctx.createStereoPanner) { const p = K.ctx.createStereoPanner(); p.pan.value = pan; f.connect(p); p.connect(out); nodes.push(p); } else f.connect(out);
  setTimeout(() => nodes.forEach(n => n.disconnect()), life * 1000);
  return g;
}

/* ---------- 動物與小聲音 ---------- */
/* 有喉音的叫聲：鋸齒波走一條音高曲線，再過兩個共鳴 */
function voice(out, t, dur, pitch, formants, peak, { wobble = 0, rate = 7, breath = 0, type = 'sawtooth' } = {}) {
  const o = osc(type, pitch[0][1], t), g = K.ctx.createGain(), all = [o, g];
  for (const [at, f] of pitch.slice(1)) o.frequency.linearRampToValueAtTime(f, t + at * dur);
  swell(g, t, dur * .14, peak, dur * .45, dur * .42);
  for (const [f, q, k] of formants) { const b = filterOf('bandpass', f, q), kg = gainOf(k); o.connect(b); b.connect(kg); kg.connect(g); all.push(b, kg); }
  if (wobble) { const l = osc('sine', rate, t), lg = gainOf(wobble); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .1); all.push(l, lg); }
  g.connect(out); o.start(t); o.stop(t + dur + .1);
  if (breath) K.hiss(t, dur, peak * breath, 'bandpass', formants[0][0], formants[0][0], 1.5, out);
  o.onended = () => all.forEach(n => n.disconnect());
}
const CALLS = {
  bird: (o, t) => K.chirp(t, .07, o),
  song: (o, t) => { const f = rand(2300, 3300); for (let i = 0, n = 4 + Math.random() * 4 | 0; i < n; i++) K.tone('sine', f * pick([1, 1.12, 1.26, .9]), t + i * .13, .1, .06, o, f * pick([.94, 1.2, 1.4])); },
  cuckoo: (o, t) => { for (const d of [0, 1.05]) { K.tone('sine', 660, t + d, .2, .11, o, 645); K.tone('sine', 523, t + d + .3, .3, .11, o, 516); } },
  knock: (o, t) => { for (let i = 0; i < 11; i++) { K.tone('triangle', 940, t + i * .06, .03, .13 * Math.sin((i + 1) / 12 * Math.PI), o, 600); } },
  owl: (o, t) => [0, .34, .54, .95].forEach((d, i) => K.tone('sine', i === 3 ? 330 : 355, t + d, i === 3 ? .45 : .14, .1, o, 320)),
  hawk: (o, t) => voice(o, t, .95, [[0, 2050], [.2, 2500], [1, 1350]], [[2100, 3, 1], [3300, 4, .5]], .09, { wobble: 70, rate: 31, breath: .4 }),
  cow: (o, t) => voice(o, t, rand(1.2, 1.7), [[0, 118], [.3, 162], [.75, 150], [1, 108]], [[310, 4, 1], [720, 5, .7], [1500, 5, .15]], .5, { wobble: 3, rate: 5, breath: .08 }),
  sheep: (o, t) => voice(o, t, rand(.6, .9), [[0, 330], [.2, 385], [1, 300]], [[760, 4, 1], [1450, 5, .6], [2500, 5, .2]], .3, { wobble: 26, rate: 8.5, breath: .2 }),
  rooster: (o, t) => voice(o, t, 1.5, [[0, 480], [.12, 720], [.24, 620], [.38, 930], [.8, 860], [1, 430]], [[1150, 3, 1], [2300, 4, .6]], .22, { wobble: 14, rate: 24, breath: .25 }),
  hen: (o, t) => { for (let i = 0; i < 4; i++) voice(o, t + i * .22, i === 3 ? .3 : .09, [[0, 420], [.3, i === 3 ? 760 : 520], [1, 380]], [[1000, 3, 1], [2100, 4, .4]], .18); },
  dog: (o, t) => { for (const d of [0, .32]) voice(o, t + d, .17, [[0, 330], [.2, 420], [1, 190]], [[620, 3, 1], [1250, 4, .5]], .4, { breath: .5 }); },
  duck: (o, t) => { for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) voice(o, t + i * .2, .13, [[0, 300], [.3, 345], [1, 250]], [[980, 4, 1], [1900, 5, .7]], .28, { wobble: 24, rate: 60 }); },
  frog: (o, t) => { for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) voice(o, t + i * .36, .2, [[0, 115], [.5, 150], [1, 128]], [[520, 5, 1], [1250, 6, .5]], .4, { wobble: 40, rate: 36, type: 'square' }); },
  cricket: (o, t) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) K.tone('sine', 4350, t + k * .5 + i * .045, .028, .035, o); },
  drip: (o, t) => K.tone('sine', rand(700, 1300), t, .08, .1, o, rand(1500, 2300)),
  lap: (o, t) => K.hiss(t, rand(.7, 1.3), .2, 'lowpass', 420, 1100, .7, o),
  bubble: (o, t) => { for (let i = 0, n = 1 + Math.random() * 3 | 0; i < n; i++) { K.tone('sine', rand(60, 95), t + i * .16, .15, .5, o, rand(150, 230)); K.hiss(t + i * .16 + .08, .06, .22, 'lowpass', 700, 200, .7, o); } },
  steam: (o, t) => K.hiss(t, rand(.9, 2), .13, 'bandpass', 2600, 4200, 1.1, o),
  rumble: (o, t) => { K.tone('sine', 47, t, 2.2, .4, o, 30); K.hiss(t, 2.4, .3, 'lowpass', 90, 170, .8, o); },
  gust: (o, t) => K.hiss(t, rand(1.8, 3), .24, 'bandpass', 380, 900, 1.3, o),
  whistle: (o, t) => K.hiss(t, rand(1.6, 2.8), .16, 'bandpass', rand(620, 760), rand(900, 1200), 14, o),
  crack: (o, t) => { K.tone('sine', rand(900, 1500), t, .05, .16, o, 260); K.hiss(t, .05, .1, 'highpass', 3000, 2000, .7, o); },
  twinkle: (o, t) => { for (let i = 0; i < 3; i++) K.tone('sine', rand(2400, 4200), t + i * .09, .5, .02, o); },
  rattle: (o, t) => { for (let i = 0; i < 16; i++) K.hiss(t + i * .042, .022, .11 * Math.sin((i + 1) / 17 * Math.PI), 'bandpass', 5000, 4500, 1.1, o); },
  bell: (o, t) => { for (const d of [0, 1.5]) { K.tone('sine', 294, t + d, 2.6, .12, o); K.tone('sine', 589, t + d, 1.8, .06, o); K.tone('sine', 802, t + d, 1.1, .035, o); K.tone('sine', 1190, t + d, .6, .02, o); } },
  cowbell: (o, t) => { for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) { const d = i * rand(.2, .4); K.tone('triangle', 562, t + d, .22, .05, o); K.tone('triangle', 845, t + d, .16, .04, o); } }
};

/* 每種叫聲原本大小差很多，量過之後補到差不多大聲 */
const LOUD = { bird: 4.1, song: 4.8, cuckoo: 3.5, knock: 2.9, owl: 3.8, hawk: 5.7, cow: 2.2, sheep: 3.2, rooster: 3.8, hen: 5, dog: 2.7, duck: 3.3, frog: 2.4, cricket: 4.4, drip: 3, lap: 3.5, bubble: 1.4,
  steam: 4.8, rumble: 1.2, gust: 5.7, whistle: 22, crack: 2.4, twinkle: 5, rattle: 4, bell: 1.9, cowbell: 4.5 };
function call(name, out, far, pan) { const g = gainOf(LOUD[name] || 1), o = place(out, far, pan); g.connect(o); setTimeout(() => g.disconnect(), 6000); return g; }

/* ---------- 每種環境 ----------
   beds：[濾波器, 頻率, Q, 音量, 起伏每秒幾次, 起伏多少赫茲]；calls：[叫聲, 比重]；every：隔幾秒一聲 */
const PLACES = {
  Forest: { beds: [['bandpass', 2700, .6, .085, .17, 900], ['lowpass', 260, .6, .1, .07, 90]], calls: [['bird', 4], ['song', 4], ['cuckoo', 1.2], ['knock', 1], ['owl', .5]], every: [1, 3.2] },
  Hills: { beds: [['bandpass', 520, .8, .24, .11, 260], ['bandpass', 3000, .7, .03, .2, 900]], calls: [['bird', 2], ['hawk', 1], ['gust', 1.4], ['cricket', 2]], every: [1.6, 4.5] },
  Pastoral: { beds: [['bandpass', 2300, .6, .06, .14, 800], ['lowpass', 300, .6, .09, .08, 90]], calls: [['cow', 1.6], ['sheep', 2], ['cowbell', 1.6], ['bird', 2], ['song', 1.5]], every: [1.6, 4.4] },
  Rural: { beds: [['bandpass', 2000, .6, .05, .13, 700], ['lowpass', 280, .6, .09, .09, 90]], calls: [['hen', 2], ['rooster', .9], ['dog', 1.2], ['bell', .5], ['bird', 2], ['duck', .8]], every: [1.6, 4.4] },
  Lakeside: { beds: [['lowpass', 620, .7, .2, .21, 260], ['bandpass', 1500, .8, .05, .33, 600]], calls: [['lap', 4], ['frog', 1.6], ['duck', 1.6], ['drip', 2], ['bird', 1.2]], every: [.8, 2.6] },
  Snow: { beds: [['bandpass', 640, 1.6, .26, .09, 330], ['highpass', 5200, .6, .018, .13, 1200]], calls: [['whistle', 2.4], ['gust', 1.6], ['twinkle', 2], ['crack', 1], ['owl', .4]], every: [1.6, 4] },
  Volcano: { beds: [['lowpass', 95, .9, .85, .13, 40], ['bandpass', 420, .8, .1, .24, 160]], calls: [['bubble', 4], ['steam', 2], ['rumble', 1.3], ['crack', 1.4]], every: [.7, 2.4] },
  Desert: { beds: [['bandpass', 430, 1.1, .27, .08, 230], ['highpass', 4200, .6, .024, .19, 1300]], calls: [['gust', 2.4], ['hawk', 1], ['rattle', .8], ['cricket', 1.4], ['whistle', .7]], every: [2, 5] },
  // 異次元（和原本一樣的味道，叫聲加上左右遠近）
  deepsea: { gain: .6, beds: [['lowpass', 320, .7, .55, .08, 120]], own: g => (Math.random() < .12 ? K.whale(K.ctx.currentTime, .18, g) : K.tone('sine', rand(300, 700), K.ctx.currentTime, .09, .05, g, rand(1200, 2000))), every: [.25, 1.1] },
  dino: { gain: .6, beds: [['lowpass', 110, .8, .9], ['bandpass', 4200, 6, .05, 7, 600]], own: g => (Math.random() < .18 ? K.roar(K.ctx.currentTime, .12, g) : K.chirp(K.ctx.currentTime, .025, g)), every: [2.5, 6] },
  sky: { gain: .6, beds: [['bandpass', 650, .9, .45, .11, 330]], own: g => K.chirp(K.ctx.currentTime, .04, g), every: [1.5, 4.5] },
  candy: { gain: .8, beds: [['lowpass', 500, .5, .16]], own: g => K.bell(K.notes[pick([0, 1, 2, 4, 5]) + (Math.random() < .4 ? 2 : 0)], K.ctx.currentTime, .13, g), every: [.45, 1.4] },
  space: { gain: .6, drones: [[55, .1], [82.7, .06], [110.4, .03]], beds: [], own: g => K.tone('sine', rand(1500, 4000), K.ctx.currentTime, 1.6, .015, g), every: [1, 3] }
};
export const AMBIENT_PLACES = Object.keys(PLACES), AMBIENT_CALLS = Object.keys(CALLS);
/* 單獨聽一種叫聲（檢視工具用） */
export function callSound(name, far = 0) { K = audioKit(); if (K?.live) CALLS[name]?.(call(name, K.master, far, 0), K.ctx.currentTime + .03); }

let now = null, muffle = 1;
/* 天色改變環境聲：下雨多一層雨聲、鳥獸少叫；夜晚換成蟲鳴、貓頭鷹和青蛙 */
const GREEN = new Set(['Forest', 'Hills', 'Pastoral', 'Rural', 'Lakeside']), DRY = { Desert: .5, Volcano: .5 };
function under(name, sky) {
  const P = PLACES[name];
  if (!P?.calls) return P;
  if (sky === 'rain' && name !== 'Snow') { const k = DRY[name] || 1; return { ...P, beds: [...P.beds, ['bandpass', 1900, .45, .2 * k, .13, 260], ['highpass', 4600, .5, .055 * k, .21, 700]], calls: [...P.calls.map(([c, w]) => [c, w * (GREEN.has(name) && c !== 'frog' ? .3 : 1)]), ['drip', 4 * k], ['frog', GREEN.has(name) ? .8 : 0]] }; }
  if (sky === 'night' && GREEN.has(name)) return { ...P, calls: [['cricket', 6], ['owl', name === 'Forest' ? 2 : .9], ['frog', name === 'Lakeside' ? 4 : 1], ['gust', .6]], every: [.7, 2.2] };
  return P;
}
/* name：地景或異次元代號；null＝安靜。sky：天色（rr-weather.js），下雨和夜晚的聲音不同 */
export function ambience(name, sky = null) {
  const key = name && name + (sky === 'rain' || sky === 'night' ? ':' + sky : '');
  if (now?.name === key || !now && !name) return;
  K = audioKit();
  if (now) {
    const a = now; now = null;
    clearInterval(a.timer);
    try { a.gain.gain.cancelScheduledValues(K.ctx.currentTime); a.gain.gain.setTargetAtTime(.0001, K.ctx.currentTime, .6); } catch { /* 略過 */ }
    setTimeout(() => { a.nodes.forEach(n => { try { n.stop?.(); } catch { /* 已停 */ } n.disconnect(); }); a.gain.disconnect(); }, 3200);
  }
  const P = under(name, sky);
  if (!P || !K) return;
  const { ctx } = K, gain = ctx.createGain(), nodes = [], t = ctx.currentTime;
  gain.gain.setValueAtTime(.0001, t); gain.gain.setTargetAtTime((P.gain ?? .5) * muffle, t, .8);
  gain.connect(K.master);
  for (const [type, f, q, level, rate, depth] of P.beds) {
    const s = ctx.createBufferSource(), fl = filterOf(type, f, q), g = gainOf(level);
    s.buffer = K.noise(); s.loop = true; s.connect(fl); fl.connect(g); g.connect(gain); s.start(t, Math.random() * 2);
    nodes.push(s, fl, g);
    if (rate) {   // 風一陣一陣：頻率和音量一起慢慢起伏
      const l = osc('sine', rate, t), lg = gainOf(depth), vg = gainOf(level * .4); l.connect(lg); lg.connect(fl.frequency); l.connect(vg); vg.connect(g.gain); l.start(t); nodes.push(l, lg, vg);
    }
  }
  for (const [f, level] of P.drones || []) { const o = osc('sine', f, t), g = gainOf(level); o.connect(g); g.connect(gain); o.start(t); nodes.push(o, g); }
  const total = (P.calls || []).reduce((a, c) => a + c[1], 0);
  let next = t + rand(.4, 1.2);
  const timer = setInterval(() => {
    K = audioKit();
    if (!K?.live || ctx.currentTime < next) return;
    next = ctx.currentTime + rand(...P.every);
    if (P.own) { P.own(place(gain, rand(0, .35))); return; }
    let r = Math.random() * total;
    const [name] = P.calls.find(c => (r -= c[1]) <= 0) || P.calls[0];
    CALLS[name](call(name, gain, rand(.05, .85)), ctx.currentTime + .02);
  }, 120);
  now = { name: key, gain, nodes, timer, level: P.gain ?? .5 };
}
/* 進隧道時外面的聲音變小（1＝正常） */
export function muffleAmbience(k) {
  if (Math.abs(k - muffle) < .04) return;
  muffle = k;
  if (now) now.gain.gain.setTargetAtTime(now.level * k, audioKit().ctx.currentTime, .2);
}

/* ---------- 觀眾、煙火、典禮 ---------- */
let people = null;
const pause = () => new Promise(r => setTimeout(r, 0));
/* 一群人（四十個不同高低的「耶——」）和掌聲，先算好放著 */
async function makePeople(ctx) {
  const sr = 24000, make = (sec, fill) => { const b = ctx.createBuffer(2, sr * sec | 0, sr); for (let c = 0; c < 2; c++) fill(b.getChannelData(c)); return b; };
  const norm = (x, level) => { let e = 0; for (const v of x) e += v * v; const g = level / (Math.sqrt(e / x.length) || 1); for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i] * g)); };
  const cheer = make(3.4, x => {
    for (let p = 0; p < 26; p++) {
      const f0 = rand(190, 520), at = rand(0, .5) * sr | 0, len = rand(1.5, 2.8) * sr | 0, up = rand(1.12, 1.45), vib = rand(4, 7), F = [[rand(620, 860), .985, 1], [rand(1150, 1900), .98, .6], [rand(2500, 3100), .97, .22]].map(([f, r, g]) => ({ a: 2 * r * Math.cos(2 * Math.PI * f / sr), b: -r * r, g: g * (1 - r), y1: 0, y2: 0 }));
      let ph = Math.random();
      for (let i = 0; i < len && at + i < x.length; i++) {
        const k = i / len, f = f0 * (1 + (up - 1) * Math.min(1, k * 5) - .18 * Math.max(0, k - .6)) * (1 + .012 * Math.sin(i / sr * vib * 6.283));
        ph += f / sr; if (ph > 1) ph -= 1;
        const s = (ph * 2 - 1) + (Math.random() - .5) * .7, e = Math.min(1, k * 9) * Math.pow(1 - k, .8);
        let y = 0; for (const q of F) { const v = s * q.g + q.a * q.y1 + q.b * q.y2; q.y2 = q.y1; q.y1 = v; y += v; }
        x[at + i] += y * e;
      }
    }
    norm(x, .2);
  });
  await pause();
  const claps = make(3, x => {
    for (let n = 0; n < 420; n++) {
      const at = Math.random() * (x.length - 900) | 0, g = Math.random() ** 2 + .08, f = rand(900, 2300), r = .965, a = 2 * r * Math.cos(2 * Math.PI * f / sr); let y1 = 0, y2 = 0;
      for (let i = 0; i < 800; i++) { const s = (Math.random() * 2 - 1) * Math.exp(-i / 90), y = s * .2 + a * y1 - r * r * y2; y2 = y1; y1 = y; x[at + i] += y * g; }
    }
    norm(x, .12);
  });
  return { cheer, claps };
}
function crowdOut(out, t, buf, sec, peak, rate = 1) {
  const s = K.ctx.createBufferSource(), g = K.ctx.createGain();
  s.buffer = buf; s.loop = sec > buf.duration; s.playbackRate.value = rate;
  swell(g, t, .12, peak, Math.max(0, sec - .9), .8);
  s.connect(g); g.connect(out); s.start(t); s.stop(t + sec + .2);
  s.onended = () => { s.disconnect(); g.disconnect(); };
}
function crowd(sec, cheerPeak, clapPeak) {
  K = audioKit();
  if (!K) return;
  const go = () => { const t = K.ctx.currentTime + .02; if (cheerPeak) { crowdOut(K.master, t, people.cheer, Math.min(sec, 3.2), cheerPeak); if (sec > 4) crowdOut(K.master, t + 2.4, people.cheer, 3.2, cheerPeak * .7, 1.06); } if (clapPeak) crowdOut(K.master, t + .25, people.claps, sec, clapPeak); };
  if (people?.cheer) go(); else (people ??= makePeople(K.ctx)).then(p => { people = p; go(); });
}
/* 先把觀眾聲算好（進比賽時呼叫，衝線時才不會慢半拍） */
export function warmCrowd() { const k = audioKit(); if (k && !people) people = makePeople(k.ctx).then(p => (people = p)); }
/* 煙火：咻——碰！劈哩啪啦；left：左右 */
export function firework(left = 0, wait = 0, whistle = true) {
  K = audioKit();
  if (!K?.live) return;
  const t = K.ctx.currentTime + wait, o = place(K.master, rand(.1, .4), left, 7 + wait);
  if (whistle) { K.tone('sine', 620, t, .7, .05, o, 1900); K.hiss(t, .7, .07, 'bandpass', 900, 2600, 3, o); }
  const b = t + (whistle ? .75 : 0);
  K.tone('sine', 120, b, .7, .8, o, 32); K.hiss(b, .3, .6, 'lowpass', 1900, 300, .7, o); K.hiss(b + .03, 1.3, .22, 'lowpass', 600, 110, .7, o);
  for (let i = 0; i < 16; i++) K.hiss(b + .28 + Math.random() * .8, .035, .13 * Math.random() + .03, 'highpass', 3600, 2600, .8, o);
}
addSfx({
  crowd: () => crowd(5, .55, .5),
  'crowd:small': () => crowd(2.6, .22, .16),
  applause: () => crowd(4, 0, .55),
  /* 進站：叮咚鈴聲、月台上的觀眾歡呼 */
  station: t => { K = audioKit(); const o = place(K.master, .15, .3); K.bell(784, t, .16, o); K.bell(622, t + .42, .16, o); crowd(2.6, .2, .16); },
  /* 頒獎：小鼓滾奏越來越急，最後一聲重擊 */
  drumroll: t => { K = audioKit(); for (let i = 0, d = 0; d < 1.5; i++) { K.hiss(t + d, .045, .07 + .15 * d / 1.5, 'bandpass', 1900, 1500, .8, K.master); K.hiss(t + d, .06, .3 + .5 * d / 1.5, 'bandpass', 420, 300, 1.4, K.master); K.tone('triangle', 185, t + d, .04, .16 + .2 * d / 1.5, K.master, 150); d += .052 - .012 * d / 1.5; } },
  cymbal: t => { K = audioKit(); K.hiss(t, 1.9, .3, 'highpass', 5200, 3800, .6); K.tone('sine', 95, t, .5, .7, K.master, 38); K.hiss(t, .12, .35, 'lowpass', 1500, 300, .7); },
  /* 衝線：時間變慢的下沉聲，再「轟」地恢復 */
  slowmo: t => { K = audioKit(); K.tone('sine', 190, t, 1, .4, K.master, 42); K.hiss(t, 1.1, .3, 'bandpass', 2600, 260, 1.4); K.tone('triangle', 95, t, 1.2, .16, K.master, 30); },
  /* 騰空後落地 */
  land: t => { K = audioKit(); K.tone('sine', 105, t, .3, .6, K.master, 34); K.hiss(t, .22, .4, 'lowpass', 1400, 220, .7); K.tone('triangle', 420, t + .01, .08, .16, K.master, 210); K.tone('triangle', 640, t + .05, .06, .09, K.master, 330); },
  /* 超車：從旁邊「咻」地過去 */
  pass: t => { K = audioKit(); const o = place(K.master, 0, -.5); K.hiss(t, .5, .9, 'bandpass', 700, 2600, 1.2, o); K.hiss(t + .28, .6, .7, 'bandpass', 2300, 420, 1.2, place(K.master, 0, .6)); [0, 2, 4].forEach((s, i) => K.tone('triangle', K.notes[s + 2], t + .1 + i * .07, .16, .1)); }
});
