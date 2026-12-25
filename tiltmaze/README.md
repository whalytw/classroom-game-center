# 滾滾迷宮

學生傾斜平板讓球滾過立體迷宮（正上方俯視），在中繼站答題存檔，點亮足夠的站後終點才出現。

- `host.html` 教師大螢幕、`join.html` 學生平板、`viewer.html` 開發者檢視工具、`check.html` 感測器檢測（短網址 `/t/`）
- 競賽方式（開房間後選）：同一張迷宮比時間、限時闖關比關數、分組合計（每人平均過關數）
- 答錯：中繼站變灰 15 秒、球可通過；掉落：3 秒後回到最近的存檔點，不另外處罰
- 題庫：沿用 `railway/question-bank`
- Firebase：需要 `firebase-rules-v20.json`（v19 加上 `tmPos`、`tmLog`）
- 本機測試：`host.html?mock=1`，學生頁 `join.html?t=join-test&mock=1`
- 改任何模組後，把全部 `?v=tm2` 一起加 1

## 素材來源

迷宮、裝飾與球的模型由 `js/tm-scene.js` 產生；`assets/` 的貼圖與縮圖由自製 Blender 材質輸出，音效由程式合成，沒有使用第三方素材。
3D 引擎 three.js（MIT，授權見 `railway/vendor/THREE-LICENSE.txt`）。
