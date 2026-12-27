/* 滾球迷宮 — 學生的結算畫面：吉祥物、星星逐顆計分、名次、個人最佳、這一局拿到的收藏；收藏冊也在這裡 */
import { BALLS, THEME_IDS, THEMES, thumb } from './tm-scene.js?v=tm15';
import { skin, confetti, petUrl } from './tm-skin.js?v=tm15';
import { TIERS, GOALS, FREE, tierOf, wonText } from './tm-album.js?v=tm15';
import { esc, took } from './tm-common.js?v=tm15';
import { sfx } from './tm-audio.js?v=tm15';
/* 一枚徽章：金屬圈加上主題吉祥物；tier 0＝還沒拿到 */
export const badge = (id, tier, cls = '') => { const t = TIERS[tier - 1]; return `<span class="ta-badge${tier ? '' : ' no'} ${cls}" style="--m:${t ? t[2] : '#59647c'};--n:${t ? t[3] : '#2b3448'}"><i style="background-image:url(${petUrl(id)})"></i></span>`; };
const prize = w => `<div class="tr-win">${w.ball !== undefined ? `<img src="${thumb(w.ball)}" alt="">` : badge(w.theme, w.tier)}<span>${esc(wonText(w))}</span></div>`;

export class Result {
  constructor(el) { this.el = el; this.key = ''; this.timers = []; }
  get open() { return !this.el.classList.contains('hidden'); }
  hide() { this.el.classList.add('hidden'); this.key = ''; this.clear(); }
  clear() { this.timers.forEach(clearTimeout); this.timers = []; }
  later(ms, f) { this.timers.push(setTimeout(f, ms)); }
  /* 可以一直呼叫：第一次播計分動畫，之後只更新有變的字
     d：{ key, side 縮在右邊, title, main 大字, sub, stars, ok, q, falls, rank, rankText, team, wait, rec, won, theme, style, ball } */
  show(d) {
    const el = this.el; skin(el, d.theme, d.style); el.classList.toggle('side', !!d.side); if (d.key !== this.key) this.build(d);
    const set = (k, h) => { const e = el.querySelector(k); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } }; set('.tr-title', esc(d.title)); set('.tr-wait', esc(d.wait || '')); set('.tr-team', d.team || '');
    const R = el.querySelector('.tr-rank'); if (d.rank !== this.rank) { this.rank = d.rank; R.className = 'tr-rank' + (d.rank ? ' on r' + d.rank : ''); R.innerHTML = d.rank ? `<small>${d.final ? '最後名次' : '目前'}</small><b>第 ${d.rank} 名</b>` : ''; } else if (d.rank) R.querySelector('small').textContent = d.final ? '最後名次' : '目前';
    if (d.final && d.rank && !this.told) { this.told = true; if (d.rank === 1) this.champion(d); else if (d.rank <= 3) { sfx('record'); confetti(el.querySelector('.tr-card'), d.theme, 18); } }
    if (d.won.length !== this.won) { this.won = d.won.length; el.querySelector('.tr-wins').innerHTML = d.won.map(prize).join(''); }
  }
  champion(d) { const el = this.el; el.classList.add('champ'); sfx('record'); for (let i = 0; i < 5; i++) this.later(i * 700, () => confetti(el.querySelector('.tr-card'), d.theme, 22)); }
  build(d) {
    this.clear(); this.key = d.key; this.rank = undefined; this.won = d.won.length; this.told = false; const el = this.el, N = d.stars, show = Math.min(N, d.side ? 20 : 30);
    el.classList.remove('hidden', 'champ'); el.classList.toggle('good', !!d.good); el.classList.toggle('many', d.won.length > 2);
    el.innerHTML = `<div class="tr-rays"></div><div class="tr-card"><div class="tr-head"><i class="tr-pet"></i><div class="tr-ball" style="background-image:url('${thumb(d.ball)}')"><svg viewBox="0 0 64 44"><path d="M8 40 2 10l16 12L32 2l14 20 16-12-6 30z" fill="#ffd23f" stroke="#6b4300" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="30" r="4.5" fill="#ff5d6c"/></svg></div><div class="tr-t"><h2 class="tr-title"></h2><div class="tr-main">${d.main}</div></div><div class="tr-rank"></div></div>
      <div class="tr-stars"><div class="tr-row">${Array.from({ length: show }, () => '<i></i>').join('')}</div><b class="tr-n">0</b><small>顆星星</small></div>
      <div class="tr-nums"><div><small>答對</small><b>${d.ok}<em>／${d.q} 題</em></b></div><div><small>掉落</small><b>${d.falls}<em> 次</em></b></div><div class="tr-rec">${this.rec(d.rec)}</div></div>
      <div class="tr-team"></div><div class="tr-wins">${d.won.map(prize).join('')}</div><div class="tr-wait"></div></div>`;
    // 星星逐顆計分：越多越快，全程不超過 2.6 秒；聲音一顆比一顆高
    const stars = [...el.querySelectorAll('.tr-row i')], num = el.querySelector('.tr-n'), step = show ? Math.min(110, 2600 / show) : 0; let heard = -1;
    stars.forEach((s, i) => this.later(550 + i * step, () => { s.className = 'on'; num.textContent = Math.round((i + 1) / show * N); const t = performance.now(); if (t - heard > 75) { heard = t; sfx('star', .55, { rate: 1 + Math.min(1, i / 24) * .9 }); } }));
    const end = 700 + show * step; if (N) this.later(end, () => num.classList.add('pop')); this.later(end + 150, () => { const r = el.querySelector('.tr-rec'); r.classList.add('on'); if (d.rec?.isNew) { sfx('record'); confetti(el.querySelector('.tr-card'), d.theme, 20); } });
    el.querySelectorAll('.tr-win').forEach((w, i) => { w.style.animationDelay = `${(end + 500 + i * 450) / 1000}s`; if (i < 4) this.later(end + 500 + i * 450, () => sfx('badge')); });
  }
  rec(r) {
    if (!r) return '<small>個人最佳</small><b class="t">過關後開始記錄</b>'; const f = v => r.race ? took(v) : `${v} 關`, diff = r.race ? `快了 ${((r.best - r.now) / 1000).toFixed(1)} 秒` : `多了 ${r.now - r.best} 關`;
    return r.isNew ? `<small>🎉 打破個人紀錄</small><b>${f(r.now)}</b><span>比以前${diff}</span>` : r.first ? `<small>${r.race ? '這張迷宮的第一個紀錄' : '第一個紀錄'}</small><b>${f(r.now)}</b>` : `<small>個人最佳</small><b>${f(r.best)}</b>`;
  }
}

/* 收藏冊：球、徽章、統計。use(i) 選用一顆球 */
export function openAlbum(el, album, { theme, style, ball, use }) {
  const a = album.d, own = GOALS.filter(g => album.has(g[0])).length, medals = THEME_IDS.filter(id => tierOf(a.th[id] || 0)).length; skin(el, theme, style); el.classList.remove('hidden');
  const cell = i => { const ok = album.has(i), g = ok ? null : album.goal(i); return `<button type="button" class="ta-ball${ok ? '' : ' no'}${i === ball ? ' on' : ''}" ${ok ? `data-use="${i}"` : 'disabled'}><img src="${thumb(i)}" alt=""><b>${BALLS[i][0]}</b>${i < FREE ? '' : ok ? '<small class="got">已收藏</small>' : `<small>${g.text}</small><span class="ta-bar"><i style="width:${g.now / g.need * 100}%"></i><em>${g.now}／${g.need}</em></span>`}</button>`; };
  el.innerHTML = `<div class="ta-card"><header><i class="tr-pet"></i><h2>收藏冊</h2><span>收藏球 <b>${own}</b>／${GOALS.length}</span><span>徽章 <b>${medals}</b>／${THEME_IDS.length}</span><span>過關 <b>${a.cl}</b></span><span>星星 <b>${a.gem}</b></span><span>最多連對 <b>${a.top}</b></span><button type="button" class="ta-x" aria-label="關閉">✕</button></header>
    <div class="ta-body"><h3>收藏球<small>達成條件就會拿到，點一下就能換上</small></h3><div class="ta-balls">${GOALS.map(g => cell(g[0])).join('')}</div>
    <h3>主題徽章<small>用那個主題過關 1 次是銅、5 次是銀、15 次是金</small></h3><div class="ta-badges">${THEME_IDS.map(id => { const n = a.th[id] || 0, t = tierOf(n), nx = TIERS[t]; return `<div>${badge(id, t)}<b>${THEMES[id].name}</b><small>${nx ? `再過 ${nx[0] - n} 次拿${nx[1]}` : '最高級！'}</small></div>`; }).join('')}</div>
    <p class="ta-note">${album.me?.where || '紀錄跟著班級和座號；沒有登入時只在這次有效。'}</p></div></div>`;
  const shut = () => el.classList.add('hidden'); el.onclick = e => { const b = e.target.closest('[data-use]'); if (b) { use(Number(b.dataset.use)); shut(); } else if (e.target === el || e.target.closest('.ta-x')) shut(); };
}
