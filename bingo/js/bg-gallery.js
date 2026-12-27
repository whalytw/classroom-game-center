/* 賓果連線 — 角色圖鑑（anims.html 的「角色圖鑑」）
   把開獎動畫會載入的模型一個一個拿出來看：外觀、每個動作、骨骼、大小、用在哪支動畫、來源與授權。
   模型、材質、縮放都走遊戲的 makeActor／makeWhale，算圖也用同一個 Engine，改了遊戲這裡就跟著變。
   新增模型：bg-3d-models.js 的 MODEL_NAMES（一開始就載入）或 NEEDS（播到才載入）加名字後，在 ACTORS 補一筆。code 是固定編號（不要重排、不要重複使用；04、07、12 是舊的公牛、乳牛、小魚，bg16 起換掉了；02、03、05、06、65 是舊的小雞、貓咪、小恐龍、卡通暴龍、紅龍，bg19 起換掉了；25 的橘貓從版本 20 起不再載入，留作備用），name 不可以重複。
   uses、clips 是對照表：場景（bg-3d-a*.js）換了角色或動作，要跟著改。 */
import { THREE, Engine } from './bg-3d.js?v=bg31';
import { lights } from './bg-3d-kit.js?v=bg31';
import { MODEL_NAMES, LAZY_NAMES, loadModel, makeActor } from './bg-3d-models.js?v=bg31';
import { swayZh } from './bg-sway.js?v=bg31';
import { makeWhale } from './bg-3d-a3.js?v=bg31';
import { META } from './bg-anim-meta.js?v=bg31';
import { skeletonView } from '../../railway/js/rr-skeleton.js?v=bg31';

const CC0 = ['CC0 1.0（公眾領域）', 'https://creativecommons.org/publicdomain/zero/1.0/'], BY4 = ['CC BY 4.0，須標示「Generated with Meshy AI」', 'https://creativecommons.org/licenses/by/4.0/'];
const quaternius = (title, id) => ({ from: `Quaternius「${title}」`, page: 'https://poly.pizza/m/' + id, licence: CC0, motion: '模型檔內附的骨架動作（Quaternius 製作）' });
const grab3d = (title, slug) => ({ from: `Grab3D「${title}」，本專案減面`, page: 'https://grab3d.com/models/creatures/' + slug + '/', licence: CC0, motion: '沒有動作、沒有綁骨；遊戲裡由程式讓整隻輕輕晃動' });
const animal = (title, slug) => ({ from: `Grab3D「${title}」，本專案減面、修補`, page: 'https://grab3d.com/models/animals/' + slug + '/', licence: CC0 });
const person = (title, slug) => ({ from: `Grab3D「${title}」，本專案減面、修補、綁骨架`, page: 'https://grab3d.com/models/characters/' + slug + '/', licence: CC0, motion: RIG });
const flora = (title, page) => ({ from: `Grab3D「${title}」，本專案減面、修補`, page, licence: CC0, motion: '場景植物，沒有動作、沒有綁骨' });
const RIG = '本專案自製的骨架動作', PET = '沒有綁骨；整隻呼吸、蹦跳、壓扁、搖晃由遊戲程式做';
const petUses = [['dinoegg', '1', '「蛋蛋躲貓貓」從蛋裡冒出頭，高 0.45～0.75'], ['magic', '1', '「大布變動物」變出來的動物，高 0.75～0.95']], PET_USED = { Idle: 'dinoegg magic', Duck: 'dinoegg', Jump: 'magic', Yes: 'dinoegg magic' };
const PET_MORE = { Idle: 'hen dinoegg magic claw dive', Duck: 'dinoegg claw', Jump: 'hen magic claw', Jump_Idle: 'claw', No: 'claw', Yes: 'hen dinoegg magic claw dive' };
const NO_CARROT = { 'Material.024': 'hide', 'Material.011': 'hide' };

/* opts：給 makeActor 的尺寸（取主要出場的那一支）；uses：[動畫, 用在第幾種演出（0～2，空字串＝全部）, 做什麼]
   clips：遊戲用到的動作 → 用在哪些動畫；沒列到的動作在按鈕上畫斜線底 */
export const ACTORS = [
  { code: '賓果-01', id: 'hen', icon: '🐔', name: '母雞', opts: { height: 1.6 }, from: 'Meshy AI 生成，本專案作者以免費方案產生', page: 'https://www.meshy.ai/', licence: BY4, motion: '本專案自製的骨架動作',
    uses: [['hen', '', '下蛋的主角，高 1.6；第 3 種演出追著逃跑的蛋，高 1.06'], ['ufo', '2', '「拔河搶母雞」被飛碟吸住的母雞，高 0.95']], clips: { Idle: 'hen ufo', Dance: 'hen', Death: 'hen', Jump: 'hen', No: 'hen ufo' } },
  { code: '賓果-08', id: 'alien', icon: '👽', name: '外星人', opts: { height: 1.1 }, ...quaternius('Alien', 'sUTLXji0aL'),
    uses: [], clips: {}, note: '備用：飛碟裡的灰色外星人（賓果-39）沒載到時才會出場；bg21 起魔術帽、恐龍蛋不再用到' },
  { code: '賓果-09', id: 'bunny', icon: '🐰', name: '兔子', opts: { height: 1.15, tint: NO_CARROT }, ...quaternius('Bunny', 'irZjWFARyl'),
    uses: [['magic', '01', '從帽子跳出的主角，高 1.15；第 2 種演出大布變出來的動物，高 0.95'], ['claw', '2', '「娃娃疊羅漢」的娃娃、盪爪子踢球，高 0.43'], ['dive', '', '評審，高 1'], ['balls','1','「彩虹滑道」頂端推球的工作人員，高 1.05']],
    clips: { Idle: 'magic claw dive', Jump_Idle: 'magic claw', Duck: 'claw', Jump: 'magic claw', No: 'claw dive', Wave: 'magic balls', Yes: 'magic claw dive' }, note: '遊戲裡把手上的紅蘿蔔藏起來，這裡也一樣' },
  { code: '賓果-10', id: 'bluewhale', icon: '🐋', name: '藍鯨', whale: true, from: 'Meshy AI 生成，本專案作者以 Pro 方案產生', page: 'https://www.meshy.ai/', licence: ['可商用、可修改，不強制標示', ''], motion: '本專案自製的骨架動作',
    uses: [['whale', '0', '噴水的主角，長 9.4'], ['whale', '1', '「夕陽躍身拍球」跳出海面頂球，結尾和小鯨魚（長 3.8）一起跳'], ['whale', '2', '「海底泡泡網」吐泡泡的鯨魚媽媽，和頂破泡泡的小鯨魚（長 3.4）'], ['octopus', '2', '「拋接珍珠貝」幫忙頂貝殼的小鯨魚，長 2.8']], clips: { Blow: 'whale', Swim: 'whale octopus', TailSlap: 'whale' }, note: '和礦車競速的藍鯨是同一個檔案；膚色照遊戲壓暗' },
  { code: '賓果-11', id: 'panda', icon: '🐼', name: '熊貓', opts: { height: 1.95 }, ...quaternius('Panda', 'q1uJ28Hs8T'),
    uses: [['pizza', '2', '「熊貓旋風踢」的披薩師傅，高 1.95'], ['dive', '02', '評審，高 1.05；第 3 種演出「熊貓砸水」的主角，高 1.85'], ['dinoegg', '1', '「蛋蛋躲貓貓」從蛋裡冒出頭，高 0.55'], ['magic', '1', '「大布變動物」變出來的動物，高 0.95'], ['claw', '2', '「娃娃疊羅漢」的娃娃，高 0.36'], ['scratch','2','「隱形墨水」踩出彩色腳印、甩顏料，高 0.92']],
    clips: { Walk: 'scratch', Idle: 'dinoegg magic claw pizza dive scratch', Jump_Idle: 'claw pizza dive', Duck: 'dinoegg claw', Jump: 'magic claw pizza dive', Jump_Land: 'pizza', No: 'claw dive scratch', Punch: 'pizza', Run: 'dive', Sitting_Idle: 'dive', Wave: 'pizza dive scratch', Yes: 'dinoegg magic claw pizza dive' } },
  { code: '賓果-13', id: 'grex', icon: '🦖', name: '寫實暴龍', opts: { length: 9 }, from: 'Grab3D「T-Rex」，本專案減面、綁骨架', page: 'https://grab3d.com/models/creatures/t-rex/', licence: CC0, motion: '本專案自製的骨架動作',
    uses: [['bull', '1', '「暴龍追逐」撞破木牆的主角，長 3.6'], ['dinoegg', '', '恐龍媽媽，高 3.6；第 2 種演出低頭聞蛋；第 3 種演出追偷蛋賊（高 2.75），蛋裡是小暴龍（高 0.78）'], ['cat', '2', '「小暴龍扯桌巾」的主角，高 0.86'], ['dinopark', '', '結尾大吼，長 8～9']], clips: { TRex_Idle: 'bull cat dinoegg dinopark', TRex_Attack: 'bull cat dinoegg dinopark', TRex_Death: 'bull', TRex_Sprint: 'bull dinoegg', TRex_Stride: 'cat dinoegg dinopark' } },
  { code: '賓果-14', id: 'spino', icon: '🦕', name: '棘龍', opts: { length: 3.4 }, ...grab3d('Spinosaurus', 'spinosaurus'), uses: [['dinopark', '02', '展品、吃草的恐龍，長 3.7～5.1'], ['dinoegg', '0', '從蛋裡孵出的寶寶，長 1.1']], clips: {} },
  { code: '賓果-15', id: 'stego', icon: '🦕', name: '劍龍', opts: { length: 3 }, ...grab3d('Stegosaurus', 'stegosaurus'), uses: [['dinopark', '', '展品、旁觀的恐龍，長 3.3～3.9'], ['dinoegg', '', '遠方背景，長 4.2；第 1 種演出的寶寶，長 0.95']], clips: {} },
  { code: '賓果-16', id: 'trice', icon: '🦕', name: '三角龍', opts: { length: 2.8 }, ...grab3d('Triceratops', 'triceratops'), uses: [['dinopark', '', '展品、旁觀的恐龍，長 3.1～3.2'], ['dinoegg', '0', '從蛋裡孵出的寶寶，長 0.95'], ['hen', '2', '「蛋蛋逃跑記」頂著號碼球的小恐龍，高 0.62']], clips: {} },
  { code: '賓果-17', id: 'brachio', icon: '🦕', name: '腕龍', opts: { length: 3.4 }, ...grab3d('Brachiosaurus', 'brachiosaurus'), uses: [['dinopark', '', '展品、遠方的恐龍，長 3.6～9.5'], ['dinoegg', '', '遠方背景，長 10；第 1 種演出的寶寶，長 1.05']], clips: {} },
  { code: '賓果-18', id: 'raptor', icon: '🦖', name: '迅猛龍', opts: { length: 2.2 }, ...grab3d('Velociraptor', 'velociraptor'), uses: [['dinopark', '', '展品、旁觀的恐龍，長 2～2.4'], ['dinoegg', '0', '從蛋裡孵出的寶寶，長 1.1']], clips: {} },
  { code: '賓果-19', id: 'ptero', icon: '🦅', name: '翼手龍', opts: { length: 2.6 }, ...grab3d('Pterodactyl', 'pterodactyl'), uses: [['dinopark', '02', '站在石柱或岩石上，長 1.6～2']], clips: {} },
  { code: '賓果-20', id: 'digsite', icon: '⛏️', name: '化石挖掘坑', opts: { length: 6.4 }, from: 'Grab3D「Dig Site Pit Tile」，未修改', page: 'https://grab3d.com/models/nature/dig-site-pit-module/', licence: CC0, motion: '場景物件，沒有動作、沒有綁骨', uses: [['dinopark', '1', '挖出號碼球的坑，寬 6.4']], clips: {} },
  { code: '賓果-21', id: 'matador', icon: '🤺', name: '鬥牛士', opts: { height: 1.9 }, from: 'Meshy AI 生成，本專案作者以 Pro 方案產生', page: 'https://www.meshy.ai/', licence: ['可商用、可修改，不強制標示', ''], motion: 'Running 是 Meshy 內建的動作，其他 6 組為本專案自製',
    uses: [['bull', '01', '第 1 種演出甩布幔引牛、亮號碼；第 2 種演出被暴龍追著跑，高 1.9']], clips: { Idle: 'bull', PaseSweep: 'bull', Celebrate: 'bull', Running: 'bull' }, note: '模型沒載到時改用程式畫的鬥牛士' },
  { code: '賓果-22', id: 'muleta', icon: '🟥', name: '鬥牛布幔', opts: { length: 1.5 }, from: 'Meshy AI 生成，本專案作者以 Pro 方案產生', page: 'https://www.meshy.ai/', licence: ['可商用、可修改，不強制標示', ''], motion: '本專案自製的骨架動作（布料飄動）',
    uses: [['bull', '0', '鬥牛士左手拿的紅布，寬 1.5']], clips: { Idle: 'bull', Shake: 'bull' }, note: '布面上黃色的兩片（正面、背面）是號碼片；遊戲裡用正面那片，甩布亮號碼時才出現。甩動的樣子由程式依手的速度即時算出' },
  { code: '賓果-23', id: 'blackbull', icon: '🐂', name: '黑色鬥牛', opts: { length: 2.5 }, ...animal('Black Bull', 'bull'), motion: RIG,
    uses: [['bull', '02', '第 1 種演出衝刺、第 3 種演出被繩圈套住，長 2.5～2.6']], clips: { Idle_Headlow: 'bull', Attack_Kick: 'bull', Gallop: 'bull', Death: 'bull' }, note: '踢腿＝用前腳刨地；倒下＝撞上圍欄後暈倒趴下' },
  { code: '賓果-24', id: 'holstein', icon: '🐄', name: '荷蘭乳牛', opts: { length: 1.65 }, ...animal('Holstein Cow', 'cow'), motion: RIG,
    uses: [['ufo', '02', '農場的牛，長 1.65；第 1 種演出最後被飛碟吸走'], ['magic', '1', '「大布變動物」變出來的動物，高 0.75']], clips: { Idle: 'magic ufo', Jump: 'magic', Run: 'ufo' }, note: '待機＝低頭吃草；跑步＝被吸到半空中時四腳亂踢' },
  { code: '賓果-25', id: 'kitty', icon: '🐈', name: '橘貓', opts: { height: 1 }, ...animal('Cartoon Cat', 'cartoon-cat'), motion: RIG,
    uses: [], clips: {}, note: '備用：這隻貓一直坐著、不能走路，「廚房搗蛋鬼」改用虎斑貓（賓果-92）後不再載入' },
  { code: '賓果-26', id: 'puppy', icon: '🐶', name: '小狗', opts: { height: .8, pet: true }, ...animal('Puppy', 'puppy'), motion: PET, uses: [...petUses, ['gacha', '1', '「流星星座」最後跑進來看流星雨，高 0.62'], ['firework', '1', '「仙女棒寫字」陪雪衣小孩玩雪，高 0.56']], clips: { ...PET_USED, Idle: 'dinoegg magic firework', Walk: 'gacha firework', Jump_Idle: 'firework', Yes: 'dinoegg magic gacha' } },
  { code: '賓果-27', id: 'kitten', icon: '😺', name: '小貓', opts: { height: .75, pet: true }, ...animal('Kitten', 'kitten'), motion: PET, uses: [...petUses, ['balls', '2', '「無重力艙」戴著太空頭盔漂浮的小貓，高 0.62']], clips: { ...PET_USED, Walk: 'balls' } },
  { code: '賓果-28', id: 'hamster', icon: '🐹', name: '黃金鼠', opts: { height: .6, pet: true }, ...animal('Golden Hamster', 'golden-hamster'), motion: PET, uses: [...petUses, ['slot', '2', '「金庫轉盤」跑轉輪開門、跳進金幣堆，高 0.52']], clips: { ...PET_USED, Idle: 'dinoegg magic slot', Walk: 'slot', Jump_Idle: 'slot', Yes: 'dinoegg magic slot' } },
  { code: '賓果-29', id: 'redpanda', icon: '🦊', name: '小貓熊', opts: { height: .66, pet: true }, ...animal('Red Panda', 'red-panda'), motion: PET, uses: [...petUses, ['claw', '2', '「娃娃疊羅漢」的娃娃，高 0.25'], ['balls','1','「彩虹滑道」最後自己溜下來，高 0.62']], clips: { ...PET_USED, Idle: 'dinoegg magic balls', Duck: 'dinoegg balls', Jump: 'magic claw', Jump_Idle: 'claw balls', No: 'claw', Yes: 'dinoegg magic claw balls' } },
  { code: '賓果-30', id: 'clownfish', icon: '🐠', name: '小丑魚', opts: { length: .36 }, ...animal('Clownfish', 'clownfish'), motion: RIG,
    uses: [['claw', '1', '「水族箱垂釣」的魚，長 0.3～0.35；結尾從雨靴裡冒出來']], clips: { Hover: 'claw', Swim: 'claw' }, note: '和礦車競速的小丑魚是同一個檔案' },
  { code: '賓果-31', id: 'clownschool', icon: '🐟', name: '小丑魚群', opts: { length: .4 }, ...animal('Clownfish (Low Poly)', 'clownfish'), motion: '沒有動作、沒有綁骨；遊戲裡由程式讓整隻游動、擺動',
    uses: [['octopus', '02', '繞著章魚游的 40 隻小魚，每隻長 0.4'], ['whale', '2', '「海底泡泡網」的魚群，每隻長 0.42']], clips: {}, note: '大量複製用的簡化版' },
  { code: '賓果-32', id: 'chef', icon: '👨‍🍳', name: '廚師', opts: { height: 1.9 }, ...person('Chef', 'chef'),
    uses: [['pizza', '0', '「窯烤」的披薩師傅：拋麵皮、被麵皮糊臉']], clips: { Idle: 'pizza', Toss: 'pizza', Hit: 'pizza', Cheer: 'pizza' } },
  { code: '賓果-33', id: 'chefw', icon: '👩‍🍳', name: '女廚師', opts: { height: 1.85 }, ...person('Female Chef', 'chef-woman'),
    uses: [['pizza', '1', '「飛刀切鳳梨」的披薩師傅，高 2.06']], clips: { Idle: 'pizza', Toss: 'pizza', Chop: 'pizza', Cheer: 'pizza', Proud: 'pizza', Present: 'pizza' }, note: '手上的菜刀由遊戲程式另外畫' },
  { code: '賓果-34', id: 'samurai', icon: '🥷', name: '紅甲武士', opts: { height: 1.95 }, ...person('Samurai', 'samurai'),
    uses: [['sword', '0', '「武士拔刀」的劍客，高 1.98']], clips: { Walk: 'sword', IaiReady: 'sword', IaiCut: 'sword', Sheathe: 'sword', KK_Leap: 'sword' }, note: '手上的刀和刀鞘由遊戲程式另外畫；拔刀預備＝手按刀柄慢慢靠近；跳起來劈＝結尾劈開斗笠；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-35', id: 'ninja', icon: '🥷', name: '忍者', opts: { height: 1.85 }, ...person('Ninja', 'ninja'),
    uses: [['sword', '1', '「忍者瞬斬」的劍客，高 1.84']], clips: { NinRun: 'sword', Crouch: 'sword', Tuck: 'sword', Land: 'sword', Seal: 'sword', DashReady: 'sword', DashCut: 'sword', KK_Throw: 'sword' }, note: '手上的短刀、煙霧彈由遊戲程式另外畫；團身＝後空翻，結印＝化成煙消失前的手勢，掄臂丟＝結尾丟煙霧彈；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-36', id: 'kunoichi', icon: '🥷', name: '女忍者', opts: { height: 1.8 }, ...person('Kunoichi', 'kunoichi'),
    uses: [['sword', '2', '「女忍者飛鏢」的劍客，高 1.8']], clips: { NinRun: 'sword', Spring: 'sword', Tuck: 'sword', PoleLand: 'sword', Leap: 'sword', Perch: 'sword', Throw: 'sword', Proud: 'sword' }, note: '手裡劍由遊戲程式另外畫；蹲踞＝蹲在竹子頂端' },
  { code: '賓果-37', id: 'swimm', icon: '🏊', name: '跳水選手（男）', opts: { height: 1.85 }, ...person('Man Base Mesh', 'man-base-character'),
    uses: [['dive', '0', '「動物評審」的跳水選手']], clips: { Idle: 'dive', Wave: 'dive', Crouch: 'dive', Tuck: 'dive', Dive: 'dive', Cheer: 'dive' } },
  { code: '賓果-38', id: 'swimw', icon: '🏊‍♀️', name: '跳水選手（女）', opts: { height: 1.78 }, ...person('Woman Base Mesh', 'woman-base-character'),
    uses: [['dive', '1', '「夜間高台」的跳水選手，高 1.78']], clips: { Idle: 'dive', Wave: 'dive', Crouch: 'dive', Tuck: 'dive', Twist: 'dive', Dive: 'dive', Cheer: 'dive' } },
  { code: '賓果-39', id: 'greyalien', icon: '👽', name: '灰色外星人', opts: { height: 1.35 }, ...person('Grey Alien', 'alien-grey'),
    uses: [['ufo', '', '坐在飛碟裡，高 0.78；「麥田圈舞會」三隻下來踩麥田、跳舞、鞠躬，高 1.7'], ['rocket', '2', '「火星降落」三隻在火星上迎接太空人，高 1.08～1.28']], clips: { Idle: 'ufo rocket', Point: 'ufo rocket', Dance: 'ufo rocket', Fly: 'ufo', Wave: 'ufo', Run: 'ufo', Stomp: 'ufo rocket', Bow: 'ufo rocket' } },
  { code: '賓果-40', id: 'farmer', icon: '🧑‍🌾', name: '農夫', opts: { height: 1.78 }, ...person('Farmer', 'farmer'),
    uses: [['ufo', '', '抬頭看飛碟、嚇一跳，高 1.78；「拔河搶母雞」和飛碟拔河'], ['bull', '2', '「牛仔套牛」的牛仔，高 1.9']], clips: { Idle: 'ufo', LookUp: 'ufo', Scared: 'ufo', Point: 'ufo', Cheer: 'ufo', Run: 'ufo', Tug: 'ufo', Lasso: 'bull', LassoThrow: 'bull', Drag: 'bull', Tied: 'bull' }, note: '套牛的繩圈、拔河的繩子由遊戲程式另外畫' },
  { code: '賓果-41', id: 'farmerw', icon: '👩‍🌾', name: '農婦', opts: { height: 1.72 }, ...person('Farmer Woman', 'farmer-woman'),
    uses: [['hen', '', '第 1 種演出撿蛋、拍手；「巨大金蛋」拿木槌敲蛋；「蛋蛋逃跑記」嚇一跳，高 1.72']], clips: { Wave: 'hen', Idle: 'hen', Kneel: 'hen', Clap: 'hen', Cheer: 'hen', Hold: 'hen', Mallet: 'hen', Scared: 'hen' }, note: '木槌由遊戲程式另外畫' },
  { code: '賓果-42', id: 'astronaut', icon: '👨‍🚀', name: '太空人', opts: { height: 1.75 }, ...person('Astronaut in Spacesuit', 'astronaut-in-spacesuit'),
    uses: [['rocket', '0', '走向火箭、揮手，高 1.75'], ['rocket', '1', '「太空漫步」飄出太空站、拉桿展開太陽能板，高 1.62'], ['rocket', '2', '「火星降落」走下斜坡打招呼，高 1.66'], ['balls','2','「無重力艙」飄過去抓彩球，高 1.72']], clips: { Run: 'rocket', Tuck: 'balls', Grab: 'balls', Float: 'balls rocket', Wave: 'rocket balls', Walk: 'rocket', Cheer: 'rocket' } },
  { code: '賓果-43', id: 'explorer', icon: '🧭', name: '叢林探險家', opts: { height: 1.8 }, ...person('Jungle Explorer', 'jungle-explorer'),
    uses: [['dinopark', '1', '拿鏟子挖化石，高 1.8']], clips: { Wave: 'dinopark', Idle: 'dinopark', Dig: 'dinopark', Kneel: 'dinopark', Cheer: 'dinopark' }, note: '鏟子由遊戲程式另外畫' },
  { code: '賓果-44', id: 'wizard', icon: '🧙', name: '巫師', opts: { height: 1.95 }, ...person('Wizard', 'wizard'),
    uses: [['magic', '01', '第 1 種演出拿魔杖點帽子；「大布變動物」蓋布、掀布，高 2.12'], ['kingdom', '0', '召喚幼龍、每次用法杖射出魔法讓牠噴火，高 1.95']], clips: { Idle: 'magic', Cast: 'magic', Proud: 'magic', Cheer: 'magic', Drape: 'magic', Whisk: 'magic', KK_IdleB: 'kingdom', KK_Spell: 'kingdom', KK_Raise: 'kingdom', KK_Shoot: 'kingdom', KK_Cheer: 'kingdom' }, note: '法杖、魔杖、大布由遊戲程式另外畫；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-45', id: 'inventor', icon: '🎩', name: '蒸汽龐克發明家', opts: { height: 1.95 }, ...person('Steampunk Inventor', 'steampunk-inventor'),
    uses: [['magic', '2', '「撲克牌飛橋」的魔術師，高 2']], clips: { Cast: 'magic', Present: 'magic', Bow: 'magic', Cards: 'magic', Flick: 'magic' }, note: '撲克牌由遊戲程式另外畫' },
  { code: '賓果-46', id: 'fisherman', icon: '🎣', name: '漁夫', opts: { height: 1.75 }, ...person('Fisherman', 'fisherman'),
    uses: [['whale', '01', '坐在小船上釣魚、揮手，高 1.05'], ['claw', '1', '「水族箱垂釣」的主角，高 1.42']], clips: { Sit: 'whale', SitWave: 'whale claw', Rod: 'whale claw', Reel: 'claw' }, note: '釣竿由遊戲程式另外畫' },
  { code: '賓果-47', id: 'child', icon: '🧒', name: '小孩', opts: { height: 1.18 }, ...person('Child', 'child'),
    uses: [['firework', '0', '前排看煙火，高 1.18'], ['firework', '2', '「無人機燈光秀」操控無人機，高 1.24'], ['stick', '2', '「天燈許願」放天燈，高 1.2'], ['gacha','1','「流星星座」用望遠鏡找流星，高 1.32'], ['scratch','2','「隱形墨水」推著大水彩筆，高 1.42']], clips: { LetGo: 'stick', Laugh: 'scratch', Brush: 'scratch', BrushRun: 'scratch', Clap: 'gacha scratch', Scared: 'gacha scratch', Point: 'gacha firework', Wave: 'firework stick', LookUp: 'firework gacha stick', Cheer: 'firework gacha stick' } },
  { code: '賓果-48', id: 'lady', icon: '👩', name: '毛衣女士', opts: { height: 1.66 }, ...person('Woman in Knit Sweater and Jeans', 'woman-in-sweater'),
    uses: [['firework', '02', '前排看煙火、看無人機，高 1.66'], ['stick', '2', '「天燈許願」放天燈，高 1.68']], clips: { LetGo: 'stick', LookUp: 'firework stick', Cheer: 'firework stick' } },
  { code: '賓果-49', id: 'grandpa', icon: '👴', name: '老爺爺', opts: { height: 1.66 }, ...person('Elderly Man', 'elderly-man'),
    uses: [['firework', '02', '前排看煙火、看無人機，高 1.66'], ['stick', '1', '「擲筊開籤櫃」合掌、擲筊的主角，高 1.7'], ['stick', '2', '「天燈許願」在旁邊看天燈，高 1.7']], clips: { Idle: 'stick', Pray: 'stick', Jiao: 'stick', LookUp: 'firework stick', Clap: 'firework stick', Cheer: 'firework stick' } },
  { code: '賓果-50', id: 'snowkid', icon: '🧒', name: '雪衣小孩', opts: { height: 1.18 }, ...person('Kid in Snowsuit', 'kid-in-snowsuit'),
    uses: [['firework', '1', '「仙女棒寫字」拿仙女棒寫號碼的主角，高 1.2'], ['santa', '12', '看雪橇、看聖誕樹，高 1.12～1.15']], clips: { Idle: 'firework', Wave: 'firework santa', LookUp: 'santa', Cheer: 'firework santa' } },
  { code: '賓果-51', id: 'santa', icon: '🎅', name: '聖誕老人', opts: { height: 1.98 }, ...person('Santa Claus', 'santa-claus'),
    uses: [['santa', '', '送禮物的主角，高 1.98；第 2 種演出坐在雪橇上']], clips: { Idle: 'santa', Wave: 'santa', Present: 'santa', Laugh: 'santa', Sit: 'santa', SitWave: 'santa' } },
  { code: '賓果-52', id: 'toymaker', icon: '🔨', name: '精靈玩具師傅', opts: { height: 1.4 }, ...person('Elf Toymaker', 'elf-toymaker'),
    uses: [['santa', '0', '在工坊敲玩具，高 1.4']], clips: { Hammer: 'santa', Cheer: 'santa', Laugh: 'santa' }, note: '鎚子由遊戲程式另外畫' },
  { code: '賓果-53', id: 'elf', icon: '🧝', name: '聖誕精靈（男）', opts: { height: 1.3 }, ...person('Christmas Elf', 'christmas-elf'),
    uses: [['santa', '02', '拍手、跳舞的小幫手，高 1.3']], clips: { Idle: 'santa', Wave: 'santa', Clap: 'santa', Cheer: 'santa', Dance: 'santa' } },
  { code: '賓果-54', id: 'elfgirl', icon: '🧝‍♀️', name: '聖誕精靈（女）', opts: { height: 1.3 }, ...person('Christmas Elf Girl', 'christmas-elf-girl'),
    uses: [['santa', '02', '拍手、跳舞的小幫手，高 1.3']], clips: { Dance: 'santa', Clap: 'santa', Cheer: 'santa' } },
  { code: '賓果-55', id: 'pirate', icon: '🏴‍☠️', name: '海盜船長', opts: { height: 1.9 }, ...person('Pirate Captain', 'pirate'),
    uses: [['pirate', '', '挖寶、揮刀射出劍氣對抗海怪、被寶箱怪嚇到，高 1.9'], ['scratch','1','「火苗藏寶圖」划著小船的迷你船長，高 0.56']], clips: { Idle: 'pirate', Look: 'pirate scratch', Point: 'pirate scratch', Dig: 'pirate', Cheer: 'pirate scratch', Laugh: 'pirate scratch', KK_IdleB: 'pirate', KK_HitB: 'pirate', KK_Diag: 'pirate', KK_Horiz: 'pirate', KK_Leap: 'pirate', KK_Cheer: 'pirate' }, note: '鏟子、刀、劍氣由遊戲程式另外畫；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-56', id: 'skeleton', icon: '💀', name: '骷髏戰士', opts: { height: 1.86 }, ...person('Skeleton Warrior', 'skeleton-warrior'),
    uses: [['pirate', '2', '在船艙裡從地上彈起來、跳舞、最後被嗝吹倒，高 1.86']], clips: { Dance: 'pirate', Scared: 'pirate', Laugh: 'pirate', KK_Rise: 'pirate', KK_Taunt: 'pirate', KK_Down: 'pirate' }, note: '刀由遊戲程式另外畫；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-57', id: 'witch', icon: '🧙‍♀️', name: '女巫', opts: { height: 1.95 }, ...person('Witch', 'witch'),
    uses: [['kingdom', '1', '攪拌大鍋，高 1.95']], clips: { Stir: 'kingdom', Cheer: 'kingdom', Laugh: 'kingdom' }, note: '長柄杓由遊戲程式另外畫' },
  { code: '賓果-58', id: 'knight', icon: '🛡️', name: '鎧甲騎士', opts: { height: 1.9 }, ...person('Armored Knight', 'armored-knight'),
    uses: [['kingdom', '2', '舉盾頂住吼聲、三種劍招劈開火球，高 1.9']], clips: { KK_IdleB: 'kingdom', KK_Block: 'kingdom', KK_BlockHit: 'kingdom', KK_Diag: 'kingdom', KK_Horiz: 'kingdom', KK_Leap: 'kingdom', KK_Cheer: 'kingdom' }, note: '劍、盾由遊戲程式另外畫；標「KayKit」的動作改編自 KayKit Character Animations 1.1（Kay Lousberg，CC0），換算成這個角色的身材' },
  { code: '賓果-59', id: 'king', icon: '👑', name: '國王', opts: { height: 1.95 }, ...person('Winter King', 'king'),
    uses: [['kingdom', '2', '在高台上頒布號碼，高 1.95'], ['dice','2','「國王換盅」換金盅的國王，高 1.86']], clips: { Laugh: 'dice', Scared: 'dice', Idle: 'kingdom dice', Present: 'kingdom', Clap: 'kingdom', Proud: 'kingdom dice', Wave: 'kingdom' } },
  { code: '賓果-60', id: 'reindeer', icon: '🦌', name: '馴鹿', opts: { length: 1.35 }, ...animal('Reindeer', 'reindeer'), motion: RIG,
    uses: [['santa', '1', '拉雪橇的四隻馴鹿，長 1.35']], clips: { Gallop: 'santa' } },
  { code: '賓果-61', id: 'parrot', icon: '🦜', name: '鸚鵡', opts: { height: .62, pet: true }, from: 'Grab3D「Parrot」，本專案減面', page: 'https://grab3d.com/models/animals/parrot/', licence: CC0, motion: PET,
    uses: [['pirate', '01', '帶路的鸚鵡，高 0.5～0.62'], ['scratch','1','「火苗藏寶圖」站在船頭，高 0.24']], clips: { Yes: 'scratch', Idle: 'pirate scratch', Jump: 'pirate' } },
  { code: '賓果-62', id: 'kraken', icon: '🐙', name: '克拉肯', opts: { height: 7.4 }, from: 'Grab3D「Kraken」，本專案重建表面、修復裂縫', page: 'https://grab3d.com/models/creatures/kraken/', licence: CC0, motion: '沒有動作、沒有綁骨；遊戲裡由程式擺動',
    uses: [['pirate', '1', '從海裡冒出來的海怪，高 7.4'], ['octopus', '0', '舉號碼牌的主角，高 3.35'], ['octopus', '1', '「發光水母」在黑暗裡指揮水母，高 5'], ['octopus', '2', '「拋接珍珠貝」拋接大貝殼，高 3.9']], clips: {}, note: '捲著號碼球、舉牌子、拋貝殼的觸手和發光的眼睛由遊戲程式另外畫' },
  { code: '賓果-63', id: 'mimic', icon: '🧰', name: '寶箱怪', opts: { length: 1.75 }, from: 'Grab3D「Mimic Chest」，本專案減面', page: 'https://grab3d.com/models/creatures/mimic-chest/', licence: CC0, motion: '沒有綁骨；箱蓋是分開的零件，由遊戲程式打開、咬合',
    uses: [['pirate', '2', '張嘴吐出號碼球的主角，寬 1.75']], clips: {} },
  { code: '賓果-64', id: 'babydragon', icon: '🐲', name: '幼龍', opts: { height: 1.3, pet: true }, from: 'Grab3D「Baby Dragon」，本專案重建表面、修復裂縫', page: 'https://grab3d.com/models/creatures/baby-dragon/', licence: CC0, motion: PET,
    uses: [['kingdom', '0', '噴火燒出號碼的主角，高 1.3']], clips: { Idle: 'kingdom', Jump: 'kingdom' } },
  { code: '賓果-66', id: 'witchhouse', icon: '🏚️', name: '女巫小屋', opts: { height: 4.7 }, from: 'Grab3D「Witch Cottage」，本專案減面', page: 'https://grab3d.com/models/buildings/witch-cottage/', licence: CC0, motion: '場景物件，沒有動作、沒有綁骨',
    uses: [['kingdom', '1', '背景的小屋，高 4.7']], clips: {} },
  { code: '賓果-67', id: 'townhouse', icon: '🏠', name: '半木構街屋', opts: { height: 3.4 }, from: '本專案自製', page: '', licence: ['可商用、可修改，不強制標示', ''], motion: '場景物件，沒有動作、沒有綁骨',
    uses: [['santa', '12', '村莊的房子，高 3.4'], ['firework', '1', '「仙女棒寫字」雪村的房子，高 4.2～4.6']], clips: {}, note: '遊戲裡窗戶會亮燈、屋頂加上積雪' },
  { code: '賓果-68', id: 'cedar', icon: '🌲', name: '雪松', opts: { height: 4 }, from: '本專案自製', page: '', licence: ['可商用、可修改，不強制標示', ''], motion: '場景物件，沒有動作、沒有綁骨',
    uses: [['santa', '12', '村莊的樹，高 3.6～5.4；第 3 種演出是 7.4 公尺高的大聖誕樹'], ['firework', '1', '「仙女棒寫字」雪村的樹，高 2.8～5']], clips: {} },
  { code: '賓果-69', id: 'rowboat', icon: '🚣', name: '小木船', opts: { length: 4.1 }, from: '本專案自製', page: '', licence: ['可商用、可修改，不強制標示', ''], motion: '場景物件，沒有動作、沒有綁骨',
    uses: [['whale', '01', '漁夫坐的小船，長 3.1'], ['scratch','1','「火苗藏寶圖」在地圖上航行的小船，長 0.98']], clips: {} },
  { code: '賓果-70', id: 'sakura', icon: '🌸', name: '櫻花樹', opts: { height: 4.5 }, ...flora('Large Sakura Tree', 'https://grab3d.com/models/nature/sakura-tree-large/'),
    uses: [['sword', '2', '庭院的櫻花樹，高 4.5～5.4']], clips: {} },
  { code: '賓果-71', id: 'spookytree', icon: '🌳', name: '鬼臉枯樹', opts: { height: 3.7 }, ...flora('Spooky Tree', 'https://grab3d.com/models/nature/spooky-tree/'),
    uses: [['kingdom', '1', '女巫小屋旁的枯樹，高 4.1～5.2']], clips: {} },
  { code: '賓果-72', id: 'braincoral', icon: '🪸', name: '腦珊瑚', opts: { height: 1.1 }, ...flora('Brain Coral', 'https://grab3d.com/models/nature/coral-brain-round/'),
    uses: [['octopus', '', '海底珊瑚，高 0.7～1.3'], ['whale', '2', '「海底泡泡網」的珊瑚，高 0.8～0.9'], ['claw', '1', '水族箱裡的珊瑚，高 0.34']], clips: {} },
  { code: '賓果-73', id: 'pinkcoral', icon: '🪸', name: '粉紅樹枝珊瑚', opts: { height: 1.5 }, ...flora('Pink Branching Coral', 'https://grab3d.com/models/nature/coral-branch-pink/'),
    uses: [['octopus', '', '章魚兩側的珊瑚，高 1.5～2.3'], ['whale', '2', '「海底泡泡網」的珊瑚，高 1.6～2.4'], ['claw', '1', '水族箱裡的珊瑚，高 0.36～0.5']], clips: {} },
  { code: '賓果-74', id: 'fancoral', icon: '🪸', name: '紫色海扇', opts: { height: 1.9 }, ...flora('Purple Sea Fan', 'https://grab3d.com/models/nature/coral-fan-purple/'),
    uses: [['octopus', '', '章魚兩側的珊瑚，高 1.7～2.5'], ['whale', '2', '「海底泡泡網」的珊瑚，高 2～2.4'], ['claw', '1', '水族箱裡的珊瑚，高 0.55～0.72']], clips: {} },
  { code: '賓果-75', id: 'tablecoral', icon: '🪸', name: '橘色桌形珊瑚', opts: { height: 1 }, ...flora('Orange Table Coral', 'https://grab3d.com/models/nature/coral-table-orange/'),
    uses: [['octopus', '', '章魚兩側的珊瑚，高 1～1.3'], ['whale', '2', '「海底泡泡網」的珊瑚，高 1.1～1.3'], ['claw', '1', '水族箱裡的珊瑚，高 0.46']], clips: {} },
  { code: '賓果-76', id: 'monstera', icon: '🪴', name: '龜背芋盆栽', opts: { height: 0.9 }, ...flora('Monstera Plant', 'https://grab3d.com/models/nature/monstera-plant/'),
    uses: [['cat', '', '窗邊的盆栽，高 0.9']], clips: {} },
  { code: '賓果-77', id: 'appletree', icon: '🍎', name: '蘋果樹', opts: { height: 4 }, ...flora('Apple Tree', 'https://grab3d.com/models/nature/apple-tree/'),
    uses: [['hen', '', '圍欄後面的果樹，高 4～4.4'], ['gacha','1','「流星星座」草地旁的樹']], clips: {} },
  { code: '賓果-78', id: 'sunflower', icon: '🌻', name: '向日葵', opts: { height: 1.75 }, ...flora('Sunflower', 'https://grab3d.com/models/nature/sunflower/'),
    uses: [['hen', '', '圍欄邊的向日葵，高 1.75～2.1']], clips: {} },
  { code: '賓果-79', id: 'pumpkins', icon: '🎃', name: '南瓜田', opts: { height: 0.6 }, ...flora('Pumpkin Patch', 'https://grab3d.com/models/nature/pumpkin-patch/'),
    uses: [['hen', '', '菜園的南瓜，高 0.6']], clips: {} },
  { code: '賓果-80', id: 'corn', icon: '🌽', name: '玉米', opts: { height: 1.95 }, ...flora('Corn Plant', 'https://grab3d.com/models/nature/corn-plant/'),
    uses: [['ufo', '02', '圍籬後面的玉米田，高 1.95～2.4']], clips: {} },
  { code: '賓果-81', id: 'willow', icon: '🌳', name: '垂柳', opts: { height: 5.4 }, ...flora('Weeping Willow', 'https://grab3d.com/models/nature/willow-tree/'),
    uses: [['firework', '0', '河堤兩側的垂柳，高 5～5.9']], clips: {} },
  { code: '賓果-82', id: 'magictree', icon: '🌳', name: '發光魔法樹', opts: { height: 3.4 }, ...flora('Enchanted Glowing Tree', 'https://grab3d.com/models/nature/enchanted-glowing-tree/'),
    uses: [['kingdom', '0', '巫師塔裡的樹，高 2.9～3.4']], clips: {} },
  { code: '賓果-83', id: 'crystals', icon: '💎', name: '水晶叢', opts: { height: 1.25 }, ...flora('Crystal Cluster', 'https://grab3d.com/models/nature/crystal-cluster/'),
    uses: [['kingdom', '0', '巫師塔牆邊的水晶，高 0.8～1.5']], clips: {} },
  { code: '賓果-84', id: 'toadstool', icon: '🍄', name: '毒蠅傘菇叢', opts: { height: 0.6 }, ...flora('Toadstool Cluster', 'https://grab3d.com/models/nature/toadstool-cluster/'),
    uses: [['kingdom', '1', '大鍋附近的蘑菇，高 0.4～0.75']], clips: {} },
  { code: '賓果-85', id: 'xmastree', icon: '🎄', name: '工坊聖誕樹', opts: { height: 2.45 }, ...flora('Workshop Christmas Tree', 'https://grab3d.com/models/nature/workshop-christmas-tree/'),
    uses: [['santa', '0', '精靈工坊的聖誕樹，高 2.45']], clips: {} },
  { code: '賓果-86', id: 'poinsettia', icon: '🌺', name: '聖誕紅', opts: { height: 0.5 }, ...flora('Potted Poinsettia', 'https://grab3d.com/models/nature/poinsettia-plant/'),
    uses: [['santa', '0', '工作桌和窗下的盆栽，高 0.5～0.75']], clips: {} },
  { code: '賓果-87', id: 'cactus', icon: '🌵', name: '仙人掌', opts: { height: 2.5 }, ...flora('Saguaro Cactus', 'https://grab3d.com/models/nature/cactus/'),
    uses: [['bull', '2', '牧場圍欄邊的仙人掌，高 1.7～2.7']], clips: {} },
  { code: '賓果-88', id: 'duck', icon: '🦆', name: '綠頭鴨', opts: { height: .78, pet: true }, ...animal('Mallard Duck', 'duck'), motion: PET,
    uses: [['hen', '2', '「蛋蛋逃跑記」蛋裡的小鴨，高 0.68'], ...petUses, ['claw', '2', '「娃娃疊羅漢」的娃娃，高 0.44'], ['dive', '', '評審，高 0.92'], ['slot','1','「霓虹夜店」站在唱盤上轉到頭暈，高 0.36'], ['dice','2','「國王換盅」藏在金盅裡、戴著小王冠，高 0.3']], clips: { ...PET_MORE, Idle: 'hen dinoegg magic claw dive slot dice', Duck: 'dinoegg claw slot', Yes: 'hen dinoegg magic claw dive dice' }, note: '和礦車競速湖畔路邊的鴨子是同一個模型' },
  { code: '賓果-89', id: 'tabby', icon: '🐱', name: '虎斑貓', opts: { height: .8, pet: true }, ...animal('Tabby Cat', 'cat'), motion: PET,
    uses: [...petUses, ['claw', '2', '「娃娃疊羅漢」的娃娃，高 0.44'], ['dive', '', '評審，高 1']], clips: PET_MORE },
  { code: '賓果-90', id: 'penguin', icon: '🐧', name: '皇帝企鵝', opts: { height: .9, pet: true }, ...animal('Penguin', 'penguin'), motion: PET,
    uses: [['hen', '2', '「蛋蛋逃跑記」蛋裡的企鵝，高 0.8'], ...petUses, ['claw', '2', '「娃娃疊羅漢」的娃娃，高 0.44'], ['dive', '', '評審，高 1（一輪開 5 個號碼時）'], ['dice','1','「冰湖碎冰」趴著推冰塊的兩隻企鵝，高 1；最後滑過去的小企鵝，高 0.6']], clips: { ...PET_MORE, Idle: 'hen dinoegg magic claw dive dice', Walk: 'dice', Jump_Idle: 'claw dice', Yes: 'hen dinoegg magic claw dive dice' }, note: '和礦車競速雪地路邊的企鵝是同一個模型' },
  { code: '賓果-91', id: 'inferno', icon: '🐉', name: '獄炎魔龍', opts: { height: 3.9 }, from: 'Meshy AI 生成，本專案作者以 Pro 方案產生', page: 'https://www.meshy.ai/', licence: ['可商用、可修改，不強制標示', ''], motion: '本專案自製的骨架動作',
    uses: [['kingdom', '2', '噴火球的魔王，高 3.9']], clips: { Idle: 'kingdom', Roar: 'kingdom', FireBreath: 'kingdom' },
    zh: { Idle: '待機', Walk: '走路', Charge: '衝撞', Roar: '大吼', FireBreath: '噴火', FireSweep: '橫掃噴火', Bite: '咬', ClawSwipe: '揮爪', TailSwipe: '甩尾', WingGust: '振翅颳風', RearSlam: '人立重踏', Enrage: '暴怒', Stagger: '踉蹌', TakeOff: '起飛', Fly: '飛行', FlyFast: '快速飛行', Glide: '滑翔', Dive: '俯衝', Hover: '停在空中', FlyFire: '空中噴火', Land: '降落', Sleep: '睡覺', Death: '倒下' }, note: '面數比其他角色多（21,849 面），因為是近看的大魔王；和礦車競速的獄炎魔龍是同一隻' },
  { code: '賓果-92', id: 'tabbycat', icon: '🐈', name: '虎斑貓（會走路）', opts: { height: 0.66 }, ...animal('Tabby Cat', 'cat'), motion: RIG,
    uses: [['cat', '0', '「虎斑貓推杯子」的主角，高 0.66'], ['gacha','2','「超級彈珠台」跳上機台玩扭蛋、把機台拍到傾斜，高 1.28']], clips: { Pounce: 'gacha', Idle: 'cat', Walk: 'cat gacha', Paw: 'cat gacha', Peek: 'cat', Lick: 'cat', Proud: 'cat gacha' }, zh: { Proud: '抬頭得意' }, note: '和賓果-89 是同一隻貓，另外綁上骨架，四隻腳都能動' },
  { code: '賓果-93', id: 'goat', icon: '🐐', name: '山羊', opts: { height: 0.95 }, ...animal('Goat', 'goat'), motion: RIG,
    uses: [['cat', '1', '「山羊衝撞」的主角，高 0.95']], clips: { Idle: 'cat', Walk: 'cat', Charge: 'cat', Scrape: 'cat', Butt: 'cat', Hop: 'cat', Bleat: 'cat' } },
  { code: '賓果-94', id: 'raptorrig', icon: '🦖', name: '迅猛龍（會跑）', opts: { height: 1.07 }, from: 'Grab3D「Velociraptor」，本專案減面、綁骨架', page: 'https://grab3d.com/models/creatures/velociraptor/', licence: CC0, motion: RIG,
    uses: [['dinoegg', '2', '「迅猛龍偷蛋」的兩隻小偷，高 1.07～1.17']], clips: { Idle: 'dinoegg', Run: 'dinoegg', RunCarry: 'dinoegg', Sneak: 'dinoegg', Startle: 'dinoegg', Cower: 'dinoegg' }, note: '和賓果-18 是同一隻迅猛龍，另外綁上骨架，手腳、脖子和尾巴都能動' },
  { code: '賓果-95', id: 'dj', icon: '🎧', name: '夜店 DJ', opts: { height: 1.82 }, ...person('Cyberpunk Character', 'cyberpunk-character'),
    uses: [['slot', '1', '「霓虹夜店」推桿放歌，高 1.82']], clips: { Mix: 'slot', Groove: 'slot', Push: 'slot', Drop: 'slot', Cheer: 'slot' }, zh: { Push: '推音量桿' }, note: '耳機、唱盤、混音器由遊戲程式另外畫' }
];
const CLIP_ZH = {
  Idle: '待機', Idle_2: '待機二', Idle_Headlow: '低頭待機', Idle_HitReact_Left: '左側被打', Idle_HitReact_Right: '右側被打', Idle_Holding: '端著待機', Walk: '走路', WalkSlow: '慢走', Walk_Holding: '端著走', Run: '跑步', Run_Holding: '端著跑',
  Gallop: '奔跑', Gallop_Jump: '奔跑跳躍', Jump: '跳起', Jump_Idle: '騰空', Jump_Land: '落地', Jump_toIdle: '跳完站定', Duck: '蹲下', HitReact: '被打到', HitRecieve: '被打到', Death: '倒下', Yes: '點頭', No: '搖頭', Wave: '揮手', Dance: '跳舞',
  Punch: '出拳', Weapon: '揮武器', Sword: '揮劍', Bite_Front: '往前咬', Attack: '攻擊', Attack_Headbutt: '頭槌', Attack_Kick: '踢腿', Eating: '吃草', Swim: '游泳', Blow: '噴水', TailSlap: '拍尾', Breach: '躍出',
  Assembly_Start: '組裝：開始', Assembly_Loop: '組裝：持續', Assembly_End: '組裝：結束', Chop_Start: '切菜：開始', Chop_Loop: '切菜：持續', Chop_End: '切菜：結束', Pan_Start: '甩鍋：開始', Pan_Loop: '甩鍋：持續', Pan_End: '甩鍋：結束',
  Sitting_Start: '坐下', Sitting_Idle: '坐著', Sitting_Eating: '坐著吃', Sitting_End: '站起來',
  Cite: '抖布挑釁', Pase: '引牛過身', Celebrate: '舉手慶祝', Bow: '鞠躬', Running: '跑步', Shake: '抖動', Swing: '甩動', Push: '推東西', Look: '遮眼張望', Hover: '停著划鰭', Dart: '快速竄游',
  Toss: '往上拋', Hit: '臉被糊到', Cheer: '跳起來歡呼', Present: '伸手展示', Ready: '持刀備戰', Slash: '橫砍', Slash2: '往下劈', Proud: '雙手叉腰', Crouch: '蹲低準備跳', Tuck: '抱膝翻滾', Dive: '伸直入水', Point: '指向前方', Fly: '飄浮', LookUp: '抬頭看', Scared: '嚇一跳', Kneel: '跪下', Clap: '拍手',
  Lift: '舉起東西', Dig: '挖土', Cast: '施法', Sit: '坐著', SitWave: '坐著揮手', Rod: '坐著釣魚', Laugh: '大笑', Hold: '捧著東西', Hammer: '敲鎚子', Stir: '攪拌',
  IaiReady: '拔刀預備', IaiCut: '拔刀斬', Sheathe: '收刀入鞘', Seal: '結印', DashReady: '反手握刀預備', DashCut: '瞬間前衝斬', Land: '落地', Perch: '蹲踞', Leap: '跳躍', Throw: '擲飛鏢',
  Chop: '連續快刀', Twist: '轉體', Lasso: '甩繩圈', LassoThrow: '拋繩套', Drag: '被拖著跑', Tied: '被捆住', Paw: '伸掌撥東西', Peek: '探頭往下看', Lick: '舔手掌', Pounce: '撲', Charge: '衝撞', Scrape: '前蹄刨地', Butt: '頭槌', Hop: '蹦跳', Bleat: '仰頭叫',
  Cards: '兩手拉牌', Flick: '彈指甩牌', Drape: '蓋上大布', Whisk: '掀開大布', Mallet: '掄木槌', Stomp: '踩踏', Tug: '拔河', Reel: '用力收線', RunCarry: '抱著東西跑', Sneak: '踮腳偷偷走', Startle: '嚇得跳起來', Cower: '縮成一團發抖',
  Groove: '跟著節奏搖', Mix: '轉唱盤', Drop: '高舉雙手帶動', Float: '無重力漂浮', Reach: '伸手去搆', Grab: '一把抓住', Brush: '推大筆刷', Pray: '合掌拜拜', Jiao: '擲筊', LetGo: '放開天燈',
  KK_IdleB: '備戰站姿（KayKit）', KK_BlockUp: '把盾舉起來（KayKit）', KK_Block: '舉盾防禦（KayKit）', KK_BlockHit: '盾被撞、頂住（KayKit）', KK_Diag: '斜斬（KayKit）', KK_Horiz: '橫斬（KayKit）', KK_Leap: '跳起來劈（KayKit）', KK_Cheer: '舉手歡呼（KayKit）', KK_HitB: '被震得後仰（KayKit）', KK_Throw: '掄臂丟東西（KayKit）', KK_Raise: '高舉法杖（KayKit）', KK_Shoot: '往前射出魔法（KayKit）', KK_Spell: '持續施法（KayKit）', KK_Rise: '從地上彈起來（KayKit）', KK_Down: '往後倒地（KayKit）', KK_Taunt: '跳一下挑釁（KayKit）',
  NinRun: '忍者跑', Spring: '蹲低蹬竿', PoleLand: '竿頂落地', PaseSweep: '跨步甩布', BrushRun: '推大筆刷跑', Stride: '大步走', Sprint: '狂奔', Chase: '追車', Snap: '追車撲咬',
  Threaten: '張翅威嚇', Idle_WingFlap: '待機拍翅', Fly_Normal: '飛行', FireBall: '吐火球'
};
const clipName = c => CLIP_ZH[c.replace(/^TRex_/, '')] || c;
const LOOPS = /Idle|Walk|Run|Gallop$|Swim|Dance|Loop|Eating|Yes|No$|Wave|Cite|Celebrate|Shake|Look|Hover|Cheer|Clap|Laugh|Dig|Stir|Ready|Proud|Sit|Rod|Hold|Hammer|Kneel|Tuck|Dive$|Fly|Threaten|Lasso$|Drag|Perch|Lick|Stomp|Tug|Reel|Sneak|Cower|Cards|Groove|Mix|Float|Brush|Stride|Sprint|Chase|Snap/;   // 會一直重複的動作；其他的演完停一下再重來
const REST = .7;                                                               // 停多久（秒）

const _v = new THREE.Vector3(), UNIT = 2;   // 每個模型都縮放成最長邊 2，燈光、影子、鏡頭就不用一個一個調

/* ---------- 3D 畫面 ---------- */
class Viewer {
  constructor(canvas) {
    this.canvas = canvas; this.engine = new Engine(canvas);
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color('#3c4656'); S.environment = this.engine.env; S.environmentIntensity = .6;
    lights(S, { keyI: 2.4, keyPos: [3, 6, 4], size: 3, rimI: 1.2, hemiI: .8 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .35 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.002; ground.receiveShadow = true; S.add(ground);
    this.camera = new THREE.PerspectiveCamera(32, 16 / 9, .05, 200); this.camera.userData.fov = 32;
    this.built = new Map(); this.current = null; this.clip = null; this.time = 0; this.rate = 1; this.paused = false; this.bones = false; this.inset = { l: 0, t: 0, r: 0, b: 0 }; this.epoch = 0; this.recentre();
  }
  recentre() { this.yaw = .7; this.pitch = .18; this.zoom = 1; }
  look(dx, dy) { this.yaw -= dx; this.pitch = THREE.MathUtils.clamp(this.pitch + dy, -.4, 1.45); }
  async build(b) {
    if (this.built.has(b.id)) return this.built.get(b.id);
    const rec = await loadModel(b.id);
    if (!rec) throw new Error('讀不到「' + b.name + '」的模型檔');
    if (this.built.has(b.id)) return this.built.get(b.id);
    const A = b.whale ? makeWhale().A : makeActor(b.id, b.opts);
    A.root.position.set(0, 0, 0); A.root.children[0].rotation.y = 0;   // 面向鏡頭（遊戲裡有些轉成側面）
    let triangles = 0, hidden = 0; const meshes = [];
    A.root.traverse(o => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();   // 顯示骨骼會改透明度，不能動到遊戲共用的材質
      const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3, off = [o.material].flat().every(m => !m.visible);
      triangles += n; if (off) hidden += n; else meshes.push(o);
    });
    const holder = new THREE.Group(), size = A.size.toArray(), k = UNIT / Math.max(...size); holder.scale.setScalar(k); holder.add(A.root); holder.visible = false; this.scene.add(holder);
    const step = [.1, .5, 1, 2].find(s => Math.max(...size) / s < 9) || 5, grid = new THREE.GridHelper(40 * step * k, 40, '#c3ccd8', '#939fb0'); grid.material.transparent = true; grid.material.opacity = .4; grid.visible = false; this.scene.add(grid);
    const skeleton = skeletonView(THREE, holder); if (skeleton) this.scene.add(skeleton.group);   // 有綁骨的才有
    const o = { A, holder, grid, step, size, skeleton, triangles, hidden, meshes, boxes: new Map(), repeats: Math.max(0, rec.total - A.clips.length) };
    this.built.set(b.id, o); return o;
  }
  /* 換一個模型；回傳 false = 載入途中又換了別的 */
  async show(b) {
    const epoch = ++this.epoch, o = await this.build(b);
    if (epoch !== this.epoch) return false;
    if (this.current) { const p = this.current.o; p.holder.visible = p.grid.visible = false; p.skeleton?.show(false); }
    this.current = { b, o }; o.holder.visible = o.grid.visible = true; this.recentre();
    const calm = r => o.A.clips.find(c => r.test(c) && c in b.clips);
    this.play(calm(/(^|_)Idle$/) || calm(/Idle|Swim/) || o.A.clips[0] || null);   // 先播遊戲裡平常的樣子
    return true;
  }
  play(clip) { this.clip = clip; this.time = 0; this.box = this.clipBox(this.current.o, clip); this.box.getSize(this.size ??= new THREE.Vector3()); this.pose(); }
  pose() {
    const { o } = this.current; if (!this.clip) return;
    const d = o.A.dur(this.clip), loop = LOOPS.test(this.clip); o.A.pose(this.clip, loop ? this.time : this.time % (d + REST), loop);
  }
  /* 整個動作會用到的空間（取 9 個畫格量），跳起來、倒下去都不會跑出畫面 */
  clipBox(o, clip) {
    if (o.boxes.has(clip)) return o.boxes.get(clip);
    const box = new THREE.Box3(), n = clip ? 9 : 1;
    for (let i = 0; i < n; i++) {
      if (clip) o.A.pose(clip, o.A.dur(clip) * i / (n - 1), false);
      o.holder.updateMatrixWorld(true);
      for (const m of o.meshes) { const count = m.geometry.attributes.position.count, jump = Math.max(1, Math.floor(count / 1500)); for (let j = 0; j < count; j += jump) box.expandByPoint(m.getVertexPosition(j, _v).applyMatrix4(m.matrixWorld)); }
    }
    o.boxes.set(clip, box); return box;
  }
  /* 大小 size 的東西要完整放進扣掉 inset 的空間，鏡頭要多遠（同礦車競速 rr-bestiary.js：當成直立圓柱算，轉方向時遠近不會跳動） */
  distance(size, inset, pitch) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, half = Math.tan(this.camera.fov * Math.PI / 360), round = Math.hypot(size.x, size.z) / 2, tilt = Math.abs(pitch);
    const across = half * Math.max(W * .3, W - inset.l - inset.r) / H, up = half * Math.max(H * .3, H - inset.t - inset.b) / H;
    return 1.08 * Math.max(round * Math.hypot(1, 1 / across), (size.y / 2 * Math.cos(tilt) + round * Math.sin(tilt)) / up + round * Math.cos(tilt) * .6);
  }
  frame(dt) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!this.current || !W || !H) return;
    if (!this.paused) this.time += dt * this.rate;
    const { o } = this.current, cam = this.camera, { l, t, r, b } = this.inset;
    this.pose(); o.A.sway?.step(this.paused ? 0 : dt * this.rate); o.skeleton?.show(this.bones); o.skeleton?.update();
    this.engine.resize(W, H); this.engine.fitCamera(cam);
    const d = this.distance(this.size, this.inset, this.pitch) / this.zoom, centre = this.box.getCenter(_v);
    cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(d).add(centre); cam.lookAt(centre);
    cam.near = Math.max(.02, d / 100); cam.far = d * 10 + 60; cam.setViewOffset(W, H, (r - l) / 2, (b - t) / 2, W, H);   // 移到資料卡和按鈕沒有蓋住的地方正中央
    this.engine.render(this.scene, cam, { bloom: .15, vignette: .2, grain: 0, ca: 0, exposure: 1, sat: 1.05 }, null, 0);
  }
}

/* ---------- 頁面 ---------- */
/* root：畫面區的容器；list：左邊清單；go(動畫, 演出)：跳去看那支開獎動畫；onShow(模型)：換了模型（改網址用） */
export class Gallery {
  constructor({ root, list, go, onShow }) {
    Object.assign(this, { root, list, go, onShow }); this.at = ACTORS[0]; this.open = false; this.on = false; this.raf = 0;
    const lost = [...MODEL_NAMES, ...LAZY_NAMES].filter(n => !ACTORS.some(b => b.id === n)); if (lost.length) console.warn('角色圖鑑還沒有登記這些模型：', lost.join('、'));
    root.innerHTML = '<canvas></canvas><div class="gl-info"></div><button type="button" class="gl-go" data-step="-1" aria-label="上一個">‹</button><button type="button" class="gl-go next" data-step="1" aria-label="下一個">›</button><div class="gl-bar"><div class="gl-clips"></div><div class="gl-tools"><button type="button" data-t="bones"></button><button type="button" data-t="slow">🐢 慢動作</button><button type="button" data-t="pause"></button></div></div><div class="gl-wait"></div>';
    const $ = s => root.querySelector(s); this.info = $('.gl-info'); this.clips = $('.gl-clips'); this.bar = $('.gl-bar'); this.wait = $('.gl-wait'); this.canvas = $('canvas');
    list.innerHTML = ACTORS.map((b, i) => `<button type="button" data-m="${b.id}"><span class="no">${i + 1}</span><span class="ic">${b.icon}</span><span class="nm">${b.name}</span></button>`).join('');
    list.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) this.show(b.dataset.m); });
    root.addEventListener('click', e => this.click(e));
    this.drag();
    new ResizeObserver(() => this.layout()).observe(root);
  }
  start(id) {
    if (this.on) return; this.on = true;
    if (!this.view) { try { this.view = new Viewer(this.canvas); } catch (e) { console.error(e); this.wait.textContent = '⚠ 這台電腦無法顯示 3D 畫面'; this.wait.classList.add('on'); return; } }
    this.show(id || this.at.id);
    let last = performance.now(); const loop = now => { if (!this.on) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; this.view.frame(dt); }; this.raf = requestAnimationFrame(loop);
  }
  stop() { this.on = false; cancelAnimationFrame(this.raf); }
  step(d) { this.show(ACTORS[(ACTORS.indexOf(this.at) + d + ACTORS.length) % ACTORS.length].id); }
  async show(id) {
    const b = ACTORS.find(x => x.id === id) || ACTORS[0]; this.at = b; this.onShow?.(b);
    for (const e of this.list.children) { e.classList.toggle('on', e.dataset.m === b.id); if (e.dataset.m === b.id) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if (!this.view) return;
    this.wait.textContent = `正在載入「${b.name}」…`; this.wait.classList.toggle('on', !this.view.built.has(b.id));
    try { if (!await this.view.show(b)) return; } catch (e) { if (this.at === b) { console.warn(e); this.wait.textContent = `⚠ 「${b.name}」的模型讀不到，請檢查網路後重新整理`; this.wait.classList.add('on'); } return; }
    this.wait.classList.remove('on'); this.panel();
  }
  panel() {
    const { b, o } = this.view.current, V = this.view, A = o.A, used = A.clips.filter(c => c in b.clips), num = v => String(Math.round(v * 100) / 100), row = (t, d) => `<dt>${t}</dt><dd>${d}</dd>`, link = (text, url) => url ? `<a href="${url}" target="_blank" rel="noopener">${text}</a>` : text;
    const where = b.uses.map(([id, vs, what]) => `<button type="button" data-anim="${id}" data-v="${vs[0] || 0}" title="去看這支開獎動畫">${META[id].icon} ${META[id].name}</button><span>${vs ? `${[...vs].map(v => META[id].vars[v]).join('、')}：` : ''}${what}</span>`).join('');
    const [w, h, l] = o.size.map(num);
    this.info.classList.toggle('open', this.open);
    this.info.innerHTML = `<div class="bar"><b>${b.name}</b><button type="button" data-t="more" aria-expanded="${this.open}">${this.open ? '✕ 收起' : 'ⓘ 詳細'}</button></div>` + (this.open ? `<dl>${row('編號', b.code)}${row('檔案', b.id + '.glb')}${row('大小', `寬 ${w} × 高 ${h} × 長 ${l}（遊戲場景的單位，地板每格 ${o.step}）`)}`
      + row('模型', `${Math.round(o.triangles).toLocaleString()} 個三角形${o.hidden ? `（其中 ${Math.round(o.hidden).toLocaleString()} 個在遊戲裡藏起來）` : ''}`)
      + row('骨架', o.skeleton ? `${o.skeleton.count} 根骨頭` : '沒有綁骨') + (A.clips.length ? row('動作', `${A.clips.length} 個，遊戲用到 ${used.length} 個${o.repeats ? `；檔案另有 ${o.repeats} 個同名的重複動作，遊戲讀不到` : ''}`) : '') + (swayZh(b.id) ? row('跟著擺動', swayZh(b.id)) : '') + row('動作來源', b.motion)
      + row('模型來源', link(b.from, b.page)) + row('授權', link(...b.licence)) + (b.note ? row('備註', b.note) : '') + `</dl><h3>用在這些開獎動畫</h3><div class="gl-uses">${where}</div><button type="button" data-t="copy">📋 複製編號和名字</button>` : '');
    this.clips.innerHTML = [...used, ...A.clips.filter(c => !(c in b.clips))].map(c => { const at = (b.clips[c] || '').split(' ').filter(Boolean).map(id => META[id].name); return `<button type="button" data-clip="${c}" class="${V.clip === c ? 'on' : ''}${c in b.clips ? '' : ' spare'}" title="${c}｜${at.length ? '用在：' + at.join('、') : '遊戲沒用到'}">${b.zh?.[c] || clipName(c)}</button>`; }).join('') + (used.length < A.clips.length ? '<span>斜線底＝遊戲沒用到</span>' : '') || '<span>這個模型沒有動作</span>';
    const tool = (t, on, text) => { const e = this.bar.querySelector(`[data-t="${t}"]`); e.classList.toggle('on', on); if (text) e.textContent = text; return e; };
    tool('bones', V.bones, `🦴 ${V.bones ? '隱藏' : '顯示'}骨骼`).hidden = !o.skeleton; tool('slow', V.rate < 1).hidden = !A.clips.length; tool('pause', V.paused, V.paused ? '▶ 繼續' : '⏸ 暫停').hidden = !A.clips.length;
    this.layout();
  }
  /* 量資料卡和按鈕列佔掉多少地方，模型擺在剩下的空間正中央 */
  layout() {
    const V = this.view; if (!this.on || !V?.current) return;
    this.root.style.setProperty('--bar', this.bar.offsetHeight + 'px');   // 展開的資料卡只到按鈕列上面
    const s = this.root.getBoundingClientRect(), c = this.info.getBoundingClientRect(), b = this.bar.getBoundingClientRect();
    const under = { l: 0, t: c.bottom - s.top, r: 0, b: s.bottom - b.top }, beside = { ...under, l: c.right - s.left, t: 0 };   // 擺在卡片下方或右邊，看哪邊能放得比較大
    V.inset = this.open && V.distance(V.size, beside, V.pitch) < V.distance(V.size, under, V.pitch) ? beside : under;
    V.frame(0);
  }
  click(e) {
    const el = e.target.closest('button'), V = this.view; if (!el || !V) return;
    if (el.dataset.step) { this.step(Number(el.dataset.step)); return; }
    if (el.dataset.anim) { this.go(el.dataset.anim, el.dataset.v); return; }
    if (!V.current) return;
    if (el.dataset.clip) V.play(el.dataset.clip);
    else if (el.dataset.t === 'bones') V.bones = !V.bones;
    else if (el.dataset.t === 'slow') V.rate = V.rate < 1 ? 1 : .25;
    else if (el.dataset.t === 'pause') V.paused = !V.paused;
    else if (el.dataset.t === 'more') this.open = !this.open;
    else if (el.dataset.t === 'copy') { this.copy(el); return; }
    this.panel();
  }
  pause() { if (this.view?.current) { this.view.paused = !this.view.paused; this.panel(); } }
  async copy(el) {
    const { b } = this.view.current, text = `${b.code} ${b.name}`;
    try { await navigator.clipboard.writeText(text); el.textContent = `✅ 已複製「${text}」`; } catch { el.textContent = text; }   // 不能用剪貼簿時直接顯示，讓人自己抄
  }
  drag() {
    const c = this.canvas; let last = null;
    c.addEventListener('pointerdown', e => { if (e.button > 0) return; last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); c.classList.add('drag'); });
    c.addEventListener('pointermove', e => { if (!last) return; this.view?.look((e.clientX - last[0]) * .008, (e.clientY - last[1]) * .008); last = [e.clientX, e.clientY]; });
    const end = () => { last = null; c.classList.remove('drag'); }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', () => this.view?.recentre());
    c.addEventListener('wheel', e => { e.preventDefault(); const V = this.view; if (V) V.zoom = Math.min(6, Math.max(.35, V.zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  }
}
