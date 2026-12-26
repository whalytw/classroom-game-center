/* 數學實驗室題庫的載入清單：教師頁、學生頁、檢視工具都只引用這一個檔，新增題庫檔只要加在這裡。
   要放在 js/bank.js（題庫中樞）後面；依順序載入，網址後面的 ?v= 會一起帶給每個檔。 */
'use strict';
(function () {
  const src = document.currentScript.src, base = src.slice(0, src.lastIndexOf('/') + 1), v = new URL(src).search;
  const files = ['gen-kit', 'easy-kit',
    '1A', 'gen-1A', 'play-1A', 'play2-1A', 'easy-1A', 'more-1A',
    '3A', '3A-u05-07', 'gen-3A', 'play-3A', 'play2-3A', 'easy-3A', 'more-3A',
    '3B',
    '4A', 'gen-4A', 'play-4A', 'play2-4A', 'easy-4A', 'more-4A',
    '4B'];
  document.write(files.map(f => `<script src="${base}${f}.js${v}"><\/script>`).join(''));
})();
