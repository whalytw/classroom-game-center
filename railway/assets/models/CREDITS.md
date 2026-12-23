# 異次元與賽道旁的模型

下列模型以 **Meshy AI**（https://www.meshy.ai/）生成（Generated with Meshy AI），由本專案作者以 Meshy Pro 方案產生（沉船、戰艦 2026-12-21；三座浮空島、藍鯨、六款熱氣球、獄炎魔龍、翼龍、雷龍、長頸龍、海豚、海龜 2026-12-22），權利屬於作者；
本專案再置中、設定尺寸、縮小貼圖後使用。請勿單獨轉載模型檔。

| 檔案 | 模型 | 三角面 | 遊戲用途 |
|---|---|---:|---|
| shipwreck.glb | 斷成兩截的海盜沉船 | 20,610 | 「海底世界」異次元的標誌物 |
| battleship.glb | 大型宇宙戰艦 | 22,073 | 「宇宙」異次元的標誌物 |
| sky-islands.glb（Plateau） | 翠綠天空高原，最大的浮空島 | 18,586 | 「天空之城」異次元：三條軌道鋪在島上 |
| sky-islands.glb（Citadel、CitadelFar） | 天根城堡浮空島 | 9,500／1,800 | 「天空之城」：軌道旁與遠方天空的小島 |
| sky-islands.glb（Meadow、MeadowFar） | 風語草原浮空島 | 8,000／1,799 | 「天空之城」：軌道旁與遠方天空的小島 |
| blue-whale.glb | 藍鯨（14 根骨頭的骨架、5 組動作為本專案自行製作） | 4,358 | 「深海」異次元：軌道旁的鯨魚與主題大事件 |
| dolphin.glb | 海豚（Meshy 自動綁骨；4 組動作為本專案自行製作） | 5,752 | 「深海」異次元：礦車右邊三隻伴游、軌道附近的海豚群 |
| sea-turtle.glb | 海龜（Meshy 自動綁骨；3 組動作為本專案自行製作） | 5,248 | 「深海」異次元：礦車左邊一隻伴游、軌道附近慢慢游的海龜 |
| inferno-dragon.glb | 獄炎魔龍（Meshy 自動綁骨；下顎骨骼與 23 組動作為本專案自行製作，共 88 根骨頭） | 21,849 | 「天空之城」異次元：橫越天空、從礦車後方俯衝噴火；生物圖鑑 |
| pterosaur.glb | 翼龍（Meshy 自動綁骨；切開的嘴巴、下顎骨骼與 3 組動作為本專案自行製作，共 35 根骨頭） | 6,316 | 「恐龍時代」異次元：每台礦車左右的伴飛翼龍，邊飛邊張嘴叫 |
| brontosaurus.glb | 超長脖子的雷龍（Meshy 自動綁骨；4 組動作為本專案自行製作） | 1,908 | 「恐龍時代」：站在軌道旁的巨型標誌物，仰頭長鳴、低頭探看 |
| sauropod.glb | 長頸龍（Meshy 自動綁骨；3 組動作為本專案自行製作） | 2,012 | 「恐龍時代」：地面上走動、吃草 |
| dino-herd.glb（PteroFar） | 上面那隻翼龍的減面版 | 500 | 「恐龍時代」：高空成群盤旋 |
| balloons.glb（Castle、Celestial、Faceted、Owl、Rainbow、Steampunk，各有 Far 遠看版） | 城堡、日月星辰、彩色拼片、貓頭鷹、彩虹、蒸汽龐克熱氣球 | 各約 3,500～4,600／900 | 「天空之城」：軌道旁、遠方天空與主題大事件；地球賽道旁 |

原始檔與製作腳本保存在作者本機素材庫（Environment_Landmark_Shipwreck_001、Vehicle_Spaceship_Battleship_001、Environment_FloatingIsland_Skyplateau_001、Environment_FloatingIsland_SkyrootCitadel_001、Environment_FloatingIsland_WhisperingMeadow_001、Creature_BlueWhale_Rigged_001、Creature_Dolphin_Rigged_001、Creature_SeaTurtle_Rigged_001、Creature_InfernoDragon_Rigged_001、Creature_Pterosaur_Rigged_001、Creature_Brontosaurus_Rigged_001、Creature_Sauropod_Rigged_001、Vehicle_HotAirBalloon_*_001）。

## 浮空島上的動物與蘑菇屋

`sky-islands.glb` 裡另外包了下列 **Grab3D**（https://grab3d.com/）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；本專案減面、縮小貼圖後使用。

| 節點 | 模型 | 來源 |
|---|---|---|
| Unicorn | 低多邊形獨角獸 | https://grab3d.com/models/creatures/low-poly-unicorn/ |
| Stag | 森林靈鹿 | https://grab3d.com/models/creatures/spirit-stag/ |
| Kitsune | 九尾狐 | https://grab3d.com/models/creatures/kitsune-fox/ |
| Griffin | 獅鷲 | https://grab3d.com/models/creatures/griffin/ |
| Phoenix | 鳳凰 | https://grab3d.com/models/creatures/phoenix/ |
| MushroomHouse | 奇幻蘑菇屋 | https://grab3d.com/models/buildings/fantasy-mushroom-house/ |

龍血樹、猴麵包樹、旅人蕉、巨花魔芋、發光巨菇由程式產生（js/rr-sky-isles.js）。

## 恐龍時代地面上的恐龍

下列 **Grab3D**（https://grab3d.com/）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；本專案減面、縮小貼圖後使用，走路的動作由程式產生（js/rr-dinosaurs.js）。

| 檔案（節點） | 模型 | 來源 |
|---|---|---|
| dino-herd.glb（Triceratops、TriceratopsFar） | 三角龍 | https://grab3d.com/models/creatures/triceratops/ |
| dino-herd.glb（Stegosaurus、StegosaurusFar） | 劍龍 | https://grab3d.com/models/creatures/stegosaurus/ |
| dino-herd.glb（Spinosaurus、SpinosaurusFar） | 棘龍 | https://grab3d.com/models/creatures/spinosaurus/ |
| dino-herd.glb（Velociraptor） | 迅猛龍 | https://grab3d.com/models/creatures/velociraptor/ |
| trex.glb | 暴龍（骨架與 5 組動作為本專案自行製作，和賓果連線同一隻） | https://grab3d.com/models/creatures/t-rex/ |

## 糖果王國的糖果與食物

`candy-foods.glb` 全部是 **CC0 1.0** 的模型（不需標示，仍註明來源；2026-12-22 逐一查證）；本專案減面、把貼圖併成一張圖集、合成一個檔案後使用，每件都在 2,000 面以下。

| 節點 | 模型 | 來源 |
|---|---|---|
| SwirlLollipop、CandyCane、CottonCandy、WrappedCandy、GummyBearRed、GummyBearYellow、Macaron、Praline、Marshmallow、Gumball（各有 Far 遠看版） | Grab3D Candy Set | https://grab3d.com/models/food/candy-set/ |
| JellyBeans（有 Far） | Grab3D Jelly Beans | https://grab3d.com/models/food/jelly-beans/ |
| BowLollipop（有 Far） | Grab3D Lollipop | https://grab3d.com/models/food/lollipop/ |
| WrappedTrio（有 Far） | Grab3D Wrapped Candy | https://grab3d.com/models/food/wrapped-candy/ |
| PeppermintCane（有 Far） | tevy.dev Candy Cane | https://tevy.dev/models/candy-cane |
| 其餘 56 種食物（蛋糕、甜甜圈、冰淇淋、水果、漢堡等） | Kenney Food Kit | https://kenney.nl/assets/food-kit |

原始檔、授權紀錄與製作腳本保存在作者本機素材庫（08_Props 的 Grab3D_CandySet、Grab3D_CozySweetsKit、Tevy_CandyCane、Kenney_FoodKit_202206、_Shared_CandyKingdom）。

## 深海的 CC0 海洋生物

下列 **Grab3D**（https://grab3d.com/ ）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；減面、骨架與動作由本專案製作（2026-12-23）。小丑魚、大白鯊、瓶鼻海豚的底模由 Grab3D 以 AI（Meshy）產生。

| 檔案 | 內容 | 三角面 | 使用位置 | 來源 |
|---|---|---|---|---|
| clownfish.glb | 小丑魚（9 根骨頭、3 組動作；原始 517,626 面） | 7,500 | 「深海」異次元：軌道旁三隻一家 | https://grab3d.com/models/animals/clownfish/ |
| great-white.glb | 大白鯊（10 根骨頭、3 組動作；原始 166,988 面） | 8,500 | 「深海」異次元：軌道附近巡游 | https://grab3d.com/models/animals/great-white-shark/ |
| bottlenose.glb | 瓶鼻海豚（14 根骨頭、4 組動作；原始 71,906 面） | 7,500 | 「深海」異次元：軌道附近的海豚群 | https://grab3d.com/models/animals/dolphin/ |
| crab.glb | 低面數螃蟹（19 根骨頭、3 組動作） | 5,993 | 「深海」異次元：沉船寶箱旁與沙丘上 | https://grab3d.com/models/animals/low-poly-crab/ |

`sea-pack.glb`（3,961 面，7 個模型合一）來自 **Quaternius**「Animated Fish Bundle」（https://poly.pizza/bundle/Animated-Fish-Bundle-ZkGbjS8m8g ），授權 **CC0 1.0**（不需標示，仍註明來源）。只取靜止外形、縮成真實大小、顏色改寫在頂點上；擺尾與拍翅由程式產生（js/rr-reef.js）。

| 包裡的名稱 | 原始檔 | 使用位置 |
|---|---|---|
| Salmon、BlueTang、Clown | Fish1、Fish2、Fish3 | 軌道旁的魚群 |
| Manta | Manta ray | 軌道上方與兩旁的魟魚 |
| Shark、Dolphin、Whale | Shark、Dolphin、Whale | 遠方的鯊魚、海豚、鯨魚 |

原始檔、授權紀錄與製作腳本保存在作者本機素材庫（03_Animals 的 Grab3D_Creatures/Aquatic、Quaternius_AnimatedFishBundle_202207）。
