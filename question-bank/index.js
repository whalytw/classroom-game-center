/* 題庫集中管理區的入口：每個遊戲都從這裡拿自己的題庫，不直接指到題目檔。
   BANK_OF：遊戲 → 題庫資料夾（和這個檔放在一起）。要讓某個遊戲改用別份題庫，只改這張表。
   數學實驗室的題庫（mathlab 資料夾）是程式樣板，不是題目檔，由 mathlab/load.js 載入。說明見 README.md。 */
export const BANK_OF = { railway: 'shared', bingo: 'shared', tiltmaze: 'shared', cubehero: 'shared' };

const V = new URL(import.meta.url).search, banks = new Map();
/* 一份題庫：books()＝冊別目錄 [{ id, name, units: [{ label, topic }] }]，topic(t)＝一個單元的題目陣列；
   每個檔只讀一次，讀取失敗下次會重試 */
function open(folder) {
  const files = new Map();
  const get = (f, message) => {
    if (!files.has(f)) files.set(f, fetch(new URL(`./${folder}/${f}.json${V}`, import.meta.url)).then(r => { if (!r.ok) throw new Error(message); return r.json(); }).catch(e => { files.delete(f); throw e; }));
    return files.get(f);
  };
  return { folder, books: () => get('books', '題庫目錄載入失敗'), topic: t => get(t, '題庫載入失敗：' + t) };
}
export function bankFor(game) {
  const folder = BANK_OF[game];
  if (!folder) throw new Error('題庫入口沒有登記這個遊戲：' + game);
  if (!banks.has(folder)) banks.set(folder, open(folder));
  return banks.get(folder);
}
