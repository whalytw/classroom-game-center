/* 數學實驗室 — 吉祥物（兩套，由設定 mascotSet 選擇）
   ・adv 冒險者：KayKit Adventurers 的 6 個角色（CC0；見 assets/mascot3d/README.txt）。
     靜態圖 assets/mascot/kk-<角色>-<表情>.webp；平板另外載入 mascot3d.js，以 3D 即時播放動作，
     蓋在靜態圖的位置上（M.live3d 為 true 時，M.html 把圖包在 <span class="m3d" data-pose>，讓 3D 圖層找到位置與表情）。
   ・classic 經典：● 小圓、▲ 小角、■ 小方，圖片 assets/mascot/<角色>-<表情>.png。
   平板：依教室代碼＋座號隨機、均勻分配（M.seatAt 設定座號後，M.charOf 自動用 M.forSeat 算）。
   大螢幕版：三區依區號各一隻。沒有圖片時，用程式畫的簡易替身。 */
'use strict';
(function (LG) {
  const SETS = {
    adv: [
      { id: 'mage', name: '法師', s: 'circle', c: '#7d6bd6', d: '#4b3a9c', hi: '#d9d0ff' },
      { id: 'knight', name: '騎士', s: 'square', c: '#9aa6b8', d: '#5b6578', hi: '#e6ebf3' },
      { id: 'barbarian', name: '野蠻人', s: 'triangle', c: '#c98a5a', d: '#8a5530', hi: '#f3d9c4' },
      { id: 'ranger', name: '遊俠', s: 'triangle', c: '#5aa0d8', d: '#2f6a9c', hi: '#cfe6f8' },
      { id: 'rogue', name: '盜賊', s: 'circle', c: '#4fb36a', d: '#2b7a41', hi: '#cdeed6' },
      { id: 'hooded', name: '蒙面盜賊', s: 'square', c: '#2f9e6e', d: '#1b6646', hi: '#c4ecd9' }
    ],
    classic: [
      { id: 'circle', name: '小圓', s: 'circle', c: '#ff8a65', d: '#b8553a', hi: '#ffd0bf' },
      { id: 'triangle', name: '小角', s: 'triangle', c: '#3dd6b0', d: '#1d8f74', hi: '#c4f5e8' },
      { id: 'square', name: '小方', s: 'square', c: '#9b7bff', d: '#5f45c4', hi: '#ddd2ff' }
    ]
  };
  const POSES = ['idle', 'happy', 'fever', 'oops', 'think', 'nervous', 'win', 'cheer'];
  const DIR = 'assets/mascot/';
  const ok = {};          // 'mage-happy' → 圖片網址（已確認存在）
  const tried = {};
  let refreshTimer = 0;

  const M = { SETS, POSES, seat: null, live3d: false };

  M.enabled = () => LG.settings.data.mascot !== false;
  M.setId = () => SETS[LG.settings.data.mascotSet] ? LG.settings.data.mascotSet : 'classic';
  M.chars = () => SETS[M.setId()];
  const file = (set, ch, pose) => set === 'adv' ? `${DIR}kk-${ch.id}-${pose}.webp` : `${DIR}${ch.id}-${pose}.png`;

  /* 依座號分配：教室代碼＋日期當亂數種子，把 n 個角色洗牌後依座號輪流（每 n 個座號各一隻，人數最多差 1） */
  M.forSeat = (room, seat, n, day) => {
    const d = day || new Date().toLocaleDateString('sv-SE');
    let h = 2166136261;
    for (const ch of String(room) + '|' + d + '|' + n) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h / 4294967296; };
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    return perm[((Number(seat) || 1) - 1) % n];
  };
  /* 平板：記下教室與座號，之後換哪一套都照座號分配 */
  M.seatAt = (room, seat) => { M.seat = { room, seat }; M.preload(); };
  /* 第 idx 區（大螢幕版三區、教師端檢討）或這台平板的角色 */
  M.charOf = idx => {
    const list = M.chars();
    return list[M.seat ? M.forSeat(M.seat.room, M.seat.seat, list.length) : idx % list.length];
  };

  /* 先試角色的 idle 圖；有 idle 才再試其他表情（平板只載自己的角色） */
  M.preload = () => {
    const ver = encodeURIComponent(LG.VERSION || '');
    const set = M.setId();
    const tryLoad = (ch, pose, next) => {
      const key = ch.id + '-' + pose;
      if (tried[key]) { if (ok[key] && next) next(); return; }
      tried[key] = true;
      const src = file(set, ch, pose) + '?v=' + ver;
      const im = new Image();
      im.onload = () => { ok[key] = src; scheduleRefresh(); if (next) next(); };
      im.onerror = () => { /* 沒有這張圖：用替身 */ };
      im.src = src;
    };
    const list = M.seat ? [M.charOf(0)] : M.chars().slice(0, 3);
    list.forEach(ch => tryLoad(ch, 'idle', () => POSES.forEach(p => { if (p !== 'idle') tryLoad(ch, p); })));
  };

  // 圖片陸續載入後，把待機畫面重畫一次（作答中的關卡在下一次換表情時自動換上）
  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (LG.game) new Set(LG.game.zones).forEach(z => { if (z && z.state === 'idle') z.showIdle(); });
    }, 300);
  }

  /* 回傳吉祥物的 HTML（圖片或替身 SVG；平板開 3D 時外面再包一層給 3D 圖層定位） */
  M.html = (idx, pose) => {
    const ch = M.charOf(idx);
    const src = ok[ch.id + '-' + pose] || ok[ch.id + '-idle'];
    const inner = src ? `<img class="m-img" src="${src}" alt="" draggable="false">` : stand(ch, pose);
    return M.live3d && M.setId() === 'adv' ? `<span class="m3d" data-pose="${pose}">${inner}</span>` : inner;
  };

  M.hasImage = idx => !!ok[M.charOf(idx).id + '-idle'];

  /* ---------- 替身：程式畫的簡易吉祥物 ---------- */
  function stand(ch, pose) {
    const shape = ch.s;
    // 臉的中心（三種身形不同）
    const fc = shape === 'circle' ? [50, 56] : shape === 'triangle' ? [50, 63] : [50, 54];
    const [fx, fy] = fc;
    const C = ch.c, D = ch.d;
    let s = '';
    // FEVER：身後的橘色火焰光
    if (pose === 'fever') {
      s += `<path d="M50 6 C62 22 78 18 76 38 C90 34 92 56 84 70 C80 86 20 86 16 70 C8 56 10 34 24 38 C22 18 38 22 50 6Z" fill="#ff9a3c" opacity="0.45"/>`;
    }
    // 腳
    s += `<g stroke="${D}" stroke-width="6" stroke-linecap="round"><path d="M40 82 L38 93"/><path d="M60 82 L62 93"/></g>`;
    // 手（依表情）
    const arms = {
      up: 'M24 58 L12 40 M76 58 L88 40',
      wave: 'M24 62 L14 72 M76 58 L88 42',
      down: 'M24 62 L14 74 M76 62 L86 74',
      chin: 'M24 62 L14 74 M74 64 L60 70',
      thumb: 'M24 62 L14 74 M76 60 L88 52'
    };
    const armKey = { idle: 'wave', happy: 'up', fever: 'up', win: 'up', oops: 'up', think: 'chin', nervous: 'down', cheer: 'thumb' }[pose] || 'down';
    s += `<path d="${arms[armKey]}" stroke="${D}" stroke-width="6" stroke-linecap="round" fill="none"/>`;
    // 身體
    if (shape === 'circle') s += `<circle cx="50" cy="55" r="29" fill="${C}" stroke="${D}" stroke-width="2.5"/><ellipse cx="40" cy="40" rx="9" ry="6" fill="${ch.hi}" opacity="0.55"/>`;
    else if (shape === 'triangle') s += `<path d="M50 22 L80 79 L20 79 Z" fill="${C}" stroke="${C}" stroke-width="11" stroke-linejoin="round"/><path d="M50 22 L80 79 L20 79 Z" fill="none" stroke="${D}" stroke-width="2.5" stroke-linejoin="round" transform="translate(50 54) scale(1.13) translate(-50 -54)"/><ellipse cx="44" cy="44" rx="6" ry="4" fill="${ch.hi}" opacity="0.55"/>`;
    else s += `<rect x="22" y="27" width="56" height="54" rx="13" fill="${C}" stroke="${D}" stroke-width="2.5"/><g stroke="${D}" stroke-width="0.8" opacity="0.35"><path d="M22 45 H78 M22 63 H78 M41 27 V81 M59 27 V81"/></g><ellipse cx="36" cy="35" rx="8" ry="4.5" fill="${ch.hi}" opacity="0.55"/>`;
    // 配件
    if (shape === 'circle') s += `<rect x="27" y="33" width="46" height="7" rx="3.5" fill="#3b3b4a"/><circle cx="41" cy="36.5" r="5" fill="#9fe3ff" stroke="#3b3b4a" stroke-width="2"/><circle cx="59" cy="36.5" r="5" fill="#9fe3ff" stroke="#3b3b4a" stroke-width="2"/>`;
    else if (shape === 'triangle') s += `<path d="M50 18 L50 8" stroke="${D}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="7" r="3.6" fill="#ffd34d"/><path d="M38 54 Q50 46 62 54" stroke="#e8f0f2" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`;
    else s += `<path d="M24 70 H76 L74 77 H26Z" fill="#ffd34d" stroke="#c99700" stroke-width="1.5"/><path d="M66 76 L70 88 L62 86Z" fill="#ffd34d" stroke="#c99700" stroke-width="1.2"/>`;
    // 眼睛
    const eye = (x, y, kind) => {
      if (kind === 'closed') return `<path d="M${x - 6} ${y + 1} Q${x} ${y - 6} ${x + 6} ${y + 1}" stroke="#2a2233" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
      if (kind === 'swirl') return `<circle cx="${x}" cy="${y}" r="6.5" fill="#fff"/><path d="M${x} ${y} m-1 0 a1.5 1.5 0 1 1 2 1.5 a3.2 3.2 0 1 1 -4.5 -3.5 a4.8 4.8 0 1 1 6.5 5.5" stroke="#2a2233" stroke-width="1.5" fill="none"/>`;
      const py = kind === 'up' ? y - 2.5 : y, pr = kind === 'wide' ? 2 : 3.2;
      return `<ellipse cx="${x}" cy="${y}" rx="6" ry="7" fill="#fff"/><circle cx="${x + (kind === 'up' ? 1 : 0.5)}" cy="${py + 0.5}" r="${pr}" fill="#2a2233"/><circle cx="${x + 1.8}" cy="${py - 1.5}" r="1.1" fill="#fff"/>`;
    };
    const ek = { happy: 'closed', win: 'closed', oops: 'swirl', think: 'up', nervous: 'wide' }[pose] || 'open';
    s += eye(fx - 10, fy - 4, ek) + eye(fx + 10, fy - 4, ek);
    // 眉毛（FEVER：堅定）
    if (pose === 'fever') s += `<path d="M${fx - 16} ${fy - 13} L${fx - 5} ${fy - 10} M${fx + 16} ${fy - 13} L${fx + 5} ${fy - 10}" stroke="#2a2233" stroke-width="2.4" stroke-linecap="round"/>`;
    // 嘴巴
    const my = fy + 8;
    const mouth = {
      idle: `<path d="M${fx - 6} ${my} Q${fx} ${my + 5} ${fx + 6} ${my}" stroke="#2a2233" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      cheer: `<path d="M${fx - 6} ${my} Q${fx} ${my + 5} ${fx + 6} ${my}" stroke="#2a2233" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      happy: `<path d="M${fx - 8} ${my - 1} Q${fx} ${my + 10} ${fx + 8} ${my - 1}Z" fill="#7a2a3a"/>`,
      win: `<path d="M${fx - 8} ${my - 1} Q${fx} ${my + 10} ${fx + 8} ${my - 1}Z" fill="#7a2a3a"/>`,
      fever: `<path d="M${fx - 9} ${my - 1} H${fx + 9} Q${fx + 7} ${my + 7} ${fx} ${my + 7} Q${fx - 7} ${my + 7} ${fx - 9} ${my - 1}Z" fill="#fff" stroke="#2a2233" stroke-width="1.6"/>`,
      oops: `<ellipse cx="${fx}" cy="${my + 2}" rx="3.4" ry="4.2" fill="#7a2a3a"/>`,
      think: `<path d="M${fx - 4} ${my + 1} H${fx + 4}" stroke="#2a2233" stroke-width="2.4" stroke-linecap="round"/>`,
      nervous: `<path d="M${fx - 7} ${my + 2} l3.5 -3 l3.5 3 l3.5 -3 l3.5 3" stroke="#2a2233" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    }[pose] || '';
    s += mouth;
    // 額外小圖示
    if (pose === 'oops' || pose === 'nervous') s += `<path d="M${fx + 22} ${fy - 20} q4 7 0 9 q-4 -2 0 -9Z" fill="#8fd3ff"/>`;
    if (pose === 'nervous') s += `<path d="M${fx - 24} ${fy - 16} q3 6 0 8 q-3 -2 0 -8Z" fill="#8fd3ff"/>`;
    if (pose === 'think') s += `<g transform="translate(76 14)"><circle r="7" fill="#ffe27a"/><rect x="-3.5" y="6" width="7" height="4" rx="1" fill="#b8a27a"/><path d="M-10 -9 l-3 -3 M0 -12 v-4 M10 -9 l3 -3" stroke="#ffe27a" stroke-width="1.8" stroke-linecap="round"/></g>`;
    if (pose === 'win') s += `<g transform="translate(88 30)"><path d="M-7 -8 H7 V-2 Q7 6 0 7 Q-7 6 -7 -2Z" fill="#ffcf4a" stroke="#b88a1a" stroke-width="1.4"/><rect x="-1.5" y="7" width="3" height="4" fill="#d9a92a"/><rect x="-5" y="11" width="10" height="3" rx="1" fill="#b88a1a"/></g>`;
    if (pose === 'happy' || pose === 'cheer' || pose === 'win') s += `<path d="M14 20 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2Z M84 64 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5Z" fill="#ffe27a"/>`;
    return `<svg class="m-svg" viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
  }

  LG.mascot = M;
})(window.LG);
