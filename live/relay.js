/* 直接連線不通時，聲音改走 Firebase：每 240 毫秒一包（Opus 16 kbps），16 格輪流覆寫。老師與學生共用 */
import { b64, unb64 } from './codec.js?v=lv3';
const RING = 16, RATE = 48000, FRAME = 960, tapped = new WeakMap();
const tap = ac => { if (!tapped.has(ac)) { const url = URL.createObjectURL(new Blob([`registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(960);this.i=0}process([a]){const c=a&&a[0];if(c)for(const x of c){this.b[this.i++]=x;if(this.i===960){this.port.postMessage(this.b.slice());this.i=0}}return true}})`], { type: 'text/javascript' })); tapped.set(ac, ac.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url))); } return tapped.get(ac); };
export const canSend = () => !!(window.AudioEncoder && window.AudioWorkletNode), canPlay = () => !!window.AudioDecoder;

/* 把 src 這個節點的聲音編碼送出；write({ a3: { n, f } }) 負責寫入。序號從時間開始，重開後也一定比之前大 */
export class RelaySend {
  constructor(ac, src, write) { Object.assign(this, { ac, src, write, seq: Math.floor(Date.now() / 100) }); this.start().catch(e => console.warn('聲音轉送', e)); }
  async start() {
    if (!canSend()) throw new Error('這個瀏覽器不能轉送聲音'); await tap(this.ac); if (this.dead) return;
    let pack = [], ts = 0; const enc = this.enc = new AudioEncoder({ output: c => { const u = new Uint8Array(c.byteLength); c.copyTo(u); pack.push(b64(u)); if (pack.length >= 12) { const n = ++this.seq, f = pack.join('|'); pack = []; if (!this.dead) Promise.resolve(this.write({ ['a' + n % RING]: { n, f } })).catch(() => {}); } }, error: e => console.warn(e) });
    enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 16000, opus: { frameDuration: 20000, application: 'voip' } });
    const node = this.node = new AudioWorkletNode(this.ac, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); node.port.onmessage = e => { if (enc.state !== 'configured') return; const d = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: FRAME, numberOfChannels: 1, timestamp: ts, data: e.data }); ts += 20000; enc.encode(d); d.close(); }; this.src.connect(node);
  }
  stop() { this.dead = true; try { if (this.node) { this.node.port.onmessage = null; this.src.disconnect(this.node); } if (this.enc?.state === 'configured') this.enc.close(); } catch { /* 略過 */ } }
}

/* 收轉送的聲音，播到 out 這個節點；feed(au 節點的內容) 回傳有沒有新的聲音 */
export class RelayPlay {
  constructor(ac, out) {
    Object.assign(this, { ac, out, last: 0, ts: 0, head: 0 });
    this.dec = new AudioDecoder({ output: d => { const b = ac.createBuffer(1, d.numberOfFrames, d.sampleRate); d.copyTo(b.getChannelData(0), { planeIndex: 0, format: 'f32-planar' }); d.close(); if (ac.state !== 'running') return; const s = ac.createBufferSource(); s.buffer = b; s.connect(this.out); const t = ac.currentTime; if (this.head < t + .02) this.head = t + .45; if (this.head > t + 2.5) return; s.start(this.head); this.head += b.duration; }, error: e => console.warn(e) });
    this.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
  }
  feed(v) {
    const list = Object.values(v || {}).filter(x => x?.n > this.last && typeof x.f === 'string').sort((a, b) => a.n - b.n); if (!list.length || this.dec.state !== 'configured') return false; const use = this.last ? list : list.slice(-2);   // 剛接上只聽最新的
    for (const x of use) { this.last = x.n; for (const f of x.f.split('|')) { try { this.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: this.ts, data: unb64(f) })); this.ts += 20000; } catch (e) { console.warn(e); } } }
    return true;
  }
  close() { try { if (this.dec.state === 'configured') this.dec.close(); } catch { /* 略過 */ } }
}
