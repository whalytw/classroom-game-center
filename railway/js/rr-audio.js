/* 礦車競速 — 音效（答對、答錯、出發、完賽、加速），音檔從 math-railway-race 網站載入 */
import { assetUrl } from './rr-scene.js?v=rr2';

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
