/* 頁內確認視窗（所有遊戲共用），取代瀏覽器的 confirm()／alert()。
   系統視窗有兩個問題：會讓全螢幕跳掉，而且開著的時候整個網頁停住，由教師頁推進的遊戲（換輪、結算）會讓全班一起等。
   這裡用 <dialog>：蓋在全螢幕畫面上面、背後的遊戲照常進行。
     if (!await ask('確定結束？')) return;      // 等待期間狀況可能已經改變，後面要再檢查一次
     tell('至少要保留 2 種玩法。'); */
const CSS = `
.cgc-ask { border: 2px solid #3d6ea8; border-radius: 18px; padding: 0; width: min(520px, calc(100vw - 32px)); background: #12233c; color: #eaf4ff; box-shadow: 0 24px 80px rgba(0,0,0,.6); font-family: inherit; }
.cgc-ask::backdrop { background: rgba(3,10,22,.55); }
.cgc-ask p { margin: 0; padding: 26px 26px 20px; font-size: 1.2rem; line-height: 1.65; font-weight: 700; white-space: pre-line; text-align: left; color: inherit; }
.cgc-ask div { display: flex; justify-content: flex-end; gap: 12px; padding: 0 26px 24px; }
.cgc-ask button { min-width: 104px; min-height: 48px; border: 2px solid transparent; border-radius: 12px; padding: 8px 20px; font: inherit; font-size: 1.1rem; font-weight: 800; cursor: pointer; }
.cgc-ask .no { background: transparent; border-color: #4a6f9c; color: #c4d8f0; }
.cgc-ask .yes { background: #2fbf71; color: #04240f; }
.cgc-ask button:focus-visible { outline: 3px solid #ffd54a; outline-offset: 2px; }`;
let queue = Promise.resolve();

function open(message, buttons) {
  const run = () => new Promise(resolve => {
    if (!document.getElementById('cgcAskCss')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cgcAskCss', textContent: CSS }));
    const box = document.createElement('dialog');
    box.className = 'cgc-ask';
    const text = document.createElement('p'), row = document.createElement('div');
    text.textContent = message;
    let answer = false;
    for (const [label, value, cls] of buttons) {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className: cls });
      b.addEventListener('click', () => { answer = value; box.close(); });
      row.appendChild(b);
    }
    box.append(text, row);
    // 按鍵、點擊不要傳到背後的遊戲（例如快速鍵）
    for (const type of ['keydown', 'keyup', 'click', 'pointerdown', 'pointerup', 'touchend']) box.addEventListener(type, e => e.stopPropagation());
    box.addEventListener('close', () => { box.remove(); resolve(answer); }, { once: true });
    document.body.appendChild(box);
    box.showModal();
    row.lastElementChild.focus();
  });
  return queue = queue.then(run, run);   // 同時有兩個就排隊，一個一個問
}
export const ask = message => open(message, [['取消', false, 'no'], ['確定', true, 'yes']]);
export const tell = message => open(message, [['知道了', true, 'yes']]);
