/* 數學實驗室 — 介面風格（主題）
   題庫、玩法都不變，只換外觀：顏色、字型、背景（CSS：css/theme-*.css）＋畫布與 3D 用的顏色、筆觸、特效（這裡）。
   各程式用 LG.TC('鍵名') 取顏色，用 LG.theme.brush 判斷是否用毛筆筆觸，
   用 LG.theme.light 判斷是否為淺色底（淺色底不用加法發光，否則光點會變成白色看不見）。
   新增風格：在 THEMES 加一組設定、寫一份 css/theme-xxx.css，設定頁就會多一個選項。 */
'use strict';
(function (LG) {
  const U = LG.util;
  const TECH_UNITS = Object.assign({}, U.UNIT_HEX);

  const THEMES = {
    tech: {
      id: 'tech', label: '科技', brush: false, blend: 'lighter',
      units: TECH_UNITS,
      titles: [[0.8, '數學大師', '🏆'], [0.6, '數學專家', '🥇'], [0.4, '數學研究員', '🔬'], [0.2, '數學學徒', '📘'], [0, '實驗室見習生', '🧪']],
      c: {
        fg: '#f2f6fb', ok: '#8cf06a', bad: '#ff5a6a', warn: '#ffd34d',
        panel: 'rgba(5, 18, 36, 0.62)', grid: 'rgba(160, 205, 255, 0.13)', axis: 'rgba(242, 246, 251, 0.78)',
        tick: 'rgba(200, 222, 245, 0.85)', axisName: 'rgba(242, 246, 251, 0.9)',
        trAxis: 'rgba(220, 236, 255, 0.9)', tip: '#ffffff',
        wires: ['#ff5d5d', '#4da3ff', '#ffd34d', '#5ee08a'], trail: '255, 246, 200',
        burst: null, confetti: ['#ffb547', '#ff8f73', '#4fe0b0', '#f2f6fb', '#8ec5ff', '#ffd34d'],
        fly: '#ffd34d', flyHead: '#fff6d0',
        portal: '#bfe3ff', portal2: '#d9eeff', ref: 'rgba(242,246,251,0.8)', halo: 'rgba(242,246,251,0.18)',
        touch: 'rgba(190, 222, 255, 0.35)'
      },
      dom: {
        bg: 0x0a1a33, fogNear: 16, fogFar: 52, hemiSky: 0xd2e4ff, hemiGround: 0x1a2440, hemi: 1.25,
        ground: '#0d2747', groundLine: 'rgba(130, 190, 255, 0.16)', groundLine2: 'rgba(130, 190, 255, 0.45)',
        stars: true, glass: 0x3a9c93, glassEm: 0x0b2b29, gold: 0xffd36b, edge: 0x0a1a33,
        dominos: [0xffb547, 0xff8f73, 0x4fe0b0, 0xf2f6fb], fireworks: [0xffd36b, 0x4fe0b0, 0xff8f73],
        sky2d: ['#081a33', '#14335c'], gold2d: '#ffd36b', glass2d: '#3a9c93', fw2d: ['#ffd36b', '#4fe0b0', '#ff8f73'],
        dominos2d: ['#ffb547', '#ff8f73', '#4fe0b0', '#f2f6fb'], line2d: 'rgba(130,190,255,.5)'
      }
    },
    ink: {
      id: 'ink', label: '水墨', brush: true, blend: 'source-over',
      // 傳統顏料色：朱砂、靛青、石綠、赭石、藤黃、胭脂、花青、墨、紫檀、松綠
      units: { 1: '#b8322a', 2: '#2c5282', 3: '#3d7a5a', 4: '#9a5a2e', 5: '#b8860b', 6: '#9c2f4d', 7: '#2f7a86', 8: '#3a3530', 9: '#6b3f5a', 10: '#4f7a3a' },
      titles: [[0.8, '狀元', '狀'], [0.6, '榜眼', '榜'], [0.4, '探花', '探'], [0.2, '進士', '進'], [0, '秀才', '秀']],
      c: {
        fg: '#221d18', ok: '#3d7a3a', bad: '#b8322a', warn: '#b8860b',
        panel: 'rgba(252, 247, 236, 0.72)', grid: 'rgba(70, 55, 40, 0.10)', axis: 'rgba(34, 29, 24, 0.82)',
        tick: 'rgba(60, 48, 36, 0.85)', axisName: 'rgba(34, 29, 24, 0.9)',
        trAxis: 'rgba(60, 48, 36, 0.55)', tip: '#221d18',
        wires: ['#b8322a', '#2c5282', '#b8860b', '#3d7a5a'], trail: '60, 45, 30',
        burst: ['#221d18', '#3a3530', '#b8322a', '#6b5d4c'], confetti: ['#e8a3a8', '#d76a77', '#f4d6d4', '#b8322a', '#fbeee8'],
        fly: '#b8322a', flyHead: '#221d18',
        portal: '#6b5d4c', portal2: '#3a3530', ref: 'rgba(34,29,24,0.7)', halo: 'rgba(34,29,24,0.12)',
        touch: 'rgba(60, 45, 30, 0.35)'
      },
      dom: {
        bg: 0xeee4cc, fogNear: 18, fogFar: 60, hemiSky: 0xfff8ea, hemiGround: 0x8a7a60, hemi: 1.6,
        ground: '#e6dbc2', groundLine: 'rgba(70, 55, 40, 0.10)', groundLine2: 'rgba(70, 55, 40, 0.30)',
        stars: false, glass: 0x3a3530, glassEm: 0x15110e, gold: 0xb8322a, edge: 0x3a3530,
        dominos: [0x2c2622, 0xb8322a, 0x5a4e44, 0xf4ecda], fireworks: [0xb8322a, 0xd76a77, 0x221d18],
        sky2d: ['#f3ead8', '#e6dbc2'], gold2d: '#b8322a', glass2d: '#3a3530', fw2d: ['#b8322a', '#d76a77', '#221d18'],
        dominos2d: ['#2c2622', '#b8322a', '#5a4e44', '#f4ecda'], line2d: 'rgba(70,55,40,.35)'
      }
    },
    pastel: {
      id: 'pastel', label: '粉彩', brush: false, light: true, blend: 'source-over', confetti: 'star',
      // 糖果色：在淺色底上仍要看得清楚，所以比一般粉彩略深
      units: { 1: '#ef6f8e', 2: '#5b9bd5', 3: '#3fae8f', 4: '#f08c4a', 5: '#e29a1e', 6: '#9b72d6', 7: '#2aa3b5', 8: '#d063ad', 9: '#6f86d9', 10: '#6fae3a' },
      titles: [[0.8, '數學小天才', '🌟'], [0.6, '數學達人', '🎀'], [0.4, '數學小幫手', '🍭'], [0.2, '數學新芽', '🌱'], [0, '數學小萌新', '🐣']],
      c: {
        fg: '#4a3f5c', ok: '#2fa36f', bad: '#ec5a7a', warn: '#e8a020',
        panel: 'rgba(255, 255, 255, 0.78)', grid: 'rgba(155, 114, 214, 0.12)', axis: 'rgba(74, 63, 92, 0.75)',
        tick: 'rgba(90, 78, 110, 0.85)', axisName: 'rgba(74, 63, 92, 0.9)',
        trAxis: 'rgba(120, 100, 150, 0.55)', tip: '#ffffff',
        wires: ['#ef6f8e', '#5b9bd5', '#e8a020', '#3fae8f'], trail: '239, 111, 142',
        burst: ['#ffb3c7', '#a8d8ff', '#b8f0d0', '#ffe28a', '#d7c2ff'], confetti: ['#ff9eb8', '#8fcbff', '#9be6c1', '#ffd66e', '#c7a8ff', '#ffb38a'],
        fly: '#ff8fb1', flyHead: '#ffffff',
        portal: '#c7a8ff', portal2: '#ffd1e3', ref: 'rgba(74,63,92,0.6)', halo: 'rgba(155,114,214,0.16)',
        touch: 'rgba(239, 111, 142, 0.3)'
      },
      dom: {
        bg: 0xfde9f1, fogNear: 18, fogFar: 60, hemiSky: 0xffffff, hemiGround: 0xc9b6e6, hemi: 1.7,
        ground: '#f7e1ee', groundLine: 'rgba(155, 114, 214, 0.12)', groundLine2: 'rgba(155, 114, 214, 0.32)',
        stars: false, glass: 0x8fcbe8, glassEm: 0x2a5a70, gold: 0xf28fb3, edge: 0x7a6a98,
        dominos: [0xff9eb8, 0x8fcbff, 0x9be6c1, 0xffd66e], fireworks: [0xff9eb8, 0x8fcbff, 0xffd66e],
        sky2d: ['#fde9f1', '#e8e0ff'], gold2d: '#f28fb3', glass2d: '#8fcbe8', fw2d: ['#ff9eb8', '#8fcbff', '#ffd66e'],
        dominos2d: ['#ff9eb8', '#8fcbff', '#9be6c1', '#ffd66e'], line2d: 'rgba(155,114,214,.35)'
      }
    }
  };
  /* 深海：暗色、低亮度。學生站在大螢幕前不刺眼——底色深藍綠、文字不用純白、
     沒有大面積亮色（按鈕改成深色底＋彩色邊框）、發光特效亮度壓低。 */
  THEMES.ocean = {
    id: 'ocean', label: '深海', brush: false, soft: true, blend: 'lighter', confetti: 'bubble',
    // 珊瑚、海藍、海草綠、沙橘、沙金、海葵粉、湖水綠、薰衣草、長春花藍、海帶綠（中等彩度，不刺眼）
    units: { 1: '#ec8a7c', 2: '#6fa9e3', 3: '#5fc99c', 4: '#e2a46e', 5: '#dfc06c', 6: '#d58bb2', 7: '#55c3c3', 8: '#ad9bd6', 9: '#80a3d6', 10: '#a3c86c' },
    titles: [[0.8, '深海霸主', '🐋'], [0.6, '潛水大師', '🐬'], [0.4, '海洋研究員', '🐠'], [0.2, '潛水學徒', '🐢'], [0, '海邊見習生', '🐚']],
    c: {
      fg: '#cfe1e3', ok: '#62cf98', bad: '#ec7f6f', warn: '#dfc06c',
      panel: 'rgba(3, 20, 26, 0.66)', grid: 'rgba(110, 190, 200, 0.11)', axis: 'rgba(207, 225, 227, 0.72)',
      tick: 'rgba(165, 200, 205, 0.82)', axisName: 'rgba(207, 225, 227, 0.86)',
      trAxis: 'rgba(185, 222, 226, 0.78)', tip: '#e2f0f1',
      wires: ['#ec8a7c', '#6fa9e3', '#dfc06c', '#5fc99c'], trail: '170, 235, 228',
      burst: ['#55c3c3', '#5fc99c', '#dfc06c', '#d58bb2'], confetti: ['#55c3c3', '#7fd3c8', '#dfc06c', '#ec8a7c', '#ad9bd6', '#9fd0e6'],
      fly: '#55c3c3', flyHead: '#c8f3ee',
      portal: '#7fcfcf', portal2: '#aee3df', ref: 'rgba(207,225,227,0.68)', halo: 'rgba(110,190,200,0.16)',
      touch: 'rgba(110, 190, 200, 0.3)'
    },
    dom: {
      bg: 0x05202a, fogNear: 14, fogFar: 46, hemiSky: 0xb8e2e6, hemiGround: 0x123038, hemi: 1.1,
      ground: '#0a2d35', groundLine: 'rgba(110, 190, 200, 0.12)', groundLine2: 'rgba(110, 190, 200, 0.34)',
      stars: true, glass: 0x2f8481, glassEm: 0x08292a, gold: 0xdfc06c, edge: 0x05202a,
      dominos: [0xec8a7c, 0x55c3c3, 0xdfc06c, 0xb8cfd2], fireworks: [0x55c3c3, 0xdfc06c, 0xd58bb2],
      sky2d: ['#062631', '#0a3a45'], gold2d: '#dfc06c', glass2d: '#2f8481', fw2d: ['#55c3c3', '#dfc06c', '#d58bb2'],
      dominos2d: ['#ec8a7c', '#55c3c3', '#dfc06c', '#b8cfd2'], line2d: 'rgba(110,190,200,.45)'
    }
  };
  /* 星空宇宙、夜晚森林、極光雪原：和深海一樣是暗色、低亮度的主題（樣式由 css/theme-ocean.css 換色而來）。
     dom（骨牌場景用的顏色）沿用深海的設定：骨牌魔王關已取消，保留只是為了相容。 */
  const darkC = (o) => Object.assign({ panel: 'rgba(5, 8, 24, 0.66)' }, o);
  THEMES.space = {
    id: 'space', label: '星空', brush: false, soft: true, blend: 'lighter', confetti: 'star',
    // 玫瑰、長春花藍、薄荷、橘、金、蘭紫、天藍、薰衣草、霧藍、草綠（中等彩度，不刺眼）
    units: { 1: '#e98aa0', 2: '#7f9cf0', 3: '#6fcfb0', 4: '#e8a56e', 5: '#e3c56e', 6: '#c98be0', 7: '#62c3e6', 8: '#a59cf0', 9: '#8fb2f0', 10: '#a8d07a' },
    titles: [[0.8, '銀河艦長', '🚀'], [0.6, '星際探險家', '🛸'], [0.4, '太空研究員', '🔭'], [0.2, '見習太空人', '🌙'], [0, '地球觀星者', '⭐']],
    c: darkC({
      fg: '#d6d8ec', ok: '#6fd19c', bad: '#ec8090', warn: '#e3c56e',
      panel: 'rgba(8, 8, 30, 0.66)', grid: 'rgba(150, 150, 230, 0.11)', axis: 'rgba(214, 216, 236, 0.72)',
      tick: 'rgba(180, 182, 220, 0.82)', axisName: 'rgba(214, 216, 236, 0.86)', trAxis: 'rgba(200, 200, 240, 0.78)', tip: '#e8e8f8',
      wires: ['#e98aa0', '#7f9cf0', '#e3c56e', '#6fcfb0'], trail: '205, 200, 255',
      burst: ['#a59cf0', '#62c3e6', '#e3c56e', '#c98be0'], confetti: ['#a59cf0', '#62c3e6', '#e3c56e', '#e98aa0', '#c98be0', '#d6d8ec'],
      fly: '#a59cf0', flyHead: '#ececff', portal: '#a59cf0', portal2: '#cfcaf7', ref: 'rgba(214,216,236,0.68)', halo: 'rgba(150,150,230,0.16)', touch: 'rgba(150, 150, 230, 0.3)'
    }),
    dom: THEMES.ocean.dom
  };
  THEMES.forest = {
    id: 'forest', label: '森林', brush: false, soft: true, blend: 'lighter', confetti: 'petal',
    // 鏽紅、霧藍、葉綠、琥珀、黃綠、莓紫、松綠、薰衣草、灰藍、苔綠
    units: { 1: '#e88b6e', 2: '#7fa6d8', 3: '#7ccf8a', 4: '#e0a35e', 5: '#d8c766', 6: '#d08aa8', 7: '#5fc4a8', 8: '#a89bd0', 9: '#8fb0c8', 10: '#b3cf5f' },
    titles: [[0.8, '森林守護者', '🦉'], [0.6, '森林探險家', '🦊'], [0.4, '森林研究員', '🍄'], [0.2, '森林小學徒', '🌱'], [0, '森林新住民', '🐿']],
    c: darkC({
      fg: '#d8e1d1', ok: '#7ccf8a', bad: '#e8806e', warn: '#d8c766',
      panel: 'rgba(5, 22, 13, 0.66)', grid: 'rgba(150, 190, 120, 0.11)', axis: 'rgba(216, 225, 209, 0.72)',
      tick: 'rgba(186, 200, 175, 0.82)', axisName: 'rgba(216, 225, 209, 0.86)', trAxis: 'rgba(200, 220, 185, 0.78)', tip: '#eef2e8',
      wires: ['#e88b6e', '#7fa6d8', '#d8c766', '#7ccf8a'], trail: '225, 240, 160',
      burst: ['#d8e66e', '#7ccf8a', '#e0a35e', '#5fc4a8'], confetti: ['#7ccf8a', '#b3cf5f', '#e0a35e', '#e88b6e', '#d8c766', '#5fc4a8'],
      fly: '#d8e66e', flyHead: '#f4fbd0', portal: '#9fd68a', portal2: '#cfe8b8', ref: 'rgba(216,225,209,0.68)', halo: 'rgba(150,190,120,0.16)', touch: 'rgba(150, 190, 120, 0.3)'
    }),
    dom: THEMES.ocean.dom
  };
  THEMES.aurora = {
    id: 'aurora', label: '極光', brush: false, soft: true, blend: 'lighter', confetti: 'snow',
    // 粉紅、冰藍、極光綠、杏橘、淡金、紫、青、薰衣草、天藍、淺綠
    units: { 1: '#ec8aa0', 2: '#78a8f0', 3: '#5fd6a6', 4: '#e8a978', 5: '#e3cf7a', 6: '#c48ae6', 7: '#5ccde0', 8: '#a8a2ec', 9: '#8ab8ec', 10: '#a6d68a' },
    titles: [[0.8, '極光領航員', '🌌'], [0.6, '冰原探險家', '🐧'], [0.4, '極地研究員', '🧊'], [0.2, '雪地學徒', '⛄'], [0, '冰原新手', '🐾']],
    c: darkC({
      fg: '#d6e2ee', ok: '#5fd6a6', bad: '#ec8090', warn: '#e3cf7a',
      panel: 'rgba(5, 12, 28, 0.66)', grid: 'rgba(130, 180, 220, 0.11)', axis: 'rgba(214, 226, 238, 0.72)',
      tick: 'rgba(180, 196, 214, 0.82)', axisName: 'rgba(214, 226, 238, 0.86)', trAxis: 'rgba(200, 220, 240, 0.78)', tip: '#eef4fa',
      wires: ['#ec8aa0', '#78a8f0', '#e3cf7a', '#5fd6a6'], trail: '175, 240, 215',
      burst: ['#5fd6a6', '#a8a2ec', '#5ccde0', '#e3cf7a'], confetti: ['#e6eefa', '#cfe6ff', '#5fd6a6', '#a8a2ec', '#9fe8e0', '#e3cf7a'],
      fly: '#5fd6a6', flyHead: '#e0fff0', portal: '#7fe0c0', portal2: '#c0f0e0', ref: 'rgba(214,226,238,0.68)', halo: 'rgba(130,200,220,0.16)', touch: 'rgba(130, 200, 220, 0.3)'
    }),
    dom: THEMES.ocean.dom
  };
  THEMES.ink.light = true; THEMES.ink.confetti = 'petal'; THEMES.tech.confetti = 'rect';
  LG.THEMES = THEMES;
  LG.theme = THEMES.tech;
  LG.TC = k => LG.theme.c[k];

  /* 套用風格：換單元顏色、body 的 class；呼叫端負責重畫畫面 */
  LG.applyTheme = id => {
    const t = THEMES[id] || THEMES.tech;
    LG.theme = t;
    Object.keys(U.UNIT_HEX).forEach(k => delete U.UNIT_HEX[k]);
    Object.assign(U.UNIT_HEX, t.units);
    Object.keys(THEMES).forEach(k => document.body.classList.toggle('theme-' + k, k === t.id));
    // CSS 用的單元色（待機畫面插圖等）
    const app = document.getElementById('app');
    if (app) [5, 6, 7].forEach(u => app.style.setProperty('--u' + u, t.units[u]));
    return t;
  };

  /* 毛筆筆觸：沿著點列畫出「起筆粗、收筆細」並帶淡墨暈染的線（畫布座標） */
  LG.brushStroke = (g, pts, width, color, alpha) => {
    const n = pts.length;
    if (n < 2) return;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = color;
    // 第一層：淡墨暈開（寬、淡）
    g.globalAlpha = (alpha == null ? 1 : alpha) * 0.16;
    g.lineWidth = width * 2.4;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
    // 第二層：主筆畫，依位置改變粗細（起筆重、中段略細、收筆尖）
    g.globalAlpha = (alpha == null ? 1 : alpha) * 0.92;
    const step = Math.max(1, Math.floor(n / 90));
    for (let i = step; i < n; i += step) {
      const t = i / (n - 1);
      const w = width * (t < 0.08 ? 0.75 + t * 4 : 1.15 - 0.55 * Math.pow(t, 2.2)) * (0.92 + 0.08 * Math.sin(i * 0.7));
      g.lineWidth = Math.max(0.6, w);
      g.beginPath(); g.moveTo(pts[i - step][0], pts[i - step][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    }
    // 乾筆飛白：在主筆畫上疊幾條細的淡線
    g.globalAlpha = (alpha == null ? 1 : alpha) * 0.25;
    g.lineWidth = Math.max(0.5, width * 0.18);
    g.strokeStyle = 'rgba(255, 250, 240, 0.9)';
    g.beginPath();
    for (let i = 0; i < n; i += step * 2) { const p = pts[i]; if (i === 0) g.moveTo(p[0], p[1] - width * 0.18); else g.lineTo(p[0], p[1] - width * 0.18); }
    g.stroke();
    g.restore();
  };
})(window.LG);
