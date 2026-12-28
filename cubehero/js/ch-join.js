/* 學生從教室的 QR Code 進來：選座號 → 輸入密碼（房間有選班級時）→ 等老師開始。沒有通行證的網址就是單機版，不會載入這一份 */
import { connect, isPermissionError } from './ch-net.js?v=ch3';
import { sanitize, esc, mmss } from './ch-common.js?v=ch3';
import { openProfile } from '../../account/student.js?v=ac2';   // 班級＋座號＋密碼的個人紀錄、路人模式
import { liveStudent } from '../../live/student.js?v=lv3';   // 看老師的手寫講解、聽老師的聲音
const $ = i => document.getElementById(i), store = (k, v) => { try { if (v === undefined) return localStorage.getItem('ch.' + k); if (v === null) localStorage.removeItem('ch.' + k); else localStorage.setItem('ch.' + k, v); } catch { /* 略過 */ } return null; };
const say = (t, bad) => { $('jSay').textContent = t; $('jSay').classList.toggle('bad', !!bad); }, never = () => new Promise(() => {});
/* 蓋住整個畫面的說明：等老師、暫停、結束 */
export function cover(title, html, cls = '') { const c = $('cover'); if (!title) { c.hidden = true; return; } c.className = cls; $('cT').textContent = title; $('cH').innerHTML = html || ''; c.hidden = false; }
async function pickSeat(net, uid, token, pass) {
  const room = pass.roomCode, mine = await net.get(`playerAccess/${room}/${uid}`).catch(() => null); if (mine?.joinToken === token && Number.isInteger(mine.seat)) return mine.seat;
  say('請點選你的座號'); let lobby = null, no = 0; const grid = $('jGrid'), sure = $('jSure'), old = Number(store('seat.' + room)) || 0;
  const draw = () => { const n = Number(lobby?.classSize) || 40; grid.style.setProperty('--n', n > 40 ? 10 : n > 30 ? 8 : 7); grid.replaceChildren(...Array.from({ length: n }, (_, k) => { const i = k + 1, b = Object.assign(document.createElement('button'), { type: 'button', textContent: i }); b.disabled = !!lobby?.taken?.[i] && i !== old; b.classList.toggle('on', i === no || (!no && i === old)); b.onclick = () => { no = i; draw(); $('jNo').textContent = i; sure.hidden = false; }; return b; })); };
  const off = net.on(`mlLobby/${token}`, v => { lobby = v; draw(); }, () => draw()); draw(); grid.hidden = false; $('jBack').onclick = () => { sure.hidden = true; no = 0; draw(); };
  return new Promise(done => { $('jYes').onclick = async () => { $('jYes').disabled = true; try { const now = Date.now(), seat = { joinToken: token, joinedAt: now }; await net.update('', { [`seatClaims/${room}/${no}`]: { uid, ...seat }, [`playerAccess/${room}/${uid}`]: { seat: no, ...seat } }); store('seat.' + room, String(no)); off(); done(no); } catch (e) { say(isPermissionError(e) ? `${no} 號已經有人使用。請確認座號；如果真的是你的座號，請老師在大螢幕「釋放」這個座號。` : e?.message || '加入失敗，請再試一次。', true); } $('jYes').disabled = false; sure.hidden = true; }; });
}
export async function join(token) {
  $('join').hidden = false; try {
    const net = await connect('ch-student'), uid = await net.signIn(), pass = await net.get(`joinPasses/${token}`); if (!pass) throw new Error('通行證不存在、已關閉或已到期。請重新掃描大螢幕上的 QR Code。'); const room = pass.roomCode; $('jRoom').textContent = `房間 ${room}`;
    if (net.now() < pass.opensAt) throw new Error(`房間還沒開放，請在 ${new Date(pass.opensAt).toLocaleString('zh-TW', { hour12: false })} 之後再加入。`);
    const seat = await pickSeat(net, uid, token, pass); $('join').hidden = true; const me = await openProfile({ net, uid, room, pass, seat }); return new Session({ net, uid, pass, room, seat, me });
  } catch (e) { console.error(e); $('jGrid').hidden = $('jSure').hidden = true; say(isPermissionError(e) ? '這個加入連結無效、已關閉或已到期。請重新掃描大螢幕上的 QR Code。' : e?.message || '無法加入房間。', true); return never(); }
}
const ZERO = { q: 0, ok: 0, xp: 0, kill: 0, sec: 0 };
class Session {
  /* run：這節課正在進行，而且老師有勾選參加 */
  constructor(o) { Object.assign(this, o, { gs: null, active: false, S: sanitize(null), tally: { ...ZERO }, no: '', who: {}, t: 0, change() {} }); }
  get status() { return this.gs?.status || 'setup'; } get gid() { return this.gs?.gid || ''; } get run() { return this.active && !!this.gid && this.status === 'playing'; }
  async start(change, busy) {
    const { net, room, uid, seat, me } = this; this.change = change; const old = await net.get(`chMe/${room}/${uid}`).catch(() => null); this.old = old; let had = false;
    net.on(`playerAccess/${room}/${uid}`, v => { if (v) { had = true; return; } if (had) { me.forget(); store('seat.' + room, null); cover('座號已釋放', `老師釋放了 ${seat} 號，請重新選擇正確的座號。`); setTimeout(() => location.reload(), 2600); } }, () => cover('連線中斷', '房間可能已關閉，請詢問老師。'));
    net.on(`activePlayers/${room}/${uid}`, v => { this.active = v === true; this.sync(); }, () => { this.active = false; this.sync(); });
    net.on(`gameState/${room}`, v => { const g = this.gid; this.gs = v; this.S = sanitize(v?.settings); if (this.gid !== g) { const o = this.old; this.tally = o && o.gid === this.gid ? { ...ZERO, ...Object.fromEntries(Object.keys(ZERO).map(k => [k, Number(o[k]) || 0])) } : { ...ZERO }; } this.sync(); }, () => cover('連線中斷', '房間可能已關閉，請詢問老師。'));
    /* 平板切到別的畫面時，老師的名單會看到 */
    let sent = null; const away = a => { if (a === sent) return; sent = a; net.update(`playerAccess/${room}/${uid}`, a ? { away: true, awayAt: net.TS } : { away: null, awayAt: null }).catch(() => { sent = null; }); }; const see = () => away(document.visibilityState === 'hidden'); document.addEventListener('visibilitychange', see); see();
    liveStudent({ net, room, uid, seat: () => seat, board: '../live/board.html?g=cube&v=ch3', busy, slot: () => $('hud').hidden ? null : $('liveSlot') }); setInterval(() => this.clock(), 500);
  }
  clock() { const e = $('left'); const on = this.run && this.gs.endsAt; e.hidden = !on; if (on) { const l = this.gs.endsAt - this.net.now(); e.textContent = `剩 ${mmss(l)}`; e.classList.toggle('low', l < 60000); } }
  sync() {
    const g = this.gs, s = this.status, name = `<b>${this.seat} 號</b>`; this.clock();
    if (!g || s === 'setup' || !this.gid) cover('等老師開始', `你是 ${name}。先選好角色，準備出發！`, 'wait'); else if (!this.active) cover('請稍候', `${name} 目前沒有參加，請老師勾選。`, 'wait');
    else if (s === 'paused') cover('老師暫停了遊戲', '先看大螢幕，等一下繼續。'); else if (s === 'finished') { let rank = 0; try { rank = JSON.parse(g.st || '{}')[this.seat] || 0; } catch { /* 略過 */ } const t = this.tally; cover('這節課結束了', `${name}${rank ? `　全班第 <b>${rank}</b> 名` : ''}<br>答對 <b>${t.ok}</b>／${t.q} 題，答題得到 <b>${t.xp}</b> 經驗值<br>打倒 ${t.kill} 隻怪物，找到 ${t.sec} 個秘密<br><small>${esc(this.me.where)}</small>`); } else cover('');
    this.change();
  }
  add(o) { for (const k in o) this.tally[k] += o[k]; this.report(); }
  /* 給老師頁看的摘要：最多每秒一次 */
  report(w) { Object.assign(this.who, w); if (this.t || !this.gid) return; this.t = setTimeout(() => { this.t = 0; if (!this.gid || !this.active) return; this.net.set(`chMe/${this.room}/${this.uid}`, { s: this.seat, t: this.net.TS, gid: this.gid, ...this.who, ...this.tally }).catch(e => console.warn('摘要', e?.message || e)); }, 1000); }
  log(q, unit, level, value) { this.net.set(`chLog/${this.room}/${this.uid}/${this.gid}/${this.tally.q}`, { s: this.seat, q: q.prompt.slice(0, 300), a: q.answer, c: value, u: unit.slice(0, 40), d: level, at: this.net.TS }).catch(e => console.warn('作答紀錄', e?.message || e)); }
}
