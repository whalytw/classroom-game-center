/* 大廳的「班級與學生紀錄」：新增、改名、刪除班級，看每個座號的紀錄，重設密碼（admin.js 與檢視工具共用）
   net：{ get(路徑), update(根節點的多路徑), on(路徑, 收到, 失敗), TS }；change(班級清單) 有變動時通知；ask、tell 頁內視窗 */
export const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 20);
const newId = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(14)); return [...b].map(x => A[x % A.length]).join(''); };
const parse = v => { try { return JSON.parse(v?.d) || null; } catch { return null; } }, sum = o => Object.keys(o || {}).length;
export const tiltText = d => d ? `過 ${d.cl || 0} 關・${d.gem || 0} 顆星・答對 ${d.ok || 0}／${d.q || 0}` : '—', railText = d => d ? `完賽 ${d.races || 0} 場・${sum(d.got)} 枚徽章` : '—', cubeText = d => d?.s ? `Lv ${d.s.lv || 1}・答對 ${d.ok || 0}／${d.q || 0}・秘密 ${(d.secret || []).length} 個` : '—';
const CSS = `
.cl-new { display: flex; gap: 8px; max-width: 460px; } .cl-new input { flex: 1; min-width: 0; }
.cl-list { display: grid; gap: 10px; margin-top: 14px; } .cl-row { border: 1px solid var(--border, #dbe3ef); border-radius: 12px; padding: 12px 14px; background: #fff; }
.cl-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .cl-head b { font-size: 1.15rem; } .cl-head .n { flex: 1; color: var(--muted, #64748b); }
.cl-wrap { overflow-x: auto; margin-top: 12px; } .cl-table { width: 100%; border-collapse: collapse; font-size: .95rem; } .cl-table th, .cl-table td { text-align: left; padding: 7px 10px; border-top: 1px solid var(--border, #dbe3ef); white-space: nowrap; } .cl-table th { color: var(--muted, #64748b); font-weight: 650; } .cl-table td:first-child { font-weight: 800; } .cl-table td:last-child { text-align: right; } .cl-table .btn { min-height: 34px; padding: 5px 11px; margin-left: 6px; }
.cl-tip { margin: 8px 0 0; color: var(--muted, #64748b); font-size: .92rem; line-height: 1.6; }`;

export function classPanel(el, { net, ask, tell, change = () => {} }) {
  if (!document.getElementById('clCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'clCss', textContent: CSS }));
  el.innerHTML = '<form class="cl-new"><input maxlength="20" placeholder="班級名稱，例如 高一甲" aria-label="班級名稱"><button class="btn primary" type="submit">新增班級</button></form><p class="cl-tip">開房間時選班級，學生選完座號再輸入自己的 4 位數密碼（第一次自己設定），之後在哪一台平板都找得到自己的紀錄。這裡只存班級名稱和座號，不存姓名。目前有個人紀錄的遊戲：滾球迷宮、礦車競速、方塊勇者。</p><div class="cl-list"></div>';
  const list = el.querySelector('.cl-list'), form = el.querySelector('form'), input = form.querySelector('input'); let all = {}, pins = {}, open = '', renaming = '', recs = {}, off = [];
  const btn = (t, act, cls = '') => Object.assign(document.createElement('button'), { type: 'button', className: 'btn ' + cls, textContent: t, onclick: act });
  const seats = cid => Object.keys(pins[cid] || {}).map(Number).sort((a, b) => a - b);
  const run = async f => { try { await f(); } catch (e) { console.error(e); tell('沒有完成：' + (/permission/i.test(e?.message || e?.code || '') ? '請到 Firebase 發布 firebase-rules-v23.json。' : e?.message || e)); } };
  form.onsubmit = e => { e.preventDefault(); const name = cleanName(input.value); if (!name) return; if (Object.values(all).some(c => c.name === name)) { tell(`已經有「${name}」了。`); return; } run(async () => { await net.update({ [`classes/${newId()}`]: { name, at: Date.now() } }); input.value = ''; }); };
  async function show(cid) { open = open === cid ? '' : cid; draw(); if (!open) return; const L = seats(cid); await run(async () => { const got = await Promise.all(L.map(s => Promise.all(['tilt', 'rail', 'cube'].map(g => net.get(`classRec/${cid}/${s}/${g}`))))); recs[cid] = Object.fromEntries(L.map((s, i) => [s, { tilt: parse(got[i][0]), rail: parse(got[i][1]), cube: parse(got[i][2]) }])); }); draw(); }
  /* 清掉這個座號目前登入的平板 */
  async function kick(cid, s) { const v = await net.get(`classIn/${cid}`) || {}; return Object.fromEntries(Object.entries(v).filter(([, x]) => x?.s === String(s)).map(([u]) => [`classIn/${cid}/${u}`, null])); }
  const reset = (cid, s) => run(async () => { if (!await ask(`重設「${all[cid].name}」${s} 號的密碼？\n紀錄會保留，下次由學生重新設定密碼。`)) return; await net.update({ [`classPins/${cid}/${s}`]: null, [`classTry/${cid}/${s}`]: null, ...await kick(cid, s) }); });
  const wipe = (cid, s) => run(async () => { if (!await ask(`清除「${all[cid].name}」${s} 號的全部紀錄？\n清除後不能復原，密碼不變。`)) return; await net.update({ [`classRec/${cid}/${s}`]: null, ...await kick(cid, s) }); if (recs[cid]) recs[cid][s] = {}; draw(); });
  const remove = cid => run(async () => { const n = seats(cid).length; if (!await ask(`刪除班級「${all[cid].name}」？\n${n ? `${n} 位學生的密碼和紀錄會一起刪除，不能復原。` : '這個班級還沒有學生紀錄。'}`)) return; await net.update({ [`classes/${cid}`]: null, [`classPins/${cid}`]: null, [`classTry/${cid}`]: null, [`classIn/${cid}`]: null, [`classRec/${cid}`]: null }); if (open === cid) open = ''; });
  function draw() {
    const ids = Object.keys(all).sort((a, b) => all[a].name.localeCompare(all[b].name, 'zh-Hant', { numeric: true })); list.replaceChildren();
    if (!ids.length) { list.innerHTML = '<div class="muted">還沒有班級。</div>'; return; }
    for (const cid of ids) {
      const row = document.createElement('article'), head = document.createElement('div'), L = seats(cid); row.className = 'cl-row'; head.className = 'cl-head'; row.append(head);
      if (renaming === cid) { const f = document.createElement('form'), i = Object.assign(document.createElement('input'), { value: all[cid].name, maxLength: 20 }); f.className = 'cl-new'; f.append(i, Object.assign(btn('儲存', null, 'primary'), { type: 'submit' }), btn('取消', () => { renaming = ''; draw(); })); f.onsubmit = e => { e.preventDefault(); const name = cleanName(i.value); if (!name) return; if (Object.entries(all).some(([k, c]) => k !== cid && c.name === name)) { tell(`已經有「${name}」了。`); return; } renaming = ''; run(() => net.update({ [`classes/${cid}/name`]: name })); draw(); }; head.append(f); }
      else head.append(Object.assign(document.createElement('b'), { textContent: all[cid].name }), Object.assign(document.createElement('span'), { className: 'n', textContent: L.length ? `${L.length} 人設定過密碼` : '還沒有學生登入過' }), btn(open === cid ? '收起' : '學生紀錄與密碼', () => show(cid)), btn('改名', () => { renaming = cid; draw(); list.querySelector('.cl-head input')?.select(); }, 'ghost'), btn('刪除', () => remove(cid), 'danger'));
      if (open === cid) {
        if (!L.length) row.append(Object.assign(document.createElement('p'), { className: 'cl-tip', textContent: '學生第一次登入後，座號會出現在這裡。' })); else {
          const w = document.createElement('div'), t = document.createElement('table'); w.className = 'cl-wrap'; t.className = 'cl-table'; t.innerHTML = '<thead><tr><th>座號</th><th>滾球迷宮</th><th>礦車競速</th><th>方塊勇者</th><th></th></tr></thead><tbody></tbody>';
          for (const s of L) { const r = recs[cid]?.[s], tr = t.tBodies[0].insertRow(); for (const x of [`${s} 號`, r ? tiltText(r.tilt) : '讀取中…', r ? railText(r.rail) : '讀取中…', r ? cubeText(r.cube) : '讀取中…']) tr.insertCell().textContent = x; tr.insertCell().append(btn('重設密碼', () => reset(cid, s)), btn('清除紀錄', () => wipe(cid, s), 'danger')); } w.append(t); row.append(w); }
      }
      list.append(row);
    }
  }
  const lost = e => { list.innerHTML = '<div class="notice warn">要使用班級紀錄，請先到 Firebase 發布 firebase-rules-v23.json。其他功能照常。</div>'; form.querySelector('button').disabled = true; console.warn(e?.message || e); change({}); };
  off = [net.on('classes', v => { all = v || {}; form.querySelector('button').disabled = false; draw(); change(all); }, lost), net.on('classPins', v => { pins = v || {}; draw(); }, () => {})]; draw();
  return { get list() { return all; }, stop() { off.forEach(f => f?.()); el.replaceChildren(); } };
}
/* 選單的選項 */
export const classOptions = (all, now = '') => `<option value="">不指定（不用密碼）</option>${Object.entries(all).sort((a, b) => a[1].name.localeCompare(b[1].name, 'zh-Hant', { numeric: true })).map(([id, c]) => `<option value="${id}"${id === now ? ' selected' : ''}>${c.name.replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`)}</option>`).join('')}`;
