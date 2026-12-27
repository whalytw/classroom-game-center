/* 教師的麥克風 → 學生平板
   ①優先用 WebRTC 直接連線（延遲約 0.1～0.3 秒，聲音不經過 Firebase）
   ②學校網路擋住直接連線時，那幾台改收 Firebase 轉送（Opus 16 kbps，延遲約 1 秒）；沒有平板需要時不送。 */
import { b64 } from './codec.js?v=lv1';
export const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export const gathered = (pc, ms = 2000) => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
const RING = 16;

export class VoiceHost {
  constructor({ net, room, change }) { Object.assign(this, { net, room, change, on: false, busy: false, peers: new Map(), st: {}, seq: 0 }); }
  get heard() { return this.on ? Object.values(this.st).filter(v => v?.k === this.k && (v.st === 'ok' || v.st === 'db')).length : 0; }
  level() { if (!this.an) return 0; const d = this.buf; this.an.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; return Math.min(1, Math.sqrt(s / d.length) * 6); }
  async start() {
    const run = this.run = {}; this.busy = true; this.change();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('這個瀏覽器不支援麥克風。');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (this.run !== run) { stream.getTracks().forEach(t => t.stop()); return; }   // 等授權時又按了關閉
    this.stream = stream; this.track = stream.getAudioTracks()[0]; this.track.onended = () => this.stop();
    this.ac = new AudioContext({ sampleRate: 48000 }); this.ac.resume?.(); this.src = this.ac.createMediaStreamSource(stream); this.an = this.ac.createAnalyser(); this.an.fftSize = 1024; this.buf = new Float32Array(1024); this.src.connect(this.an);
    this.k = Math.random().toString(36).slice(2, 10); this.st = {};
    await this.net.update('', { [`liveRtc/${this.room}`]: null, [`live/${this.room}/au`]: null, [`live/${this.room}/mic`]: { k: this.k, t: this.net.TS } });
    if (this.run !== run) return;
    this.on = true; this.busy = false; this.change();
    this.off = this.net.on(`liveRtc/${this.room}`, v => this.onPeers(v || {}), e => console.warn(e));
    this.hb = setInterval(() => this.net.update(`live/${this.room}/mic`, { k: this.k, t: this.net.TS }).catch(() => {}), 15000);
  }
  stop() {
    const was = this.on || this.busy; this.run = null; this.on = this.busy = false; this.off?.(); this.off = null; clearInterval(this.hb); this.relayOff();
    this.peers.forEach(p => p.pc.close()); this.peers.clear(); this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = this.track = this.an = null; this.ac?.close().catch(() => {}); this.ac = null; this.st = {};
    if (was) this.net.update('', { [`live/${this.room}/mic`]: null, [`live/${this.room}/au`]: null, [`liveRtc/${this.room}`]: null }).catch(() => {});
    this.change();
  }
  onPeers(all) {
    if (!this.on) return; this.st = all;
    for (const [uid, v] of Object.entries(all)) { if (v?.k !== this.k || !v.o || !v.n) continue; const p = this.peers.get(uid); if (p?.n === v.n) continue; p?.pc.close(); this.answer(uid, v); }
    for (const [uid, p] of this.peers) if (!all[uid]) { p.pc.close(); this.peers.delete(uid); }
    const need = Object.values(all).some(v => v?.k === this.k && v.st === 'db'); if (need && !this.relay) this.relayOn(); else if (!need && this.relay) this.relayOff();
    this.change();
  }
  async answer(uid, v) {
    const pc = new RTCPeerConnection(ICE); this.peers.set(uid, { pc, n: v.n });
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: v.o }); const tr = pc.getTransceivers()[0]; tr.direction = 'sendonly'; await tr.sender.replaceTrack(this.track);
      await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
      if (this.on && this.peers.get(uid)?.pc === pc) await this.net.update(`liveRtc/${this.room}/${uid}`, { a: pc.localDescription.sdp, an: v.n });
    } catch (e) { console.warn('語音連線', e); }
  }
  /* Firebase 轉送：每 240 毫秒一包，16 格輪流覆寫 */
  async relayOn() {
    if (!window.AudioEncoder || !window.AudioWorkletNode) { console.warn('這個瀏覽器不能用 Firebase 轉送聲音'); return; }
    const R = this.relay = {}, url = URL.createObjectURL(new Blob([`registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(960);this.i=0}process([a]){const c=a&&a[0];if(c)for(const x of c){this.b[this.i++]=x;if(this.i===960){this.port.postMessage(this.b.slice());this.i=0}}return true}})`], { type: 'text/javascript' }));
    try {
      await this.ac.audioWorklet.addModule(url); if (this.relay !== R) return;
      let pack = [], ts = 0; const enc = R.enc = new AudioEncoder({ output: c => { const u = new Uint8Array(c.byteLength); c.copyTo(u); pack.push(b64(u)); if (pack.length >= 12) { const n = ++this.seq, f = pack.join('|'); pack = []; if (this.on) this.net.update(`live/${this.room}/au`, { ['a' + n % RING]: { n, f } }).catch(() => {}); } }, error: e => console.warn(e) });
      enc.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 16000, opus: { frameDuration: 20000, application: 'voip' } });
      const node = R.node = new AudioWorkletNode(this.ac, 'tap', { numberOfOutputs: 0 }); node.port.onmessage = e => { if (enc.state !== 'configured') return; const d = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: 960, numberOfChannels: 1, timestamp: ts, data: e.data }); ts += 20000; enc.encode(d); d.close(); }; this.src.connect(node);
    } catch (e) { console.warn(e); } finally { URL.revokeObjectURL(url); }
  }
  relayOff() { const R = this.relay; this.relay = null; if (!R) return; try { R.node?.port && (R.node.port.onmessage = null); R.node?.disconnect(); if (R.enc?.state === 'configured') R.enc.close(); } catch { /* 略過 */ } }
}
