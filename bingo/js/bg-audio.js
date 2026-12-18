/* 賓果連線 — 程式合成的音效（不需要音檔）。瀏覽器規定要先點一下畫面才能出聲：unlockAudio() 掛在 pointerup。 */
let ac = null, master = null, vol = 0.6, noiseBuf = null;

export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = vol;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export function setVolume(v) { vol = v; if (master) master.gain.value = v; }

function tone(type, f0, f1, dur, gain = 0.3, when = 0) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, gain = 0.3, f = 1200, q = 1, when = 0, type = 'bandpass', f1) {
  const t = ac.currentTime + when;
  const s = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true;
  flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
  if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(flt); flt.connect(g); g.connect(master);
  s.start(t); s.stop(t + dur + 0.05);
}

const SFX = {
  ding: () => { tone('sine', 1568, 1568, 0.5, 0.28); tone('sine', 2093, 2093, 0.7, 0.18, 0.06); },
  reveal: () => { tone('triangle', 880, 1760, 0.18, 0.25); tone('sine', 1318, 1318, 0.45, 0.2, 0.12); },
  kachunk: () => { noise(0.12, 0.5, 400, 2); tone('square', 120, 60, 0.18, 0.25, 0.05); },
  tick: () => tone('square', 1800, 1800, 0.03, 0.06),
  spin: () => { for (let i = 0; i < 10; i++) tone('square', 1400 + i * 30, 1400, 0.025, 0.05, i * 0.07); },
  drum: () => { for (let i = 0; i < 18; i++) noise(0.07, 0.08 + i * 0.012, 220, 1, i * 0.055, 'lowpass'); },
  fanfare: () => { [523, 659, 784, 1046].forEach((f, i) => tone('sawtooth', f, f, i === 3 ? 0.7 : 0.16, 0.12, i * 0.13)); },
  whoosh: () => noise(0.6, 0.25, 300, 0.8, 0, 'bandpass', 2400),
  pop: () => tone('sine', 300, 1200, 0.09, 0.35),
  boing: () => { tone('sine', 200, 520, 0.12, 0.3); tone('sine', 520, 180, 0.35, 0.25, 0.12); },
  crash: () => { noise(0.7, 0.6, 900, 0.6, 0, 'lowpass', 200); tone('square', 90, 40, 0.4, 0.3); },
  bonk: () => { tone('triangle', 700, 300, 0.12, 0.35); noise(0.05, 0.3, 2500, 2); },
  huff: () => noise(0.35, 0.3, 600, 1.2, 0, 'bandpass', 250),
  scrape: () => noise(0.25, 0.35, 1800, 0.7, 0, 'highpass'),
  stomp: () => { tone('sine', 110, 45, 0.25, 0.45); noise(0.12, 0.25, 300, 1, 0, 'lowpass'); },
  ole: () => { tone('sawtooth', 392, 523, 0.25, 0.12); tone('sawtooth', 523, 659, 0.4, 0.12, 0.22); },
  cluck: () => { tone('square', 620, 480, 0.07, 0.15); tone('square', 700, 520, 0.08, 0.15, 0.11); },
  strain: () => tone('sawtooth', 300, 900, 0.9, 0.09),
  plop: () => { tone('sine', 900, 200, 0.12, 0.35); noise(0.06, 0.15, 3000, 1); },
  coins: () => { for (let i = 0; i < 8; i++) tone('triangle', 2000 + (i % 3) * 400, 2600, 0.08, 0.1, i * 0.07); },
  bubble: () => tone('sine', 400, 900, 0.08, 0.15),
  roll: () => { for (let i = 0; i < 6; i++) tone('triangle', 300 - i * 20, 260 - i * 20, 0.05, 0.12, i * 0.06); },
  mark: () => { tone('triangle', 1046, 1046, 0.12, 0.2); tone('triangle', 1318, 1318, 0.2, 0.18, 0.08); },
  line: () => { [659, 784, 988, 1318].forEach((f, i) => tone('square', f, f, 0.14, 0.09, i * 0.09)); },
  bingo: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone('sawtooth', f, f, 0.2, 0.12, i * 0.11)); },
  wish: () => tone('sine', 880, 1320, 0.08, 0.15),
  go: () => { tone('square', 660, 660, 0.12, 0.15); tone('square', 990, 990, 0.3, 0.15, 0.14); },
  count: () => tone('sine', 880, 880, 0.1, 0.2),
  /* 第三階段動畫用 */
  rattle: () => { for (let i = 0; i < 9; i++) noise(0.04, 0.18, 2200 + (i % 3) * 500, 3, i * 0.06); },
  crank: () => { for (let i = 0; i < 4; i++) { noise(0.05, 0.3, 900, 4, i * 0.12); tone('square', 220, 160, 0.05, 0.08, i * 0.12); } },
  crack: () => { noise(0.08, 0.45, 3500, 1.5); noise(0.05, 0.3, 1800, 2, 0.06); },
  boom: () => { tone('sine', 140, 35, 0.8, 0.5); noise(1.1, 0.45, 600, 0.6, 0, 'lowpass', 120); },
  splash: () => { noise(0.6, 0.45, 1400, 0.5, 0, 'bandpass', 500); tone('sine', 300, 80, 0.2, 0.2); },
  meow: () => { tone('sawtooth', 520, 820, 0.18, 0.08); tone('sawtooth', 820, 420, 0.35, 0.08, 0.17); },
  laser: () => tone('square', 1800, 200, 0.35, 0.1),
  slash: () => { noise(0.18, 0.4, 5000, 0.6, 0, 'highpass'); tone('sine', 2600, 1200, 0.15, 0.08); },
  scratch: () => { for (let i = 0; i < 5; i++) noise(0.07, 0.25, 4000, 1, i * 0.09, 'highpass'); },
  rocket: () => noise(2.2, 0.4, 200, 0.5, 0, 'lowpass', 900),
  beep: () => tone('sine', 1200, 1200, 0.12, 0.18),
  shatter: () => { for (let i = 0; i < 7; i++) tone('triangle', 2400 + i * 350, 1800, 0.07, 0.09, i * 0.035); noise(0.25, 0.3, 4500, 1); },
  sparkle: () => { for (let i = 0; i < 6; i++) tone('sine', 1800 + i * 260, 2400 + i * 260, 0.08, 0.07, i * 0.05); },
  whistle: () => tone('sine', 600, 1800, 0.9, 0.08),
  clap: () => { for (let i = 0; i < 6; i++) noise(0.05, 0.3, 1500, 1, i * 0.11 + (i % 2) * 0.03); },
  splat: () => { noise(0.18, 0.5, 700, 0.7, 0, 'lowpass'); tone('sine', 180, 60, 0.15, 0.3); }
};
export function sfx(name) {
  if (!ac || !vol || !SFX[name]) return;
  try { SFX[name](); } catch (e) { console.warn('音效失敗', name, e); }
}
