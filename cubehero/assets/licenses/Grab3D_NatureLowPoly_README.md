# Grab3D Nature 減面版（2,000 面以下）

- 來源：https://grab3d.com/models/nature/，共 **253 個**，逐個減面（有 Light 版選 Light，否則一般版；名稱以 Hex Tile 結尾者已排除）
- 減面後三角面：**1,041～1,951 面／個**（全部 ≤ 2,000）
- 總大小：**66.5 MB**
- 處理方式：幾何減面後重新展開 UV（xatlas），並把原始模型顏色重新烘焙為 1024×1024 貼圖，避免三角形跨原始 UV 接縫造成表面斑點破損。
- 保留：實體尺寸與座標；法線依減面後幾何重新計算為平滑法線；材質為雙面、metallic 0、roughness 0.85
- 授權：CC0 1.0，可商用、修改與再散布，不需標註來源

## 內容

- `models/`：253 個 `*-lowpoly.glb`
- `manifest.csv` / `manifest.json`：逐個原始面數、減面後面數、頂點數、大小、SHA-256、尺寸與來源頁面
- `preview-all.png`：減面後預覽總覽圖

## 注意

- 大幅減面後細節必然簡化；適合遊戲中使用，近距離特寫建議用原始版。
- 這些是靜態模型，沒有骨骼動畫；多零件模型已合併為單一 mesh，半透明材質保留 alpha。
- 每個已驗證：GLB 檔頭與長度正確、面數 ≤ 2,000、索引在範圍內、座標/UV 無 NaN、UV 在 0～1、法線為單位長度、貼圖 1024×1024。

## 清單

| # | 名稱 | 檔案 | 原始面數 | 減面後 | 大小 MB |
|---:|---|---|---:|---:|---:|
| 1 | Realistic Christmas Tree | `realistic-christmas-tree-lowpoly.glb` | 399,999 | 1,949 | 0.396 |
| 2 | Potted Poinsettia | `poinsettia-plant-lowpoly.glb` | 399,999 | 1,918 | 0.368 |
| 3 | Acorns | `acorn-lowpoly.glb` | 10,944 | 1,950 | 0.172 |
| 4 | Clouds | `clouds-lowpoly.glb` | 10,000 | 1,950 | 0.101 |
| 5 | Leaves | `leaf-lowpoly.glb` | 11,856 | 1,950 | 0.121 |
| 6 | Lightning Bolt | `lightning-bolt-lowpoly.glb` | 3,296 | 1,948 | 0.108 |
| 7 | Pine Cones | `pine-cone-lowpoly.glb` | 10,368 | 1,950 | 0.165 |
| 8 | Rainbow | `rainbow-lowpoly.glb` | 11,604 | 1,950 | 0.223 |
| 9 | Tornado | `tornado-lowpoly.glb` | 19,904 | 1,950 | 0.240 |
| 10 | Baobab Tree | `baobab-tree-lowpoly.glb` | 19,172 | 1,950 | 0.185 |
| 11 | Birch Grove | `birch-grove-lowpoly.glb` | 14,044 | 1,948 | 0.321 |
| 12 | Bracket Fungus | `bracket-fungus-lowpoly.glb` | 9,056 | 1,950 | 0.176 |
| 13 | Desert Rock Arch | `desert-rock-arch-lowpoly.glb` | 22,116 | 1,949 | 0.252 |
| 14 | Duck Pond | `duck-pond-lowpoly.glb` | 14,121 | 1,941 | 0.375 |
| 15 | Flower Planter | `flower-planter-lowpoly.glb` | 14,398 | 1,830 | 0.359 |
| 16 | Flower Pot | `flower-pot-lowpoly.glb` | 14,793 | 1,950 | 0.263 |
| 17 | Garden Trellis | `garden-trellis-lowpoly.glb` | 14,364 | 1,938 | 0.384 |
| 18 | Glowing Mushroom Log | `glowing-mushroom-log-lowpoly.glb` | 12,320 | 1,947 | 0.214 |
| 19 | Hedge Row | `hedge-row-lowpoly.glb` | 19,326 | 1,949 | 0.295 |
| 20 | Jungle Tree | `jungle-tree-lowpoly.glb` | 10,713 | 1,950 | 0.255 |
| 21 | Lake Plane | `lake-plane-lowpoly.glb` | 7,891 | 1,946 | 0.212 |
| 22 | Mangrove Tree | `mangrove-tree-lowpoly.glb` | 19,559 | 1,949 | 0.620 |
| 23 | Ocean Wave Tile | `ocean-wave-tile-lowpoly.glb` | 6,254 | 1,949 | 0.125 |
| 24 | Puddles | `puddle-lowpoly.glb` | 7,070 | 1,947 | 0.157 |
| 25 | Spruce Tree | `spruce-tree-lowpoly.glb` | 14,248 | 1,950 | 0.178 |
| 26 | Tree Branches | `tree-branch-lowpoly.glb` | 9,312 | 1,950 | 0.231 |
| 27 | Tumbleweed | `tumbleweed-lowpoly.glb` | 14,798 | 1,892 | 0.383 |
| 28 | Vegetable Garden | `vegetable-garden-lowpoly.glb` | 16,711 | 1,949 | 0.375 |
| 29 | Poinsettia | `poinsettia-lowpoly.glb` | 14,756 | 1,950 | 0.288 |
| 30 | Aloe Vera | `aloe-vera-lowpoly.glb` | 8,496 | 1,950 | 0.286 |
| 31 | Bamboo Stalks | `bamboo-stalk-lowpoly.glb` | 18,551 | 1,836 | 0.256 |
| 32 | Barrel Cactus | `barrel-cactus-lowpoly.glb` | 14,352 | 1,950 | 0.288 |
| 33 | Beach Segment | `beach-segment-lowpoly.glb` | 7,894 | 1,948 | 0.191 |
| 34 | Berry Bush | `berry-bush-lowpoly.glb` | 14,742 | 1,920 | 0.334 |
| 35 | Canyon Wall | `canyon-wall-lowpoly.glb` | 15,515 | 1,950 | 0.199 |
| 36 | Cattail | `cattail-lowpoly.glb` | 9,380 | 1,949 | 0.277 |
| 37 | Cave Entrance | `cave-entrance-lowpoly.glb` | 17,797 | 1,949 | 0.178 |
| 38 | Cliff Face | `cliff-face-lowpoly.glb` | 18,004 | 1,948 | 0.176 |
| 39 | Cliff Path | `cliff-path-lowpoly.glb` | 7,812 | 1,945 | 0.203 |
| 40 | Clover Patch | `clover-patch-lowpoly.glb` | 14,367 | 1,949 | 0.266 |
| 41 | Common Reed | `reed-lowpoly.glb` | 14,056 | 1,872 | 0.310 |
| 42 | Coral Branch | `coral-branch-lowpoly.glb` | 10,800 | 1,949 | 0.185 |
| 43 | Corn Plant | `corn-plant-lowpoly.glb` | 15,036 | 1,947 | 0.253 |
| 44 | Crater | `crater-lowpoly.glb` | 17,682 | 1,949 | 0.209 |
| 45 | Dandelion | `dandelion-lowpoly.glb` | 13,540 | 1,948 | 0.337 |
| 46 | Foxglove | `foxglove-lowpoly.glb` | 14,462 | 1,950 | 0.308 |
| 47 | Geode | `geode-lowpoly.glb` | 18,738 | 1,949 | 0.383 |
| 48 | Glacier | `glacier-lowpoly.glb` | 14,703 | 1,949 | 0.266 |
| 49 | Hanging Flower Basket | `hanging-basket-lowpoly.glb` | 14,968 | 1,911 | 0.362 |
| 50 | Hanging Vine | `hanging-vine-lowpoly.glb` | 13,592 | 1,950 | 0.298 |
| 51 | Herb Planter | `herb-pot-lowpoly.glb` | 12,349 | 1,949 | 0.252 |
| 52 | Hill Segment | `hill-segment-lowpoly.glb` | 7,039 | 1,949 | 0.141 |
| 53 | Hot Spring | `hot-spring-lowpoly.glb` | 15,888 | 1,948 | 0.605 |
| 54 | Hydrangea Bush | `hydrangea-lowpoly.glb` | 19,623 | 1,949 | 0.298 |
| 55 | Ice Block | `ice-block-lowpoly.glb` | 4,737 | 1,949 | 0.118 |
| 56 | Iceberg | `iceberg-lowpoly.glb` | 14,283 | 1,950 | 0.171 |
| 57 | Ivy on Trellis | `ivy-vine-lowpoly.glb` | 14,373 | 1,949 | 0.304 |
| 58 | Kelp Seaweed | `seaweed-lowpoly.glb` | 13,792 | 1,949 | 0.241 |
| 59 | Lava Rock | `lava-rock-lowpoly.glb` | 13,526 | 1,948 | 0.260 |
| 60 | Lily Pads | `lily-pad-lowpoly.glb` | 8,848 | 1,950 | 0.261 |
| 61 | Mesa | `mesa-lowpoly.glb` | 16,975 | 1,950 | 0.225 |
| 62 | Moss Patch | `moss-patch-lowpoly.glb` | 12,570 | 1,936 | 0.214 |
| 63 | Mountain Range | `mountain-range-lowpoly.glb` | 17,272 | 1,948 | 0.233 |
| 64 | Natural Rock Arch | `rock-arch-lowpoly.glb` | 17,811 | 1,950 | 0.166 |
| 65 | Pebble Scatter | `pebble-scatter-lowpoly.glb` | 13,784 | 1,946 | 0.277 |
| 66 | Pond | `pond-lowpoly.glb` | 16,572 | 1,949 | 0.210 |
| 67 | Poppy Cluster | `poppy-lowpoly.glb` | 13,820 | 1,950 | 0.298 |
| 68 | Potted Orchid | `orchid-lowpoly.glb` | 14,318 | 1,949 | 0.291 |
| 69 | Potted Succulent | `succulent-lowpoly.glb` | 7,588 | 1,950 | 0.204 |
| 70 | Prickly Pear Cactus | `prickly-pear-lowpoly.glb` | 14,752 | 1,950 | 0.225 |
| 71 | River Segment | `river-segment-lowpoly.glb` | 7,720 | 1,949 | 0.194 |
| 72 | Rock Ledge | `rock-ledge-lowpoly.glb` | 7,663 | 1,947 | 0.206 |
| 73 | Rocky Outcrop | `rocky-outcrop-lowpoly.glb` | 17,850 | 1,950 | 0.204 |
| 74 | Rose Bush | `rose-lowpoly.glb` | 14,957 | 1,949 | 0.348 |
| 75 | Sand Dune | `sand-dune-lowpoly.glb` | 11,572 | 1,944 | 0.161 |
| 76 | Sea Stack | `sea-stack-lowpoly.glb` | 19,522 | 1,950 | 0.204 |
| 77 | Snake Plant | `snake-plant-lowpoly.glb` | 5,696 | 1,950 | 0.250 |
| 78 | Snow Drift | `snow-drift-lowpoly.glb` | 10,358 | 1,950 | 0.148 |
| 79 | Snowy Mountain Peak | `mountain-peak-lowpoly.glb` | 14,400 | 1,949 | 0.216 |
| 80 | Staked Tomato Plant | `tomato-plant-lowpoly.glb` | 14,619 | 1,918 | 0.279 |
| 81 | Stalactite | `stalactite-lowpoly.glb` | 6,896 | 1,949 | 0.151 |
| 82 | Stalagmite | `stalagmite-lowpoly.glb` | 9,353 | 1,949 | 0.146 |
| 83 | Strawberry Plant | `strawberry-plant-lowpoly.glb` | 14,564 | 1,908 | 0.268 |
| 84 | Thistle | `thistle-lowpoly.glb` | 14,672 | 1,950 | 0.255 |
| 85 | Tropical Island | `tropical-island-lowpoly.glb` | 14,660 | 1,949 | 0.225 |
| 86 | Venus Flytrap | `venus-flytrap-lowpoly.glb` | 11,262 | 1,948 | 0.260 |
| 87 | Volcano | `volcano-lowpoly.glb` | 18,195 | 1,946 | 0.214 |
| 88 | Waterfall | `waterfall-lowpoly.glb` | 18,405 | 1,949 | 0.216 |
| 89 | Wheat Stalks | `wheat-stalk-lowpoly.glb` | 14,667 | 1,911 | 0.300 |
| 90 | Monstera Plant | `monstera-plant-lowpoly.glb` | 17,476 | 1,937 | 0.182 |
| 91 | Floating Island | `floating-island-lowpoly.glb` | 399,999 | 1,937 | 0.386 |
| 92 | Apple Tree | `apple-tree-lowpoly.glb` | 10,955 | 1,950 | 0.230 |
| 93 | Autumn Tree | `autumn-tree-lowpoly.glb` | 10,172 | 1,949 | 0.264 |
| 94 | Bamboo Grove Cluster | `bamboo-grove-cluster-lowpoly.glb` | 17,306 | 1,950 | 0.311 |
| 95 | Bank Lobby Planter | `bank-lobby-planter-lowpoly.glb` | 18,664 | 1,925 | 0.323 |
| 96 | Beetroot Crop Growth | `beetroot-crop-growth-lowpoly.glb` | 16,372 | 1,943 | 0.253 |
| 97 | Bell Pepper Crop Growth | `bell-pepper-crop-growth-lowpoly.glb` | 17,682 | 1,949 | 0.288 |
| 98 | Birch Tree | `birch-tree-lowpoly.glb` | 11,456 | 1,948 | 0.303 |
| 99 | Bird Nest with Eggs | `bird-nest-with-eggs-lowpoly.glb` | 12,138 | 1,948 | 0.390 |
| 100 | Bluebell Arch | `bluebell-arch-lowpoly.glb` | 19,698 | 1,924 | 0.264 |
| 101 | Blueberry Crop Growth | `blueberry-crop-growth-lowpoly.glb` | 21,360 | 1,948 | 0.339 |
| 102 | Bonsai Pine in Oval Pot | `bonsai-tree-pot-lowpoly.glb` | 11,140 | 1,942 | 0.235 |
| 103 | Bonsai Tree | `bonsai-tree-lowpoly.glb` | 11,034 | 1,949 | 0.191 |
| 104 | Boulder Rock Set | `boulder-rock-set-lowpoly.glb` | 10,112 | 1,949 | 0.124 |
| 105 | Bounce Mushroom | `bounce-mushroom-lowpoly.glb` | 15,672 | 1,947 | 0.253 |
| 106 | Brain Coral | `coral-brain-round-lowpoly.glb` | 16,372 | 1,950 | 0.253 |
| 107 | Bubble Vent Rocks | `bubble-vent-rocks-lowpoly.glb` | 10,440 | 1,950 | 0.262 |
| 108 | Bush | `bush-lowpoly.glb` | 11,570 | 1,949 | 0.155 |
| 109 | Cabbage Crop Stages | `cabbage-crop-stages-lowpoly.glb` | 23,475 | 1,936 | 0.343 |
| 110 | Carrot Crop Stages | `carrot-crop-stages-lowpoly.glb` | 18,850 | 1,922 | 0.262 |
| 111 | Carrot Garden Bed | `carrot-garden-bed-lowpoly.glb` | 19,700 | 1,947 | 0.296 |
| 112 | Cauliflower Crop Growth | `cauliflower-crop-growth-lowpoly.glb` | 21,677 | 1,946 | 0.374 |
| 113 | Cave Floor Segment | `cave-floor-segment-lowpoly.glb` | 2,426 | 1,949 | 0.144 |
| 114 | Cave Tunnel Segment | `cave-tunnel-segment-lowpoly.glb` | 5,390 | 1,950 | 0.214 |
| 115 | Cave Wall Corner | `cave-wall-corner-lowpoly.glb` | 1,297 | 1,297 | 0.168 |
| 116 | Cave Wall Segment | `cave-wall-segment-lowpoly.glb` | 1,041 | 1,041 | 0.143 |
| 117 | Cherry Blossom Tree | `cherry-blossom-tree-lowpoly.glb` | 11,555 | 1,950 | 0.234 |
| 118 | Chili Pepper Crop Growth | `chili-pepper-crop-growth-lowpoly.glb` | 20,838 | 1,945 | 0.302 |
| 119 | Christmas Tree | `christmas-tree-lowpoly.glb` | 11,222 | 1,950 | 0.330 |
| 120 | Climbing Vine Wall | `climbing-vine-wall-lowpoly.glb` | 10,442 | 1,950 | 0.279 |
| 121 | Cloud Platform | `cloud-platform-lowpoly.glb` | 7,500 | 1,950 | 0.117 |
| 122 | Coffee Crop Growth | `coffee-crop-growth-lowpoly.glb` | 16,978 | 1,946 | 0.350 |
| 123 | Copper Ore Boulder | `ore-rock-copper-lowpoly.glb` | 19,864 | 1,950 | 0.327 |
| 124 | Copper Ore Rock | `copper-ore-rock-lowpoly.glb` | 15,996 | 1,950 | 0.292 |
| 125 | Coral Reef | `coral-reef-lowpoly.glb` | 16,324 | 1,949 | 0.237 |
| 126 | Coral Reef Cluster | `coral-reef-cluster-lowpoly.glb` | 15,989 | 1,949 | 0.251 |
| 127 | Corn Crop Stages | `corn-crop-stages-lowpoly.glb` | 17,966 | 1,942 | 0.288 |
| 128 | Cotton Crop Growth | `cotton-crop-growth-lowpoly.glb` | 15,477 | 1,944 | 0.379 |
| 129 | Crop Trellis | `crop-trellis-lowpoly.glb` | 19,792 | 1,950 | 0.314 |
| 130 | Crystal Cluster | `crystal-cluster-lowpoly.glb` | 7,898 | 1,944 | 0.222 |
| 131 | Crystal Ore Boulder | `ore-rock-crystal-lowpoly.glb` | 11,474 | 1,950 | 0.322 |
| 132 | Crystal Pond | `crystal-pond-lowpoly.glb` | 13,790 | 1,943 | 0.630 |
| 133 | Cucumber Crop Growth | `cucumber-crop-growth-lowpoly.glb` | 18,547 | 1,939 | 0.253 |
| 134 | Cypress Tree | `cypress-tree-lowpoly.glb` | 19,368 | 1,950 | 0.161 |
| 135 | Daffodil Pot Cluster | `daffodil-pot-cluster-lowpoly.glb` | 13,848 | 1,946 | 0.278 |
| 136 | Daisy Patch | `daisy-patch-lowpoly.glb` | 11,778 | 1,950 | 0.239 |
| 137 | Date Palm Tree | `date-palm-tree-lowpoly.glb` | 19,728 | 1,928 | 0.331 |
| 138 | Dead Tree | `dead-tree-lowpoly.glb` | 13,849 | 1,950 | 0.166 |
| 139 | Desert Oasis Pond | `desert-oasis-pond-lowpoly.glb` | 19,184 | 1,910 | 0.275 |
| 140 | Dig Site Pit Tile | `dig-site-pit-module-lowpoly.glb` | 18,224 | 1,948 | 0.252 |
| 141 | Easter Bunny Topiary | `easter-bunny-topiary-lowpoly.glb` | 19,760 | 1,948 | 0.366 |
| 142 | Eggplant Crop Growth | `eggplant-crop-growth-lowpoly.glb` | 17,396 | 1,940 | 0.266 |
| 143 | Enchanted Glowing Tree | `enchanted-glowing-tree-lowpoly.glb` | 19,468 | 1,943 | 0.310 |
| 144 | Fairy Door Tree | `fairy-door-tree-lowpoly.glb` | 17,862 | 1,945 | 0.281 |
| 145 | Fallen Log | `fallen-log-lowpoly.glb` | 9,420 | 1,949 | 0.115 |
| 146 | Fern | `fern-lowpoly.glb` | 11,266 | 1,944 | 0.229 |
| 147 | Floating Rock Chain | `floating-rock-chain-lowpoly.glb` | 17,738 | 1,946 | 0.285 |
| 148 | Floating Rock Platform | `floating-rock-platform-lowpoly.glb` | 14,483 | 1,949 | 0.202 |
| 149 | Forest Mushrooms | `forest-mushroom-lowpoly.glb` | 6,168 | 1,950 | 0.135 |
| 150 | Giant Fern Cluster | `giant-fern-cluster-lowpoly.glb` | 19,784 | 1,734 | 0.296 |
| 151 | Glowing Mushroom Cluster | `glowing-mushroom-cluster-lowpoly.glb` | 19,592 | 1,944 | 0.253 |
| 152 | Glowing Mushrooms | `glowing-mushrooms-lowpoly.glb` | 11,304 | 1,942 | 0.243 |
| 153 | Glowing Sea Plant | `glowing-sea-plant-lowpoly.glb` | 10,310 | 1,906 | 0.214 |
| 154 | Gold Ore Boulder | `ore-rock-gold-lowpoly.glb` | 15,564 | 1,950 | 0.254 |
| 155 | Gold Ore Rock | `gold-ore-rock-lowpoly.glb` | 18,132 | 1,946 | 0.323 |
| 156 | Grass Clump | `grass-clump-lowpoly.glb` | 5,120 | 1,950 | 0.214 |
| 157 | Green Bean Crop Growth | `green-bean-crop-growth-lowpoly.glb` | 18,604 | 1,944 | 0.284 |
| 158 | Hedge | `hedge-lowpoly.glb` | 13,970 | 1,949 | 0.165 |
| 159 | Hex Tile Base Plinth | `hex-tile-base-lowpoly.glb` | 3,454 | 1,949 | 0.126 |
| 160 | Hollow Log Tunnel | `hollow-log-tunnel-lowpoly.glb` | 19,760 | 1,940 | 0.224 |
| 161 | Iron Ore Boulder | `ore-rock-iron-lowpoly.glb` | 17,046 | 1,950 | 0.307 |
| 162 | Iron Ore Rock | `iron-ore-rock-lowpoly.glb` | 10,358 | 1,950 | 0.280 |
| 163 | Kelp Forest Cluster | `kelp-forest-cluster-lowpoly.glb` | 12,146 | 1,949 | 0.287 |
| 164 | Large Sakura Tree | `sakura-tree-large-lowpoly.glb` | 15,756 | 1,949 | 0.314 |
| 165 | Large Sky Island | `sky-island-large-lowpoly.glb` | 19,833 | 1,950 | 0.292 |
| 166 | Lava Floor Tile | `lava-floor-tile-lowpoly.glb` | 11,104 | 1,949 | 0.199 |
| 167 | Lavender Bush | `lavender-bush-lowpoly.glb` | 11,328 | 1,950 | 0.193 |
| 168 | Lettuce Crop Growth | `lettuce-crop-growth-lowpoly.glb` | 17,576 | 1,947 | 0.301 |
| 169 | Magic Crystal Geode | `crystal-cluster-magic-lowpoly.glb` | 9,728 | 1,948 | 0.253 |
| 170 | Magic Herb Pot | `herb-garden-pot-lowpoly.glb` | 18,204 | 1,916 | 0.304 |
| 171 | Maple Tree | `maple-tree-lowpoly.glb` | 17,078 | 1,950 | 0.199 |
| 172 | Mining Node Stone | `mining-node-stone-lowpoly.glb` | 9,786 | 1,950 | 0.167 |
| 173 | Mossy Fallen Tree Trunk | `fallen-tree-trunk-moss-lowpoly.glb` | 15,596 | 1,937 | 0.236 |
| 174 | Oak Tree | `oak-tree-lowpoly.glb` | 10,489 | 1,950 | 0.234 |
| 175 | Olive Tree | `olive-tree-lowpoly.glb` | 10,210 | 1,950 | 0.224 |
| 176 | Onion Crop Growth | `onion-crop-growth-lowpoly.glb` | 16,635 | 1,944 | 0.241 |
| 177 | Orange Table Coral | `coral-table-orange-lowpoly.glb` | 18,900 | 1,940 | 0.221 |
| 178 | Palm Tree | `palm-tree-lowpoly.glb` | 11,306 | 1,950 | 0.231 |
| 179 | Papyrus Reed Cluster | `papyrus-reed-cluster-lowpoly.glb` | 5,496 | 1,950 | 0.203 |
| 180 | Pea Crop Growth | `pea-crop-growth-lowpoly.glb` | 19,431 | 1,946 | 0.326 |
| 181 | Pine Tree | `pine-tree-lowpoly.glb` | 8,032 | 1,950 | 0.133 |
| 182 | Pineapple Crop Growth | `pineapple-crop-growth-lowpoly.glb` | 16,884 | 1,931 | 0.268 |
| 183 | Pink Branching Coral | `coral-branch-pink-lowpoly.glb` | 17,900 | 1,950 | 0.175 |
| 184 | Platform Grass Block | `platform-grass-block-lowpoly.glb` | 10,681 | 1,949 | 0.197 |
| 185 | Platform Grass Corner | `platform-grass-corner-lowpoly.glb` | 14,789 | 1,949 | 0.191 |
| 186 | Platform Grass Slope | `platform-grass-slope-lowpoly.glb` | 8,686 | 1,949 | 0.177 |
| 187 | Platform Stone Block | `platform-stone-block-lowpoly.glb` | 7,400 | 1,950 | 0.210 |
| 188 | Potato Crop Stages | `potato-crop-stages-lowpoly.glb` | 22,081 | 1,944 | 0.351 |
| 189 | Potted Cactus | `potted-cactus-lowpoly.glb` | 16,864 | 1,949 | 0.289 |
| 190 | Pumpkin Crop Stages | `pumpkin-crop-stages-lowpoly.glb` | 17,061 | 1,942 | 0.245 |
| 191 | Pumpkin Patch | `pumpkin-patch-lowpoly.glb` | 19,672 | 1,937 | 0.267 |
| 192 | Purple Sea Fan | `coral-fan-purple-lowpoly.glb` | 16,800 | 1,946 | 0.212 |
| 193 | Quarry | `quarry-lowpoly.glb` | 17,991 | 1,949 | 0.252 |
| 194 | Radish Crop Growth | `radish-crop-growth-lowpoly.glb` | 18,352 | 1,947 | 0.253 |
| 195 | Rainforest Diorama | `rainforest-lowpoly.glb` | 20,778 | 1,950 | 0.302 |
| 196 | Raised Garden Bed Module | `raised-garden-bed-module-lowpoly.glb` | 17,454 | 1,950 | 0.234 |
| 197 | Raspberry Crop Growth | `raspberry-crop-growth-lowpoly.glb` | 21,170 | 1,945 | 0.340 |
| 198 | Reef Rock Cluster | `reef-rock-cluster-lowpoly.glb` | 10,249 | 1,950 | 0.252 |
| 199 | Ribbon Wish Tree | `ribbon-wish-tree-lowpoly.glb` | 17,161 | 1,947 | 0.301 |
| 200 | Rice Crop Growth | `rice-crop-growth-lowpoly.glb` | 15,907 | 1,941 | 0.365 |
| 201 | Rice Paddy Tile | `rice-paddy-tile-lowpoly.glb` | 16,494 | 1,946 | 0.581 |
| 202 | Rooftop Garden Planters | `rooftop-garden-planters-lowpoly.glb` | 17,990 | 1,947 | 0.333 |
| 203 | Ruin Mushroom Cluster | `ruin-mushroom-cluster-lowpoly.glb` | 8,766 | 1,934 | 0.301 |
| 204 | Saguaro Cactus | `cactus-lowpoly.glb` | 10,962 | 1,949 | 0.235 |
| 205 | Salon Plant Corner | `salon-plant-corner-lowpoly.glb` | 19,869 | 1,935 | 0.279 |
| 206 | Sand Ripple Floor Tile | `sand-ripple-floor-tile-lowpoly.glb` | 12,250 | 1,950 | 0.127 |
| 207 | Sandstone Cliff Doorway | `sandstone-cliff-doorway-lowpoly.glb` | 13,399 | 1,949 | 0.266 |
| 208 | Sea Rock Arch | `sea-rock-arch-lowpoly.glb` | 16,641 | 1,950 | 0.239 |
| 209 | Seagrass Patch | `seagrass-patch-lowpoly.glb` | 18,220 | 1,934 | 0.278 |
| 210 | Seashell Set | `seashell-lowpoly.glb` | 12,132 | 1,950 | 0.303 |
| 211 | Seeded Soil Tile | `seeded-soil-tile-lowpoly.glb` | 17,038 | 1,950 | 0.184 |
| 212 | Sky Cloud Cushion | `sky-cloud-cushion-lowpoly.glb` | 15,998 | 1,950 | 0.117 |
| 213 | Sky Giant Tree | `sky-giant-tree-lowpoly.glb` | 19,896 | 1,949 | 0.286 |
| 214 | Sky Island Cave | `sky-island-cave-lowpoly.glb` | 19,908 | 1,911 | 0.321 |
| 215 | Sky Island Garden | `sky-island-garden-lowpoly.glb` | 19,729 | 1,951 | 0.900 |
| 216 | Sky Island Waterfall | `sky-island-waterfall-lowpoly.glb` | 15,945 | 1,948 | 0.907 |
| 217 | Small Cherry Blossom Tree | `cherry-blossom-tree-small-lowpoly.glb` | 17,425 | 1,948 | 0.317 |
| 218 | Small Koi Pond | `koi-fish-pond-small-lowpoly.glb` | 12,600 | 1,936 | 0.283 |
| 219 | Small Platform Grass Block | `platform-grass-block-small-lowpoly.glb` | 6,100 | 1,950 | 0.171 |
| 220 | Small Rock Set | `small-rock-set-lowpoly.glb` | 6,656 | 1,950 | 0.120 |
| 221 | Small Sky Island | `sky-island-small-lowpoly.glb` | 18,828 | 1,945 | 0.267 |
| 222 | Snowy Pine Tree | `snowy-pine-tree-lowpoly.glb` | 10,236 | 1,950 | 0.324 |
| 223 | Soybean Crop Growth | `soybean-crop-growth-lowpoly.glb` | 13,190 | 1,946 | 0.328 |
| 224 | Spooky Tree | `spooky-tree-lowpoly.glb` | 19,052 | 1,948 | 0.216 |
| 225 | Spring Seedling Tray | `spring-seedling-tray-lowpoly.glb` | 19,918 | 1,950 | 0.324 |
| 226 | Strawberry Crop Stages | `strawberry-crop-stages-lowpoly.glb` | 16,237 | 1,943 | 0.326 |
| 227 | Sugarcane Crop Growth | `sugarcane-crop-growth-lowpoly.glb` | 18,308 | 1,943 | 0.349 |
| 228 | Sunflower | `sunflower-lowpoly.glb` | 8,532 | 1,950 | 0.221 |
| 229 | Sunflower Crop Stages | `sunflower-crop-stages-lowpoly.glb` | 18,439 | 1,948 | 0.259 |
| 230 | Tall Kelp Strand | `kelp-strand-tall-lowpoly.glb` | 10,192 | 1,944 | 0.216 |
| 231 | Tilled Soil Tile | `tilled-soil-tile-lowpoly.glb` | 9,182 | 1,950 | 0.156 |
| 232 | Toadstool Cluster | `toadstool-cluster-lowpoly.glb` | 11,724 | 1,950 | 0.218 |
| 233 | Tomato Crop Stages | `tomato-crop-stages-lowpoly.glb` | 18,910 | 1,938 | 0.307 |
| 234 | Tower Defense Blocked Tile | `td-blocked-tile-lowpoly.glb` | 18,204 | 1,949 | 0.226 |
| 235 | Tower Defense Path Corner | `td-path-corner-lowpoly.glb` | 11,512 | 1,950 | 0.258 |
| 236 | Tower Defense Path Crossing | `td-path-crossing-lowpoly.glb` | 10,664 | 1,950 | 0.249 |
| 237 | Tower Defense Path Straight | `td-path-straight-lowpoly.glb` | 9,420 | 1,950 | 0.236 |
| 238 | Tower Defense Path T-Junction | `td-path-t-junction-lowpoly.glb` | 9,288 | 1,950 | 0.232 |
| 239 | Tree Stump | `tree-stump-lowpoly.glb` | 8,264 | 1,949 | 0.109 |
| 240 | Tulip Planter Box | `tulip-planter-box-lowpoly.glb` | 11,288 | 1,942 | 0.338 |
| 241 | Tulips | `tulip-lowpoly.glb` | 5,978 | 1,950 | 0.189 |
| 242 | Turnip Crop Stages | `turnip-crop-stages-lowpoly.glb` | 18,104 | 1,946 | 0.345 |
| 243 | Underwater Cave Entrance | `underwater-cave-entrance-lowpoly.glb` | 17,062 | 1,946 | 0.275 |
| 244 | Underwater Rock Pillar | `underwater-rock-pillar-lowpoly.glb` | 15,264 | 1,950 | 0.258 |
| 245 | Watered Soil Tile | `watered-soil-tile-lowpoly.glb` | 12,744 | 1,950 | 0.168 |
| 246 | Watermelon Crop Growth | `watermelon-crop-growth-lowpoly.glb` | 17,092 | 1,948 | 0.304 |
| 247 | Weeping Willow | `willow-tree-lowpoly.glb` | 19,458 | 1,950 | 0.239 |
| 248 | Wheat Crop Stages | `wheat-crop-stages-lowpoly.glb` | 12,634 | 1,918 | 0.343 |
| 249 | Withered Crop | `withered-crop-lowpoly.glb` | 9,192 | 1,932 | 0.219 |
| 250 | Workshop Christmas Tree | `workshop-christmas-tree-lowpoly.glb` | 19,844 | 1,949 | 0.346 |
| 251 | Zen Garden | `zen-garden-lowpoly.glb` | 15,592 | 1,949 | 0.219 |
| 252 | Zoo Rock Pool | `zoo-rock-pool-lowpoly.glb` | 14,120 | 1,921 | 0.653 |
| 253 | Zucchini Crop Growth | `zucchini-crop-growth-lowpoly.glb` | 15,129 | 1,946 | 0.266 |
