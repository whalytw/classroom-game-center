/* 數學實驗室 — 音效（設定 sfx 選擇）
   ・synth 原版：Web Audio 即時合成，不需要音檔（預設）
   ・sample 真實音檔：assets/sfx/sfx.wav（Kenney CC0，多段串成一個檔，sfx.json 記每段位置；見 assets/sfx/README.txt），
     還沒載好或載入失敗時，該音效用合成的代替
   ・off 靜音：不出聲，平板也不震動 */
'use strict';
(function (LG) {
  let ctx = null, master = null, noiseBuf = null;
  const A = {};

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.connect(ctx.destination);
        A.setVolume(LG.settings.data.volume);
        const len = Math.floor(ctx.sampleRate * 1.0);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }

  /* ---------- 音檔 ---------- */
  let sprite = null, spriteMap = null, spriteLoading = false;
  function loadSprite() {
    if (sprite || spriteLoading || !ctx) return;
    spriteLoading = true;
    const v = encodeURIComponent(LG.VERSION || '');
    Promise.all([
      fetch('assets/sfx/sfx.json?v=' + v).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch('assets/sfx/sfx.wav?v=' + v).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    ]).then(([m, ab]) => new Promise((res, rej) => ctx.decodeAudioData(ab, b => res([m, b]), rej)))
      .then(([m, b]) => { spriteMap = m; sprite = b; })
      .catch(() => { /* 沒有音檔：用合成音效 */ });
  }
  // 播放音檔中的一段；回傳 false 表示沒有音檔（呼叫端改用合成音效）
  const mode = () => (LG.settings && LG.settings.data.sfx) || 'synth';
  function smp(name, o) {
    if (mode() !== 'sample') return false;
    if (!sprite) { loadSprite(); return false; }
    const seg = spriteMap && spriteMap[name];
    if (!seg) return false;
    o = o || {};
    const src = ctx.createBufferSource();
    src.buffer = sprite;
    src.playbackRate.value = o.rate || 1;
    const g = ctx.createGain();
    g.gain.value = o.gain == null ? 0.3 : o.gain;
    src.connect(g); g.connect(master);
    src.start(ctx.currentTime + (o.delay || 0), seg[0], seg[1]);
    return true;
  }
  A.hasSamples = () => !!sprite;

  A.unlock = () => { ensure(); };
  /* 平板震動（Android 才有；iPad 的瀏覽器不支援就略過）。音量設成「關」時也不震 */
  A.buzz = pattern => {
    if (!LG.settings || LG.settings.data.volume <= 0 || mode() === 'off' || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) { /* 不支援就算了 */ }
  };
  A.setVolume = v => { if (master) master.gain.value = v * 0.55; };

  function tone(freq, dur, o) {
    o = o || {};
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
    const peak = o.gain || 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, o) {
    o = o || {};
    const t0 = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1000, t0);
    if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t0 + dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
  }

  const lastPlay = {};
  A.play = (name, v) => {
    if (!LG.settings || LG.settings.data.volume <= 0 || mode() === 'off') return;
    if (!ensure()) return;
    if (mode() === 'sample') loadSprite();
    const now = performance.now();
    if (lastPlay[name] && now - lastPlay[name] < 35) return; // 避免同一音效疊太密
    lastPlay[name] = now;
    try {
      switch (name) {
        case 'tap': if (!smp('tap', { gain: 0.22 })) tone(700, 0.06, { type: 'triangle', gain: 0.1 }); break;
        case 'select':
          if (smp('select', { gain: 0.3 })) break;
          tone(880, 0.07, { type: 'triangle', gain: 0.12 });
          tone(1320, 0.08, { type: 'triangle', gain: 0.07, delay: 0.04 });
          break;
        case 'correct':
          if (smp('correct', { gain: 0.4 })) { smp('correct2', { gain: 0.18 }); break; }
          [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, { type: 'triangle', gain: 0.2, delay: i * 0.07 }));
          break;
        case 'wrong': if (smp('wrong', { gain: 0.38 })) break; tone(190, 0.34, { type: 'sawtooth', gain: 0.13, slide: 105 }); break;
        case 'tick': if (smp('tick', { gain: 0.18 })) break; tone(1150, 0.035, { type: 'square', gain: 0.05 }); break;
        case 'whoosh': noise(0.55, { gain: 0.16, filter: 'bandpass', freq: 380, sweep: 3200, q: 0.9 }); break;
        case 'stamp': if (smp('stamp', { gain: 0.45 })) break; tone(130, 0.2, { gain: 0.3, slide: 60 }); noise(0.07, { gain: 0.14, filter: 'lowpass', freq: 900 }); break;
        case 'coin': if (smp('coin', { gain: 0.16, rate: 1.25 + Math.random() * 0.1 })) break; tone(1320, 0.07, { type: 'square', gain: 0.045 }); tone(1760, 0.09, { type: 'square', gain: 0.035, delay: 0.04 }); break;
        case 'cut': noise(0.12, { gain: 0.32, filter: 'highpass', freq: 2600 }); tone(2300, 0.05, { type: 'square', gain: 0.04 }); break;
        case 'boom': noise(0.9, { gain: 0.45, filter: 'lowpass', freq: 700, sweep: 70 }); tone(70, 0.6, { gain: 0.3, slide: 35 }); break;
        case 'clack': if (smp('clack', { gain: 0.3 })) break; noise(0.045, { gain: 0.22, filter: 'bandpass', freq: 2100, q: 4 }); break;
        case 'firework': for (let i = 0; i < 5; i++) noise(0.22, { gain: 0.1, filter: 'highpass', freq: 3200, delay: i * 0.08 }); break;
        case 'fanfare': if (smp('fanfare', { gain: 0.4 })) break; [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.18, delay: i * 0.1 })); break;
        case 'grow': tone(240, 0.9, { gain: 0.07, slide: 900 }); break;
        case 'plug': tone(560, 0.05, { type: 'square', gain: 0.07 }); tone(840, 0.06, { type: 'square', gain: 0.05, delay: 0.04 }); break;
        case 'zap': tone(260, 0.3, { type: 'sawtooth', gain: 0.08, slide: 1400 }); break;
        case 'dial': tone(1500, 0.025, { type: 'square', gain: 0.035 }); break;
        // 連對：連得越多音越高（v = 連對數）
        case 'combo': {
          const st = Math.min(Number(v) || 2, 9) - 2, f0 = 660 * Math.pow(2, st * 2 / 12);
          if (smp('combo', { gain: 0.28, rate: Math.pow(2, st * 2 / 12), delay: 0.16 })) break;
          [1, 1.26, 1.5, 2].forEach((m, i) => tone(f0 * m, 0.16, { type: 'triangle', gain: 0.11, delay: 0.16 + i * 0.05 }));
          noise(0.25, { gain: 0.06, filter: 'highpass', freq: 5000, delay: 0.16 });
          break;
        }
        case 'fever': if (smp('fever', { gain: 0.26, delay: 0.3 })) break; tone(330, 0.5, { type: 'sawtooth', gain: 0.05, slide: 990, delay: 0.3 }); tone(495, 0.5, { type: 'triangle', gain: 0.07, slide: 1485, delay: 0.3 }); break;
        // 連對里程碑（v = 1：3 連對、2：5 連對、3：10 連對以上）：上升掃頻 → 重低音＋和弦，等級越高越華麗
        case 'tier': {
          const t = Math.min(3, Number(v) || 1), b = [523, 659, 784][t - 1];
          noise(0.32, { gain: 0.11, filter: 'bandpass', freq: 400, sweep: 7000, q: 0.7 });
          if (sprite && mode() === 'sample') {
            smp('hit', { gain: 0.5, delay: 0.3 });
            if (t === 1) smp('tier1', { gain: 0.34, delay: 0.3 });
            else smp('tierRun', { gain: 0.42, delay: 0.3, rate: t >= 3 ? 1.12 : 1 });
            if (t >= 2) smp('fever', { gain: 0.16, delay: 0.32 });
            if (t >= 3) { smp('bell', { gain: 0.3, delay: 0.3 }); for (let i = 0; i < 6; i++) noise(0.2, { gain: 0.07, filter: 'highpass', freq: 3500, delay: 0.9 + i * 0.07 }); }
            break;
          }
          tone(b / 4, 0.5, { gain: 0.34, slide: b / 10, delay: 0.3 });
          noise(0.3, { gain: 0.16, filter: 'lowpass', freq: 1200, sweep: 200, delay: 0.3 });
          [1, 1.26, 1.5, 2].forEach(m => tone(b * m, 0.7, { type: 'triangle', gain: 0.09, delay: 0.3 }));
          [1, 1.5].forEach(m => tone(b * m * 1.005, 0.6, { type: 'sawtooth', gain: 0.03, delay: 0.3 }));
          if (t >= 2) [0, 4, 7, 12].forEach((s, i) => tone(b * 2 * Math.pow(2, s / 12), 0.14, { type: 'square', gain: 0.035, delay: 0.62 + i * 0.06 }));
          if (t >= 3) for (let i = 0; i < 6; i++) noise(0.2, { gain: 0.08, filter: 'highpass', freq: 3500, delay: 0.9 + i * 0.07 });
          break;
        }
        case 'break': if (smp('brk', { gain: 0.3 })) break; tone(520, 0.3, { type: 'triangle', gain: 0.09, slide: 180 }); noise(0.18, { gain: 0.08, filter: 'bandpass', freq: 1600, q: 2 }); break;
        // 最後 5 秒的心跳（咚、咚）
        case 'beat': if (smp('beat', { gain: 0.6, rate: 0.75 })) { smp('beat', { gain: 0.38, rate: 0.68, delay: 0.17 }); break; } tone(72, 0.16, { gain: 0.32, slide: 48 }); tone(64, 0.14, { gain: 0.2, slide: 44, delay: 0.16 }); break;
        case 'ready': if (smp('ready', { gain: 0.3 })) { smp('ready', { gain: 0.26, delay: 0.22 }); break; } tone(587, 0.12, { type: 'triangle', gain: 0.12 }); tone(587, 0.12, { type: 'triangle', gain: 0.1, delay: 0.22 }); break;
        case 'go':
          if (smp('go', { gain: 0.36 })) break;
          [523, 784, 1047].forEach(f => tone(f, 0.42, { type: 'triangle', gain: 0.13 }));
          noise(0.4, { gain: 0.1, filter: 'bandpass', freq: 600, sweep: 4200, q: 0.8 });
          break;
        // 結算星星一顆一顆亮（v = 第幾顆）
        case 'star': if (smp('star', { gain: 0.3, rate: Math.pow(2, (Number(v) || 0) * 4 / 12) })) break; tone(880 * Math.pow(2, (Number(v) || 0) * 4 / 12), 0.3, { type: 'triangle', gain: 0.14 }); tone(1760 * Math.pow(2, (Number(v) || 0) * 4 / 12), 0.2, { type: 'sine', gain: 0.05, delay: 0.03 }); break;
        default: break;
      }
    } catch (e) { /* 音效失敗不影響遊戲 */ }
  };

  LG.audio = A;
})(window.LG);
