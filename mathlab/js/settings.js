/* 數學實驗室 — 設定（存在瀏覽器 localStorage） */
'use strict';
(function (LG) {
  const KEY = 'cgcMathLab.settings.v1';   // 與獨立版數學實驗室（同網域 whalytw.github.io）分開儲存

  const DEFAULTS = {
    time: 30,             // 每關秒數 30～60（預設 30）
    difficulty: 'easy',   // easy / normal / hard（預設：簡單）
    penalty: 10,          // 求救卡扣秒
    base: 15,             // 答對基本分
    book: '3A',           // 冊數：1A 一上、3A 二上A版、3B 二上B版
    units: { '3A': [5, 6, 7] }, // 各冊勾選的出題單元（可複選）
    count: 8,             // 每位同學的總題數（關數，預設 8）
    mechOff: [],          // 關掉的玩法（玩法代號，例如 'tiles'）；空陣列 = 全部開啟
    dragDist: 'mid',      // 拖曳啟動距離
    tapTol: 'mid',        // 點擊容錯範圍
    palm: 'normal',       // 手掌誤觸過濾
    renderScale: 1,       // 畫面解析度比例
    theme: 'tech',        // 介面風格：tech 科技、ink 水墨、pastel 粉彩、ocean 深海、space 星空、forest 森林、aurora 極光
    fx: 'rich',           // 特效：rich 華麗（預設）、full 完整、lite 精簡
    mascot: true,         // 吉祥物（三區各一隻）：true 顯示、false 隱藏
    mascotSet: 'classic', // 吉祥物種類：classic 經典（小圓、小角、小方）、adv 冒險者（6 個角色，平板為 3D）
    fxVer: 3,             // 設定版本：預設值改過時，舊版存的「舊預設值」會在第一次載入時改成新預設值（見 S.load）
    volume: 0.7,          // 音量
    sfx: 'synth',         // 音效：synth 原版（程式合成）、sample 真實音檔（Kenney）、off 靜音
    classSize: 27,        // 班級人數（只用來估算時間）
    pin: ''               // 設定頁密碼（空字串 = 不需要）
  };

  const VALID = {
    time: v => [30, 35, 40, 45, 50, 55, 60].includes(v),
    difficulty: v => ['easy', 'normal', 'hard'].includes(v),
    penalty: v => [5, 10, 15].includes(v),
    base: v => [10, 15, 20].includes(v),
    book: v => typeof v === "string" && /^[0-9A-Za-z]{1,8}$/.test(v),
    units: v => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every(k => Array.isArray(v[k]) && v[k].every(u => Number.isInteger(u) && u >= 1 && u <= 30) && new Set(v[k]).size === v[k].length),
    count: v => Number.isInteger(v) && v >= 3 && v <= 20,
    mechOff: v => Array.isArray(v) && v.every(m => typeof m === 'string' && /^[a-z]{1,12}$/.test(m)) && new Set(v).size === v.length,
    dragDist: v => ['small', 'mid', 'large'].includes(v),
    tapTol: v => ['small', 'mid', 'large'].includes(v),
    palm: v => ['off', 'normal', 'strict'].includes(v),
    renderScale: v => [1, 0.75, 0.5].includes(v),
    theme: v => ['tech', 'ink', 'pastel', 'ocean', 'space', 'forest', 'aurora'].includes(v),
    fx: v => ['rich', 'full', 'lite'].includes(v),
    mascot: v => v === true || v === false,
    mascotSet: v => ['classic', 'adv'].includes(v),
    fxVer: v => Number.isInteger(v),
    volume: v => [0, 0.35, 0.7, 1].includes(v),
    sfx: v => ['synth', 'sample', 'off'].includes(v),
    classSize: v => Number.isInteger(v) && v >= 3 && v <= 60,
    pin: v => v === '' || /^\d{4}$/.test(v)
  };

  const S = { data: null, listeners: [] };

  S.load = () => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    const d = JSON.parse(JSON.stringify(DEFAULTS));
    Object.keys(DEFAULTS).forEach(k => { if (k in saved && VALID[k](saved[k])) d[k] = saved[k]; });
    // 預設值改過時，舊版設定中「仍是當時預設值」的項目一次性改成新預設值；老師自己改過的值保留
    const ver = Number.isInteger(saved.fxVer) ? saved.fxVer : 1;
    if (ver < DEFAULTS.fxVer) {
      if (ver < 2 && d.fx === 'full') d.fx = 'rich';     // 第 2 版：特效預設改為「華麗」
      if (ver < 3 && d.time === 45) d.time = 30;          // 第 3 版：每關秒數預設改為 30
      if (ver < 3 && d.count === 6) d.count = 8;          // 第 3 版：每位同學總題數預設改為 8
      d.fxVer = DEFAULTS.fxVer;
      S.data = d;
      S.save();
    }
    S.data = d;
  };

  S.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* 無法儲存時仍可遊玩 */ }
  };

  S.set = (k, v) => {
    if (!VALID[k] || !VALID[k](v)) return false;
    S.data[k] = v;
    S.save();
    S.listeners.forEach(f => { try { f(k, v); } catch (e) { console.error(e); } });
    return true;
  };

  S.resetDefaults = () => {
    const pin = S.data.pin;
    S.data = JSON.parse(JSON.stringify(DEFAULTS));
    S.data.pin = pin;
    S.save();
    S.listeners.forEach(f => { try { f('*'); } catch (e) { console.error(e); } });
  };

  S.onChange = f => S.listeners.push(f);

  /* 依區域寬度換算的觸控參數（CSS px） */
  S.dragPx = zoneW => zoneW * ({ small: 0.01, mid: 0.02, large: 0.035 })[S.data.dragDist];
  S.tapPx = zoneW => zoneW * ({ small: 0.02, mid: 0.045, large: 0.08 })[S.data.tapTol];
  S.hitScale = () => ({ small: 1, mid: 1.18, large: 1.4 })[S.data.tapTol];
  S.palmPx = zoneW => (S.data.palm === 'off' ? Infinity : zoneW * (S.data.palm === 'strict' ? 0.08 : 0.13));
  S.canvasScale = () => Math.min(window.devicePixelRatio || 1, 2) * S.data.renderScale;

  S.DEFAULTS = DEFAULTS;
  LG.settings = S;
})(window.LG);
