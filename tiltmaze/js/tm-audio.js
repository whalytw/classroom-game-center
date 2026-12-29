/* 滾球迷宮 — 聲音：短音效（assets/sound/sfx.mp3 切開來播；還沒下載好時先用下面的簡單合成音）、球滾動、背景音樂、轉場與慶祝的配樂。
   瀏覽器規定要先點一下畫面才能出聲：unlock() 掛在 pointerup。 */
import { AT, PAD, musicLen, ROLL_LEN, ROLLS } from './tm-sfx.js?v=tm19';
let quiet = false;   // 學生自己關掉遊戲音效（背景音樂另外由 music() 決定）
export function setSfx(on) { quiet = !on; if (quiet && rolling) { rolling.g.gain.setTargetAtTime(0, ac.currentTime, .05); rolling.last = -1; } }
let ac = null, out = null, mus = null, musOn = true, vol = 0.6, noise = null, lastBump = 0, sprite = null, cuts = {};
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (!ac) { ac = new AC(); out = ac.createGain(); out.gain.value = vol; mus = ac.createGain(); mus.gain.value = musOn ? 1 : 0; mus.connect(out); const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ac.state === 'suspended') ac.resume().then(again).catch(() => {}); else again();
}
/* 教師端的音樂開關：背景音樂與頒獎配樂走 mus，關掉時照樣往前播，再打開就接上；音效不受影響 */
export function muteMusic(on) { musOn = on; if (mus) mus.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .12); }
export const musicLevel = () => (now?.s && mus ? mus.gain.value : 0);   // 檢查用
export function setVolume(v) { const was = vol; vol = v; if (out) out.gain.value = v; if (ac && !!was !== !!v) again(); }
function tone(f, at, len, k = 0.25, type = 'sine', to = f) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03); }
function hiss(at, len, k, f) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t); s.stop(t + len); }
const SFX = {
  tick: () => tone(880, 0, 0.09, 0.2, 'triangle'), go: () => { tone(1175, 0, 0.35, 0.25, 'triangle'); tone(1760, 0, 0.35, 0.12); },
  land: () => { hiss(0, 0.12, 0.4, 600); tone(150, 0, 0.16, 0.35, 'sine', 70); },
  port: () => { tone(300, 0, 0.22, 0.22, 'sine', 1500); tone(1500, 0.14, 0.26, 0.16, 'triangle', 700); },
  pop: () => tone(420, 0, 0.12, 0.25, 'sine', 780), ding: () => [784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.4, 0.22, 'triangle')), bonk: () => { tone(220, 0, 0.28, 0.28, 'square', 140); tone(165, 0.14, 0.32, 0.2, 'square', 110); },
  fall: () => { tone(900, 0, 0.75, 0.24, 'sine', 110); hiss(0.68, 0.25, 0.3, 500); }, open: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.5, 0.18, 'triangle')),
  goal: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.45, 0.25, 'triangle')), end: () => [784, 659, 523].forEach((f, i) => tone(f, i * 0.2, 0.5, 0.22, 'triangle')),
  boom: () => { hiss(0, 0.5, 0.8, 420); tone(120, 0, 0.45, 0.5, 'sine', 38); }, whoosh: () => { hiss(0, 0.45, 0.3, 1800); tone(220, 0, 0.5, 0.16, 'sine', 880); }, boing: () => { tone(180, 0, 0.12, 0.3, 'triangle', 700); tone(700, 0.12, 0.3, 0.2, 'sine', 240); },   // 過關轉場
  key: () => { tone(620, 0, 0.09, 0.25, 'square'); tone(930, 0.09, 0.18, 0.2, 'triangle'); }, shut: () => { hiss(0, 0.1, 0.35, 700); tone(240, 0, 0.16, 0.25, 'triangle', 130); }, jump: () => tone(260, 0, 0.32, 0.28, 'sine', 1100), lock: () => { hiss(0, 0.08, 0.3, 1400); tone(330, 0, 0.12, 0.2, 'square', 180); tone(247, 0.1, 0.16, 0.18, 'square', 150); }, free: () => { tone(660, 0, 0.1, 0.16, 'triangle'); tone(880, 0.08, 0.16, 0.16, 'triangle'); },
  spot: () => { tone(740, 0, 0.09, 0.26, 'square'); tone(1480, 0.08, 0.26, 0.24, 'square'); }, rush: () => { hiss(0, 0.5, 0.35, 1500); tone(140, 0, 0.5, 0.25, 'sawtooth', 420); }, slam: () => { hiss(0, 0.2, 0.7, 700); tone(170, 0, 0.24, 0.5, 'sine', 55); tone(520, 0.05, 0.3, 0.16, 'triangle', 190); }, thud: () => { hiss(0, 0.14, 0.5, 450); tone(110, 0, 0.18, 0.4, 'sine', 50); },   // 連鎖門關上、打開；守衛發現、衝刺、撞到球、撞牆
  gem: () => [1319, 1760, 2093].forEach((f, i) => tone(f, i * 0.06, 0.3, 0.18, 'triangle')),   // 按鈕、門關上、彈跳墊、星星
  bump: v => { const n = performance.now(); if (n - lastBump < 70) return; lastBump = n; const k = Math.min(1, v / 4); hiss(0, 0.07, 0.35 * k, 900); tone(190, 0, 0.08, 0.3 * k, 'sine', 90); }
};
/* name 音效；v 撞牆的速度；o：{ mat 球的材質, rate 高低（星星一顆比一顆高）, k 音量, pan 左右 } */
export function sfx(name, v, o = {}) {
  if (!ac || !vol || quiet || ac.state !== 'running') return;
  try {
    let k = o.k ?? 1; if (name === 'bump') { const n = performance.now(); if (n - lastBump < 70) return; k = Math.min(1, v / 4) ** 1.2; name = AT[o.mat] ? o.mat : 'metal'; if (!sprite) { SFX.bump(v); return; } lastBump = n; o = { ...o, rate: .92 + Math.random() * .16 }; }
    if (!sprite || !AT[name]) { SFX[name]?.(v); return; }
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.(), [at, len] = cuts[name] ||= cut(name); s.buffer = sprite; s.playbackRate.value = o.rate || 1; g.gain.value = k; s.connect(g); if (p) { p.pan.value = o.pan || 0; g.connect(p); p.connect(out); } else g.connect(out); s.start(0, at, len);
  } catch (e) { console.warn('音效失敗', name, e); }
}
/* MP3 解開後會前後差幾毫秒：找出這一格真正開始有聲音的地方，碰撞聲才不會慢半拍 */
function cut(name) { const [t, len] = AT[name], d = sprite.getChannelData(0), sr = sprite.sampleRate, a = Math.round((t - .05) * sr), b = Math.round((t + .08) * sr); let i = a; while (i < b && Math.abs(d[i]) < .004) i++; const at = Math.max(t - .05, i / sr - .002); return [at, t + len - at]; }
/* 轉場與慶祝的配樂（assets/sound 的 MP3）。warm 先下載備用；track 開始播，下載得慢就從該播到的地方接上，回傳 { stop(淡出秒數) } */
const files = new Map(), load = key => { if (!files.has(key)) { const p = fetch(new URL(`../assets/sound/${key}.mp3?v=tm19`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)); p.catch(() => files.delete(key)); files.set(key, p); if (files.size > 12) files.delete(files.keys().next().value); } return files.get(key); };
const on = () => ac && vol;
const get = key => fetch(new URL(`../assets/sound/${key}.mp3?v=tm19`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b));
/* 第一次點畫面後：下載短音效，把先前要求的背景音樂接上 */
let asked = false; function again() { if (!asked && vol) { asked = true; get('sfx').then(b => { sprite = b; cuts = {}; }).catch(e => { asked = false; console.warn('音效下載失敗，先用簡單的合成音', e); }); } tuneUp(); }

/* ---------- 背景音樂 ---------- */
let want = null, now = null, hurry = false, soft = false;   // want 想播哪一首、now 正在播的 { id, s, g, f }
/* id：主題（null＝停）；o：{ k 音量, fast 最後 30 秒加快, duck 答題時變小聲變悶 } */
export function music(id, o = {}) { want = id ? { id, k: o.k ?? 1 } : null; hurry = !!o.fast; soft = !!o.duck; tuneUp(); }
function tuneUp() {
  if (!ac) return; const t = ac.currentTime, id = on() ? want?.id : null;
  if (now && now.id !== id) { const n = now; now = null; n.off = true; if (n.s) { n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, .25); n.s.stop(t + 1.4); } }
  if (id && !now && ac.state === 'running') { const n = now = { id }; get('music-' + id).then(b => { if (n.off) return; const s = n.s = ac.createBufferSource(), g = n.g = ac.createGain(), f = n.f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + musicLen(id); f.type = 'lowpass'; f.frequency.value = 18000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(mus); s.start(0, PAD); tuneUp(); }).catch(e => { if (now === n) now = null; console.warn('背景音樂下載失敗', id, e); }); }
  if (now?.s) { now.g.gain.setTargetAtTime((want.k || 0) * (soft ? .16 : .42), t, .3); now.f.frequency.setTargetAtTime(soft ? 900 : 18000, t, .2); now.s.playbackRate.setTargetAtTime(hurry ? 1.122 : 1, t, .4); }
}

/* ---------- 球滾動的聲音：每格呼叫一次。v 速度（格／秒，0＝停）、mat 球的材質、gr 地面（ice、sand、plate、deck） ---------- */
const rolls = {}; let rolling = null;
export function roll(v, mat = 'metal', gr = '') {
  if (!on() || quiet || ac.state !== 'running') return; if (!ROLLS.includes(mat)) mat = 'metal'; if (gr === 'sand') mat = 'soft'; const t = ac.currentTime;
  if (!rolls[mat]) { if (v < .1) return; const R = rolls[mat] = {}; get('roll-' + mat).then(b => { R.b = b; }).catch(e => { setTimeout(() => delete rolls[mat], 5000); console.warn('球聲下載失敗', e); }); }
  if (rolling && rolling.mat !== mat) { const o = rolling; rolling = null; o.g.gain.setTargetAtTime(0, t, .05); o.s.stop(t + .4); }
  if (!rolling) { const b = rolls[mat]?.b; if (!b || v < .1) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + ROLL_LEN; g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, PAD + Math.random() * (ROLL_LEN - .1)); rolling = { mat, s, g, last: -1 }; }
  const k = Math.min(1, v / 4.2), q = Math.round(k * 40) + (gr ? gr.length * 100 : 0); if (q === rolling.last) return; rolling.last = q;   // 有變才更新，不要每格都排一次
  rolling.g.gain.setTargetAtTime(k < .02 ? 0 : (.1 + .6 * k) * Math.min(1, k * 8) * (gr === 'ice' ? .55 : 1), t, .05); rolling.s.playbackRate.setTargetAtTime((.72 + .62 * k) * (gr === 'ice' ? 1.35 : gr === 'plate' || gr === 'deck' ? .82 : 1), t, .06);
}
export function warm(key) { if (on() && !quiet) load(key).catch(e => console.warn('配樂下載失敗', key, e)); }
export function track(key, k = 1) {
  if (!on() || quiet) return { stop() {} }; let s = null, g = null, off = false; const t0 = performance.now();
  Promise.all([load(key), ac.state === 'running' ? 0 : ac.resume()]).then(([b]) => { const at = (performance.now() - t0) / 1000; if (off || at > b.duration - .3) return; s = ac.createBufferSource(); g = ac.createGain(); s.buffer = b; const now = ac.currentTime, v = .85 * k; g.gain.setValueAtTime(at > .06 ? 0 : v, now); g.gain.linearRampToValueAtTime(v, now + .05); s.connect(g); g.connect(key === 'podium' ? mus : out); s.start(now, at > .06 ? at : 0); }).catch(e => console.warn('配樂播不出來', key, e));
  return { stop(fade = .2) { off = true; if (!s) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); try { s.stop(t + fade + .02); } catch {} } };
}
