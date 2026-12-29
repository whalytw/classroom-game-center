/* 同圖的同伴：畫出來、收送位置、怪物狀態同步。位置只在開始走、跳、停的時候和移動中每 0.2 秒送一次；圖上沒有別人就不送 */
import { Pet, PETS } from './ch-actor.js?v=ch4';
import { liftAt } from './ch-map.js?v=ch4';
import { under } from './ch-ui.js?v=ch4';
const ON = 1, FIGHT = 2, HOUSE = 4, BUSY = 8, FAINT = 16, FLY = 32, RIGHT = 64, WING = 128, LAG = .22, GAP = 1.02, clock = () => performance.now() / 1000;
export const packPos = (p, o) => [Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.vx * 10), Math.round(p.vy * 10), (p.on ? ON : 0) | (o.fight ? FIGHT : 0) | (o.house ? HOUSE : 0) | (o.busy ? BUSY : 0) | (o.faint ? FAINT : 0) | (p.fly && p.fuel > 0 ? FLY : 0) | (p.face > 0 ? RIGHT : 0) | (p.wing ? WING : 0), o.n, o.t, o.lift].join();
export const readPos = s => { const a = String(s).split(',').map(Number); return a.length < 8 || a.some(v => !Number.isFinite(v)) ? null : { x: a[0] / 100, y: a[1] / 100, vx: a[2] / 10, vy: a[3] / 10, f: a[4], n: a[5], hit: a[6], lift: a[7] }; };
export const packMobs = ms => ms.map(m => [Math.round(m.x * 10), Math.round(m.y * 10), Math.max(0, Math.ceil(m.hp)), m.face > 0 ? 1 : 0, m.mad ? m.tg : ''].join()).join('|');
export const readMobs = s => s ? s.split('|').map(x => { const a = x.split(','); return { x: a[0] / 10, y: a[1] / 10, hp: Number(a[2]) || 0, face: a[3] === '1' ? 1 : -1, tg: a[4] === '' ? -1 : Number(a[4]) }; }) : [];
const packHits = o => Object.entries(o).map(([i, d]) => `${i}:${d}`).join(), readHits = s => Object.fromEntries(String(s || '').split(',').filter(Boolean).map(x => x.split(':').map(Number)));
/* 兩次回報之間用速度補成平滑的曲線，跳躍的弧線才不會變成折線 */
function blend(a, b, t) {
  const d = b.t - a.t, k = Math.max(0, Math.min(1, (t - a.t) / d)); if (Math.hypot(b.x - a.x, b.y - a.y) > 6) return k < 1 ? a : b; const k2 = k * k, k3 = k2 * k, h1 = 2 * k3 - 3 * k2 + 1, h2 = k3 - 2 * k2 + k, h3 = 3 * k2 - 2 * k3, h4 = k3 - k2, s = d < .5 ? d : 0, c = (p, v, q, w) => h1 * p + h2 * v * s + h3 * q + h4 * w * s;
  return { ...(k < .5 ? a : b), x: c(a.x, a.vx, b.x, b.vx), y: c(a.y, a.vy, b.y, b.vy), vx: a.vx + (b.vx - a.vx) * k, vy: a.vy + (b.vy - a.vy) * k };
}
class Mate {
  constructor(o, u) { this.u = u; this.o = o; this.buf = []; this.z = 0; this.n = null; this.pet = new Pet(o.scene); this.pet.arm(); this.el = document.createElement('div'); this.el.className = 'nm mate'; this.el.hidden = true; o.box.append(this.el); this.p = { x: 0, y: 0, vx: 0, vy: 0, on: true, face: 1, fly: false, fuel: 1 }; }
  info(i) { this.lv = i.l; const k = PETS.some(p => p[0] === i.k) ? i.k : 'Fox'; if (k !== this.kind) { this.kind = k; this.pet.set(k); } }
  push(s, M, t) { const v = readPos(s); if (!v) return; const now = clock(), last = this.buf.at(-1); v.t = now; v.raw = s; const l = M.lift[v.lift]; if (l) v.off = v.x - liftAt(l, t)[0]; if (last && now - last.t > .5) this.buf.push({ ...last, t: now - .2 }); this.buf.push(v); if (this.buf.length > 12) this.buf.shift(); }
  at(t) { const B = this.buf; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; if (b && t > a.t) return blend(a, b, t); const e = b || a.f & ON && !a.vx ? 0 : Math.max(0, Math.min(.12, t - a.t)); return e ? { ...a, x: a.x + a.vx * e, y: a.y + (a.f & ON ? 0 : a.vy * e) } : a; }
  free() { this.pet.g.removeFromParent(); this.pet.blob.removeFromParent(); this.el.remove(); }
}
export class Team {
  /* o：{ scene, box, fx, F, room, snd } */
  constructor(o) { this.o = o; this.L = new Map(); this.base = {}; this.atk = 0; this.tgt = 0; this.sent = {}; this.mobT = 0; this.mobSig = ''; this.first = true; }
  reset(M) { this.M = M; for (const m of this.L.values()) m.free(); this.L.clear(); this.base = {}; this.sent = {}; this.mobT = 0; this.mobSig = ''; this.first = true; this.gotT = 0; this.o.F.host = true; }
  /* 進圖時先放好怪物目前的樣子 */
  start(mob) { readMobs(mob).forEach((v, i) => { const m = this.o.F.m[i]; if (!m) return; m.hp = Math.min(m.max, v.hp); if (v.hp > 0) { m.x = m.nx = v.x; m.y = m.ny = v.y; } }); const { F, room } = this.o; F.me = room.slot; F.host = room.host; }
  swing(kind, m) { this.atk = (this.atk + 1) % 500; this.tgt = m.i + (kind === 'bow' ? 100 : 0); }
  seats() { const { room, F } = this.o, on = new Set(room.mates.map(s => s.u)); for (const [u, m] of this.L) if (!on.has(u)) { m.free(); this.L.delete(u); } for (const s of room.mates) { let m = this.L.get(s.u); if (!m) this.L.set(s.u, m = new Mate(this.o, s.u)); m.id = s.n; m.seat = s.s; } this.role(); this.sent = {}; if (this.table) this.pos(this.table); F.me = room.slot; }
  role() { const { F, room } = this.o, h = room.host; if (h && !F.host) for (const m of F.m) { m.wait = Math.random(); m.go = m.x; m.left = 0; } F.host = h; }
  pos(T) { this.table = T; for (const [u, m] of this.L) { const v = T[u]; if (!v) continue; if (v.i) m.info(v.i); if (v.p && v.p !== m.buf.at(-1)?.raw) { m.push(v.p, this.M, this.t || 0); } } }
  /* 收到怪物狀態與大家的傷害 */
  data(mob, hit) {
    const { F, room } = this.o; this.role();
    if (!F.host && mob) { const now = clock(), gap = Math.max(.2, Math.min(.65, now - (this.gotT || now - .5))); if (mob !== this.mobIn) { this.mobIn = mob; this.gotT = now; readMobs(mob).forEach((v, i) => { const m = F.m[i]; if (!m) return; if (v.hp <= 0) { if (m.hp > 0) F.kill(m); return; } m.hp = Math.min(m.max, v.hp); m.mad = v.tg >= 0; m.tg = v.tg; m.face = v.face; m.nx = v.x; m.ny = v.y; if (Math.abs(v.x - m.x) > 4 || Math.abs(v.y - m.y) > 3) { m.x = v.x; m.y = v.y; } m.vx = Math.abs(v.x - m.x) > .08 ? v.x - m.x : 0; m.left = gap; }); } }
    for (const u of Object.keys(this.base)) if (!hit[u]) delete this.base[u];
    for (const [u, s] of Object.entries(hit)) { if (u === room.uid) continue; const old = this.base[u] || {}, v = this.base[u] = readHits(s), by = this.L.get(u)?.id ?? room.mates.find(x => x.u === u)?.n; if (this.first || !F.host || by === undefined) continue; for (const i in v) { const d = v[i] - (old[i] || 0); if (d > 0 && F.m[i]) { F.m[i].flash = .12; F.apply(F.m[i], d, by); } } } this.first = false;
  }
  deal() { this.o.room.sendHit(packHits(this.o.F.dealt)); }
  /* 每一格畫面：送出自己的位置與怪物，畫同伴 */
  update(dt, p, st, proj, W, q) {
    const { F, room, fx, snd } = this.o, now = clock(), M = this.M; this.t = p.t; if (!M || !room.key) return;
    if (this.L.size) {
      const s = this.sent, lift = p.on && p.ride?.sec ? M.lift.indexOf(p.ride) : -1, key = [lift, Math.sign(Math.round(p.vx)), p.on, st.fight, st.house, st.busy, st.faint, p.fly, p.face, this.atk].join(), far = Math.hypot(p.x - (s.x ?? 1e9), p.y - (s.y ?? 1e9)), ago = now - (s.at || 0);
      if ((key !== s.key && ago > .07) || (far > .03 && ago > .2 && !(lift >= 0 && Math.abs(p.vx) < .3 && ago < 1))) { room.sendPos(packPos(p, { ...st, n: this.atk, t: this.tgt, lift })); this.sent = { key, x: p.x, y: p.y, at: now }; }
    }
    /* 怪物由主機平板送出；只有自己時，體力變了才存 */
    if (F.host && !this.first && F.m.length) { const mad = F.m.some(m => m.mad && m.hp > 0), hp = F.m.map(m => Math.ceil(m.hp)).join(); if (now - this.mobT > (this.L.size ? mad ? .25 : .5 : 1.5) && (this.L.size || hp !== this.mobSig)) { this.mobT = now; if (this.L.size || this.mobSig) room.sendMob(packMobs(F.m)); this.mobSig = hp; } }
    let k = 0; F.mates = []; this.push = 0;
    for (const m of this.L.values()) {
      k++; if (!m.buf.length || !m.kind) { m.pet.g.visible = m.pet.blob.visible = false; m.el.hidden = true; continue; } const v = m.at(now - LAG), l = M.lift[v.lift]; let { x, y } = v; if (l) { const a = liftAt(l, p.t); y = a[2]; x = a[0] + v.off; }
      const f = v.f, d = m.p, hide = !!(f & HOUSE); Object.assign(d, { x, y, vx: v.vx, vy: v.vy, on: !!(f & ON), face: f & RIGHT ? 1 : -1, fly: !!(f & FLY) }); if (m.n !== null && m.n !== v.n) { const i = v.hit % 100, t = F.m[i], bow = v.hit >= 100; m.pet.hit(bow ? 'bow' : 'sword'); if (t) { if (bow) fx.arrow(x, y + .55, t, () => {}); m.side = Math.sign(t.x - x); if (Math.abs(x - p.x) < 12) snd[bow ? 'bow' : 'sword'](); } } m.n = v.n;
      const off = !!(f & (HOUSE | BUSY | FAINT)); F.mates.push({ id: m.id, x, y, off }); m.pet.wings(!!(f & WING)); m.pet.update(d, x, y, dt, q, !!(f & FIGHT), under(M, x, y, p.t, true), f & FIGHT ? m.side || 0 : 0); if (f & FAINT) m.pet.body.rotation.z = -1.4 * d.face; m.pet.g.visible = !hide; if (hide) m.pet.blob.visible = false;
      /* 錯身而過時同伴走在後面；兩個人都停下來就往旁邊讓開，不會疊在一起 */
      const dx = p.x - x, dy = p.y - y, by = !hide && Math.abs(dy) < 1.1 && Math.abs(dx) < GAP + .35; m.z += ((by ? -1.15 - .02 * k : 0) - m.z) * Math.min(1, dt * 14); m.pet.g.position.z = m.z; m.pet.blob.position.z = m.z;
      const lap = by && Math.abs(dx) < GAP && Math.abs(dy) < .3 && p.on && d.on && !st.dir && Math.abs(p.vx) < .5 && Math.abs(d.vx) < .3 && !st.house; m.lap = lap ? Math.min(1, (m.lap || 0) + dt) : Math.max(0, (m.lap || 0) - dt / 2);
      m.still = Math.abs(x - (m.px ?? x)) < .002 ? (m.still || 0) + dt : 0; m.px = x;
      /* 先由後進來的人讓開；擠了半秒還沒讓開（旁邊是史萊姆或平台邊緣），就兩個人一起往兩邊退。
         看到的同伴位置晚了約 0.4 秒：同伴也在移動時用位置判斷左右，兩個人會往同一邊滑個不停，所以只有同伴站定時才看位置，其他時候固定依位子順序分左右 */
      if (lap && (room.slot > m.id || off || m.lap > .5)) { const near = off || (m.still > .5 && m.lap <= .5), s = near && Math.sign(dx) || (room.slot > m.id ? 1 : -1), ok = a => Math.abs(under(M, p.x + a * .75, p.y, p.t, p.wing) - p.y) < .25, a = ok(s) ? s : near && ok(-s) ? -s : 0; this.push += a * 2.6 * Math.min(1, (GAP - Math.abs(dx)) / .25 + .1); }
      const [sx, sy] = proj(x, y + 1.45), side = sx < 24 ? -1 : sx > W - 24 ? 1 : 0, txt = side ? `${side < 0 ? '◀ ' : ''}${m.seat} 號${side > 0 ? ' ▶' : ''}` : `${m.seat} 號　Lv ${m.lv}${f & BUSY ? '　選單中' : ''}`; m.el.hidden = hide; const up = side || Math.abs(dx) > 2.4 && ![...this.L.values()].some(o => o !== m && o.id < m.id && Math.abs(o.p.x - x) < 2.4 && Math.abs(o.p.y - y) < 1) ? 0 : 22 * k; if (m.txt !== txt) m.el.textContent = m.txt = txt; m.el.classList.toggle('edge', !!side); m.el.style.transform = side ? `translate(${side < 0 ? 10 : W - 10}px,${Math.max(150, Math.min(innerHeight - 250, sy))}px) translate(${side < 0 ? 0 : -100}%,-50%)` : `translate(${sx}px,${sy - up}px) translate(-50%,-100%)`;
    }
  }
  /* 離開前把怪物最後的樣子留給下一位 */
  bye() { const { F, room } = this.o; if (F.host && F.m.length && room.key) room.sendMob(packMobs(F.m)); }
}
