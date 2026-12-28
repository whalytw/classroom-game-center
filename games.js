/* 每個遊戲的欄位：hostPage 教師大螢幕、joinPage 學生頁；
   records：學生有個人紀錄，開房間時可以選班級（account/README.md）；
   viewer（可省略）：給開發者檢視畫面、確認要不要修正的工具 { page, label }，按鈕只出現在大廳「目前房間」已建立的房間卡右下角 */
export const games = [
  {
    id: "rational-shooter",
    name: "射擊畫面上的有理數",
    description: "射擊畫面上的有理數，支援單人與合作模式。",
    enabled: true,
    hostPage: "./host.html",
    joinPage: "./join.html"
  },
  {
    id: "trig-graph-shooter",
    name: "三角函數圖形射擊",
    description: "依手機上的三角函數式，射擊大螢幕六張圖形中的正確答案。",
    enabled: true,
    hostPage: "./trig-host.html",
    joinPage: "./trig-join.html"
  },
  {
    id: "math-lab",
    name: "數學實驗室",
    description: "高中數學複習闖關（25 種玩法）：學生用平板各自闖關、可重玩，大螢幕即時排行榜，結束後檢討全班錯題。",
    enabled: true,
    hostPage: "./mathlab/host.html",
    joinPage: "./mathlab/join.html",
    viewer: { page: "./mathlab/viewer.html", label: "🎬 數學實驗室檢視工具" }
  },
  {
    id: "railway-race",
    records: true,
    name: "礦車競速",
    description: "全班同時出發的 3D 礦車心算競速：學生用平板各自作答、答對換噴射加速，左右車道看得到身邊的同學超車；大螢幕轉播前三名與全班賽況。",
    enabled: true,
    hostPage: "./railway/host.html",
    joinPage: "./railway/join.html",
    viewer: { page: "./railway/items.html", label: "🎬 礦車競速檢視工具" }
  },
  {
    id: "bingo",
    name: "賓果連線",
    description: "全班平板各自排好賓果表，每輪先選希望號碼、再答一題數學實驗室的題目；答對的人越容易開出自己想要的號碼。全班同步看開獎動畫，先達到指定連線數的前幾名獲勝。",
    enabled: true,
    hostPage: "./bingo/host.html",
    joinPage: "./bingo/join.html",
    viewer: { page: "./bingo/anims.html", label: "🎬 賓果連線檢視工具" }
  },
  {
    id: "tilt-maze",
    records: true,
    name: "滾球迷宮",
    description: "學生傾斜平板讓球滾過立體迷宮，在中繼站答數學題存檔，答對足夠的題數終點才會出現。500 關分 1～10 星，有彎道、斜向、漩渦等八種迷宮，加上傳送點、立體路線、按鈕門、移動平台、岔路答題門等機關；12 種主題、5 種畫風、20 種球；老師可自選或隨機快選關卡，比時間、比過關數或分組合計。",
    enabled: true,
    hostPage: "./tiltmaze/host.html",
    joinPage: "./tiltmaze/join.html",
    viewer: { page: "./tiltmaze/viewer.html", label: "🎬 滾球迷宮檢視工具" }
  },
  {
    id: "cube-hero",
    records: true,
    name: "方塊勇者",
    description: "橫向跳躍的數學 RPG：學生扮演方塊動物，跑跳探索 5 張田園地圖，進小屋答數學題得經驗、打史萊姆、升級加能力，集滿羽毛就能飛上雲找秘密。每張地圖最多 3 人同行，怪物和小屋共用；等級、裝備和收集跟著班級座號保存。老師可選單元、難度和時間，大螢幕看世界地圖、排行與錯題檢討。",
    enabled: true,
    hostPage: "./cubehero/host.html",
    joinPage: "./cubehero/index.html",
    viewer: { page: "./cubehero/viewer.html", label: "🎬 方塊勇者檢視工具" }
  }
];
