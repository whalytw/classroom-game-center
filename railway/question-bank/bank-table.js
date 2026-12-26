/* 題庫數量表：礦車競速、賓果連線、滾球迷宮共用同一份題庫（這個資料夾），三個檢視工具都用這張表。
   bankTable(容器)：依冊別列出每一章三個難度的題數與題型數。同一種題型＝把數字和它前面的正負號拿掉之後，題目一樣。 */
export const shapeOf = s => String(s).normalize('NFKC').replace(/\s+/g, '').replace(/\d+(\.\d+)?/g, '#').replace(/[+−-]+#/g, '#').replace(/[+−-]/g, '±');
const V = new URL(import.meta.url).search, url = f => new URL(`./${f}.json${V}`, import.meta.url), LEVELS = ['簡單', '中等', '困難'];
const CSS = `.bk { display: grid; gap: 6px; color: #dfe8f7; font-size: .9rem; } .bk details { background: #13233b; border: 2px solid #24406a; border-radius: 12px; padding: 6px 10px; }
.bk summary { cursor: pointer; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; font-weight: 800; list-style: none; } .bk summary::-webkit-details-marker { display: none; } .bk summary::before { content: '▸'; color: #7f9cc7; } .bk details[open] summary::before { content: '▾'; }
.bk summary b { margin-left: auto; color: #ffd34d; white-space: nowrap; } .bk table { width: 100%; border-collapse: collapse; font-size: .85em; margin-top: 4px; } .bk th { color: #9fb6d6; font-weight: 700; } .bk th, .bk td { padding: 3px 4px; border-top: 1px solid #22385a; text-align: right; font-variant-numeric: tabular-nums; } .bk th:first-child, .bk td:first-child { text-align: left; }
.bk td small { display: block; color: #8ea6c9; white-space: nowrap; } .bk td.low small { color: #ffb45e; } .bk p { margin: 0; font-size: .85em; line-height: 1.6; color: #9fb6d6; } .bk .err { color: #ff8b8b; }`;
export function bankStyle() { if (!document.getElementById('bkCss')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'bkCss', textContent: CSS })); }
/* 每個單元檔的統計：[{ n 題數, k 題型數 } × 3 個難度] */
export async function bankCounts() {
  const get = async f => { const r = await fetch(url(f)); if (!r.ok) throw new Error(`${f}.json（${r.status}）`); return r.json(); }, books = await get('books'), count = {};
  await Promise.all([...new Set(books.flatMap(b => b.units.map(u => u.topic)))].map(async t => { try { const q = await get(t); count[t] = [1, 2, 3].map(l => { const p = q.filter(x => x.level === l); return { n: p.length, k: new Set(p.map(x => shapeOf(x.prompt))).size }; }); } catch { count[t] = null; } }));
  return { books, count };
}
export async function bankTable(box) {
  bankStyle(); box.classList.add('bk'); box.textContent = '讀取題庫中…';
  try {
    const { books, count } = await bankCounts(), sum = c => c ? c.reduce((a, x) => a + x.n, 0) : 0, cell = x => `<td class="${x.k < 6 ? 'low' : ''}">${x.n}<small>${x.k} 種題型</small></td>`;
    box.innerHTML = books.map(b => `<details><summary>${b.name}<b>${b.units.reduce((a, u) => a + sum(count[u.topic]), 0)} 題</b></summary><table><tr><th>章節</th>${LEVELS.map(l => `<th>${l}</th>`).join('')}<th>合計</th></tr>${b.units.map(u => { const c = count[u.topic]; return `<tr><td>${u.label}</td>${c ? c.map(cell).join('') + `<td>${sum(c)}</td>` : '<td colspan="4" class="err">讀不到</td>'}</tr>`; }).join('')}</table></details>`).join('')
      + `<p>題庫共 ${Object.keys(count).length} 個單元、${Object.values(count).reduce((a, c) => a + sum(c), 0)} 題；同一個單元在兩冊都有時（例如 3A、3B 的向量）只算一次。題型＝只有數字不同的算同一種；少於 6 種用橘色標示，學生容易覺得重複。</p>`;
  } catch (e) { box.innerHTML = `<span class="err">讀不到題庫：${e.message}</span>`; }
}
