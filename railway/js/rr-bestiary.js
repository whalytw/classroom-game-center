/* 礦車競速 — 生物圖鑑（items.html 的「生物圖鑑」）
   把遊戲裡所有會動的動物集中起來看：外觀、動作、長度（公尺）、出現在哪裡、模型從哪裡來。
   形狀、材質、動作都直接用遊戲場景的那一份（SEA_LIFE、rr-sealife.js、rr-dinosaurs.js、skyBird、islandBeast、landAnimal…），改了遊戲，這裡就跟著變。
   植物岩石：rr-plants.js 的 PLANTS 全部都會出現（近看版、遠看版各一顆按鈕），編號照 PLANTS 的順序。
   新增生物：在 BEASTS 加一筆。code 是固定編號（不要重排、不要重複使用），name 不可以和別的重複。 */
import * as THREE from 'three';
import { VEHICLES } from './rr-scene.js?v=rr40';
import { createStandingDriver } from '../engine/drivers.js?v=23';
import { instanced } from './rr-rift-kit.js?v=rr40';
import { DOLPHIN_ID, TURTLE_ID, BOTTLENOSE_ID, SHARK_ID, CLOWNFISH_ID, CRAB_ID, makeDolphin, makeTurtle, makeBottlenose, makeShark, makeClownfish, makeCrab, dolphinPose, turtlePose, sharkPose, clownPose, crabPose } from './rr-sealife.js?v=rr40';
import { SEA_PACK_ID, PACK, packLook, FLOOR_KINDS, SEA_ANIMALS_ID } from './rr-reef.js?v=rr40';
import { SEA_LIFE, FISH_COLOURS, JELLY_COLOURS } from './rr-deepsea.js?v=rr40';
import { HERD_KINDS, PTERO_ID, BRONTO_ID, SAUROPOD_ID, TREX_ID, HERD_ID, makePterosaur, makeBrontosaurus, makeSauropod, makeTRex, herdLook, flockLook, pteroPose } from './rr-dinosaurs.js?v=rr40';
import { skyBird } from './rr-sky.js?v=rr40';
import { islandBeast, phoenixParts, SKY_BEASTS_ID } from './rr-sky-isles.js?v=rr40';
import { landBird } from './rr-landscape.js?v=rr40';
import { LAND_ANIMALS_ID, LAND_KINDS, landLook } from './rr-land-animals.js?v=rr40';
import { PLANTS, PLANTS_ID, plantLook, nearRange } from './rr-plants.js?v=rr40';
import { makeWhale } from './rr-whale.js?v=rr40';
import { makeDragon, DRAGON_ID } from './rr-dragon.js?v=rr40';
import { skeletonView } from './rr-skeleton.js?v=rr40';
import { emojiTexture } from './rr-items.js?v=rr40';

/* 場景：光線照遊戲裡的設定；floor 是地面格線的顏色 */
export const BEAST_SCENES = {
  earth: { icon: '🌍', name: '地表', colour: '#5fae4a', bg: '#9fcbe8', floor: '#4d7a4a', hemi: ['#e8f0e2', '#6c7652', 2.2], sun: ['#fff0cf', 3.1, -160, 240, 90], env: .55 },
  space: { icon: '🪐', name: '宇宙', colour: '#8a6bff', bg: '#0b0f2a', floor: '#3a3f7a', hemi: ['#9fb4ff', '#20203a', 1.4], sun: ['#ffffff', 1.5, 40, 90, 60], env: .4 },
  deepsea: { icon: '🐳', name: '深海', colour: '#2fa8d8', bg: '#0d5578', floor: '#4fa3c0', hemi: ['#cdf3ff', '#0d3346', 1.75], sun: ['#e0f8ff', 1.55, 30, 120, -20], env: .32 },
  candy: { icon: '🍭', name: '糖果王國', colour: '#ff7fb8', bg: '#ffe3ef', floor: '#e08ab5', hemi: ['#ffffff', '#ffd0e6', 2], sun: ['#fff4e8', 2, 60, 110, 70], env: .5 },
  dino: { icon: '🦖', name: '恐龍時代', colour: '#7fbf4a', bg: '#ecd6a4', floor: '#8a7a4a', hemi: ['#fff1d6', '#6a5a3a', 1.9], sun: ['#ffe2b0', 2.1, 70, 60, 110], env: .45 },
  sky: { icon: '🏰', name: '天空之城', colour: '#5fb0ff', bg: '#a9d2fb', floor: '#6d92c4', hemi: ['#ffffff', '#b8c8e0', 2.1], sun: ['#fff6e0', 2.3, -50, 110, 60], env: .6 },
  plants: { icon: '🌳', name: '植物岩石', colour: '#3fae6a', bg: '#b4d8ea', floor: '#5d8a58', hemi: ['#e8f0e2', '#6c7652', 2.2], sun: ['#fff0cf', 3.1, 160, 240, 190], env: .55 }
};

const MADE = '程式產生', KENNEY = 'Kenney「Cube Pets」（CC0）', MESHY = 'Meshy 模型', GRAB3D = 'Grab3D（CC0）', QUATERNIUS = 'Quaternius「Animated Fish Bundle」（CC0）', WHALE = 'RR_Blue-Whale';
const DRAGON_LOOPS = ['Idle', 'Walk', 'Charge', 'Fly', 'FlyFast', 'Glide', 'Dive', 'Hover', 'Sleep'], DRAGON_PACE = { Fly: 14, FlyFast: 30, Glide: 14, FlyFire: 14, Dive: 25, Walk: 5.6, Charge: 30 };   // 地面格線往後退的速度（公尺／秒）
const noise = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };   // 固定的亂數 -1～1
const flock = (n, dx, dy, dz) => Array.from({ length: n }, (_, i) => [i ? noise(i, 1) * dx : 0, i ? noise(i, 2) * dy : 0, i ? noise(i, 3) * dz : 0]);
const herd = (n, gap = 2.6) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = gap * Math.sqrt(i); return [Math.cos(a) * r, 0, Math.sin(a) * r * 1.2]; });   // 站在地上的一群：彼此不重疊
const bob = (up, rate, pitch, side = 0) => t => ({ y: up * Math.sin(t * rate), x: side * Math.sin(t * .5), pitch: pitch * Math.cos(t * rate) });

/* s：遊戲裡的縮放範圍；axis：長度量哪個方向（z 頭到尾、y 高度、max 最長邊）；pace：前進速度（公尺／秒，用地面格線往後退表示）
   parts(ctx)：[[形狀, 材質], …]；crowd：一群的排法；move(t)：遊戲裡身體的起伏；load：要先下載的模型 */
const land = (code, kind, name, where, axis) => { const K = LAND_KINDS[kind]; return { code, id: kind.toLowerCase(), scene: 'earth', name, what: K.name, s: [.9, 1.12], load: LAND_ANIMALS_ID, where: `${where}的軌道旁，${K.n[0]}～${K.n[1]} 隻一群`, axis, from: GRAB3D + '＋破損修復', action: K.up ? '站在路邊，身體左右輕晃（不會走路）' : '站在路邊，轉頭張望、低頭、甩尾巴（不會走路）', parts: c => [landLook(c.model(LAND_ANIMALS_ID), kind, c.own, c.clock)], crowd: herd(K.n[1], K.gap) }; };
const beast = (code, node, name, what, s, count) => ({ code, id: node.toLowerCase(), scene: 'sky', name, what, s, load: SKY_BEASTS_ID, from: GRAB3D + (node === 'Unicorn' ? '' : '＋破損修復'), where: `浮空島的軌道旁，3 公里路線約 ${count} 隻`, action: '站在原地呼吸、輕輕擺動（不會走路）', parts: c => islandBeast(c.model(SKY_BEASTS_ID), node, c.own, c.clock) });
/* 沒有骨架、腳步寫在頂點程式裡的恐龍：gait 是每一隻的腳步（圖鑑裡一直走） */
const dinoBeast = (code, kind, name, s, group, crowd) => ({ code, id: kind.toLowerCase(), scene: 'dino', name, what: HERD_KINDS[kind].name, s, load: HERD_ID, from: GRAB3D + '＋破損修復', where: `軌道旁的地上，${group}，走走停停；也會站在兩條軌道之間，車子從身邊擦過`, action: '邁步、尾巴和頭輕輕擺動', pace: HERD_KINDS[kind].pace * 1.4, crowd, stride: HERD_KINDS[kind], parts: c => herdLook(c.model(HERD_ID), kind, c.own, c.clock) });
/* 深海成群的魚（rr-reef.js）：大小、隻數、排開的範圍都和遊戲相同 */
const school = (code, id, kind, name, what, where, action, axis) => ({ code, id, scene: 'deepsea', name, what, s: PACK[kind].scale, axis, load: PACK[kind].from || SEA_PACK_ID, from: PACK[kind].from ? GRAB3D + '＋破損檢查' : QUATERNIUS, where, action, pace: PACK[kind].speed, fly: true, parts: c => [packLook(c.model(PACK[kind].from || SEA_PACK_ID), kind, c.own, c.clock)], crowd: flock(PACK[kind].group, ...PACK[kind].spread) });
/* 站在海床上的動物（rr-reef.js 的 FLOOR_KINDS） */
const seabed = (code, kind, name, what, s, where, action) => ({ code, id: kind.toLowerCase(), scene: 'deepsea', name, what, s, axis: 'max', load: SEA_ANIMALS_ID, from: GRAB3D + '＋破損檢查', where, action, parts: c => [packLook(c.model(SEA_ANIMALS_ID), kind, c.own, c.clock)] });
export const BEASTS = [
  land('地表-01', 'Sheep', '黑面綿羊', '丘陵、田園、鄉村、湖畔'),
  land('地表-02', 'Cow', '花斑乳牛', '田園、鄉村'),
  land('地表-03', 'RedDeer', '林間長角鹿', '森林'),
  land('地表-04', 'Camel', '沙漠單峰駝', '沙漠'),
  land('地表-05', 'Penguin', '雪地皇帝企鵝', '雪地', 'y'),
  { code: '地表-06', id: 'geese', scene: 'earth', name: '人字飛雁', what: '鳥', s: [1, 1], from: MADE, where: '天空，整張地圖 9 群、每群 9 隻，排成人字形繞圈飛', action: '拍翅膀', pace: 7, fly: true,
    parts: c => [landBird(c.own, c.clock)], crowd: Array.from({ length: 9 }, (_, i) => { const row = Math.floor((i + 1) / 2); return [(i % 2 * 2 - 1) * row * 2.2, i % 3 * .7, -row * 2.6]; }) },
  { code: '地表-07', id: 'eagle', scene: 'earth', name: '搶卡老鷹', what: '鳥（老鷹卡）', s: [1, 1], axis: 'max', from: '表情符號圖片 🦅（平面，不是立體模型）', where: '使用老鷹卡時，俯衝到對手車上叼走卡片', action: '拍翅膀（整張圖上下壓扁）', fly: true, custom: 'eagle' },
  { code: '深海-01', id: 'whale', scene: 'deepsea', name: '滄海藍鯨', what: '藍鯨', s: [1.25, 1.7], load: WHALE, from: MESHY + '＋自製骨架動作', where: '軌道旁繞圈游，3 公里路線約 5 隻；主題大事件時從頭頂游過並噴出氣泡', action: '游一段、滑一段', pace: 4.7, fly: true, custom: 'whale',
    clips: [['cruise', '巡游', '遊戲中'], ['Blow', '噴氣', '大事件'], ['TailSlap', '拍尾', '礦車競速沒用到'], ['Breach', '躍出', '礦車競速沒用到']] },
  { code: '深海-02', id: 'calf', scene: 'deepsea', name: '小小藍鯨', what: '小藍鯨', s: [.5, .68], load: WHALE, from: MESHY + '（和滄海藍鯨同一個模型）', where: '游在部分藍鯨媽媽的鰭旁邊', action: '尾巴擺得比媽媽快', pace: 4.7, fly: true, custom: 'whale', clips: [['Swim', '游泳', '遊戲中']] },
  { code: '深海-03', id: 'fish', scene: 'deepsea', name: '彩鱗小魚', what: '小魚', s: [.72, 2.42], from: MADE, where: '軌道旁成群繞圈，3 公里路線約 29 群、每群 22 條，共 7 組配色', action: '擺尾巴', pace: 3.6, fly: true,
    parts: c => [SEA_LIFE.fish(c.own, c.clock)], tints: FISH_COLOURS.flat(), crowd: flock(22, 4.5, 2.4, 6.5) },
  { code: '深海-04', id: 'dolphin', scene: 'deepsea', name: '伴游海豚', what: '海豚', s: [1.05, 2.1], load: DOLPHIN_ID, from: MESHY + '＋自製動作', where: '每台車右邊三隻，一段一段地來：忽快忽慢、換邊、從車子前面跳過去；鯊魚追車時會躲開。軌道附近也有兩大一小的海豚群，3 公里路線約 3 群', action: '擺尾、轉圈、轉頭點頭', pace: 8.5, fly: true, custom: 'actor', make: makeDolphin, loops: ['Swim', 'Glide'], mix: dolphinPose,
    clips: [['mix', '伴游', '遊戲中'], ['Swim', '擺尾游泳', '遊戲中'], ['Glide', '滑行', '遊戲中'], ['Spin', '轉圈', '遊戲中'], ['Greet', '點頭打招呼', '遊戲中']] },
  { code: '深海-05', id: 'turtle', scene: 'deepsea', name: '伴游海龜', what: '海龜', s: [2.6, 3.8], load: TURTLE_ID, from: MESHY + '＋自製動作', where: '每台車會遇到一兩次：牠在左前方慢慢游，車子追上去、超過牠；軌道附近也有自己慢慢游的，3 公里路線約 9 隻', action: '划鰭、滑行、轉頭看人', pace: 2.6, fly: true, custom: 'actor', make: makeTurtle, loops: ['Swim', 'Glide'], mix: turtlePose,
    clips: [['mix', '伴游', '遊戲中'], ['Swim', '划鰭游泳', '遊戲中'], ['Glide', '滑行', '遊戲中'], ['Look', '轉頭看人', '遊戲中']] },
  { code: '深海-06', id: 'jelly', scene: 'deepsea', name: '鈴鐺水母', what: '水母', s: [1.1, 3], axis: 'y', from: MADE, where: '軌道兩旁，3 公里路線約 110 隻，共 6 種顏色', action: '傘一張一縮、觸手飄動', fly: true,
    parts: c => [SEA_LIFE.jellyBell(c.own, c.clock), SEA_LIFE.jellyTentacles(c.own, c.clock)], tints: JELLY_COLOURS, crowd: flock(6, 9, 5, 9) },
  { code: '深海-07', id: 'greatwhite', scene: 'deepsea', name: '巡海大白鯊', what: '大白鯊', s: [1.7, 3.3], load: SHARK_ID, from: GRAB3D + '＋自製骨架（含下顎）與動作', where: '離開沉船後從後面追每一台礦車，撲咬兩次（最大的那一隻）；軌道附近也有獨自繞大圈的，3 公里路線約 3 隻', action: '巡游、滑行、短衝刺、張嘴追趕、撲咬', pace: { mix: 6.5, Swim: 6.5, Glide: 6.5, Rush: 12, Chase: 12, Snap: 12 }, fly: true, custom: 'actor', make: makeShark, loops: ['Swim', 'Glide', 'Rush', 'Chase'], mix: sharkPose,
    clips: [['mix', '巡海', '遊戲中'], ['Swim', '巡游', '遊戲中'], ['Glide', '滑行', '遊戲中'], ['Rush', '衝刺', '遊戲中'], ['Chase', '張嘴追趕', '遊戲中'], ['Snap', '撲咬', '遊戲中']] },
  { code: '深海-08', id: 'bottlenose', scene: 'deepsea', name: '銀灰瓶鼻海豚', what: '瓶鼻海豚', s: [1.05, 2.1], load: BOTTLENOSE_ID, from: GRAB3D + '＋自製骨架動作', where: '軌道附近兩大一小的海豚群，和伴游海豚那一種輪流出現，3 公里路線約 3 群', action: '擺尾、轉圈、轉頭點頭', pace: 8.5, fly: true, custom: 'actor', make: makeBottlenose, loops: ['Swim', 'Glide'], mix: dolphinPose,
    clips: [['mix', '同游', '遊戲中'], ['Swim', '擺尾游泳', '遊戲中'], ['Glide', '滑行', '遊戲中'], ['Spin', '轉圈', '遊戲中'], ['Greet', '點頭打招呼', '遊戲中']] },
  { code: '深海-09', id: 'clownfish', scene: 'deepsea', name: '三口之家小丑魚', what: '小丑魚', s: [9.8, 19], load: CLOWNFISH_ID, from: GRAB3D + '＋自製骨架動作', where: '緊鄰軌道的小圈子，三隻一家，3 公里路線約 9 家', action: '搖擺游泳、扭身、停著划鰭', pace: 1.1, fly: true, custom: 'actor', make: makeClownfish, loops: ['Swim', 'Hover'], mix: clownPose,
    clips: [['mix', '一家同游', '遊戲中'], ['Swim', '搖擺游泳', '遊戲中'], ['Hover', '原地划鰭', '遊戲中'], ['Dart', '快速扭身', '遊戲中']] },
  { code: '深海-10', id: 'crab', scene: 'deepsea', name: '守寶紅石蟹', what: '螃蟹', s: [5.5, 15], axis: 'max', load: CRAB_ID, from: GRAB3D + '＋自製骨架動作', where: '沉船外的寶箱旁邊，和沉船前後的海床上，一條路線約 14 隻', action: '橫著走、待著、舉起兩隻螯', custom: 'actor', make: makeCrab, loops: ['Idle', 'Walk'], mix: t => crabPose(t).clips,
    clips: [['mix', '守寶', '遊戲中'], ['Walk', '橫著走', '遊戲中'], ['Idle', '待著', '遊戲中'], ['Wave', '舉螯', '遊戲中']] },
  school('深海-11', 'salmon', 'Salmon', '紅背鮭魚群', '鮭魚', '軌道旁成群繞圈，每群 16 條，3 公里路線約 9 群', '擺尾巴'),
  school('深海-12', 'bluetang', 'BlueTang', '寶藍倒吊群', '藍倒吊', '軌道旁成群繞圈，每群 18 條，3 公里路線約 9 群', '擺尾巴'),
  school('深海-13', 'clownschool', 'Clown', '橘白小丑魚群', '小丑魚（方塊風格）', '軌道旁成群繞圈，每群 14 條，3 公里路線約 7 群', '擺尾巴'),
  school('深海-14', 'manta', 'Manta', '飛毯魟魚', '鬼蝠魟', '軌道上方和兩旁，兩隻一起滑過，3 公里路線約 6 組', '兩片胸鰭像翅膀一樣上下拍'),
  school('深海-15', 'farshark', 'Shark', '遠方鯊影', '鯊魚', '離軌道 45 公尺以上的遠處，每群 4 隻，3 公里路線約 3 群', '擺尾巴'),
  /* 深海-16（遠方海豚隊）已由 深海-18 虎鯨取代，編號不再使用 */
  school('深海-17', 'farwhale', 'Humpback', '遠方座頭鯨', '座頭鯨', '離軌道 70 公尺以上的高處，兩隻一起，3 公里路線約 2～3 組', '尾鰭緩緩上下擺'),
  school('深海-18', 'orca', 'Orca', '黑白虎鯨隊', '虎鯨', '離軌道 38 公尺以上的遠處，每群 5 隻，3 公里路線約 4 群', '尾鰭上下擺'),
  school('深海-19', 'bigjelly', 'Jellyfish', '紅傘大水母', '水母', '軌道兩旁，單獨一隻慢慢漂，3 公里路線約 6 隻', '傘一張一縮、觸手飄動', 'y'),
  seabed('深海-20', 'Lobster', '藍甲龍蝦', '龍蝦', [5, 9], '沉船外的寶箱旁邊，和沉船前後的海床上', '舉螯、拍尾巴（不會走路）'),
  seabed('深海-21', 'Octopus', '寶船紅章魚', '章魚', [6, 11], '沉船外的寶箱旁邊，和沉船前後的海床上', '腕足起伏、身體呼吸（不會走路）'),
  { code: '恐龍-01', id: 'sauropod', scene: 'dino', name: '漫步長頸龍', what: '長頸龍', s: [.9, 2.42], load: SAUROPOD_ID, from: MESHY + '＋自製動作', where: '軌道旁的地上，兩隻一組（一大一小）走走停停；也會站在兩條軌道之間，3 公里路線約 17 隻', action: '走一段、停下來低頭吃草', pace: { Walk: 2 }, custom: 'actor', make: makeSauropod, loops: ['Idle', 'Walk'],
    clips: [['Walk', '慢步走', '遊戲中'], ['Graze', '低頭吃草', '遊戲中'], ['Idle', '站立張望', '遊戲中']] },
  { code: '恐龍-02', id: 'giant', scene: 'dino', name: '擎天雷龍', what: '雷龍（巨型標誌物）', s: [1.6, 2.2], load: BRONTO_ID, from: MESHY + '＋自製動作', where: '站在軌道旁的巨型標誌物，脖子跨在軌道上方，車子從牠脖子底下鑽過去；車子靠近時先仰頭長鳴，再低頭看', action: '仰頭長鳴、低頭探看', pace: { Walk: 8 }, custom: 'actor', make: makeBrontosaurus, loops: ['Idle', 'Walk'],
    clips: [['Idle', '站立張望', '遊戲中'], ['Call', '仰頭長鳴', '遊戲中'], ['LookDown', '低頭探看', '遊戲中'], ['Walk', '慢步走', '礦車競速沒用到']] },
  { code: '恐龍-03', id: 'pterosaur', scene: 'dino', name: '盤旋翼龍', what: '翼龍', s: [1.4, 2.2], load: HERD_ID, from: MESHY + '（伴飛翼龍的減面版）', where: '高空盤旋，3 公里路線約 5 群、每群 6 隻', action: '拍翅膀', pace: 8, fly: true, parts: c => flockLook(c.model(HERD_ID), c.own, c.clock), tints: ['#ffffff', '#ffe2c8', '#e0ecf0', '#ffd0b8'], crowd: flock(6, 14, 4, 14) },
  { code: '恐龍-04', id: 'pteroescort', scene: 'dino', name: '伴飛翼龍', what: '翼龍', s: [1.55, 1.75], load: PTERO_ID, from: MESHY + '＋自製下顎骨骼與動作', where: '每台車左右各一隻，一段一段地來：忽快忽慢、換邊、從車頂飛過去，霸王龍追車時會躲開；大約每 7 秒就有一隻張嘴叫三聲', action: '拍翅、滑翔、邊飛邊叫', pace: 16, fly: true, custom: 'actor', make: makePterosaur, loops: ['Fly', 'Glide'], mix: u => pteroPose(u).list,
    clips: [['mix', '伴飛', '遊戲中'], ['Fly', '拍翅飛翔', '遊戲中'], ['Glide', '滑翔', '遊戲中'], ['FlyCall', '邊飛邊叫', '遊戲中']] },
  { code: '恐龍-05', id: 'trex', scene: 'dino', name: '霸主暴龍', what: '暴龍', s: [1.63, 2.6], load: TREX_ID, from: GRAB3D + '＋破損修復、自製下顎骨骼與動作', where: '軌道旁的地上單獨行動，或站在兩條軌道之間，3 公里路線約 7 隻；走到三成多時，會有一隻最大的從樹林衝出來追車', action: '走一段、停下來吼一聲；追車時張嘴狂奔、撲上來咬', pace: { TRex_Walk: 4.7, TRex_Run: 17, TRex_Chase: 21, TRex_Snap: 21 }, custom: 'actor', make: makeTRex, loops: ['TRex_Idle', 'TRex_Walk', 'TRex_Run', 'TRex_Chase', 'TRex_Snap'],
    clips: [['TRex_Walk', '走路', '遊戲中'], ['TRex_Chase', '張嘴狂奔', '追車'], ['TRex_Snap', '撲咬', '追車'], ['TRex_Attack', '大吼', '遊戲中'], ['TRex_Idle', '待機', '遊戲中'], ['TRex_Run', '奔跑', '礦車競速沒用到'], ['TRex_Death', '倒下', '礦車競速沒用到']] },
  dinoBeast('恐龍-06', 'Triceratops', '紅盾三角龍', [1.55, 2.48], '4 隻一群', [[0, 0, 0], [16, 0, -11], [-15, 0, -19], [4, 0, -36]]),
  dinoBeast('恐龍-07', 'Stegosaurus', '骨板劍龍', [1.55, 2.48], '3 隻一群', [[0, 0, 0], [17, 0, -17], [-15, 0, -25]]),
  dinoBeast('恐龍-08', 'Spinosaurus', '烈帆棘龍', [1.45, 2.2], '2 隻一組', [[0, 0, 0], [23, 0, -23]]),
  dinoBeast('恐龍-09', 'Velociraptor', '羽衣迅猛龍', [2.5, 3.85], '7 隻一群', [[0, 0, 0], [11, 0, -5], [-11, 0, -11], [5, 0, -22], [-8, 0, -30], [16, 0, -25], [1, 0, -41]]),
  beast('天空-01', 'Unicorn', '雲島獨角獸', '獨角獸', [1.5, 1.9], 14),
  beast('天空-02', 'Stag', '雲島神鹿', '鹿', [1.6, 2], 10),
  beast('天空-03', 'Kitsune', '九尾靈狐', '狐狸', [1.8, 2.3], 10),
  beast('天空-04', 'Griffin', '雲島獅鷲', '獅鷲', [1.7, 2.1], 7),
  { code: '天空-05', id: 'phoenix', scene: 'sky', name: '烈焰鳳凰', what: '鳳凰', s: [4.2, 4.2], load: SKY_BEASTS_ID, from: GRAB3D + '＋破損修復', where: '浮空島上空盤旋，共 3 隻', action: '拍翅膀', pace: 16, fly: true, parts: c => phoenixParts(c.model(SKY_BEASTS_ID), c.own, c.clock) },
  { code: '天空-06', id: 'whitebird', scene: 'sky', name: '雲端白鳥', what: '鳥', s: [.9, 1.4], from: MADE, where: '軌道旁盤旋，3 公里路線約 9 群、每群 9 隻', action: '拍翅膀', pace: 8, fly: true, parts: c => [skyBird(c.own, c.clock)], crowd: flock(9, 6, 2, 6) },
  { code: '天空-07', id: 'birdescort', scene: 'sky', name: '伴飛白鳥', what: '鳥', s: [1.4, 1.6], from: MADE + '（和雲端白鳥同一個模型）', where: '每台車左右各一隻，一段一段地來：忽快忽慢、換邊，魔龍來襲時會躲開', action: '拍翅膀、上下起伏', pace: 16, fly: true, move: bob(1.4, 1.1, .12, 1.2), parts: c => [skyBird(c.own, c.clock)] },
  { code: '天空-08', id: 'dragon', scene: 'sky', name: '獄炎魔龍', what: '巨龍（守關大魔王）', s: [1.5, 1.5], load: DRAGON_ID, from: MESHY + '＋自製下顎骨骼與動作', where: '剛進異次元時從遠處橫越畫面；開上浮空島後從礦車後方俯衝下來噴火，燒焦軌道旁的草地，再往旁邊飛走', action: '拍翅、俯衝、張嘴噴火', pace: DRAGON_PACE, custom: 'dragon',
    clips: [['Fly', '拍翅飛翔', '遊戲中'], ['FlyFast', '高速飛行', '遊戲中'], ['FlyFire', '空中噴火', '遊戲中'], ['Idle', '待機', '礦車競速沒用到'], ['Walk', '行走', '礦車競速沒用到'], ['Charge', '狂奔衝撞', '礦車競速沒用到'], ['Roar', '咆哮', '礦車競速沒用到'], ['FireBreath', '噴火', '礦車競速沒用到'], ['FireSweep', '烈焰橫掃', '礦車競速沒用到'], ['Bite', '咬擊', '礦車競速沒用到'], ['ClawSwipe', '揮爪', '礦車競速沒用到'], ['TailSwipe', '甩尾', '礦車競速沒用到'], ['WingGust', '振翅風壓', '礦車競速沒用到'], ['RearSlam', '高舉重踏', '礦車競速沒用到'], ['Enrage', '狂怒', '礦車競速沒用到'], ['Stagger', '受傷踉蹌', '礦車競速沒用到'], ['TakeOff', '起飛', '礦車競速沒用到'], ['Glide', '滑翔', '礦車競速沒用到'], ['Dive', '俯衝', '礦車競速沒用到'], ['Hover', '空中懸停', '礦車競速沒用到'], ['Land', '降落', '礦車競速沒用到'], ['Sleep', '沉睡', '礦車競速沒用到'], ['Death', '倒下', '礦車競速沒用到']] }
];
/* 還沒有生物的場景：說明目前有什麼 */
export const NO_BEASTS = {
  space: '宇宙目前沒有生物，只有太空站、太空船、戰艦、探測器和彗星。', candy: '糖果王國目前沒有生物，只有糖果、甜點和蛋糕城堡。'
};
const DRIVER_CLIPS = { idle: '待機', walk: '走路', run: '跑步', eat: '吃東西', dance: '跳舞', 'gesture-positive': '點頭', 'gesture-negative': '搖頭' };

/* 後來加入的路邊動物：地表-08～31 是動物駕駛，所以從 32 開始 */
const LAND_MORE = [
  land('地表-32', 'Horse', '棗紅駿馬', '田園、鄉村'),
  land('地表-33', 'Pig', '粉紅小豬', '田園、鄉村'),
  land('地表-34', 'Donkey', '灰毛驢', '田園、鄉村'),
  land('地表-35', 'Chicken', '紅羽母雞', '田園、鄉村', 'y'),
  land('地表-36', 'Deer', '白尾鹿', '森林、丘陵、湖畔'),
  land('地表-37', 'Bear', '森林棕熊', '森林'),
  land('地表-38', 'Fox', '赤狐', '森林、丘陵'),
  land('地表-39', 'Moose', '大角駝鹿', '森林'),
  land('地表-40', 'Wolf', '灰狼群', '森林'),
  land('地表-41', 'Duck', '綠頭鴨', '湖畔'),
  land('地表-42', 'Swan', '白天鵝', '湖畔'),
  land('地表-43', 'Capybara', '悠哉水豚', '湖畔'),
  land('地表-44', 'Reindeer', '雪地馴鹿', '雪地'),
  land('地表-45', 'PolarBear', '北極熊', '雪地'),
  land('地表-46', 'Seal', '斑點海豹', '雪地'),
  land('地表-47', 'ArcticWolf', '白毛北極狼', '雪地')
];

/* 展開成完整清單（動物駕駛從模型清單讀，固定照清單順序編號） */
export function beastList(manifest) {
  const out = BEASTS.map(b => ({ ...b }));
  (manifest.drivers || []).forEach((id, i) => {
    const m = manifest.models[id], d = m.dimensions, k = Math.min(1.3 / d[0], 1.86 / d[2]);   // 和 engine/drivers.js 站上車的縮放一樣
    out.push({ code: '地表-' + String(i + 8).padStart(2, '0'), id: 'pet-' + id.split('_')[2].toLowerCase(), scene: 'earth', name: m.name, what: '動物駕駛', s: [1, 1], from: KENNEY, where: '站在礦車上，學生自己選（五個異次元也會跟著進去）；頒獎台也有', action: '站著不動（下面是模型內建、遊戲沒用到的動作）',
      custom: 'driver', asset: id, preview: m.preview, size: d.map(v => v * k), clips: [['static', '站姿', '遊戲中'], ...(m.animations || []).filter(a => DRIVER_CLIPS[a]).map(a => [a, DRIVER_CLIPS[a], '遊戲沒用到'])] });
  });
  const last = out.length ? Math.max(...out.filter(b => b.custom === 'driver').map(b => +b.code.slice(3))) : 0;
  if (last >= 32) console.warn('動物駕駛的編號和路邊動物重疊了');
  const flora = Object.entries(PLANTS).map(([kind, K], i) => ({ code: '植物-' + String(i + 1).padStart(2, '0'), id: 'plant-' + kind.toLowerCase(), scene: 'plants', name: K.name, what: /石|礦|山|水晶|貝殼/.test(K.name) ? '岩石、地景' : /珊瑚/.test(K.name) ? '珊瑚' : '植物', s: [1, 1], axis: 'max', load: K.pack || PLANTS_ID, kind,
    from: GRAB3D + '＋破損修復', where: K.where + '；遊戲裡每一個大小略有不同', action: K.sway ? '隨風（水流）搖擺' : '不會動', custom: 'plant' }));
  return out.concat(LAND_MORE.map(b => ({ ...b })), flora);
}
const beastLength = b => { const [x, y, z] = b.size || [0, 0, 0]; return b.axis === 'max' ? Math.max(x, y, z) : b.axis === 'y' ? y : z; };   // 縮放 1 時的長度
export const beastRange = b => b.s.map(k => k * beastLength(b));
export const metres = v => v < 10 ? v.toFixed(1) : String(Math.round(v));

const _box = new THREE.Box3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Bestiary {
  constructor(raceScene) {
    this.S = raceScene; this.list = beastList(raceScene.manifest);
    this.scene = new THREE.Scene(); this.scene.environment = raceScene.scene.environment;
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); this.scene.add(this.hemi, this.sun);
    this.camera = new THREE.PerspectiveCamera(34, 1, .05, 2000);
    this.clock = { value: 0 }; this.time = 0; this.rate = 1; this.paused = false;
    this.built = new Map(); this.current = null; this.many = false; this.showCart = true; this.showBones = false; this.inset = { l: 0, t: 0, r: 0, b: 0 }; this.clip = null; this.clipAt = 0;
    this.grid = null; this.epoch = 0;
    const own = o => o;   // 圖鑑開著就一直留著，不必登記釋放
    this.ctx = { own, clock: this.clock, model: id => raceScene.store.cache.get(id) };
    this.cart = raceScene.store.get(VEHICLES[1]).root.clone(true); this.cart.updateMatrixWorld(true);
    const box = _box.setFromObject(this.cart), size = box.getSize(new THREE.Vector3());
    this.cartSize = size; this.cartLow = box.min.y; this.scene.add(this.cart);
    this.recentre();
  }
  recentre() { this.yaw = .85; this.pitch = .2; this.zoom = 1; }
  look(dx, dy) { this.yaw -= dx; this.pitch = THREE.MathUtils.clamp(this.pitch + dy, -1.2, 1.45); }

  /* 建立一隻（第一次看時才做），並量出長寬高 */
  async build(b) {
    if (this.built.has(b.id)) return this.built.get(b.id);
    const job = (async () => {
      if (b.load && !this.ctx.model(b.load)) await this.S.store.load([b.load]);
      if (b.custom === 'driver') await this.S.store.load([b.asset]);
      const o = b.custom ? this[b.custom](b) : this.plain(b);
      o.root.visible = false; this.scene.add(o.root);
      o.skeleton = skeletonView(THREE, o.root); if (o.skeleton) this.scene.add(o.skeleton.group);   // 有綁骨的才有
      // 動作從哪裡來：模型檔裡的骨架動作／模型檔裡的分塊動作／遊戲程式
      if (o.faces) { b.size = o.size; o.triangles = o.faces[0]; o.note = o.faces[1] ? `（近看版；遠看版 ${o.faces[1]} 個）` : ''; o.motion = b.action === '不會動' ? '靜態模型（沒有綁骨）' : '程式碼控制（沒有綁骨）'; return o; }
      o.motion = o.skeleton ? `模型檔內的骨架動作（${o.skeleton.count} 根骨頭）` : b.custom === 'driver' ? '模型檔內建（身體、腳等分塊轉動，沒有綁骨）' : '程式碼控制（沒有綁骨）';
      b.size ??= o.size; o.triangles = 0;
      o.root.traverse(n => { if (n.isMesh) o.triangles += (n.geometry.index?.count ?? n.geometry.attributes.position.count) / 3; });
      if (b.custom === 'driver') { o.triangles = 0; o.root.getObjectByName('AnimalDriver').traverse(n => { if (n.isMesh) o.triangles += (n.geometry.index?.count ?? n.geometry.attributes.position.count) / 3; }); }
      return o;
    })();
    this.built.set(b.id, job);
    job.catch(() => this.built.delete(b.id));
    return job;
  }
  plain(b) {
    const root = new THREE.Group(), n = b.crowd?.length || 1, tints = b.tints || ['#ffffff'], k = (b.s[0] + b.s[1]) / 2, parts = b.parts(this.ctx);
    const box = new THREE.Box3(); for (const [g] of parts) { g.computeBoundingBox(); box.union(g.boundingBox); }
    // 一群：遊戲裡大小不一、顏色混著出現
    const place = Array.from({ length: n }, (_, i) => { const [x, y, z] = b.crowd?.[i] || [0, 0, 0]; return { x, y, z, s: i ? THREE.MathUtils.lerp(b.s[0], b.s[1], .5 + .5 * noise(i, 5)) : k, colour: tints[i % tints.length] }; });
    let gait = null;
    if (b.stride) { gait = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); for (const p of parts) { const g = p[0].clone(); g.setAttribute('gait', gait); p[0] = g; } }
    const meshes = parts.map(([g, m]) => instanced(root, g, m, place, b.id, false));
    const all = new THREE.Box3(); for (const p of place) { const one = scaled(box, p.s); one.translate(_v.set(p.x, p.y, p.z)); all.union(one); }
    return { root, size: box.getSize(new THREE.Vector3()).toArray(), box: scaled(box, k), all, many: v => { for (const m of meshes) m.count = v ? n : 1; },
      update: t => { if (gait) { place.forEach((p, i) => gait.setXY(i, t * b.pace / (k * b.stride.step * .7) + i * 1.3, 1)); gait.needsUpdate = true; } } };
  }
  whale(b) {
    const w = makeWhale(this.ctx.model(WHALE), this.ctx.own), k = (b.s[0] + b.s[1]) / 2, box = new THREE.Box3();
    w.pose([['Idle', 0, 1]]); w.root.updateMatrixWorld(true);
    w.root.traverse(n => { if (n.isSkinnedMesh) { const P = n.geometry.attributes.position; for (let i = 0; i < P.count; i++) box.expandByPoint(n.getVertexPosition(i, _v).applyMatrix4(n.matrixWorld)); } });
    const root = new THREE.Group(); root.add(w.root); w.root.scale.setScalar(k);
    return { root, size: box.getSize(new THREE.Vector3()).toArray(), box: scaled(box, k), many: () => {}, update: (t, clip, at) => {
      if (clip === 'Swim') w.pose([['Swim', t * 1.5, 1]]);
      else if (!clip || clip === 'cruise') { const glide = .5 + .5 * Math.sin(t * .21); w.pose([['Swim', t * .8, 1 - glide * .6], ['Idle', t * .8, glide * .6]]); }
      else { const u = (t - at) % 6, on = THREE.MathUtils.smoothstep(u, 0, .4) * (1 - THREE.MathUtils.smoothstep(u, 4.4, 5)); w.pose([['Swim', t * .8, 1 - on], [clip, u, on, false]]); }   // 每 6 秒做一次
    } };
  }
  /* 魔龍：循環動作一直播；一次性的動作做完停一下再重來 */
  dragon(b) {
    const w = makeDragon(this.ctx.model(DRAGON_ID), this.ctx.own), k = b.s[0], boxOf = (clip, at) => { const box = new THREE.Box3(); w.pose([[clip, at, 1]]); w.root.updateMatrixWorld(true); w.root.traverse(n => { if (n.isSkinnedMesh) { n.skeleton.update(); const P = n.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) box.expandByPoint(n.getVertexPosition(i, _v).applyMatrix4(n.matrixWorld)); } }); return box; };
    const still = boxOf('Idle', 0), all = still.clone().union(boxOf('Roar', 2)).union(boxOf('Fly', .1)).union(boxOf('Fly', .6)), root = new THREE.Group(); all.min.y = 0; root.add(w.root); w.root.scale.setScalar(k);
    const long = Object.fromEntries(this.ctx.model(DRAGON_ID).animations.map(a => [a.name, a.duration]));
    return { root, size: still.getSize(new THREE.Vector3()).toArray(), box: scaled(all, k), many: () => {}, update: (t, clip, at) => {
      clip ||= 'Fly'; const u = Math.max(0, t - at); w.pose([DRAGON_LOOPS.includes(clip) ? [clip, u, 1] : [clip, u % (long[clip] + (clip === 'Death' ? 2 : .7)), 1, false]]);
    } };
  }
  /* 其他有骨架的動物：做法和魔龍一樣，b.make 是遊戲裡建立牠的函式，b.loops 是循環動作 */
  actor(b) {
    const model = this.ctx.model(b.load), w = b.make(model, this.ctx.own), k = (b.s[0] + b.s[1]) / 2, first = b.loops[0], long = Object.fromEntries(model.animations.map(a => [a.name, a.duration]));
    const boxOf = (clip, at) => { const box = new THREE.Box3(); w.pose([[clip, at, 1, false]]); w.root.updateMatrixWorld(true); w.root.traverse(n => { if (n.isSkinnedMesh) { n.skeleton.update(); const P = n.geometry.attributes.position; for (let i = 0; i < P.count; i += 2) box.expandByPoint(n.getVertexPosition(i, _v).applyMatrix4(n.matrixWorld)); } }); return box; };
    const still = boxOf(first, 0), all = still.clone(); for (const [name] of b.clips) if (long[name]) for (const u of [.25, .5, .75]) all.union(boxOf(name, long[name] * u));
    if (!b.fly) all.min.y = 0; const root = new THREE.Group(); root.add(w.root); w.root.scale.setScalar(k);
    return { root, size: still.getSize(new THREE.Vector3()).toArray(), box: scaled(all, k), many: () => {}, update: (t, clip, at) => {
      clip ||= b.clips[0][0]; const u = Math.max(0, t - at);
      if (clip === 'mix') w.pose(b.mix(u)); else w.pose([b.loops.includes(clip) ? [clip, u, 1] : [clip, u % (long[clip] + (clip === 'TRex_Death' || clip === 'LookDown' ? 1.6 : .5)), 1, false]]);
    } };
  }
  /* 植物岩石：近看版和遠看版（遊戲裡依距離自動換） */
  plant(b) {
    const model = this.ctx.model(b.load), root = new THREE.Group(), looks = [false, true].map(far => plantLook(model, b.kind, this.ctx.own, this.clock, far)).filter(Boolean), meshes = looks.map(l => root.add(new THREE.Mesh(...l)).children.at(-1));
    const g = looks[0][0]; g.computeBoundingBox(); const faces = looks.map(([x]) => x.index.count / 3), stand = PLANTS[b.kind].stand;
    const at = b.load === PLANTS_ID ? `離鏡頭 ${nearRange(b.kind)} 公尺以內` : '靠近鏡頭時';
    if (meshes[1]) b.clips = [['near', '近看版', at], ['far', '遠看版', '離鏡頭遠時']]; else b.where += stand ? '；遠處改用程式產生的簡單造型' : '';
    return { root, size: g.boundingBox.getSize(new THREE.Vector3()).toArray(), box: g.boundingBox.clone(), faces, many: () => {}, update: (t, clip) => meshes.forEach((m, i) => { m.visible = (clip === 'far') === (i === 1); }) };
  }
  eagle(b) {
    const root = new THREE.Group(), sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture('🦅'), transparent: true })), h = 3.25; root.add(sprite);
    return { root, size: [6.5, 6.5, .1], box: new THREE.Box3(new THREE.Vector3(-h, -h, -h), new THREE.Vector3(h, h, h)), many: () => {}, update: t => sprite.scale.set(6.5, 6.5 * (.78 + .22 * Math.sin(t * 22)), 1) };
  }
  driver(b) {
    const root = new THREE.Group(), asset = this.S.store.get(b.asset), still = asset.animations.find(c => c.name === 'static');
    const holder = createStandingDriver(asset.root, VEHICLES[1], { id: b.asset, staticClip: still }), model = holder.children[0], mixer = new THREE.AnimationMixer(model); root.add(holder);
    const { min, max } = holder.userData.driver.bounds, box = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)); let now = null, action = null;
    return { root, size: box.getSize(new THREE.Vector3()).toArray(), box, rides: true, many: () => {}, update: (t, clip, at) => {
      clip ||= 'static';
      if (clip !== now) { mixer.stopAllAction(); action = mixer.clipAction(asset.animations.find(c => c.name === clip)); action.play(); now = clip; }
      action.time = clip === 'static' ? 0 : (t - at) % action.getClip().duration; mixer.update(0);
    } };
  }

  light(id) {
    const c = BEAST_SCENES[id]; this.scene.background = new THREE.Color(c.bg); this.scene.environmentIntensity = c.env;
    this.hemi.color.set(c.hemi[0]); this.hemi.groundColor.set(c.hemi[1]); this.hemi.intensity = c.hemi[2];
    this.sun.color.set(c.sun[0]); this.sun.intensity = c.sun[1]; this.sun.position.set(...c.sun.slice(2));
  }
  /* 換一隻來看；回傳 false = 載入途中又換了別隻 */
  async show(b) {
    const epoch = ++this.epoch, o = await this.build(b);
    if (epoch !== this.epoch) return false;
    if (this.current) { this.current.o.root.visible = false; this.current.o.skeleton?.show(false); }
    this.current = { b, o }; this.clip = b.clips?.[0][0] || null; this.clipAt = this.time; this.many = false; this.recentre(); this.floor();
    return true;
  }
  play(clip) { this.clip = clip; this.clipAt = this.time; }
  floor() {
    const { b, o } = this.current, L = Math.max(...(this.many && o.all || o.box).getSize(_v).toArray());
    this.step = L < 12 ? 1 : L < 45 ? 5 : 10;
    this.grid?.geometry.dispose(); this.grid?.removeFromParent();
    const c = new THREE.Color(BEAST_SCENES[b.scene].floor);
    this.grid = new THREE.GridHelper(this.step * 40, 40, c, c); this.grid.material.transparent = true; this.grid.material.opacity = .55; this.scene.add(this.grid);
  }

  /* 大小 size 的東西要完整放進扣掉 inset 的空間，鏡頭要多遠（當成直立圓柱算，左右轉方向時遠近不會跳動） */
  distance(size, inset, pitch) {
    const W = this.S.canvas.clientWidth, H = this.S.canvas.clientHeight, half = Math.tan(this.camera.fov * Math.PI / 360), round = Math.hypot(size.x, size.z) / 2, tilt = Math.abs(pitch);
    const across = half * Math.max(W * .3, W - inset.l - inset.r) / H, up = half * Math.max(H * .3, H - inset.t - inset.b) / H;
    return 1.06 * Math.max(round * Math.hypot(1, 1 / across), (size.y / 2 * Math.cos(tilt) + round * Math.sin(tilt)) / up + round * Math.cos(tilt) * .6);
  }
  /* 擺好一隻、鏡頭對準它，畫到目前的畫布區域 */
  pose(b, o, t, clip, at, thumb) {
    this.clock.value = t; o.update(t, clip, at); o.root.visible = true;
    const mv = !thumb && b.move ? b.move(t) : {}, box = (!thumb && this.many && o.all || o.box).clone(), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    o.root.position.set(mv.x || 0, mv.y || 0, 0); o.root.quaternion.setFromEuler(_e.set(-(mv.pitch || 0), 0, 0));
    if (o.rides && !thumb && this.showCart) { box.union(_box.set(_v.set(-this.cartSize.x / 2, this.cartLow, -this.cartSize.z / 2), new THREE.Vector3(this.cartSize.x / 2, this.cartLow + this.cartSize.y, this.cartSize.z / 2))); box.getSize(size); box.getCenter(centre); }   // 站在車上：連車一起入鏡
    const cart = !thumb && this.showCart || o.rides, low = o.rides ? this.cartLow : box.min.y - (b.fly ? Math.max(1.5, size.y * .5) : 0);
    this.cart.visible = !!cart && (!thumb && this.showCart || !!thumb);
    this.cart.position.set(o.rides ? 0 : box.min.x - this.cartSize.x / 2 - Math.max(1, size.x * .15), o.rides ? 0 : low - this.cartLow, 0);
    if (this.grid) { this.grid.visible = !thumb; this.grid.position.set(0, low, -((t * ((typeof b.pace === 'object' ? b.pace[this.clip] : b.pace) || 0)) % this.step)); }
    const r = size.length() / 2 * (o.rides && thumb ? 1.35 : 1);
    if (!thumb && !o.rides) { size.y += box.min.y - low; centre.y -= (box.min.y - low) / 2; }   // 地板和礦車也要入鏡
    if (!thumb) this.frameSize = size;
    const cam = this.camera, { l, t: top, r: right, b: bottom } = this.inset, W = this.S.canvas.clientWidth, H = this.S.canvas.clientHeight, yaw = thumb ? .85 : this.yaw, pitch = thumb ? (b.fly && size.x > size.z ? .5 : .2) : this.pitch;
    const d = thumb ? r / (Math.tan(cam.fov * Math.PI / 360) * Math.min(1, cam.aspect)) * .92 : this.distance(size, this.inset, pitch) / this.zoom;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(centre);
    cam.lookAt(centre); cam.near = Math.max(.02, d / 200); cam.far = d * 30 + 400;
    if (thumb) cam.clearViewOffset(); else cam.setViewOffset(W, H, (right - l) / 2, (bottom - top) / 2, W, H);   // 移到資料卡和按鈕沒有蓋住的地方正中央
    cam.updateProjectionMatrix();
  }
  frame(dt) {
    if (!this.current) return;
    if (!this.paused) this.time += dt * this.rate;
    const { S } = this, { b, o } = this.current, r = S.renderer, w = S.canvas.clientWidth, h = S.canvas.clientHeight;
    this.light(b.scene); o.many(this.many); this.camera.aspect = w / Math.max(1, h);
    this.pose(b, o, this.time, this.clip, this.clipAt, false); o.skeleton?.show(this.showBones); o.skeleton?.update();
    r.setScissorTest(false); r.setViewport(0, 0, w, h); r.render(this.scene, this.camera);
  }
  /* 縮圖：借主畫布的一角畫一次，馬上抄到卡片上的小畫布（同一幀接著就會被大圖蓋掉） */
  async thumb(b, canvas) {
    const o = await this.build(b), r = this.S.renderer, shown = this.current?.o, w = Math.min(220, this.S.canvas.clientWidth), h = Math.round(w * canvas.height / canvas.width), k = r.getPixelRatio();
    if (shown) { shown.root.visible = false; shown.skeleton?.show(false); }
    this.light(b.scene); o.many(false); this.camera.aspect = w / h;
    const clock = this.clock.value; this.pose(b, o, .35, b.clips?.[0][0], 0, true);
    r.setScissorTest(true); r.setScissor(0, 0, w, h); r.setViewport(0, 0, w, h); r.render(this.scene, this.camera); r.setScissorTest(false);
    canvas.getContext('2d').drawImage(this.S.canvas, 0, this.S.canvas.height - h * k, w * k, h * k, 0, 0, canvas.width, canvas.height);
    o.root.visible = false; if (shown) shown.root.visible = true;
    this.clock.value = clock; this.frame(0);
  }
}
const scaled = (box, k) => new THREE.Box3(box.min.clone().multiplyScalar(k), box.max.clone().multiplyScalar(k));
