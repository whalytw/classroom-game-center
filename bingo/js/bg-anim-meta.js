/* 賓果連線 — 20 種開獎動畫的時間表（不含 three.js，大螢幕與平板都先載入這支）
   每支：名稱、圖示、配樂情緒、times(k)＝第幾秒開出第 i 個號碼、dur(k)＝動畫總長、cues(k)＝音效時間點 [秒, 音效名, ...參數]。
   3D 場景（bg-3d-a*.js）照這裡的時間演；配樂（bg-audio music）也對齊 times 的每個高潮點。 */
export const TAIL = 2.6;
const spread = (k, a, b) => (k === 1 ? [(a + b) / 2] : Array.from({ length: k }, (_, i) => a + (b - a) * i / (k - 1)));
const T = (k, a = 4.2, b = 10.2, one = 7.4) => (k === 1 ? [one] : spread(k, a, b));
const each = (k, times, fn) => times(k).flatMap((t, i) => fn(t, i));
const last = (times, k) => times(k)[k - 1];

const defs = {
  slot: { name: '拉霸老虎機', icon: '🎰', mood: 'casino', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.2, 'whoosh'], [1.1, 'kachunk'], [1.5, 'spin'], [2.4, 'spin'], ...each(k, tm, t => [[t - 0.5, 'tick'], [t - 0.3, 'tick'], [t - 0.12, 'tick'], [t, 'clank'], [t + 0.02, 'ding']]), [last(tm, k) + 0.5, 'coins'], [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 1.0, 'coins']] },
  balls: { name: '樂透彩球', icon: '🎱', mood: 'epic', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'whoosh'], [1.0, 'rumble'], ...Array.from({ length: 14 }, (_, i) => [1.2 + i * 0.65, 'rattle']), ...each(k, tm, t => [[t - 1.0, 'pop'], [t - 0.75, 'whoosh'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  bull: { name: '鬥牛場', icon: '🐂', mood: 'epic', times: k => T(k, 4.0, 9.6, 7.0),
    cues: (k, tm) => [[0.4, 'cheer'], ...each(k, tm, t => [[t - 1.6, 'huff'], [t - 1.4, 'stomp'], [t - 1.0, 'stomp'], [t - 0.6, 'stomp'], [t - 0.05, 'whoosh'], [t + 0.1, 'ole']]), [last(tm, k) + 1.15, 'crash'], [last(tm, k) + 1.25, 'bonk']] },
  hen: { name: '母雞下蛋', icon: '🐔', mood: 'playful', times: k => T(k, 4.0, 10.0, 7.2),
    cues: (k, tm) => [[0.6, 'cluck'], ...each(k, tm, t => [[t - 1.3, 'strain'], [t - 0.55, 'plop'], [t - 0.3, 'cluck'], [t - 0.1, 'crack'], [t, 'pop']]), [last(tm, k) + 1.0, 'boing']] },
  gacha: { name: '扭蛋機', icon: '🥚', mood: 'playful', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'sparkle'], ...each(k, tm, t => [[t - 1.35, 'crank'], [t - 0.95, 'plop'], [t - 0.85, 'roll'], [t, 'pop'], [t + 0.05, 'sparkle']]), [last(tm, k) + 0.8, 'chirp']] },
  stick: { name: '廟宇籤筒', icon: '🎋', mood: 'oriental', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.2, 'gong'], ...Array.from({ length: 10 }, (_, i) => [1.2 + i * 0.5, 'rattle']), ...each(k, tm, t => [[t - 0.95, 'whoosh'], [t - 0.3, 'wood'], [t, 'ding']]), [last(tm, k) + 0.9, 'stomp'], [last(tm, k) + 0.95, 'gong']] },
  dice: { name: '十面骰子', icon: '🎲', mood: 'casino', times: k => T(k, 3.8, 10.2, 7.0),
    cues: (k, tm) => [[0.3, 'whoosh'], ...each(k, tm, t => [[t - 1.6, 'swish'], [t - 1.25, 'wood'], [t - 0.95, 'roll'], [t - 0.6, 'wood'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  scratch: { name: '刮刮樂', icon: '🪙', mood: 'casino', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'whoosh'], ...each(k, tm, t => [[t - 1.15, 'scratch'], [t - 0.6, 'scratch'], [t, 'ding']]), [last(tm, k) + 0.5, 'coins'], [last(tm, k) + 0.9, 'coins'], [last(tm, k) + 0.6, 'cheer']] },
  rocket: { name: '火箭升空', icon: '🚀', mood: 'space', times: k => T(k, 5.8, 10.3, 7.8),
    cues: (k, tm) => [[0.8, 'beep'], [1.6, 'beep'], [2.4, 'beep'], [3.0, 'rocket'], [3.0, 'rumble'], [3.2, 'boom'], ...each(k, tm, t => [[t - 1.4, 'pop'], [t - 0.9, 'whoosh'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  firework: { name: '夏日煙火', icon: '🎆', mood: 'night', times: k => T(k, 4.2, 10.0, 7.2),
    cues: (k, tm) => [[0.4, 'cheer'], ...each(k, tm, t => [[t - 1.35, 'whistle'], [t - 0.45, 'boom'], [t, 'sparkle']]), [last(tm, k) + 0.6, 'boom'], [last(tm, k) + 0.9, 'boom'], [last(tm, k) + 1.2, 'boom'], [last(tm, k) + 1.0, 'cheer']] },
  whale: { name: '鯨魚噴水', icon: '🐋', mood: 'ocean', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.9, 'splash'], ...each(k, tm, t => [[t - 1.05, 'water'], [t - 0.9, 'splash'], [t, 'ding']]), [last(tm, k) + 1.0, 'splash'], [last(tm, k) + 1.1, 'water']] },
  dinoegg: { name: '恐龍蛋孵化', icon: '🦖', mood: 'epic', times: k => T(k, 4.0, 9.6, 7.0),
    cues: (k, tm) => [[0.5, 'chirp'], ...each(k, tm, t => [[t - 1.2, 'rattle'], [t - 0.5, 'crack'], [t - 0.15, 'crack'], [t, 'pop'], [t + 0.15, 'chirp']]), [last(tm, k) + 0.8, 'stomp'], [last(tm, k) + 1.25, 'stomp'], [last(tm, k) + 1.7, 'rawr']] },
  magic: { name: '魔術帽', icon: '🎩', mood: 'spooky', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'drumroll'], ...each(k, tm, t => [[t - 0.95, 'magic'], [t - 0.4, 'rattle'], [t, 'pop'], [t + 0.1, 'boing']]), [last(tm, k) + 0.7, 'sparkle'], [last(tm, k) + 0.8, 'cheer']] },
  claw: { name: '抓娃娃機', icon: '🧸', mood: 'playful', times: k => T(k, 3.6, 10.4, 7.2),
    cues: (k, tm) => [[0.3, 'sparkle'], ...each(k, tm, t => [[t - 1.65, 'servo'], [t - 1.2, 'clank'], [t - 1.05, 'servo'], [t - 0.3, 'pop'], [t, 'ding']]), [last(tm, k) + 0.7, 'cheer']] },
  cat: { name: '貓咪推杯子', icon: '🐱', mood: 'playful', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.8, 'meow'], ...each(k, tm, t => [[t - 0.95, 'scrape'], [t - 0.12, 'shatter'], [t, 'pop']]), [last(tm, k) + 0.8, 'meow']] },
  pizza: { name: '披薩師傅', icon: '🍕', mood: 'playful', times: k => T(k, 4.2, 10.0, 7.2),
    cues: (k, tm) => [[0.5, 'ole'], ...each(k, tm, t => [[t - 1.45, 'whoosh'], [t - 0.05, 'splat'], [t + 0.05, 'ding']]), [last(tm, k) + 1.05, 'splat'], [last(tm, k) + 1.2, 'boing']] },
  ufo: { name: '外星飛碟', icon: '🛸', mood: 'space', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.5, 'engine'], [1.6, 'beam'], ...each(k, tm, t => [[t - 1.0, 'laser'], [t, 'ding']]), [last(tm, k) + 0.6, 'beam'], [last(tm, k) + 0.9, 'moo']] },
  dive: { name: '跳水選手', icon: '🤿', mood: 'epic', times: k => T(k, 4.0, 9.8, 7.0),
    cues: (k, tm) => [[0.3, 'cheer'], ...each(k, tm, t => [[t - 1.5, 'boing'], [t - 0.6, 'splash'], [t, 'clap'], [t + 0.05, 'ding']]), [last(tm, k) + 0.6, 'boing'], [last(tm, k) + 1.4, 'splat'], [last(tm, k) + 1.42, 'splash']] },
  octopus: { name: '章魚舉牌', icon: '🐙', mood: 'ocean', times: k => T(k, 4.0, 10.0, 7.2),
    cues: (k, tm) => [[0.4, 'bubble'], [1.4, 'bubble'], ...each(k, tm, t => [[t - 0.55, 'bubble'], [t - 0.1, 'flip'], [t, 'ding']]), [last(tm, k) + 0.9, 'ink']] },
  sword: { name: '武俠劍客', icon: '🗡️', mood: 'oriental', times: k => T(k, 4.2, 10.0, 7.2),
    cues: (k, tm) => [[0.3, 'gong'], ...each(k, tm, t => [[t - 1.0, 'whoosh'], [t - 0.22, 'slash'], [t, 'wood'], [t + 0.05, 'ding']]), [last(tm, k) + 1.05, 'slash'], [last(tm, k) + 1.4, 'wood']] }
};
export const META = {};
for (const [id, d] of Object.entries(defs)) {
  META[id] = {
    id, name: d.name, icon: d.icon, mood: d.mood, ready: true,
    times: d.times,
    dur(k) { return d.times(k)[k - 1] + TAIL; },
    cues(k) { return d.cues(k, d.times).filter(c => c[0] >= 0).sort((a, b) => a[0] - b[0]); }
  };
}
