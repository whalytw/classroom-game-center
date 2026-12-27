/* 數學實驗室教師端的背景音樂：借用滾球迷宮的自製曲目（tiltmaze/assets/sound/music-*.mp3），打散順序，每首播兩遍換下一首。
   瀏覽器規定要先點一下畫面才能出聲：unlock() 掛在 pointerup。 */
import { PAD, musicLen } from '../../tiltmaze/js/tm-sfx.js?v=tm14';
const LIST = ['desk', 'wood', 'sakura', 'sky', 'forest', 'candy', 'ice', 'sea'], LEVEL = .3;
let ac = null, want = false, now = null, order = [];
export function unlock() { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac ||= new AC(); if (ac.state === 'suspended') ac.resume().then(go).catch(() => {}); else go(); }
export function play(on) { if (on === want) return; want = on; go(); }
export const state = () => ({ want, id: now?.s ? now.id : null, level: now?.g ? now.g.gain.value : 0 });   // 檢查用
function drop(n, fade) { n.off = true; clearTimeout(n.timer); if (n.s) { const t = ac.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, fade / 3); n.s.stop(t + fade + .3); } }
function go() {
  if (!ac || ac.state !== 'running') return; if (!want) { if (now) { order.unshift(now.id); drop(now, .8); now = null; } return; } if (now) return;
  if (!order.length) order = LIST.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const n = now = { id: order.shift() };
  fetch(new URL(`../../tiltmaze/assets/sound/music-${n.id}.mp3?v=tm14`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(b => {
    if (n.off) return; const s = n.s = ac.createBufferSource(), g = n.g = ac.createGain(), L = musicLen(n.id); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + L; g.gain.value = 0; s.connect(g); g.connect(ac.destination); s.start(0, PAD); g.gain.setTargetAtTime(LEVEL, ac.currentTime, .5);
    n.timer = setTimeout(() => { if (now !== n) return; drop(n, 2.5); now = null; go(); }, L * 2000);
  }).catch(e => { console.warn('背景音樂', e); if (now === n) { now = null; setTimeout(go, 15000); } });
}
