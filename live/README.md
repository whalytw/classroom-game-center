# live：四個遊戲共用的標題畫面、檢討同步、教師語音

賓果連線、滾球迷宮、礦車競速、數學實驗室共用。改這裡任何檔案後，把全部 `?v=lv1` 一起加 1（四個遊戲的 `join.html`、`*-host.js`、`*-join.js`、`*-ink.js` 也有）。

## 標題畫面
- `title.js`、`title.css` 只是播放程式；每個遊戲各有自己的影片：`titles/{tilt,rail,bingo,lab}-intro.mp4`（演出 5.6 秒）、`-loop.mp4`（4 秒無縫循環）、`.webp`（影片放不出來時的靜態圖，另加動畫）
- 只重做某個遊戲的影片時，只要改那個遊戲 `join.html` 裡 `title.js?v=` 的版本號（影片網址會跟著換；數學實驗室目前是 lv2），檢視工具 `viewer.html` 也一起改
- 流程：演出 → 循環畫面＋「觸控螢幕或按任意鍵開始」→ 至少再停 3 秒 → 選座號。同一個分頁重新整理不再播。影片沒有聲音，按下時才有開始音效（瀏覽器規定要先觸控才能出聲）
- `preload/*.json`：標題出現前就開始抓的遊戲檔案，`{v}` 會換成該遊戲的版本號。遊戲增減素材後要重新量測產生
- 本機測試略過標題：網址加 `&notitle`（只在 localhost 有效）

## 錯題檢討筆跡同步
- `ink.js` 是四個遊戲共用的畫筆。`teacher.js` 每 0.1 秒把新筆跡寫到 `live/{room}/ink`；`student.js` 在平板開啟講解頁（`board.html`，數學實驗室是 `mathlab/board.html`）
- 學生沒在遊戲中會自動打開；遊戲中只出現「看老師講解」小按鈕，不蓋住遊戲

## 教師麥克風
- `voice-host.js`、`voice-guest.js`：先用 WebRTC 直接連線；7.5 秒連不上就改由 Firebase 轉送（每台約 16 kbps）
- 老師說話時，平板的遊戲聲音自動降到三成；學生可以點「老師說話中」靜音
- 麥克風需要 https 與瀏覽器授權；教師關閉頁面就停止

## 大螢幕音樂開關
- `music.js`：四個教師端頂列的「🎵 音樂 開／關」，只管這台電腦的背景音樂與配樂（含頒獎），音效和學生平板不受影響；選擇記在這台電腦（`cgcMusic.遊戲代號`）
- 各遊戲的聲音模組提供 `muteMusic(開)`：關掉時音樂照樣往前播，再打開就接上。數學實驗室原本沒有音樂，由 `mathlab/js/ml-music.js` 播滾球迷宮的自製曲目，預設關
- 設定選「不播」時按鈕顯示關，老師按開仍會播；設定改了就以新設定為準

## Firebase
需要 `firebase-rules-v21.json`（v20 原樣，加上 `live`、`liveRtc`）。沒發布時遊戲照常，只有同步與麥克風不能用。

## 檢視工具
`viewer.html?g=tilt|rail|bingo|lab`：重播標題、直向、備援畫面、筆跡同步示範，不連線、不寫資料。四個遊戲的檢視工具都有連結。

## 素材來源
- 標題字 Noto Sans TC（SIL OFL 1.1），擠出成立體字後算成影片
- 礦車競速：動物為 Kenney「Cube Pets」（CC0）；礦車、沙漠素材同遊戲
- 賓果連線：國王、夜店 DJ、橘貓為 Grab3D（CC0），熊貓為 Quaternius（CC0），見 `bingo/assets/models/CREDITS.md`
- 數學實驗室：法師、遊俠為 KayKit Adventurers（CC0）
- 滾球迷宮與其他場景由程式產生；影片以 three.js（MIT）逐格算圖
