# 第三方素材與授權（方塊勇者）

更換素材時，請保留這份註記和 `assets/licenses/` 裡的原始授權檔。

| 素材 | 作者／來源 | 授權 | 用在哪裡 | 授權檔 |
|---|---|---|---|---|
| Cube Pets（`assets/pets/Animal_CubePet_*.glb`，24 款） | Kenney（kenney.nl） | CC0 1.0 | 玩家角色 | `assets/licenses/Kenney_CubePets_License.txt` |
| KayKit Adventurers 2.0（`KayKit_sword_1handed`、`KayKit_bow_withString`、`KayKit_arrow_bow`） | Kay Lousberg（kaylousberg.com） | CC0 1.0 | 劍、弓、箭 | `assets/licenses/KayKit_Adventurers_License.txt` |
| Cozy Homes Around The World、Cozy Buildings、Cozy Houses Village（`Building_Cozy_*_LOD1.glb`） | Grab3D | CC0 1.0 | 茅草小屋、大風車、樹屋 | `assets/licenses/Grab3D_license.txt` |
| Nature Low Poly（`Nature_Grab3D_*.glb`） | Grab3D | CC0 1.0 | 樹、灌木、花草、麥子 | `assets/licenses/Grab3D_NatureLowPoly_README.md` |
| Ultimate Monsters（`assets/monsters/Q_*.glb`，44 款）、Animated Enemies（蛇、老鼠、蜘蛛、樹蛙） | Quaternius（quaternius.com，由 poly.pizza 下載） | CC0 1.0 | 檢視工具：一般怪物 | `assets/licenses/Quaternius_PolyPizza_SOURCE.txt` |
| Ultimate RPG Items（`assets/gear/Q_*.glb`；其中黃金花紋盾、鐮刀、赤紅大劍、長槍由 poly.pizza 下載） | Quaternius（opengameart.org/content/low-poly-rpg-pack） | CC0 1.0 | 檢視工具：武器、胸甲、飾品、藥水、寶物 | `assets/licenses/Quaternius_UltimateRPGItems_License.txt` |
| Fantasy Props MegaKit Standard（`Q_Rope.glb`） | Quaternius（opengameart.org） | CC0 1.0 | 檢視工具：攀爬繩索 | `assets/licenses/Quaternius_FantasyProps_License.txt` |
| KayKit Dungeon Pack 1.0（`K_*_common／uncommon／rare`、寶箱、火把、箭筒等） | Kay Lousberg（kaylousberg.com，由 OpenGameArt 下載） | CC0 1.0 | 檢視工具：武器、盾、寶箱怪、木桶史萊姆 | `assets/licenses/KayKit_DungeonPack_License.txt` |
| KayKit Skeletons 1.0（`K_Skeleton*`、`K_HornHelmet`、`K_WitchHat`、`K_Hood`） | Kay Lousberg（github.com/KayKit-Game-Assets） | CC0 1.0 | 檢視工具：骷髏兵、骷髏武器、頭盔 | `assets/licenses/KayKit_Skeletons_License.txt` |
| KayKit Adventurers 2.0（`assets/gear/` 其餘 `K_*`：騎士頭盔、魔法帽、熊皮帽、披風、武器、盾） | Kay Lousberg（kaylousberg.com） | CC0 1.0 | 檢視工具：武器與防具 | `assets/licenses/KayKit_Adventurers_License.txt` |
| `G_StoneGolem`、`G_Werewolf`、`G_TRex`、`G_Velociraptor`、`G_Shark` | Grab3D（grab3d.com）；後三款的骨架與動作由本專案製作 | CC0 1.0 | 檢視工具：精英與魔王 | `assets/licenses/Grab3D_license.txt` |
| `G_RedDragon`、`G_InfernoDragon` | 紅龍由本專案自製；獄炎魔龍由 Meshy 生成，下顎骨頭與動作由本專案製作 | 自有模型（不是 CC0 素材） | 檢視工具：魔龍 | 素材庫各自的 `licenses/license.txt` |

- `assets/monsters/`、`assets/gear/` 都經過 `.dev/ch-pack.mjs` 整理（留下需要的動作、改動作名稱、去掉金屬感），造型沒有改。目前只有檢視工具使用，還沒放進關卡。
- 怪物各等級的裝飾（角、晶石、冰刺、火焰、肩甲等）、方塊身體用的衣服、鞋子、披風、部分帽子、氧氣筒、滑翔傘、果實，以及水母、小熊軟糖兵、機器守衛由本專案程式產生（`js/ch-parts.js`、`ch-bestiary.js`、`ch-gear.js`）。
- 角色頭像沿用 `../railway/assets/portraits/`（由上述 Kenney Cube Pets 模型算圖）。
- Three.js r 版與載入程式沿用 `../railway/vendor/`（MIT），數字字型沿用 `../mathlab/fonts/`（Barlow Condensed，SIL OFL 1.1）。
- 地形、石壁貼圖、背景各層、可踩的雲、史萊姆、帳篷、傳送點、稻草堆、升降台、木筏、水車、寶箱、金幣與音效都由本專案程式產生。
