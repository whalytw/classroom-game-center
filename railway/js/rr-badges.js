/* 礦車競速 — 成就徽章與幽靈車紀錄（第四包，只存在這台平板，不經過 Firebase）
   - 依「房號＋座號」分開存，同一台平板給不同班級用也不會混在一起
   - 幽靈車：每種賽道長度記一份「上一場」每 0.5 秒跑到幾公尺，下一場同長度時重播 */
export const BADGES = [
  { id: 'first', icon: '🏁', name: '初次完賽', desc: '完成第一場比賽' },
  { id: 'races10', icon: '🎖️', name: '老司機', desc: '完成 10 場比賽', goal: 10, count: p => p.races },
  { id: 'win', icon: '🥇', name: '衝線冠軍', desc: '在一場比賽拿到第一名（至少兩人或兩隊）' },
  { id: 'jet3', icon: '🚀', name: 'JET 3', desc: '第一次衝到 JET 3' },
  { id: 'streak10', icon: '🔥', name: '連對十題', desc: '一場比賽裡連續答對 10 題' },
  { id: 'perfect', icon: '💯', name: '全對完賽', desc: '答對至少 8 題、一題都沒錯，而且跑完全程' },
  { id: 'ghost', icon: '👻', name: '超越自己', desc: '同樣長度的賽道，比上一場更快到終點' },
  { id: 'rift', icon: '🌀', name: '異次元旅人', desc: '第一次穿過傳送門進入異次元' },
  { id: 'rift5', icon: '🗺️', name: '五界探險家', desc: '宇宙、深海、糖果王國、恐龍時代、天空之城都去過', goal: 5, count: p => p.rifts.length },
  { id: 'gems', icon: '💰', name: '收集達人', desc: '一趟異次元在噴射中吃到 40 個以上的收集品' },
  { id: 'items', icon: '🎁', name: '道具高手', desc: '在分組競賽用掉 5 張道具卡', goal: 5, count: p => p.items }
];
const BY_ID = Object.fromEntries(BADGES.map(b => [b.id, b]));

export class Progress {
  constructor(room, seat) {
    this.key = `cgcRailway.badges.${room}.${seat}`;
    let d = {};
    try { d = JSON.parse(localStorage.getItem(this.key) || '{}') || {}; } catch { /* 略過 */ }
    this.got = d.got || {};          // 徽章 id → 拿到的時間
    this.races = d.races || 0;       // 完賽場數
    this.rifts = d.rifts || [];      // 去過的異次元
    this.items = d.items || 0;       // 用過的道具卡
    this.onBadge = null;             // 拿到新徽章時呼叫（頁面放動畫）
  }
  save() {
    try { localStorage.setItem(this.key, JSON.stringify({ got: this.got, races: this.races, rifts: this.rifts, items: this.items })); } catch { /* 略過 */ }
  }
  has(id) { return !!this.got[id]; }
  give(id) {
    if (this.got[id] || !BY_ID[id]) return;
    this.got[id] = Date.now();
    this.save();
    this.onBadge?.(BY_ID[id]);
  }
  /* 累計型：數字加上去，到了就給徽章 */
  bump(field, by = 1) { this[field] += by; this.check(); }
  check() {
    this.save();
    for (const b of BADGES) if (b.goal && b.count(this) >= b.goal) this.give(b.id);
  }
  visit(theme) {
    if (!theme) return;
    this.give('rift');
    if (!this.rifts.includes(theme)) { this.rifts.push(theme); this.check(); }
  }
}

/* ---------- 幽靈車 ---------- */
export const GHOST_STEP = .5;
const ghostKey = (room, seat, length) => `cgcRailway.ghost.${room}.${seat}.${Math.round(length)}`;
export function loadGhost(room, seat, length) {
  try {
    const g = JSON.parse(localStorage.getItem(ghostKey(room, seat, length)) || 'null');
    return g && Array.isArray(g.d) && g.d.length > 2 && Number.isFinite(g.fin) ? g : null;
  } catch { return null; }
}
export function saveGhost(room, seat, length, d, fin) {
  try { localStorage.setItem(ghostKey(room, seat, length), JSON.stringify({ d, fin, at: Date.now() })); } catch { /* 略過 */ }
}
/* 幽靈車在出發後 t 秒跑到幾公尺 */
export function ghostAt(g, t, length) {
  if (t >= g.fin) return length;
  const f = Math.max(0, t / GHOST_STEP), i = Math.floor(f);
  if (i + 1 >= g.d.length) return Math.min(length, g.d.at(-1));
  return g.d[i] + (g.d[i + 1] - g.d[i]) * (f - i);
}

/* 徽章牆（選單裡的格子） */
export function badgeWall(p) {
  return BADGES.map(b => {
    const at = p.got[b.id], prog = b.goal && !at ? ` <em>${Math.min(b.goal, b.count(p))} / ${b.goal}</em>` : '';
    const when = at ? `<small class="when">${new Date(at).toLocaleDateString('zh-TW')}</small>` : '';
    return `<div class="rj-badge${at ? ' got' : ''}"><i>${b.icon}</i><b>${b.name}</b><small>${b.desc}</small>${prog}${when}</div>`;
  }).join('');
}
