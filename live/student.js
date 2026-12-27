/* 學生端共用：①看老師的手寫講解 ②聽老師的聲音 ③老師接受語音時，自己開麥克風發言。四個遊戲都用這一份。
   o：{ net, room, uid, seat() 座號, board 講解頁網址, busy() 正在比賽（true 時不蓋住畫面，只出現小按鈕）, duck(true/false) 老師說話時壓低遊戲音量, slot() 小按鈕要放的位置（沒有就放左下角） } */
import { VoiceGuest } from './voice-guest.js?v=lv3';
export const MIC = { off: '🎙 開啟麥克風', can: '🎙<span class="t"> 開啟麥克風</span>', ask: '🎙 請按「允許」', live: '<span class="lv-bars"><i></i><i></i><i></i></span>🎙<span class="t"> 麥克風開著，按一下關閉</span>', hush: '🔇<span class="t"> 老師先關掉你的聲音</span>', deny: '🎙 請允許使用麥克風', none: '🎙 找不到麥克風' };
export function liveStudent(o) {
  const { net, room, uid } = o, el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
  if (!document.querySelector('link[data-live]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.live = ''; l.href = new URL('live.css?v=lv3', import.meta.url).href; document.head.append(l); }
  const box = el('lv-board', '<div class="lv-head"><span class="dot"></span><b>老師正在講解</b><em></em><span class="gap"></span></div><div class="lv-view"><div class="wrap"></div></div>', 'section'); box.hidden = true;
  const chips = el('lv-chips'), show = el('lv-chip show', '📡 看老師講解', 'button'), talk = el('lv-chip talk', '', 'button'), mic = el('lv-chip mic', '', 'button'), close = el('lv-b', '✕ 收起', 'button'), head = box.querySelector('.lv-head'), wrap = box.querySelector('.wrap'), note = box.querySelector('em');
  show.hidden = talk.hidden = mic.hidden = true; chips.append(mic, talk, show); head.append(close); document.body.append(box, chips);
  let ink = null, open = false, closed = false, frame = null, ready = false, wasBusy = o.busy();

  function place() {
    const home = open ? head : o.slot?.() || document.body; if (chips.parentElement !== home) { if (home === head) head.insertBefore(chips, close); else home.append(chips); } chips.classList.toggle('in', home !== document.body); chips.classList.toggle('hud', home !== document.body && home !== head);
    show.hidden = !ink || open; talk.hidden = voice.state === 'off'; mic.hidden = voice.say === 'off' && (o.busy() || !(open || voice.state !== 'off'));   // 比賽中只有老師開放了才出現
  }
  function fit() { if (!ink || !open) return; const v = box.querySelector('.lv-view').getBoundingClientRect(), { w, h } = ink.pg, k = Math.min(v.width / w, v.height / h); wrap.style.cssText = `width:${w}px;height:${h}px;transform:translate(${(v.width - w * k) / 2}px,${(v.height - h * k) / 2}px) scale(${k})`; }
  function setOpen(v) { open = v; box.hidden = !v; if (v) { if (!frame) { frame = document.createElement('iframe'); frame.title = '老師的講解'; frame.onload = () => { const w = frame.contentWindow; const go = () => { if (!w.showBoard) { setTimeout(go, 60); return; } ready = true; draw(); }; go(); }; frame.src = o.board; wrap.append(frame); } draw(); } place(); }
  function draw() {
    if (!ink || !open) return; note.textContent = ink.pg.u || ''; fit(); frame.width = ink.pg.vw; frame.height = ink.pg.vh; frame.style.width = ink.pg.vw + 'px'; frame.style.height = ink.pg.vh + 'px';
    if (ready) try { frame.contentWindow.showBoard(ink); } catch (e) { console.error(e); }
  }
  const num = (v, d) => Math.max(50, Math.min(8000, Number(v) || d));
  net.on(`live/${room}/ink`, v => {
    const was = !!ink; ink = v?.pg ? { pg: { ...v.pg, w: num(v.pg.w, 1280), h: num(v.pg.h, 600), vw: num(v.pg.vw, 1280), vh: num(v.pg.vh, 720) }, s: v.s || {} } : null;
    if (!ink) { closed = false; if (open) setOpen(false); else place(); return; }
    if (!was && !o.busy() && !closed) setOpen(true); else if (open) draw(); else place();
  }, e => console.warn('講解同步', e?.message || e));
  show.onclick = () => { closed = false; setOpen(true); }; close.onclick = () => { closed = true; setOpen(false); };
  addEventListener('resize', fit);
  setInterval(() => { const b = o.busy(); if (b !== wasBusy) { wasBusy = b; if (b && open) setOpen(false); else if (!b && ink && !open && !closed) setOpen(true); } place(); }, 500);

  let muted = false;
  mic.innerHTML = MIC.off; mic.disabled = true; mic.title = '老師按「接受語音」後才能使用';
  const voice = new VoiceGuest({ net, room, uid, seat: o.seat, mouth: s => { mic.className = 'lv-chip mic ' + s; mic.disabled = s === 'off' || s === 'ask'; mic.innerHTML = MIC[s]; mic.setAttribute('aria-label', mic.textContent.replace(/^\W+/, '')); mic.title = s === 'off' ? '老師按「接受語音」後才能使用' : ''; if (s === 'deny' || s === 'none') mic.title = '按一下再試一次'; place(); }, change: s => {
    talk.classList.toggle('mute', muted); talk.classList.toggle('live', s === 'on'); talk.innerHTML = `<span class="lv-bars"><i></i><i></i><i></i></span>${s === 'wait' ? '老師的聲音連線中…' : s === 'tap' ? '點一下聽老師說話' : s === 'no' ? '收不到老師的聲音' : muted ? '老師<span class="t">說話（已靜音）</span>' : '老師<span class="t">說話中</span>'}`;
    o.duck?.(s === 'on' && !muted); place();
  } });
  talk.onclick = () => { if (voice.state !== 'on') { voice.unlock(); return; } muted = !muted; voice.volume(muted ? 0 : 1); voice.change(voice.state); };
  mic.onclick = () => { if (voice.say === 'live' || voice.say === 'hush') voice.hush(); else voice.openMic(); };
  net.on(`live/${room}/mic`, v => voice.mic(v), () => {}); net.on(`live/${room}/talk`, v => voice.allow(v), () => {});
  return { voice, get open() { return open; } };
}
