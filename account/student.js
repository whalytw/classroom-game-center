/* 學生的個人紀錄：老師開房間時選了班級，學生選完座號再輸入自己的 4 位數密碼，紀錄就跟著「班級＋座號」走，哪一台平板都一樣。
   不想登入可以用路人模式。沒有選班級的房間照舊，不會問密碼。需要規則 v23。說明見 account/README.md
     const me = await openProfile({ net, uid, room, pass, seat });   // 進遊戲前；一定會有結果，連不上時學生可以選路人模式
     const d = me.load('tilt'); me.save('tilt', d);                  // 讀出上次的紀錄、存回去（自動合併寫入）
     box.append(me.chip());                                           // 「高一甲 7 號・紀錄已保存」與登出 */
const CSS = `
.ac-back { position: fixed; inset: 0; z-index: 900; display: grid; place-items: center; overflow: auto; padding: 10px; background: radial-gradient(circle at 30% 20%, #1d3a63, #081120 75%); color: #eef5ff; font: 700 17px/1.5 "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif; }
.ac-back.in { position: absolute; z-index: 5; }
.ac-card { display: grid; grid-template-columns: minmax(230px, 300px) 264px; gap: 14px 34px; align-items: center; padding: 22px 30px; border: 1px solid #ffffff2e; border-radius: 22px; background: #12264a; box-shadow: 0 24px 70px #0008; }
.ac-card h2 { margin: 0; white-space: pre-line; font-size: 1.35rem; line-height: 1.4; } .ac-card h2 b { color: #ffd34d; font-size: 1.7rem; }
.ac-card p { margin: 6px 0 0; font-weight: 500; font-size: .95rem; color: #bcd0ec; }
.ac-dots { display: flex; gap: 14px; margin: 14px 0 8px; } .ac-dots i { width: 22px; height: 22px; border-radius: 50%; border: 3px solid #7fa8dc; } .ac-dots i.on { background: #ffd34d; border-color: #ffd34d; }
.ac-dots.bad { animation: ac-no .35s; } @keyframes ac-no { 25% { transform: translateX(-9px); } 75% { transform: translateX(9px); } }
.ac-say { min-height: 3em; font-size: 1rem; color: #ffd98a; } .ac-say.ok { color: #9df5bd; }
.ac-keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
.ac-back button { min-height: 56px; border: 1px solid #ffffff38; border-radius: 14px; background: #24487d; color: #fff; font: inherit; font-size: 1.5rem; font-weight: 800; cursor: pointer; touch-action: manipulation; }
.ac-back button:active { background: #3a6cb3; } .ac-back button:disabled { opacity: .4; cursor: default; }
.ac-back button.word { font-size: 1rem; } .ac-back .guest { min-height: 46px; width: 100%; font-size: 1rem; background: transparent; border-color: #7fa8dc; color: #cfe2fb; }
.ac-back button:focus-visible, .ac-chip button:focus-visible { outline: 3px solid #ffd34d; outline-offset: 2px; }
@media (max-width: 640px) { .ac-card { grid-template-columns: 264px; padding: 18px 20px; } }
@media (max-height: 430px) { .ac-card { padding: 12px 24px; } .ac-back button { min-height: 48px; } .ac-back .guest { min-height: 40px; } .ac-dots { margin: 8px 0 4px; } .ac-card p { font-size: .88rem; } }
.ac-chip { margin: 0 0 10px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 8px 7px 12px; border-radius: 12px; background: #ffffff14; font: 700 .92rem/1.4 "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif; color: #dbe8fa; }
.ac-chip button { flex: none; min-height: 34px; padding: 0 12px; border: 1px solid #ffffff4d; border-radius: 9px; background: #24487d; color: #fff; font: inherit; cursor: pointer; }`;
const style = () => { if (!document.getElementById('acCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'acCss', textContent: CSS })); };
const sleep = ms => new Promise(r => setTimeout(r, ms)), denied = e => e?.code === 'PERMISSION_DENIED' || /permission/i.test(e?.message || '');
export const GAMES = ['tilt', 'rail', 'railrun', 'cube'];   // 有個人紀錄的遊戲（railrun 是礦車的幽靈車、cube 是方塊勇者）
export async function pinHash(cid, seat, pin) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`cgc|${cid}|${seat}|${pin}`)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

/* ---------- 密碼畫面 ----------
   check(密碼, 是不是設定) 回傳 { ok }、{ say 訊息, wait 要等幾秒 } 或 { again 改成輸入 }；結果：'in' 或 'guest' */
export function pinPad({ cls, seat, first, check, say: hint = '', host = document.body }) {
  style(); return new Promise(done => {
    const box = document.createElement('section'); box.className = 'ac-back' + (host === document.body ? '' : ' in'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '輸入密碼');
    box.innerHTML = `<div class="ac-card"><div><h2></h2><p class="tip"></p><div class="ac-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="ac-say" role="status"></div><button type="button" class="guest" data-k="guest">🚶 路人模式（不留紀錄）</button></div><div class="ac-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" class="word" data-k="all">清除</button><button type="button" data-k="0">0</button><button type="button" class="word" data-k="del" aria-label="刪除一個">⌫</button></div></div>`; host.append(box);
    const h2 = box.querySelector('h2'), tip = box.querySelector('.tip'), dots = box.querySelector('.ac-dots'), say = box.querySelector('.ac-say'), pads = [...box.querySelectorAll('.ac-keys button')]; let pin = '', once = '', busy = false, setup = first, over = false;
    const head = () => { h2.replaceChildren(`${cls} `, Object.assign(document.createElement('b'), { textContent: `${seat} 號` })); h2.append(document.createElement('br'), !setup ? '請輸入你的 4 位數密碼' : once ? '再輸入一次，確認密碼' : '第一次使用\n請設定 4 位數密碼'); tip.textContent = setup ? '以後在任何一台平板，都用這個密碼找回你的紀錄。請不要用手機或提款卡的密碼。' : '忘記密碼時，請老師幫你重設。'; };
    const draw = () => { [...dots.children].forEach((d, i) => d.classList.toggle('on', i < pin.length)); pads.forEach(b => { b.disabled = busy; }); };
    const talk = (t, ok) => { say.textContent = t || ''; say.classList.toggle('ok', !!ok); }, shake = () => { dots.classList.remove('bad'); void dots.offsetWidth; dots.classList.add('bad'); };
    const finish = v => { over = true; removeEventListener('keydown', key, true); box.remove(); done(v); };
    async function full() {
      if (setup && !once) { once = pin; pin = ''; head(); talk(''); draw(); return; }
      if (setup && once !== pin) { once = pin = ''; head(); talk('兩次輸入的不一樣，請重新設定。'); shake(); draw(); return; }
      busy = true; talk('確認中…', true); draw(); let r; try { r = await check(pin, setup); } catch (e) { console.warn('登入', e); r = { say: '連線不順，請再試一次；急著開始可以先用路人模式。' }; } if (over) return;
      if (r.ok) { talk(setup ? '設定好了！' : '找到你的紀錄了！', true); await sleep(500); if (!over) finish('in'); return; }
      pin = once = ''; if (r.again) setup = false; head(); shake(); draw(); for (let s = r.wait || 0; s > 0 && !over; s--) { talk(`${r.say} 請等 ${s} 秒再試。`); await sleep(1000); } if (over) return; talk(r.wait ? '可以再試一次了。' : r.say); busy = false; draw();
    }
    function press(k) { if (k === 'guest') { finish('guest'); return; } if (busy) return; if (k === 'del') pin = pin.slice(0, -1); else if (k === 'all') pin = ''; else if (pin.length < 4) pin += k; draw(); if (pin.length === 4 && /^\d$/.test(k)) { busy = true; setTimeout(() => { busy = false; if (!over) full(); }, 120); } }
    const key = e => { if (e.isComposing) return; const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'del' : ''; if (k) { e.preventDefault(); e.stopPropagation(); press(k); } }; if (host === document.body) addEventListener('keydown', key, true);
    box.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) press(b.dataset.k); }; head(); draw(); talk(hint); box.close = () => { if (!over) finish('guest'); };
  });
}

/* ---------- 個人紀錄 ---------- */
class Profile {
  /* kind：'class' 已登入、'guest' 路人、'room' 房間沒有選班級（照舊存在這台平板，依房號和座號分開） */
  constructor(o, kind) { Object.assign(this, o, { kind, data: {}, dirty: new Set(), flying: false }); if (kind === 'class') { const f = () => { if (document.visibilityState === 'hidden') this.flush(); }; document.addEventListener('visibilitychange', f); addEventListener('pagehide', () => this.flush()); } }
  get base() { return `classRec/${this.cid}/${this.seat}`; }
  get box() { return this.kind === 'guest' ? sessionStorage : localStorage; }
  key(g) { return `cgcMe.${g}.${this.room}.${this.seat}`; }
  async fetch() { for (const g of GAMES) { const v = await this.net.get(`${this.base}/${g}`); if (!v) continue; try { this.data[g] = JSON.parse(v.d); } catch { console.warn('紀錄格式不對', g); } } }
  load(g) { if (this.kind === 'class') return this.data[g] ? structuredClone(this.data[g]) : null; try { return JSON.parse(this.box.getItem(this.key(g)) || 'null'); } catch { return null; } }
  save(g, d) { if (this.kind !== 'class') { try { this.box.setItem(this.key(g), JSON.stringify(d)); } catch { /* 存不進去就只在這次有效 */ } return; } this.data[g] = structuredClone(d); this.dirty.add(g); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 1500); }
  async flush() {
    if (this.flying || !this.dirty.size) return; clearTimeout(this.timer); const L = [...this.dirty]; this.dirty.clear(); this.flying = true; let bad = false;
    for (const g of L) try { await this.net.set(`${this.base}/${g}`, { d: JSON.stringify(this.data[g]), at: this.net.TS }); } catch (e) { bad = true; this.dirty.add(g); console.warn('紀錄存不進去', e?.message || e); }
    this.flying = false; this.state(bad ? '紀錄暫時存不進去，會再試' : '紀錄會自動保存'); if (this.dirty.size) this.timer = setTimeout(() => this.flush(), bad ? 8000 : 300);
  }
  state(t) { this.note = t; this.texts?.forEach(e => { e.textContent = this.label(); }); }
  label() { return this.kind === 'class' ? `📒 ${this.cls} ${this.seat} 號｜${this.note || '紀錄會自動保存'}` : '🚶 路人模式｜這次不留紀錄'; }
  /* 紀錄存在哪裡的說明 */
  get where() { return this.kind === 'class' ? '紀錄跟著你的班級和座號，換平板也找得到。' : this.kind === 'guest' ? '路人模式：關掉網頁後紀錄就消失。' : '紀錄存在這台平板，只在這個房間有效。'; }
  /* busy()：正在比賽時不能登出 */
  chip(busy = () => false) { const el = document.createElement('div'); el.className = 'ac-chip'; el.hidden = this.kind === 'room'; if (el.hidden) { el.style.display = 'none'; return el; } style(); const text = Object.assign(document.createElement('span'), { textContent: this.label() }); (this.texts ||= []).push(text); const b = Object.assign(document.createElement('button'), { type: 'button', textContent: this.kind === 'class' ? '登出' : '登入' }); b.onclick = () => { if (busy()) { text.textContent = `比賽結束後才能${b.textContent}`; setTimeout(() => { text.textContent = this.label(); }, 2500); return; } b.disabled = true; this.leave(); }; el.append(text, b); return el; }
  /* 老師釋放座號：這台平板不再算登入 */
  forget() { try { sessionStorage.removeItem(guestKey(this)); } catch { /* 略過 */ } if (this.kind === 'class') return this.net.remove(`classIn/${this.cid}/${this.uid}`).catch(() => {}); }
  /* 登出或改成登入：回到輸入密碼的畫面 */
  async leave() { await Promise.race([this.flush(), sleep(2500)]); sessionStorage.removeItem(guestKey(this)); if (this.kind === 'guest') for (const g of GAMES) sessionStorage.removeItem(this.key(g)); if (this.kind === 'class') await this.net.remove(`classIn/${this.cid}/${this.uid}`).catch(() => {}); location.reload(); }
}
const guestKey = o => `cgcMe.guest.${o.room}.${o.seat}`;

export async function openProfile({ net, uid, room, pass, seat, host }) {
  const cid = pass?.cls, cls = pass?.clsName || '', o = { net, uid, room, seat, cid, cls }; if (!cid) return new Profile(o, 'room');
  const guest = () => { try { sessionStorage.setItem(guestKey(o), '1'); } catch { /* 略過 */ } return new Profile(o, 'guest'); }; if (sessionStorage.getItem(guestKey(o))) return new Profile(o, 'guest');
  const me = new Profile(o, 'class'), s = String(seat), P = `classPins/${cid}/${s}`, T = `classTry/${cid}/${s}`, I = `classIn/${cid}/${uid}`;
  const limit = p => Promise.race([p, sleep(9000).then(() => { throw new Error('連線逾時'); })]);
  /* 同一間教室重新整理：不用再輸入 */
  let first = false, off = ''; try { const v = await limit(net.get(I)); if (v?.s === s && v.r === room) { await limit(me.fetch()); return me; } } catch (e) { if (!denied(e)) console.warn(e); }
  try { first = !await limit(net.get(P + '/at')); } catch (e) { console.warn('密碼', e); off = denied(e) ? '老師還沒有開通紀錄功能，請先用路人模式。' : '連線不順，請再試一次；急著開始可以先用路人模式。'; }
  async function check(pin, setup) {
    if (off) { try { const at = await limit(net.get(P + '/at')); off = ''; if (!at !== setup) return { say: at ? '你已經設定過密碼，請輸入原本的密碼。' : '請先設定密碼。', again: !!at }; } catch { return { say: off }; } }
    const h = await pinHash(cid, s, pin);
    if (setup) try { await limit(net.set(P, { h, at: net.TS, r: room })); } catch (e) { if (denied(e)) return { say: '這個座號已經設定過密碼。如果不是你設定的，請找老師重設。', again: true }; throw e; }
    const [t0, n0] = await limit(Promise.all([net.get(T + '/t'), net.get(T + '/n')])), ago = t0 ? net.now() - t0 : 1e9, n = ago > 600000 ? 1 : (n0 || 0) + 1, need = n0 >= 5 ? 30000 : 1000;
    if (ago < need) { if (need > 1000) return { say: '錯太多次了。', wait: Math.ceil((need - ago) / 1000) + 1 }; await sleep(need - ago + 300); }
    await limit(net.set(T, { u: uid, h, t: net.TS, n, r: room }));
    if (net.mock && (await net.get(P + '/h')) !== h) return wrong(n); try { await limit(net.set(I, { s, r: room, t: net.TS })); } catch (e) { if (denied(e)) return wrong(n); throw e; }
    net.remove(T).catch(() => {}); await limit(me.fetch()); return { ok: true };
  }
  const wrong = n => n >= 5 ? { say: '密碼不對。', wait: 30 } : { say: `密碼不對，再試一次。${n >= 3 ? '忘記了可以請老師重設。' : ''}` };
  const r = await pinPad({ cls, seat, first, check, host, say: off }); return r === 'in' ? me : guest();
}
