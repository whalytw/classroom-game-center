/* 礦車競速 — 音效（答對、答錯、出發、完賽、加速）與大螢幕配樂，音檔從 math-railway-race 網站載入
   行進聲在 rr-cart-sound.js、環境聲與觀眾在 rr-ambience.js，都接到這裡的總輸出 */
import { assetUrl } from './rr-scene.js?v=rr47';

const CUES = { correct: { file: 'correct', gain: 0.9 }, wrong: { file: 'wrong', gain: 0.9 }, depart: { file: 'depart', gain: 0.8 }, finish: { file: 'finish', gain: 1 }, charge: { file: 'charge', gain: 0.7 } };
let ctx = null, master = null, limiter = null, volume = 0.6;
const buffers = new Map();

/* 要在使用者點擊時呼叫（瀏覽器規定） */
export function unlockAudio() {
  try {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C(); master = ctx.createGain();
      limiter = ctx.createDynamicsCompressor();   // 總輸出保護：很多聲音疊在一起也不會破音
      limiter.threshold.value = -9; limiter.knee.value = 6; limiter.ratio.value = 14; limiter.attack.value = .003; limiter.release.value = .18;
      master.connect(limiter); limiter.connect(ctx.destination);
      master.gain.value = volume;
      for (const [cue, { file }] of Object.entries(CUES)) {
        const p = fetch(assetUrl(`assets/audio/${file}.wav?v=19`)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b));
        buffers.set(cue, p);
        p.then(b => buffers.set(cue, b), () => buffers.delete(cue));
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { /* 沒有音效裝置時略過 */ }
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
export function play(cue) {
  if (!ctx || !volume || ctx.state !== 'running') return;
  const b = buffers.get(cue);
  if (!b || typeof b.then === 'function') return;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; g.gain.value = CUES[cue].gain;
  src.connect(g); g.connect(master);
  src.onended = () => { src.disconnect(); g.disconnect(); };
  src.start();
}

/* ---------- 合成音效（不用音檔）：答題手感、異次元環境音 ---------- */
let noise = null;
function noiseBuffer() {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = i & 1 ? w : b * 3.5; }   // 白噪＋一點低頻
  }
  return noise;
}
const live = () => ctx && volume && ctx.state === 'running' && !document.hidden;
/* 給行進聲、環境聲用：同一個輸出、同一組合成工具（還沒有聲音裝置時回傳 null） */
export const audioKit = () => (ctx ? { ctx, master, live: live(), noise: noiseBuffer, tone, hiss, bell, roar, whale, chirp, notes: NOTES } : null);
function env(gainNode, t, attack, peak, release) {
  const g = gainNode.gain;
  g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(peak, t + attack); g.exponentialRampToValueAtTime(0.0001, t + attack + release);
}
function tone(type, freq, t, dur, peak, out = master, glide = null) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  env(g, t, Math.min(0.02, dur / 4), peak, dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  o.onended = () => { o.disconnect(); g.disconnect(); };
  return o;
}
function hiss(t, dur, peak, type, f0, f1 = f0, q = 1, out = master) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuffer(); s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, Math.min(0.08, dur / 3), peak, dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
}
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
function bell(freq, t, peak, out = master) { tone('sine', freq, t, 1.4, peak, out); tone('sine', freq * 2.76, t, .5, peak * .35, out); tone('sine', freq * 5.4, t, .2, peak * .15, out); }
function roar(t, peak, out = master) {
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(190, t + .35); o.frequency.exponentialRampToValueAtTime(55, t + 1.9);
  lfo.frequency.value = 23; lg.gain.value = 22; lfo.connect(lg); lg.connect(o.frequency);
  f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3;
  env(g, t, .25, peak, 1.8);
  o.connect(f); f.connect(g); g.connect(out);
  o.start(t); lfo.start(t); o.stop(t + 2.2); lfo.stop(t + 2.2);
  o.onended = () => { o.disconnect(); lfo.disconnect(); lg.disconnect(); f.disconnect(); g.disconnect(); };
  hiss(t, 1.8, peak * .5, 'bandpass', 500, 180, .8, out);
}
/* 魔龍的吼聲：兩層走音的低吼，加上沙啞的氣音 */
function dragonRoar(t, peak) { roar(t, peak); roar(t + .09, peak * .6); tone('sawtooth', 62, t + .05, 2, peak * .3, master, 38); hiss(t + .1, 2, peak * .55, 'bandpass', 900, 260, .7); }
function whale(t, peak, out = master) {
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(290, t + 1.2); o.frequency.linearRampToValueAtTime(150, t + 2.8);
  lfo.frequency.value = 5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
  env(g, t, .6, peak, 2.4);
  o.connect(g); g.connect(out); o.start(t); lfo.start(t); o.stop(t + 3.2); lfo.stop(t + 3.2);
  o.onended = () => { o.disconnect(); lfo.disconnect(); lg.disconnect(); g.disconnect(); };
}
/* 翼龍的叫聲：沙啞的高音，先往上衝再滑下來；n 是一輪裡的第幾聲 */
function squawk(t, peak, n = 0) {
  const base = [980, 1120, 900][n % 3], long = [.42, .36, .6][n % 3], f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  f.type = 'bandpass'; f.frequency.setValueAtTime(1500, t); f.frequency.linearRampToValueAtTime(2700, t + long * .3); f.frequency.linearRampToValueAtTime(1300, t + long); f.Q.value = 1.3;
  lfo.type = 'square'; lfo.frequency.value = 58; lg.gain.value = 75; lfo.connect(lg);
  env(g, t, .035, peak, long); f.connect(g); g.connect(master);
  const parts = [1, 1.51, .5].map((k, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth'; o.frequency.setValueAtTime(base * k * .72, t); o.frequency.exponentialRampToValueAtTime(base * k * 1.25, t + long * .28); o.frequency.exponentialRampToValueAtTime(base * k * .62, t + long); lg.connect(o.frequency); o.connect(f); o.start(t); o.stop(t + long + .1); return o; });
  lfo.start(t); lfo.stop(t + long + .1); hiss(t, long * .9, peak * .5, 'bandpass', 3400, 1700, 1.2);
  lfo.onended = () => { [...parts, lfo, lg, f, g].forEach(x => x.disconnect()); };
}
function chirp(t, peak, out = master) {
  const f = 2400 + Math.random() * 1400;
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tone('sine', f, t + i * .11, .07, peak, out, f * 1.35);
}

const EXTRA_SFX = {};
export const addSfx = list => { Object.assign(EXTRA_SFX, list); };
export function sfx(name, n = 0) {
  if (!live()) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'sparkle': for (let i = 0; i < 4; i++) tone('sine', 2200 + Math.random() * 2200, t + i * .045, .12, .08); break;
    case 'combo': {   // 連對：越多音越高
      const k = Math.min(4, Math.floor(n / 3));
      [0, 2, 4, 5].forEach((s, i) => tone('triangle', NOTES[Math.min(7, s + k)], t + i * .075, .18, .16));
      if (n >= 5) tone('square', NOTES[Math.min(7, 5 + k)] / 2, t + .3, .35, .05);
      break;
    }
    case 'puff': hiss(t, .7, .35, 'lowpass', 900, 200); tone('square', 220, t, .25, .05, master, 110); break;
    case 'timeout': tone('square', 440, t, .12, .06); tone('square', 330, t + .16, .22, .06); break;
    case 'whoosh': hiss(t, .9, .5, 'bandpass', 300, 3200, 1.4); tone('sine', 110, t + .15, 1.1, .4, master, 34); break;
    case 'roar': roar(t, .55); break;
    case 'landmark:deepsea': whale(t, .35); break;
    case 'landmark:sky': [0, 2, 4, 7].forEach((s, i) => tone('triangle', NOTES[Math.min(7, s)] / 2, t + i * .14, .5, .12)); break;
    case 'landmark:candy': [0, 2, 4, 6].forEach((s, i) => bell(NOTES[s], t + i * .09, .12)); break;
    /* 道具卡 */
    case 'sprint': [0, 2, 4, 7].forEach((s, i) => tone('square', NOTES[Math.min(7, s)] / 2, t + i * .1, .16, .09)); tone('sawtooth', NOTES[7] / 2, t + .4, .6, .08); break;
    case 'fanfare': [[0, 0], [4, .15], [7, .3], [7, .45], [5, .6], [7, .75]].forEach(([s, d]) => { tone('triangle', NOTES[Math.min(7, s)], t + d, .25, .14); tone('square', NOTES[Math.min(7, s)] / 2, t + d, .2, .04); }); break;
    /* 異次元收集品：一排越吸越高 */
    case 'gem': { const k = n % 5; bell(NOTES[Math.min(7, 2 + k)] * 2, t, .1); tone('triangle', NOTES[Math.min(7, 2 + k)] * 2, t, .09, .05); break; }
    /* 主題大事件 */
    case 'event:deepsea': whale(t, .4); whale(t + 1.6, .25); break;
    case 'event:dino': roar(t, .45); tone('sine', 45, t + .2, 1.4, .35, master, 30); tone('sine', 45, t + 1.4, 1.2, .3, master, 30); break;
    case 'event:sky': hiss(t, 2.2, .3, 'bandpass', 400, 900, .7); [0, 4, 7, 4].forEach((s, i) => tone('triangle', NOTES[s], t + .3 + i * .22, .4, .09)); break;
    case 'event:candy': for (let i = 0; i < 14; i++) bell(NOTES[(i * 3) % 8] * 2, t + i * .09 + Math.random() * .05, .07); break;
    case 'event:space': hiss(t, 1.6, .45, 'bandpass', 2400, 300, 2); tone('sine', 1800, t, 1.4, .06, master, 200); hiss(t + 1.6, 1.6, .35, 'bandpass', 2400, 300, 2); break;
    /* 獄炎魔龍：遠方的吼聲、橫越時的咆哮、從後方俯衝、噴火、掠過頭頂 */
    case 'dragon:far': roar(t, .16); hiss(t, 2.4, .18, 'lowpass', 160, 500, .8); break;
    case 'ptero': squawk(t, .2, n); break;
    case 'dragon:roar': dragonRoar(t, .6); break;
    case 'dragon:dive': tone('sine', 41, t, 1.6, .4, master, 36); tone('sine', 41, t + .8, 1.6, .4, master, 34); hiss(t + .4, 2.2, .45, 'bandpass', 220, 1500, .9); break;
    case 'dragon:fire': dragonRoar(t, .3); hiss(t, 4.6, .6, 'lowpass', 500, 1500, .5); hiss(t + .1, 4.4, .3, 'bandpass', 900, 420, .7); for (let i = 0; i < 26; i++) hiss(t + .3 + i * .16 + Math.random() * .1, .06, .16, 'highpass', 1800 + Math.random() * 2500); break;
    case 'dragon:pass': hiss(t, 1.7, .6, 'bandpass', 1200, 180, 1.1); tone('sine', 70, t, 1.4, .45, master, 28); dragonRoar(t + .5, .45); break;
    /* 霸王龍追車：遠處的腳步與低吼、衝出樹林、每一步、撲上來咬、追不上了仰頭大吼 */
    /* 大白鯊：越來越急的心跳聲 → 衝出來的水聲 → 咬空的喀嚓聲 → 轉身游走 */
    case 'shark:near': [0, .22, .95, 1.17, 1.75, 1.95, 2.4, 2.58, 2.95, 3.12, 3.42, 3.58].forEach((d, i) => tone('sine', i % 2 ? 50 : 62, t + d, .2, .2 + .022 * i, master, 34)); break;
    case 'shark:burst': hiss(t, 1.3, .45, 'lowpass', 300, 1500, .9); tone('sawtooth', 70, t, 1.1, .16, master, 42); tone('sine', 44, t, 1.2, .3, master, 30); break;
    case 'shark:snap': hiss(t - .02, .3, .3, 'lowpass', 900, 250, .8); hiss(t + .04, .05, .5, 'highpass', 2400, 1300, .8); tone('square', 170, t + .04, .08, .24, master, 60); tone('sine', 60, t + .04, .3, .34, master, 30); break;
    case 'shark:give': hiss(t, 1.6, .32, 'lowpass', 1200, 240, .8); [0, .16, .3, .42].forEach((d, i) => tone('sine', 420 + i * 120, t + .3 + d, .09, .09, master, 760 + i * 150)); break;
    case 'trex:near': roar(t, .14); [.1, .75, 1.3].forEach((d, i) => tone('sine', 52, t + d, .3, .22 + .08 * i, master, 28)); break;
    case 'trex:burst': roar(t, .6); roar(t + .12, .3); hiss(t, .9, .4, 'bandpass', 1800, 500, .8); break;
    case 'trex:step': tone('sine', 58, t, .22, .36, master, 26); hiss(t, .12, .14, 'lowpass', 420, 120, .7); break;
    case 'trex:snap': roar(t - .02, .34); hiss(t + .1, .05, .5, 'highpass', 2200, 1200, .8); tone('square', 190, t + .1, .07, .22, master, 70); break;
    case 'trex:give': roar(t, .5); roar(t + .1, .3); tone('sine', 45, t + .1, 1.6, .3, master, 30); break;
    case 'badge': [0, 2, 4, 7].forEach((s, i) => bell(NOTES[s] * 2, t + i * .09, .12)); tone('triangle', NOTES[7], t + .4, .6, .1); break;
    case 'landmark:space': tone('sine', 55, t, 2.5, .35, master, 41); tone('sine', 82.5, t + .1, 2.4, .2, master, 61); break;
    default: if (ITEM_SFX[name]) ITEM_SFX[name](t);   // 道具卡、升級：見下面
      else EXTRA_SFX[name]?.(t, n);                    // 觀眾、車站、典禮：rr-ambience.js 加進來的
  }
}

/* ---------- 道具卡音效：好幾層疊起來（低頻重擊＋噪音＋旋律），再加一點殘響，經過壓縮器才不會爆音 ---------- */
let bus = null;
function itemBus() {
  if (bus) return bus;
  bus = ctx.createGain();
  const comp = ctx.createDynamicsCompressor(), conv = ctx.createConvolver(), wet = ctx.createGain();
  comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .22;
  const n = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, n, ctx.sampleRate);   // 殘響：越來越小聲的雜訊
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
  conv.buffer = ir; wet.gain.value = .26;
  bus.connect(comp); bus.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(master);
  return bus;
}
const T = (type, f, t, dur, peak, glide = null) => tone(type, f, t, dur, peak, bus, glide);
const H = (t, dur, peak, type, f0, f1 = f0, q = 1) => hiss(t, dur, peak, type, f0, f1, q, bus);
/* 厚實的和弦：每個音兩個稍微走音的鋸齒波，濾波器慢慢打開或關上 */
function pad(freqs, t, dur, peak, f0 = 600, f1 = 4200) {
  const f = ctx.createBiquadFilter(), g = ctx.createGain(), all = [];
  f.type = 'lowpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * .6);
  env(g, t, Math.min(.06, dur / 4), peak, dur);
  for (const fr of freqs) for (const det of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + .15); all.push(o); }
  f.connect(g); g.connect(bus);
  all[0].onended = () => { all.forEach(o => o.disconnect()); f.disconnect(); g.disconnect(); };
}
/* 重擊：低頻往下掉＋爆裂聲 */
function boom(t, peak = .7, low = 34) { T('sine', 170, t, .75, peak, low); T('triangle', 95, t, .4, peak * .5, 40); H(t, .16, peak * .7, 'lowpass', 4200, 500); H(t + .02, .7, peak * .28, 'lowpass', 900, 120); }
const shine = (t, n, peak, base = 2200, gap = .04) => { for (let i = 0; i < n; i++) bell(base * (1 + Math.random() * 1.1), t + i * gap + Math.random() * .02, peak, bus); };
const arp = (notes, t, gap, dur, peak, type = 'triangle', mul = 1) => notes.forEach((k, i) => T(type, NOTES[k] * mul, t + i * gap, dur, peak));
/* 帶顫音的怪聲（幽靈、詛咒） */
function wail(f0, f1, t, dur, peak, rate = 6, depth = 18, type = 'sine') {
  const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); l.frequency.value = rate; lg.gain.value = depth;
  l.connect(lg); lg.connect(o.frequency); env(g, t, dur * .25, peak, dur * .8); o.connect(g); g.connect(bus);
  o.start(t); l.start(t); o.stop(t + dur * 1.1 + .1); l.stop(t + dur * 1.1 + .1);
  o.onended = () => [o, l, lg, g].forEach(x => x.disconnect());
}
const crackle = (t, n, span, peak) => { for (let i = 0; i < n; i++) H(t + Math.random() * span, .03 + Math.random() * .05, peak * (.4 + Math.random() * .6), 'highpass', 3000 + Math.random() * 4000); };

const ITEM_FX = {
  'item:roll': t => { for (let i = 0; i < 14; i++) T('square', 520 + (i % 5) * 150 + i * 22, t + i * .072, .045, .05); H(t, 1, .07, 'bandpass', 600, 3200, 2); },
  'item:get': t => { pad([523, 659, 784], t, .7, .07, 1200, 6000); [0, 4, 7].forEach((k, i) => bell(NOTES[k] * 2, t + i * .07, .16, bus)); shine(t + .2, 6, .035, 3000); },
  'item:cast': t => { H(t, .28, .35, 'bandpass', 400, 3600, 1.5); boom(t + .12, .4, 50); pad([392, 587, 784], t + .12, .6, .07); shine(t + .16, 7, .04); },
  'item:throw': t => { H(t, .28, .35, 'bandpass', 400, 3600, 1.5); boom(t + .12, .35, 50); shine(t + .14, 5, .035); H(t + .6, .5, .42, 'bandpass', 2800, 500, 1.6); T('sawtooth', 900, t + .6, .45, .05, 180); },
  // 追蹤龜殼：大爆炸＋碎片落地
  'item:hit': t => { boom(t, 1, 28); H(t, .9, .55, 'lowpass', 2600, 160); T('sawtooth', 220, t, .5, .16, 45); crackle(t + .12, 14, .7, .22); T('square', 1200, t + .02, .12, .06, 300); for (let i = 0; i < 4; i++) T('triangle', 420 - i * 60, t + .5 + i * .13, .09, .09, 200); },
  // 火箭蘑菇：點火、引擎咆哮、往上衝的音
  'item:boost': t => { boom(t, .65, 46); H(t, 2.4, .5, 'bandpass', 280, 3400, .9); T('sawtooth', 70, t, 2, .16, 330); T('sawtooth', 71.5, t, 2, .14, 336); arp([0, 2, 4, 5, 7], t + .08, .07, .16, .09, 'square', .5); pad([262, 392, 523], t + .1, 1.6, .06, 500, 5200); },
  // 無敵星星：英雄式號角＋閃亮琶音
  'item:star': t => { boom(t, .45, 60); pad([523, 659, 784, 1047], t, 1.5, .075, 900, 7000); arp([0, 2, 4, 7, 4, 7], t, .09, .2, .13, 'square', .5); for (let i = 0; i < 18; i++) T('triangle', NOTES[(i * 2 + (i >> 3)) % 8] * 2, t + .1 + i * .065, .1, .06); shine(t + .3, 14, .035, 2600, .07); },
  // 能量護盾：充能上升、能量罩合上
  'item:shield': t => { T('sine', 180, t, .6, .2, 900); T('sine', 270, t + .03, .6, .13, 1350); H(t, .6, .16, 'bandpass', 800, 5200, 3); boom(t + .55, .4, 70); pad([440, 660, 880], t + .55, .9, .07, 1800, 5000); shine(t + .58, 7, .04, 2800); },
  'item:pop': t => { boom(t, .5, 60); T('sine', 1400, t, .4, .16, 420); T('sine', 2100, t, .3, .1, 640); shine(t + .03, 10, .05, 3000, .03); H(t, .3, .3, 'highpass', 3500, 6000); },
  'item:blocked': t => { bell(NOTES[7] * 2, t, .2, bus); bell(NOTES[4] * 2, t + .06, .16, bus); T('square', 2400, t, .1, .06, 1800); boom(t, .35, 70); shine(t + .08, 8, .04); },
  // 時光倒轉：倒帶、滴答越來越快、回到原點的鐘聲
  'item:rewind': t => { T('sawtooth', 1500, t, 1.1, .07, 130); T('sawtooth', 1120, t + .04, 1.05, .06, 100); H(t, 1.2, .2, 'bandpass', 4200, 300, 3); for (let i = 0, d = 0; i < 12; i++) { T('square', i % 2 ? 1900 : 1500, t + d, .03, .07); d += .15 * Math.pow(.86, i); } boom(t + 1.35, .45, 55); bell(523, t + 1.35, .24, bus); bell(784, t + 1.4, .16, bus); shine(t + 1.4, 7, .035); },
  // 磁力：電磁嗡嗡聲越來越強
  'item:magnet': t => { wail(62, 150, t, 1.7, .4, 17, 12, 'sawtooth'); wail(124, 300, t, 1.7, .16, 23, 20, 'square'); T('sine', 45, t, 1.6, .4, 92); crackle(t, 18, 1.5, .13); H(t, 1.5, .18, 'bandpass', 300, 2200, 4); boom(t + 1.4, .4, 50); },
  // 香蕉皮：滑稽的滑音＋頭暈的小鳥
  'item:banana': t => { T('sine', 480, t, .22, .2, 1500); T('sine', 1500, t + .2, .7, .2, 190); T('triangle', 1480, t + .22, .68, .1, 185); H(t + .18, .5, .28, 'bandpass', 2400, 600, 5); boom(t + .88, .45, 48); for (let i = 0; i < 6; i++) T('sine', 2100 + (i % 2) * 420, t + 1.05 + i * .11, .07, .07, 2600); },
  // 閃電：劈啪、兩聲雷、隆隆尾音
  'item:zap': t => { for (const d of [0, .42]) { H(t + d, .5, .95, 'highpass', 1800, 500); T('square', 1500, t + d, .16, .12, 60); T('sawtooth', 2600, t + d, .1, .08, 120); boom(t + d + .03, .9, 26); } crackle(t, 26, 1.1, .26); H(t + .5, 2, .4, 'lowpass', 380, 60); T('sawtooth', 100, t + .9, .7, .06, 96); },
  // 冰凍：冷風、結晶音、凍結的「喀」
  'item:freeze': t => { H(t, 1.1, .34, 'highpass', 7000, 2600); H(t, 1.3, .2, 'bandpass', 2600, 700, 4); for (let i = 0; i < 16; i++) bell(1900 + i * 120 + Math.random() * 600, t + .05 + i * .045, .05, bus); pad([880, 1108, 1319], t + .1, 1.3, .035, 5000, 1200); crackle(t + .5, 12, .4, .25); boom(t + .75, .5, 60); T('square', 190, t + .75, .1, .12, 90); },
  // 墨魚汁：咕嚕、噗滋、黏稠地流下來
  'item:ink': t => { boom(t, .55, 42); H(t, .5, .6, 'lowpass', 1500, 180); T('sine', 330, t, .3, .24, 80); for (let i = 0; i < 7; i++) T('sine', 170 + Math.random() * 120, t + .3 + i * .12, .1, .13, 90 + Math.random() * 280); H(t + .3, 1.1, .22, 'lowpass', 420, 140); },
  // 幽靈：飄忽的哭聲、倒吸氣
  'item:ghost': t => { wail(720, 300, t, 1.6, .17, 6, 34); wail(905, 380, t + .08, 1.5, .11, 5.4, 40); wail(1220, 500, t + .25, 1.3, .06, 7, 50); H(t, 1.5, .22, 'bandpass', 500, 2600, 5); pad([220, 261.6, 311], t, 1.5, .05, 900, 300); for (let i = 0; i < 8; i++) bell(1900 - i * 150, t + .5 + i * .07, .035, bus); },
  'item:steal': t => { H(t, .5, .25, 'bandpass', 600, 3800, 3); for (let i = 0; i < 9; i++) bell(NOTES[Math.min(7, i)] * 2, t + .12 + i * .05, .09, bus); pad([523, 659, 784], t + .5, .7, .06, 1600, 6000); wail(520, 880, t, .7, .07, 8, 24); },
  // 香蕉皮落地：啪嗒、彈兩下
  'item:peel': t => { T('sine', 620, t, .16, .22, 180); H(t, .12, .3, 'lowpass', 1600, 300); T('sine', 420, t + .2, .12, .14, 160); T('sine', 340, t + .34, .1, .09, 150); },
  // 黏液：一坨一坨掉下來
  'item:slime': t => { for (let i = 0; i < 6; i++) { const d = i * .13 + Math.random() * .04; T('sine', 260 + Math.random() * 120, t + d, .2, .26, 55); H(t + d, .16, .36, 'lowpass', 1300, 220); } for (let i = 0; i < 6; i++) T('sine', 300 + Math.random() * 300, t + .7 + i * .11, .08, .09, 700 + Math.random() * 500); boom(t, .4, 45); },
  'item:splat': t => { T('sine', 320, t, .22, .3, 60); H(t, .2, .5, 'lowpass', 1500, 180); T('sine', 180, t + .1, .25, .14, 420); H(t + .12, .3, .18, 'bandpass', 900, 300, 4); },
  // 老鷹：長嘯、拍翅膀
  'item:eagle': t => { for (const [d, p] of [[0, 1], [.48, .7]]) { wail(2500, 1250, t + d, .62, .13 * p, 30, 90, 'sawtooth'); wail(2560, 1290, t + d, .6, .12 * p, 27, 70); } for (let i = 0; i < 5; i++) H(t + .1 + i * .19, .16, .34, 'lowpass', 900, 200); H(t, .9, .22, 'bandpass', 500, 3200, 1.6); },
  'item:snatch': t => { H(t, .22, .6, 'bandpass', 900, 4200, 1.4); boom(t + .06, .5, 55); crackle(t + .05, 8, .2, .25); wail(2300, 1300, t + .22, .5, .11, 30, 80, 'sawtooth'); for (let i = 0; i < 4; i++) H(t + .3 + i * .17, .15, .28, 'lowpass', 900, 200); },
  // 降級：低沉的詠唱、不和諧和弦往下墜、惡魔笑聲
  'item:curse': t => { boom(t, .75, 26); pad([110, 116.5, 164.8, 174.6], t, 2, .1, 1800, 220); T('sawtooth', 330, t, 1.3, .09, 62); wail(196, 98, t, 1.9, .2, 5, 9, 'sawtooth'); for (let i = 0; i < 6; i++) T('sawtooth', 210 - i * 14, t + 1 + i * .14, .1, .11, 120 - i * 6); for (let i = 0; i < 5; i++) bell(330 * Math.pow(.94, i), t + .2 + i * .22, .08, bus); },
  // 充電：電流嗡嗡往上衝、充滿的叮
  'item:charge': t => { T('sawtooth', 110, t, 1, .1, 880); T('square', 220, t, 1, .045, 1760); H(t, 1, .15, 'bandpass', 400, 4000, 4); crackle(t, 10, .9, .12); arp([0, 2, 4, 7], t + .8, .06, .2, .12, 'square', 1); pad([523, 659, 784, 1047], t + .95, .8, .07, 1500, 7000); shine(t + 1, 8, .04, 3000); },
  // 蟲洞：被吸進漩渦、穿出去的一聲
  'item:warp': t => { wail(200, 1600, t, 1, .12, 9, 60, 'sawtooth'); H(t, 1.1, .4, 'bandpass', 200, 3000, 2); T('sine', 80, t + .9, .5, .4, 30); boom(t + .95, .55, 40); H(t + .95, .4, .3, 'highpass', 6000, 1500); shine(t + 1, 10, .035, 2500, .03); },
  // 提示：靈光一閃、刷刷刪掉兩個
  'item:hint': t => { bell(NOTES[4] * 2, t, .2, bus); bell(NOTES[7] * 2, t + .12, .2, bus); T('triangle', 1319, t + .3, .4, .08); shine(t + .2, 5, .03, 3500); H(t + .4, .12, .2, 'bandpass', 3000, 800, 3); H(t + .56, .12, .2, 'bandpass', 3000, 800, 3); },
  // 幸運草：清脆的大調琶音
  'item:lucky': t => { arp([0, 2, 4, 7, 4, 7], t, .07, .25, .12, 'triangle', 2); pad([523, 659, 784], t + .3, .8, .06, 1500, 6000); shine(t + .2, 10, .035, 3200, .05); },
  // 雙倍：禮物彈開＋號角
  'item:double': t => { H(t, .1, .4, 'bandpass', 2000, 600, 2); boom(t + .05, .4, 60); arp([0, 4, 7, 7], t + .1, .09, .18, .13, 'square', 1); pad([523, 659, 784, 1047], t + .4, 1, .08, 1200, 7000); T('square', 1047, t + .45, .3, .07); T('square', 1568, t + .6, .4, .07); shine(t + .4, 12, .04, 2800); },
  // 反射鏡：玻璃般的閃光
  'item:mirror': t => { for (let i = 0; i < 6; i++) bell(2000 + i * 350, t + i * .05, .1, bus); T('sine', 1760, t, .9, .06, 1700); pad([880, 1320, 1760], t + .1, 1, .05, 3000, 8000); H(t, .5, .1, 'highpass', 8000, 4000); },
  // 反射！鏡面被打得一聲脆響，攻擊咻地彈回去
  'item:reflect': t => { T('square', 2400, t, .12, .1, 1200); bell(3100, t, .25, bus); bell(2300, t + .01, .2, bus); boom(t, .45, 80); crackle(t, 10, .25, .2); H(t + .1, .5, .35, 'bandpass', 600, 4500, 1.5); wail(500, 1800, t + .1, .5, .08, 12, 40); },
  // 題目難度升降、JET 4／5
  levelup: t => { arp([0, 2, 4, 7], t, .08, .22, .14, 'square', .5); pad([523, 659, 784, 1047], t + .3, .9, .07, 1200, 6500); shine(t + .32, 8, .04); boom(t + .3, .3, 70); },
  leveldown: t => { T('triangle', 523, t, .18, .13); T('triangle', 440, t + .15, .18, .12); T('triangle', 349, t + .3, .35, .13); },
  jet4: t => { H(t, 1.1, .45, 'bandpass', 300, 4200, 1); boom(t, .6, 42); T('sawtooth', 120, t, .9, .12, 620); pad([330, 494, 659], t + .08, 1, .07, 700, 6000); },
  jet5: t => { H(t, 1.5, .5, 'bandpass', 300, 5200, 1); boom(t, .8, 34); T('sawtooth', 130, t, 1.1, .12, 880); pad([523, 659, 784, 1047], t + .1, 1.6, .08, 800, 8000); arp([0, 2, 4, 5, 7, 5, 7], t + .08, .075, .18, .11, 'square', .5); shine(t + .3, 16, .04, 2600, .06); }
};
const ITEM_SFX = Object.fromEntries(Object.entries(ITEM_FX).map(([k, f]) => [k, t => { itemBus(); f(t); }]));

/* ---------- 背景音樂（大螢幕）：原版的 8 首配樂，每場可指定或隨機 ----------
   一場只有一首主題曲；開了「隨情境換音樂」時，進異次元、被追、最後衝刺、頒獎會暫時換成別首（交叉淡入淡出），
   結束後從剛才停下的地方接回主題曲。深海不換歌，而是讓同一首聽起來像在水裡。 */
export const SCENES = {
  race: {},
  'rift:space': { tracks: ['tech-rave-faster', 'hyperflight-racing'] },
  'rift:sky': { tracks: ['hyperflight-racing', 'racing-game-menu'] },
  'rift:candy': { tracks: ['retro-level-3', 'racing-game-menu'] },
  'rift:dino': { tracks: ['battle-rpg-theme', 'super-wreck-roadway'] },
  'rift:deepsea': { water: true },
  chase: { tracks: ['determined-pursuit', 'battle-rpg-theme'], gain: 1.12 },
  sprint: { tracks: ['hyper-ultra-racing', 'super-wreck-roadway'], rate: 1.04, gain: 1.08 },
  podium: { tracks: ['racing-game-menu', 'hyperflight-racing'], gain: .8 }
};
let gate = null, gateOn = true;   // 教師端的音樂開關：關掉時音樂照樣往前播，再打開就接上
export function muteMusic(on) { gateOn = on; if (gate) gate.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .12); }
export const musicLevel = () => (music?.deck?.source && gate ? gate.gain.value : 0);   // 檢查用
let music = null, lastTrack = null;   // music：{ base, vol, scene, bus, deck, spots }
const musicFiles = new Map();
export const audioReady = () => !!ctx && ctx.state === 'running';
function musicFile(track) {
  let p = musicFiles.get(track);
  if (p) musicFiles.delete(track);
  else {
    p = fetch(assetUrl(`assets/audio/${track}.mp3`)).then(r => { if (!r.ok) throw new Error('音樂載入失敗'); return r.arrayBuffer(); }).then(b => new OfflineAudioContext(2, 1, 32000).decodeAudioData(b));   // 32 kHz：省三分之一記憶體，聽不出差別
    p.catch(() => musicFiles.delete(track));
  }
  musicFiles.set(track, p);   // 最近用過的排最後，只留四首在記憶體
  while (musicFiles.size > 4) musicFiles.delete(musicFiles.keys().next().value);
  return p;
}
function startDeck(m, track, S, fade) {
  const gain = ctx.createGain(), water = ctx.createBiquadFilter(), deck = { track, gain, water, source: null, rate: 1 };
  gain.gain.value = 0.0001; water.type = 'lowpass'; water.frequency.value = 18000; water.Q.value = .5;
  water.connect(gain); gain.connect(m.bus);
  m.deck = deck;
  musicFile(track).then(buf => {
    if (m.deck !== deck || music !== m) return;
    const s = ctx.createBufferSource(), from = (m.spots.get(track) || 0) % buf.duration;
    s.buffer = buf; s.loop = true; s.connect(water); s.start(0, from);
    Object.assign(deck, { source: s, at: ctx.currentTime, from });
    dress(m, S);
    gain.gain.setTargetAtTime(0.42 * (S.gain || 1), ctx.currentTime, fade);
  }).catch(e => console.warn('背景音樂', e));
}
function endDeck(m, deck, fade) {
  if (!deck) return;
  if (deck.source) m.spots.set(deck.track, deck.from + (ctx.currentTime - deck.at) * deck.rate);
  deck.gain.gain.cancelScheduledValues(ctx.currentTime);
  deck.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3);
  setTimeout(() => { try { deck.source?.stop(); } catch { /* 已停 */ } deck.source?.disconnect(); deck.water.disconnect(); deck.gain.disconnect(); }, fade * 1000 + 400);
}
/* 同一首歌的裝扮：快慢、是不是在水裡 */
function dress(m, S) {
  const d = m.deck;
  if (!d?.source) return;
  d.rate = (S.rate || 1) * (S.water ? .94 : 1) * m.rate;
  d.source.playbackRate.setTargetAtTime(d.rate, ctx.currentTime, .6);
  d.water.frequency.setTargetAtTime(S.water ? 720 : 18000, ctx.currentTime, .5);
}
/* choice：'random' 或曲目代號；回傳實際播放的曲目代號 */
export function playMusic(choice, vol, tracks) {
  stopMusic(0.3);
  if (!ctx || !choice || choice === 'off') return null;
  let track = choice;
  if (choice === 'random') {
    const pool = tracks.filter(t => t !== lastTrack);
    track = pool[Math.floor(Math.random() * pool.length)];
  }
  lastTrack = track;
  const bus = ctx.createGain();
  if (!gate) { gate = ctx.createGain(); gate.gain.value = gateOn ? 1 : 0; gate.connect(limiter); }
  bus.gain.value = vol; bus.connect(gate);
  music = { base: track, vol, scene: 'race', bus, deck: null, spots: new Map(), rate: 1 };
  startDeck(music, track, SCENES.race, .4);
  return track;
}
/* 換情境：SCENES 裡的代號；回傳正在播的曲目 */
export function musicScene(name) {
  const m = music, S = SCENES[name] || SCENES.race;
  if (!m || m.scene === name) return m?.deck?.track ?? null;
  m.scene = name;
  const track = S.tracks ? S.tracks.find(t => t !== m.base) : m.base;
  if (m.deck?.track === track) { dress(m, S); m.deck.gain.gain.setTargetAtTime(0.42 * (S.gain || 1), ctx.currentTime, .4); return track; }
  endDeck(m, m.deck, 1.5);
  startDeck(m, track, S, .45);
  return track;
}
export const musicNow = () => (music ? { track: music.deck?.track, scene: music.scene } : null);
/* 重要的聲音（衝線、吼叫）出現時，音樂先讓開一下 */
export function duckMusic(depth = .45, seconds = 1.4) {
  if (!music || !ctx) return;
  const g = music.bus.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(music.vol * depth, t, .06); g.setTargetAtTime(music.vol, t + seconds, .5);
}
/* 最後衝刺：音樂加快一點（1 = 原速） */
export function musicRate(rate) {
  if (!music || !ctx) return;
  music.rate = rate; dress(music, SCENES[music.scene] || {});
}
export function stopMusic(fade = 1.2) {
  const m = music;
  music = null;
  if (!m || !ctx) return;
  endDeck(m, m.deck, fade);
  setTimeout(() => m.bus.disconnect(), fade * 1000 + 600);
}
