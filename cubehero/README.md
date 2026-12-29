# 方塊勇者：3 人同圖（ch3）

田園 5 張地圖（01 新芽村口、07 大風車坡、12 蘋果園階梯、23 枯麥田、35 老水車溝）：小屋答題、自動戰鬥、能力、傳送、風之翼與雲上的秘密。每張地圖最多 3 人，怪物和小屋共用；紀錄跟著班級座號。

**教室連線要先到 Firebase 發布 `firebase-rules-v24.json`**（v23 原樣加上 5 個節點）。沒發布時單機版照常，教室連線不能用。

## 開啟
- 老師頁：`cubehero/host.html`（由大廳開房間進入）；學生：QR Code → `c/#通行證` → `cubehero/index.html?t=通行證`
- 單機版：`cubehero/index.html`，紀錄存在平板的 localStorage（`ch.save`），不連線
- 開發者檢視工具：`cubehero/viewer.html`（大廳房間卡右下角）。怪物圖鑑（50 種、各 3 級以上）、武器、防具、道具都有編號，防具和武器可以穿在 24 種動物身上看
- 網址參數：`?map=12` 指定地圖；`?dev=1&map=12&wing=1&at=20,4` 檢視模式（不寫紀錄）；`?mock=1` 模擬資料庫（只限 localhost）：`host.html?mock=1` 建房間 TEST，加 `&cls=高一甲` 就是選了班級的房間，學生開 `index.html?t=join-test&mock=1`

## 連線規則
- 每張地圖依人數開好幾區（每 15 人多一區，最多 9 區），每區最多 3 人；傳送時優先進已經有人的區。目的地全滿或全鎖時會臨時開放一張
- 最早進來的平板負責算怪物，離開時交給下一位。斷線 60 秒釋出位子
- 清光怪物後，所有人離開才重置；沒清光就維持原樣。所有人離開後小屋重新開放
- 小屋一次一人：答對對所有人關閉；答錯等 15 秒換題；羽毛小屋答對時同圖的人一起拿到羽毛
- 出過力的人都有怪物的經驗和金幣；5 分鐘沒答題，怪物經驗降為 1。開選單、答題時不會被攻擊
- 停在同一點會自動讓開（`ch-team.js`）：同伴的位置晚約 0.4 秒，同伴在移動時不可以用位置判斷左右，否則兩個人會往同一邊滑個不停
- 升降台、木筏依伺服器時間；名次依這節課答題得到的經驗值

## 資料（`firebase-rules-v24.json`）
- `chSeat/{房}/{圖-區}/{0～2}` 位子；`chMap/{房}/{圖-區}` 小屋、怪物、傷害；`chPos/{房}/{圖-區}/{uid}` 位置；`chMe/{房}/{uid}` 個人摘要；`chLog/{房}/{uid}/{局}/{題}` 作答
- 個人紀錄：`classRec/{班級}/{座號}/cube`（見 `account/README.md`）
- 關閉房間時由 `admin.js` 清除 ch 開頭的節點

## 模組（`js/`）
- 遊戲：`ch-map.js` 地圖資料、傳送鎖定；`ch-physics.js` 移動、跳躍、飛行、碰撞；`ch-combat.js` 自動戰鬥、讓路與數值；`ch-tune.js` 手感參數；`ch-world.js` 立體場景；`ch-bg.js` 七層捲動背景；`ch-actor.js` 角色、武器、翅膀、史萊姆；`ch-quiz.js` 答題與出題範圍；`ch-save.js` 存檔；`ch-panels.js` 各選單；`ch-ui.js` 氣泡、名牌、門牌、縮圖、音效；`ch-input.js` 圓形搖桿、鍵盤；`ch-main.js` 主程式；`ch-viewer.js` 檢視工具
- 圖鑑（目前只有檢視工具用，還沒放進關卡）：`ch-bestiary.js` 怪物種類、等級外觀與裝飾定位；`ch-gear.js` 武器、防具、道具與穿戴位置；`ch-parts.js` 程式產生的零件（角、晶石、火焰、肩甲等）
- 連線：`ch-net.js` Firebase；`ch-room.js` 位子、小屋、怪物的讀寫；`ch-team.js` 同伴的畫面與同步；`ch-join.js` 學生加入、登入、狀態；`ch-host.js` 老師頁；`ch-review.js` 錯題檢討；`ch-common.js` 共用設定
- 測試：`ch-mock.js`、`ch-mock-db.js`、`ch-tree.js` 模擬資料庫；`ch-rules.js` 規則檢查
- 改模組後，把 `cubehero/` 與 `c/` 所有 `?v=ch4` 的數字加 1

## 其他
- 題目讀 `question-bank/shared`（`BANK_OF.cubehero`），只用整數答案；數學式用 `railway/js/rr-math.js`
- 雲有兩種：背景的雲底部淡掉、踩不上去；地圖資料 `cloud` 的雲平常半透明，拿到風之翼後變實心、可以踩
- 素材授權見 `THIRD_PARTY_NOTICES.md`
- 檢查程式在 `.dev/`（不提交）：`ch-multi.mjs 輸出資料夾` 老師＋四台學生；`ch-login.mjs 輸出資料夾 寬 高` 密碼與換平板；`ch-crowd.mjs` 讓開；`ch-ride.mjs 輸出資料夾` 同乘升降台；`ch-links.mjs` 短網址與大廳；`ch-pack.mjs 原始檔資料夾` 整理模型；`ch-zoo.mjs` 怪物等級總覽圖；`ch-gearsheet.mjs` 裝備總覽與試穿圖；`ch-view.mjs 分類 寬 高 資料夾` 與 `ch-old.mjs` 檢視工具逐項檢查；`ch-rules-test.mjs` 規則；`ch-walk.mjs` 可到達性；`ch-play.mjs`、`ch-flow.mjs`、`ch-fight.mjs`、`ch-look.mjs` 單機版
