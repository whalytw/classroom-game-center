/* 數學實驗室（Classroom Game Center 版）— 教師端與學生端共用：遊戲設定的預設值、檢查與套用 */
'use strict';
(function (LG) {
  const M = LG.ml = {};

  /* 教師在大螢幕設定、透過 Firebase 發給每台平板的遊戲設定 */
  M.DEFAULTS = {
    book: '3A', units: [5, 6, 7], count: 8, time: 30, difficulty: 'easy', penalty: 10, base: 15,
    mechOff: [], theme: 'tech', fx: 'full', mascot: true, mascotSet: 'adv', volume: 0.35, sfx: 'synth',
    classSize: 30, sessionMin: 15
  };
  M.SESSION_OPTIONS = [0, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50];   // 0 = 不限時
  const ok = {
    book: v => typeof v === 'string' && !!LG.BOOKS[v],
    units: v => Array.isArray(v) && v.every(Number.isInteger),
    count: v => Number.isInteger(v) && v >= 3 && v <= 20,
    time: v => [30, 35, 40, 45, 50, 55, 60].includes(v),
    difficulty: v => ['easy', 'normal', 'hard'].includes(v),
    penalty: v => [5, 10, 15].includes(v),
    base: v => [10, 15, 20].includes(v),
    mechOff: v => Array.isArray(v) && v.every(m => typeof m === 'string' && LG.MECH[m]),
    theme: v => ['tech', 'ink', 'pastel', 'ocean', 'space', 'forest', 'aurora'].includes(v),
    fx: v => ['rich', 'full', 'lite'].includes(v),
    mascot: v => v === true || v === false,
    mascotSet: v => ['adv', 'classic'].includes(v),
    volume: v => [0, 0.35, 0.7, 1].includes(v),
    sfx: v => ['synth', 'sample', 'off'].includes(v),
    classSize: v => Number.isInteger(v) && v >= 5 && v <= 60,
    sessionMin: v => M.SESSION_OPTIONS.includes(v)
  };
  /* Firebase 會把陣列存成物件、空陣列存成「不存在」：這裡統一轉回陣列 */
  const arr = v => Array.isArray(v) ? v.filter(x => x != null) : (v && typeof v === 'object' ? Object.values(v) : []);

  M.sanitize = raw => {
    const s = JSON.parse(JSON.stringify(M.DEFAULTS));
    raw = raw || {};
    for (const k of Object.keys(s)) {
      let v = raw[k];
      if (v === undefined || v === null) continue;
      if (k === 'units' || k === 'mechOff') v = arr(v);
      if (v !== undefined && ok[k](v)) s[k] = v;
    }
    const bk = LG.BOOKS[s.book];
    if (bk) {
      s.units = s.units.filter(u => bk.unitMap[u]);
      if (!s.units.length) s.units = bk.unitIds.slice();
    }
    // 至少保留 2 種玩法
    const all = Object.keys(LG.MECH).filter(m => LG.bank.levels[m]);
    if (all.filter(m => !s.mechOff.includes(m)).length < 2) s.mechOff = [];
    return s;
  };

  /* 把教師設定套用到本機的遊戲引擎（LG.settings）；回傳有變動的項目 */
  M.applyToEngine = s => {
    const S = LG.settings, changed = [];
    const put = (k, v) => {
      if (JSON.stringify(S.data[k]) === JSON.stringify(v)) return;
      if (S.set(k, v)) changed.push(k);
    };
    put('book', s.book);
    put('units', Object.assign({}, S.data.units, { [s.book]: s.units }));
    ['count', 'time', 'difficulty', 'penalty', 'base', 'mechOff', 'theme', 'fx', 'mascot', 'mascotSet', 'volume', 'sfx'].forEach(k => put(k, s[k]));
    return changed;
  };

  M.DIFF_LABEL = { easy: '簡單', normal: '標準', hard: '挑戰' };
  M.THEME_LABEL = { tech: '科技', ink: '水墨', pastel: '粉彩', ocean: '深海', space: '星空', forest: '森林', aurora: '極光' };
  M.FX_LABEL = { rich: '華麗（3D）', full: '完整', lite: '精簡' };
  M.MASCOT_LABEL = { off: '不顯示', adv: '冒險者（3D 動畫）', classic: '經典（小圓・小角・小方）' };
  M.SFX_LABEL = { synth: '原版（合成）', sample: '真實音檔', off: '靜音' };
  M.VOL_LABEL = { 0: '關', 0.35: '小', 0.7: '中', 1: '大' };

  /* 一局的滿分（每關基本分＋全部秒數＋一路連對加分） */
  M.maxScore = (n, base, time) => {
    let max = n * (base + time);
    for (let k = 2; k <= n; k++) max += Math.min(k - 1, 5) * 2;
    return max;
  };
  M.esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  M.mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  M.runId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
})(window.LG);
