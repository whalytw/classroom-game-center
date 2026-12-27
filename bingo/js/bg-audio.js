import { CLIPS, MARK } from './bg-real-map.js?v=bg32';
/* 賓果連線 — 音效與配樂：動物、水火、碰撞、掌聲等用真實錄音（assets/sound/real.mp3），其餘與備援是程式合成。瀏覽器規定要先點一下畫面才能出聲：unlockAudio() 掛在 pointerup。
   音訊鏈：每個聲音 → 立體聲定位 → 乾聲＋殘響（程式產生的空間脈衝）→ 高低頻修飾 → 壓縮器 → 喇叭。
   大型音效（重擊、龍吼、人群、合唱、弦樂）先用離線算圖做成取樣（bake），播放時只要一個節點，疊很多層也不會卡。
   sfx(名稱, ...參數)：一次性音效；music(情緒, 長度, 高潮時間[], 從第幾秒開始)：開獎動畫的配樂（和開獎時間點對齊）。 */
let ac = null, master = null, comp = null, dry = null, rev = null, vol = 0.6, noiseBuf = null;

let musOn = true;
/* 教師端的音樂開關：關掉時配樂照樣往前播，再打開就接上；音效不受影響 */
export function muteMusic(on) { musOn = on; if (ac && master) for (const n of [master.mus, rev.mus]) n.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .12); }
export const musicLevel = () => ((curBgm || curMusic) && master ? master.mus.gain.value : 0);   // 檢查用
let liteAudio = false;   // 學生平板：只做常用的幾個取樣
export function unlockAudio(o = {}) {
  if (o.lite) liteAudio = true;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    buildChain();
    setTimeout(bakeAll, 400);
    if (!liteAudio) loadReal();   // 學生平板不下載真實錄音，照舊用合成音
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
// 主輸出鏈（用目前的 ac 建；離線算樂檢查時會對 OfflineAudioContext 再建一次）
function buildChain() {
  master = ac.createGain(); master.gain.value = vol;
  comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
  // 壓縮器後加柔性削波（tanh），峰值超過時圓滑壓下，不會數位破音
  const sh = ac.createWaveShaper(), cv = new Float32Array(2048);
  for (let i = 0; i < cv.length; i++) { const x = i / 1023.5 - 1; cv[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); }
  sh.curve = cv; sh.oversample = '2x';
  const lo = ac.createBiquadFilter(), hi = ac.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 105; lo.gain.value = 2.5; hi.type = 'highshelf'; hi.frequency.value = 7000; hi.gain.value = 2.5;   // 低頻厚一點、高頻亮一點
  master.connect(lo); lo.connect(hi); hi.connect(comp); comp.connect(sh); sh.connect(ac.destination);
  dry = ac.createGain(); dry.connect(master);
  master.mus = ac.createGain(); master.mus.gain.value = musOn ? 1 : 0; master.mus.connect(master);   // 配樂（答題、開獎、頒獎）都走這裡，教師端可以單獨關掉
  // 殘響：雙聲道指數衰減雜訊，前段加幾個早期反射，聽起來像大廳
  const conv = ac.createConvolver(), len = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { const x = i / len; lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - x, 3.2) * (x < 0.002 ? x / 0.002 : 1); }
    [0.013, 0.021, 0.034, 0.047].forEach((s, j) => { const p = Math.floor((s + ch * 0.004) * ac.sampleRate); d[p] += 0.5 / (j + 1); });
  }
  conv.buffer = ir;
  rev = ac.createGain(); rev.gain.value = 0.55; rev.connect(conv); conv.connect(master); rev.mus = ac.createGain(); rev.mus.gain.value = musOn ? 1 : 0; rev.mus.connect(rev);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setVolume(v) { vol = v; if (master) master.gain.value = v; if (!v) { stopMusic(); stopBgm(0.2); } }

/* ---------- 基本積木 ---------- */
// 輸出口：定位（-1 左～1 右）＋殘響量；bus 給配樂用（可整條關掉）
// 配樂的音符很多：同一條 bus、同樣定位與殘響量的音符共用輸出口，避免一次建出上千個節點讓音訊執行緒來不及算（沙沙聲）
function outNode(pan = 0, wet = 0.18, bus = null, moving = false) {
  if (bus && !moving) {
    const key = pan.toFixed(1) + '|' + wet.toFixed(2);
    bus.cache = bus.cache || new Map();
    let p = bus.cache.get(key);
    if (!p) { p = mkOut(pan, wet, bus); bus.cache.set(key, p); }
    return p;
  }
  return mkOut(pan, wet, bus);
}
function mkOut(pan, wet, bus) {
  const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan));
  const g = ac.createGain(); g.gain.value = wet;
  p.connect(bus ? bus.dry : dry); p.connect(g); g.connect(bus ? bus.rev : rev);
  return p;
}
function env(g, t, peak, a, dur, curve = 'exp') {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  if (curve === 'lin') g.gain.linearRampToValueAtTime(0.0001, t + dur);
  else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
// 振盪器：o = { type, f, f1, glide, dur, g, at, pan, wet, a, det, lp, lp1, q, curve, bus }
function osc(o) {
  if (o.f > ac.sampleRate * 0.45 || (o.f1 || 0) > ac.sampleRate * 0.45) return;   // 超過取樣上限的泛音會折返成刺耳雜音，直接略過
  const t = ac.currentTime + Math.max(0, o.at || 0), dur = o.dur || 0.2;
  const s = ac.createOscillator(), g = ac.createGain();
  s.type = o.type || 'sine';
  s.frequency.setValueAtTime(o.f, t);
  if (o.f1 && o.f1 !== o.f) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + (o.glide || dur));
  if (o.det) s.detune.value = o.det;
  let node = s;
  if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q || 0.8; fl.frequency.setValueAtTime(o.lp, t); if (o.lp1) fl.frequency.exponentialRampToValueAtTime(o.lp1, t + dur * 0.8); s.connect(fl); node = fl; }
  env(g, t, o.g ?? 0.2, o.a || 0.008, dur, o.curve);
  node.connect(g); g.connect(outNode(o.pan, o.wet ?? 0.15, o.bus));
  s.start(t); s.stop(t + dur + 0.05);
}
// 雜訊：o = { dur, g, at, type, f, f1, q, pan, pan1, wet, a, curve, bus }
function nz(o) {
  const t = ac.currentTime + Math.max(0, o.at || 0), dur = o.dur || 0.2;
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1200, t); fl.Q.value = o.q ?? 1;
  if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  env(g, t, o.g ?? 0.2, o.a || 0.01, dur, o.curve);
  const out = outNode(o.pan || 0, o.wet ?? 0.15, o.bus, o.pan1 !== undefined);
  if (o.pan1 !== undefined && out.pan) { out.pan.setValueAtTime(o.pan || 0, t); out.pan.linearRampToValueAtTime(o.pan1, t + dur); }
  s.connect(fl); fl.connect(g); g.connect(out);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// 鐘聲（非整數泛音）——閃亮、魔法、獎勵
function bell(f, at = 0, g = 0.12, dur = 1.6, pan = 0, bus) {
  [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(([m, a]) => osc({ f: f * m, at, g: g * a, dur: dur / Math.sqrt(m), pan, wet: 0.35, bus }));
}
// 銅管（三支微走音鋸齒波＋濾波器打開）——號角、勝利
function brass(f, at = 0, g = 0.08, dur = 0.6, pan = 0, bus) {
  [-9, 0, 8].forEach(det => osc({ type: 'sawtooth', f, det, at, g, dur, a: 0.04, lp: 500, lp1: 3200, q: 1.2, pan, wet: 0.3, bus }));
}
function pluck(f, at = 0, g = 0.12, dur = 0.5, pan = 0, bus) { osc({ type: 'triangle', f, at, g, dur, a: 0.003, pan, wet: 0.25, bus }); osc({ f: f * 2, at, g: g * 0.35, dur: dur * 0.5, a: 0.003, pan, wet: 0.25, bus }); }
function marimba(f, at = 0, g = 0.14, pan = 0, bus) { osc({ f, at, g, dur: 0.45, a: 0.002, pan, wet: 0.22, bus }); osc({ f: f * 4, at, g: g * 0.25, dur: 0.12, a: 0.002, pan, wet: 0.2, bus }); }
function kick(at = 0, g = 0.5, bus) { osc({ f: 150, f1: 42, glide: 0.12, dur: 0.32, at, g, a: 0.002, wet: 0.05, bus }); nz({ dur: 0.03, g: g * 0.3, f: 3000, at, wet: 0, bus }); }
function snare(at = 0, g = 0.25, bus) { nz({ dur: 0.18, g, f: 1800, q: 0.7, at, wet: 0.25, bus }); osc({ type: 'triangle', f: 220, f1: 160, dur: 0.1, g: g * 0.6, at, wet: 0.1, bus }); }
function hat(at = 0, g = 0.06, open = false, bus) { nz({ dur: open ? 0.25 : 0.045, g, f: 8000, type: 'highpass', q: 0.5, at, wet: 0.1, pan: 0.25, bus }); }
function cym(at = 0, g = 0.18, dur = 2, bus) { nz({ dur, g, f: 6000, type: 'highpass', q: 0.3, at, wet: 0.45, a: 0.004, bus }); nz({ dur: dur * 0.6, g: g * 0.5, f: 3500, q: 2, at, wet: 0.4, bus }); }
function timp(f, at = 0, g = 0.35, bus) { osc({ f, f1: f * 0.92, dur: 0.9, at, g, a: 0.004, wet: 0.35, bus }); nz({ dur: 0.08, g: g * 0.3, f: 400, type: 'lowpass', at, wet: 0.2, bus }); }
function sub(at = 0, g = 0.5, f = 70, dur = 1.2, bus) { osc({ f, f1: 28, glide: dur, dur, at, g, a: 0.004, wet: 0.1, bus }); }
function riser(at = 0, dur = 1.2, g = 0.14, bus) {
  nz({ dur, g, f: 300, f1: 6000, q: 1.5, at, a: dur * 0.9, curve: 'lin', wet: 0.4, pan: -0.6, pan1: 0.6, bus });
  osc({ type: 'sawtooth', f: 110, f1: 880, glide: dur, dur, at, g: g * 0.35, a: dur * 0.9, curve: 'lin', lp: 600, lp1: 4000, wet: 0.35, bus });
}
function impact(at = 0, g = 0.5, bus) { sub(at, g * 0.9, 65, 1.4, bus); nz({ dur: 0.5, g: g * 0.6, f: 900, f1: 120, type: 'lowpass', at, wet: 0.5, bus }); cym(at, g * 0.3, 1.8, bus); }

/* ---------- 離線算好的大型取樣 ----------
   每個取樣用上面的積木疊很多層，在離線音訊環境算成一段聲音（不佔用現場的音訊執行緒）；還沒算好時自動用原本的即時合成版。 */
const BK = new Map(), rv = (a, b) => a + (b - a) * Math.random();
let bakeRun = null;
/* 自由接線：來源 → 多個帶通（共振峰）→ 包絡 → 輸出 */
function voice({ f, f1, dur, at = 0, g = 0.1, a = 0.2, r = 0.4, forms, type = 'sawtooth', pan = 0, det = 0, vib = 5.2, vibD = 9, am = 0, amD = 0, drive = 0 }) {
  const t = ac.currentTime + at, s = ac.createOscillator(), e = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(), out = ac.createStereoPanner(); s.type = type; s.frequency.setValueAtTime(f, t); if (f1) s.frequency.exponentialRampToValueAtTime(f1, t + dur); s.detune.value = det; lf.frequency.value = vib; lg.gain.value = vibD; lf.connect(lg); lg.connect(s.detune);
  let src = s; if (drive) { const w = ac.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 255.5 - 1) * drive); w.curve = c; s.connect(w); src = w; }
  forms.forEach(([ff, q, k]) => { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = ff < 0 ? 'lowpass' : 'bandpass'; b.frequency.value = Math.abs(ff); b.Q.value = q; bg.gain.value = k; src.connect(b); b.connect(bg); bg.connect(e); });
  e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.setValueAtTime(g, t + Math.max(a, dur - r)); e.gain.linearRampToValueAtTime(0.0001, t + dur);
  let tail = e; if (am) { const m = ac.createGain(), ml = ac.createOscillator(), md = ac.createGain(); m.gain.value = 1 - amD; ml.type = 'triangle'; ml.frequency.value = am; md.gain.value = amD; ml.connect(md); md.connect(m.gain); ml.start(t); ml.stop(t + dur); e.connect(m); tail = m; }
  out.pan.value = pan; tail.connect(out); out.connect(dry); s.start(t); lf.start(t); s.stop(t + dur + 0.02); lf.stop(t + dur + 0.02);
}
const AH = [[-420, 0.7, 0.5], [730, 7, 1], [1090, 9, 0.6], [2440, 11, 0.28], [3400, 9, 0.12]];
const BAKE = {
  boom: { dur: 3.4, fn() { osc({ f: 120, f1: 29, glide: 0.9, dur: 2.2, g: 0.62, a: 0.003, curve: 'lin' }); osc({ f: 118, f1: 34, glide: 0.4, dur: 1.4, g: 0.5, a: 0.003 }); osc({ type: 'triangle', f: 260, f1: 48, glide: 0.18, dur: 0.6, g: 0.55, a: 0.002 }); nz({ dur: 0.03, g: 0.7, f: 3200, q: 0.6, a: 0.001 }); nz({ dur: 1.9, g: 0.75, f: 1500, f1: 70, type: 'lowpass', a: 0.003 }); nz({ dur: 2.8, g: 0.3, f: 420, f1: 60, type: 'lowpass', a: 0.02, curve: 'lin' }); nz({ dur: 2.6, g: 0.09, f: 5200, type: 'highpass', a: 0.004 }); [97, 143, 211, 317, 443].forEach((f, i) => osc({ f, f1: f * 0.985, dur: 2.4 - i * 0.3, g: 0.07 / (1 + i * 0.4), a: 0.004, pan: (i - 2) / 3 })); } },
  taiko: { dur: 1.3, fn() { osc({ f: 112, f1: 58, glide: 0.16, dur: 1.1, g: 0.95, a: 0.002 }); osc({ type: 'triangle', f: 205, f1: 96, dur: 0.2, g: 0.4, a: 0.002 }); nz({ dur: 0.14, g: 0.55, f: 900, f1: 250, type: 'lowpass', a: 0.001 }); nz({ dur: 0.02, g: 0.4, f: 2600, q: 0.8, a: 0.001 }); } },
  swell: { dur: 1.7, rev: true, fn() { nz({ dur: 1.6, g: 0.5, f: 5600, type: 'highpass', q: 0.3, a: 0.003 }); nz({ dur: 1.65, g: 0.12, f: 3000, q: 0.4, a: 0.003, curve: 'lin' }); nz({ dur: 1.2, g: 0.35, f: 2400, q: 0.8, a: 0.003, pan: -0.5 }); nz({ dur: 1.4, g: 0.3, f: 900, f1: 200, q: 0.8, a: 0.003, pan: 0.5 }); [523, 784, 1046, 1568].forEach((f, i) => osc({ f, dur: 1.5, g: 0.05, a: 0.004, pan: i / 2 - 0.75 })); } },
  crowd: { dur: 4.6, fn() { for (let i = 0; i < 34; i++) { const f = rv(170, 430), at = rv(0, 0.55) + (i > 24 ? rv(0.4, 1.4) : 0), k = rv(0.8, 1.25); voice({ f, f1: f * rv(1.05, 1.5), at, dur: rv(1.3, 2.9), g: rv(0.03, 0.06), a: rv(0.08, 0.3), r: 0.8, pan: rv(-1, 1), vibD: rv(10, 40), vib: rv(4, 7), forms: [[620 * k, 5, 1], [1050 * k, 7, 0.7], [2500 * k, 8, 0.35]] }); } for (let i = 0; i < 230; i++) nz({ dur: rv(0.02, 0.05), g: rv(0.08, 0.26), f: rv(900, 2400), q: rv(0.8, 2), at: 0.15 + 4.0 * Math.pow(Math.random(), 1.15), pan: rv(-1, 1), a: 0.001 }); nz({ dur: 4.3, g: 0.07, f: 1300, q: 0.5, a: 0.5 }); [[0.7, 1500, 2600], [1.5, 1700, 2900], [2.1, 1400, 2500]].forEach(([at, f, f1]) => osc({ f, f1, at, dur: 0.4, g: 0.05, a: 0.05, pan: rv(-0.8, 0.8) })); } },
  roar: { dur: 3.2, fn() { const F = [[330, 3, 1], [620, 4, 0.8], [1250, 4, 0.35], [2300, 5, 0.12]]; [[78, 47, 0], [104, 62, 9], [52, 38, -12]].forEach(([f, f1, det], i) => voice({ f: f * 1.25, f1, dur: 2.9, g: 0.5, a: 0.16, r: 1.5, det, drive: 3.5, am: 27 + i * 5, amD: 0.42, vibD: 60, vib: 7 + i, forms: F, pan: (i - 1) * 0.4 })); nz({ dur: 2.7, g: 0.75, f: 420, f1: 190, q: 0.9, a: 0.14 }); nz({ dur: 2.2, g: 0.28, f: 1500, f1: 600, q: 0.9, a: 0.1, pan: 0.3 }); nz({ dur: 1.6, g: 0.09, f: 3800, type: 'highpass', a: 0.12 }); osc({ f: 62, f1: 31, dur: 2.9, g: 0.5, a: 0.06 }); } },
  shing: { dur: 1.7, fn() { nz({ dur: 0.22, g: 0.5, f: 8200, f1: 2600, q: 0.7, a: 0.01, pan: -0.6, pan1: 0.6 }); [2110, 3170, 4430, 5920, 7310, 8800].forEach((f, i) => { osc({ f: f * 0.97, f1: f, glide: 0.08, dur: 1.5 - i * 0.16, g: 0.13 / (1 + i * 0.5), a: 0.006, at: 0.03, pan: (i - 2.5) / 4 }); osc({ f: f * 1.004, dur: 1.2 - i * 0.12, g: 0.07 / (1 + i * 0.5), a: 0.006, at: 0.03, pan: (2.5 - i) / 4 }); }); } },
  splash: { dur: 2.2, fn() { nz({ dur: 0.7, g: 0.8, f: 5200, f1: 500, type: 'lowpass', a: 0.004 }); nz({ dur: 1.7, g: 0.26, f: 2600, f1: 900, q: 0.5, a: 0.06, at: 0.08, pan: -0.5, pan1: 0.5, curve: 'lin' }); osc({ f: 150, f1: 42, dur: 0.6, g: 0.6, a: 0.003 }); for (let i = 0; i < 46; i++) { const f = rv(500, 1900); osc({ f, f1: f * rv(1.4, 2.1), dur: rv(0.03, 0.08), g: rv(0.02, 0.07), at: 0.15 + rv(0, 1.6), pan: rv(-1, 1), a: 0.003 }); } } },
  fire: { dur: 2.0, fn() { nz({ dur: 1.8, g: 0.6, f: 260, f1: 1100, type: 'lowpass', a: 0.07, curve: 'lin' }); nz({ dur: 1.5, g: 0.2, f: 2200, q: 0.5, a: 0.05, pan: -0.4, pan1: 0.4, curve: 'lin' }); osc({ f: 95, f1: 46, dur: 1.2, g: 0.45, a: 0.03 }); for (let i = 0; i < 60; i++) nz({ dur: rv(0.008, 0.03), g: rv(0.05, 0.3), f: rv(1200, 5200), q: 2, at: rv(0.05, 1.7), pan: rv(-0.7, 0.7), a: 0.001 }); } },
  coins: { dur: 1.9, fn() { for (let i = 0; i < 40; i++) { const f = rv(2300, 4300), at = 1.4 * Math.pow(Math.random(), 1.3), p = rv(-0.9, 0.9), g = rv(0.03, 0.09); [[1, 1], [1.53, 0.6], [2.32, 0.35]].forEach(([m, a]) => osc({ f: f * m, dur: rv(0.12, 0.4), g: g * a, at, a: 0.001, pan: p })); nz({ dur: 0.008, g: g * 1.4, f: 6500, q: 1, at, pan: p, a: 0.001 }); } } }
};
const STR = [43, 50, 57, 64, 71, 78, 85], CHO = [48, 55, 62, 69, 76];
STR.forEach(m => { BAKE['str' + m] = { dur: 0.6, ch: 1, fn() { const f = mtof(m); [-13, -5, 4, 12].forEach(det => osc({ type: 'sawtooth', f, det, dur: 0.5, g: 0.2, a: 0.012, lp: Math.min(9000, f * 7), lp1: f * 2.2, q: 0.6 })); nz({ dur: 0.07, g: 0.12, f: Math.min(5000, f * 5), q: 1.2, a: 0.004 }); } }; });
CHO.forEach(m => { BAKE['cho' + m] = { dur: 4.2, fn() { const f = mtof(m); [-14, -6, 0, 7, 15].forEach((det, i) => voice({ f, dur: 4.1, g: 0.16, a: 0.45, r: 0.9, det, pan: (i - 2) / 2.4, vib: 4.7 + i * 0.23, vibD: 7 + i * 2, forms: AH })); nz({ dur: 4, g: 0.012, f: 2600, q: 0.6, a: 0.5 }); } }; });
async function bakeOne(name) {
  if (BK.has(name) || !window.OfflineAudioContext || !ac) return;
  const B = BAKE[name], sr = ac.sampleRate, keep = [ac, master, comp, dry, rev, noiseBuf]; let job;
  try {
    ac = new OfflineAudioContext(B.ch || 2, Math.ceil(sr * B.dur), sr); if (!noiseBuf) return;
    dry = ac.createGain(); dry.connect(ac.destination); rev = ac.createGain(); master = dry; B.fn(); job = ac.startRendering();
  } catch (e) { console.warn('取樣失敗', name, e); } finally { [ac, master, comp, dry, rev, noiseBuf] = keep; }
  const buf = job && await job; if (!buf) return;
  let pk = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); if (B.rev) d.reverse(); for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i])); }
  if (pk > 0) for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c), k = 0.95 / pk; for (let i = 0; i < d.length; i++) d[i] *= k; }
  BK.set(name, buf);
}
export function bakeAll() {
  if (!bakeRun) bakeRun = (async () => { for (const n of Object.keys(BAKE)) { if (liteAudio && /^(cho|roar|fire)/.test(n)) continue; await bakeOne(n); await new Promise(r => setTimeout(r, 15)); } })();
  return bakeRun;
}
/* 播放取樣；還沒算好回傳 false，讓呼叫的人改用即時合成 */
function smp(name, o = {}) {
  const buf = BK.get(name); if (!buf) return false;
  const t = ac.currentTime + Math.max(0, o.at || 0), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = o.rate || 1; const len = buf.duration / (o.rate || 1), dur = Math.min(o.dur || len, len);
  g.gain.setValueAtTime(o.g ?? 0.5, t); if (dur < len) { g.gain.setValueAtTime(o.g ?? 0.5, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
  s.connect(g); g.connect(outNode(o.pan || 0, o.wet ?? 0.2, o.bus)); s.start(t); s.stop(t + dur + 0.02); return true;
}
const nearest = (arr, m) => arr.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
function strings(m, at, g, bus, pan = 0) { const k = nearest(STR, m); return smp('str' + k, { rate: Math.pow(2, (m - k) / 12), at, g, bus, pan, wet: 0.35 }); }
function choir(m, at, g, dur, bus) { const k = nearest(CHO, m); return smp('cho' + k, { rate: Math.pow(2, (m - k) / 12), at, g, dur, bus, wet: 0.5 }); }
/* 大音效出現時，配樂先讓開一下 */
function duck(depth = 0.45, hold = 0.3) { if (!curMusic) return; const p = curMusic.dk.gain, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(depth, t, 0.012); p.setTargetAtTime(1, t + hold, 0.22); }

/* ---------- 音效表（舊名稱全部保留，聲音翻新） ---------- */
const SFX = {
  ding: () => { { bell(1568, 0, 0.16, 1.4); bell(2093, 0.07, 0.1, 1.6); } bell(3136, 0.1, 0.03, 1.8, 0.4); },
  reveal: () => { impact(0, 0.45); [523, 659, 784, 1046].forEach(f => brass(f, 0.01, 0.045, 0.7)); bell(2093, 0.05, 0.1, 1.8); },
  kachunk: () => { nz({ dur: 0.12, g: 0.5, f: 420, q: 2 }); osc({ type: 'square', f: 120, f1: 55, dur: 0.2, g: 0.18, at: 0.04, lp: 900 }); nz({ dur: 0.05, g: 0.3, f: 3200, q: 3, at: 0.1 }); },
  tick: () => { osc({ type: 'square', f: 1900, dur: 0.035, g: 0.05, lp: 4000, wet: 0.05 }); nz({ dur: 0.02, g: 0.08, f: 5000, q: 4, wet: 0 }); },
  spin: () => { for (let i = 0; i < 14; i++) nz({ dur: 0.03, g: 0.08, f: 2600 + (i % 4) * 300, q: 5, at: i * 0.06, pan: Math.sin(i) * 0.5, wet: 0.05 }); },
  drum: () => { for (let i = 0; i < 22; i++) snare(i * 0.045, 0.05 + i * 0.008); cym(1.0, 0.18, 1.5); },
  fanfare: () => { const ch = [[523, 659, 784], [587, 740, 880], [659, 831, 988], [784, 988, 1175, 1568]]; ch.forEach((c, i) => c.forEach(f => brass(f, i * 0.16, 0.05, i === 3 ? 1.3 : 0.2, (i - 1.5) * 0.2))); timp(98, 0.48, 0.35); cym(0.48, 0.2, 2.4); bell(2093, 0.5, 0.1, 2); },
  whoosh: () => { nz({ dur: 0.7, g: 0.5, f: 180, f1: 900, q: 0.8, a: 0.3, curve: 'lin', pan: -0.8, pan1: 0.8, wet: 0.3 }); { nz({ dur: 0.62, a: 0.28, curve: 'lin', g: 0.42, f: 300, f1: 2600, q: 0.9, pan: -0.8, pan1: 0.8, wet: 0.25 }); } },
  pop: () => { osc({ f: 280, f1: 1200, dur: 0.16, g: 0.5, glide: 0.07 }); nz({ dur: 0.03, g: 0.12, f: 4000, q: 2, wet: 0.05 }); },
  boing: () => { osc({ f: 180, f1: 560, dur: 0.14, g: 0.28 }); osc({ f: 560, f1: 160, dur: 0.42, g: 0.22, at: 0.13 }); },
  crash: () => { duck(0.5, 0.4); if (smp('boom', { g: 0.5, rate: 1.15, wet: 0.35 })) { for (let i = 0; i < 9; i++) nz({ dur: 0.07, g: 0.2, f: 1600 + ((i * 7) % 5) * 700, q: 5, at: 0.04 + i * 0.05, pan: (i % 2 ? 0.6 : -0.6) }); } else { nz({ dur: 0.9, g: 0.6, f: 1400, f1: 180, type: 'lowpass', wet: 0.45 }); sub(0, 0.45, 80, 0.6); for (let i = 0; i < 6; i++) nz({ dur: 0.08, g: 0.2, f: 2000 + i * 500, q: 6, at: 0.05 + i * 0.05, pan: (i % 2 ? 0.5 : -0.5) }); } },
  bonk: () => { osc({ type: 'triangle', f: 760, f1: 280, dur: 0.16, g: 0.32 }); nz({ dur: 0.05, g: 0.3, f: 2600, q: 2 }); bell(1400, 0.02, 0.05, 0.6); },
  huff: () => { nz({ dur: 0.4, g: 0.35, f: 700, f1: 240, q: 1.4, pan: -0.3, pan1: 0.3 }); osc({ type: 'sawtooth', f: 90, f1: 70, dur: 0.35, g: 0.06, lp: 400 }); },
  scrape: () => { for (let i = 0; i < 3; i++) nz({ dur: 0.14, g: 0.28, f: 1600, type: 'highpass', at: i * 0.13, q: 0.7 }); },
  stomp: () => { if (smp('taiko', { g: 0.75, rate: 0.72, wet: 0.35 })) nz({ dur: 0.3, g: 0.22, f: 300, type: 'lowpass', wet: 0.3 }); else { sub(0, 0.55, 95, 0.5); nz({ dur: 0.18, g: 0.35, f: 400, type: 'lowpass', wet: 0.3 }); } },
  ole: () => { brass(392, 0, 0.06, 0.3); brass(523, 0.22, 0.06, 0.55); SFX.cheer(); },
  cluck: () => { [0, 0.12, 0.22].forEach((a, i) => osc({ type: 'square', f: 640 + i * 60, f1: 460, dur: 0.07, g: 0.13, at: a, lp: 2400 })); },
  strain: () => osc({ type: 'sawtooth', f: 260, f1: 900, dur: 0.9, g: 0.08, lp: 1800 }),
  plop: () => { osc({ f: 950, f1: 180, dur: 0.14, g: 0.32 }); nz({ dur: 0.06, g: 0.14, f: 3000 }); },
  coins: () => { if (!smp('coins', { g: 0.42, wet: 0.25 })) { for (let i = 0; i < 16; i++) bell(2200 + ((i * 7) % 5) * 260, i * 0.055, 0.045, 0.5, ((i * 3) % 7) / 3.5 - 1); } },
  bubble: () => { for (let i = 0; i < 3; i++) osc({ f: 380 + i * 90, f1: 1100 + i * 120, dur: 0.07, g: 0.1, at: i * 0.07, wet: 0.3 }); },
  roll: () => { for (let i = 0; i < 9; i++) { osc({ type: 'triangle', f: 320 - i * 18, f1: 260 - i * 18, dur: 0.05, g: 0.1, at: i * 0.055 }); nz({ dur: 0.03, g: 0.1, f: 2400, q: 3, at: i * 0.055 }); } },
  mark: () => { bell(1046, 0, 0.12, 0.8); bell(1318, 0.08, 0.1, 1); },
  line: () => { [659, 784, 988, 1318].forEach((f, i) => { pluck(f, i * 0.09, 0.12, 0.4); bell(f * 2, i * 0.09, 0.04, 0.8); }); },
  bingo: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => brass(f, i * 0.11, 0.05, i === 5 ? 1 : 0.18)); cym(0.55, 0.2, 2.2); timp(98, 0.55, 0.3); },
  wish: () => { osc({ f: 880, f1: 1320, dur: 0.1, g: 0.14 }); bell(1760, 0.05, 0.05, 0.6); },
  go: () => { brass(660, 0, 0.06, 0.14); brass(990, 0.14, 0.06, 0.4); },
  count: () => { osc({ f: 880, dur: 0.12, g: 0.18 }); bell(1760, 0, 0.04, 0.3); },
  rattle: () => { for (let i = 0; i < 12; i++) nz({ dur: 0.04, g: 0.16, f: 2200 + (i % 3) * 600, q: 4, at: i * 0.05, pan: (i % 2 ? 0.4 : -0.4) }); },
  crank: () => { for (let i = 0; i < 4; i++) { nz({ dur: 0.06, g: 0.3, f: 900, q: 5, at: i * 0.12 }); osc({ type: 'square', f: 220, f1: 150, dur: 0.06, g: 0.06, at: i * 0.12, lp: 1200 }); } },
  crack: () => { nz({ dur: 0.08, g: 0.5, f: 3600, q: 1.5 }); nz({ dur: 0.06, g: 0.35, f: 1800, q: 2, at: 0.06 }); nz({ dur: 0.05, g: 0.25, f: 2600, q: 2, at: 0.13 }); },
  boom: () => { duck(0.5, 0.45); if (!smp('boom', { g: 0.75, rate: 0.92, wet: 0.45 })) { sub(0, 0.6, 120, 1.6); nz({ dur: 1.6, g: 0.5, f: 900, f1: 90, type: 'lowpass', wet: 0.6 }); } },
  splash: () => { if (!smp('splash', { g: 0.55, rate: rv(0.92, 1.1), wet: 0.35 })) { nz({ dur: 0.8, g: 0.5, f: 1600, f1: 400, q: 0.5, wet: 0.4 }); sub(0, 0.3, 120, 0.3); for (let i = 0; i < 10; i++) osc({ f: 600 + ((i * 37) % 9) * 120, f1: 1400, dur: 0.06, g: 0.05, at: 0.1 + i * 0.05, pan: ((i * 5) % 7) / 3.5 - 1, wet: 0.4 }); } },
  meow: () => { osc({ type: 'sawtooth', f: 520, f1: 860, dur: 0.2, g: 0.07, lp: 2200, wet: 0.25 }); osc({ type: 'sawtooth', f: 860, f1: 430, dur: 0.38, g: 0.07, at: 0.18, lp: 1800, wet: 0.25 }); },
  laser: () => { osc({ type: 'square', f: 1900, f1: 180, dur: 0.4, g: 0.07, lp: 3000, wet: 0.35 }); osc({ f: 2400, f1: 300, dur: 0.4, g: 0.08, wet: 0.35 }); },
  /* 第一批重做的演出用到的聲音：居合、收刀、化煙、手裡劍、菜刀、羊叫、甩繩圈、蹄聲、巨浪 */
  /* 腳步聲：g 音量、pan 左右、ground 地面、big 巨獸、soft 貓兔的軟腳掌 */
  foot: ({ g = 0.6, pan = 0, ground = 'stone', big = false, soft = false } = {}) => {
    const r = rv(0.9, 1.12);
    if (big) { if (!smp('taiko', { g: 0.62 * g, rate: 0.66 * r, pan, wet: 0.3 })) osc({ f: 90 * r, f1: 38, dur: 0.3, g: 0.45 * g, pan }); nz({ dur: 0.22, g: 0.2 * g, f: 320, type: 'lowpass', pan, wet: 0.25 }); return; }
    const k = g * (soft ? 0.4 : 1), hit = (f, f1, d, a) => osc({ f: f * r, f1, dur: d, g: a * k, pan }), dust = (f, q, d, a, at = 0, type) => nz({ dur: d, g: a * k, f: f * r, q, at, pan, type, wet: 0.1 });
    if (ground === 'wood') { hit(185, 88, 0.08, 0.3); dust(950, 1, 0.045, 0.2); }
    else if (ground === 'grass') { hit(105, 55, 0.07, 0.2); dust(1500, 0.6, 0.09, 0.17); dust(2600, 0.8, 0.06, 0.08, 0.03); }
    else if (ground === 'sand') { hit(110, 52, 0.08, 0.26); dust(760, 0.6, 0.11, 0.22); }
    else if (ground === 'snow') { hit(100, 52, 0.07, 0.18); dust(2300, 0.8, 0.07, 0.17); dust(3300, 1, 0.09, 0.14, 0.045); }
    else if (ground === 'wet') { hit(240, 90, 0.12, 0.26); dust(1200, 1, 0.12, 0.3); dust(2600, 2, 0.08, 0.12, 0.05); }
    else { hit(150, 72, 0.06, 0.24); dust(1900, 1.1, 0.035, 0.24); }
  },
  iai: () => { SFX.slash(); nz({ dur: 0.5, g: 0.22, f: 6200, f1: 1200, q: 1.2, a: 0.01, at: 0.03, pan: -0.8, pan1: 0.8, wet: 0.6 }); bell(3400, 0.05, 0.05, 2.2); },
  sheathe: () => { nz({ dur: 0.26, g: 0.21, f: 2400, f1: 4600, q: 3, curve: 'lin', wet: 0.3 }); osc({ type: 'square', f: 420, f1: 180, dur: 0.05, g: 0.18, at: 0.27, lp: 2400, wet: 0.35 }); nz({ dur: 0.04, g: 0.6, f: 2100, q: 3, at: 0.27, wet: 0.35 }); },
  poof: () => { nz({ dur: 0.5, g: 1.32, f: 900, f1: 220, type: 'lowpass', a: 0.01, wet: 0.35 }); osc({ f: 210, f1: 60, dur: 0.22, g: 0.72 }); nz({ dur: 0.7, g: 0.24, f: 3000, f1: 900, q: 0.7, at: 0.08, wet: 0.5 }); },
  shuri: () => { for (let i = 0; i < 7; i++) nz({ dur: 0.045, g: 0.67 - i * 0.056, f: 5200 - i * 260, q: 4, at: i * 0.05, pan: -0.7 + i * 0.22, wet: 0.2 }); bell(3000, 0, 0.08, 0.6); },
  chop: () => { nz({ dur: 0.07, g: 1.2, f: 1900, f1: 700, q: 1.4, pan: rv(-0.4, 0.4) }); osc({ f: 320, f1: 110, dur: 0.08, g: 0.72 }); bell(2900, 0.005, 0.09, 0.4); },
  bleat: () => { for (let i = 0; i < 9; i++) osc({ type: 'sawtooth', f: 430 + (i % 2 ? 46 : -30) - i * 6, f1: 420 - i * 8, dur: 0.085, g: 0.34 * (1 - i * 0.07), at: i * 0.075, lp: 1900, wet: 0.25 }); },
  lasso: () => { for (let i = 0; i < 3; i++) nz({ dur: 0.2, g: 0.72, f: 500, f1: 1500, q: 1.6, a: 0.09, curve: 'lin', at: i * 0.19, pan: i % 2 ? 0.7 : -0.7, pan1: i % 2 ? -0.7 : 0.7, wet: 0.2 }); },
  gallop: () => { for (let i = 0; i < 6; i++) { const at = Math.floor(i / 3) * 0.3 + (i % 3) * 0.08; osc({ f: 130 - (i % 3) * 14, f1: 50, dur: 0.09, g: 0.34, at, pan: (i % 3 - 1) * 0.25 }); nz({ dur: 0.05, g: 0.16, f: 700, type: 'lowpass', at }); } },
  bigsplash: () => { duck(0.5, 0.5); SFX.splash(); sub(0, 0.5, 70, 0.7); nz({ dur: 1.5, g: 0.42, f: 700, f1: 2600, q: 0.5, a: 0.22, curve: 'lin', at: 0.08, pan: -0.7, pan1: 0.7, wet: 0.45 }); nz({ dur: 0.9, g: 0.22, f: 3800, f1: 1400, q: 0.6, at: 0.5, wet: 0.5 }); },
  slash: () => { if (!smp('shing', { g: 0.4, rate: rv(0.94, 1.08), wet: 0.4 })) { nz({ dur: 0.22, g: 0.45, f: 7000, f1: 2500, q: 0.8, pan: -0.7, pan1: 0.7, wet: 0.35 }); osc({ f: 3200, f1: 1400, dur: 0.18, g: 0.06, wet: 0.4 }); bell(2600, 0.04, 0.05, 1.2); } },
  scratch: () => { for (let i = 0; i < 6; i++) nz({ dur: 0.08, g: 0.24, f: 4200, type: 'highpass', at: i * 0.085, q: 0.8, pan: (i % 2 ? 0.3 : -0.3) }); },
  rocket: () => { nz({ dur: 2.6, g: 0.45, f: 180, f1: 1100, type: 'lowpass', a: 0.3, wet: 0.4 }); sub(0, 0.4, 60, 2.4); nz({ dur: 2.4, g: 0.15, f: 3000, type: 'highpass', a: 0.4, wet: 0.3 }); },
  beep: () => { osc({ f: 1200, dur: 0.14, g: 0.16 }); osc({ f: 2400, dur: 0.08, g: 0.04 }); },
  shatter: () => { for (let i = 0; i < 12; i++) bell(2200 + ((i * 7) % 9) * 300, i * 0.025, 0.05, 0.5, ((i * 5) % 9) / 4.5 - 1); nz({ dur: 0.35, g: 0.4, f: 5000, type: 'highpass', wet: 0.35 }); },
  sparkle: () => { for (let i = 0; i < 8; i++) bell(1800 + i * 240, i * 0.05, 0.05, 0.9, (i - 3.5) / 4); },
  whistle: () => osc({ f: 600, f1: 1900, dur: 0.9, g: 0.08, wet: 0.35 }),
  clap: () => { for (let i = 0; i < 14; i++) nz({ dur: 0.05, g: 0.2, f: 1300 + (i % 4) * 300, q: 1, at: i * 0.07 + ((i * 13) % 5) * 0.012, pan: ((i * 7) % 9) / 4.5 - 1, wet: 0.35 }); },
  splat: () => { nz({ dur: 0.22, g: 0.55, f: 700, type: 'lowpass', wet: 0.3 }); osc({ f: 190, f1: 60, dur: 0.18, g: 0.3 }); },
  /* 3D 版開獎動畫新增 */
  hit: () => { if (!smp('boom', { g: 0.55, wet: 0.35 })) { impact(0, 0.5); } },
  bighit: () => { duck(0.45, 0.5); if (smp('boom', { g: 0.8, wet: 0.4 })) smp('taiko', { g: 0.5, rate: 0.8, at: 0.02 }); else { impact(0, 0.7); timp(73, 0.02, 0.4); } },
  riser: (d = 1.2) => riser(0, d, 0.16),
  swish: () => nz({ dur: 0.3, g: 0.3, f: 800, f1: 4000, q: 1, pan: 0.6, pan1: -0.6, wet: 0.2 }),
  shimmer: () => { for (let i = 0; i < 10; i++) bell(mtof(84 + [0, 4, 7, 11, 12, 16, 19, 23, 24, 28][i]), i * 0.045, 0.035, 1.4, (i - 4.5) / 5); },
  stinger: () => { [60, 64, 67, 72, 76].forEach(m => brass(mtof(m), 0, 0.045, 1.6)); timp(65, 0, 0.45); cym(0, 0.22, 3); bell(mtof(96), 0.05, 0.08, 2.5); },
  cheer: () => { if (!smp('crowd', { g: 0.42, rate: rv(0.96, 1.05), wet: 0.3 })) { for (let i = 0; i < 5; i++) nz({ dur: 1.6, g: 0.07, f: 900 + i * 260, q: 2.5, at: i * 0.05, a: 0.2, pan: (i - 2) / 2, wet: 0.5 }); SFX.clap(); } },
  rumble: () => { nz({ dur: 1.8, g: 0.35, f: 160, type: 'lowpass', a: 0.3, wet: 0.4 }); sub(0, 0.3, 50, 1.8); },
  gong: () => { [1, 1.48, 2.1, 2.92, 3.6].forEach((m, i) => osc({ f: 110 * m, f1: 108 * m, dur: 3.2 / (1 + i * 0.3), g: 0.12 / (1 + i * 0.5), a: 0.01, wet: 0.5 })); sub(0, 0.25, 60, 1); },
  // 小龍、小暴龍：同一段吼聲調高
  rawrs: () => { duck(0.6, 0.5); if (!smp('roar', { g: 0.4, rate: 1.9, wet: 0.35 })) SFX.chirp(); },
  giggle: () => { [0, 0.16, 0.31, 0.45, 0.58].forEach((at, i) => { osc({ type: 'sawtooth', f: 620 - i * 34, f1: 470 - i * 26, dur: 0.15, g: 0.24, at, lp: 2600, lp1: 1200, q: 3, wet: 0.4 }); nz({ dur: 0.05, g: 0.06, f: 2800, q: 1.4, at, wet: 0.3 }); }); },
  sleigh: () => { for (let i = 0; i < 12; i++) { const at = i * 0.16; nz({ dur: 0.07, g: i % 2 ? 0.05 : 0.09, f: 8200, type: 'highpass', at, pan: 0.3, wet: 0.3, a: 0.002 }); [4200, 5300, 6700].forEach((f, j) => osc({ f: f + (i % 3) * 60, dur: 0.22, g: 0.034, at, pan: 0.3 - j * 0.3, a: 0.002, wet: 0.35 })); } },
  creak: () => { for (let i = 0; i < 16; i++) nz({ dur: 0.05, g: 1.3, f: 620 + i * 26 + (i % 3) * 90, q: 7, at: 0.03 + i * (0.052 - i * 0.0014), wet: 0.3, a: 0.001 }); osc({ type: 'sawtooth', f: 88, f1: 150, dur: 0.7, g: 0.07, lp: 1400, curve: 'lin', wet: 0.3 }); },
  thunder: () => { duck(0.6, 0.6); if (!smp('boom', { g: 0.5, rate: 0.55, wet: 0.7 })) SFX.rumble(); for (let i = 0; i < 7; i++) nz({ dur: 0.35, g: 0.16, f: 260 + (i % 3) * 120, type: 'lowpass', at: 0.1 + i * 0.17, pan: Math.sin(i * 2) * 0.7, wet: 0.6 }); },
  burp: () => { osc({ type: 'sawtooth', f: 120, f1: 62, dur: 0.8, g: 0.4, lp: 900, lp1: 340, q: 4, curve: 'lin', wet: 0.3 }); for (let i = 0; i < 14; i++) nz({ dur: 0.05, g: 0.4, f: 300, q: 2, at: i * 0.05, wet: 0.2 }); },
  engine: () => { osc({ type: 'sawtooth', f: 70, f1: 140, dur: 1.6, g: 0.08, lp: 500, wet: 0.2 }); nz({ dur: 1.6, g: 0.12, f: 400, f1: 900, type: 'lowpass', wet: 0.25 }); },
  beam: () => { osc({ f: 220, f1: 330, dur: 2.2, g: 0.08, a: 0.3, wet: 0.5 }); osc({ f: 223, f1: 333, dur: 2.2, g: 0.08, a: 0.3, wet: 0.5 }); osc({ type: 'triangle', f: 880, f1: 1320, dur: 2.2, g: 0.03, a: 0.5, wet: 0.6 }); },
  moo: () => { osc({ type: 'sawtooth', f: 150, f1: 120, dur: 0.9, g: 0.12, a: 0.1, lp: 700, wet: 0.3 }); osc({ type: 'sawtooth', f: 152, f1: 190, glide: 0.9, dur: 0.9, g: 0.06, at: 0.6, lp: 900, wet: 0.3 }); },
  rawr: () => { duck(0.35, 1.3); if (!smp('roar', { g: 0.75, wet: 0.45 })) { osc({ type: 'sawtooth', f: 180, f1: 90, dur: 0.8, g: 0.14, lp: 900, wet: 0.35 }); nz({ dur: 0.8, g: 0.3, f: 500, q: 1.5, wet: 0.35 }); sub(0.05, 0.3, 70, 0.8); } },
  chirp: () => { osc({ f: 1400, f1: 2400, dur: 0.08, g: 0.1 }); osc({ f: 1600, f1: 2800, dur: 0.1, g: 0.1, at: 0.12 }); },
  wood: () => { osc({ type: 'triangle', f: 420, f1: 300, dur: 0.12, g: 0.3 }); nz({ dur: 0.06, g: 0.25, f: 1200, q: 3 }); },
  clank: () => { bell(620, 0, 0.12, 0.8); bell(950, 0.01, 0.08, 0.6); nz({ dur: 0.05, g: 0.3, f: 3000, q: 2 }); },
  servo: () => { osc({ type: 'square', f: 180, f1: 260, dur: 0.7, g: 0.04, lp: 900, wet: 0.1 }); osc({ type: 'sawtooth', f: 90, f1: 130, dur: 0.7, g: 0.04, lp: 600 }); },
  ink: () => { nz({ dur: 0.6, g: 0.35, f: 500, f1: 200, type: 'lowpass', wet: 0.5 }); for (let i = 0; i < 6; i++) osc({ f: 300 + i * 80, f1: 800 + i * 90, dur: 0.08, g: 0.06, at: 0.1 + i * 0.08, wet: 0.5 }); },
  drumroll: () => { for (let i = 0; i < 30; i++) snare(i * 0.04, 0.03 + i * 0.004); },
  heart: () => { kick(0, 0.4); kick(0.18, 0.28); },
  magic: () => { SFX.shimmer(); osc({ f: 660, f1: 1320, dur: 0.6, g: 0.05, wet: 0.6 }); },
  water: () => { for (let i = 0; i < 8; i++) osc({ f: 500 + ((i * 41) % 7) * 140, f1: 1300 + i * 60, dur: 0.06, g: 0.07, at: i * 0.06, wet: 0.45, pan: ((i * 3) % 5) / 2.5 - 1 }); nz({ dur: 1, g: 0.2, f: 1200, q: 0.6, wet: 0.5 }); },
  flame: () => { if (!smp('fire', { g: 0.6, wet: 0.3 })) { nz({ dur: 1.2, g: 0.35, f: 300, f1: 1400, type: 'lowpass', a: 0.05, wet: 0.35 }); sub(0, 0.25, 90, 0.8); } },
  flip: () => nz({ dur: 0.12, g: 0.25, f: 1500, f1: 3500, q: 1.2 }),
  fwork: () => { osc({ f: 90, f1: 40, dur: 0.5, g: 0.22, wet: 0.5 }); nz({ dur: 0.35, g: 0.28, f: 700, f1: 200, type: 'lowpass', wet: 0.55 }); for (let i = 0; i < 9; i++) nz({ dur: 0.03, g: 0.07, f: 4000 + (i % 3) * 1500, q: 4, at: 0.25 + i * 0.045 + ((i * 7) % 5) * 0.01, pan: ((i * 5) % 9) / 4.5 - 1, wet: 0.4 }); },
  zap: () => { osc({ type: 'sawtooth', f: 900, f1: 90, dur: 0.25, g: 0.08, lp: 3000 }); nz({ dur: 0.2, g: 0.2, f: 5000, type: 'highpass' }); }
};
/* ---------- 真實錄音 ----------
   一個 MP3 裝全部片段，解碼後切開放進 RL。檔頭 MARK 秒處有一個校正記號：各瀏覽器解 MP3 會多出幾十毫秒的空白，用記號的實際位置修正。
   RS＝真實版音效表；沒列在這裡的、還沒載好、或載入失敗，都用上面的合成版 SFX。 */
const RL = new Map(); let realRun = null, realOn = true, lastPick = {};
export const realReady = () => RL.size > 0, setReal = on => { realOn = on; }, hasReal = n => !!RS[n], sfxNames = () => Object.keys(SFX);
export function loadReal() {
  if (!realRun) realRun = (async () => {
    try {
      const r = await fetch(new URL('../assets/sound/real.mp3?v=bg32', import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status);
      cutReal(await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await r.arrayBuffer()));
    } catch (e) { console.warn('真實音效載入失敗，改用合成音效', e); }
    return RL.size;
  })();
  return realRun;
}
function cutReal(buf) {
  const d = buf.getChannelData(0), sr = buf.sampleRate; let m = 0; const end = Math.min(d.length, Math.floor(sr * 0.4)); while (m < end && Math.abs(d[m]) < 0.2) m++;
  const off = m < end ? m / sr - MARK : 0;
  for (const [n, [s, len]] of Object.entries(CLIPS)) { const a = Math.max(0, Math.round((s + off) * sr)), L = Math.min(Math.round(len * sr), d.length - a); if (L < 64) continue; const b = new AudioBuffer({ length: L, numberOfChannels: 1, sampleRate: sr }); b.copyToChannel(d.subarray(a, a + L), 0); RL.set(n, b); }
}
/* 播一段錄音：n 可給陣列，隨機挑一個（不連續重複）；o = { g, rate, jit 隨機變速幅度, pan, wet, at, dur, lp 低通 } */
let lvNow = 1;
function rl(n, o = {}) {
  if (Array.isArray(n)) { const key = n.join(); let i = Math.floor(Math.random() * n.length); if (n.length > 1 && i === lastPick[key]) i = (i + 1) % n.length; lastPick[key] = i; n = n[i]; }
  const buf = RL.get(n); if (!buf) return;
  const j = o.jit ?? 0.05, rate = (o.rate || 1) * rv(1 - j, 1 + j), t = ac.currentTime + Math.max(0, o.at || 0), s = ac.createBufferSource(), g = ac.createGain(), v = (o.g ?? 0.5) * lvNow, len = buf.duration / rate, dur = Math.min(o.dur || len, len);
  s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(v, t); if (dur < len) { g.gain.setValueAtTime(v, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
  let node = s; if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); node = f; }
  node.connect(g); g.connect(outNode(o.pan || 0, o.wet ?? 0.18)); s.start(t); s.stop(t + dur + 0.02);
}
/* 檢視工具用：單獨播一段原始錄音 */
export function playClip(n) { if (!ac || !vol) return; lvNow = 1; rl(n, { g: 0.6, jit: 0, wet: 0 }); }
const two = (p, o) => { rl(p, { ...o, pan: -0.45 }); rl(p, { ...o, pan: 0.45, at: (o.at || 0) + 0.03 }); };   // 左右各放一段不同的，聽起來比較寬
const CH = ['cheer1', 'cheer2'], SW = ['sw1', 'sw2', 'sw3', 'sw4'], PLK = ['plank1', 'plank2', 'plank3'], WH = ['woodH1', 'woodH2'], MH = ['metalH1', 'metalH2'], PU = ['punch1', 'punch2'], TH = ['thud1', 'thud2'], MN = ['mining1', 'mining2'], GL = ['glass2', 'glass3'], POT = ['pot1', 'pot2', 'pot3'], CUT = ['cut1', 'cut2', 'cut3'], DIG = ['dig1', 'dig2', 'dig3'], SS = ['splashS1', 'splashS2'], BB = ['bub1', 'bub2', 'bub3'];
const FOOT = { stone: ['fConc1', 'fConc2', 'fConc3', 'fConc4'], wood: ['fWood1', 'fWood2', 'fWood3', 'fWood4'], grass: ['fGrass1', 'fGrass2', 'fGrass3', 'fGrass4'], snow: ['fSnow1', 'fSnow2', 'fSnow3', 'fSnow4'], soft: ['fSoft1', 'fSoft2', 'fSoft3'] };
const RS = {
  // 人聲
  cheer: () => { two(CH, { g: 0.4, wet: 0.25 }); rl('hall', { g: 0.22, wet: 0.3 }); rl('clap1', { g: 0.2, at: 0.1 }); },
  clap: () => { rl('clap1', { g: 0.5, dur: 1.8 }); },
  ole: () => { brass(392, 0, 0.06, 0.3); brass(523, 0.22, 0.06, 0.55); two(CH, { g: 0.4, at: 0.05, wet: 0.3 }); },
  giggle: () => { rl(['laugh1', 'laugh2'], { g: 0.5, rate: 1.08 }); },
  // 動物
  moo: () => { rl(['moo1', 'moo2'], { g: 0.5 }); }, bleat: () => { rl('goat', { g: 0.5 }); }, meow: () => { rl('meow', { g: 0.5 }); }, cluck: () => { rl(['hen1', 'hen2', 'hen3'], { g: 0.5 }); }, gallop: () => { rl(['hoof1', 'hoof2'], { g: 0.5, rate: 1.25 }); },
  chirp: k => { if (k !== 'parrot') return false; rl('parrot', { g: 0.5 }); },   // 鸚鵡才用鳥叫錄音；小雞、小恐龍、海豚維持合成的啾啾聲
  rawr: k => { duck(0.35, 1.3); const sea = k === 'sea'; rl(sea ? 'roar3' : ['roar1', 'roar2'], { g: 0.6, rate: sea ? 0.68 : 0.88, wet: 0.45 }); rl(['bear1', 'bear2'], { g: 0.3, rate: sea ? 0.5 : 0.62, wet: 0.35 }); smp('roar', { g: 0.2, rate: 0.9, wet: 0.4 }); },
  rawrs: () => { duck(0.6, 0.5); rl(['roar3', 'roar1'], { g: 0.5, rate: 1.6, wet: 0.3 }); },
  huff: () => { rl('snort', { g: 0.45, rate: 0.95, dur: 0.9 }); nz({ dur: 0.4, g: 0.16, f: 700, f1: 240, q: 1.4, pan: -0.3, pan1: 0.3 }); },
  // 水
  splash: () => { rl('splashM', { g: 0.55, wet: 0.3 }); rl(SS, { g: 0.25, at: 0.12, pan: rv(-0.6, 0.6) }); },
  bigsplash: () => { duck(0.5, 0.5); rl('splashL', { g: 0.8, wet: 0.35, rate: 0.9 }); rl('splashM', { g: 0.5, rate: 0.75 }); sub(0, 0.35, 70, 0.7); },
  water: () => { rl(SS, { g: 0.35, rate: 0.85, wet: 0.35 }); rl(BB, { g: 0.2, at: 0.25, pan: 0.3 }); }, bubble: () => { rl(BB, { g: 0.45, rate: 1.15, wet: 0.3 }); }, ink: () => { rl('bub1', { g: 0.45, rate: 0.7, wet: 0.45 }); rl('splashS1', { g: 0.3, rate: 0.7, lp: 1400 }); },
  // 火、雷、爆炸
  flame: () => { smp('fire', { g: 0.42, wet: 0.3 }); rl('fire', { g: 0.9 }); }, thunder: () => { duck(0.6, 0.6); rl('thunder', { g: 0.6, wet: 0.5 }); },
  boom: () => { duck(0.5, 0.45); rl('blast', { g: 0.6, wet: 0.45 }); smp('boom', { g: 0.45, rate: 0.92, wet: 0.4 }); },
  fwork: () => { const pan = rv(-0.7, 0.7); rl('bang', { g: 0.5, pan, wet: 0.55, jit: 0.15 }); for (let i = 0; i < 9; i++) nz({ dur: 0.03, g: 0.07, f: 4000 + (i % 3) * 1500, q: 4, at: 0.25 + i * 0.045 + ((i * 7) % 5) * 0.01, pan: ((i * 5) % 9) / 4.5 - 1, wet: 0.4 }); },
  // 碰撞、碎裂
  hit: () => { rl(PU, { g: 0.6 }); smp('boom', { g: 0.35, wet: 0.35 }); }, stomp: () => { rl(TH, { g: 0.6, wet: 0.25 }); smp('taiko', { g: 0.4, rate: 0.72, wet: 0.3 }); },
  crash: () => { duck(0.5, 0.4); rl(MN, { g: 0.55, wet: 0.3 }); rl(WH, { g: 0.5, at: 0.02 }); rl(PLK, { g: 0.4, at: 0.13, pan: -0.5 }); rl(PLK, { g: 0.3, at: 0.24, pan: 0.5 }); smp('boom', { g: 0.25, rate: 1.15, wet: 0.35 }); },
  shatter: () => { rl('glass1', { g: 0.5, wet: 0.25 }); rl(GL, { g: 0.35, at: 0.05, pan: 0.4 }); }, crack: () => { rl('ice1', { g: 0.8 }); rl('twig', { g: 0.7 }); rl('ice2', { g: 0.4, at: 0.1 }); },
  clank: () => { rl(POT, { g: 0.4 }); rl(['metalM1', 'metalM2'], { g: 0.4 }); }, kachunk: () => { rl('latch', { g: 0.6 }); rl(MH, { g: 0.6, at: 0.04 }); rl('door', { g: 0.3, at: 0.06 }); }, crank: () => { for (let i = 0; i < 4; i++) rl('latch', { g: 0.4, at: i * 0.12, rate: i % 2 ? 0.8 : 0.95 }); },
  wood: () => { rl(PLK, { g: 0.55 }); }, bonk: () => { rl(WH, { g: 0.4, rate: 1.3 }); SFX.bonk(); }, splat: () => { rl('thud1', { g: 0.4, rate: 1.4 }); rl(SS, { g: 0.35, rate: 0.75, dur: 0.4, lp: 2200 }); },
  creak: () => { rl(['creak1', 'creak2', 'creak3'], { g: 0.45, wet: 0.25 }); }, coins: () => { rl('coin1', { g: 0.7 }); rl('chips1', { g: 0.3, at: 0.12, pan: 0.4, rate: 1.2 }); rl('coin2', { g: 0.5, at: 0.4, pan: -0.4 }); smp('coins', { g: 0.16, wet: 0.25 }); },
  // 刀、風
  slash: () => { rl(['sword1', 'sword2'], { g: 0.5, wet: 0.3 }); smp('shing', { g: 0.12, rate: rv(0.94, 1.08), wet: 0.4 }); }, iai: () => { rl('sword1', { g: 0.55, wet: 0.5 }); rl('air', { g: 0.4, at: 0.04 }); smp('shing', { g: 0.16, wet: 0.5 }); bell(3400, 0.05, 0.04, 2.2); },
  sheathe: () => { rl('draw', { g: 0.6, wet: 0.3 }); rl('latch', { g: 0.5, at: 0.27, wet: 0.35, jit: 0.02 }); }, shuri: () => { rl('slice1', { g: 0.4, rate: 1.35, pan: -0.5 }); rl('slice2', { g: 0.4, rate: 1.35, at: 0.12, pan: 0.5 }); },
  chop: () => { rl(CUT, { g: 0.8 }); rl(WH, { g: 0.4, rate: 1.2 }); }, whoosh: () => { rl('whoosh', { g: 0.45, at: 0.16, rate: 0.85, wet: 0.25 }); nz({ dur: 0.6, a: 0.28, curve: 'lin', g: 0.2, f: 240, f1: 1700, q: 0.8, pan: -0.8, pan1: 0.8, wet: 0.25 }); },
  swish: () => { rl(SW, { g: 0.45, pan: rv(-0.5, 0.5) }); }, lasso: () => { for (let i = 0; i < 3; i++) rl(SW, { g: 0.5, at: i * 0.19, rate: 0.75, pan: i % 2 ? 0.5 : -0.5 }); },
  // 翻、刮、滾：k 說明是什麼東西
  flip: k => { if (k === 'cloth') { rl('cloth', { g: 0.7 }); rl('air', { g: 0.25, rate: 0.7 }); } else rl(k === 'page' ? 'page' : 'card1', { g: 0.6 }); },
  scrape: k => { if (k === 'dig') rl(DIG, { g: 0.6 }); else rl(['shove1', 'shove2'], { g: 0.6, rate: 0.9 }); }, scratch: () => { rl('shove1', { g: 0.5, rate: 1.3 }); rl('shove2', { g: 0.3, at: 0.25, rate: 1.4 }); },
  strain: () => { rl('rope', { g: 0.45 }); }, rattle: k => { if (k === 'bone') { for (let i = 0; i < 5; i++) rl(PLK, { g: 0.3, rate: 2.1, jit: 0.2, at: i * 0.1, pan: i % 2 ? 0.4 : -0.4 }); return; } if (k === 'chain') { rl('chain', { g: 0.5 }); return; } rl(['shake1', 'shake3'], { g: 0.7, dur: 0.8 }); }, roll: () => { rl(['droll2', 'droll3', 'dthrow'], { g: 0.6 }); },
  // 樂器
  gong: () => { rl(['gong1', 'gong2'], { g: 0.5, wet: 0.35, jit: 0.02 }); }, sleigh: () => { rl('sleigh', { g: 0.45, jit: 0.02 }); }, drumroll: () => { rl('droll', { g: 0.4, jit: 0.02 }); }, drum: () => { rl('dhit', { g: 0.5, jit: 0.02 }); cym(1.0, 0.18, 1.5); },
  // 腳步聲：依地面挑錄音，貓兔用軟腳掌，巨獸用重踏
  foot: ({ g = 0.6, pan = 0, ground = 'stone', big = false, soft = false } = {}) => {
    if (big) { rl(TH, { g: 0.6 * g, rate: 0.85, pan, wet: 0.25 }); smp('taiko', { g: 0.35 * g, rate: 0.66, pan, wet: 0.3 }); return; }
    if (soft) { rl(FOOT.soft, { g: 0.28 * g, pan, jit: 0.1 }); return; }
    if (ground === 'sand') rl(FOOT.snow, { g: 0.5 * g, rate: 0.78, lp: 2600, pan, jit: 0.1, wet: 0.1 });
    else if (ground === 'wet') { rl(FOOT.stone, { g: 0.4 * g, pan, jit: 0.1 }); rl(SS, { g: 0.22 * g, rate: 1.5, dur: 0.3, pan }); }
    else rl(FOOT[ground] || FOOT.stone, { g: 0.5 * g, pan, jit: 0.1, wet: 0.1 });
  }
};
/* 每個真實音效的音量修正（離線量過，對齊原本合成版的響度，整體平衡不變） */
const LV = { cheer: 1.29, clap: 0.65, ole: 1.35, giggle: 0.49, moo: 0.41, bleat: 0.42, meow: 0.36, cluck: 0.42, gallop: 1.78, chirp_parrot: 0.33, rawr: 1.46, rawr_sea: 1.45, rawrs: 1.58, huff: 0.44, splash: 0.79, bigsplash: 1.24, water: 0.63, bubble: 0.36, ink: 0.23, flame: 1.35, thunder: 1.55, boom: 1.68, fwork: 0.83, hit: 1.58, stomp: 1.58, crash: 1.58, shatter: 0.62, crack: 0.69, clank: 0.52, kachunk: 0.83, crank: 0.43, wood: 0.67, bonk: 1.03, splat: 0.56, creak: 0.48, coins: 1.55, slash: 0.85, iai: 0.74, sheathe: 0.53, shuri: 0.42, chop: 1.48, whoosh: 0.71, swish: 0.34, lasso: 0.48, flip: 0.37, flip_cloth: 0.15, flip_page: 1.09, scrape: 1.3, scrape_dig: 1.26, scratch: 1.14, strain: 0.32, rattle: 0.55, rattle_bone: 0.41, rattle_chain: 0.18, roll: 0.81, gong: 1.57, sleigh: 0.55, drumroll: 0.42, drum: 0.8, foot_stone: 0.86, foot_wood: 0.98, foot_grass: 0.68, foot_sand: 0.44, foot_snow: 0.33, foot_wet: 0.98, foot_big: 1.51, foot_soft: 0.79 };
export function sfx(name, ...args) {
  if (!ac || !vol || !SFX[name]) return;
  try {
    if (realOn && RL.size && RS[name]) { lvNow = LV[name === 'foot' ? 'foot_' + (args[0]?.big ? 'big' : args[0]?.soft ? 'soft' : args[0]?.ground || 'stone') : args[0] && typeof args[0] === 'string' ? name + '_' + args[0] : name] ?? LV[name] ?? 1; if (RS[name](...args) !== false) return; }
    SFX[name](...args);
  } catch (e) { console.warn('音效失敗', name, e); }
}

/* ---------- 配樂：依情緒產生節奏、和弦、旋律；每次開獎前加張力上升音，開出時重擊，最後號角收尾 ----------
   每種情緒有 3 首（速度、節奏型、旋律、主奏樂器、低音都不同），依這輪的種子輪流換。
   音符不一次排完：先編成「第幾秒做什麼」的清單，播放時每 0.25 秒把接下來 1.6 秒內的音符交給音訊執行緒，
   不會一次建出上千個節點（那會讓音訊執行緒來不及算而出現沙沙破音，開頭也可能卡住沒聲音）。 */
const MOODS = {
  casino:   { bpm: 124, root: 57, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 5, 3, 4], lead: 'brass', bright: 2600 },
  epic:     { bpm: 100, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6], lead: 'brass', bright: 1800 },
  playful:  { bpm: 128, root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 0], lead: 'marimba', bright: 3200 },
  oriental: { bpm: 92,  root: 57, scale: [0, 3, 5, 7, 10], prog: [0, 3, 4, 2], lead: 'pluck', bright: 2200 },
  night:    { bpm: 104, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 6], lead: 'pluck', bright: 2000 },
  space:    { bpm: 112, root: 48, scale: [0, 2, 3, 7, 8], prog: [0, 3, 4, 1], lead: 'arp', bright: 2400 },
  ocean:    { bpm: 88,  root: 55, scale: [0, 2, 4, 7, 9, 11], prog: [0, 4, 5, 3], lead: 'marimba', bright: 2400 },
  spooky:   { bpm: 116, root: 50, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], lead: 'pluck', bright: 1600 }
};
// 每首的差異（蓋過 MOODS 的預設）：groove 節奏型、pat 旋律型、lead 主奏、bass 低音（hold 長音／pulse 每拍／walk 走路低音）
const SONGS = {
  casino:   [{ groove: 'four', pat: 0, bass: 'pulse' }, { bpm: 132, root: 55, prog: [0, 3, 4, 4], groove: 'latin', pat: 1, lead: 'marimba', bass: 'walk' }, { bpm: 116, prog: [0, 5, 1, 4], groove: 'shuffle', pat: 3, lead: 'pluck', bass: 'walk' }],
  epic:     [{ groove: 'rock', pat: 2, bass: 'hold' }, { bpm: 92, root: 48, prog: [0, 6, 5, 4], groove: 'march', pat: 4, bass: 'pulse' }, { bpm: 108, groove: 'half', pat: 5, lead: 'arp', bass: 'hold' }],
  playful:  [{ groove: 'four', pat: 0, bass: 'pulse' }, { bpm: 120, groove: 'shuffle', pat: 3, lead: 'bell', bass: 'walk' }, { bpm: 136, root: 62, groove: 'latin', pat: 1, bass: 'pulse' }],
  oriental: [{ groove: 'half', pat: 4, bass: 'hold' }, { bpm: 100, root: 55, groove: 'march', pat: 2, bass: 'pulse' }, { bpm: 84, groove: 'rock', pat: 5, lead: 'bell', bass: 'hold' }],
  night:    [{ groove: 'four', pat: 2, bass: 'pulse' }, { bpm: 96, groove: 'half', pat: 5, lead: 'arp', bass: 'hold' }, { bpm: 112, groove: 'rock', pat: 0, lead: 'brass', bass: 'walk' }],
  space:    [{ groove: 'four', pat: 5, bass: 'pulse' }, { bpm: 100, root: 50, groove: 'half', pat: 1, bass: 'hold' }, { bpm: 120, groove: 'rock', pat: 2, lead: 'bell', bass: 'pulse' }],
  ocean:    [{ groove: 'half', pat: 0, bass: 'hold' }, { bpm: 96, groove: 'latin', pat: 3, bass: 'walk' }, { bpm: 80, groove: 'shuffle', pat: 4, lead: 'bell', bass: 'hold' }],
  spooky:   [{ groove: 'shuffle', pat: 1, bass: 'walk' }, { bpm: 104, groove: 'half', pat: 5, lead: 'bell', bass: 'hold' }, { bpm: 124, groove: 'latin', pat: 3, bass: 'pulse' }]
};
export const SONG_N = 3;
// 16 分音符一小節的鼓譜：k 大鼓、s 小鼓（小寫 x＝輕的裝飾音）、h 腳踏鈸
const GROOVES = {
  four:    { k: 'X...X...X...X...', s: '....X.......X...', h: '..X...X...X...X.' },
  rock:    { k: 'X.....X.X.......', s: '....X.......X...', h: 'X.X.X.X.X.X.X.X.' },
  half:    { k: 'X.........X.....', s: '........X.......', h: 'X.X.X.X.X.X.X.X.' },
  latin:   { k: 'X..X..X.X..X..X.', s: '....X......X....', h: '..X...X...X...X.' },
  march:   { k: 'X.......X.......', s: 'X..xX.x.X..xX.x.', h: '' },
  shuffle: { k: 'X.....X.X.......', s: '....X.......X...', h: 'X.X.X.X.X.X.X.X.', swing: 0.33 }
};
// 旋律型：每格一個 8 分音符，數字＝和弦內的音階級數，null＝休止
const PATS = [
  [0, 2, 4, 7, 4, 2, 0, 2],
  [0, null, 4, null, 7, 4, null, 2],
  [7, 4, 2, 4, 0, null, 2, 4],
  [0, 0, 4, 4, 5, 5, 4, null],
  [4, 2, 0, 2, 4, 4, 4, null],
  [0, 4, 7, 9, 7, 4, 2, null]
];
// 編曲：回傳依時間排好的 [{ s 秒, fn(延遲秒, bus, 晚到秒), until 長音結束秒 }]
function compose(mood, dur, hits, song) {
  const list = SONGS[mood] || SONGS.epic;
  const M = { ...(MOODS[mood] || MOODS.epic), ...list[((song | 0) % list.length + list.length) % list.length] };
  const G = GROOVES[M.groove] || GROOVES.four, pat = PATS[M.pat | 0] || PATS[0];
  const beat = 60 / M.bpm, step = beat / 4, last = hits.length ? hits[hits.length - 1] : dur - 2;
  const ev = [], E = (s, fn, until) => { if (s >= 0) ev.push({ s, fn, until }); };
  const lift = s => { let n = 0; hits.forEach(h => { if (s >= h - 0.01) n++; }); return Math.min(2, n) * 2; };   // 開出第 1、2 個號碼時各升一個全音，越來越高昂
  const note = (deg, s = 0) => { const n = M.scale.length, o = Math.floor(deg / n); return M.root + lift(s) + M.scale[((deg % n) + n) % n] + 12 * o; };
  const grand = ['epic', 'spooky', 'night', 'space', 'oriental'].includes(mood);
  const chordAt = s => M.prog[Math.floor(s / (beat * 4)) % M.prog.length];
  // 張力：開頭就有一半，越接近最後一個號碼越滿（開頭不會太小聲）
  const intensity = s => Math.min(1, 0.5 + 0.5 * (s / Math.max(1, last)));
  const swingOf = i => (G.swing && i % 2 ? G.swing * beat / 2 : 0);   // i＝第幾個 8 分音符
  // 墊底和弦：每小節一組，濾波器隨張力打開
  const cutsAt = []; for (let s = 0; s < last + 0.4; s += beat * 4) cutsAt.push(s); hits.forEach(h => { if (!cutsAt.some(s => Math.abs(s - h) < 0.12)) cutsAt.push(h); }); cutsAt.sort((x, y) => x - y);
  cutsAt.forEach((s, ci) => {
    const d = chordAt(s), end = Math.min(cutsAt[ci + 1] ?? 1e9, last + 0.4), len = end - s + 0.12, I = intensity(s); if (end - s < 0.15) return;
    // 合唱與長弦樂：中段以後加入
    if (grand ? I > 0.62 : I > 0.85) E(s, (a, bus, late) => { if (!late) [0, 2, 4].forEach(k => choir(note(d + k, s) + (grand ? 0 : 12), a, (grand ? 0.06 : 0.035) * I, len + 0.35, bus.pad || bus)); });
    E(s, (a, bus, late) => {
      const L = len - late; if (L < 0.25) return;
      [0, 2, 4].forEach((k, i) => {
        const f = mtof(note(d + k, s) - 12);
        [-7, 7].forEach(det => osc({ type: 'sawtooth', f, det, at: a, dur: L, g: 0.02, a: late ? 0.1 : 0.25, lp: 500 + M.bright * 0.3 * I, lp1: 350 + M.bright * 0.5 * I, curve: 'lin', pan: (i - 1) * 0.4, wet: 0.5, bus: bus.pad || bus }));
      });
      if (M.bass === 'hold') osc({ f: mtof(note(d, s) - 24), at: a, dur: L, g: 0.09, a: 0.05, curve: 'lin', wet: 0.1, bus });
    }, s + len);
  });
  // 低音：每拍一下（pulse 根音八度交替／walk 根音-五度-三度-五度）
  if (M.bass !== 'hold') {
    for (let j = 0; j * beat < last + 0.4; j++) {
      const s = j * beat, d = chordAt(s), k = M.bass === 'walk' ? [0, 4, 2, 4][j % 4] : 0, oct = M.bass === 'pulse' && j % 2 ? -12 : -24;
      const f = mtof(note(d + k, s) + oct);
      E(s, (a, bus) => { osc({ type: 'triangle', f, at: a, dur: beat * 0.85, g: 0.12, a: 0.008, lp: 700, wet: 0.08, bus }); osc({ type: 'sawtooth', f, at: a, dur: beat * 0.6, g: 0.035, a: 0.006, lp: 900, lp1: 200, q: 3, wet: 0.05, bus }); });
    }
  }
  // 鼓：第 2 拍起大鼓小鼓、第 4 拍起腳踏鈸，越接近開獎越密
  for (let i = 0; i * step < last + 0.2; i++) {
    const s0 = i * step, st = i % 16, I = intensity(s0), s = s0 + (st % 4 === 2 ? swingOf(1) : 0);
    if (s0 >= beat * 2) {
      if (G.k[st] === 'X') E(s, (a, bus) => { kick(a, 0.28 + 0.2 * I, bus); bus.pump?.(a); if (grand && st % 8 === 0) smp('taiko', { at: a, g: 0.16 + 0.12 * I, bus, wet: 0.35 }); });
      if (G.s[st] === 'X') E(s, (a, bus) => snare(a, 0.08 + 0.1 * I, bus));
      else if (G.s[st] === 'x') E(s, (a, bus) => snare(a, 0.03 + 0.03 * I, bus));
    }
    if (s0 >= beat * 4) {
      if (G.h[st] === 'X') E(s, (a, bus) => hat(a, 0.03 + 0.03 * I, false, bus));
      else if (I > 0.75 && st % 2 === 1) E(s, (a, bus) => hat(a, 0.015, false, bus));
    }
  }
  // 旋律：8 分音符
  for (let j = 0; j * beat / 2 < last; j++) {
    const deg0 = pat[j % 8]; if (deg0 == null) continue;
    const s0 = j * beat / 2, s = s0 + swingOf(j), I = intensity(s0), f = mtof(note(chordAt(s0) + deg0, s0) + 12), pan = (j % 3 - 1) * 0.4;
    if (M.lead === 'marimba') E(s, (a, bus) => marimba(f, a, 0.05 + 0.04 * I, pan, bus));
    else if (M.lead === 'brass') E(s, (a, bus) => { if (j % 4 === 0) brass(f, a, 0.02 + 0.015 * I, beat * 0.9, pan, bus); else pluck(f, a, 0.03, 0.25, pan, bus); });
    else if (M.lead === 'arp') E(s, (a, bus) => osc({ type: 'square', f, at: a, dur: beat / 2 * 0.9, g: 0.016 + 0.012 * I, a: 0.003, lp: 1800, wet: 0.45, pan, bus }));
    else if (M.lead === 'bell') E(s, (a, bus) => bell(f, a, 0.035 + 0.02 * I, 0.9, pan, bus));
    else E(s, (a, bus) => pluck(f, a, 0.05 + 0.03 * I, 0.6, pan, bus));
  }
  // 弦樂頑固音型：第一次開獎前兩拍開始，16 分音符一路往上推
  const os = Math.max(beat * 4, (hits[0] || 4) - beat * 4), OP = [0, 4, 2, 4, 7, 4, 2, 4];
  for (let i = Math.ceil(os / step); i * step < last - 0.02; i++) { const s = i * step, I = intensity(s), near = hits.some(h => h > s && h - s < 1.2); if (!near && i % 2) continue; const m = note(chordAt(s) + OP[i % 8], s); E(s, (a, bus) => strings(m, a, (i % 4 === 0 ? 0.13 : 0.085) * I, bus, (i % 2 ? 0.45 : -0.45))); }
  // 每次開獎：反向鈸＋上升音＋鼓點加花 → 瞬間留白 → 重擊＋和弦
  hits.forEach((h, i) => {
    E(h - 1.72, (a, bus) => { smp('swell', { at: a, g: 0.2 + 0.03 * i, bus, wet: 0.3 }); });
    E(h - 1.1, (a, bus) => riser(a, 1.1, 0.07 + 0.02 * i, bus));
    E(h - 0.6, (a, bus) => bus.gap?.(a + 0.44, 0.15));
    for (let j = 0; j < 6; j++) E(h - 0.36 + j * 0.06, (a, bus) => snare(a, 0.05 + j * 0.02, bus));
    E(h, (a, bus) => { if (!smp('boom', { at: a, g: 0.62 + 0.06 * i, bus, wet: 0.35 })) impact(a, 0.32 + 0.05 * i, bus); else { cym(a, 0.09, 1.8, bus); smp('taiko', { at: a, g: 0.3, bus, wet: 0.3 }); } [0, 2, 4, 7].forEach(k => { const m = note(chordAt(h) + k, h); brass(mtof(m), a, 0.026, 0.8, (k - 3) / 6, bus); strings(m + 12, a, 0.12, bus, (3 - k) / 5); }); });
  });
  // 收尾：弦樂快速上行＋定音鼓滾奏 → 「噠噠噠～搭！」號角主題＋合唱＋鈸
  const fin = last + 0.55, rt = M.root + lift(last), UP = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  for (let j = 0; j < 10; j++) { E(fin - 0.5 + j * 0.05, (a, bus) => timp(mtof(rt - 12), a, 0.08 + j * 0.02, bus)); E(fin - 0.5 + j * 0.05, (a, bus) => strings(rt + UP[j], a, 0.09 + j * 0.008, bus, j / 10 - 0.5)); }
  [[0, [0, 4, 7, 12], 0.13], [0.15, [0, 4, 7, 12], 0.13], [0.3, [5, 9, 12, 17], 0.24], [0.57, [7, 11, 14, 19], 0.2], [0.8, [0, 4, 7, 12, 16, 24], 1.9]].forEach(([x, ch, d], q) => E(fin + x, (a, bus) => {
    ch.forEach((k, j) => { brass(mtof(rt + k), a, q === 4 ? 0.036 : 0.03, d, (j - 2) / 4, bus); strings(rt + 12 + k, a, 0.1, bus, (2 - j) / 4); });
    if (q === 0 || q === 4) { cym(a, q ? 0.17 : 0.1, q ? 3 : 1.4, bus); timp(mtof(rt - 12), a, 0.4, bus); smp('boom', { at: a, g: q ? 0.5 : 0.3, bus, wet: 0.35 }); } else timp(mtof(rt - 12 + (q === 2 ? 5 : q === 3 ? 7 : 0)), a, 0.25, bus);
    if (q === 4) { [0, 4, 7].forEach(k => choir(rt + k, a, 0.13, 2.1, bus)); for (let j = 0; j < 8; j++) bell(mtof(rt + 24 + [0, 4, 7, 12, 16, 19, 24, 28][j]), a + 0.05 + j * 0.06, 0.036, 1.6, (j - 3.5) / 4, bus); }
  }));
  ev.sort((x, y) => x.s - y.s);
  return { ev, endT: dur + 1.6 };
}
const MUSIC_GAIN = 0.55, LOOK = 1.6;
function musicBus() {
  const gain = ac.createGain(), gp = ac.createGain(), dk = ac.createGain(); gain.gain.value = MUSIC_GAIN; gain.connect(gp); gp.connect(dk); dk.connect(master.mus);
  const revIn = ac.createGain(); revIn.gain.value = 1; revIn.connect(rev.mus);
  const pd = ac.createGain(), pr = ac.createGain(); pd.connect(gain); pr.connect(revIn);
  const at = (p, t, v, k) => p.setTargetAtTime(v, t, k);
  // pump：大鼓落下時墊底和弦退一下（電子樂常見的呼吸感）；gap：重擊前一瞬間整個配樂抽掉
  return { gain, revIn, dk, bus: { dry: gain, rev: revIn, pad: { dry: pd, rev: pr }, pump(a) { const t = ac.currentTime + a; at(pd.gain, t, 0.5, 0.012); at(pd.gain, t + 0.07, 1, 0.09); }, gap(a, len) { const t = ac.currentTime + a; at(gp.gain, t, 0.08, 0.012); at(gp.gain, t + len, 1, 0.003); } } };
}
let curMusic = null;
export function stopMusic() {
  if (!curMusic || !ac) return;
  const m = curMusic; curMusic = null;
  clearInterval(m.timer);
  try { m.gain.gain.cancelScheduledValues(ac.currentTime); m.gain.gain.setTargetAtTime(0, ac.currentTime, 0.12); } catch { /* 略過 */ }
  setTimeout(() => { try { m.gain.disconnect(); m.revIn.disconnect(); } catch { /* 略過 */ } }, 2400);
}
/* mood：情緒；dur：動畫秒數；hits：開出號碼的秒數；offset：現在已經播到第幾秒（中途加入時跳過已過去的部分；負數＝還沒開始）；song：第幾首 */
export function music(mood, dur, hits = [], offset = 0, song = 0) {
  if (!ac || !vol) return;
  stopMusic();
  const { ev, endT } = compose(mood, dur, hits, song);
  const { gain, revIn, dk, bus } = musicBus();
  const t0 = ac.currentTime - offset;              // 曲子第 0 秒對應的音訊時間
  const m = curMusic = { gain, revIn, dk, timer: 0 };
  let i = 0;
  const pump = () => {
    if (curMusic !== m) return;
    const now = ac.currentTime;
    while (i < ev.length && t0 + ev[i].s < now + LOOK) {
      const e = ev[i++], a = t0 + e.s - now;
      try {
        if (a >= -0.03) e.fn(Math.max(0, a), bus, 0);
        else if (e.until && t0 + e.until > now + 0.3) e.fn(0, bus, now - (t0 + e.s));   // 中途加入：還沒結束的長音從現在接著播
      } catch (err) { console.warn('配樂失敗', err); }
    }
    if (i >= ev.length) clearInterval(m.timer);
  };
  pump();
  m.timer = setInterval(pump, 250);
  gain.gain.setValueAtTime(MUSIC_GAIN, Math.max(ac.currentTime, t0 + endT - 1));
  gain.gain.linearRampToValueAtTime(0, Math.max(ac.currentTime + 0.01, t0 + endT));
}
/* 開發檢查用：離線算出整首配樂，回傳每 0.5 秒的音量（RMS）與峰值（不會出聲） */
export async function renderMusicStats(mood, dur, hits = [], song = 0) {
  const keep = [ac, master, comp, dry, rev, noiseBuf];
  await bakeAll(); const sr = 22050, oc = new OfflineAudioContext(2, Math.ceil(sr * (dur + 3)), sr);
  try {
    ac = oc; buildChain();
    const { ev } = compose(mood, dur, hits, song);
    const { bus } = musicBus();
    ev.forEach(e => e.fn(e.s, bus, 0));
    const buf = await oc.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), win = sr / 2, out = [];
    let peak = 0;
    for (let w = 0; w * win < L.length; w++) {
      let sum = 0, pk = 0;
      for (let k = w * win; k < Math.min(L.length, (w + 1) * win); k++) { const v = Math.max(Math.abs(L[k]), Math.abs(R[k])); sum += L[k] * L[k] + R[k] * R[k]; if (v > pk) pk = v; }
      out.push([+(Math.sqrt(sum / (2 * win))).toFixed(3), +pk.toFixed(2)]); if (pk > peak) peak = pk;
    }
    return { events: ev.length, peak: +peak.toFixed(3), win: out };
  } finally { [ac, master, comp, dry, rev, noiseBuf] = keep; }
}

/* ---------- 答題配樂：大螢幕在選號、作答時輪播（15 首，每輪隨機一首） ----------
   每首是 8 小節的循環：和弦進行＋低音＋輕鼓＋旋律（旋律依種子產生，同一首每次都一樣）。
   音量比開獎配樂小、節奏穩定不搶戲，讓同學專心想題目。 */
const BGM_GROOVES = {
  none:   { k: '', s: '', h: '' },
  soft:   { k: 'X.......X.......', s: '', h: '..X...X...X...X.' },
  four:   { k: 'X...X...X...X...', s: '....X.......X...', h: '..X...X...X...X.' },
  lofi:   { k: 'X......X..X.....', s: '....X.......X...', h: 'X.X.X.X.X.X.X.X.', swing: 0.3 },
  bossa:  { k: 'X..X....X..X....', s: '..X..X....X..X..', h: 'X.X.X.X.X.X.X.X.', rim: true },
  shuffle:{ k: 'X.....X.X.......', s: '....X.......X...', h: 'X.X.X.X.X.X.X.X.', swing: 0.33 },
  march:  { k: 'X.......X.......', s: '....X..x....X..x', h: 'X...X...X...X...' },
  chip:   { k: 'X...X...X...X...', s: '....X.......X..x', h: 'XXXXXXXXXXXXXXXX' }
};
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10];
export const BGM = [
  { name: '午後散步', g: 1.14,     bpm: 96,  root: 60, scale: MAJ, prog: [0, 5, 3, 4],             lead: 'marimba', bass: 'walk',  pad: 'soft', groove: 'soft',    seed: 11 },
  { name: '鉛筆沙沙', g: 0.8,     bpm: 78,  root: 53, scale: MAJ, prog: [1, 4, 0, 5],             lead: 'ep',      bass: 'hold',  pad: 'ep',   groove: 'lofi',    seed: 23, sev: true },
  { name: '思考泡泡', g: 1.56,     bpm: 88,  root: 67, scale: MAJ, prog: [0, 3, 0, 4],             lead: 'box',     bass: 'pulse', pad: 'soft', groove: 'none',    seed: 37 },
  { name: '小小偵探', g: 1.25,     bpm: 104, root: 50, scale: DOR, prog: [0, 0, 3, 4],             lead: 'pluck',   bass: 'walk',  pad: 'stab', groove: 'shuffle', seed: 41 },
  { name: '像素冒險', g: 1.14,     bpm: 128, root: 57, scale: MIN, prog: [0, 5, 2, 6],             lead: 'chip',    bass: 'pulse', pad: 'arp',  groove: 'chip',    seed: 53 },
  { name: '雲朵棉花糖', g: 0.8,   bpm: 72,  root: 63, scale: MAJ, prog: [0, 4, 5, 3],             lead: 'flute',   bass: 'hold',  pad: 'soft', groove: 'none',    seed: 67 },
  { name: '森林早晨', g: 1.25,     bpm: 100, root: 55, scale: MAJ, prog: [0, 3, 4, 0, 5, 3, 1, 4], lead: 'flute',   bass: 'pulse', pad: 'arp',  groove: 'soft',    seed: 71 },
  { name: '計算機恰恰', g: 1.04,   bpm: 116, root: 57, scale: MIN, prog: [0, 3, 6, 2],             lead: 'marimba', bass: 'bossa', pad: 'stab', groove: 'bossa',   seed: 83 },
  { name: '星空自習室', g: 0.83,   bpm: 84,  root: 52, scale: MIN, prog: [0, 5, 3, 4],             lead: 'box',     bass: 'hold',  pad: 'arp',  groove: 'soft',    seed: 97, sev: true },
  { name: '爵士貓咪', g: 1.25,     bpm: 112, root: 58, scale: MIX, prog: [1, 4, 0, 0],             lead: 'ep',      bass: 'walk',  pad: 'stab', groove: 'shuffle', seed: 101, sev: true },
  { name: '跳格子', g: 1.14,       bpm: 124, root: 60, scale: MAJ, prog: [0, 4, 5, 3],             lead: 'box',     bass: 'pulse', pad: 'stab', groove: 'four',    seed: 113 },
  { name: '海邊微風', g: 1.14,     bpm: 92,  root: 53, scale: MAJ, prog: [0, 1, 4, 0],             lead: 'ep',      bass: 'bossa', pad: 'ep',   groove: 'bossa',   seed: 127, sev: true },
  { name: '機器人練習曲', g: 1.39, bpm: 120, root: 50, scale: MIN, prog: [0, 6, 5, 4],             lead: 'chip',    bass: 'pulse', pad: 'arp',  groove: 'march',   seed: 131 },
  { name: '蜂蜜鬆餅', g: 0.96,     bpm: 106, root: 64, scale: MAJ, prog: [0, 5, 1, 4],             lead: 'marimba', bass: 'walk',  pad: 'soft', groove: 'shuffle', seed: 149 },
  { name: '專注模式', g: 0.83,     bpm: 90,  root: 57, scale: MIN, prog: [0, 0, 5, 6, 0, 0, 3, 4], lead: 'pluck',   bass: 'hold',  pad: 'arp',  groove: 'lofi',    seed: 157 }
];
export const BGM_N = BGM.length;
// 答題配樂用的樂器（比開獎配樂柔和）
function ep(f, at, g, dur, pan, bus) { osc({ f, at, g, dur, a: 0.006, pan, wet: 0.3, bus }); osc({ f: f * 2, at, g: g * 0.3, dur: dur * 0.45, a: 0.004, pan, wet: 0.3, bus }); osc({ type: 'triangle', f: f * 4, at, g: g * 0.06, dur: 0.12, a: 0.002, pan, wet: 0.3, bus }); }
function flute(f, at, g, dur, pan, bus) { osc({ type: 'triangle', f, at, g, dur, a: 0.06, lp: 2400, curve: 'lin', pan, wet: 0.4, bus }); osc({ f: f * 2, at, g: g * 0.12, dur, a: 0.08, curve: 'lin', pan, wet: 0.4, bus }); nz({ dur: 0.08, g: g * 0.25, f: f * 3, q: 3, at, wet: 0.3, pan, bus }); }
function composeLoop(T) {
  const beat = 60 / T.bpm, step = beat / 4, bar = beat * 4, bars = 8, L = bar * bars;
  const G = BGM_GROOVES[T.groove] || BGM_GROOVES.none, R = seededRnd(T.seed);
  const ev = [], E = (s, fn) => ev.push({ s, fn });
  const n = T.scale.length, note = deg => T.root + T.scale[((deg % n) + n) % n] + 12 * Math.floor(deg / n);
  const chordOf = b => T.prog[Math.floor(b * T.prog.length / bars) % T.prog.length];
  const swing = i => (G.swing && i % 2 ? G.swing * beat / 2 : 0);
  // 旋律：兩小節一個動機（相對於當下和弦的音階級數），A A' B A'' 排成 8 小節；強拍落在和弦音上
  const motif = () => {
    const m = []; let d = [0, 2, 4][Math.floor(R() * 3)], hold = 0;
    for (let i = 0; i < 16; i++) {
      if (hold) { hold--; m.push(null); continue; }
      if (R() < (i % 4 === 0 ? 0.08 : 0.32)) { m.push(null); continue; }
      d += [-2, -1, -1, 1, 1, 2, 0][Math.floor(R() * 7)];
      d = Math.max(-1, Math.min(8, d));
      if (i % 4 === 0) d = [0, 2, 4, 7].reduce((a, c) => Math.abs(c - d) < Math.abs(a - d) ? c : a, 0);
      m.push(d);
      if (R() < 0.25) hold = 1;
    }
    return m;
  };
  const A = motif(), B = motif(), A2 = A.slice(0, 8).concat(motif().slice(8));
  const end = A.slice(0, 12).concat([2, null, 0, null]);
  const mel = [A, A2, B, end];
  for (let b = 0; b < bars; b++) {
    const s0 = b * bar, d = chordOf(b), tones = T.sev ? [0, 2, 4, 6] : [0, 2, 4];
    // 和弦
    if (T.pad === 'soft') E(s0, (a, bus) => tones.forEach((k, i) => osc({ type: 'triangle', f: mtof(note(d + k)), at: a, dur: bar * 0.98, g: 0.022, a: 0.35, curve: 'lin', lp: 1500, pan: (i - 1.5) * 0.3, wet: 0.5, bus })));
    if (T.pad === 'ep') [0, 1.5, 2.5].forEach(x => E(s0 + x * beat, (a, bus) => tones.forEach((k, i) => ep(mtof(note(d + k)), a, 0.024, beat * 1.3, (i - 1.5) * 0.3, bus))));
    if (T.pad === 'stab') [1, 3].forEach(x => E(s0 + x * beat + swing(1), (a, bus) => tones.forEach((k, i) => pluck(mtof(note(d + k)), a, 0.03, 0.22, (i - 1.5) * 0.3, bus))));
    if (T.pad === 'arp') for (let j = 0; j < 8; j++) { const k = [0, 2, 4, 7, 4, 2, 4, 7][j]; E(s0 + j * beat / 2 + swing(j), (a, bus) => osc({ type: T.lead === 'chip' ? 'square' : 'triangle', f: mtof(note(d + k)), at: a, dur: beat * 0.45, g: T.lead === 'chip' ? 0.012 : 0.025, a: 0.004, lp: 2200, pan: (j % 2 ? 0.35 : -0.35), wet: 0.35, bus })); }
    // 低音
    for (let j = 0; j < 4; j++) {
      const s = s0 + j * beat;
      if (T.bass === 'hold') { if (j === 0) E(s, (a, bus) => osc({ f: mtof(note(d) - 24), at: a, dur: bar * 0.95, g: 0.1, a: 0.04, curve: 'lin', wet: 0.08, bus })); continue; }
      if (T.bass === 'bossa') { [[0, 0], [1.5, 4], [2, 4], [3.5, 0]].forEach(([x, k]) => { if (Math.floor(x) === j) E(s0 + x * beat, (a, bus) => osc({ type: 'triangle', f: mtof(note(d + k) - 24), at: a, dur: beat * 0.7, g: 0.12, a: 0.006, lp: 700, wet: 0.08, bus })); }); continue; }
      const k = T.bass === 'walk' ? [0, 2, 4, 5][j] : 0, oct = T.bass === 'pulse' && j % 2 ? -12 : -24;
      E(s, (a, bus) => osc({ type: 'triangle', f: mtof(note(d + k) + oct), at: a, dur: beat * 0.8, g: 0.11, a: 0.008, lp: 650, wet: 0.08, bus }));
    }
    // 鼓（很輕）
    for (let i = 0; i < 16; i++) {
      const s = s0 + i * step + (i % 4 === 2 ? swing(1) : 0);
      if (G.k[i] === 'X') E(s, (a, bus) => kick(a, 0.2, bus));
      if (G.s[i] === 'X') E(s, (a, bus) => G.rim ? osc({ type: 'triangle', f: 1700, at: a, dur: 0.04, g: 0.05, wet: 0.2, bus }) : snare(a, 0.06, bus));
      else if (G.s[i] === 'x') E(s, (a, bus) => snare(a, 0.025, bus));
      if (G.h[i] === 'X') E(s, (a, bus) => hat(a, i % 2 ? 0.014 : 0.022, false, bus));
    }
    // 旋律
    const m = mel[Math.floor(b / 2)];
    for (let i = 0; i < 8; i++) {
      const rel = m[(b % 2) * 8 + i]; if (rel == null) continue;
      const nextRest = m[(b % 2) * 8 + i + 1] === null, len = beat / 2 * (nextRest ? 1.8 : 0.95);
      const f = mtof(note(d + rel) + 12), s = s0 + i * beat / 2 + swing(i), pan = ((i + b) % 3 - 1) * 0.3;
      if (T.lead === 'marimba') E(s, (a, bus) => marimba(f, a, 0.07, pan, bus));
      else if (T.lead === 'ep') E(s, (a, bus) => ep(f, a, 0.05, len * 1.4, pan, bus));
      else if (T.lead === 'box') E(s, (a, bus) => bell(f * 2, a, 0.03, 1.1, pan, bus));
      else if (T.lead === 'flute') E(s, (a, bus) => flute(f, a, 0.045, len, pan, bus));
      else if (T.lead === 'chip') E(s, (a, bus) => osc({ type: 'square', f, at: a, dur: len * 0.8, g: 0.022, a: 0.003, lp: 3000, wet: 0.25, pan, bus }));
      else E(s, (a, bus) => pluck(f, a, 0.07, 0.5, pan, bus));
    }
    // 每兩小節頭一個小亮點
    if (b % 2 === 0 && b) E(s0, (a, bus) => bell(mtof(note(d + 7) + 24), a, 0.012, 1.4, 0.5, bus));
  }
  ev.sort((x, y) => x.s - y.s);
  return { ev, L };
}
function seededRnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const BGM_GAIN = 0.6;   // 每首再乘上自己的 g（離線量過音量後調成差不多大聲）
let curBgm = null;
export function stopBgm(fade = 0.8) {
  if (!curBgm || !ac) { curBgm = null; return; }
  const m = curBgm; curBgm = null;
  clearInterval(m.timer);
  try { m.gain.gain.cancelScheduledValues(ac.currentTime); m.gain.gain.setValueAtTime(m.gain.gain.value, ac.currentTime); m.gain.gain.linearRampToValueAtTime(0, ac.currentTime + fade); } catch { /* 略過 */ }
  setTimeout(() => { try { m.gain.disconnect(); m.revIn.disconnect(); } catch { /* 略過 */ } }, fade * 1000 + 2500);
}
export const bgmPlaying = () => curBgm ? curBgm.track : -1;
/* 播第 track 首（循環到 stopBgm 為止）；同一首已在播就不重來 */
export function bgm(track) {
  if (!ac || !vol) return;
  track = ((track | 0) % BGM_N + BGM_N) % BGM_N;
  if (curBgm && curBgm.track === track) return;
  stopBgm(0.6);
  const { ev, L } = composeLoop(BGM[track]);
  const gain = ac.createGain(); gain.connect(master.mus);
  const revIn = ac.createGain(); revIn.connect(rev.mus);
  const bus = { dry: gain, rev: revIn };
  const t0 = ac.currentTime + 0.15;
  gain.gain.setValueAtTime(0, ac.currentTime); gain.gain.linearRampToValueAtTime(BGM_GAIN * (BGM[track].g || 1), t0 + 1.5);
  const m = curBgm = { gain, revIn, timer: 0, track };
  let i = 0, loop = 0;
  const pump = () => {
    if (curBgm !== m) return;
    const now = ac.currentTime;
    for (let guard = 0; guard < 400; guard++) {
      const e = ev[i], at = t0 + loop * L + e.s;
      if (at >= now + LOOK) break;
      if (at >= now - 0.03) { try { e.fn(Math.max(0, at - now), bus, 0); } catch (err) { console.warn('答題配樂失敗', err); } }
      if (++i >= ev.length) { i = 0; loop++; }
    }
  };
  pump();
  m.timer = setInterval(pump, 250);
}
/* 開發檢查用：離線算出答題配樂（循環兩次），回傳峰值與平均音量 */
export async function renderBgmStats(track) {
  const keep = [ac, master, comp, dry, rev, noiseBuf];
  const { ev, L } = composeLoop(BGM[track]);
  const sr = 22050, oc = new OfflineAudioContext(2, Math.ceil(sr * (L * 2 + 2)), sr);
  try {
    ac = oc; buildChain();
    const gain = ac.createGain(); gain.gain.value = BGM_GAIN * (BGM[track].g || 1); gain.connect(master);
    const revIn = ac.createGain(); revIn.connect(rev);
    const bus = { dry: gain, rev: revIn };
    for (let loop = 0; loop < 2; loop++) ev.forEach(e => e.fn(loop * L + e.s, bus, 0));
    const buf = await oc.startRendering(), d = buf.getChannelData(0);
    let peak = 0, sum = 0;
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += d[i] * d[i]; }
    return { name: BGM[track].name, loopSec: +L.toFixed(1), events: ev.length, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(3) };
  } finally { [ac, master, comp, dry, rev, noiseBuf] = keep; }
}
/* 開發檢查用：每個取樣分 8 段的音量（檢查有沒有無聲、爆音） */
export const bakedStats = () => Object.fromEntries([...BK].map(([n, b]) => { const d = b.getChannelData(0), w = Math.floor(d.length / 8); return [n, Array.from({ length: 8 }, (_, i) => { let s = 0; for (let j = i * w; j < (i + 1) * w; j++) s += d[j] * d[j]; return +Math.sqrt(s / w).toFixed(2); }).join(' ')]; }));
/* 開發檢查用：離線播一次音效（real＝真實版或合成版），回傳峰值 dB、最響 50 毫秒的 RMS dB、那一刻的秒數；lv＝1 時不套音量修正 */
export async function measure(name, real, args = [], sec = 3) {
  await bakeAll(); await loadReal(); const keep = [ac, master, comp, dry, rev, noiseBuf, realOn], sr = 44100, oc = new OfflineAudioContext(2, sr * sec, sr); let job;
  try { ac = oc; buildChain(); realOn = real; sfx(name, ...args); job = oc.startRendering(); } finally { [ac, master, comp, dry, rev, noiseBuf, realOn] = keep; }
  const b = await job, L = b.getChannelData(0), R = b.getChannelData(1), w = 2205; let pk = 0, best = 0, at = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); for (let q = 0; q + w < L.length; q += 441) { let s = 0; for (let j = q; j < q + w; j++) s += L[j] * L[j] + R[j] * R[j]; if (s > best) { best = s; at = q / sr; } }
  return [20 * Math.log10(pk + 1e-9), 10 * Math.log10(best / w / 2 + 1e-12), at].map(x => +x.toFixed(2));
}
/* 開發檢查用：把一整支演出的音效依時間離線混出來，回傳峰值、超過 0.99 的取樣數、每秒 RMS（dB） */
export async function renderCues(cues, dur, real = true) {
  await bakeAll(); await loadReal(); const keep = [ac, master, comp, dry, rev, noiseBuf, realOn], put = () => { [ac, master, comp, dry, rev, noiseBuf, realOn] = keep; }, sr = 32000, oc = new OfflineAudioContext(2, Math.ceil(sr * dur), sr), G = new Map(); let mine;
  try { ac = oc; buildChain(); mine = [ac, master, comp, dry, rev, noiseBuf, real]; } finally { put(); }
  for (const c of cues) { const t = Math.floor(Math.max(0.004, c[0]) * sr / 128) * 128 / sr; if (t < dur) (G.get(t) || G.set(t, []).get(t)).push(c); }
  for (const [t, L] of G) oc.suspend(t).then(() => { const now = [ac, master, comp, dry, rev, noiseBuf, realOn]; [ac, master, comp, dry, rev, noiseBuf, realOn] = mine; try { for (const c of L) c[1] === 'step' ? sfx(c[2], ...c.slice(3)) : sfx(c[1], ...c.slice(2)); } finally { [ac, master, comp, dry, rev, noiseBuf, realOn] = now; } oc.resume(); });
  const b = await oc.startRendering(), d = b.getChannelData(0), out = []; let pk = 0, clip = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); pk = Math.max(pk, v); if (v > 0.99) clip++; } for (let q = 0; q + sr <= d.length; q += sr) { let e = 0; for (let j = q; j < q + sr; j++) e += d[j] * d[j]; out.push(Math.round(10 * Math.log10(e / sr + 1e-9))); }
  return { pk: +pk.toFixed(2), clip, rms: out };
}
/* 開發檢查用：離線播一次某個音效，回傳峰值與每 0.25 秒音量 */
export async function renderSfxStats(name, sec = 3) {
  await bakeAll(); const keep = [ac, master, comp, dry, rev, noiseBuf], sr = 44100, oc = new OfflineAudioContext(2, sr * sec, sr); let job;
  try { ac = oc; buildChain(); SFX[name](); job = oc.startRendering(); } finally { [ac, master, comp, dry, rev, noiseBuf] = keep; }
  const d = (await job).getChannelData(0), w = sr / 4, out = []; let pk = 0; for (let i = 0; i * w < d.length; i++) { let s = 0; for (let j = i * w; j < (i + 1) * w; j++) { s += d[j] * d[j]; pk = Math.max(pk, Math.abs(d[j])); } out.push(+Math.sqrt(s / w).toFixed(2)); }
  return pk.toFixed(2) + ' | ' + out.join(' ');
}
