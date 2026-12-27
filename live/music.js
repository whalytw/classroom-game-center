/* 教師端共用：頂列的「音樂 開／關」。只管這台電腦（大螢幕）的背景音樂與配樂，音效照常；選擇記在這台電腦。
   o：{ game 遊戲代號, bar 頂列, btn 按鈕樣式, before 放在哪個按鈕前面, first 第一次使用時開或關, wanted() 遊戲設定裡有沒有要播, blocked() 現在為什麼聽不到（沒有就空字串）, apply(開) 真的去開關, tell 訊息視窗 } */
export function musicSwitch(o) {
  const key = `cgcMusic.${o.game}`, read = () => { try { return localStorage.getItem(key); } catch { return null; } }, wanted = o.wanted || (() => true), blocked = o.blocked || (() => '');
  let on = (read() ?? (o.first === false ? '0' : '1')) === '1', force = false, was = null, shown = null;   // force：設定選「不播」，但老師按了開
  const b = document.createElement('button'); b.type = 'button'; b.id = 'hostMusic'; b.className = `${o.btn} ghost`; b.style.whiteSpace = 'nowrap'; o.bar.insertBefore(b, o.before || null);
  const live = () => on && !blocked() && (wanted() || force);
  /* 設定改了也要跟著變：遊戲每次更新狀態時呼叫 */
  function sync() {
    const w = wanted(); if (was !== null && was !== w) force = false; was = w; const v = live(); if (v === shown) return; shown = v; o.apply(v);
    b.innerHTML = `🎵 音樂 <b style="color:${v ? '#7dffb0' : '#ff9aa4'}">${v ? '開' : '關'}</b>`; b.setAttribute('aria-pressed', v); b.title = `${v ? '關掉' : '打開'}這台電腦（大螢幕）的背景音樂；音效和學生平板不受影響。遊戲進行中才會播放`;
  }
  b.onclick = () => { if (live()) { on = false; force = false; } else { const why = blocked(); on = true; force = !wanted(); if (why) o.tell?.(why); } try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* 略過 */ } sync(); };
  sync(); return { on: live, sync };
}
