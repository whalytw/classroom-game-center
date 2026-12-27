/* 滾球迷宮 — 背景音樂、頒獎典禮、短音效、球的聲音「原始檔」。遊戲不會載入這支程式，只播同資料夾算好的 MP3；全部由程式合成，沒有用錄音或第三方素材。
   重新輸出：先開 node .dev/tm-sound-save.mjs <條數>，再開 .dev/tm-sound.html?k=music&save=1（k 也可以是 roll、sfx、podium）。 */
import { Kit, SR, hz, CH as CH0, C3, C4, C5, C6 } from './source.js';
import { AT, SPRITE_LEN, PAD, BPM, musicLen, ROLL_LEN, ROLLS } from '../../js/tm-sfx.js';
const CH = { ...CH0, E: [4, 8, 11], A5: [9, 16, 21], E5: [4, 11, 16] }, rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- 樂器 ---------- */
const V = {
  marimba: (k, t, n, d, g = 1) => { k.wood(t, n, { g: .34 * g }); k.wood(t, n - 12, { g: .12 * g }); },
  box: (k, t, n, d, g = 1) => k.bell(t, n, { g: .15 * g, dur: 1.3, soft: 1 }),
  bells: (k, t, n, d, g = 1) => k.bell(t, n, { g: .15 * g, dur: .9 }),
  harp: (k, t, n, d, g = 1) => k.harp(t, n, { g: .4 * g, bright: .6 }),
  oud: (k, t, n, d, g = 1) => { k.harp(t, n - 12, { g: .42 * g, bright: .95, dur: 1 }); k.harp(t + .012, n, { g: .16 * g, bright: .9, dur: .8 }); },
  koto: (k, t, n, d, g = 1) => { k.harp(t, n, { g: .46 * g, bright: .95, dur: 2 }); if (d > .9) k.harp(t + .16, n, { g: .1 * g, bright: .9 }); },
  flute: (k, t, n, d, g = 1) => { const D = Math.max(.16, d * .94); k.tone(t, D + .08, [[0, hz(n) * .985], [.05, hz(n)]], { g: .15 * g, a: .045, r: .12, vib: 11, vf: 5.2, rev: .5 }); k.tone(t, D, hz(n + 12), { g: .028 * g, a: .05, r: .1, rev: .4 }); k.hiss(t, D * .8, hz(n) * 2, { q: 8, g: .045 * g, a: .02, r: .1, rev: .3 }); },
  synth: (k, t, n, d, g = 1) => { for (const [c, p] of [[-6, -.25], [6, .25]]) k.tone(t, Math.max(.14, d * .85), hz(n + c / 100), { type: 'sawtooth', g: .052 * g, a: .006, r: .1, lp: 3000, pan: p, rev: .35 }); k.tone(t, Math.max(.14, d * .8), hz(n - 12), { type: 'square', g: .03 * g, a: .006, r: .1, lp: 1400, rev: .2 }); },
  horn: (k, t, n, d, g = 1) => { k.brass(t, Math.max(.16, d * .9), n - 12, { g: .15 * g, bright: .75 }); },
  steel: (k, t, n, d, g = 1) => { const f = hz(n); [[1, 1, .9], [2, .5, .6], [3.01, .18, .35], [4.1, .08, .2]].forEach(([m, a, r]) => k.tone(t, r, f * m, { g: .17 * a * g, a: .003, r: r * .96, vib: m === 1 ? 6 : 0, vf: 6, rev: .4 })); }
};
/* 旋律記法：一小節 8 格；1～7 是中音、a～g 高音、q～w 低音（唱名順序），^ 是中音升 Sol，- 延長，. 休息 */
const SC = [0, 2, 4, 5, 7, 9, 11], note = c => c === '^' ? C5 + 8 : /[1-7]/.test(c) ? C5 + SC[c - 1] : /[a-g]/.test(c) ? C6 + SC[c.charCodeAt(0) - 97] : /[q-w]/.test(c) ? C4 + SC[c.charCodeAt(0) - 113] : null;
function notes(bars) { const s = bars.join(''), o = []; for (let i = 0; i < s.length; i++) { const n = note(s[i]); if (n == null) continue; let d = 1; while (s[i + d] === '-') d++; o.push([i, n, d]); } return o; }

/* ---------- 伴奏：t 小節開頭、B 小節長度、c 和弦、i 第幾小節 ---------- */
const root = c => C3 + CH[c][0] - (CH[c][0] > 6 ? 12 : 0), stab = (k, t, c, inst, g, up = 0) => CH[c].forEach((v, j) => V[inst](k, t + j * .008, C4 + v + up, .2, g));
const ACC = {
  /* 根音、和弦輪流的輕快伴奏 */
  oom: (k, t, B, c, i, o = {}) => { const q = B / 4; for (let b = 0; b < 4; b++) if (b % 2) stab(k, t + b * q, c, o.chord || 'harp', .3); else k.bass(t + b * q, q * .8, root(c) + (b ? (CH[c][0] > 6 ? 7 : -5) : 0), { g: .3 }); },
  arp: (k, t, B, c, i, o = {}) => { const n = CH[c]; k.bass(t, B * .9, root(c), { g: .2 }); [0, 1, 2, 3, 4, 3, 2, 1].forEach((j, b) => k.harp(t + b * B / 8, C4 - 12 * (o.low || 0) + n[j % 3] + (j > 2 ? 12 : 0), { g: .19, pan: Math.sin(b * .9) * .5, bright: .45 })); k.pad(t, B * .95, n.map(v => C4 + v - 12 * (v > 9 ? 1 : 0)), { g: o.pad || .026, lp: 1200, a: .3, r: .6 }); },
  drive: (k, t, B, c, i, o = {}) => { const n = CH[c], q = B / 8; for (let b = 0; b < 8; b++) k.bass(t + b * q, q * .7, root(c) - (o.low ?? 12) + (b % 2 ? 12 : 0), { g: .3 }); for (let b = 0; b < 16; b++) k.tone(t + b * B / 16, .1, hz(C4 + n[b % 3] + (b % 4 > 1 ? 12 : 0)), { type: 'square', g: .017, a: .003, r: .07, lp: 1900, pan: b % 2 ? .5 : -.5, rev: .35 }); k.pad(t, B * .95, n.map(v => C4 + v), { g: .02, lp: 1700, a: .1, r: .3 }); },
  pop: (k, t, B, c, i) => { const q = B / 8; [[0, 1.4], [3, .8], [4, 1.4], [6, 1]].forEach(([b, d]) => k.bass(t + b * q, d * q, root(c), { g: .3 })); [2, 3, 6].forEach(b => stab(k, t + b * q, c, 'harp', .24)); k.pad(t, B * .95, CH[c].map(v => C4 + v), { g: .018, lp: 1500, a: .1, r: .3 }); },
  drone: (k, t, B, c, i) => { const q = B / 8; k.bass(t, B * .45, root(c) - 12, { g: .3 }); k.bass(t + 5 * q, B * .2, root(c) - 12, { g: .2 }); [0, 3, 4, 6].forEach((b, j) => k.harp(t + b * q, C3 + CH[c][j % 2 ? 2 : 0], { g: .26, bright: .7, dur: 1 })); k.pad(t, B * .95, [root(c), root(c) + 7], { g: .026, lp: 700, a: .2, r: .4 }); },
  power: (k, t, B, c, i) => { const q = B / 8; for (let b = 0; b < 8; b++) k.bass(t + b * q, q * .8, root(c) - 12, { g: b % 4 ? .24 : .36 }); [0, 3, 6].forEach(b => { k.brass(t + b * q, q * .9, C3 + CH[c][0], { g: .07, bright: .8, pan: -.3 }); k.brass(t + b * q, q * .9, C3 + CH[c][2], { g: .06, bright: .8, pan: .3 }); }); },
  still: (k, t, B, c, i) => { k.bass(t, B * .8, root(c) - (root(c) > 50 ? 12 : 0), { g: .15 }); [[0, 0], [2, 1], [4, 2], [5, 1]].forEach(([b, j]) => k.harp(t + b * B / 8, C4 + CH[c][j] - 12, { g: .22, bright: .5, dur: 2, pan: b / 5 - .4 })); k.pad(t, B * .95, CH[c].map(v => C4 + v), { g: .017, lp: 1000, a: .6, r: .9 }); }
};
const DRUM = {
  none() {}, soft: (k, t, B, i) => { for (let b = 0; b < 8; b++) k.hat(t + b * B / 8, b % 2 ? .035 : .02); if (i % 2 === 0) k.kick(t, .25); },
  folk: (k, t, B, i) => { const q = B / 8; k.kick(t, .4); k.kick(t + 4 * q, .32); for (const b of [2, 6]) k.wood(t + b * q, 79, { g: .1, pan: .4 }); for (let b = 0; b < 8; b++) k.hiss(t + b * q, .04, 6200, { q: 1.2, g: b % 2 ? .05 : .03, a: .006, r: .03, pan: -.4 }); },
  beat: (k, t, B, i) => { const q = B / 8; [0, 4].forEach(b => k.kick(t + b * q, .5)); if (i % 2) k.kick(t + 7 * q, .3); [2, 6].forEach(b => k.clap(t + b * q, .16)); for (let b = 0; b < 8; b++) k.hat(t + b * q, b % 2 ? .06 : .035); },
  four: (k, t, B, i) => { const q = B / 8; for (let b = 0; b < 4; b++) { k.kick(t + b * 2 * q, .5); k.hat(t + (b * 2 + 1) * q, .07); } [2, 6].forEach(b => k.snare(t + b * q, .11)); if (i % 4 === 3) [13, 14, 15].forEach(b => k.tom(t + b * B / 16, 50 - b % 3 * 3, .22)); },
  doum: (k, t, B, i) => { const q = B / 8, D = b => k.tom(t + b * q, 43, .4), T = (b, g) => { k.hiss(t + b * q, .05, 2600, { q: 1.4, g, a: .001, r: .045, pan: .25 }); k.tone(t + b * q, .06, 420, { g: g * .5, a: .001, r: .05 }); }; D(0); T(1, .16); T(3, .2); D(4); T(6, .2); if (i % 2) { T(5, .1); T(7, .12); } k.hiss(t + 2 * q, .09, 7400, { type: 'highpass', g: .035, a: .004, r: .08, pan: -.4 }); },
  stomp: (k, t, B, i) => { const q = B / 8; [0, 3, 4].forEach(b => k.tom(t + b * q, 36, b === 3 ? .35 : .55)); [2, 6].forEach(b => { k.tom(t + b * q, 50, .25, { pan: .4 }); k.wood(t + b * q, 72, { g: .09, pan: -.4 }); }); for (let b = 1; b < 8; b += 2) k.hiss(t + b * q, .05, 5200, { q: 1, g: .06, a: .01, r: .035, pan: .3 }); },
  shaker: (k, t, B, i) => { const q = B / 16; for (let b = 0; b < 16; b++) k.hiss(t + b * q, .035, 6800, { q: 1.1, g: b % 4 === 2 ? .06 : .028, a: .008, r: .024, pan: .35 }); k.kick(t, .32); k.kick(t + 6 * q, .22); k.kick(t + 8 * q, .28); [4, 12].forEach(b => k.wood(t + b * q, 76, { g: .08, pan: -.4 })); },
  taiko: (k, t, B, i) => { if (i % 4 === 0) k.tom(t, 34, .4, { rev: .6 }); if (i % 4 === 3) { k.tom(t + B * .75, 38, .16, { rev: .5 }); k.wood(t + B * .5, 88, { g: .07, rev: .7 }); } }
};
/* 環境聲：S 這一段幾秒 */
const AMB = {
  none() {}, wind: (k, S) => k.hiss(0, S, [[0, 420], [S / 2, 760], [S, 420]], { q: .9, g: .05, a: S * .4, r: S * .5, rev: .3, trem: .2, depth: .4 }),
  bubble: (k, S) => { k.hiss(0, S, 420, { type: 'lowpass', g: .07, a: S * .3, r: S * .4, trem: .25, depth: .5 }); for (let i = 0; i < 9; i++) { const t = rnd(.3, S - .6), f = rnd(-.7, .7); for (let j = 0; j < 3; j++) k.bubble(t + j * .09, .05, { pan: f }); } },
  birds: (k, S) => { for (let i = 0; i < 4; i++) { const t = rnd(.3, S - .8), f = rnd(2300, 3300), p = rnd(-.8, .8); for (let j = 0; j < 3; j++) k.tone(t + j * .13, .09, [[0, f * .85], [.04, f * (1 + j * .06)], [.09, f * .9]], { g: .018, a: .008, r: .04, rev: .8, pan: p }); } },
  fire: (k, S) => { k.hiss(0, S, 240, { type: 'lowpass', g: .12, a: S * .3, r: S * .4, trem: 3, depth: .3 }); for (let i = 0; i < 26; i++) k.hiss(rnd(0, S), .012, rnd(2500, 6000), { g: rnd(.03, .09), q: 2, a: .001, r: .01, pan: rnd(-.7, .7) }); },
  chime: (k, S) => { for (let i = 0; i < 7; i++) k.bell(rnd(.2, S - .6), C6 + [0, 4, 7, 12, 16][Math.random() * 5 | 0], { g: .018, dur: 1.6, soft: 1, pan: rnd(-.8, .8) }); }
};

/* ---------- 12 首：ch 和弦、m 旋律（各 16 小節）；a 前半與結尾的主奏、b 中段的主奏 ---------- */
export const SONGS = {
  wood: { acc: 'oom', drum: 'folk', a: 'marimba', b: 'harp', ch: 'C C F G C Am F G F G Em Am F G C C', m: '1-3-5-3- 5-653--- 6-4-6-a- 7-5-7--- a-5-3-5- 6-a-6-3- 4-6-5-4- 2-5-7--- a-a-6-4- b-b-7-5- 7-5-3-5- 6---6-7- a-6-4-6- 7-b-7-5- a---5-3- 1---..5-' },
  sky: { acc: 'arp', drum: 'soft', amb: 'wind', a: 'flute', b: 'bells', ch: 'C G Am F C G F G Am Em F C Dm G C C', m: '5---3-5- 7---5--- a---7-6- 6-5-4--- 5---a-b- b---7-5- 6---a-6- 7---..5- a---b-a- 7---5-3- 6---4-6- 5-----.. 4-6-a-6- 7-5-7-b- a------- ....5-..' },
  neon: { acc: 'drive', drum: 'four', a: 'synth', b: 'bells', ch: 'Am F C G Am F C G F G Em Am F G Am Am', m: '6-a-6-c- c-a-6--- 5-a-c-a- b-7-5--- 6-a-6-c- d-c-a--- c-b-a-5- b---7-5- a-a-.6a- b-b-.7b- 7-7-.57- a-6-3--- 6-a-c-a- b-7-b-d- c---a--- 6---....' },
  candy: { acc: 'oom', chord: 'marimba', drum: 'beat', a: 'bells', b: 'marimba', ch: 'C F C G C F G C Am Em F C F G C C', m: '5.5.6.5. a-6-4-6- 5.5.6.5. 4-2-2--- 3.3.5.a. 6-a-6-4- 7-7-b-7- a---5--- c-c-a-6- b-b-7-5- a-a-6-4- 5-3-5--- 6-6-a-6- 7-7-b-7- a-5-3-5- a---....' },
  ice: { acc: 'arp', drum: 'none', amb: 'chime', a: 'box', b: 'flute', ch: 'C Em F G Am Em F G F G Em Am Dm G C C', m: 'c---b-a- b---7--- a---6-a- b-----.. c---e-c- b---7-5- 6---a-6- 7-----.. a-6-a-c- b-7-b-d- b---7--- a---6--- 4-6-a-6- b-a-7-5- a------- ....5-7-' },
  sea: { acc: 'pop', drum: 'shaker', amb: 'bubble', a: 'steel', b: 'marimba', ch: 'F C G Am F C G C Dm Am F G F G C C', m: 'a--6--4- 5--3--5- 7--b--7- a-----.. a--6--a- c--a--5- b--7--5- a-----.. 6--4--6- a--6--3- a-6-4-6- 7-b-7--- 6--a--6- 7--b--7- a---5-3- 1-----..' },
  egypt: { acc: 'drone', drum: 'doum', a: 'oud', b: 'flute', ch: 'Am Am E E Am Dm E Am F E Am Am Dm E Am Am', m: '6-7-a-7- 6-a-7-6- ^-7-^-3- ^---.... a-c-b-a- 6-a-6-4- 7-^-7-3- 6------- a-a-6-4- 7-7-^-3- a-7-6-7- c-----.. d-c-a-6- b-7-^-7- 6---3--- 6-----..' },
  volcano: { acc: 'power', drum: 'four', amb: 'fire', a: 'horn', b: 'synth', ch: 'Am Am F G Am Am F E F G Am Am F E Am Am', m: '6--6a-6- 6--67-a- a--a6-4- 7--75-7- 6--6a-c- c--ba-7- a-6-4-6- ^---7--- a-a-b-c- b-7-5-7- a---c--- a---6--- 4-6-a-6- 7-^-3-^- 6---6.6. 6---....' },
  forest: { acc: 'arp', drum: 'folk', amb: 'birds', a: 'flute', b: 'harp', ch: 'C G Am Em F C Dm G Am Em F C Dm G C C', m: '3-5-a-5- 7-5-2-5- 6-a-6-3- 5---3--- 4-6-a-6- 5-3-5--- 4-6-4-2- 5-----.. c-a-6-a- b-7-5--- a-6-4-6- 5---3--- 2-4-6-a- 7-5-7-b- a------- ....3-4-' },
  dino: { acc: 'pop', drum: 'stomp', a: 'horn', b: 'marimba', ch: 'C C F C C C G G F F C Am F G C C', m: '1-1-3-5- 3-1-3--- 4-6-a-6- 5-----.. 1-1-3-5- a-5-3--- 2-4-7-4- 5-----.. 6-6-a-6- 4-4-6--- 5-3-5-a- 6-----.. 4-6-4-6- 7-5-7-b- a-a-5-3- 1---....' },
  desk: { acc: 'pop', drum: 'beat', a: 'harp', b: 'bells', ch: 'F G Em Am F G C C F G Em Am Dm G C C', m: 'a-6-a-c- b---7-5- 7-5-7-b- a-----.. 6-a-6-4- 5-7-b-7- a-5-3-5- 3-----.. c-a-6-a- b-7-5-7- 5-7-b-7- a---c--- 6-4-6-a- b-7-5-2- 1-3-5-a- a-----..' },
  sakura: { acc: 'still', drum: 'taiko', amb: 'wind', a: 'koto', b: 'flute', ch: 'A5 F A5 E5 F A5 E5 A5 A5 F E5 E5 F E5 A5 A5', m: '6---7-a- a-7-6-4- 3---4-6- 7-----.. a---c-a- 7-6-4-3- 4-3-w-3- 6-----.. c---d-c- a-7-6--- 7-a-7-6- 4-3----- 4-6-7-a- 7-6-4-3- 6------- ....3-4-' }
};
/* 一首分 4 段算，每段多算 2.6 秒尾音疊到下一段；最後一段的尾音疊回開頭，循環就沒有接縫 */
async function song(id) {
  const S = SONGS[id], B = 240 / BPM[id], L = musicLen(id), N = Math.round(L * SR), out = [new Float32Array(N), new Float32Array(N)], ch = S.ch.split(' '), mel = notes(S.m.split(' '));
  if (ch.length !== 16 || S.m.split(' ').some(b => b.length !== 8) || S.m.split(' ').length !== 16) throw new Error(id + ' 小節數不對');
  for (let p = 0; p < 4; p++) {
    const k = new Kit(B * 4 + 2.6);
    for (let i = 0; i < 4; i++) { const b = p * 4 + i, t = i * B + .01; ACC[S.acc](k, t, B, ch[b], b, S); DRUM[S.drum](k, t, B, b); if (b % 8 === 0) k.crash(t, S.drum === 'none' || S.drum === 'taiko' ? .02 : .06, 1.6); }
    AMB[S.amb || 'none'](k, B * 4);
    for (const [at, n, d] of mel) if (at >= p * 32 && at < p * 32 + 32) { const t = (at - p * 32) * B / 8 + .01, D = d * B / 8, g = at % 4 ? .85 : 1; if (p === 2) V[S.b](k, t, n, D, g); else { V[S.a](k, t, n, D, g); if (p === 3) V[S.b](k, t, S.b === 'flute' ? n : n - 12, D, .4 * g); if (p === 1 && at % 8 === 0) V[S.b](k, t + B / 8, n + (n > C6 ? -12 : 0), B / 8, .28); } }
    const b = await k.o.startRendering(), from = Math.round(p * B * 4 * SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), F = SR * .3; for (let i = 0; i < d.length; i++) out[c][(from + i) % N] += d[i] * Math.min(1, (d.length - i) / F); }
  }
  return loop(out, N);
}
function loop(src, N) { const P = Math.round(PAD * SR), b = new AudioBuffer({ length: N + P * 2, numberOfChannels: 2, sampleRate: SR }); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = src[c][(i - P + N) % N]; } return b; }

/* ---------- 球滾動的聲音：持續的摩擦聲＋細碎的碰撞，遊戲再依速度調大小聲與高低 ---------- */
const ROLL = {
  metal(k, S) { k.hiss(0, S, 1650, { q: 2.2, g: .34, a: .01, r: .01, rev: .05 }); k.hiss(0, S, 3400, { q: 5, g: .2, a: .01, r: .01, rev: .1, trem: 9, depth: .4 }); k.hiss(0, S, 260, { type: 'lowpass', g: .5, a: .01, r: .01, rev: 0 }); for (let i = 0; i < 40; i++) k.tone(rnd(0, S - .1), .07, rnd(1900, 4200), { g: rnd(.01, .045), a: .001, r: .06, rev: .15 }); },
  glass(k, S) { k.hiss(0, S, 2700, { q: 3, g: .3, a: .01, r: .01, rev: .08, trem: 11, depth: .4 }); k.hiss(0, S, 5200, { q: 4, g: .15, a: .01, r: .01, rev: .1 }); k.hiss(0, S, 420, { q: .8, g: .3, a: .01, r: .01, rev: 0 }); for (let i = 0; i < 46; i++) k.tone(rnd(0, S - .1), .05, rnd(3200, 6400), { g: rnd(.01, .04), a: .001, r: .045, rev: .2 }); },
  wood(k, S) { k.hiss(0, S, 480, { q: 1.4, g: .6, a: .01, r: .01, rev: .04, trem: 13, depth: .45 }); k.hiss(0, S, 1300, { q: 1.2, g: .16, a: .01, r: .01, rev: .04 }); for (let i = 0; i < 48; i++) k.tone(rnd(0, S - .1), .045, rnd(330, 760), { g: rnd(.04, .14), a: .001, r: .04, rev: .05 }); },
  rubber(k, S) { k.hiss(0, S, 300, { q: 1.1, g: .75, a: .01, r: .01, rev: .03, trem: 7, depth: .5 }); k.hiss(0, S, 900, { q: .8, g: .12, a: .01, r: .01, rev: 0 }); for (let i = 0; i < 18; i++) k.tone(rnd(0, S - .1), .08, rnd(140, 230), { g: rnd(.05, .13), a: .004, r: .07, rev: 0 }); },
  soft(k, S) { k.hiss(0, S, 820, { q: .6, g: .32, a: .01, r: .01, rev: .02, trem: 6, depth: .6 }); k.hiss(0, S, 260, { type: 'lowpass', g: .4, a: .01, r: .01, rev: 0 }); for (let i = 0; i < 90; i++) k.hiss(rnd(0, S - .1), rnd(.01, .03), rnd(1400, 3600), { q: 1.4, g: rnd(.04, .16), a: .002, r: .012, rev: 0 }); }
};
async function rolling(id) { const X = .4, k = new Kit(ROLL_LEN + X + .3); ROLL[id](k, ROLL_LEN + X + .3); const b = await k.o.startRendering(), N = ROLL_LEN * SR, x = X * SR, s = .15 * SR | 0, o = [0, 1].map(c => { const d = b.getChannelData(c).subarray(s), r = new Float32Array(N); for (let i = 0; i < N; i++) { const q = i < x ? i / x : 1; r[i] = d[i] * Math.sqrt(q) + (i < x ? d[N + i] * Math.sqrt(1 - q) : 0); } return r; }); return loop(o, N); }

/* ---------- 短音效 ---------- */
const E5 = C5 + 4, G5 = C5 + 7, A = C5 + 9, E6 = C6 + 4, G6 = C6 + 7, chord = (k, t, ns, g = .1, d = .5) => ns.forEach((n, i) => k.brass(t, d, n, { g, pan: -.3 + i * .6 / Math.max(1, ns.length - 1) }));
const SFX = {
  tick(k, t) { k.wood(t, C6, { g: .5 }); k.bell(t, C6, { g: .1, dur: .3 }); }, go(k, t) { [C5, E5, G5, C6].forEach((n, i) => k.bell(t + i * .02, n + 12 * (i === 0), { g: .16, dur: .9 })); k.whoosh(t, .4, { g: .16 }); k.crash(t, .07, .7); k.kick(t, .4); },
  land(k, t) { k.thud(t, .75); k.hiss(t, .14, 1200, { q: .7, g: .14, a: .002, r: .13 }); }, port(k, t) { k.tone(t, .5, [[0, 300], [.22, 1500], [.5, 700]], { g: .16, a: .01, r: .2, vib: 30, vf: 14, rev: .5 }); k.whoosh(t, .5, { g: .26, hi: 3600 }); [0, 1, 2, 3].forEach(i => k.bell(t + .2 + i * .045, C6 + [0, 4, 7, 12][i], { g: .08, dur: .5, soft: 1 })); },
  pop(k, t) { k.pop(t, .5); k.harp(t + .02, C5 + 7, { g: .3, dur: .8 }); }, ding(k, t) { [C5, E5, G5, C6].forEach((n, i) => { k.bell(t + i * .075, n, { g: .2, dur: .9, pan: -.3 + i * .2 }); k.harp(t + i * .075, n - 12, { g: .28 }); }); k.shimmer(t + .3, .35, { g: .05, n: 6 }); },
  bonk(k, t) { k.wood(t, 45, { g: .6 }); k.brass(t + .03, .18, 55, { g: .13, bright: .5 }); k.brass(t + .24, .42, 51, { g: .14, bright: .45 }); k.thud(t, .3); }, fall(k, t) { k.tone(t, .8, [[0, 920], [.8, 130]], { g: .2, a: .01, r: .12, vib: 35, vf: 9, rev: .45 }); k.whoosh(t, .8, { lo: 900, hi: 1500, g: .22 }); k.thud(t + .82, .5); k.hiss(t + .82, .3, 700, { type: 'lowpass', g: .2, a: .004, r: .28, rev: .4 }); },
  open(k, t) { k.gliss(t, .36, 0, 8, { g: .3 }); [C5, E5, G5, C6].forEach((n, i) => k.bell(t + .38 + i * .012, n + (i ? 0 : 12), { g: .16, dur: 1.2 })); k.pad(t + .36, .6, [C4, C4 + 4, C4 + 7], { g: .045, a: .05, r: .5 }); k.shimmer(t + .4, .6, { g: .06, n: 9 }); },
  goal(k, t) { k.run(t, .1, [G5 - 12, C5, E5], 'brass', { g: .15 }); chord(k, t + .32, [C4, C4 + 7, C5, E5, G5], .11, .8); k.crash(t + .32, .16, 1.2); k.kick(t + .32, .5); k.shimmer(t + .4, .7, { g: .06, n: 8 }); }, end(k, t) { [[0, G5], [.2, E5], [.4, C5]].forEach(([d, n]) => { k.bell(t + d, n, { g: .2, dur: 1 }); k.harp(t + d, n - 12, { g: .3 }); }); k.crash(t + .4, .08, 1.2); k.tom(t + .4, 38, .4); k.pad(t + .4, .7, [C4, C4 + 4, C4 + 7], { g: .05, a: .04, r: .6 }); },
  key(k, t) { k.clank(t, .16, 84); k.thud(t, .25); k.bell(t + .07, G6, { g: .1, dur: .35 }); }, shut(k, t) { k.thud(t, .6); k.wood(t, 52, { g: .5 }); k.clank(t + .02, .08, 62); }, jump(k, t) { k.boing(t, 50, .5, .75); k.whoosh(t, .5, { g: .2, hi: 2800 }); },
  gem(k, t) { [E6, G6, C6 + 12].forEach((n, i) => k.bell(t + i * .055, n, { g: .13, dur: .7, pan: -.3 + i * .3 })); k.shimmer(t + .1, .3, { g: .05, n: 5 }); },
  metal(k, t) { k.clank(t, .34, 83); k.thud(t, .3); }, glass(k, t) { k.bell(t, C6 + 14, { g: .24, dur: .4 }); k.bell(t, C6 + 7, { g: .12, dur: .25 }); k.hiss(t, .02, 6200, { g: .35, a: .001, r: .018 }); }, wood(k, t) { k.wood(t, 62, { g: .75 }); k.thud(t, .3); }, rubber(k, t) { k.tone(t, .17, [[0, 250], [.05, 180], [.17, 120]], { g: .7, a: .002, r: .15 }); k.hiss(t, .03, 900, { g: .3, a: .001, r: .028 }); }, soft(k, t) { k.hiss(t, .14, [[0, 1500], [.14, 420]], { q: .6, g: .6, a: .002, r: .13 }); k.thud(t, .25); },
  near(k, t) { for (const [d, g] of [[0, .85], [.2, .6]]) { k.tone(t + d, .2, [[0, 92], [.18, 52]], { g, a: .006, r: .17, rev: .1 }); k.tone(t + d, .12, [[0, 190], [.12, 110]], { g: g * .4, a: .004, r: .1 }); } }, phew(k, t) { k.whoosh(t, .35, { g: .2, hi: 2200 }); [G5, C6, E6].forEach((n, i) => k.harp(t + .08 + i * .06, n, { g: .3 })); k.bell(t + .22, G6, { g: .09, dur: .5 }); },
  star(k, t) { k.bell(t, C6, { g: .22, dur: .7 }); k.bell(t, G6, { g: .1, dur: .5 }); k.harp(t, C5, { g: .34 }); k.pop(t, .16); }, record(k, t) { [[0, C5], [.12, C5], [.24, E5], [.36, G5]].forEach(([d, n]) => k.brass(t + d, .1, n, { g: .15 })); chord(k, t + .5, [C4, C5, E5, G5, C6], .11, .9); k.crash(t + .5, .16, 1.4); k.kick(t + .5, .6); k.shimmer(t + .5, 1, { g: .07, n: 12 }); k.applause(t + .4, 1.6, { g: .22, n: 20 }); },
  badge(k, t) { k.gliss(t, .3, 2, 9, { g: .28 }); [[.32, G5], [.44, C6], [.56, E6], [.72, G6]].forEach(([d, n]) => k.bell(t + d, n, { g: .18, dur: 1 })); k.pad(t + .3, .8, [C4, C4 + 4, C4 + 7, C5], { g: .05, a: .06, r: .6 }); k.shimmer(t + .7, .6, { g: .06, n: 9 }); }, over(k, t) { k.whoosh(t, .4, { g: .4, hi: 3400 }); k.run(t + .1, .07, [G5, C6, E6], 'wood', { g: .32 }); },
  lead(k, t) { k.whoosh(t, .35, { g: .22 }); [[.06, G5 - 12], [.18, C5], [.3, E5]].forEach(([d, n]) => k.brass(t + d, .1, n, { g: .16 })); chord(k, t + .44, [C4 + 7, C5, E5, G5], .11, .6); k.crash(t + .44, .14, 1); k.tom(t + .44, 40, .4); }, flag(k, t) { k.run(t, .08, [C5, E5, G5], 'wood', { g: .34 }); k.bell(t + .24, C6, { g: .14, dur: .5 }); },
  boom(k, t) { k.boom(t, .9); }, whoosh(k, t) { k.whoosh(t, .55, { g: .5 }); }, boing(k, t) { k.boing(t, 47, .6, .85); }
};
async function sprite() { const k = new Kit(SPRITE_LEN); for (const [id, [t]] of Object.entries(AT)) SFX[id](k, t); const b = await k.o.startRendering(); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), L = Object.values(AT); for (const [t, len] of L) { const e = Math.round((t + len) * SR), f = SR * .1 | 0; for (let i = 0; i < f; i++) d[e - 1 - i] *= i / f; for (let i = e; i < Math.min(d.length, Math.round((t + len + .12) * SR) - 40); i++) d[i] = 0; } } return b; }

/* ---------- 頒獎典禮（18 秒）：1.4 第三名、3.6 第二名、5.4 鼓聲、7.4 冠軍，之後樂隊演奏到 17 秒 ---------- */
export const CEREMONY = { third: 1.4, second: 3.6, drum: 5.4, first: 7.4, end: 17 };
async function podium() {
  const k = new Kit(18.6), T = CEREMONY; [0, .16, .32].forEach(d => k.brass(d, .12, C5, { g: .13 })); chord(k, .5, [C4 + 5, A - 12, C5, C5 + 5], .09, .6); k.tom(.5, 38, .5);
  chord(k, T.third, [C4 + 7, C5 + 2, C5 + 7], .11, .7); k.crash(T.third, .14, 1.3); k.kick(T.third, .5); k.applause(T.third, 1.9, { g: .22, n: 22 }); k.shimmer(T.third, .7, { g: .05, n: 8 });
  chord(k, T.second, [C4 + 9, C5 + 4, C5 + 9], .12, .7); k.crash(T.second, .17, 1.4); k.kick(T.second, .55); k.applause(T.second, 1.9, { g: .28, n: 28 }); k.shimmer(T.second, .8, { g: .06, n: 9 });
  k.roll(T.drum, T.first - T.drum - .06, .3); k.hiss(T.drum, 1.95, [[0, 700], [1.95, 5200]], { q: .7, g: .16, a: 1.7, r: .1 }); k.pad(T.drum, 1.8, [C4 + 2, C4 + 7, C4 + 11], { g: .05, a: 1.2, r: .2 });
  chord(k, T.first, [C4, C4 + 7, C5, E5, G5, C6], .13, 1.2); k.boom(T.first, .5, { size: .9 }); k.crash(T.first, .26, 2); k.yay(T.first + .05, 2, { g: .2, n: 14 }); k.applause(T.first + .1, 9.6, { g: .34 }); k.shimmer(T.first, 1.8, { g: .07, n: 20 });
  const B = 1.7, t0 = T.first + 1.2; ['F', 'G', 'C', 'F', 'G'].forEach((c, i) => { const t = t0 + i * B; ACC.oom(k, t, B, c, i, { chord: 'harp' }); DRUM.beat(k, t, B, i); }); notes('a-a-6-a- b-b-7-b- c---a-5- d-c-a-6- b-7-b-d-'.split(' ')).forEach(([at, n, d]) => k.brass(t0 + at * B / 8, d * B / 8 * .9, n - (n > C6 + 4 ? 12 : 0), { g: .13 }));
  const f = t0 + 5 * B; chord(k, f, [C4, C5, E5, G5, C6], .12, .9); k.crash(f, .2, 1.4); k.kick(f, .6); k.bass(f, .8, C3 - 12, { g: .35 }); const b = await k.o.startRendering(), F = SR * .3 | 0; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < F; i++) d[d.length - 1 - i] *= i / F; } return b;
}

export const KEYS2 = [...Object.keys(SONGS).map(i => 'music-' + i), ...ROLLS.map(i => 'roll-' + i), 'sfx', 'podium'];
export const render2 = key => { const [a, b] = key.split('-'); return a === 'music' ? song(b) : a === 'roll' ? rolling(b) : a === 'sfx' ? sprite() : podium(); };
