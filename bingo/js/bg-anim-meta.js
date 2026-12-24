/* 賓果連線 — 24 種開獎動畫的時間表（不含 three.js，大螢幕與平板都先載入這支）
   每支：名稱、圖示、配樂情緒、times(k, v)＝第幾秒開出第 i 個號碼、dur(k, v)＝動畫總長、cues(k, tm, v)＝音效時間點 [秒, 音效名, ...參數]，v＝第幾種演出。
   三種演出的節奏可以不一樣（例如忍者一刀全斬，號碼接連跳出，間隔只有 1.15 秒），所以要時間表的地方都要把 v 一起帶進來。
   3D 場景（bg-3d-a*.js、重做的在 bg-3d-b*.js）照這裡的時間演；配樂（bg-audio music）也對齊 times 的每個高潮點。 */
export const TAIL = 2.6;
const spread = (k, a, b) => (k === 1 ? [(a + b) / 2] : Array.from({ length: k }, (_, i) => a + (b - a) * i / (k - 1)));
/* 開出時間：1 個號碼約在 7 秒；多個號碼時每個至少間隔 3.2 秒，讓每顆都演得完整（5 個時全長約 19.6 秒，上限 20 秒） */
export const GAP = 3.2, LAST_MAX = 20 - TAIL;
const T = (k, a = 4.2, b = 10.2, one = 7.4) => (k === 1 ? [one] : spread(k, a, Math.min(LAST_MAX, Math.max(b, a + GAP * (k - 1)))));
/* 連續技：先蓄力，第一個在 a 秒，之後每隔 gap 秒接連跳出（只有一個時在 one 秒） */
const quick = (k, a, gap, one) => (k === 1 ? [one] : Array.from({ length: k }, (_, i) => a + gap * i));
const each = (k, times, fn) => times(k).flatMap((t, i) => fn(t, i));
const last = (times, k) => times(k)[k - 1];
const runs = (a, b, gap) => Array.from({ length: Math.max(0, Math.ceil((b - a) / gap)) }, (_, i) => a + i * gap);   // 連續的腳步聲

const defs = {
  slot: { name: '拉霸老虎機', icon: '🎰', mood: 'casino', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.2, 'whoosh'], [1.1, 'kachunk'], [1.5, 'spin'], [2.4, 'spin'], ...each(k, tm, t => [[t - 0.5, 'tick'], [t - 0.3, 'tick'], [t - 0.12, 'tick'], [t, 'clank'], [t + 0.02, 'ding']]), [last(tm, k) + 0.5, 'coins'], [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 1.0, 'coins']] },
  balls: { name: '樂透彩球', icon: '🎱', mood: 'epic', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'whoosh'], [1.0, 'rumble'], ...Array.from({ length: Math.ceil((last(tm, k) - 1.4) / 0.65) }, (_, i) => [1.2 + i * 0.65, 'rattle']), ...each(k, tm, t => [[t - 1.0, 'pop'], [t - 0.75, 'whoosh'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  bull: { name: '鬥牛場', icon: '🐂', mood: 'epic', times: (k, v) => (v === 1 ? T(k, 4.4, 10.0, 7.0) : v === 2 ? T(k, 4.2, 9.8, 7.0) : T(k, 4.0, 9.6, 7.0)),
    tail: (k, v) => (v === 1 ? 3.7 : v === 2 ? 3.0 : TAIL),
    cues: (k, tm, v) => v === 1 ? [[0.3, 'cheer'], [0.75, 'rawr'], ...runs(1.8, last(tm, k) + 1.3, 0.34).filter(t => !tm(k).some(T => t > T - 0.2 && t < T + 0.9)).map(t => [t, 'stomp']), ...each(k, tm, t => [[t - 0.95, 'rawrs'], [t - 0.08, 'crash'], [t - 0.04, 'crack'], [t + 0.03, 'ding'], [t + 0.35, 'stomp']]), [last(tm, k) + 2.1, 'huff'], [last(tm, k) + 2.55, 'stomp'], [last(tm, k) + 2.6, 'crash'], [last(tm, k) + 2.75, 'ole'], [last(tm, k) + 2.8, 'cheer']]
      : v === 2 ? [[0.1, 'lasso'], [0.65, 'lasso'], ...each(k, tm, t => [[t - 2.95, 'scrape'], [t - 2.6, 'huff'], [t - 2.1, 'gallop'], [t - 1.55, 'lasso'], [t - 1.3, 'whoosh'], [t - 0.98, 'strain'], [t - 0.85, 'scrape'], [t - 0.4, 'scrape'], [t - 0.1, 'crash'], [t - 0.06, 'wood'], [t, 'pop'], [t + 0.04, 'ding'], [t + 0.35, 'bonk']]), [last(tm, k) + 1.05, 'flip'], [last(tm, k) + 1.35, 'ole'], [last(tm, k) + 1.4, 'cheer'], [last(tm, k) + 1.8, 'moo']]
      : [[0.4, 'cheer'], ...each(k, tm, t => [[t - 1.6, 'huff'], [t - 1.4, 'stomp'], [t - 1.0, 'stomp'], [t - 0.6, 'stomp'], [t - 0.05, 'whoosh'], [t + 0.1, 'ole']]), [last(tm, k) + 1.15, 'crash'], [last(tm, k) + 1.25, 'bonk']] },
  hen: { name: '母雞下蛋', icon: '🐔', mood: 'playful', times: k => T(k, 4.0, 10.0, 7.2),
    cues: (k, tm, v) => [[0.6, v === 2 ? 'chirp' : 'cluck'], ...each(k, tm, t => [[t - 1.3, 'strain'], [t - 0.55, 'plop'], [t - 0.3, v === 2 ? 'chirp' : 'cluck'], [t - 0.1, 'crack'], [t, 'pop'], [t + 0.05, v === 1 ? 'coins' : 'sparkle']]), [last(tm, k) + 1.0, 'boing']] },
  gacha: { name: '扭蛋機', icon: '🥚', mood: 'playful', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'sparkle'], ...each(k, tm, t => [[t - 1.35, 'crank'], [t - 0.95, 'plop'], [t - 0.85, 'roll'], [t, 'pop'], [t + 0.05, 'sparkle']]), [last(tm, k) + 0.8, 'chirp']] },
  stick: { name: '廟宇籤筒', icon: '🎋', mood: 'oriental', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.2, 'gong'], ...Array.from({ length: 10 }, (_, i) => [1.2 + i * 0.5, 'rattle']), ...each(k, tm, t => [[t - 1.6, 'rattle'], [t - 1.3, 'rattle']]), ...each(k, tm, t => [[t - 0.95, 'whoosh'], [t - 0.3, 'wood'], [t, 'ding']]), [last(tm, k) + 0.9, 'stomp'], [last(tm, k) + 0.95, 'gong']] },
  dice: { name: '十面骰子', icon: '🎲', mood: 'casino', times: k => T(k, 3.8, 10.2, 7.0),
    cues: (k, tm) => [[0.3, 'whoosh'], ...each(k, tm, t => [[t - 1.6, 'swish'], [t - 1.25, 'wood'], [t - 0.95, 'roll'], [t - 0.6, 'wood'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  scratch: { name: '刮刮樂', icon: '🪙', mood: 'casino', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'whoosh'], ...each(k, tm, t => [[t - 1.15, 'scratch'], [t - 0.6, 'scratch'], [t, 'ding']]), [last(tm, k) + 0.5, 'coins'], [last(tm, k) + 0.9, 'coins'], [last(tm, k) + 0.6, 'cheer']] },
  rocket: { name: '火箭升空', icon: '🚀', mood: 'space', times: k => T(k, 5.8, 10.3, 7.8),
    cues: (k, tm) => [[0.8, 'beep'], [1.6, 'beep'], [2.4, 'beep'], [3.0, 'rocket'], [3.0, 'flame'], [3.05, 'rumble'], [3.2, 'boom'], ...each(k, tm, t => [[t - 1.4, 'pop'], [t - 0.9, 'whoosh'], [t, 'ding']]), [last(tm, k) + 0.6, 'cheer']] },
  firework: { name: '夏日煙火', icon: '🎆', mood: 'night', times: k => T(k, 4.2, 10.0, 7.2),
    cues: (k, tm) => [[0.4, 'cheer'], ...each(k, tm, t => [[t - 1.35, 'whistle'], [t - 0.45, 'boom'], [t, 'sparkle']]), [last(tm, k) + 0.6, 'boom'], [last(tm, k) + 0.9, 'boom'], [last(tm, k) + 1.2, 'boom'], [last(tm, k) + 1.0, 'cheer']] },
  whale: { name: '鯨魚噴水', icon: '🐋', mood: 'ocean', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm) => [[0.9, 'splash'], ...each(k, tm, t => [[t - 1.05, 'water'], [t - 0.9, 'splash'], [t, 'ding']]), [last(tm, k) + 1.0, 'splash'], [last(tm, k) + 1.1, 'water']] },
  dinoegg: { name: '恐龍蛋孵化', icon: '🦖', mood: 'epic', times: k => T(k, 4.0, 9.6, 7.0),
    cues: (k, tm, v) => [[0.5, v === 2 ? 'rawrs' : 'chirp'], ...each(k, tm, t => [[t - 1.2, 'rattle'], [t - 0.5, 'crack'], [t - 0.15, 'crack'], [t, 'pop'], [t + 0.15, v === 1 ? 'chirp' : 'rawrs']]), [last(tm, k) + 0.8, 'stomp'], [last(tm, k) + 1.25, 'stomp'], [last(tm, k) + 1.7, 'rawr']] },
  magic: { name: '魔術帽', icon: '🎩', mood: 'spooky', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm) => [[0.3, 'drumroll'], ...each(k, tm, t => [[t - 0.95, 'magic'], [t - 0.4, 'rattle'], [t, 'pop'], [t + 0.1, 'boing']]), [last(tm, k) + 0.7, 'sparkle'], [last(tm, k) + 0.8, 'cheer']] },
  claw: { name: '抓娃娃機', icon: '🧸', mood: 'playful', times: k => T(k, 3.6, 10.4, 7.2),
    cues: (k, tm) => [[0.3, 'sparkle'], ...each(k, tm, t => [[t - 1.65, 'servo'], [t - 1.2, 'clank'], [t - 1.05, 'servo'], [t - 0.3, 'pop'], [t, 'ding']]), [last(tm, k) + 0.7, 'cheer']] },
  cat: { name: '廚房搗蛋鬼', icon: '☕', mood: 'playful', times: (k, v) => (v === 2 ? quick(k, 5.6, 1.2, 5.8) : T(k, 4.2, 10.2, 7.4)),
    tail: (k, v) => (v === 1 ? 3.0 : TAIL),
    cues: (k, tm, v) => v === 1 ? [[0.8, 'bleat'], ...each(k, tm, t => [[t - 1.7, 'scrape'], [t - 1.5, 'scrape'], [t - 1.3, 'gallop'], [t - 0.8, 'bonk'], [t - 0.76, 'whoosh'], [t - 0.5, 'clank'], [t - 0.1, 'shatter'], [t, 'pop'], [t + 0.05, 'ding']]), [last(tm, k) + 0.85, 'boing'], [last(tm, k) + 1.2, 'boing'], [last(tm, k) + 1.5, 'clank'], [last(tm, k) + 1.75, 'bleat']]
      : v === 2 ? [[0.5, 'stomp'], [1.0, 'stomp'], [1.5, 'rawrs'], ...[1.5, 1.0, 0.5].flatMap(a => [[tm(k)[0] - 1.35 - a, 'strain'], [tm(k)[0] - 1.3 - a, 'rattle']]), [tm(k)[0] - 1.36, 'whoosh'], [tm(k)[0] - 1.3, 'flip'], [tm(k)[0] - 1.25, 'rattle'], ...each(k, tm, t => [[t - 0.45, 'swish'], [t - 0.1, 'shatter'], [t, 'pop'], [t + 0.05, 'ding']]), [last(tm, k) + 1.15, 'rawrs'], [last(tm, k) + 1.7, 'giggle']]
      : [[0.8, 'meow'], ...each(k, tm, t => [[t - 1.42, 'tick'], [t - 1.12, 'tick'], [t - 0.86, 'scrape'], [t - 0.6, 'swish'], [t - 0.1, 'shatter'], [t, 'pop'], [t + 0.05, 'ding']]), [last(tm, k) + 1.0, 'meow']] },
  pizza: { name: '披薩師傅', icon: '🍕', mood: 'playful', times: (k, v) => (v === 1 ? T(k, 4.6, 10.4, 7.2) : v === 2 ? T(k, 4.4, 10.2, 7.2) : T(k, 4.2, 10.0, 7.2)),
    tail: (k, v) => (v ? 3.0 : TAIL),
    cues: (k, tm, v) => v === 1 ? [[0.5, 'ole'], ...each(k, tm, t => [[t - 1.6, 'whoosh'], ...[0, 1, 2, 3, 4, 5].map(j => [t - 1.2 + j * 0.17, j % 2 ? 'chop' : 'slash']), [t - 0.32, 'swish'], [t - 0.08, 'splat'], [t + 0.04, 'ding'], [t + 0.1, 'sparkle']]), [last(tm, k) + 1.0, 'swish'], [last(tm, k) + 1.55, 'boing'], [last(tm, k) + 1.72, 'cheer']]
      : v === 2 ? [[0.5, 'gong'], ...each(k, tm, t => [[t - 2.0, 'splat'], [t - 1.96, 'stomp'], [t - 1.7, 'whoosh'], [t - 1.38, 'bonk'], [t - 1.34, 'whoosh'], [t - 0.98, 'flame'], [t - 0.9, 'rumble'], [t - 0.14, 'boom'], [t + 0.03, 'ding'], [t + 0.12, 'sparkle'], [t + 1.05, 'plop']]), [last(tm, k) + 1.1, 'chop'], [last(tm, k) + 1.35, 'chop'], [last(tm, k) + 1.55, 'flame'], [last(tm, k) + 1.6, 'gong']]
      : [[0.5, 'ole'], ...each(k, tm, t => [[t - 1.45, 'whoosh'], [t - 0.05, 'splat'], [t + 0.05, 'ding']]), [last(tm, k) + 1.05, 'splat'], [last(tm, k) + 1.2, 'boing']] },
  ufo: { name: '外星飛碟', icon: '🛸', mood: 'space', times: k => T(k, 4.4, 10.2, 7.4),
    cues: (k, tm, v) => [[0.5, 'engine'], [1.6, 'beam'], ...each(k, tm, t => [[t - 1.0, 'laser'], [t, 'ding']]), [last(tm, k) + 0.6, 'beam'], [last(tm, k) + 0.9, v === 2 ? 'cluck' : v === 1 ? 'giggle' : 'moo']] },
  dive: { name: '跳水選手', icon: '🤿', mood: 'epic', times: (k, v) => (v ? T(k, 4.6, 10.4, 7.2) : T(k, 4.0, 9.8, 7.0)),
    tail: (k, v) => (v === 1 ? 3.7 : v === 2 ? 3.0 : TAIL),
    cues: (k, tm, v) => v === 1 ? [[0.3, 'shimmer'], [0.6, 'cheer'], ...each(k, tm, t => [[t - 2.3, 'drumroll'], [t - 2.0, 'whoosh'], [t - 1.3, 'swish'], [t - 0.62, 'plop'], [t - 0.58, 'splash'], [t - 0.4, 'shimmer'], [t, 'magic'], [t + 0.04, 'ding']]), [last(tm, k) + 1.65, 'splash'], ...[1.75, 1.95, 2.2, 2.45, 2.7, 2.95].map(a => [last(tm, k) + a, 'fwork']), [last(tm, k) + 2.15, 'cheer']]
      : v === 2 ? [[0.3, 'cheer'], ...each(k, tm, t => [[t - 2.12, 'stomp'], [t - 1.95, 'stomp'], [t - 1.75, 'stomp'], [t - 1.52, 'boing'], [t - 1.4, 'whoosh'], [t - 0.76, 'bigsplash'], [t - 0.3, 'splash'], [t, 'pop'], [t + 0.04, 'ding'], [t + 0.4, 'bubble']]), [last(tm, k) + 1.2, 'bubble'], [last(tm, k) + 1.75, 'boing'], [last(tm, k) + 1.9, 'giggle']]
      : [[0.3, 'cheer'], ...each(k, tm, t => [[t - 1.5, 'boing'], [t - 0.6, 'splash'], [t, 'clap'], [t + 0.05, 'ding']]), [last(tm, k) + 0.6, 'boing'], [last(tm, k) + 1.4, 'splat'], [last(tm, k) + 1.42, 'splash']] },
  octopus: { name: '克拉肯舉牌', icon: '🐙', mood: 'ocean', times: k => T(k, 4.0, 10.0, 7.2),
    cues: (k, tm) => [[0.3, 'thunder'], [0.6, 'bubble'], [1.4, 'bubble'], ...each(k, tm, t => [[t - 1.0, 'water'], [t - 0.55, 'bubble'], [t - 0.1, 'whoosh'], [t, 'ding']]), [last(tm, k) + 0.8, 'rawr'], [last(tm, k) + 0.9, 'ink']] },
  dinopark: { name: '恐龍樂園', icon: '🦕', mood: 'epic', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm, v) => [[0.4, v === 0 ? 'thunder' : v === 1 ? 'whoosh' : 'rumble'], ...(v === 0 ? each(k, tm, t => [[t - 1.0, 'kachunk'], [t - 0.6, 'rattle'], [t - 0.05, 'pop'], [t, 'ding'], [t + 0.15, 'rawrs']]) : v === 1 ? each(k, tm, t => [[t - 1.05, 'scrape'], [t - 0.55, 'scrape'], [t - 0.08, 'crack'], [t, 'ding'], [t + 0.12, 'sparkle']]) : each(k, tm, t => [[t - 2.1, 'boom'], [t - 1.9, 'flame'], [t - 0.6, 'whoosh'], [t, 'crash'], [t + 0.04, 'ding']])), [last(tm, k) + 0.55, 'stomp'], [last(tm, k) + 0.95, 'stomp'], [last(tm, k) + 1.45, 'rawr'], [last(tm, k) + 1.5, 'rumble']] },
  sword: { name: '武俠劍客', icon: '🗡️', mood: 'oriental', times: (k, v) => (v === 1 ? quick(k, 6.3, 1.15, 6.6) : v === 0 ? T(k, 4.8, 10.6, 7.4) : T(k, 4.4, 10.2, 7.2)),
    cues: (k, tm, v) => { const z = tm(k), D = z[0] - 6.3, e = last(tm, k); return v === 1 ? [[0.3, 'gong'], [1.69, 'whoosh'], [2.35, 'stomp'], [2.8, 'swish'], [3.0, 'magic'], [3.72 + D, 'poof'], [4.38 + D, 'poof'], [z[0] - 0.95, 'iai'], [z[0] - 0.9, 'whoosh'], ...each(k, tm, t => [[t - 0.1, 'wood'], [t, 'pop'], [t + 0.04, 'ding']]), [e + 1.25, 'poof'], [e + 1.62, 'wood'], [e + 1.7, 'boing']]
      : v === 2 ? [[0.3, 'gong'], [1.35, 'whoosh'], [2.05, 'wood'], ...each(k, tm, t => [[t - 1.6, 'wood'], [t - 1.55, 'whoosh'], [t - 0.88, 'shuri'], [t - 0.52, 'wood'], [t - 0.36, 'chop'], [t - 0.03, 'flip'], [t + 0.03, 'ding'], [t + 0.1, 'sparkle']]), [e + 0.9, 'shimmer'], [e + 1.4, 'cheer']]
      : [[0.3, 'gong'], ...each(k, tm, t => [[t - 1.9, 'heart'], [t - 1.6, 'heart'], [t - 1.35, 'iai'], [t - 0.36, 'sheathe'], [t - 0.1, 'scrape'], [t, 'gong'], [t + 0.03, 'ding'], [t + 0.75, 'wood']]), [e + 1.05, 'iai'], [e + 1.4, 'wood']]; } },
  santa: { name: '聖誕老人送禮', icon: '🎅', mood: 'playful', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm, v) => [[0.2, 'sleigh'], [1.5, 'sparkle'], ...(v === 1 ? each(k, tm, t => [[t - 1.5, 'sleigh'], [t - 0.95, 'whoosh'], [t - 0.35, 'plop'], [t, 'pop'], [t + 0.05, 'ding'], [t + 0.12, 'sparkle']]) : each(k, tm, t => [[t - 1.1, 'whoosh'], [t - 0.7, v === 0 ? 'rattle' : 'shimmer'], [t - 0.35, 'magic'], [t, 'pop'], [t + 0.05, 'ding'], [t + 0.12, 'sparkle']])), [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 0.7, 'sleigh'], [last(tm, k) + 0.75, 'sparkle']] },
  pirate: { name: '海盜尋寶', icon: '🏴‍☠️', mood: 'epic', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm, v) => v === 0 ? [[0.3, 'water'], [1.2, 'chirp'], ...each(k, tm, t => [[t - 1.2, 'scrape'], [t - 0.75, 'scrape'], [t - 0.4, 'wood'], [t - 0.2, 'creak'], [t, 'coins'], [t + 0.03, 'ding']]), [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 0.8, 'coins']] : v === 1 ? [[0.2, 'thunder'], [0.8, 'water'], [1.5, 'rawr'], ...each(k, tm, t => [[t - 1.1, 'splash'], [t - 0.5, 'whoosh'], [t, 'pop'], [t + 0.03, 'ding']]), [last(tm, k) + 0.7, 'rawr'], [last(tm, k) + 0.75, 'splash']] : [[0.3, 'creak'], [1.2, 'rattle'], ...each(k, tm, t => [[t - 0.85, 'rattle'], [t - 0.3, 'creak'], [t, 'coins'], [t + 0.02, 'plop'], [t + 0.03, 'ding']]), [last(tm, k) + 0.75, 'rattle'], [last(tm, k) + 0.9, 'wood'], [last(tm, k) + 1.75, 'burp'], [last(tm, k) + 1.0, 'coins']] },
  kingdom: { name: '魔法王國', icon: '🐉', mood: 'spooky', times: k => T(k, 4.2, 10.2, 7.4),
    cues: (k, tm, v) => v === 0 ? [[0.4, 'magic'], [1.42, 'zap'], [1.6, 'rawrs'], ...each(k, tm, t => [[t - 1.2, 'magic'], [t - 0.8, 'flame'], [t, 'boom'], [t + 0.03, 'ding'], [t + 0.15, 'sparkle']]), [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 0.9, 'rawrs']] : v === 1 ? [[0.3, 'thunder'], [1.0, 'bubble'], [1.6, 'giggle'], ...each(k, tm, t => [[t - 1.3, 'bubble'], [t - 0.9, 'bubble'], [t - 0.45, 'magic'], [t, 'pop'], [t + 0.03, 'ding'], [t + 0.12, 'sparkle']]), [last(tm, k) + 0.9, 'giggle'], [last(tm, k) + 1.3, 'sparkle']] : [[0.35, 'rawr'], [1.6, 'clank'], ...each(k, tm, t => [[t - 0.62, 'flame'], [t - 0.12, 'slash'], [t, 'boom'], [t + 0.03, 'ding']]), [last(tm, k) + 0.6, 'cheer'], [last(tm, k) + 0.95, 'rawr']] }
};
/* 每支動畫 3 種演出（vars）× 3 種運鏡（CAM_NAMES）＝ 9 種組合；大螢幕每輪隨機挑一組，全班同步 */
export const VARIANTS = 3;
export const CAM_NAMES = ['經典運鏡', '環繞運鏡', '手持跟拍'];
export const HUD_FX = ['彈出亮相', '天降彈跳', '滾輪入場', '巨大縮入', '翻牌揭曉', '彩虹光環', '星光爆發', '螺旋飛入', '果凍彈跳', '電光閃現'];
const VARS = {
  slot: ['經典賭城', '霓虹夜店', '黃金寶庫'], balls: ['電視直播', '彩虹糖果', '太空實驗室'], bull: ['西班牙鬥牛', '暴龍追逐', '牛仔套牛'],
  hen: ['農場母雞', '金蛋母雞', '驚喜動物蛋'], gacha: ['粉紅扭蛋', '星空扭蛋', '糖果扭蛋'], stick: ['夜晚廟口', '白天廟埕', '元宵燈會'],
  dice: ['綠絨賭桌', '冰晶骰子', '黃金骰子'], scratch: ['金色彩券', '寶藏地圖', '彩虹彩券'], rocket: ['黃昏發射', '夜間發射', '白天發射'],
  firework: ['河邊夏夜', '雪地煙火', '城市跨年'], whale: ['晴天大海', '夕陽海面', '鯨魚家族'], dinoegg: ['恐龍寶寶', '動物大集合', '暴龍蛋'],
  magic: ['兔子魔術', '動物魔術', '撲克牌魔術'], claw: ['粉紅機台', '海洋機台', '大獎娃娃'], cat: ['虎斑貓推杯子', '山羊衝撞', '小暴龍扯桌巾'],
  pizza: ['窯烤披薩', '飛刀切鳳梨', '熊貓旋風踢'], ufo: ['月夜農場', '外星人跳舞', '黃昏吸母雞'], dive: ['動物評審', '夜間高台', '熊貓砸水'],
  octopus: ['克拉肯舉牌', '深海螢光', '鯨魚來訪'], sword: ['武士拔刀', '忍者瞬斬', '女忍者飛鏢'],
  dinopark: ['夜間博物館', '化石挖掘', '火山噴球'],
  santa: ['精靈工坊', '雪夜村莊', '聖誕樹廣場'], pirate: ['荒島挖寶', '海怪來襲', '骷髏船艙'], kingdom: ['巫師與幼龍', '女巫大鍋', '騎士鬥魔龍']
};
export const META = {};
for (const [id, d] of Object.entries(defs)) {
  META[id] = {
    id, name: d.name, icon: d.icon, mood: d.mood, ready: true, vars: VARS[id] || ['原版', '變化一', '變化二'],
    times: (k, v = 0) => d.times(k, v),
    dur(k, v = 0) { return d.times(k, v)[k - 1] + (d.tail ? d.tail(k, v) : TAIL); },   // tail：結尾橋段比較長的演出另外設定
    cues(k, v = 0) { return d.cues(k, n => d.times(n, v), v).filter(c => c[0] >= 0).sort((a, b) => a[0] - b[0]); }
  };
}
