/* 礦車競速 — 速度規則（教室版加的部分）
   RaceLane：原版 QuizLane 再加
             ・答錯懲罰：0.5 秒內掉 10 km/h，再慢慢回到該 JET 等級的速度；連錯會一直往下掉，最低 0 km/h。
               答對（噴射等級提高）就照原版很快加速回去。逾時、用提示用到時間歸零都算答錯。
             ・題目難度：連對 3 題升一級（簡單→中等→困難），連錯 2 題降一級（原版是答錯一題就打回最簡單）。
             ・噴射五級：JET 4、5（原版最多 JET 3）。
             ・加速秒數：前一半時間答對＝剩餘秒數的 30～50%，後一半時間答對＝40～70%（至少 1 秒）；每題隨機，原版是全部。
             ・提示卡：刪掉兩個錯誤選項（最少留兩個選項）。
   TeamCart／TeamRace：分組競賽。每組一台礦車，組員每答一題就是一筆事件 { t(出發後幾秒), ok, b(加速秒數) }；
             每台平板與大螢幕都用同一份事件、同一個步長重算，算出來的組車位置一樣，不必再傳位置。 */
import { QuizLane, shuffle } from '../engine/quiz-race.js?v=23';
import { RIFT_ENTRY, RIFT_EXIT } from '../engine/rift-rules.js?v=30';

export const PENALTY_KMH = 10;      // 答錯一次掉多少
const DROP_RATE = PENALTY_KMH / .5; // 0.5 秒掉完
const RECOVER_RATE = 1.2;           // 答錯後回復的加速度（km/h 每秒）：慢慢回來，連錯才會越掉越多

export const MAX_TIER = 5;                          // JET 1～5
export const BOOST_EARLY = [.3, .5], BOOST_LATE = [.4, .7], BOOST_FLOOR = 1;   // 答對：前一半時間拿剩餘秒數的 30～50%、後一半拿 40～70%（至少 1 秒）
export const LEVEL_UP = 3, LEVEL_DOWN = 2;          // 連對幾題升級、連錯幾題降級
export const LEVELS = ['簡單', '中等', '困難'];

function penalise(lane) { lane.dropLeft = (lane.dropLeft || 0) + PENALTY_KMH; lane.slow = true; }
/* 答對（或火箭蘑菇）：結束「慢慢回復」，用一般的加速度衝回該 JET 等級的速度（已經是 JET 3 時答對也一樣） */
function recover(lane, rate = 12) { lane.dropLeft = 0; lane.slow = false; lane.rate = Math.max(lane.rate || 0, rate); }
/* ---------- 異次元收集品（金幣、糖果、恐龍蛋、羽毛、星星碎片） ----------
   軌道上每隔一段放一排 5 個；經過就吃得到（算個數、有音效）。噴射（JET）中吃到的，每個再加速 +3 km/h（最多 +15），持續 2.5 秒。
   位置只看賽道長度，平板與大螢幕算的一樣；分組時每台組車也照同一個規則重算 */
export const RIFT_EVENT_AT = .55;   // 異次元走到幾成時來一個主題大事件（鯨魚、長頸龍…）
export const GEM_GROUPS = 12, GEM_ROW = 5, GEM_GAP = 5;
const GEM_KMH = 3, GEM_MAX = 15, GEM_SECS = 2.5;
export function gemLayout(length) {
  const a = length * RIFT_ENTRY, span = length * (RIFT_EXIT - RIFT_ENTRY), out = [];
  for (let k = 0; k < GEM_GROUPS; k++) {
    const u = .07 + .86 * k / (GEM_GROUPS - 1);
    for (let j = 0; j < GEM_ROW; j++) out.push(a + u * span + j * GEM_GAP);
  }
  return out;
}
/* 這台車要不要收集品（進不進異次元由頁面決定）；中途接上（重新整理）時，已經過的不算 */
export function setGems(lane, gems) {
  lane.gems = gems || null; lane.gemCount = lane.gemCount || 0; lane.gemJet = lane.gemJet || 0;
  lane.gi = gems ? gems.findIndex(d => d > lane.distance) : 0;
  if (lane.gi < 0) lane.gi = gems.length;
}
function pickGems(lane) {
  const gems = lane.gems;
  if (!gems) return;
  while (lane.gi < gems.length && gems[lane.gi] <= lane.distance) {
    lane.gi++;
    if (lane.finished !== null) continue;
    lane.gemCount++;
    if (lane.boostTier < 1) continue;   // 沒噴射也吃得到，只是不加速
    lane.gemJet++;
    const cur = lane.cloudBonus;
    lane.grantCloudBoost(cur >= GEM_MAX ? cur : Math.min(GEM_MAX, cur + GEM_KMH), Math.max(GEM_SECS, cur ? lane.cloudUntil - lane.clock : 0));
  }
}
function drive(lane, dt, length, tick) {
  if (lane.finished === null && lane.dropLeft > 0) {
    const d = Math.min(lane.dropLeft, DROP_RATE * dt);
    lane.dropLeft -= d;
    lane.driveSpeed = Math.max(0, lane.driveSpeed - d);
    lane.speed = lane.driveSpeed + lane.cloudBonus;
  }
  const tier = lane.tier, all = lane.caps;
  if (lane.slow) lane.rate = lane.dropLeft > 0 ? 0 : RECOVER_RATE;
  // JET 4、5：引擎只認得三級，這裡把它的第三級換成目前等級的速度
  const jet = Math.min(MAX_TIER, lane.ends.filter(e => e > lane.clock + 1e-8).length), up = jet > 3 && jet > lane.jet;
  if (jet > 3) lane.caps = [all[0], all[1], all[jet - 1]];
  if (up) lane.rate = Math.max(0, all[jet - 1] - lane.driveSpeed) / 1.5;
  lane.jet = jet;
  tick(dt, length);
  lane.caps = all;
  if (lane.tier > tier || up) lane.slow = false;   // 答對升級：原版的快速加速接手
  pickGems(lane);
}

export class RaceLane extends QuizLane {
  constructor(...args) {
    super(...args);
    // 原版照題庫檔案的順序出題（同一題型常常連著好幾題）；這裡先洗牌，沒看過的題目仍排在前面
    const recent = args[4] || {};
    this.decks.forEach((levels, i) => levels.forEach((deck, l) => {
      const seen = new Set(recent[this.units[i].topic + '/' + (l + 1)] ?? []);
      deck.cards = [...shuffle(deck.pool.filter(q => !seen.has(q.prompt))), ...shuffle(deck.pool.filter(q => seen.has(q.prompt)))];
    }));
    this.jet = 0;
    this.grade = 1; this.ups = 0; this.downs = 0;   // 題目難度 1～3、目前連對幾題、連錯幾題
  }
  get boostTier() {
    if (this.finished !== null) return 0;
    const first = this.ends.findIndex(end => end > this.clock + 1e-8);
    return first < 0 ? 0 : Math.min(MAX_TIER, this.ends.length - first);
  }
  /* 出題：引擎用「連對幾題」決定難度，這裡換成自己的難度再還原 */
  next() {
    const streak = this.streak;
    this.streak = [0, 0, 2, 3][this.grade];
    super.next();
    this.streak = streak;
    this.asked = this.clock; this.trimmed = false;   // 出題時刻（判斷前一半、後一半時間）
    // 題庫有附「常見錯誤答案」（w）時，選項優先用它們，不夠再用正解加減 1～3
    const { answer, w } = this.question;
    if (w?.length) {
      const near = shuffle(this.options.filter(x => x !== answer)), wrong = shuffle(w.filter(x => x !== answer));
      this.options = shuffle([...new Set([answer, ...wrong.slice(0, this.level + 1), ...near])].slice(0, this.level + 3));
    }
    if (this.trimNext) { this.trimNext = false; this.trim(); }
  }
  /* 提示卡：刪掉兩個錯誤選項（最少留兩個選項）；不在作答時就留給下一題 */
  trim(n = 2) {
    if (this.phase !== 'question' || this.trimmed) { this.trimNext = true; return false; }
    const answer = this.question.answer, cut = Math.max(0, Math.min(n, this.options.length - 2));
    const gone = shuffle(this.options.filter(x => x !== answer)).slice(0, cut);
    this.options = this.options.filter(x => !gone.includes(x));
    this.trimmed = true; this.revision++;
    return true;
  }
  settle(choice) {
    const before = this.clock, r = super.settle(choice);
    if (!r) return r;
    if (r.ok) {
      recover(this);
      if (r.bonus > 0) {   // 加速秒數：前一半時間答對 30～50%、後一半 40～70%（至少 1 秒）
        const early = before - (this.asked ?? before) < this.limit / 2, [lo, hi] = early ? BOOST_EARLY : BOOST_LATE;
        let b = r.bonus * (lo + Math.random() * (hi - lo));
        if (!early) b = Math.max(BOOST_FLOOR, b);
        b = Math.round(b * 100) / 100;
        r.early = early;
        this.ends[this.ends.length - 1] -= r.bonus - b;
        if (this.ends.at(-1) <= Math.max(this.ends.at(-2) ?? before, before)) this.ends.pop();
        r.bonus = b; r.tier = this.boostTier;
        this.feedback = '答對！加速 +' + b.toFixed(1) + ' 秒';
      }
      this.downs = 0;
      if (++this.ups >= LEVEL_UP) { this.ups = 0; if (this.grade < 3) { this.grade++; r.levelled = 1; } }
    } else {
      penalise(this); this.wrongs = (this.wrongs || 0) + 1;   // 逾時、提示用光也算（徽章「全對」用）
      this.ups = 0;
      if (++this.downs >= LEVEL_DOWN) { this.downs = 0; if (this.grade > 1) { this.grade--; r.levelled = -1; } }
    }
    return r;
  }
  tick(dt, length) { drive(this, dt, length, (a, b) => super.tick(a, b)); }
}

/* ---------- 分組競賽 ---------- */
export const TEAM_STEP = 1 / 30;
const CHECKPOINT = 2;   // 每 2 秒存一次狀態，晚到的事件只要從前一個存檔重算

/* 道具：出手後多久打到對方（秒，飛行動畫的時間）、效果在畫面上持續多久 */
export const ITEM_DELAY = { shell: 1.2, banana: 1.5, freeze: 1, ink: .8, lightning: .8, magnet: .6, ghost: 1, slime: 1.2, eagle: 1.4, curse: 1 };
export const CHARGE_SECS = 15;                             // 充電卡：自己隊加速秒數 +15 秒
export const WARP_MIN = 80, WARP_MAX = 120;                // 蟲洞卡：往前傳送 80～120 公尺（第一名減半）
export const DOUBLE_SECS = 20;                             // 雙倍卡：20 秒內全隊答對的加速秒數加倍
export const ITEM_SHOW = { boost: 3, star: 8, rewind: 1.5, magnet: 4, pull: 1.2, banana: 1.4, slip: 1.4, shell: 2.4, freeze: 5, lightning: 6, ink: 5, ghosted: 1.6, steal: 1.6, slime: 1.6, eagle: 2.2, eaglemiss: 1.6, curse: 10,
  charge: 2.2, warp: 2, hint: 1.6, lucky: 1.6, double: DOUBLE_SECS, reflect: 1.8 };
export const ITEM_IDS = ['mushroom', 'star', 'magnet', 'shield', 'rewind', 'banana', 'shell', 'lightning', 'ink', 'freeze', 'ghost', 'slime', 'eagle', 'curse', 'charge', 'warp', 'hint', 'double', 'lucky', 'mirror'];
const SELF_ITEMS = ['star', 'shield', 'rewind', 'charge', 'warp', 'hint', 'double', 'lucky', 'mirror'];
/* 抽卡：每答對幾題一張、手上最多幾張（平板發卡、老鷹找「誰手上有卡」共用） */
export const ITEM_EVERY = 3, HAND_MAX = 2;
/* 道具數值 */
export const SHIELD_SECS = 3;                              // 能量護盾：第一次被攻擊時啟動，3 秒內什麼都擋（閃電除外）
export const CURSE_SECS = 10;                              // 降級卡：JET 等級降一級，持續 10 秒（加速秒數照樣消耗）
export const MUSHROOM_KMH = 15, MUSHROOM_SECS = 3;          // 火箭蘑菇：目前速度再加 15 km/h，3 秒
export const FREEZE_SECS = 5, FREEZE_DROP = 15;            // 冰凍光線：5 秒內每秒掉 15 km/h（最低 0）
export const STEAL_MIN = .1, STEAL_MAX = .2, KEEP_MIN = .3, KEEP_MAX = .5;   // 幽靈卡：偷走 10～20% 的加速秒數，偷到的 30～50% 加給自己隊（都隨機）
export const SLIME_KMH = 5, SLIME_SECS = 1.5, SLIME_RANGE = 150, SLIME_GAP = 8;   // 黏黏卡
export const PEEL_AHEAD = 100;                             // 香蕉皮：落在對方前方 100 公尺，壓到才打滑
/* 答對的加速秒數折減（分組競賽）：這組還有 300 秒以上的加速、而且已經跑超過一半路線時，
   乘上「還沒跑的路線比例」（無條件進位到 10%：剩 43.2% 就乘 50%），折減後不足 1 秒算 1 秒 */
export const TRIM_LEFT = 300, TRIM_DONE = .5;
export function trimBoost(secs, left, done) {
  if (!(secs > 0) || left < TRIM_LEFT || done <= TRIM_DONE) return { secs, k: 1 };
  const k = Math.min(1, Math.max(1, Math.ceil((1 - done) * 10 - 1e-9)) / 10);
  return { secs: Math.max(1, secs * k), k };
}
/* 墨魚汁噴到誰：從那一組作答過的人裡面抽一位（只看作答紀錄與這張卡的代號，每台機器抽到同一人） */
export function inkVictim(answers, use) {
  const who = [...new Set(answers.filter(e => !e.kind && e.t <= use.t).map(e => e.uid))].sort();
  return who.length ? who[Math.floor(seeded(use.id + ':ink')() * who.length)] : null;
}
/* 字串 → 0～1 的亂數產生器（每台機器算出一樣的黏液位置） */
export function seeded(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
/* 黏液落在 from 公尺前方 150 公尺內、彼此不重疊的 5～8 個位置 */
export function slimeSpots(seed, from, length) {
  const rnd = seeded(seed), n = 5 + Math.floor(rnd() * 4), out = [];
  for (let tries = 0; out.length < n && tries < 200; tries++) {
    const d = from + 12 + rnd() * (SLIME_RANGE - 12);
    if (d >= length - 2) continue;
    if (out.every(x => Math.abs(x - d) >= SLIME_GAP)) out.push(d);
  }
  return out.sort((a, b) => a - b);
}
/* 把加速時間線 ends（一層一層接在後面）從最上層（最高 JET 等級）開始扣掉 secs 秒 */
export function cutBoost(ends, now, secs) {
  const live = ends.filter(e => e > now + 1e-8);
  const segs = live.map((e, i) => e - (i ? live[i - 1] : now));
  let left = secs;
  for (let i = 0; i < segs.length && left > 0; i++) { const take = Math.min(segs[i], left); segs[i] -= take; left -= take; }
  const out = [];
  let at = now;
  for (const s of segs) { if (s <= 1e-6) continue; at += s; out.push(at); }
  return out;
}
const boostLeft = (ends, now) => Math.max(0, (ends.filter(e => e > now + 1e-8).at(-1) ?? now) - now);

class TeamCart extends RaceLane {
  constructor(caps, gems = null) {
    super([], 40, caps, 0);
    setGems(this, gems);
    this.until = Infinity;   // 組車不出題，只吃事件
    this.dropLeft = 0; this.slow = false;   // 先給初值：回到更早的存檔時才會一起還原
    this.ei = 0;             // 下一筆要套用的事件
    this.stopUntil = 0; this.resumeRate = 12; this.resume = false; this.capUntil = 0; this.starUntil = 0;
    this.freezeUntil = 0; this.iceSpeed = 0;
    this.curseUntil = 0; this.cursed = false;                    // 降級卡
    this.armed = 0; this.shieldUntil = 0; this.touched = null;   // 護盾：待命幾個、啟動到何時、剛剛有沒有因為壓到黏液而啟動
    this.mods = [];     // 暫時的加減速 [{ k(km/h), until }]：火箭蘑菇 +15、黏液 -5（可疊加）
    this.slimes = [];   // 自己軌道上的黏液 [{ d, at, hit, ignored }]
    this.peels = [];    // 自己軌道上的香蕉皮 [{ d, at, hit, ignored, from, uid }]
  }
  get boostTier() { return Math.max(0, super.boostTier - (this.clock < this.curseUntil ? 1 : 0)); }
  apply(ev) {
    if (this.finished !== null) return;
    if (ev.kind) { this.impact(ev.kind, ev); return; }
    if (ev.ok) {
      if (ev.b > 0) this.ends.push(Math.max(this.ends.at(-1) ?? this.clock, this.clock) + ev.b);
      recover(this);
    } else if (this.clock >= this.starUntil) penalise(this);   // 無敵星星：答錯不減速
  }
  /* 道具打到這台車（或自己用在自己身上） */
  impact(kind, ev = {}) {
    const t = this.clock;
    switch (kind) {
      case 'boost': this.mods.push({ k: MUSHROOM_KMH, until: t + MUSHROOM_SECS }); break;   // 從目前速度再快 15 km/h
      case 'star':   // 無敵：答錯不減速、解凍、黏液纏住的也放開
        this.starUntil = t + 8; this.dropLeft = 0;
        if (this.freezeUntil > t) this.freezeUntil = t;
        this.mods = this.mods.filter(m => m.k > 0);
        this.curseUntil = Math.min(this.curseUntil, t);   // 解除降級
        break;
      case 'shield': this.armed++; break;
      case 'guard': this.armed = Math.max(0, this.armed - 1); this.shieldUntil = t + SHIELD_SECS; break;
      case 'curse': this.curseUntil = t + CURSE_SECS; this.cursed = true; break;
      case 'rewind': {   // 時光倒轉：答錯的減速一筆勾銷
        this.dropLeft = 0; this.slow = false;
        const tier = this.boostTier;
        this.driveSpeed = Math.max(this.driveSpeed, tier ? this.caps[tier - 1] : 60);
        this.speed = this.driveSpeed + this.cloudBonus;
        break;
      }
      case 'magnet': this.grantCloudBoost(20, 4); break;                         // 被磁力拉著跑：4 秒 +20 km/h
      case 'pull': this.dropLeft = (this.dropLeft || 0) + 15; this.slow = true; break;
      case 'shell': this.stopUntil = t + 2; this.resumeRate = 20; break;           // 翻車停 2 秒，再正常出發
      case 'freeze': this.freezeUntil = t + FREEZE_SECS; this.iceSpeed = this.driveSpeed; this.cloudUntil = 0; break;   // 變冰塊：每秒掉 15 km/h
      case 'ghosted': this.ends = cutBoost(this.ends, t, ev.s || 0); break;        // 被幽靈偷走加速秒數（先偷最高等級）
      case 'steal': case 'charge': if (ev.s > .05) this.ends.push(Math.max(this.ends.at(-1) ?? t, t) + ev.s); break;   // 偷到的、充電的加速秒數
      case 'warp': {   // 蟲洞：往前傳送（不會直接傳過終點）；跳過的黏液不算
        const to = Math.min(this.distance + (ev.m || 0), (this.len || Infinity) - .5);
        if (to > this.distance) { this.distance = to; for (const k of ['slimes', 'peels']) this[k] = this[k].filter(s => s.hit !== null || s.d > to); }
        break;
      }
      case 'slime': this.slimes.push(...slimeSpots(ev.seed, this.distance, this.len || Infinity).map(d => ({ d, at: t, hit: null, ignored: false }))); break;
      case 'banana': {   // 香蕉皮落在前方 100 公尺（快到終點時落在終點前）
        const d = Math.min(this.distance + PEEL_AHEAD, (this.len || Infinity) - 5);
        if (d > this.distance) this.peels.push({ d, at: t, hit: null, ignored: false, from: ev.from, uid: ev.uid });
        break;
      }
      case 'lightning': this.capUntil = t + 6; break;                              // 6 秒最高 60 km/h
    }
  }
  tick(dt, length) {
    const t0 = this.clock; this.len = length;
    const stopped = t0 < this.stopUntil, frozen = t0 < this.freezeUntil;
    if (stopped) { this.driveSpeed = 0; this.dropLeft = 0; this.slow = false; this.rate = 0; this.resume = true; this.cloudUntil = 0; }
    else if (frozen) {
      this.iceSpeed = Math.max(0, Math.min(this.iceSpeed, this.driveSpeed) - FREEZE_DROP * dt);
      this.driveSpeed = this.iceSpeed; this.rate = 0; this.resume = true; this.resumeRate = 12;
    } else if (this.resume) { this.resume = false; this.rate = this.resumeRate; }
    if (this.cursed && t0 >= this.curseUntil) { this.cursed = false; if (!this.slow) this.rate = Math.max(this.rate, 12); }   // 詛咒結束：加速回原本的等級
    const caps = this.caps;
    if (this.cursed) this.caps = [60, ...caps.slice(0, -1)];   // 降級：JET 3 只剩 JET 2 的速度…JET 1 等於沒有噴射
    super.tick(dt, length);
    this.caps = caps;
    if (stopped) { this.driveSpeed = 0; this.speed = 0; }
    if (frozen && this.finished === null) { this.driveSpeed = Math.min(this.driveSpeed, this.iceSpeed); this.speed = this.driveSpeed + this.cloudBonus; }
    if (this.clock < this.capUntil && this.driveSpeed > 60) { this.driveSpeed = Math.max(60, this.driveSpeed - 40 * dt); this.speed = this.driveSpeed + this.cloudBonus; }
    if (this.finished !== null) return;
    // 火箭蘑菇、黏液：直接加減在目前速度上（結冰時只有減速的算，翻車停住時都不算）
    if (this.mods.length) {
      this.mods = this.mods.filter(m => m.until > t0 + 1e-9);
      let k = 0;
      for (const m of this.mods) k += frozen && m.k > 0 ? 0 : m.k;
      if (stopped) k = 0;
      k = Math.max(k, -this.speed);
      if (k) {
        this.speed += k;
        this.distance += k * dt / 3.6;
        if (this.distance >= length) {   // 加速時剛好衝線
          const v = Math.max(1, this.speed) / 3.6;
          this.finished = this.clock - (this.distance - length) / v;
          this.finishSpeed = this.speed; this.distance = length; this.phase = 'finished'; this.tier = 0; this.coastTime = 0; this.coastDistance = 0; this.revision++;
          return;
        }
      }
    }
    // 壓到黏液：-5 km/h 纏住 1.5 秒（可疊加）；壓到香蕉皮：打滑掉 15 km/h；無敵星星時直接壓過去
    for (const s of [...this.slimes, ...this.peels]) {
      if (s.hit !== null || s.d > this.distance) continue;
      s.hit = this.clock;
      if (this.clock < this.starUntil) s.ignored = 'star';
      else if (this.clock < this.shieldUntil) s.ignored = 'shield';
      else if (this.armed > 0) { this.armed--; this.shieldUntil = this.clock + SHIELD_SECS; this.touched = this.clock; s.ignored = 'shield'; }   // 黏液也算第一次攻擊：護盾啟動
      else if (this.peels.includes(s)) { this.dropLeft = (this.dropLeft || 0) + 15; this.slow = true; }
      else this.mods.push({ k: -SLIME_KMH, until: this.clock + SLIME_SECS });
    }
  }
  snapshot() { return { ...this, ends: this.ends.slice(), mods: this.mods.map(m => ({ ...m })), slimes: this.slimes.map(x => ({ ...x })), peels: this.peels.map(x => ({ ...x })) }; }
  restore(s) { Object.assign(this, s); this.ends = s.ends.slice(); this.mods = s.mods.map(m => ({ ...m })); this.slimes = s.slimes.map(x => ({ ...x })); this.peels = s.peels.map(x => ({ ...x })); }
}

/* 從作答與使用紀錄推算每個人手上有幾張卡：每答對 3 題一張、最多 2 張（滿了就不發），用掉就少一張 */
function handCounter(answers, uses) {
  const flow = [
    ...answers.flatMap((list, g) => list.filter(e => e.ok).map(e => ({ t: e.t, o: 0, uid: e.uid, g }))),
    ...uses.map(u => ({ t: u.t, o: 1, uid: u.uid, g: u.g }))
  ].sort((a, b) => a.t - b.t || a.o - b.o || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  const m = new Map();
  let i = 0;
  return {
    to(t) {
      for (; i < flow.length && flow[i].t <= t; i++) {
        const e = flow[i], h = m.get(e.uid) || { g: e.g, ok: 0, n: 0 };
        m.set(e.uid, h);
        if (e.o) h.n = Math.max(0, h.n - 1);
        else if (++h.ok % ITEM_EVERY === 0 && h.n < HAND_MAX) h.n++;
      }
    },
    holders: g => [...m].filter(([, h]) => h.g === g && h.n > 0).map(([uid]) => uid).sort(),
    take(uid) { const h = m.get(uid); if (h) h.n = Math.max(0, h.n - 1); }
  };
}

/* events：每組一個陣列 [{ id, t, ok, b, uid }]，依 t 排序 */
export class TeamRace {
  constructor(caps, length) {
    this.caps = caps; this.length = length;
    this.events = [[], [], []];
    this.gems = [null, null, null];   // 每組進異次元才有收集品
    this.carts = [0, 1, 2].map(() => new TeamCart(caps));
    this.saves = [[], [], []];
    this.uses = [];                 // 道具使用紀錄（公告用）[{ id, uid, g, t, it, tg }]
    this.visual = [[], [], []];     // 每台車身上的道具效果 [{ kind, at, until, from, it }]
    this.flights = [];              // 飛行中的道具 [{ it, from, to, launch, at }]
    this.touches = [[], [], []];    // 每組的護盾因為壓到黏液而啟動的時刻（模擬時才知道，知道了就重排道具時間線）
    this.parsed = { uses: [], lists: [[], [], []] };
  }
  /* 把道具使用排成時間線：誰在什麼時候被什麼打到；無敵星星、護盾會擋下攻擊。只看事件（和模擬出來的黏液碰撞時刻），所以每台機器算的都一樣 */
  resolve(uses, answers = [[], [], []]) {
    const acts = [];
    for (const u of uses) {
      const self = kind => acts.push({ at: u.t, g: u.g, kind, use: u });
      const hit = (to, kind) => { acts.push({ at: u.t + ITEM_DELAY[u.it], g: to, kind, use: u, attack: true, src: u.g }); this.flights.push({ it: u.it, from: u.g, to, launch: u.t, at: u.t + ITEM_DELAY[u.it] }); };
      const tg = [0, 1, 2].includes(u.tg) && u.tg !== u.g ? u.tg : null;
      if (u.it === 'mushroom') self('boost');
      else if (SELF_ITEMS.includes(u.it)) self(u.it);
      else if (u.it === 'magnet') { self('magnet'); if (tg !== null) hit(tg, 'pull'); }
      else if (u.it === 'lightning') [0, 1, 2].filter(x => x !== u.g).forEach(x => hit(x, 'lightning'));
      else if (u.it === 'ghost') { if (tg !== null) hit(tg, 'ghosted'); }
      else if (u.it === 'slime') { if (tg !== null) hit(tg, 'slime'); }
      else if (tg !== null) hit(tg, u.it);
    }
    this.touches.forEach((list, g) => list.forEach(at => acts.push({ at, g, kind: 'touch', use: { id: '', g, it: 'shield' } })));
    const order = (a, b) => a.at - b.at || (a.use.id < b.use.id ? -1 : a.use.id > b.use.id ? 1 : 0) || a.g - b.g;
    acts.sort(order);
    const later = x => { const k = acts.findIndex(y => order(y, x) > 0); acts.splice(k < 0 ? acts.length : k, 0, x); };   // 反射回去的攻擊插回時間線
    const star = [0, 0, 0], guard = [0, 0, 0], shields = [[], [], []], mirrors = [[], [], []], impacts = [[], [], []];
    const raise = (g, at) => {   // 護盾啟動：擋 3 秒、慢慢消失
      const sh = shields[g].shift();
      sh.until = at; guard[g] = at + SHIELD_SECS;
      this.visual[g].push({ kind: 'guard', at, until: guard[g], from: g, it: 'shield', uid: sh.uid });
    };
    const hands = handCounter(answers, uses);
    /* 幽靈卡要知道對方當時剩幾秒加速：只看答題事件重算每組的加速時間線（不看車速，每台機器算的一樣） */
    const model = [0, 1, 2].map(g => ({ list: answers[g].filter(e => !e.kind).sort((a, b) => a.t - b.t), i: 0, ends: [] }));
    const boostAt = (g, t) => {
      const m = model[g];
      while (m.i < m.list.length && m.list[m.i].t <= t) {
        const e = m.list[m.i++];
        m.ends = m.ends.filter(x => x > e.t);
        if (e.ok && e.b > 0) m.ends.push(Math.max(m.ends.at(-1) ?? e.t, e.t) + e.b);
      }
      m.ends = m.ends.filter(x => x > t);
      return m;
    };
    for (const a of acts) {
      if (a.kind === 'touch') { if (guard[a.g] <= a.at && shields[a.g].length) raise(a.g, a.at); continue; }
      const g = a.g, src = a.src ?? a.use.g, v = { kind: a.kind, at: a.at, until: a.at + (ITEM_SHOW[a.kind] || 1), from: src, it: a.use.it, uid: a.use.uid };
      if (a.back) v.back = true;   // 被反射鏡彈回來的
      if (a.kind === 'star') {
        star[g] = a.at + 8;
        for (const f of this.visual[g]) if ((f.kind === 'freeze' || f.kind === 'curse') && f.at <= a.at && f.until > a.at) f.until = a.at;   // 無敵星星解凍、解除降級
      }
      if (a.kind === 'shield') { v.until = Infinity; shields[g].push(v); this.visual[g].push(v); impacts[g].push({ id: 'x:' + a.use.id + ':' + g, t: a.at, kind: 'shield' }); continue; }
      if (a.kind === 'mirror') { v.until = Infinity; mirrors[g].push(v); this.visual[g].push(v); continue; }   // 反射鏡：待命到被攻擊為止
      if (a.attack) {
        if (star[g] > a.at) { this.visual[g].push({ ...v, kind: 'blocked', until: a.at + 1.2 }); continue; }
        if (a.kind !== 'lightning') {   // 護盾、反射鏡都擋不住閃電，閃電也不會讓它們啟動
          if (guard[g] <= a.at && !a.back && mirrors[g].length) {   // 反射鏡：把攻擊彈回出手的那隊（彈回去的不會再被反射）
            const m = mirrors[g].shift(), back = a.at + (ITEM_DELAY[a.use.it] || 1);
            m.until = a.at;
            this.visual[g].push({ ...v, kind: 'reflect', until: a.at + ITEM_SHOW.reflect, mirror: m.uid });
            this.flights.push({ it: a.use.it, from: g, to: src, launch: a.at, at: back });
            later({ at: back, g: src, kind: a.kind, use: a.use, attack: true, src: g, back: true });
            continue;
          }
          if (guard[g] <= a.at && shields[g].length) { raise(g, a.at); impacts[g].push({ id: 'x:' + a.use.id + ':guard', t: a.at, kind: 'guard' }); }
          if (guard[g] > a.at) { this.visual[g].push({ ...v, kind: 'pop', until: a.at + .8 }); continue; }
        }
      }
      if (a.kind === 'eagle') {   // 老鷹只找手上有卡的人；原本那位剛好用掉了，就換同隊另一位有卡的
        hands.to(a.at);
        const who = hands.holders(g);
        v.victim = who.includes(a.use.tu) ? a.use.tu : who.length ? who[Math.floor(seeded(a.use.id)() * who.length)] : null;
        v.id = a.use.id;
        if (v.victim) hands.take(v.victim); else { v.kind = 'eaglemiss'; v.until = a.at + ITEM_SHOW.eaglemiss; }
        this.visual[g].push(v);
        continue;
      }
      const imp = { id: 'x:' + a.use.id + ':' + g, t: a.at, kind: a.kind };
      if (a.kind === 'ghosted') {   // 偷走對方 10～20% 的加速秒數，其中 30～50% 加給自己這組
        const victim = boostAt(g, a.at), thief = boostAt(src, a.at);
        const part = STEAL_MIN + (STEAL_MAX - STEAL_MIN) * seeded(a.use.id + ':steal')();   // 每台機器算出同一個比例
        const keep = KEEP_MIN + (KEEP_MAX - KEEP_MIN) * seeded(a.use.id + ':keep')();
        const s = Math.round(boostLeft(victim.ends, a.at) * part * 100) / 100, kept = Math.round(s * keep * 100) / 100;
        victim.ends = cutBoost(victim.ends, a.at, s);
        if (kept > .05) thief.ends.push(Math.max(thief.ends.at(-1) ?? a.at, a.at) + kept);
        imp.s = v.s = s; imp.id += ':' + s;   // 偷到的秒數變了（有晚到的作答）就要重算
        impacts[src].push({ id: 'x:' + a.use.id + ':steal:' + kept, t: a.at, kind: 'steal', s: kept });
        this.visual[src].push({ ...v, s: kept, kind: 'steal', until: a.at + ITEM_SHOW.steal });
      }
      if (a.kind === 'charge') {   // 充電：加速秒數 +15（幽靈卡也偷得到）
        const m = boostAt(g, a.at);
        m.ends.push(Math.max(m.ends.at(-1) ?? a.at, a.at) + CHARGE_SECS);
        imp.s = v.s = CHARGE_SECS;
      }
      if (a.kind === 'warp') {   // 蟲洞：80～120 公尺；出手時是第一名（tg 記的是當時的第一名）只傳一半
        const full = WARP_MIN + (WARP_MAX - WARP_MIN) * seeded(a.use.id + ':warp')();
        imp.m = v.m = Math.round(full * (a.use.tg === g ? .5 : 1) * 10) / 10;
        v.lead = a.use.tg === g;
      }
      if (a.kind === 'slime') imp.seed = a.use.id;
      if (a.kind === 'banana') { imp.from = src; imp.uid = a.use.uid; }
      if (a.kind === 'ink') v.victim = a.back ? a.use.uid : inkVictim(answers[g], a.use);   // 只噴到一個人；被反射就噴到出手的人
      impacts[g].push(imp);
      this.visual[g].push(v);
    }
    return impacts;
  }
  /* raw：rrTeam/{room}/{rid} 的內容 { uid: { n: { g, t, ok, b } } } */
  /* 雙倍卡：用了之後 20 秒內，這組答對的加速秒數加倍（換一個 id，晚到的雙倍卡也會從頭重算） */
  doubled(uses, answers) {
    const wins = [[], [], []];
    for (const u of uses) if (u.it === 'double') wins[u.g].push(u.t);
    return answers.map((list, g) => !wins[g].length ? list : list.map(e => e.ok && e.b > 0 && wins[g].some(w => e.t > w && e.t <= w + DOUBLE_SECS) ? { ...e, b: e.b * 2, id: e.id + '*2', x2: true } : e));
  }
  /* 第 g 組在 t 秒時是不是在雙倍時間內 */
  doubling(g, t) { return this.uses.some(u => u.it === 'double' && u.g === g && t > u.t && t <= u.t + DOUBLE_SECS); }
  setRaw(raw) {
    const lists = [[], [], []], uses = [];
    for (const [uid, items] of Object.entries(raw || {})) for (const [n, e] of Object.entries(items || {})) {
      if (!e || ![0, 1, 2].includes(e.g) || !Number.isFinite(Number(e.t))) continue;
      const id = uid + '/' + n;
      if (e.it) { if (ITEM_IDS.includes(e.it)) uses.push({ id, uid, g: e.g, t: Number(e.t), it: e.it, tg: e.tg, tu: e.tu }); continue; }
      lists[e.g].push({ id, uid, t: Number(e.t), ok: !!e.ok, b: Math.max(0, Number(e.b) || 0) });
    }
    uses.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
    this.uses = uses; this.parsed = { uses, lists };
    this.arrange();
  }
  /* 重排時間線；回頭重算的車如果有護盾碰撞紀錄被丟掉，就再排一次 */
  arrange() { for (let i = 0; i < 10; i++) if (!this.arrangeOnce()) return; }
  arrangeOnce() {
    const { uses } = this.parsed, answers = this.doubled(uses, this.parsed.lists), lists = answers.map(l => l.slice());
    let dropped = false;
    this.visual = [[], [], []]; this.flights = [];
    this.resolve(uses, answers).forEach((list, g) => lists[g].push(...list));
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
      const kept = this.touches[g].filter(x => x <= this.carts[g].clock);
      if (kept.length < this.touches[g].length) { this.touches[g] = kept; dropped = true; }
    }
    return dropped;
  }
  /* 第 t 秒時哪些人手上有道具卡 [{ uid, g }]（老鷹卡選目標用） */
  holders(t) {
    const h = handCounter(this.parsed.lists, this.uses);
    for (const v of this.visual.flat().filter(v => v.kind === 'eagle' && v.at <= t).sort((a, b) => a.at - b.at)) { h.to(v.at); h.take(v.victim); }
    h.to(t);
    return [0, 1, 2].flatMap(g => h.holders(g).map(uid => ({ uid, g })));
  }
  rewind(g, t, firstChanged) {
    const saves = this.saves[g];
    while (saves.length && (saves.at(-1).clock > t || saves.at(-1).ei > firstChanged)) saves.pop();
    const cart = this.carts[g];
    if (saves.length) cart.restore(saves.at(-1));
    else { this.carts[g] = new TeamCart(this.caps, this.gems[g]); }
  }
  /* 哪幾組有收集品；換了就整場從頭重算（比賽一開始就設定，通常不會真的重算） */
  setGems(list) {
    for (let g = 0; g < 3; g++) {
      const gems = list[g] || null;
      if ((this.gems[g]?.length || 0) === (gems?.length || 0) && this.gems[g]?.[0] === gems?.[0]) continue;
      this.gems[g] = gems; this.saves[g] = []; this.touches[g] = [];
      this.carts[g] = new TeamCart(this.caps, gems);
    }
    this.arrange();
  }
  /* 算到出發後 t 秒 */
  advance(t) { for (let i = 0; i < 60; i++) { if (!this.run(t)) return; this.arrange(); } }
  /* 有護盾因為壓到黏液而啟動時回傳 true：後面的攻擊要重新排 */
  run(t) {
    for (let g = 0; g < 3; g++) {
      const cart = this.carts[g], list = this.events[g], saves = this.saves[g];
      let budget = 40000;
      while (cart.clock + TEAM_STEP <= t && budget-- > 0) {
        while (cart.ei < list.length && list[cart.ei].t <= cart.clock + 1e-9) cart.apply(list[cart.ei++]);
        if (Math.floor((cart.clock + TEAM_STEP) / CHECKPOINT) > Math.floor(cart.clock / CHECKPOINT)) saves.push(cart.snapshot());
        if (cart.finished !== null) { cart.clock += TEAM_STEP; cart.coast(TEAM_STEP); continue; }
        cart.tick(TEAM_STEP, this.length);
        if (cart.finished !== null) cart.clock = Math.max(cart.clock, cart.finished);
        if (cart.touched !== null) {
          const at = cart.touched;
          cart.touched = null;
          if (!this.touches[g].includes(at)) { this.touches[g].push(at); return true; }
        }
      }
    }
    return false;
  }
  /* 畫面用：組車在 t 秒時的狀態（步與步之間用速度補，畫面才不會一頓一頓） */
  state(g, t) {
    const c = this.carts[g];
    const extra = c.finished === null ? Math.max(0, Math.min(TEAM_STEP * 2, t - c.clock)) * c.speed / 3.6 : 0;
    return {
      distance: Math.min(this.length + 60, c.distance + c.coastDistance + extra), speed: c.speed, tier: c.boostTier, gems: c.gemCount || 0, gemJet: c.gemJet || 0,
      finished: c.finished, coast: c.coastTime
    };
  }
  /* 這組最近一位答對的人（大螢幕用他的動物當駕駛） */
  lastScorer(g, t) {
    const list = this.events[g];
    for (let i = list.length - 1; i >= 0; i--) if (!list[i].kind && list[i].ok && list[i].t <= t) return list[i];
    return null;
  }
  /* 第 g 組還剩幾秒加速、跑了幾成（答對的加速秒數要不要折減用） */
  progress(g) { const c = this.carts[g]; return { left: boostLeft(c.ends, c.clock), done: c.distance / this.length }; }
  /* 作答過的人 [{ uid, g }]（墨魚汁選目標用） */
  players() { return [0, 1, 2].flatMap(g => [...new Set(this.parsed.lists[g].map(e => e.uid))].map(uid => ({ uid, g }))); }
  /* 每位組員答對幾題 */
  tally() {
    const m = new Map();
    for (const list of this.events) for (const e of list) {
      if (e.kind) continue;
      const r = m.get(e.uid) || { ok: 0, n: 0 };
      r.n++; if (e.ok) r.ok++;
      m.set(e.uid, r);
    }
    return m;
  }
}
