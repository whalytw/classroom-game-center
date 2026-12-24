/* 礦車競速 — 礦車行進聲
   全部由程式合成，不用音檔：車輪滾動、每 12 公尺一次的軌縫「喀噠」、鋼軌共鳴、風聲、過彎的輪緣摩擦、噴射引擎、隧道回音。
   循環聲都先在背景算好一小段（頭尾接得起來），之後只調播放速度、音量和濾波器，平板負擔很小。
   車輪轉動的起伏和軌縫的間隔都跟著真正的里程走，所以快慢聽得出來。 */
import { audioKit } from './rr-audio.js?v=rr40';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const JOINT = 12;            // 軌縫間隔（公尺）
const AXLES = 1.15;                 // 前後輪相距（公尺）
const REF = 20;                     // 滾動聲錄製時的速度（公尺／秒）

/* ---------- 先算好的聲音素材 ---------- */
let bank = null, making = null;
const rnd = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* 二階共振器：把雜訊變成某個音高的金屬聲 */
function resonate(src, out, f, r, gain, sr) {
  const w = TAU * f / sr, a1 = 2 * r * Math.cos(w), a2 = -r * r, g = (1 - r) * gain * 2;
  let y1 = 0, y2 = 0;
  for (let i = 0; i < src.length; i++) { const y = src[i] * g + a1 * y1 + a2 * y2; y2 = y1; y1 = y; out[i] += y; }
}
/* 頭尾交疊成沒有接縫的循環，音量調到一致 */
function loopable(raw, keep, level) {
  const out = new Float32Array(keep), n = raw.length - keep;
  for (let i = 0; i < keep; i++) { const k = i < n ? Math.sin(i / n * Math.PI / 2) : 1; out[i] = raw[i] * k + (i < n ? raw[keep + i] * Math.cos(i / n * Math.PI / 2) : 0); }
  let e = 0; for (const v of out) e += v * v;
  const g = level / (Math.sqrt(e / keep) || 1);
  for (let i = 0; i < keep; i++) out[i] = clamp(out[i] * g, -1, 1);
  return out;
}
const RECIPES = {
  /* 車輪滾動：低沉的隆隆聲＋砂粒聲，跟著車輪轉一圈一圈起伏（播放速度＝車速，所以起伏也會變快） */
  roll(sr, R) {
    const turns = 30, keep = Math.round(turns * TAU * .346 / REF * sr), n = keep + (sr * .4 | 0), raw = new Float32Array(n);
    let low = 0, mid = 0, slow = 0;
    for (let i = 0; i < n; i++) {
      const w = R() * 2 - 1, turn = i / keep * turns * TAU;
      low += (w - low) * .03; mid += (w - mid) * .16; slow += (low - slow) * .012;   // low − slow：去掉平板喇叭放不出來的超低音
      raw[i] = (low - slow) * 4.2 * (1 + .42 * Math.sin(turn) + .2 * Math.sin(turn * 2 + 1)) + mid * .9 * (1 + .34 * Math.sin(turn * 2 + .6));
    }
    return loopable(raw, keep, .2);
  },
  /* 鋼軌共鳴：快的時候鐵軌「嗡——」地唱起來 */
  sing(sr, R) {
    const keep = sr * 2.6 | 0, n = keep + (sr * .4 | 0), src = new Float32Array(n), raw = new Float32Array(n);
    for (let i = 0; i < n; i++) src[i] = R() * 2 - 1;
    [[318, .9975, 1], [642, .9982, .8], [655, .9982, .6], [1110, .9985, .5], [1735, .9988, .26], [2480, .9988, .12]].forEach(([f, r, g]) => resonate(src, raw, f, r, g, sr));
    return loopable(raw, keep, .14);
  },
  /* 輪緣摩擦：過彎時尖銳、斷斷續續的吱吱聲 */
  squeal(sr, R) {
    const keep = sr * 2.2 | 0, n = keep + (sr * .3 | 0), src = new Float32Array(n), raw = new Float32Array(n);
    let grip = 0, aim = 0;
    for (let i = 0; i < n; i++) { if (i % 1400 === 0) aim = R() < .55 ? .2 + R() * .8 : .05; grip += (aim - grip) * .0016; src[i] = (R() * 2 - 1) * grip; }
    [[1960, .9992, 1], [2410, .9994, .8], [3230, .9993, .5], [4710, .999, .2]].forEach(([f, r, g]) => resonate(src, raw, f, r, g, sr));
    return loopable(raw, keep, .12);
  },
  /* 噴射引擎：渦輪高音＋噴流 */
  jet(sr, R) {
    const keep = sr * 2 | 0, n = keep + (sr * .3 | 0), raw = new Float32Array(n);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const w = R() * 2 - 1, t = i / sr;
      a += (w - a) * .1; b += (a - b) * .1;
      raw[i] = b * 3.4 + a * .5 + .05 * Math.sin(TAU * 1240 * t) + .035 * Math.sin(TAU * 1860 * t + Math.sin(TAU * 6 * t)) + .02 * Math.sin(TAU * 2790 * t);
    }
    return loopable(raw, keep, .2);
  }
};
/* 軌縫：車輪壓過接頭的「喀」：枕木的悶響＋鋼軌的脆響，四種隨機換著用 */
function clack(sr, R) {
  const n = sr * .22 | 0, out = new Float32Array(n), k = .94 + R() * .12;
  const parts = [[92 * k, 24, .7], [168 * k, 30, .6], [392 * k, 38, .62], [668 * k, 46, .44], [1190 * k, 60, .3], [2330 * k, 42, .15], [3610 * k, 60, .08]];
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr; let v = 0;
    for (const [f, d, g] of parts) v += Math.sin(TAU * f * t) * Math.exp(-t * d) * g;
    const w = R() * 2 - 1; lp += (w - lp) * .35;
    v += lp * Math.exp(-t * 160) * .9 + (w - lp) * Math.exp(-t * 420) * .5;
    out[i] = v * Math.min(1, t * 2400) * .55;
  }
  return out;
}
const pause = () => new Promise(r => setTimeout(r, 0));
async function makeBank(ctx) {
  const sr = 32000, R = rnd(20261224), b = {}, buffer = d => { const x = ctx.createBuffer(1, d.length, sr); x.copyToChannel(d, 0); return x; };
  for (const [name, make] of Object.entries(RECIPES)) { b[name] = buffer(make(sr, R)); await pause(); }   // 一次算一種，不卡畫面
  b.clack = Array.from({ length: 4 }, () => buffer(clack(sr, R)));
  const n = ctx.sampleRate * .9 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);   // 隧道回音：很多石壁反射，越來越悶
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((R() * 2 - 1) - lp) * (.6 - .5 * k); x[i] = lp * Math.pow(1 - k, 2.4) * (i < 260 ? .2 : 1); } }
  b.cave = ir;
  return b;
}

/* ---------- 一台礦車的聲音 ---------- */
export class CartSound {
  /* level：整體大小（平板 1；大螢幕特寫時小一點） */
  constructor(level = 1) { this.level = level; this.on = false; this.mix = null; this.joint = null; this.v = 0; }

  build(kit) {
    const { ctx, master } = kit, out = ctx.createGain(), tone = ctx.createBiquadFilter(), wet = ctx.createGain();
    out.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 16000; tone.Q.value = .4;
    out.connect(tone); tone.connect(master);
    const loop = (buf, extra) => {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf; s.loop = true; g.gain.value = 0;
      if (extra) { s.connect(extra); extra.connect(g); } else s.connect(g);
      g.connect(out); s.start(0, Math.random() * buf.duration);
      return { s, g, f: extra };
    };
    const filter = (type, f, q) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
    wet.gain.value = 0;
    this.mix = { ctx, out, tone, wet, cave: null,
      roll: loop(bank.roll), sing: loop(bank.sing), squeal: loop(bank.squeal), jet: loop(bank.jet, filter('lowpass', 1200, .6)), wind: loop(kit.noise(), filter('bandpass', 500, .7)) };
  }
  /* 隧道回音只在隧道裡才接上，平常不耗運算 */
  cave(k) {
    const m = this.mix, { ctx } = m;
    if (k > .02 && !m.cave) { m.cave = ctx.createConvolver(); m.cave.buffer = bank.cave; m.tone.connect(m.cave); m.cave.connect(m.wet); m.wet.connect(audioKit().master); }
    else if (k <= .02 && m.cave && m.wet.gain.value < .01) { m.tone.disconnect(m.cave); m.cave.disconnect(); m.wet.disconnect(); m.cave = null; }
    m.wet.gain.setTargetAtTime(k * .75, ctx.currentTime, .15);
  }

  /* s：{ on, speed(公里／時), distance(公尺), curve(橫向加速度), tunnel(0～1), bridge(0～1), tier, theme(異次元), air(0～1 騰空) } */
  update(dt, s) {
    const kit = audioKit();
    if (!kit?.live) { if (this.mix && this.on) this.mute(); return; }
    if (!bank) { making ??= makeBank(kit.ctx).then(b => { bank = b; }, e => console.warn('行進聲', e)); return; }
    if (!this.mix) this.build(kit);
    const m = this.mix, t = m.ctx.currentTime, set = (p, v, k = .08) => p.setTargetAtTime(v, t, k);
    const v = Math.max(0, s.speed || 0) / 3.6, go = s.on && v > .4;
    if (!go) { if (this.on) this.mute(); this.joint = null; return; }
    if (!this.on) { this.on = true; set(m.out.gain, this.level, .25); }
    this.v += (v - this.v) * Math.min(1, dt * 6);
    const x = clamp(this.v / 30, 0, 1.6), air = clamp(s.air || 0, 0, 1), ground = 1 - air;
    // 不同世界的音色：深海悶悶的、宇宙只剩車身傳來的聲音
    set(m.tone.frequency, s.theme === 'deepsea' ? 900 : s.theme === 'space' ? 2400 : 16000, .3);
    const soft = s.theme === 'space' ? .55 : 1, hollow = clamp(s.bridge || 0, 0, 1), cave = clamp(s.tunnel || 0, 0, 1);
    set(m.roll.s.playbackRate, clamp(this.v / REF, .25, 2.2)); set(m.roll.g.gain, (.05 + .3 * Math.sqrt(x)) * ground * soft * (1 + .5 * hollow + .35 * cave));
    set(m.sing.s.playbackRate, .72 + .42 * x + .1 * hollow); set(m.sing.g.gain, .3 * x * x * ground * soft * (1 + .8 * hollow));
    set(m.wind.f.frequency, 260 + 900 * x + 180 * Math.sin(t * .9) + 120 * Math.sin(t * 2.3)); set(m.wind.g.gain, s.theme === 'space' ? 0 : (.05 + .34 * x * x) * (1 + .55 * air) * (1 - .6 * cave));
    const grip = clamp((Math.abs(s.curve || 0) - 4.6) / 6, 0, 1);
    set(m.squeal.s.playbackRate, .86 + .16 * x); set(m.squeal.g.gain, .3 * grip * ground * (s.theme === 'space' ? 0 : 1), .12);
    const tier = s.tier || 0;
    set(m.jet.s.playbackRate, .7 + .13 * tier, .25); set(m.jet.f.frequency, 500 + 620 * tier, .25); set(m.jet.g.gain, tier ? .12 + .045 * tier : 0, tier ? .15 : .35);
    this.cave(cave);
    this.joints(s.distance || 0, t, x, ground * soft * (1 + .45 * hollow), s.theme);
  }
  /* 軌縫：先算好下一次壓過接頭的時間再排進去，不會因為畫面卡頓而亂掉 */
  joints(d, t, x, level, theme) {
    const next = Math.floor(d / JOINT) + 1;
    if (this.joint === null || Math.abs(next - this.joint) > 2) { this.joint = next; return; }
    const wait = (this.joint * JOINT - d) / Math.max(1, this.v);
    if (wait > .07) return;
    this.joint++;
    if (level < .1) return;
    const loud = (.34 + .4 * Math.min(1, x)) * level * (theme === 'candy' ? .7 : 1);
    this.hit(t + Math.max(0, wait), loud); this.hit(t + Math.max(0, wait) + AXLES / Math.max(4, this.v), loud * .74);
  }
  hit(t, gain) {
    const { ctx, out } = this.mix, s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = bank.clack[Math.floor(Math.random() * bank.clack.length)]; s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = gain;
    s.connect(g); g.connect(out); s.start(t); s.onended = () => { s.disconnect(); g.disconnect(); };
  }
  mute() { this.on = false; const { ctx, out } = this.mix; out.gain.setTargetAtTime(0, ctx.currentTime, .2); this.mix.wet.gain.setTargetAtTime(0, ctx.currentTime, .3); }
}
