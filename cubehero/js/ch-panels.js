/* 能力、收集、角色、題目四個分頁，以及傳送點的目的地選單 */
import { STATS, costOf, maxHp, need, gear } from './ch-combat.js?v=ch4';
import { MAPS, NOS, lockOf } from './ch-map.js?v=ch4';
import { PETS } from './ch-actor.js?v=ch4';
import { FEATHERS } from './ch-save.js?v=ch4';
import { sketch } from './ch-ui.js?v=ch4';
import { picker } from './ch-quiz.js?v=ch4';
export const face = k => `../railway/assets/portraits/Animal_CubePet_${k}_001.webp`;
/* o：{ d 存檔, F 戰鬥, camp 在帳篷旁, pet, setPet, changed, ranged } */
export function tabView(el, tab, o) {
  const { d, F } = o, s = F.s; el.onclick = null;
  if (tab === 'stat') {
    const w = gear(s), draw = () => {
      el.innerHTML = `<div class="sum"><span>等級 <b>${s.lv}</b></span><span>體力 <b>${s.hp}</b>／${maxHp(s)}</span><span>可用經驗 <b>${s.free}</b></span><span>能力果實 <b>${s.fruit}</b></span><span>答對 <b>${d.ok}</b>／${d.q} 題</span></div>${STATS.map(([k, n, t]) => `<div class="stat"><b>${n}</b><span class="n">${s[k]}</span><small>${t}</small><button type="button" data-k="${k}" ${!o.camp || k === 'int' || s.free < costOf(s.n[k]) ? 'disabled' : ''}>+1（${costOf(s.n[k])} 經驗）</button><button type="button" class="f" data-k="${k}" data-f="1" ${!o.camp || k === 'int' || !s.fruit ? 'disabled' : ''}>吃果實 +1</button></div>`).join('')}<p class="tip">${o.camp ? '花掉可用經驗不會降等級。同一種能力加越多次，下一次越貴。' : '到帳篷旁邊就可以加能力。'}武器攻擊 ${w.atk}、弓箭攻擊 ${w.bow}，會跟著等級變強。</p>`; };
    el.onclick = e => { const b = e.target.closest('button'); if (b && F.buy(b.dataset.k, !!b.dataset.f)) { o.changed(true); draw(); } }; draw();
  } else if (tab === 'book') {
    el.innerHTML = `<div class="sum"><span>風之羽毛 <b>${Math.min(d.feather.length, FEATHERS)}</b>／${FEATHERS}${d.wing ? '　已得到<b>風之翼</b>' : ''}</span><span>雲上的秘密 <b>${d.secret.length}</b>／${NOS.length}</span></div><div class="bk">${NOS.map(n => { const m = MAPS[n], b = d.been.includes(n); return `<div class="${b ? '' : 'no'}"><b>田 ${n}</b>${b ? m.name : '還沒去過'}<br>${d.feather.includes(n) ? '✔ 羽毛' : '羽毛：未找到'}<br>${d.secret.includes(n) ? '✔ ' + m.secret.name : '秘密：未找到'}</div>`; }).join('')}</div><p class="tip">${d.wing ? '在空中再按住跳躍就能飛。以前去過的地圖，雲上都藏著一個寶箱和一間小屋。' : `每張地圖都有一間藏著風之羽毛的小屋，要爬得很高。集滿 ${FEATHERS} 根就能得到風之翼，飛上雲朵。`}</p>`;
  } else if (tab === 'pet') { el.innerHTML = `<div class="pets">${PETS.map(([k, n]) => `<button type="button" data-k="${k}" class="${k === o.pet ? 'on' : ''}"><img src="${face(k)}" alt="">${n}</button>`).join('')}</div>`; el.onclick = e => { const b = e.target.closest('button'); if (b) o.setPet(b.dataset.k); }; }
  else picker(el, d, o.ranged);
}
/* 目的地卡片。o（教室連線）：info(n) → { full 滿了, text 有誰 }，open 臨時開放、不管鎖定的那一張 */
export function warpList(el, to, d, state, go, o) {
  el.innerHTML = ''; for (const n of to) { const m = MAPS[n], I = o?.info(n), lock = o?.open === n && to.every(x => x === n || lockOf(d.trail, x) || o.info(x).full) ? 0 : lockOf(d.trail, n), st = state?.[n], b = document.createElement('button'), c = document.createElement('canvas'), mob = m.mob.length - (st?.dead?.length || 0); c.width = 400; c.height = 170; b.type = 'button'; b.disabled = lock > 0 || !!I?.full; b.dataset.n = n; sketch(c.getContext('2d'), m, [0, 0, 400, 170], { wing: d.wing, open: d.secret.includes(n) });
    const t = document.createElement('span'); t.innerHTML = `<b>田 <i>${n}</i> ${m.name}</b>建議等級 ${m.lv}<br>小屋 ${m.house.filter(h => !h.sky || d.wing).length} 間${I ? '' : `・怪物 ${mob} 隻`}<br>${I ? `<span class="ppl${I.full ? ' full' : ''}">${I.text}</span><br>` : ''}${lock ? `再去 ${lock} 張別的地圖才能回來` : !d.been.includes(n) ? '<span class="new">還沒去過</span>' : d.wing && !d.secret.includes(n) ? '<span class="new">雲上還有秘密</span>' : '去過了'}`; b.append(c, t); b.onclick = () => go(n); el.append(b); }
}
