/* 教師端的聲音：①老師的麥克風 → 學生平板 ②開放發言後，學生的麥克風 → 老師與全班
   優先用 WebRTC 直接連線（延遲約 0.1～0.3 秒，聲音不經過 Firebase）；學校網路擋住時，那幾台改由 Firebase 轉送（延遲約 1 秒），沒有平板需要時不送。
   全班互聽時由老師的電腦混音：每台收到「老師＋其他同學」，不含自己的聲音，所以不會聽到自己的回音。 */
import { RelaySend, RelayPlay } from './relay.js?v=lv3';
export const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
export const gathered = (pc, ms = 2000) => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
const rms = (an, buf) => { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; return Math.min(1, Math.sqrt(s / buf.length) * 6); };
const LOUD = .09, HOLD = 600, GONE = 40000;

export class VoiceHost {
  constructor({ net, room, change }) { Object.assign(this, { net, room, change, on: false, busy: false, open: false, all: true, peers: new Map(), who: new Map(), beats: new Map(), off: new Set(), st: {}, up: {} }); }
  get heard() { return this.on ? Object.values(this.st).filter(v => v?.k === this.k && (v.st === 'ok' || v.st === 'db')).length : 0; }
  level() { return this.an ? rms(this.an, this.buf) : 0; }
  async start() {
    const run = this.run = {}; this.busy = true; this.change();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('這個瀏覽器不支援麥克風。');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (this.run !== run) { stream.getTracks().forEach(t => t.stop()); return; }   // 等授權時又按了關閉
    this.stream = stream; this.track = stream.getAudioTracks()[0]; this.track.onended = () => this.stop();
    const ac = this.ac = new AudioContext({ sampleRate: 48000 }); ac.resume?.(); this.src = ac.createMediaStreamSource(stream); this.an = ac.createAnalyser(); this.an.fftSize = 1024; this.buf = new Float32Array(1024); this.src.connect(this.an);
    this.mix = ac.createMediaStreamDestination(); this.bus = ac.createGain(); this.src.connect(this.mix); this.src.connect(this.bus);   // mix：老師＋所有同學；bus：給收轉送的平板（老師＋直接連線的同學）
    this.k = Math.random().toString(36).slice(2, 10); this.st = {};
    await this.net.update('', { [`liveRtc/${this.room}`]: null, [`live/${this.room}/au`]: null, [`live/${this.room}/mic`]: { k: this.k, t: this.net.TS } });
    if (this.run !== run) return;
    this.on = true; this.busy = false; this.change();
    this.offRtc = this.net.on(`liveRtc/${this.room}`, v => this.onPeers(v || {}), e => console.warn(e));
    this.hb = setInterval(() => this.net.update(`live/${this.room}/mic`, { k: this.k, t: this.net.TS }).catch(() => {}), 15000);
  }
  stop() {
    const was = this.on || this.busy; this.run = null; this.accept(false); this.on = this.busy = false; this.offRtc?.(); this.offRtc = null; clearInterval(this.hb); this.relay?.stop(); this.relay = null;
    this.peers.forEach(p => this.shut(p)); this.peers.clear(); this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = this.track = this.an = null; this.ac?.close().catch(() => {}); this.ac = null; this.st = {};
    if (was) this.net.update('', { [`live/${this.room}/mic`]: null, [`live/${this.room}/au`]: null, [`liveRtc/${this.room}`]: null }).catch(() => {});
    this.change();
  }
  shut(p) { p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close(); if (p.el) { p.el.pause(); p.el.srcObject = null; } }
  onPeers(all) {
    if (!this.on) return; this.st = all;
    for (const [uid, v] of Object.entries(all)) { if (v?.k !== this.k || !v.o || !v.n) continue; const p = this.peers.get(uid); if (p?.n === v.n) continue; if (p) this.shut(p); this.answer(uid, v); }
    for (const [uid, p] of this.peers) if (!all[uid]) { this.shut(p); this.peers.delete(uid); }
    const need = Object.values(all).some(v => v?.k === this.k && v.st === 'db'); if (need && !this.relay) this.relay = new RelaySend(this.ac, this.bus, v => this.net.update(`live/${this.room}/au`, v)); else if (!need && this.relay) { this.relay.stop(); this.relay = null; }
    this.people(); this.change();
  }
  async answer(uid, v) {
    const pc = new RTCPeerConnection(ICE), p = { pc, n: v.n }; this.peers.set(uid, p);
    pc.ontrack = e => { p.stream = new MediaStream([e.track]); p.el = new Audio(); p.el.muted = true; p.el.srcObject = p.stream; p.el.play().catch(() => {}); this.people(); };   // Chrome 要先接到播放元件，混音才收得到聲音
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: v.o }); const tr = p.tr = pc.getTransceivers()[0]; tr.direction = 'sendrecv'; this.route();
      await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
      if (this.on && this.peers.get(uid) === p) await this.net.update(`liveRtc/${this.room}/${uid}`, { a: pc.localDescription.sdp, an: v.n });
    } catch (e) { console.warn('語音連線', e); }
  }

  /* ---------- 學生發言 ---------- */
  async accept(on) {
    if (on === this.open) return; this.open = on; const up = `liveUp/${this.room}`;
    if (!on) { this.offUp?.(); this.offUp = null; this.up = {}; this.people(); this.off.clear(); this.beats.clear(); this.talkJson = ''; this.net.update(`live/${this.room}`, { talk: null }).catch(() => {}); this.net.remove(up).catch(() => {}); this.change(); return; }
    this.change();
    try { await this.net.remove(up); if (this.open) await this.tell(); } catch (e) { this.open = false; this.change(); throw e; }
    if (this.open && !this.offUp) this.offUp = this.net.on(up, v => { this.up = v || {}; this.people(); }, e => console.warn(e));
  }
  /* 讓學生知道：有沒有開放、全班能不能互聽、誰被關掉聲音、誰的聲音走轉送 */
  tell() {
    if (!this.open) return Promise.resolve(); const t = { on: true, all: this.all }, rel = [...this.who.values()].filter(w => w.via === 'db'); if (this.off.size) t.off = Object.fromEntries([...this.off].map(u => [u, true])); if (rel.length) t.rel = Object.fromEntries(rel.map(w => [w.uid, true]));
    const j = JSON.stringify(t); if (j === this.talkJson) return Promise.resolve(); this.talkJson = j; return this.net.update(`live/${this.room}`, { talk: t });
  }
  share(v) { this.all = v; this.who.forEach(w => this.gains(w)); this.route(); this.tell().catch(e => console.warn(e)); this.change(); }
  allow(uid, v) { if (v) this.off.delete(uid); else this.off.add(uid); const w = this.who.get(uid); if (w) this.gains(w); this.tell().catch(e => console.warn(e)); this.change(); }
  allowAll(v) { for (const uid of this.who.keys()) if (v) this.off.delete(uid); else this.off.add(uid); this.who.forEach(w => this.gains(w)); this.tell().catch(e => console.warn(e)); this.change(); }
  /* 對照「誰開著麥克風」與「聲音從哪裡來」，新增或移除混音的輸入 */
  people() {
    const now = Date.now(), want = new Map();
    if (this.on && this.open) for (const [uid, v] of Object.entries(this.up)) {
      if (!v?.on || v.k !== this.k) continue; const p = this.peers.get(uid), db = this.st[uid]?.st === 'db'; if (this.beats.get(uid)?.t !== v.t) this.beats.set(uid, { t: v.t, at: now }); if (now - this.beats.get(uid).at > GONE) continue;   // 平板斷線：太久沒有回報就移除
      want.set(uid, { uid, seat: v.seat, via: db ? 'db' : p?.stream ? 'ok' : 'wait', key: db ? 'db' : p?.stream ? p.n : 'wait' });
    }
    let moved = false;
    for (const [uid, w] of this.who) if (want.get(uid)?.key !== w.key) { this.drop(w); this.who.delete(uid); moved = true; }
    for (const [uid, n] of want) { const w = this.who.get(uid); if (w) { w.seat = n.seat; continue; } this.who.set(uid, n); this.join(n); moved = true; }
    for (const w of this.who.values()) if (w.play) w.play.feed(this.up[w.uid]?.au);
    if (moved) { this.route(); this.tell().catch(e => console.warn(e)); this.change(); }
  }
  join(w) {
    if (w.via === 'wait') return; const ac = this.ac, g = v => { const n = ac.createGain(); n.gain.value = v; return n; };
    w.in = g(1); w.an = ac.createAnalyser(); w.an.fftSize = 1024; w.buf = new Float32Array(1024); w.in.connect(w.an); w.gate = g(0); w.out = g(0); w.in.connect(w.gate); w.gate.connect(w.out); w.out.connect(this.mix);   // gate：老師開關這位同學；out：全班能不能互聽
    if (w.via === 'db') { try { w.play = new RelayPlay(ac, w.in); w.src = ac.createConstantSource(); w.src.offset.value = 0; w.src.connect(w.in); w.src.start(); } catch (e) { console.warn(e); } w.gate.connect(ac.destination); }
    else { const p = this.peers.get(w.uid); w.el = p.el; w.src = ac.createMediaStreamSource(p.stream); w.src.connect(w.in); w.out.connect(this.bus); w.own = ac.createMediaStreamDestination(); this.src.connect(w.own); for (const o of this.who.values()) if (o !== w && o.out) { o.out.connect(w.own); } }
    for (const o of this.who.values()) if (o !== w && o.own) w.out.connect(o.own);
    this.gains(w);
  }
  drop(w) { if (!w.in) return; if (w.el) w.el.muted = true; w.play?.close(); try { if (w.own) { this.src?.disconnect(w.own); for (const o of this.who.values()) if (o !== w && o.out) o.out.disconnect(w.own); } } catch { /* 略過 */ } w.src?.stop?.(); for (const n of [w.src, w.in, w.gate, w.out]) try { n?.disconnect(); } catch { /* 略過 */ } }
  gains(w) { if (!w.gate) return; const on = !this.off.has(w.uid), t = this.ac.currentTime; w.gate.gain.setTargetAtTime(on ? 1 : 0, t, .02); w.out.gain.setTargetAtTime(this.all ? 1 : 0, t, .02); if (w.el) { w.el.muted = !on; if (on) w.el.play().catch(() => {}); } }
  /* 沒有人發言時直接送麥克風（延遲最短），有人發言才改送混音 */
  route() {
    const mix = this.all && [...this.who.values()].some(w => w.in);
    for (const [uid, p] of this.peers) { if (!p.tr) continue; const t = !mix ? this.track : (this.who.get(uid)?.own || this.mix).stream.getAudioTracks()[0]; if (t && p.now !== t) { p.now = t; p.tr.sender.replaceTrack(t).catch(e => console.warn(e)); } }
  }
  /* 面板用：開著麥克風的同學、音量、是不是正在說話 */
  list() {
    const now = Date.now(); return [...this.who.values()].sort((a, b) => a.seat - b.seat).map(w => { const on = !this.off.has(w.uid), v = w.an && on ? rms(w.an, w.buf) : 0; if (v > LOUD) w.loud = now; return { uid: w.uid, seat: w.seat, on, wait: w.via === 'wait', level: v, talking: on && now - (w.loud || 0) < HOLD }; });
  }
}
