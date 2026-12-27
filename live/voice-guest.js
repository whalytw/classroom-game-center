/* 學生平板的聲音：①收聽老師（7 秒內直接連不上就改收 Firebase 轉送）②老師開放發言時，學生自己按下按鈕才會開麥克風 */
import { RelaySend, RelayPlay, canPlay } from './relay.js?v=lv3';
import { ICE, gathered } from './voice-host.js?v=lv3';
export class VoiceGuest {
  /* change(狀態)：'off'、'wait' 連線中、'on' 聽得到、'tap' 要點一下螢幕才能出聲、'no' 收不到
     mouth(狀態)：'off' 老師沒開放、'can' 可以開、'ask' 等授權、'live' 說話中、'hush' 被老師關掉、'deny' 沒有權限、'none' 沒有麥克風 */
  constructor({ net, room, uid, seat, change, mouth }) { Object.assign(this, { net, room, uid, seat, change, mouth, k: null, state: 'off', say: 'off', vol: 1, talk: null, subs: new Map() }); this.me = `liveRtc/${room}/${uid}`; this.up = `liveUp/${room}/${uid}`; addEventListener('pointerup', () => this.unlock(), { capture: true }); addEventListener('pagehide', () => this.hush()); }
  set(s) { if (s !== this.state) { this.state = s; this.change(s); this.speak(); } }
  volume(v) { this.vol = v; if (this.el) this.el.volume = v; if (this.gain) this.gain.gain.value = v; }
  /* 老師的 mic 節點 */
  mic(v) {
    clearTimeout(this.dead); if (!v?.k) { this.close(); return; }
    this.dead = setTimeout(() => this.close(), 45000);   // 老師的電腦斷線：45 秒沒有心跳就當作關閉
    if (v.k !== this.k) { this.close(); this.k = v.k; this.join(); }
  }
  async join() {
    const k = this.k; this.set('wait'); this.tries = 0;
    if (!window.RTCPeerConnection || new URLSearchParams(location.search).has('relay')) return this.toRelay(k);
    await new Promise(r => setTimeout(r, Math.random() * 600)); if (this.k === k) this.rtc(k);
  }
  async rtc(k) {
    const n = Math.random().toString(36).slice(2, 10); this.tries++; this.pc?.close(); this.offA?.(); const pc = this.pc = new RTCPeerConnection(ICE), alive = () => this.k === k && this.pc === pc;
    clearTimeout(this.wait); this.wait = setTimeout(() => { if (alive() && pc.connectionState !== 'connected') this.toRelay(k); }, 7500);
    try {
      this.sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; this.sent = null; this.speak();   // 沒開麥克風時不送任何聲音
      pc.ontrack = e => { if (!alive()) return; if (!this.el) { this.el = document.createElement('audio'); this.el.autoplay = true; this.el.playsInline = true; } this.el.srcObject = e.streams[0] || new MediaStream([e.track]); this.el.volume = this.vol; };
      pc.onconnectionstatechange = () => {
        if (!alive()) return; const s = pc.connectionState;
        if (s === 'connected') { clearTimeout(this.wait); this.relayStop(); this.note(k, 'ok'); this.play(); }
        else if (s === 'failed' || s === 'disconnected') { clearTimeout(this.wait); this.wait = setTimeout(() => { if (alive() && pc.connectionState !== 'connected') { if (this.tries < 3) { this.set('wait'); this.rtc(k); } else this.toRelay(k); } }, s === 'failed' ? 200 : 3000); }
      };
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (!alive()) return;
      await this.net.set(this.me, { k, n, o: pc.localDescription.sdp }); let done = false;
      this.offA = this.net.on(this.me, v => { if (!alive() || done || v?.an !== n || !v.a) return; done = true; pc.setRemoteDescription({ type: 'answer', sdp: v.a }).catch(e => { console.warn(e); this.toRelay(k); }); }, () => {});
    } catch (e) { console.warn('語音連線', e); if (alive()) this.toRelay(k); }
  }
  note(k, st) { this.net.update(this.me, { k, st }).catch(() => {}); }
  play() { const p = this.el?.play(); (p || Promise.resolve()).then(() => { if (this.k) this.set('on'); }, () => { if (this.k) this.set('tap'); }); }
  unlock() { if (!this.k) return; if (this.state === 'tap' && this.el?.srcObject) this.play(); if (this.ac?.state === 'suspended') this.ac.resume().then(() => { if (this.off && this.got) this.set('on'); }, () => {}); }
  audio() { return this.ac ||= new AudioContext({ sampleRate: 48000 }); }

  /* ---------- 收轉送 ---------- */
  toRelay(k) {
    if (this.k !== k) return; clearTimeout(this.wait); this.pc?.close(); this.pc = this.sender = null; this.offA?.(); this.offA = null; if (this.off) return;
    if (!canPlay()) { this.note(k, 'no'); this.set('no'); return; }
    this.note(k, 'db'); const ac = this.audio(); if (!this.gain) { this.gain = ac.createGain(); this.gain.connect(ac.destination); } this.gain.gain.value = this.vol; this.got = 0;
    const p = this.player = new RelayPlay(ac, this.gain);
    this.off = this.net.on(`live/${this.room}/au`, v => { if (this.player !== p || !p.feed(v)) return; this.got = 1; ac.resume?.(); this.set(ac.state === 'running' ? 'on' : 'tap'); }, () => this.set('no'));
    this.others(); this.speak();
  }
  /* 收轉送時，同樣走轉送的同學要自己接（老師送來的混音不含他們，才不會聽到自己） */
  others() {
    const want = this.off && this.talk?.all ? Object.keys(this.talk.rel || {}).filter(u => u !== this.uid && !this.talk.off?.[u]) : [];
    for (const [u, s] of this.subs) if (!want.includes(u)) { s.off(); s.p.close(); this.subs.delete(u); }
    for (const u of want) if (!this.subs.has(u)) { const p = new RelayPlay(this.audio(), this.gain); this.subs.set(u, { p, off: this.net.on(`liveUp/${this.room}/${u}/au`, v => p.feed(v), () => {}) }); }
  }
  relayStop() { this.off?.(); this.off = null; this.player?.close(); this.player = null; this.others(); this.send?.stop(); this.send = null; }

  /* ---------- 自己的麥克風 ---------- */
  /* 老師的 talk 節點 */
  allow(v) { this.talk = v?.on ? v : null; if (!this.talk && this.track) this.hush(); this.others(); this.speak(); }
  async openMic() {
    if (this.track || this.asking || !this.talk) return; this.asking = true; this.bad = ''; this.speak();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('不支援'), { name: 'NotFoundError' });
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (!this.talk) { s.getTracks().forEach(t => t.stop()); return; }   // 等授權時老師已經關閉
      this.stream = s; this.track = s.getAudioTracks()[0]; this.track.onended = () => this.hush();
    } catch (e) { console.warn('學生麥克風', e); this.bad = e?.name === 'NotAllowedError' ? 'deny' : 'none'; } finally { this.asking = false; this.speak(); }
  }
  /* 關掉自己的麥克風 */
  hush() { const had = this.track; this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = this.track = null; clearInterval(this.beat); this.beat = null; this.said = ''; if (had) this.net.remove(this.up).catch(() => {}); this.speak(); }
  /* 依目前狀態決定要不要送出聲音 */
  speak() {
    const muted = !!this.talk?.off?.[this.uid], go = !!(this.track && this.talk && this.k && !muted), t = go ? this.track : null;
    if (this.track) this.track.enabled = go;
    if (this.sender && this.sent !== t) { this.sent = t; this.sender.replaceTrack(t).catch(e => console.warn(e)); }
    if (go && this.off && !this.send) { const ac = this.audio(); ac.resume?.(); this.micSrc = ac.createMediaStreamSource(this.stream); this.send = new RelaySend(ac, this.micSrc, v => this.net.update(this.up + '/au', v)); } else if ((!go || !this.off) && this.send) { this.send.stop(); this.send = null; }
    if (this.track && this.talk && this.k && this.said !== this.k) { this.said = this.k; const me = () => this.net.update(this.up, { k: this.k, seat: this.seat(), on: true, t: this.net.TS }).catch(e => { console.warn(e); this.said = ''; }); me(); clearInterval(this.beat); this.beat = setInterval(me, 12000); }
    const s = !this.talk || !this.k ? 'off' : this.asking ? 'ask' : this.track ? (muted ? 'hush' : 'live') : this.bad || 'can'; if (s !== this.say) { this.say = s; this.mouth?.(s); }
  }
  close() { clearTimeout(this.wait); clearTimeout(this.dead); const had = this.k; if (this.track) this.hush(); this.k = null; this.pc?.close(); this.pc = this.sender = null; this.offA?.(); this.offA = null; this.relayStop(); if (this.el) this.el.srcObject = null; if (had) this.set('off'); }
}
