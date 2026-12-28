/* 同圖連線：佔位子、回報還在、小屋、怪物、位置。規則 v24 保證一個位子只有一個人、一間小屋同時只有一個人
   chSeat/{房}/{圖-區}/{0～2} ＝ { u, s 座號, j 進圖時間, t 最近回報 }；chMap/{房}/{圖-區} ＝ { ep 開圖時間, house/{i}, mob, hit/{uid} }；chPos/{房}/{圖-區}/{uid} ＝ { i 角色資料, p 位置 } */
import { isPermissionError } from './ch-net.js?v=ch3';
import { SEATS, STALE, live } from './ch-common.js?v=ch3';
export class Room {
  /* on：seats(名單, 剛來的, 剛走的)、house(小屋)、data(怪物字串, 傷害表)、pos(位置表)、lost() 位子被別人補走 */
  constructor({ net, room, uid, seat, on }) { Object.assign(this, { net, room, uid, seat, on, key: '', slot: -1, j: 0, seats: [], ep: 0, house: {}, off: [], last: {} }); setInterval(() => this.beat(), 20000); setInterval(() => this.key && this.people(this.raw), 5000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.j = this.now(); this.beat(); }); addEventListener('pagehide', () => { this.leave(); }); }
  now() { return this.net.now() - 400; }   // 比伺服器時間早一點點，規則不接受未來的時間
  path(a, k = this.key) { return `${a}/${this.room}/${k}`; }
  get mates() { return this.seats.filter(s => s.u !== this.uid); }
  /* 怪物由最早進來的平板計算；畫面被切到背景的人會排到最後 */
  get host() { const f = this.seats.slice().sort((a, b) => a.j - b.j || a.n - b.n)[0]; return !f || f.u === this.uid; }
  put(slot, key) { return this.net.set(`${this.path('chSeat', key)}/${slot}`, { u: this.uid, s: this.seat, j: this.j, t: this.net.TS }); }
  beat() { const { key, slot } = this; if (!key) return; this.put(slot, key).catch(e => { if (key === this.key && slot === this.slot && isPermissionError(e)) this.on.lost(); }); }
  /* 每張地圖有哪些區、各有誰 */
  async counts() { return await this.net.get(`chSeat/${this.room}`) || {}; }
  areas(all, no, n) { const now = this.net.now(); return Array.from({ length: n }, (_, i) => ({ key: `${no}-${i + 1}`, i: i + 1, p: live(all[`${no}-${i + 1}`], now).filter(s => s.u !== this.uid) })); }
  /* 進圖：先佔到新位子才放掉舊的。優先去已經有人、還有空位的區，才遇得到同伴。滿了回傳 null */
  async join(no, n) {
    const all = await this.counts(), L = this.areas(all, no, n).filter(a => a.p.length < SEATS).sort((a, b) => b.p.length - a.p.length || a.i - b.i);
    for (const a of L) for (let i = 0; i < SEATS; i++) {
      const s = all[a.key]?.[i]; if (s && s.u !== this.uid && this.net.now() - s.t < STALE) continue; const j = this.j; this.j = this.now();
      try { await this.put(i, a.key); } catch (e) { this.j = j; if (!isPermissionError(e)) throw e; continue; } await this.drop(all, a.key, i); return this.open(a.key, i);
    } return null;
  }
  /* 放掉其他位子（包含重新整理前留下的） */
  async drop(all, key, slot) { this.close(); const o = {}; for (const [k, v] of Object.entries(all)) for (const [i, s] of Object.entries(v || {})) if (s?.u === this.uid && !(k === key && Number(i) === slot)) { o[`${this.path('chSeat', k)}/${i}`] = null; if (k !== key) o[`${this.path('chPos', k)}/${this.uid}`] = null; o[`${this.path('chMap', k)}/hit/${this.uid}`] = null; } if (Object.keys(o).length) await this.net.update('', o).catch(e => console.warn('離開上一張', e?.message || e)); }
  async open(key, slot) {
    const P = this.path('chMap', key), get = () => this.net.get(P); let m = await get(); const others = live(await this.net.get(this.path('chSeat', key)), this.net.now()).filter(s => s.u !== this.uid);
    /* 圖上沒有別人：小屋重新開放；怪物清光了才會回來，沒清光就維持原樣 */
    if (!others.length || !m) { const mob = m?.mob && m.mob.split('|').some(x => Number(x.split(',')[2]) > 0) ? { mob: m.mob } : {}; try { await this.net.set(P, { ep: this.now(), ...mob }); } catch (e) { if (!isPermissionError(e)) throw e; } m = await get(); }
    Object.assign(this, { key, slot, seats: [], ep: m?.ep || 0, house: {}, last: {}, raw: null, }); return { key, ep: this.ep, mob: m?.mob || '', with: others.map(s => s.s) };
  }
  /* 畫面準備好了才開始收資料 */
  listen() {
    const { key } = this, is = f => v => { if (key === this.key) f(v); }, bad = e => console.warn('同圖連線', e?.message || e); if (!key) return;
    this.off = [this.net.on(this.path('chSeat'), is(v => this.people(v)), bad), this.net.on(this.path('chMap'), is(v => { if (!v) return; if (v.ep !== this.ep) { this.ep = v.ep; this.on.fresh?.(); } this.on.house(v.house || {}); this.on.data(v.mob || '', v.hit || {}); }), bad), this.net.on(this.path('chPos'), is(v => this.on.pos(v || {})), bad)];
  }
  people(v) { this.raw = v; const was = this.seats, L = live(v, this.net.now()); this.seats = L; const a = L.map(s => s.u), b = was.map(s => s.u); if (a.join() !== b.join()) this.on.seats(L, L.filter(s => !b.includes(s.u) && s.u !== this.uid), was.filter(s => !a.includes(s.u) && s.u !== this.uid)); }
  /* 小屋：'in' 進屋、'ok' 答對、'no' 答錯、null 先離開。回傳有沒有成功 */
  async door(i, k) { if (!this.key) return false; try { await this.net.set(`${this.path('chMap')}/house/${i}`, k && { u: this.uid, s: this.seat, k, t: this.net.TS }); return true; } catch (e) { if (!isPermissionError(e)) throw e; return false; } }
  send(kind, path, v) { if (!this.key || this.last[kind] === v) return; this.last[kind] = v; this.net.set(path, v).catch(e => { if (!isPermissionError(e)) console.warn(kind, e?.message || e); }); }
  sendMob(v) { this.send('mob', `${this.path('chMap')}/mob`, v); } sendHit(v) { this.send('hit', `${this.path('chMap')}/hit/${this.uid}`, v); } sendPos(v) { this.send('pos', `${this.path('chPos')}/${this.uid}/p`, v); }
  sendInfo(v) { if (this.key) this.net.set(`${this.path('chPos')}/${this.uid}/i`, v).catch(e => console.warn('角色資料', e?.message || e)); }
  close() { this.off.forEach(f => f()); this.off = []; this.key = ''; this.seats = []; }
  leave() { const { key, slot, uid } = this; if (!key) return Promise.resolve(); const o = { [`${this.path('chSeat')}/${slot}`]: null, [`${this.path('chPos')}/${uid}`]: null, [`${this.path('chMap')}/hit/${uid}`]: null }; this.close(); return this.net.update('', o).catch(() => {}); }
}
