# 方塊勇者：小型完整版，單人（ch2）

第 2 階段前半：田園 5 張地圖（01 新芽村口、07 大風車坡、12 蘋果園階梯、23 枯麥田、35 老水車溝）、小屋答題、自動戰鬥、能力、傳送、風之翼與雲上的秘密。單機，紀錄存在平板的 localStorage（`ch.save`），不連線、不讀寫 Firebase，所以這一階段不需要更新規則。還沒有登錄到 `games.js`。

還沒做：3 人同圖、班級密碼存檔、老師頁、規則 v24。

- 開啟：`cubehero/index.html`；開發者檢視工具：`cubehero/viewer.html`
- 網址參數：`?map=12` 指定地圖；`?dev=1&map=12&wing=1&at=20,4` 檢視模式（直接開始、可加風之翼與位置、不寫紀錄）
- 模組：`ch-map.js` 地圖資料、傳送鎖定；`ch-physics.js` 移動、跳躍、飛行、碰撞；`ch-combat.js` 自動戰鬥、讓路與數值；`ch-tune.js` 手感參數；`ch-world.js` 立體場景；`ch-bg.js` 七層捲動背景與各圖配色；`ch-actor.js` 角色、武器、翅膀、史萊姆；`ch-quiz.js` 答題與出題範圍；`ch-save.js` 存檔；`ch-panels.js` 能力、收集、角色、題目、傳送選單；`ch-ui.js` 氣泡、名牌、門牌、縮圖、音效；`ch-input.js` 圓形搖桿、鍵盤；`ch-main.js` 主程式；`ch-viewer.js` 檢視工具
- 題目讀 `question-bank/shared`（`BANK_OF.cubehero`），只用整數答案；數學式用 `railway/js/rr-math.js`
- 雲有兩種：背景的雲底部淡掉、踩不上去；地圖資料 `cloud` 的雲平常半透明，拿到風之翼後變實心、可以踩
- 改模組後，把所有 `?v=ch2` 的數字加 1
- 素材授權見 `THIRD_PARTY_NOTICES.md`
- 檢查程式在 `.dev/`（不提交）：`ch-walk.mjs [地圖]` 物理與可到達性、`ch-play.mjs` 觸控試玩、`ch-flow.mjs` 答題到存檔流程、`ch-fight.mjs` 戰鬥重疊、`ch-view.mjs` 檢視工具、`ch-look.mjs` 截圖
