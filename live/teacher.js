/* 教師端共用：①錯題檢討的筆跡同步到學生平板 ②筆電麥克風傳到學生平板
   ③接受語音：學生也能開麥克風，全班一起討論
   四個遊戲都用這一份。資料放在 live/{room}（教師寫、全班讀）、liveRtc/{room}/{uid}（語音連線的握手）、liveUp/{room}/{uid}（學生發言）。需要規則 v22。 */
import { packPts, packHead } from './codec.js?v=lv3';
import { VoiceHost } from './voice-host.js?v=lv3';
import { peoplePanel } from './people.js?v=lv3';

const RULES = '請到 Firebase 發布 firebase-rules-v22.json，才能使用筆跡同步與麥克風。', RULES22 = '請到 Firebase 發布 firebase-rules-v22.json，才能接受學生的語音。（筆跡同步與老師的麥克風不受影響）';
const denied = e => e?.code === 'PERMISSION_DENIED' || /permission/i.test(e?.message || '');

/* o：{ net, room, btn 按鈕樣式, bar 頂列, tools 檢討畫面上方的按鈕列, ink() 目前的畫筆, page() 正在檢討的題目（沒有就 null）, box() 題目＋手寫區的元素, players() 學生人數, tell 訊息視窗 } */
export function liveTeacher(o) {
  const { net, room } = o, root = `live/${room}`;
  if (!document.querySelector('link[data-live]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.live = ''; l.href = new URL('live.css?v=lv3', import.meta.url).href; document.head.append(l); }
  net.update('', { [root]: null, [`liveRtc/${room}`]: null }).catch(() => {});   // 上一次沒關乾淨的

  const mk = (cls, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = `${o.btn} lv-btn ${cls}`; b.title = title; return b; };
  const mics = [mk('lv-mic', '把這台電腦麥克風的聲音傳到學生平板（遊戲進行中也可以用）'), mk('lv-mic', '把這台電腦麥克風的聲音傳到學生平板')], sync = mk('lv-sync', '把這一頁的題目與手寫筆跡同步到學生平板');
  const hears = [0, 1].map(() => mk('lv-hear', '開放學生在平板上開麥克風，和老師、全班一起討論'));
  o.bar.prepend(mics[0], hears[0]); o.tools.prepend(sync, mics[1], hears[1]);
  let told = false;
  const fail = e => { if (denied(e)) { if (!told) { told = true; o.tell(RULES); } return true; } console.warn(e); return false; };

  /* ---------- 筆跡 ---------- */
  let on = false, pageKey = null, pgJson = '', sent = new Map(), ids = new WeakMap(), nextId = 1, flying = 0, err = 0;
  const near = (a, b) => Math.abs(a[0] - b[0]) < 6e-4 && Math.abs(a[1] - b[1]) < 6e-4;
  const idOf = s => { if (!ids.has(s)) ids.set(s, nextId++); return ids.get(s); };
  /* 還沒送的點；太近的點不送，最後一點一定送 */
  const fresh = (s, r) => { const out = []; for (let i = r.n; i < s.pts.length; i++) { const p = s.pts[i]; if (r.last && near(p, r.last) && i < s.pts.length - 1) continue; out.push([p[0], p[1]]); r.last = [p[0], p[1]]; } r.n = s.pts.length; return out; };
  const CH = 2000;
  const whole = s => { const r = { n: 0, last: null, c: 0, x: s.pts[0][0] }, pts = fresh(s, r), v = { h: packHead(s) }; for (let i = 0; i < pts.length; i += CH) v['p' + r.c++] = packPts(pts.slice(i, i + CH)); sent.set(idOf(s), r); return v; };
  const strokes = ink => [...ink.visible(), ...ink.live.values()].filter(s => s.pts?.length);
  function meta() {
    const p = o.page(), box = o.box(); if (!p || !box) return null; const r = box.getBoundingClientRect(); if (r.width < 50 || r.height < 50) return null;
    return { ...p, w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight };
  }
  async function push() {
    if (flying > 2) return; const ink = o.ink(), pg = on && ink ? meta() : null; let up = null;
    if (!pg) { if (pageKey === null) return; pageKey = null; pgJson = ''; sent.clear(); up = { ink: null }; }
    else {
      const j = JSON.stringify(pg), list = strokes(ink);
      if (pageKey !== ink.page) { pageKey = ink.page; pgJson = j; sent.clear(); const s = {}; for (const k of list) s['s' + idOf(k)] = whole(k); up = { ink: { pg, s } }; }
      else {
        up = {}; if (j !== pgJson) { pgJson = j; up['ink/pg'] = pg; }
        const live = new Set(); for (const s of list) { const id = idOf(s), r = sent.get(id); live.add(id); if (!r || r.x !== s.pts[0][0]) up[`ink/s/s${id}`] = whole(s); else if (r.n < s.pts.length) { const f = fresh(s, r); if (f.length) up[`ink/s/s${id}/p${r.c++}`] = packPts(f); } }
        for (const id of [...sent.keys()]) if (!live.has(id)) { sent.delete(id); up[`ink/s/s${id}`] = null; }
        if (!Object.keys(up).length) return;
      }
    }
    flying++; try { await net.update(root, up); err = 0; } catch (e) { pageKey = null; sent.clear(); if (fail(e) || ++err > 5) { on = false; } } finally { flying--; draw(); }
  }
  setInterval(push, 100);
  sync.onclick = () => { on = !on; draw(); push(); };

  /* ---------- 麥克風 ---------- */
  const voice = new VoiceHost({ net, room, change: () => draw() });
  async function startMic() {
    try { await voice.start(); return voice.on; } catch (e) { voice.stop(); if (!fail(e)) o.tell(e?.name === 'NotAllowedError' ? '瀏覽器沒有使用麥克風的權限。請按網址列左邊的圖示，把「麥克風」改成允許，再按一次。' : e?.name === 'NotFoundError' ? '這台電腦找不到麥克風。' : '麥克風無法開啟：' + (e?.message || e)); return false; }
  }
  const toggleMic = () => voice.on || voice.busy ? voice.stop() : startMic();
  mics.forEach(b => { b.onclick = toggleMic; });

  /* ---------- 接受語音 ---------- */
  let asking = false;
  async function toggleHear() {
    if (asking) return; if (voice.open) { voice.accept(false); return; } asking = true; draw();
    try { if (voice.on || await startMic()) await voice.accept(true); } catch (e) { if (denied(e)) o.tell(RULES22); else { console.warn(e); o.tell('現在不能接受語音：' + (e?.message || e)); } } finally { asking = false; draw(); }
  }
  hears.forEach(b => { b.onclick = toggleHear; });
  const panel = peoplePanel({ list: () => voice.list(), allow: (u, v) => voice.allow(u, v), allowAll: v => voice.allowAll(v), share: v => voice.share(v), shared: () => voice.all, off: () => voice.accept(false) });

  function draw() {
    sync.classList.toggle('on', on); sync.innerHTML = `📡 同步到平板：${on ? '開' : '關'}`;
    const n = voice.heard, all = o.players?.() || 0; mics.forEach(b => { b.classList.toggle('on', voice.on); b.innerHTML = voice.busy ? '🎙 開啟中…' : voice.on ? `<i class="lv-lvl"><i></i></i>麥克風：開<small>${all ? `${n}／${all}` : n} 台收到</small>` : '🎙 麥克風：關'; });
    hears.forEach(b => { b.classList.toggle('on', voice.open); b.innerHTML = asking ? '🙋 開啟中…' : `🙋 接受語音：${voice.open ? '開' : '關'}`; }); panel.show(voice.open);
  }
  let was = 0; const meter = () => { if (voice.on) { const v = voice.level(); was = Math.max(v, was * .85); mics.forEach(b => b.querySelector('.lv-lvl i')?.style.setProperty('transform', `scaleX(${was.toFixed(2)})`)); } setTimeout(meter, 80); }; meter(); setInterval(() => { if (voice.on) draw(); if (voice.open) voice.people(); }, 1000);
  addEventListener('pagehide', () => { net.update(root, { ink: null, mic: null, au: null }).catch(() => {}); if (voice.open) voice.accept(false); });
  draw();
  return { voice, get syncing() { return on; } };
}
