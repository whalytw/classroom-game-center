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
| sea-turtle.glb | 海龜（Meshy 自動綁骨；3 組動作為本專案自行製作） | 5,248 | 「深海」異次元：在礦車左前方慢慢游、被追過去的一隻，軌道附近慢慢游的海龜 |
| inferno-dragon.glb | 獄炎魔龍（Meshy 自動綁骨；下顎骨骼與 23 組動作為本專案自行製作，共 88 根骨頭） | 21,849 | 「天空之城」異次元：橫越天空、從礦車後方俯衝噴火；生物圖鑑 |
| pterosaur.glb | 翼龍（Meshy 自動綁骨；切開的嘴巴、下顎骨骼與 3 組動作為本專案自行製作，共 35 根骨頭） | 6,316 | 「恐龍時代」異次元：每台礦車左右的伴飛翼龍，邊飛邊張嘴叫 |
| brontosaurus.glb | 超長脖子的雷龍（Meshy 自動綁骨；4 組動作為本專案自行製作） | 1,908 | 「恐龍時代」：站在軌道旁的巨型標誌物，仰頭長鳴、低頭探看 |
| sauropod.glb | 長頸龍（Meshy 自動綁骨；3 組動作為本專案自行製作） | 2,012 | 「恐龍時代」：地面上走動、吃草 |
| dino-herd.glb（PteroFar） | 上面那隻翼龍的減面版 | 500 | 「恐龍時代」：高空成群盤旋 |
| balloons.glb（Castle、Celestial、Faceted、Owl、Rainbow、Steampunk，各有 Far 遠看版） | 城堡、日月星辰、彩色拼片、貓頭鷹、彩虹、蒸汽龐克熱氣球 | 各約 3,500～4,600／900 | 「天空之城」：軌道旁、遠方天空與主題大事件；地球賽道旁 |

原始檔與製作腳本保存在作者本機素材庫（Environment_Landmark_Shipwreck_001、Vehicle_Spaceship_Battleship_001、Environment_FloatingIsland_Skyplateau_001、Environment_FloatingIsland_SkyrootCitadel_001、Environment_FloatingIsland_WhisperingMeadow_001、Creature_BlueWhale_Rigged_001、Creature_Dolphin_Rigged_001、Creature_SeaTurtle_Rigged_001、Creature_InfernoDragon_Rigged_001、Creature_Pterosaur_Rigged_001、Creature_Brontosaurus_Rigged_001、Creature_Sauropod_Rigged_001、Vehicle_HotAirBalloon_*_001）。

## 浮空島上的動物與蘑菇屋

下列 **Grab3D**（https://grab3d.com/）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；本專案減面、縮小貼圖後使用。前五種在 `sky-beasts.glb`，蘑菇屋在 `sky-islands.glb`。靈鹿、九尾狐、獅鷲、鳳凰的原始模型表面有破洞，由本專案重建成沒有破洞的表面，再把原本的顏色轉印回去。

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

下列 **Grab3D**（https://grab3d.com/）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；本專案把有破洞的表面重建補好、減面、縮小貼圖後使用，走路的動作由程式產生（js/rr-dinosaurs.js）。

| 檔案（節點） | 模型 | 來源 |
|---|---|---|
| dino-herd.glb（Triceratops、TriceratopsFar） | 三角龍 | https://grab3d.com/models/creatures/triceratops/ |
| dino-herd.glb（Stegosaurus、StegosaurusFar） | 劍龍 | https://grab3d.com/models/creatures/stegosaurus/ |
| dino-herd.glb（Spinosaurus、SpinosaurusFar） | 棘龍 | https://grab3d.com/models/creatures/spinosaurus/ |
| dino-herd.glb（Velociraptor、VelociraptorFar） | 迅猛龍 | https://grab3d.com/models/creatures/velociraptor/ |
| trex.glb | 暴龍（骨架、下顎骨骼、牙齒與 7 組動作為本專案自行製作；賓果連線用的是同一隻的舊版） | https://grab3d.com/models/creatures/t-rex/ |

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

## 蛋糕城堡（本專案自製）

`cake-castle.glb`：糖果王國的大型地標，四層蛋糕、二十三座塔，135,258 面。由本專案的 Blender 腳本從零產生，沒有使用第三方模型或貼圖；權利屬於作者。原始檔與腳本保存在作者本機素材庫（06_Buildings/Building_Candy_CakeCastle_001）。

## 巨大暴龍骸骨（本專案自製）

`rex-skeleton.glb`：恐龍時代的大型地標，軌道從嘴巴進去、穿過肋骨，112,046 面。由本專案的 Blender 腳本從零產生，沒有使用第三方模型或貼圖；權利屬於作者。原始檔與腳本保存在作者本機素材庫（07_Environment/Landmarks/Environment_Landmark_RexSkeleton_001）。

## 終點與頒獎組（本專案自製）

`festival.glb`：終點門、看台、旗子、頒獎台、獎盃，共 32,976 面。由本專案的 Blender 腳本從零產生，沒有使用第三方模型或貼圖；權利屬於作者。看台上的動物觀眾是 Kenney「Cube Pets」（CC0），和礦車上的動物是同一套模型。原始檔與腳本保存在作者本機素材庫（07_Environment/Landmarks/Environment_Set_RaceFestival_001）。

## 深海的 CC0 海洋生物

下列 **Grab3D**（https://grab3d.com/ ）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；減面、骨架與動作由本專案製作（2026-12-23）。小丑魚、大白鯊、瓶鼻海豚的底模由 Grab3D 以 AI（Meshy）產生。

| 檔案 | 內容 | 三角面 | 使用位置 | 來源 |
|---|---|---|---|---|
| clownfish.glb | 小丑魚（9 根骨頭、3 組動作；原始 517,626 面） | 7,500 | 「深海」異次元：軌道旁三隻一家 | https://grab3d.com/models/animals/clownfish/ |
| great-white.glb | 大白鯊（11 根骨頭、含下顎，5 組動作；原始 166,988 面） | 8,500 | 「深海」異次元：大白鯊追車、軌道附近巡游 | https://grab3d.com/models/animals/great-white-shark/ |
| bottlenose.glb | 瓶鼻海豚（14 根骨頭、4 組動作；原始 71,906 面） | 7,500 | 「深海」異次元：軌道附近的海豚群 | https://grab3d.com/models/animals/dolphin/ |
| crab.glb | 低面數螃蟹（19 根骨頭、3 組動作） | 5,993 | 「深海」異次元：沉船寶箱旁與沙丘上 | https://grab3d.com/models/animals/low-poly-crab/ |

`sea-pack.glb`（3,961 面，7 個模型合一）來自 **Quaternius**「Animated Fish Bundle」（https://poly.pizza/bundle/Animated-Fish-Bundle-ZkGbjS8m8g ），授權 **CC0 1.0**（不需標示，仍註明來源）。只取靜止外形、縮成真實大小、顏色改寫在頂點上；擺尾與拍翅由程式產生（js/rr-reef.js）。

| 包裡的名稱 | 原始檔 | 使用位置 |
|---|---|---|
| Salmon、BlueTang、Clown | Fish1、Fish2、Fish3 | 軌道旁的魚群 |
| Manta | Manta ray | 軌道上方與兩旁的魟魚 |
| Shark | Shark | 遠方的鯊魚群 |
| Dolphin、Whale | Dolphin、Whale | 2026-12-23 起改用 sea-animals.glb 的虎鯨、座頭鯨；檔案裡還留著，不再顯示 |

原始檔、授權紀錄與製作腳本保存在作者本機素材庫（03_Animals 的 Grab3D_Creatures/Aquatic、Quaternius_AnimatedFishBundle_202207）。

## 路邊的動物與深海的大型動物

下列 **Grab3D**（https://grab3d.com/ ）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；2026-12-23 由本專案作者下載，破洞修補、減面、貼圖合併由本專案製作，走動、吃草、游泳的動作由程式產生（js/rr-land-animals.js、js/rr-reef.js）。

`land-animals.glb`：21 種，每種有近看（約 2,300 面）與遠看（約 480 面）兩版。`sea-animals.glb`：5 種，近看約 3,000 面、遠看約 700 面。

| 檔案（節點） | 模型 | 使用位置 | 來源 |
|---|---|---|---|
| land-animals.glb（Cow） | 荷蘭乳牛 | 田園、鄉村的路邊 | https://grab3d.com/models/animals/cow/ |
| land-animals.glb（Sheep） | 黑面綿羊 | 丘陵、田園、鄉村的路邊 | https://grab3d.com/models/animals/sheep/ |
| land-animals.glb（RedDeer） | 紅鹿 | 森林的路邊 | https://grab3d.com/models/animals/red-deer-stag/ |
| land-animals.glb（Deer） | 白尾鹿 | 森林、丘陵、湖畔的路邊 | https://grab3d.com/models/animals/deer/ |
| land-animals.glb（Reindeer） | 馴鹿 | 雪地的路邊 | https://grab3d.com/models/animals/reindeer/ |
| land-animals.glb（Camel） | 單峰駱駝 | 沙漠的路邊 | https://grab3d.com/models/animals/dromedary-camel/ |
| land-animals.glb（Penguin） | 皇帝企鵝 | 雪地的路邊 | https://grab3d.com/models/animals/penguin/ |
| land-animals.glb（Horse） | 棕馬 | 田園、鄉村的路邊 | https://grab3d.com/models/animals/horse/ |
| land-animals.glb（Pig） | 豬 | 田園、鄉村的路邊 | https://grab3d.com/models/animals/pig/ |
| land-animals.glb（Donkey） | 驢 | 田園、鄉村的路邊 | https://grab3d.com/models/animals/donkey/ |
| land-animals.glb（Chicken） | 紅棕母雞 | 田園、鄉村的路邊 | https://grab3d.com/models/animals/chicken/ |
| land-animals.glb（Bear） | 棕熊 | 森林的路邊 | https://grab3d.com/models/animals/bear/ |
| land-animals.glb（Fox） | 赤狐 | 森林、丘陵的路邊 | https://grab3d.com/models/animals/fox/ |
| land-animals.glb（Moose） | 駝鹿 | 森林的路邊 | https://grab3d.com/models/animals/moose/ |
| land-animals.glb（Wolf） | 灰狼 | 森林的路邊 | https://grab3d.com/models/animals/wolf/ |
| land-animals.glb（Duck） | 綠頭鴨 | 湖畔的路邊 | https://grab3d.com/models/animals/duck/ |
| land-animals.glb（Swan） | 疣鼻天鵝 | 湖畔的路邊 | https://grab3d.com/models/animals/swan/ |
| land-animals.glb（Capybara） | 水豚 | 湖畔的路邊 | https://grab3d.com/models/animals/capybara/ |
| land-animals.glb（PolarBear） | 北極熊 | 雪地的路邊 | https://grab3d.com/models/animals/polar-bear/ |
| land-animals.glb（Seal） | 港海豹 | 雪地的路邊 | https://grab3d.com/models/animals/seal/ |
| land-animals.glb（ArcticWolf） | 北極狼 | 雪地的路邊 | https://grab3d.com/models/animals/arctic-wolf/ |
| sea-animals.glb（Humpback） | 座頭鯨 | 異次元「深海」的遠方 | https://grab3d.com/models/animals/humpback-whale/ |
| sea-animals.glb（Orca） | 虎鯨 | 異次元「深海」的遠方 | https://grab3d.com/models/animals/orca/ |
| sea-animals.glb（Lobster） | 藍龍蝦 | 異次元「深海」的海床 | https://grab3d.com/models/animals/lobster/ |
| sea-animals.glb（Octopus） | 章魚 | 異次元「深海」的海床 | https://grab3d.com/models/animals/octopus/ |
| sea-animals.glb（Jellyfish） | 紅水母 | 異次元「深海」的大型水母 | https://grab3d.com/models/animals/jellyfish/ |

原始檔、授權紀錄與製作腳本保存在作者本機素材庫（03_Animals 的 Grab3D_AnimalsLowPoly_202612）。

## 植物、岩石與珊瑚

下列 **Grab3D**（https://grab3d.com/ ）的模型，授權 **CC0 1.0**（不需標示，仍註明來源）；2026-12-24 由本專案作者下載，破洞修補、減面、貼圖合併由本專案製作，隨風搖擺由程式產生（js/rr-plants.js）。

每個檔案裡的植物共用一張貼圖。近看版約 900～1,700 面；多數另有遠看版（節點名稱加 Far，約 60～400 面，只有頂點顏色）。

| 檔案（節點） | 模型 | 使用位置 | 來源 |
|---|---|---|---|
| plants.glb（Oak） | 橡樹 | 森林、丘陵、田園、鄉村、湖畔 | https://grab3d.com/models/nature/oak-tree/ |
| plants.glb（Autumn） | 秋樹 | 森林、丘陵、田園、鄉村、火山 | https://grab3d.com/models/nature/autumn-tree/ |
| plants.glb（Maple） | 楓樹 | 森林、丘陵 | https://grab3d.com/models/nature/maple-tree/ |
| plants.glb（Cherry） | 櫻花樹 | 鄉村、湖畔 | https://grab3d.com/models/nature/cherry-blossom-tree/ |
| plants.glb（Pine） | 松樹 | 森林、丘陵、雪地 | https://grab3d.com/models/nature/pine-tree/ |
| plants.glb（Spruce） | 雲杉 | 森林、丘陵 | https://grab3d.com/models/nature/spruce-tree/ |
| plants.glb（SnowPine） | 雪松 | 雪地 | https://grab3d.com/models/nature/snowy-pine-tree/ |
| plants.glb（Cypress） | 絲柏 | 田園、鄉村 | https://grab3d.com/models/nature/cypress-tree/ |
| plants.glb（Birch） | 白樺 | 森林、田園、湖畔 | https://grab3d.com/models/nature/birch-tree/ |
| plants.glb（Willow） | 垂柳 | 湖畔 | https://grab3d.com/models/nature/willow-tree/ |
| plants.glb（Cactus） | 仙人掌 | 沙漠 | https://grab3d.com/models/nature/cactus/ |
| plants.glb（Palm） | 棕櫚樹 | 沙漠 | https://grab3d.com/models/nature/palm-tree/ |
| plants.glb（DeadTree） | 枯樹 | 沙漠、火山 | https://grab3d.com/models/nature/dead-tree/ |
| plants.glb（Bush） | 灌木 | 森林、丘陵、田園、鄉村、湖畔 | https://grab3d.com/models/nature/bush/ |
| plants.glb（Berry） | 莓果叢 | 森林、鄉村、雪地 | https://grab3d.com/models/nature/berry-bush/ |
| plants.glb（Tulip） | 鬱金香 | 田園、鄉村 | https://grab3d.com/models/nature/tulip/ |
| plants.glb（Lavender） | 薰衣草 | 丘陵、鄉村、湖畔 | https://grab3d.com/models/nature/lavender-bush/ |
| plants.glb（Daisy） | 雛菊 | 丘陵、田園、湖畔 | https://grab3d.com/models/nature/daisy-patch/ |
| plants.glb（Poppy） | 虞美人 | 丘陵、田園 | https://grab3d.com/models/nature/poppy/ |
| plants.glb（Grass） | 草叢 | 每種地形 | https://grab3d.com/models/nature/grass-clump/ |
| plants.glb（Cattail） | 香蒲 | 湖畔 | https://grab3d.com/models/nature/cattail/ |
| plants.glb（Boulder） | 巨石 | 丘陵 | https://grab3d.com/models/nature/boulder-rock-set/ |
| plants.glb（Stones） | 小石頭 | 每種地形 | https://grab3d.com/models/nature/small-rock-set/ |
| plants.glb（LavaRock） | 熔岩石 | 火山 | https://grab3d.com/models/nature/lava-rock/ |
| plants.glb（Prickly） | 仙人掌果 | 沙漠 | https://grab3d.com/models/nature/prickly-pear/ |
| plants.glb（Barrel） | 金鯱仙人掌 | 沙漠 | https://grab3d.com/models/nature/barrel-cactus/ |
| plants.glb（Sunflower） | 向日葵 | 田園、鄉村 | https://grab3d.com/models/nature/sunflower/ |
| plants.glb（Pumpkins） | 南瓜田 | 田園、鄉村 | https://grab3d.com/models/nature/pumpkin-patch/ |
| plants.glb（Toadstool） | 紅蘑菇 | 森林 | https://grab3d.com/models/nature/toadstool-cluster/ |
| plants.glb（MossLog） | 苔蘚倒木 | 森林 | https://grab3d.com/models/nature/fallen-tree-trunk-moss/ |
| plants.glb（GoldOre） | 金礦石 | 丘陵、沙漠、火山 | https://grab3d.com/models/nature/ore-rock-gold/ |
| plants.glb（CopperOre） | 銅礦石 | 丘陵、沙漠 | https://grab3d.com/models/nature/ore-rock-copper/ |
| plants.glb（CrystalOre） | 水晶礦石 | 雪地、火山 | https://grab3d.com/models/nature/ore-rock-crystal/ |
| plants.glb（StoneArch） | 天然石拱 | 沙漠、丘陵、火山的地標 | https://grab3d.com/models/nature/rock-arch/ |
| plants.glb（Mesa） | 平頂山 | 沙漠的地標 | https://grab3d.com/models/nature/mesa/ |
| plants.glb（Iceberg） | 冰山 | 雪地的地標 | https://grab3d.com/models/nature/iceberg/ |
| sea-plants.glb（RedCoral） | 紅珊瑚 | 異次元「深海」 | https://grab3d.com/models/nature/coral-branch/ |
| sea-plants.glb（PinkCoral） | 粉紅珊瑚 | 異次元「深海」 | https://grab3d.com/models/nature/coral-branch-pink/ |
| sea-plants.glb（FanCoral） | 紫扇珊瑚 | 異次元「深海」 | https://grab3d.com/models/nature/coral-fan-purple/ |
| sea-plants.glb（TableCoral） | 桌珊瑚 | 異次元「深海」 | https://grab3d.com/models/nature/coral-table-orange/ |
| sea-plants.glb（BrainCoral） | 腦珊瑚 | 異次元「深海」 | https://grab3d.com/models/nature/coral-brain-round/ |
| sea-plants.glb（Kelp） | 海帶 | 異次元「深海」 | https://grab3d.com/models/nature/kelp-strand-tall/ |
| sea-plants.glb（Seaweed） | 海藻 | 異次元「深海」 | https://grab3d.com/models/nature/seaweed/ |
| sea-plants.glb（GlowPlant） | 發光海草 | 異次元「深海」 | https://grab3d.com/models/nature/glowing-sea-plant/ |
| sea-plants.glb（SeaArch） | 海底石拱 | 異次元「深海」的地標 | https://grab3d.com/models/nature/sea-rock-arch/ |
| sea-plants.glb（Shells） | 貝殼 | 異次元「深海」 | https://grab3d.com/models/nature/seashell/ |
| rift-plants.glb（Baobab） | 猴麵包樹 | 異次元「天空之城」 | https://grab3d.com/models/nature/baobab-tree/ |
| rift-plants.glb（MagicTree） | 魔法樹 | 異次元「天空之城」 | https://grab3d.com/models/nature/enchanted-glowing-tree/ |
| rift-plants.glb（FairyTree） | 精靈樹屋 | 異次元「天空之城」 | https://grab3d.com/models/nature/fairy-door-tree/ |
| rift-plants.glb（GlowShroom） | 發光蘑菇 | 異次元「天空之城」 | https://grab3d.com/models/nature/glowing-mushrooms/ |
| rift-plants.glb（Crystals） | 水晶叢 | 異次元「天空之城」 | https://grab3d.com/models/nature/crystal-cluster/ |
| rift-plants.glb（JungleTree） | 雨林樹 | 異次元「恐龍時代」 | https://grab3d.com/models/nature/jungle-tree/ |
| rift-plants.glb（GiantShroom） | 大蘑菇 | 異次元「糖果王國」 | https://grab3d.com/models/nature/bounce-mushroom/ |

原始檔、授權紀錄與製作腳本保存在作者本機素材庫（04_Plants 的 Grab3D_NatureLowPoly_202612）。

授權全文：https://creativecommons.org/publicdomain/zero/1.0/
