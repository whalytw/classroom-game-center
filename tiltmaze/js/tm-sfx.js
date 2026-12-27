/* 滾球迷宮 — 短音效的合輯（assets/sound/sfx.mp3）：每一格的名稱與長度（秒），格子前面留 GAP 秒空白。
   合成程式（assets/sound/music.js）照這張表排，遊戲照這張表切。改了長度或順序要重新輸出 MP3。 */
export const GAP = .12, SLOTS = {
  tick: .35, go: 1, land: .4, port: .9, pop: .4, ding: 1.3, bonk: .9, fall: 1.3, open: 1.7, goal: 1.8, end: 2, key: .5, shut: .45, jump: .9, gem: 1,
  metal: .55, glass: .5, wood: .35, rubber: .35, soft: .3,   // 五種球材質撞牆的聲音
  near: .7, phew: .8, star: .8, record: 2.2, badge: 2, over: .8, lead: 1.6, flag: .8, boom: 1.1, whoosh: .7, boing: 1
};
export const AT = {}; let t = 0; for (const [k, d] of Object.entries(SLOTS)) { t += GAP; AT[k] = [t, d]; t += d; } export const SPRITE_LEN = t + .2;
/* 會循環的聲音：檔案＝前後各多 PAD 秒的同一段循環，從 PAD 播到 PAD＋長度，接縫聽不出來。背景音樂每首 16 小節，長度＝16×4×60÷速度 */
export const PAD = .25, BPM = { wood: 112, sky: 88, neon: 122, candy: 126, ice: 96, sea: 96, egypt: 100, volcano: 130, forest: 104, dino: 108, desk: 114, sakura: 84 }, musicLen = id => 3840 / BPM[id], ROLL_LEN = 3, ROLLS = ['metal', 'glass', 'wood', 'rubber', 'soft'];
