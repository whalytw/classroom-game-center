# 方塊勇者：手感原型（ch1）

第 1 階段：一張田園地圖「田 07 大風車坡」，用來試跑、跳、鏡頭和切換狀態的手感。單機，不連線、不讀寫 Firebase，所以這一階段不需要更新規則。還沒有登錄到 `games.js`。

- 開啟：`cubehero/index.html`
- `js/ch-tune.js` 手感參數（建議值與範圍）；`ch-physics.js` 移動、跳躍、碰撞；`ch-map.js` 地圖資料；`ch-combat.js` 自動戰鬥與數值公式；`ch-world.js` 立體場景；`ch-actor.js` 角色、武器、怪物；`ch-input.js` 圓形搖桿（任意方向，往下推穿過平台，往上保留給繩索與游泳）、左右手版面、鍵盤；`ch-ui.js` 氣泡、名牌、縮圖、音效；`ch-main.js` 主程式
- 改模組後，把所有 `?v=ch1` 的數字加 1
- 素材授權見 `THIRD_PARTY_NOTICES.md`
- 檢查程式在 `.dev/`（不提交）：`ch-walk.mjs` 跳躍高度與可到達性、`ch-look.mjs` 截圖、`ch-play.mjs` 觸控試玩
