/* 賓果連線 — 程式合成的音效與配樂（不需要音檔）。瀏覽器規定要先點一下畫面才能出聲：unlockAudio() 掛在 pointerup。
   音訊鏈：每個聲音 → 立體聲定位 → 乾聲＋殘響（程式產生的空間脈衝）→ 壓縮器 → 喇叭。
   sfx(名稱, ...參數)：一次性音效；music(情緒, 長度, 高潮時間[], 從第幾秒開始)：開獎動畫的配樂（和開獎時間點對齊）。 */
let ac = null, master = null, comp = null, dry = null, rev = null, vol = 0.6, noiseBuf = null;

export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = vol;
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
    master.connect(comp); comp.connect(ac.destination);
    dry = ac.createGain(); dry.connect(master);
    // 殘響：雙聲道指數衰減雜訊，前段加幾個早期反射，聽起來像大廳
    const conv = ac.createConvolver(), len = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const x = i / len; lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = lp * Math.pow(1 - x, 3.2) * (x < 0.002 ? x / 0.002 : 1); }
      [0.013, 0.021, 0.034, 0.047].forEach((s, j) => { const p = Math.floor((s + ch * 0.004) * ac.sampleRate); d[p] += 0.5 / (j + 1); });
    }
    conv.buffer = ir;
    rev = ac.createGain(); rev.gain.value = 0.55; rev.connect(conv); conv.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export function setVolume(v) { vol = v; if (master) master.gain.value = v; if (!v) stopMusic(); }

/* ---------- 基本積木 ---------- */
// 輸出口：定位（-1 左～1 右）＋殘響量；bus 給配樂用（可整條關掉）
function outNode(pan = 0, wet = 0.18, bus = null) {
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
  const out = outNode(o.pan || 0, o.wet ?? 0.15, o.bus);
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

/* ---------- 音效表（舊名稱全部保留，聲音翻新） ---------- */
const SFX = {
  ding: () => { bell(1568, 0, 0.16, 1.4); bell(2093, 0.07, 0.1, 1.6); },
  reveal: () => { impact(0, 0.45); [523, 659, 784, 1046].forEach(f => brass(f, 0.01, 0.045, 0.7)); bell(2093, 0.05, 0.1, 1.8); },
  kachunk: () => { nz({ dur: 0.12, g: 0.5, f: 420, q: 2 }); osc({ type: 'square', f: 120, f1: 55, dur: 0.2, g: 0.18, at: 0.04, lp: 900 }); nz({ dur: 0.05, g: 0.3, f: 3200, q: 3, at: 0.1 }); },
  tick: () => { osc({ type: 'square', f: 1900, dur: 0.035, g: 0.05, lp: 4000, wet: 0.05 }); nz({ dur: 0.02, g: 0.08, f: 5000, q: 4, wet: 0 }); },
  spin: () => { for (let i = 0; i < 14; i++) nz({ dur: 0.03, g: 0.08, f: 2600 + (i % 4) * 300, q: 5, at: i * 0.06, pan: Math.sin(i) * 0.5, wet: 0.05 }); },
  drum: () => { for (let i = 0; i < 22; i++) snare(i * 0.045, 0.05 + i * 0.008); cym(1.0, 0.18, 1.5); },
  fanfare: () => { const ch = [[523, 659, 784], [587, 740, 880], [659, 831, 988], [784, 988, 1175, 1568]]; ch.forEach((c, i) => c.forEach(f => brass(f, i * 0.16, 0.05, i === 3 ? 1.3 : 0.2, (i - 1.5) * 0.2))); timp(98, 0.48, 0.35); cym(0.48, 0.2, 2.4); bell(2093, 0.5, 0.1, 2); },
  whoosh: () => nz({ dur: 0.6, g: 0.3, f: 300, f1: 2600, q: 0.9, pan: -0.8, pan1: 0.8, wet: 0.25 }),
  pop: () => { osc({ f: 280, f1: 1200, dur: 0.1, g: 0.32, glide: 0.06 }); nz({ dur: 0.03, g: 0.12, f: 4000, q: 2, wet: 0.05 }); },
  boing: () => { osc({ f: 180, f1: 560, dur: 0.14, g: 0.28 }); osc({ f: 560, f1: 160, dur: 0.42, g: 0.22, at: 0.13 }); },
  crash: () => { nz({ dur: 0.9, g: 0.6, f: 1400, f1: 180, type: 'lowpass', wet: 0.45 }); sub(0, 0.45, 80, 0.6); for (let i = 0; i < 6; i++) nz({ dur: 0.08, g: 0.2, f: 2000 + i * 500, q: 6, at: 0.05 + i * 0.05, pan: (i % 2 ? 0.5 : -0.5) }); },
  bonk: () => { osc({ type: 'triangle', f: 760, f1: 280, dur: 0.16, g: 0.32 }); nz({ dur: 0.05, g: 0.3, f: 2600, q: 2 }); bell(1400, 0.02, 0.05, 0.6); },
  huff: () => { nz({ dur: 0.4, g: 0.35, f: 700, f1: 240, q: 1.4, pan: -0.3, pan1: 0.3 }); osc({ type: 'sawtooth', f: 90, f1: 70, dur: 0.35, g: 0.06, lp: 400 }); },
  scrape: () => { for (let i = 0; i < 3; i++) nz({ dur: 0.14, g: 0.28, f: 1600, type: 'highpass', at: i * 0.13, q: 0.7 }); },
  stomp: () => { sub(0, 0.55, 95, 0.5); nz({ dur: 0.18, g: 0.35, f: 400, type: 'lowpass', wet: 0.3 }); },
  ole: () => { brass(392, 0, 0.06, 0.3); brass(523, 0.22, 0.06, 0.55); SFX.cheer(); },
  cluck: () => { [0, 0.12, 0.22].forEach((a, i) => osc({ type: 'square', f: 640 + i * 60, f1: 460, dur: 0.07, g: 0.13, at: a, lp: 2400 })); },
  strain: () => osc({ type: 'sawtooth', f: 260, f1: 900, dur: 0.9, g: 0.08, lp: 1800 }),
  plop: () => { osc({ f: 950, f1: 180, dur: 0.14, g: 0.32 }); nz({ dur: 0.06, g: 0.14, f: 3000 }); },
  coins: () => { for (let i = 0; i < 16; i++) bell(2200 + ((i * 7) % 5) * 260, i * 0.055, 0.045, 0.5, ((i * 3) % 7) / 3.5 - 1); },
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
  boom: () => { sub(0, 0.6, 120, 1.6); nz({ dur: 1.6, g: 0.5, f: 900, f1: 90, type: 'lowpass', wet: 0.6 }); },
  splash: () => { nz({ dur: 0.8, g: 0.5, f: 1600, f1: 400, q: 0.5, wet: 0.4 }); sub(0, 0.3, 120, 0.3); for (let i = 0; i < 10; i++) osc({ f: 600 + ((i * 37) % 9) * 120, f1: 1400, dur: 0.06, g: 0.05, at: 0.1 + i * 0.05, pan: ((i * 5) % 7) / 3.5 - 1, wet: 0.4 }); },
  meow: () => { osc({ type: 'sawtooth', f: 520, f1: 860, dur: 0.2, g: 0.07, lp: 2200, wet: 0.25 }); osc({ type: 'sawtooth', f: 860, f1: 430, dur: 0.38, g: 0.07, at: 0.18, lp: 1800, wet: 0.25 }); },
  laser: () => { osc({ type: 'square', f: 1900, f1: 180, dur: 0.4, g: 0.07, lp: 3000, wet: 0.35 }); osc({ f: 2400, f1: 300, dur: 0.4, g: 0.08, wet: 0.35 }); },
  slash: () => { nz({ dur: 0.22, g: 0.45, f: 7000, f1: 2500, q: 0.8, pan: -0.7, pan1: 0.7, wet: 0.35 }); osc({ f: 3200, f1: 1400, dur: 0.18, g: 0.06, wet: 0.4 }); bell(2600, 0.04, 0.05, 1.2); },
  scratch: () => { for (let i = 0; i < 6; i++) nz({ dur: 0.08, g: 0.24, f: 4200, type: 'highpass', at: i * 0.085, q: 0.8, pan: (i % 2 ? 0.3 : -0.3) }); },
  rocket: () => { nz({ dur: 2.6, g: 0.45, f: 180, f1: 1100, type: 'lowpass', a: 0.3, wet: 0.4 }); sub(0, 0.4, 60, 2.4); nz({ dur: 2.4, g: 0.15, f: 3000, type: 'highpass', a: 0.4, wet: 0.3 }); },
  beep: () => { osc({ f: 1200, dur: 0.14, g: 0.16 }); osc({ f: 2400, dur: 0.08, g: 0.04 }); },
  shatter: () => { for (let i = 0; i < 12; i++) bell(2200 + ((i * 7) % 9) * 300, i * 0.025, 0.05, 0.5, ((i * 5) % 9) / 4.5 - 1); nz({ dur: 0.35, g: 0.4, f: 5000, type: 'highpass', wet: 0.35 }); },
  sparkle: () => { for (let i = 0; i < 8; i++) bell(1800 + i * 240, i * 0.05, 0.05, 0.9, (i - 3.5) / 4); },
  whistle: () => osc({ f: 600, f1: 1900, dur: 0.9, g: 0.08, wet: 0.35 }),
  clap: () => { for (let i = 0; i < 14; i++) nz({ dur: 0.05, g: 0.2, f: 1300 + (i % 4) * 300, q: 1, at: i * 0.07 + ((i * 13) % 5) * 0.012, pan: ((i * 7) % 9) / 4.5 - 1, wet: 0.35 }); },
  splat: () => { nz({ dur: 0.22, g: 0.55, f: 700, type: 'lowpass', wet: 0.3 }); osc({ f: 190, f1: 60, dur: 0.18, g: 0.3 }); },
  /* 3D 版開獎動畫新增 */
  hit: () => impact(0, 0.5),
  bighit: () => { impact(0, 0.7); timp(73, 0.02, 0.4); },
  riser: (d = 1.2) => riser(0, d, 0.16),
  swish: () => nz({ dur: 0.3, g: 0.3, f: 800, f1: 4000, q: 1, pan: 0.6, pan1: -0.6, wet: 0.2 }),
  shimmer: () => { for (let i = 0; i < 10; i++) bell(mtof(84 + [0, 4, 7, 11, 12, 16, 19, 23, 24, 28][i]), i * 0.045, 0.035, 1.4, (i - 4.5) / 5); },
  stinger: () => { [60, 64, 67, 72, 76].forEach(m => brass(mtof(m), 0, 0.045, 1.6)); timp(65, 0, 0.45); cym(0, 0.22, 3); bell(mtof(96), 0.05, 0.08, 2.5); },
  cheer: () => { for (let i = 0; i < 5; i++) nz({ dur: 1.6, g: 0.07, f: 900 + i * 260, q: 2.5, at: i * 0.05, a: 0.2, pan: (i - 2) / 2, wet: 0.5 }); SFX.clap(); },
  rumble: () => { nz({ dur: 1.8, g: 0.35, f: 160, type: 'lowpass', a: 0.3, wet: 0.4 }); sub(0, 0.3, 50, 1.8); },
  gong: () => { [1, 1.48, 2.1, 2.92, 3.6].forEach((m, i) => osc({ f: 110 * m, f1: 108 * m, dur: 3.2 / (1 + i * 0.3), g: 0.12 / (1 + i * 0.5), a: 0.01, wet: 0.5 })); sub(0, 0.25, 60, 1); },
  engine: () => { osc({ type: 'sawtooth', f: 70, f1: 140, dur: 1.6, g: 0.08, lp: 500, wet: 0.2 }); nz({ dur: 1.6, g: 0.12, f: 400, f1: 900, type: 'lowpass', wet: 0.25 }); },
  beam: () => { osc({ f: 220, f1: 330, dur: 2.2, g: 0.08, a: 0.3, wet: 0.5 }); osc({ f: 223, f1: 333, dur: 2.2, g: 0.08, a: 0.3, wet: 0.5 }); osc({ type: 'triangle', f: 880, f1: 1320, dur: 2.2, g: 0.03, a: 0.5, wet: 0.6 }); },
  moo: () => { osc({ type: 'sawtooth', f: 150, f1: 120, dur: 0.9, g: 0.12, a: 0.1, lp: 700, wet: 0.3 }); osc({ type: 'sawtooth', f: 152, f1: 190, glide: 0.9, dur: 0.9, g: 0.06, at: 0.6, lp: 900, wet: 0.3 }); },
  rawr: () => { osc({ type: 'sawtooth', f: 180, f1: 90, dur: 0.8, g: 0.14, lp: 900, wet: 0.35 }); nz({ dur: 0.8, g: 0.3, f: 500, q: 1.5, wet: 0.35 }); sub(0.05, 0.3, 70, 0.8); },
  chirp: () => { osc({ f: 1400, f1: 2400, dur: 0.08, g: 0.1 }); osc({ f: 1600, f1: 2800, dur: 0.1, g: 0.1, at: 0.12 }); },
  wood: () => { osc({ type: 'triangle', f: 420, f1: 300, dur: 0.12, g: 0.3 }); nz({ dur: 0.06, g: 0.25, f: 1200, q: 3 }); },
  clank: () => { bell(620, 0, 0.12, 0.8); bell(950, 0.01, 0.08, 0.6); nz({ dur: 0.05, g: 0.3, f: 3000, q: 2 }); },
  servo: () => { osc({ type: 'square', f: 180, f1: 260, dur: 0.7, g: 0.04, lp: 900, wet: 0.1 }); osc({ type: 'sawtooth', f: 90, f1: 130, dur: 0.7, g: 0.04, lp: 600 }); },
  ink: () => { nz({ dur: 0.6, g: 0.35, f: 500, f1: 200, type: 'lowpass', wet: 0.5 }); for (let i = 0; i < 6; i++) osc({ f: 300 + i * 80, f1: 800 + i * 90, dur: 0.08, g: 0.06, at: 0.1 + i * 0.08, wet: 0.5 }); },
  drumroll: () => { for (let i = 0; i < 30; i++) snare(i * 0.04, 0.03 + i * 0.004); },
  heart: () => { kick(0, 0.4); kick(0.18, 0.28); },
  magic: () => { SFX.shimmer(); osc({ f: 660, f1: 1320, dur: 0.6, g: 0.05, wet: 0.6 }); },
  water: () => { for (let i = 0; i < 8; i++) osc({ f: 500 + ((i * 41) % 7) * 140, f1: 1300 + i * 60, dur: 0.06, g: 0.07, at: i * 0.06, wet: 0.45, pan: ((i * 3) % 5) / 2.5 - 1 }); nz({ dur: 1, g: 0.2, f: 1200, q: 0.6, wet: 0.5 }); },
  flame: () => { nz({ dur: 1.2, g: 0.35, f: 300, f1: 1400, type: 'lowpass', a: 0.05, wet: 0.35 }); sub(0, 0.25, 90, 0.8); },
  flip: () => nz({ dur: 0.12, g: 0.25, f: 1500, f1: 3500, q: 1.2 }),
  zap: () => { osc({ type: 'sawtooth', f: 900, f1: 90, dur: 0.25, g: 0.08, lp: 3000 }); nz({ dur: 0.2, g: 0.2, f: 5000, type: 'highpass' }); }
};
export function sfx(name, ...args) {
  if (!ac || !vol || !SFX[name]) return;
  try { SFX[name](...args); } catch (e) { console.warn('音效失敗', name, e); }
}

/* ---------- 配樂：依情緒產生節奏、和弦、琶音；每次開獎前加張力上升音，開出時重擊，最後號角收尾 ---------- */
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
let curMusic = null;
export function stopMusic() {
  if (!curMusic || !ac) return;
  const m = curMusic; curMusic = null;
  try { m.gain.gain.cancelScheduledValues(ac.currentTime); m.gain.gain.setTargetAtTime(0, ac.currentTime, 0.12); } catch { /* 略過 */ }
  setTimeout(() => { try { m.gain.disconnect(); m.revIn.disconnect(); } catch { /* 略過 */ } }, 800);
}
/* mood：情緒；dur：動畫秒數；hits：開出號碼的秒數；offset：現在已經播到第幾秒（中途加入時跳過已過去的部分；負數＝還沒開始） */
export function music(mood, dur, hits = [], offset = 0) {
  if (!ac || !vol) return;
  stopMusic();
  const M = MOODS[mood] || MOODS.epic;
  const gain = ac.createGain(); gain.gain.value = 0.55; gain.connect(master);
  const revIn = ac.createGain(); revIn.gain.value = 1; revIn.connect(rev);
  const bus = { dry: gain, rev: revIn };
  curMusic = { gain, revIn };
  const beat = 60 / M.bpm, endT = dur + 1.6, last = hits.length ? hits[hits.length - 1] : dur - 2;
  const at = s => s - offset;                      // 曲中秒數 → 從現在起算的秒數
  const ok = s => s - offset >= -0.01;             // 已經過去的不排
  const note = deg => { const n = M.scale.length, o = Math.floor(deg / n); return M.root + M.scale[((deg % n) + n) % n] + 12 * o; };
  const chordAt = s => M.prog[Math.floor(s / (beat * 4)) % M.prog.length];
  const intensity = s => Math.min(1, 0.35 + 0.65 * (s / Math.max(1, last)));
  // 墊底和弦：每小節一組，濾波器隨張力打開
  for (let s = 0; s < last + 0.4; s += beat * 4) {
    if (!ok(s + beat * 4)) continue;
    const d = chordAt(s), len = Math.min(beat * 4, last + 0.4 - s) + 0.3;
    [0, 2, 4].forEach((k, i) => {
      const f = mtof(note(d + k) - 12);
      [-7, 7].forEach(det => osc({ type: 'sawtooth', f, det, at: Math.max(0, at(s)), dur: len, g: 0.022, a: 0.25, lp: 400 + M.bright * 0.3 * intensity(s), lp1: 300 + M.bright * 0.5 * intensity(s), curve: 'lin', pan: (i - 1) * 0.4, wet: 0.5, bus }));
    });
    osc({ f: mtof(note(d) - 24), at: Math.max(0, at(s)), dur: len, g: 0.09, a: 0.05, curve: 'lin', wet: 0.1, bus });
  }
  // 節奏：前奏後開始，越接近開獎越密
  for (let b = 0, s = 0; s < last + 0.2; b++, s = b * beat) {
    if (!ok(s)) continue;
    const I = intensity(s), a = at(s);
    if (s >= beat * 2) { kick(a, 0.3 + 0.2 * I, bus); if (b % 2) snare(a, 0.08 + 0.1 * I, bus); }
    if (s >= beat * 4) { hat(a + beat / 2, 0.03 + 0.03 * I, false, bus); if (I > 0.6) { hat(a + beat / 4, 0.02, false, bus); hat(a + beat * 3 / 4, 0.02, false, bus); } }
    // 旋律／琶音
    const d = chordAt(s), steps = M.lead === 'arp' ? 4 : 2;
    for (let j = 0; j < steps; j++) {
      const st = s + j * beat / steps; if (st > last || !ok(st)) continue;
      const deg = d + [0, 2, 4, 7][(b * steps + j) % 4], f = mtof(note(deg) + 12), pan = ((b + j) % 3 - 1) * 0.5;
      if (M.lead === 'marimba') marimba(f, at(st), 0.05 + 0.04 * I, pan, bus);
      else if (M.lead === 'brass') { if (j === 0 && b % 2 === 0) brass(f, at(st), 0.02 + 0.015 * I, beat * 0.9, pan, bus); else pluck(f, at(st), 0.03, 0.25, pan, bus); }
      else if (M.lead === 'arp') osc({ type: 'square', f, at: at(st), dur: beat / steps * 0.9, g: 0.018 + 0.012 * I, a: 0.003, lp: 1800, wet: 0.45, pan, bus });
      else pluck(f, at(st), 0.05 + 0.03 * I, 0.6, pan, bus);
    }
  }
  // 每次開獎：上升音＋鼓點加花 → 重擊＋和弦
  hits.forEach((h, i) => {
    if (ok(h - 1.1)) riser(at(h - 1.1), 1.1, 0.07 + 0.02 * i, bus);
    for (let j = 0; j < 6; j++) { const s = h - 0.36 + j * 0.06; if (ok(s)) snare(at(s), 0.05 + j * 0.02, bus); }
    if (ok(h)) { impact(at(h), 0.32 + 0.05 * i, bus); [0, 2, 4, 7].forEach(k => brass(mtof(note(chordAt(h) + k)), at(h), 0.022, 0.7, 0, bus)); }
  });
  // 收尾：大調號角＋定音鼓滾奏＋鈸
  const fin = last + 0.55;
  if (ok(fin)) {
    for (let j = 0; j < 10; j++) { const s = fin - 0.5 + j * 0.05; if (ok(s)) timp(mtof(M.root - 12), at(s), 0.08 + j * 0.02, bus); }
    [0, 4, 7, 12, 16].forEach(k => brass(mtof(M.root + k), at(fin), 0.035, 1.8, 0, bus));
    cym(at(fin), 0.16, 3, bus); timp(mtof(M.root - 12), at(fin), 0.4, bus);
    for (let j = 0; j < 6; j++) bell(mtof(M.root + 24 + [0, 4, 7, 12, 16, 19][j]), at(fin + 0.1 + j * 0.07), 0.04, 1.6, (j - 2.5) / 3, bus);
  }
  gain.gain.setValueAtTime(0.55, ac.currentTime + Math.max(0, at(endT - 1)));
  gain.gain.linearRampToValueAtTime(0, ac.currentTime + Math.max(0.01, at(endT)));
}
