/* 學生平板收聽老師的聲音：先試直接連線，7 秒內連不上就改收 Firebase 轉送 */
import { unb64 } from './codec.js?v=lv1';
import { ICE, gathered } from './voice-host.js?v=lv1';
export class VoiceGuest {
  /* change(狀態)：'off'、'wait' 連線中、'on' 聽得到、'tap' 要點一下螢幕才能出聲、'no' 收不到 */
  constructor({ net, room, uid, change }) { Object.assign(this, { net, room, uid, change, k: null, state: 'off', vol: 1 }); this.me = `liveRtc/${room}/${uid}`; addEventListener('pointerup', () => this.unlock(), { capture: true }); }
  set(s) { if (s !== this.state) { this.state = s; this.change(s); } }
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
      pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.ontrack = e => { if (!alive()) return; if (!this.el) { this.el = document.createElement('audio'); this.el.autoplay = true; this.el.playsInline = true; } this.el.srcObject = e.streams[0] || new MediaStream([e.track]); this.el.volume = this.vol; };
      pc.onconnectionstatechange = () => {
        if (!alive()) return; const s = pc.connectionState;
        if (s === 'connected') { clearTimeout(this.wait); this.relayStop(); this.say(k, 'ok'); this.play(); }
        else if (s === 'failed' || s === 'disconnected') { clearTimeout(this.wait); this.wait = setTimeout(() => { if (alive() && pc.connectionState !== 'connected') { if (this.tries < 3) { this.set('wait'); this.rtc(k); } else this.toRelay(k); } }, s === 'failed' ? 200 : 3000); }
      };
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (!alive()) return;
      await this.net.set(this.me, { k, n, o: pc.localDescription.sdp }); let done = false;
      this.offA = this.net.on(this.me, v => { if (!alive() || done || v?.an !== n || !v.a) return; done = true; pc.setRemoteDescription({ type: 'answer', sdp: v.a }).catch(e => { console.warn(e); this.toRelay(k); }); }, () => {});
    } catch (e) { console.warn('語音連線', e); if (alive()) this.toRelay(k); }
  }
  say(k, st) { this.net.update(this.me, { k, st }).catch(() => {}); }
  play() { const p = this.el?.play(); (p || Promise.resolve()).then(() => { if (this.k) this.set('on'); }, () => { if (this.k) this.set('tap'); }); }
  unlock() { if (!this.k) return; if (this.state === 'tap' && this.el?.srcObject) this.play(); if (this.ac?.state === 'suspended') this.ac.resume().then(() => { if (this.off && this.got) this.set('on'); }, () => {}); }
  /* 轉送 */
  toRelay(k) {
    if (this.k !== k) return; clearTimeout(this.wait); this.pc?.close(); this.pc = null; this.offA?.(); this.offA = null; if (this.off) return;
    if (!window.AudioDecoder) { this.say(k, 'no'); this.set('no'); return; }
    this.say(k, 'db'); this.ac = this.ac || new AudioContext({ sampleRate: 48000 }); this.gain = this.gain || this.ac.createGain(); this.gain.gain.value = this.vol; this.gain.connect(this.ac.destination); this.head = 0; this.got = 0; let last = 0, ts = 0;
    const dec = this.dec = new AudioDecoder({ output: d => { const b = this.ac.createBuffer(1, d.numberOfFrames, d.sampleRate); d.copyTo(b.getChannelData(0), { planeIndex: 0, format: 'f32-planar' }); d.close(); if (this.ac.state !== 'running') return; const s = this.ac.createBufferSource(); s.buffer = b; s.connect(this.gain); const t = this.ac.currentTime; if (this.head < t + .02) this.head = t + .45; if (this.head > t + 2.5) return; s.start(this.head); this.head += b.duration; }, error: e => console.warn(e) }); dec.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1 });
    this.off = this.net.on(`live/${this.room}/au`, v => {
      const list = Object.values(v || {}).filter(x => x?.n > last && typeof x.f === 'string').sort((a, b) => a.n - b.n); if (!list.length || this.dec !== dec) return; const use = last ? list : list.slice(-2);   // 剛接上只聽最新的
      for (const x of use) { last = x.n; for (const f of x.f.split('|')) { try { dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: ts, data: unb64(f) })); ts += 20000; } catch (e) { console.warn(e); } } }
      if (!this.got) { this.got = 1; } this.ac.resume?.(); this.set(this.ac.state === 'running' ? 'on' : 'tap');
    }, () => this.set('no'));
  }
  relayStop() { this.off?.(); this.off = null; try { if (this.dec?.state === 'configured') this.dec.close(); } catch { /* 略過 */ } this.dec = null; }
  close() { clearTimeout(this.wait); clearTimeout(this.dead); const had = this.k; this.k = null; this.pc?.close(); this.pc = null; this.offA?.(); this.offA = null; this.relayStop(); if (this.el) this.el.srcObject = null; if (had) this.set('off'); }
}
