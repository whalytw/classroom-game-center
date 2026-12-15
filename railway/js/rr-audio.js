/* 礦車競速 — 音效（答對、答錯、出發、完賽、加速），音檔從 math-railway-race 網站載入 */
import { assetUrl } from './rr-scene.js?v=rr17';

const CUES = { correct: { file: 'correct', gain: 0.9 }, wrong: { file: 'wrong', gain: 0.9 }, depart: { file: 'depart', gain: 0.8 }, finish: { file: 'finish', gain: 1 }, charge: { file: 'charge', gain: 0.7 } };
let ctx = null, master = null, volume = 0.6;
const buffers = new Map();

/* 要在使用者點擊時呼叫（瀏覽器規定） */
export function unlockAudio() {
  try {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C(); master = ctx.createGain(); master.connect(ctx.destination);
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
function whale(t, peak, out = master) {
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(290, t + 1.2); o.frequency.linearRampToValueAtTime(150, t + 2.8);
  lfo.frequency.value = 5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
  env(g, t, .6, peak, 2.4);
  o.connect(g); g.connect(out); o.start(t); lfo.start(t); o.stop(t + 3.2); lfo.stop(t + 3.2);
  o.onended = () => { o.disconnect(); lfo.disconnect(); lg.disconnect(); g.disconnect(); };
}
function chirp(t, peak, out = master) {
  const f = 2400 + Math.random() * 1400;
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tone('sine', f, t + i * .11, .07, peak, out, f * 1.35);
}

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
    case 'item:roll': for (let i = 0; i < 8; i++) tone('square', 600 + (i % 4) * 180, t + i * .07, .05, .05); break;
    case 'item:get': [0, 4, 7].forEach((s, i) => bell(NOTES[s] * 2, t + i * .07, .14)); break;
    case 'item:throw': hiss(t, .35, .3, 'bandpass', 900, 2600, 2); break;
    case 'item:hit': tone('square', 160, t, .35, .18, master, 50); hiss(t, .4, .4, 'lowpass', 1600, 300); break;
    case 'item:boost': hiss(t, 1.2, .45, 'bandpass', 400, 3000, 1.2); tone('sawtooth', 110, t, 1, .08, master, 440); break;
    case 'item:star': for (let i = 0; i < 12; i++) tone('triangle', NOTES[(i * 2) % 8] * 2, t + i * .06, .08, .07); break;
    case 'item:shield': tone('sine', 300, t, .6, .14, master, 900); tone('sine', 450, t + .05, .6, .08, master, 1350); break;
    case 'item:pop': hiss(t, .18, .5, 'highpass', 2000, 2000); tone('sine', 900, t, .12, .1, master, 300); break;
    case 'item:rewind': tone('sawtooth', 900, t, .7, .07, master, 180); tone('sawtooth', 600, t + .1, .6, .05, master, 120); break;
    case 'item:magnet': tone('sine', 70, t, 1.1, .3, master, 140); tone('square', 140, t, 1, .04, master, 280); break;
    case 'item:banana': tone('sine', 700, t, .3, .14, master, 200); tone('sine', 500, t + .25, .35, .12, master, 1200); break;
    case 'item:zap': hiss(t, .6, .6, 'highpass', 3000, 800); tone('square', 80, t, .5, .2, master, 40); break;
    case 'item:freeze': for (let i = 0; i < 6; i++) bell(2400 + Math.random() * 1600, t + i * .05, .06); hiss(t, .6, .25, 'highpass', 6000, 3000); break;
    case 'item:ink': hiss(t, .5, .5, 'lowpass', 500, 150); tone('sine', 200, t, .3, .15, master, 90); break;
    case 'item:ghost': tone('sine', 520, t, 1, .09, master, 260); tone('sine', 780, t + .05, .9, .05, master, 390); hiss(t, .9, .12, 'bandpass', 1200, 500, 3); break;
    case 'item:slime': tone('sine', 140, t, .35, .2, master, 60); hiss(t + .05, .3, .3, 'lowpass', 900, 200); break;
    case 'item:splat': tone('sine', 220, t, .18, .16, master, 70); hiss(t, .16, .22, 'lowpass', 700, 150); break;
    case 'item:eagle': tone('sawtooth', 1900, t, .55, .07, master, 1100); tone('triangle', 2100, t + .02, .5, .08, master, 1250); hiss(t, .5, .14, 'highpass', 2500, 1800); break;
    case 'item:snatch': hiss(t, .25, .4, 'bandpass', 700, 2400, 1.5); tone('sawtooth', 1700, t + .1, .4, .07, master, 1000); break;
    case 'item:curse': tone('sawtooth', 220, t, 1.1, .1, master, 82); tone('sawtooth', 233, t + .02, 1.1, .08, master, 87); tone('sine', 110, t, 1.2, .2, master, 41); break;
    case 'item:blocked': bell(NOTES[7] * 2, t, .16); bell(NOTES[4] * 2, t + .08, .12); break;
    /* 異次元收集品：一排越吸越高 */
    case 'gem': { const k = n % 5; bell(NOTES[Math.min(7, 2 + k)] * 2, t, .1); tone('triangle', NOTES[Math.min(7, 2 + k)] * 2, t, .09, .05); break; }
    /* 主題大事件 */
    case 'event:deepsea': whale(t, .4); whale(t + 1.6, .25); break;
    case 'event:dino': roar(t, .45); tone('sine', 45, t + .2, 1.4, .35, master, 30); tone('sine', 45, t + 1.4, 1.2, .3, master, 30); break;
    case 'event:sky': hiss(t, 2.2, .3, 'bandpass', 400, 900, .7); [0, 4, 7, 4].forEach((s, i) => tone('triangle', NOTES[s], t + .3 + i * .22, .4, .09)); break;
    case 'event:candy': for (let i = 0; i < 14; i++) bell(NOTES[(i * 3) % 8] * 2, t + i * .09 + Math.random() * .05, .07); break;
    case 'event:space': hiss(t, 1.6, .45, 'bandpass', 2400, 300, 2); tone('sine', 1800, t, 1.4, .06, master, 200); hiss(t + 1.6, 1.6, .35, 'bandpass', 2400, 300, 2); break;
    case 'badge': [0, 2, 4, 7].forEach((s, i) => bell(NOTES[s] * 2, t + i * .09, .12)); tone('triangle', NOTES[7], t + .4, .6, .1); break;
    case 'landmark:space': tone('sine', 55, t, 2.5, .35, master, 41); tone('sine', 82.5, t + .1, 2.4, .2, master, 61); break;
  }
}

/* 異次元環境音：進去時淡入，出來時淡出 */
let amb = null;
export function ambience(theme) {
  if (amb?.theme === theme) return;
  if (amb) {
    const a = amb; amb = null;
    clearInterval(a.timer);
    try { a.gain.gain.cancelScheduledValues(ctx.currentTime); a.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, .4); } catch { /* 略過 */ }
    setTimeout(() => { a.nodes.forEach(n => { try { n.stop?.(); } catch { /* 已停 */ } n.disconnect(); }); a.gain.disconnect(); }, 2500);
  }
  if (!theme || !ctx || !master) return;
  const gain = ctx.createGain(), nodes = [], t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t); gain.gain.setTargetAtTime(.6, t, .8);
  gain.connect(master);
  const bed = (type, f, q, level, lfoRate = 0, lfoDepth = 0) => {   // 一直流動的底噪（水聲、風聲、低鳴）
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuffer(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = level;
    s.connect(fl); fl.connect(g); g.connect(gain); s.start(t, Math.random() * 2);
    nodes.push(s, fl, g);
    if (lfoRate) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = lfoRate; lg.gain.value = lfoDepth; l.connect(lg); lg.connect(fl.frequency); l.start(t); nodes.push(l, lg); }
  };
  const drone = (f, level) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = level; o.connect(g); g.connect(gain); o.start(t); nodes.push(o, g); };
  let events = () => {}, every = [1, 2];
  if (theme === 'deepsea') {
    bed('lowpass', 320, .7, .55, .08, 120);
    events = () => Math.random() < .12 ? whale(ctx.currentTime, .18, gain) : tone('sine', 300 + Math.random() * 400, ctx.currentTime, .09, .05, gain, 1200 + Math.random() * 800);
    every = [.25, 1.1];
  } else if (theme === 'dino') {
    bed('lowpass', 110, .8, .9);
    bed('bandpass', 4200, 6, .05, 7, 600);    // 蟲鳴
    events = () => Math.random() < .18 ? roar(ctx.currentTime, .12, gain) : chirp(ctx.currentTime, .025, gain);
    every = [2.5, 6];
  } else if (theme === 'sky') {
    bed('bandpass', 650, .9, .45, .11, 330);   // 風
    events = () => chirp(ctx.currentTime, .04, gain);
    every = [1.5, 4.5];
  } else if (theme === 'candy') {
    bed('lowpass', 500, .5, .08);
    const scale = [0, 1, 2, 4, 5];   // 五聲音階，怎麼敲都好聽
    events = () => bell(NOTES[scale[Math.floor(Math.random() * scale.length)] + (Math.random() < .4 ? 2 : 0)], ctx.currentTime, .05, gain);
    every = [.45, 1.4];
  } else {   // 宇宙
    drone(55, .1); drone(82.7, .06); drone(110.4, .03);
    events = () => tone('sine', 1500 + Math.random() * 2500, ctx.currentTime, 1.6, .015, gain);
    every = [1, 3];
  }
  let next = 0;
  const timer = setInterval(() => {
    if (!live()) return;
    if (ctx.currentTime < next) return;
    events();
    next = ctx.currentTime + every[0] + Math.random() * (every[1] - every[0]);
  }, 120);
  amb = { theme, gain, nodes, timer };
}

/* ---------- 背景音樂（大螢幕）：原版的 8 首配樂，每場可指定或隨機 ---------- */
let music = null, lastTrack = null;
const musicFiles = new Map();
export const audioReady = () => !!ctx && ctx.state === 'running';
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
  if (!musicFiles.has(track)) {
    const p = fetch(assetUrl(`assets/audio/${track}.mp3`)).then(r => { if (!r.ok) throw new Error('音樂載入失敗'); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b));
    p.catch(() => musicFiles.delete(track));
    musicFiles.set(track, p);
  }
  const gain = ctx.createGain(), token = { track, gain, source: null };
  gain.gain.value = 0.0001;
  gain.connect(ctx.destination);
  music = token;
  musicFiles.get(track).then(buf => {
    if (music !== token) return;
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.connect(gain); s.start();
    token.source = s;
    gain.gain.setTargetAtTime(0.42 * vol, ctx.currentTime, 0.4);
  }).catch(e => console.warn('背景音樂', e));
  return track;
}
/* 最後衝刺：音樂加快一點（1 = 原速） */
export function musicRate(rate) {
  const src = music?.source;
  if (!src || !ctx) return;
  try { src.playbackRate.setTargetAtTime(rate, ctx.currentTime, .8); } catch { /* 略過 */ }
}
export function stopMusic(fade = 1.2) {
  const m = music;
  music = null;
  if (!m || !ctx) return;
  m.gain.gain.cancelScheduledValues(ctx.currentTime);
  m.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3);
  setTimeout(() => { try { m.source?.stop(); } catch { /* 已停 */ } m.source?.disconnect(); m.gain.disconnect(); }, fade * 1000 + 300);
}
