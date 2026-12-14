/* 礦車競速 — 速度規則（教室版加的部分）
   RaceLane：原版 QuizLane 再加「答錯懲罰」：0.5 秒內掉 10 km/h，再慢慢回到該 JET 等級的速度；
             連錯會一直往下掉，最低 0 km/h。答對（噴射等級提高）就照原版很快加速回去。逾時、用提示用到時間歸零都算答錯。
   TeamCart／TeamRace：分組競賽。每組一台礦車，組員每答一題就是一筆事件 { t(出發後幾秒), ok, b(加速秒數) }；
             每台平板與大螢幕都用同一份事件、同一個步長重算，算出來的組車位置一樣，不必再傳位置。 */
import { QuizLane } from '../engine/quiz-race.js?v=23';

export const PENALTY_KMH = 10;      // 答錯一次掉多少
const DROP_RATE = PENALTY_KMH / .5; // 0.5 秒掉完
const RECOVER_RATE = 1.2;           // 答錯後回復的加速度（km/h 每秒）：慢慢回來，連錯才會越掉越多

function penalise(lane) { lane.dropLeft = (lane.dropLeft || 0) + PENALTY_KMH; lane.slow = true; }
function drive(lane, dt, length, tick) {
  if (lane.finished === null && lane.dropLeft > 0) {
    const d = Math.min(lane.dropLeft, DROP_RATE * dt);
    lane.dropLeft -= d;
    lane.driveSpeed = Math.max(0, lane.driveSpeed - d);
    lane.speed = lane.driveSpeed + lane.cloudBonus;
  }
  const tier = lane.tier;
  if (lane.slow) lane.rate = lane.dropLeft > 0 ? 0 : RECOVER_RATE;
  tick(dt, length);
  if (lane.tier > tier) lane.slow = false;   // 答對升級：原版的快速加速接手
}

export class RaceLane extends QuizLane {
  settle(choice) {
    const r = super.settle(choice);
    if (r && !r.ok) penalise(this);
    return r;
  }
  tick(dt, length) { drive(this, dt, length, (a, b) => super.tick(a, b)); }
}

/* ---------- 分組競賽 ---------- */
export const TEAM_STEP = 1 / 30;
const CHECKPOINT = 2;   // 每 2 秒存一次狀態，晚到的事件只要從前一個存檔重算

class TeamCart extends RaceLane {
  constructor(caps) {
    super([], 40, caps, 0);
    this.until = Infinity;   // 組車不出題，只吃事件
    this.ei = 0;             // 下一筆要套用的事件
  }
  apply(ev) {
    if (this.finished !== null) return;
    if (ev.ok) {
      if (ev.b > 0) this.ends.push(Math.max(this.ends.at(-1) ?? this.clock, this.clock) + ev.b);
    } else penalise(this);
  }
  snapshot() { return { ...this, ends: this.ends.slice() }; }
  restore(s) { Object.assign(this, s); this.ends = s.ends.slice(); }
}

/* events：每組一個陣列 [{ id, t, ok, b, uid }]，依 t 排序 */
export class TeamRace {
  constructor(caps, length) {
    this.caps = caps; this.length = length;
    this.events = [[], [], []];
    this.carts = [0, 1, 2].map(() => new TeamCart(caps));
    this.saves = [[], [], []];
  }
  /* raw：rrTeam/{room}/{rid} 的內容 { uid: { n: { g, t, ok, b } } } */
  setRaw(raw) {
    const lists = [[], [], []];
    for (const [uid, items] of Object.entries(raw || {})) for (const [n, e] of Object.entries(items || {})) {
      if (!e || ![0, 1, 2].includes(e.g) || !Number.isFinite(Number(e.t))) continue;
      lists[e.g].push({ id: uid + '/' + n, uid, t: Number(e.t), ok: !!e.ok, b: Math.max(0, Number(e.b) || 0) });
    }
    for (let g = 0; g < 3; g++) {
      const list = lists[g].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const old = this.events[g];
      // 找出第一筆不一樣的事件，從它之前的存檔重算
      let i = 0;
      while (i < old.length && i < list.length && old[i].id === list[i].id) i++;
      this.events[g] = list;
      if (i === old.length && i === list.length) continue;
      const cart = this.carts[g], t = i < list.length ? list[i].t : Infinity;
      if (cart.ei > i || (i < list.length && t < cart.clock)) this.rewind(g, Math.min(t, i < old.length ? old[i].t : Infinity), i);
    }
  }
  rewind(g, t, firstChanged) {
    const saves = this.saves[g];
    while (saves.length && (saves.at(-1).clock > t || saves.at(-1).ei > firstChanged)) saves.pop();
    const cart = this.carts[g];
    if (saves.length) cart.restore(saves.at(-1));
    else { this.carts[g] = new TeamCart(this.caps); }
  }
  /* 算到出發後 t 秒 */
  advance(t) {
    for (let g = 0; g < 3; g++) {
      const cart = this.carts[g], list = this.events[g], saves = this.saves[g];
      let budget = 40000;
      while (cart.clock + TEAM_STEP <= t && budget-- > 0) {
        while (cart.ei < list.length && list[cart.ei].t <= cart.clock + 1e-9) cart.apply(list[cart.ei++]);
        if (Math.floor((cart.clock + TEAM_STEP) / CHECKPOINT) > Math.floor(cart.clock / CHECKPOINT)) saves.push(cart.snapshot());
        if (cart.finished !== null) { cart.clock += TEAM_STEP; cart.coast(TEAM_STEP); continue; }
        cart.tick(TEAM_STEP, this.length);
        if (cart.finished !== null) cart.clock = Math.max(cart.clock, cart.finished);
      }
    }
  }
  /* 畫面用：組車在 t 秒時的狀態（步與步之間用速度補，畫面才不會一頓一頓） */
  state(g, t) {
    const c = this.carts[g];
    const extra = c.finished === null ? Math.max(0, Math.min(TEAM_STEP * 2, t - c.clock)) * c.speed / 3.6 : 0;
    return {
      distance: Math.min(this.length + 60, c.distance + c.coastDistance + extra), speed: c.speed, tier: c.boostTier,
      finished: c.finished, coast: c.coastTime
    };
  }
  /* 這組最近一位答對的人（大螢幕用他的動物當駕駛） */
  lastScorer(g, t) {
    const list = this.events[g];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ok && list[i].t <= t) return list[i];
    return null;
  }
  /* 每位組員答對幾題 */
  tally() {
    const m = new Map();
    for (const list of this.events) for (const e of list) {
      const r = m.get(e.uid) || { ok: 0, n: 0 };
      r.n++; if (e.ok) r.ok++;
      m.set(e.uid, r);
    }
    return m;
  }
}
